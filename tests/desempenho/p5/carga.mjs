// P5 load measurements.
//   node tests/desempenho/p5/carga.mjs [--n 10]            cold + warm loads of every scenario, normal and reference builds
//   node tests/desempenho/p5/carga.mjs --decompor [--n 5]  cold loads of the instrumented build, with the spans of every stage
// Cold = a NEW browser process (empty HTTP and code caches). Warm = reload of the same page right after.
// Every round runs all scenarios in a different shuffled order. Results are written after every round.
import { CENARIOS, VIEWPORT, abrirNavegador, embaralhar, esperarPronto, gravar, instalarSonda, memoriaLivreMB, servir, urlDe } from './base.mjs'

const decompor = process.argv.includes('--decompor')
const iN = process.argv.indexOf('--n')
const N = iN >= 0 ? Number(process.argv[iN + 1]) : decompor ? 5 : 10
const cenarios = decompor ? CENARIOS.filter((c) => c.build === 'normal') : CENARIOS
const arquivo = decompor ? 'p5-decomposicao-bruto.json' : 'p5-carga-bruto.json'

const servidores = decompor ? [await servir('diag')] : [await servir('normal'), await servir('ref')]
const saida = { iniciado: new Date().toISOString(), rodadas: N, navegador: null, amostras: [] }
try {
  for (let rodada = 0; rodada < N; rodada++) {
    const ordem = embaralhar(cenarios, 1000 + rodada)
    for (const [posicao, c] of ordem.entries()) {
      const browser = await abrirNavegador()
      saida.navegador = browser.version()
      const livre = memoriaLivreMB()
      try {
        const page = await browser.newPage({ viewport: VIEWPORT })
        const erros = []
        page.on('pageerror', (e) => erros.push(e.message))
        await instalarSonda(page, c)
        const base = { cenario: c.id, rodada, posicao, memoriaLivreMB: livre }
        await page.goto(urlDe(c, decompor ? 'diag' : c.build), { waitUntil: 'commit', timeout: 600_000 })
        const frio = await esperarPronto(page)
        if (decompor) {
          const extra = await page.evaluate(() => ({ spans: window.__diag ?? [], codificar: window.__p5.codificar, decodificar: window.__p5.decodificar, longas: window.__p5.longas, prontoDom: window.__p5.prontoDom }))
          saida.amostras.push({ ...base, cache: 'frio', ...frio, ...extra })
        } else {
          saida.amostras.push({ ...base, cache: 'frio', ...frio })
          await page.reload({ waitUntil: 'commit', timeout: 600_000 })
          saida.amostras.push({ ...base, cache: 'quente', ...(await esperarPronto(page)) })
        }
        if (erros.length) throw new Error(erros.join(' | '))
        console.log(`r${rodada + 1}/${N} ${posicao + 1}/${ordem.length} ${c.id}: visível ${frio.visivelMs} ms (livre ${livre} MB)`)
      } finally {
        await browser.close()
      }
    }
    gravar(arquivo, saida)
  }
  saida.terminado = new Date().toISOString()
  gravar(arquivo, saida)
} finally {
  for (const s of servidores) s.close()
}
