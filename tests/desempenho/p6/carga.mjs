// P6.3: paired, interleaved cold loads of the two production builds (preparar.mjs antes|depois). 10 pairs x 3 scenarios = 60 loads.
//   node tests/desempenho/p6/carga.mjs
// Cold = a NEW browser process per load. The two loads of a pair run back to back, and which build goes first alternates.
// Reliability rules, fixed before the first run. The battery STOPS (and is never extended or retried by itself) if:
//   - free memory stays under MEMORIA_MINIMA_MB for more than ESPERA_MAX_MS before a load;
//   - a load raises a page error or does not finish.
// A finished battery is marked UNRELIABLE if, in any scenario and build, MAD / median of the time to visible exceeds DISPERSAO_MAX.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, totalmem } from 'node:os'
import { join } from 'node:path'
import { BUILDS, PORTAS, RAIZ, VIEWPORT, abrirNavegador, cenario, embaralhar, esperarPronto, instalarSonda, memoriaLivreMB, resumo, servir, urlDe } from '../p5/base.mjs'

const PARES = 10
const MEMORIA_MINIMA_MB = 300
const ESPERA_MAX_MS = 120_000
const DISPERSAO_MAX = 0.15
const CENARIOS = ['normal|cor|ambos|vetor', 'normal|sepia|ambos|vetor', 'normal|cor|nenhum|padrao'].map(cenario)
const LADOS = ['antes', 'depois']
PORTAS['p6-antes'] = 5304
PORTAS['p6-depois'] = 5305

const MB = 1048576
const dorme = (ms) => new Promise((r) => setTimeout(r, ms))
const r1 = (x) => Math.round(x * 10) / 10

async function aguardarMemoria() {
  const t0 = Date.now()
  while (memoriaLivreMB() < MEMORIA_MINIMA_MB) {
    if (Date.now() - t0 > ESPERA_MAX_MS) throw new Error(`memória livre abaixo de ${MEMORIA_MINIMA_MB} MB por mais de ${ESPERA_MAX_MS / 1000} s`)
    await dorme(5000)
  }
  return memoriaLivreMB()
}

/** After the timing is taken: peak working set of the renderer process, and what the page still holds after a forced GC. */
async function medirMemoria(browser, page) {
  const doNavegador = await browser.newBrowserCDPSession()
  const { processInfo } = await doNavegador.send('SystemInfo.getProcessInfo')
  const pids = processInfo.filter((p) => p.type === 'renderer').map((p) => p.id)
  let picoRendererMB = null
  if (pids.length) {
    const ps = spawnSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | Measure-Object PeakWorkingSet64 -Maximum).Maximum`], { encoding: 'utf8' })
    const v = Number(ps.stdout.trim())
    if (v > 0) picoRendererMB = Math.round(v / MB)
  }
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.collectGarbage')
  const h = await cdp.send('Runtime.getHeapUsage')
  return { picoRendererMB, heapAposGcMB: r1(h.usedSize / MB), buffersAposGcMB: h.backingStorageSize == null ? null : r1(h.backingStorageSize / MB) }
}

const pasta = join(RAIZ, 'docs', 'biomas', 'adarlan', 'p6')
mkdirSync(pasta, { recursive: true })
const saida = {
  iniciado: new Date().toISOString(),
  commits: Object.fromEntries(LADOS.map((l) => [l, readFileSync(join(BUILDS, `p6-${l}.commit`), 'utf8').trim()])),
  condicoes: { cpu: cpus()[0].model, nucleosLogicos: cpus().length, memoriaTotalMB: Math.round(totalmem() / MB), memoriaLivreInicialMB: memoriaLivreMB(), node: process.version, navegador: null, viewport: VIEWPORT, headless: true },
  regras: { PARES, MEMORIA_MINIMA_MB, ESPERA_MAX_MS, DISPERSAO_MAX },
  amostras: [],
}
const gravar = () => writeFileSync(join(pasta, 'p6-carga-bruto.json'), JSON.stringify(saida, null, 1) + '\n')

const servidores = [await servir('p6-antes'), await servir('p6-depois')]
try {
  for (let par = 0; par < PARES; par++) {
    for (const [i, c] of embaralhar(CENARIOS, 600 + par).entries()) {
      const ordem = (par + i) % 2 ? [...LADOS].reverse() : LADOS
      for (const lado of ordem) {
        const livre = await aguardarMemoria()
        const browser = await abrirNavegador()
        saida.condicoes.navegador = browser.version()
        try {
          const page = await browser.newPage({ viewport: VIEWPORT })
          const erros = []
          page.on('pageerror', (e) => erros.push(e.message))
          await instalarSonda(page, c)
          await page.goto(urlDe(c, `p6-${lado}`), { waitUntil: 'commit', timeout: 180_000 })
          const t = await esperarPronto(page)
          if (erros.length) throw new Error(erros.join(' | '))
          const mem = await medirMemoria(browser, page)
          saida.amostras.push({ cenario: c.id, lado, par, primeiroDoPar: lado === ordem[0], quando: new Date().toISOString(), memoriaLivreMB: livre, ...t, ...mem })
          console.log(`par ${par + 1}/${PARES}  ${c.id.padEnd(26)} ${lado.padEnd(6)} visível ${t.visivelMs} ms  (livre ${livre} MB)`)
        } finally {
          await browser.close()
        }
      }
      gravar()
    }
  }
  saida.terminado = new Date().toISOString()
  saida.resumo = {}
  saida.confiavel = true
  for (const c of CENARIOS) {
    const de = (lado) => saida.amostras.filter((a) => a.cenario === c.id && a.lado === lado).sort((a, b) => a.par - b.par)
    const bloco = {}
    for (const lado of LADOS) {
      const a = de(lado)
      const campo = (k) => resumo(a.map((x) => x[k]).filter((v) => v != null))
      bloco[lado] = { visivelMs: campo('visivelMs'), interativoMs: campo('interativoMs'), picoRendererMB: campo('picoRendererMB'), heapAposGcMB: campo('heapAposGcMB'), buffersAposGcMB: campo('buffersAposGcMB') }
      bloco[lado].dispersao = r1((bloco[lado].visivelMs.mad / bloco[lado].visivelMs.mediana) * 1000) / 1000
      if (bloco[lado].dispersao > DISPERSAO_MAX) saida.confiavel = false
    }
    const [A, D] = [bloco.antes.visivelMs.mediana, bloco.depois.visivelMs.mediana]
    bloco.reducaoMs = Math.round(A - D)
    bloco.reducaoPct = r1((1 - D / A) * 100)
    const depois = de('depois')
    bloco.reducaoPorParPct = de('antes').map((x, i) => r1((1 - depois[i].visivelMs / x.visivelMs) * 100))
    saida.resumo[c.id] = bloco
    console.log(`${c.id}: ${A} -> ${D} ms  (${bloco.reducaoPct}% de redução)`)
  }
  console.log(saida.confiavel ? 'bateria dentro dos critérios de dispersão' : 'BATERIA NÃO CONFIÁVEL: dispersão acima do limite')
  gravar()
} catch (e) {
  saida.interrompido = String(e?.message ?? e)
  gravar()
  throw e
} finally {
  for (const s of servidores) s.close()
}
