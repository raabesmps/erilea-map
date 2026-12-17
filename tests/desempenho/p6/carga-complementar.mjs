// P6.3, complementary battery: ONLY the scenario without biomes, colour mode. 10 pairs = 20 cold loads, one single battery.
//   node tests/desempenho/p6/carga-complementar.mjs
// Same builds (pinned by SHA-256 below), same probe, same way of loading and measuring as carga.mjs. Committed before its first run.
//
// Decision rule, fixed before the first load and unchanged from the P6 homologation:
//   INCONCLUSIVE  if the battery is interrupted, or MAD / median of the time to visible exceeds 15 % in either build;
//   otherwise MET if median(depois) / median(antes) - 1 <= +5 %, and NOT MET above that.
// The paired median and the confidence interval are reported, they do not decide. No load is discarded, retried or added.
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, totalmem } from 'node:os'
import { join } from 'node:path'
import { BUILDS, PORTAS, RAIZ, VIEWPORT, abrirNavegador, cenario, esperarPronto, instalarSonda, memoriaLivreMB, servir, urlDe } from '../p5/base.mjs'

const PARES = 10
const MEMORIA_MINIMA_MB = 300
const ESPERA_MAX_MS = 120_000
const c = cenario('normal|cor|nenhum|padrao')
const LADOS = ['antes', 'depois']
const ESPERADO = {
  antes: { commit: 'eb33f84d46c51916739363f87e4195f032712425', js: '02863139d2c157fd918b389a485c24609dd6848a3ffb882fc34bf131854985aa' },
  depois: { commit: '70f2618e1b2ca32c426b162cf2045e6424b81363', js: 'e5c68581ffb45150e46f9a0d7836c086325afb09c59302dc8c983d66f66e19b5' },
}
for (const l of LADOS) {
  const assets = join(BUILDS, `p6-${l}`, 'assets')
  const js = readdirSync(assets).filter((n) => n.endsWith('.js'))
  const sha = createHash('sha256').update(readFileSync(join(assets, js[0]))).digest('hex')
  const commit = readFileSync(join(BUILDS, `p6-${l}.commit`), 'utf8').trim()
  if (js.length !== 1 || sha !== ESPERADO[l].js || commit !== ESPERADO[l].commit) throw new Error(`o build "${l}" não é o da P6`)
}
const DESTINO = join(RAIZ, 'docs', 'biomas', 'adarlan', 'p6', 'p6-carga-complementar-bruto.json')
if (existsSync(DESTINO)) throw new Error('a bateria complementar já foi executada; ela é única e não é sobrescrita')
PORTAS['p6-antes'] = 5304
PORTAS['p6-depois'] = 5305

const MB = 1048576
const dorme = (ms) => new Promise((r) => setTimeout(r, ms))
const r1 = (x) => Math.round(x * 10) / 10
const ps = (comando) => spawnSync('powershell', ['-NoProfile', '-Command', comando], { encoding: 'utf8' }).stdout.trim()

/** System-wide CPU use (%) over `ms`, sampled outside the timed part of a load. */
async function usoDeCpu(ms = 2000) {
  const soma = () => cpus().reduce((a, x) => ({ ocioso: a.ocioso + x.times.idle, total: a.total + Object.values(x.times).reduce((p, q) => p + q, 0) }), { ocioso: 0, total: 0 })
  const a = soma()
  await dorme(ms)
  const b = soma()
  return r1((1 - (b.ocioso - a.ocioso) / (b.total - a.total)) * 100)
}

const retrato = () => ({
  quando: new Date().toISOString(),
  memoriaLivreMB: memoriaLivreMB(),
  bateriaStatus: ps('(Get-CimInstance Win32_Battery | Select-Object -First 1).BatteryStatus'),
  planoDeEnergia: ps('powercfg /getactivescheme'),
  maioresProcessos: ps("Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 8 | ForEach-Object { '{0} {1} MB' -f $_.Name, [int]($_.WorkingSet64/1MB) }").split(/\r?\n/),
})

async function aguardarMemoria() {
  const t0 = Date.now()
  while (memoriaLivreMB() < MEMORIA_MINIMA_MB) {
    if (Date.now() - t0 > ESPERA_MAX_MS) throw new Error(`memória livre abaixo de ${MEMORIA_MINIMA_MB} MB por mais de ${ESPERA_MAX_MS / 1000} s`)
    await dorme(5000)
  }
  return memoriaLivreMB()
}

async function medirMemoria(browser, page) {
  const doNavegador = await browser.newBrowserCDPSession()
  const { processInfo } = await doNavegador.send('SystemInfo.getProcessInfo')
  const pids = processInfo.filter((p) => p.type === 'renderer').map((p) => p.id)
  let picoRendererMB = null
  if (pids.length) {
    const v = Number(ps(`(Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | Measure-Object PeakWorkingSet64 -Maximum).Maximum`))
    if (v > 0) picoRendererMB = Math.round(v / MB)
  }
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.collectGarbage')
  const h = await cdp.send('Runtime.getHeapUsage')
  return { picoRendererMB, heapAposGcMB: r1(h.usedSize / MB), buffersAposGcMB: h.backingStorageSize == null ? null : r1(h.backingStorageSize / MB) }
}

const saida = {
  builds: ESPERADO,
  condicoes: { cpu: cpus()[0].model, nucleosLogicos: cpus().length, memoriaTotalMB: Math.round(totalmem() / MB), node: process.version, navegador: null, viewport: VIEWPORT, headless: true, inicio: retrato(), fim: null },
  amostras: [],
}
const gravar = () => writeFileSync(DESTINO, JSON.stringify(saida, null, 1) + '\n')

const servidores = [await servir('p6-antes'), await servir('p6-depois')]
try {
  for (let par = 0; par < PARES; par++) {
    const ordem = par % 2 ? [...LADOS].reverse() : LADOS
    for (const lado of ordem) {
      const livre = await aguardarMemoria()
      const cpuAntesPct = await usoDeCpu()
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
        saida.amostras.push({ cenario: c.id, lado, par, primeiroDoPar: lado === ordem[0], quando: new Date().toISOString(), memoriaLivreMB: livre, cpuAntesPct, ...t, ...mem })
        console.log(`par ${par + 1}/${PARES}  ${lado.padEnd(6)} visível ${t.visivelMs} ms  (livre ${livre} MB, cpu ${cpuAntesPct} %)`)
      } finally {
        await browser.close()
      }
    }
    gravar()
  }
  saida.condicoes.fim = retrato()
  gravar()
} catch (e) {
  saida.interrompido = String(e?.message ?? e)
  saida.condicoes.fim = retrato()
  gravar()
  throw e
} finally {
  for (const s of servidores) s.close()
}
