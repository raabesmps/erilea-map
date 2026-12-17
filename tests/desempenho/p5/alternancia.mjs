// P5 mode switching, separate from loading. Each run: load the scenario (in its own mode), then switch 4 times
// (1st = first time the other mode is painted; 2nd = back to a mode already painted; 3rd and 4th = both cached).
//   node tests/desempenho/p5/alternancia.mjs [--n 10]
//   node tests/desempenho/p5/alternancia.mjs --decompor [--n 5]     instrumented build, spans of each switch
import { CENARIOS, VIEWPORT, abrirNavegador, embaralhar, esperarPronto, gravar, instalarSonda, memoriaLivreMB, servir, temSvg, trocarModo, urlDe } from './base.mjs'

const decompor = process.argv.includes('--decompor')
const iN = process.argv.indexOf('--n')
const N = iN >= 0 ? Number(process.argv[iN + 1]) : decompor ? 5 : 10
const cenarios = decompor ? CENARIOS.filter((c) => c.build === 'normal') : CENARIOS
const arquivo = decompor ? 'p5-alternancia-decomposta-bruto.json' : 'p5-alternancia-bruto.json'

const servidores = decompor ? [await servir('diag')] : [await servir('normal'), await servir('ref')]
const saida = { iniciado: new Date().toISOString(), rodadas: N, amostras: [] }
try {
  for (let rodada = 0; rodada < N; rodada++) {
    const ordem = embaralhar(cenarios, 2000 + rodada)
    for (const c of ordem) {
      const browser = await abrirNavegador()
      saida.navegador = browser.version()
      const livre = memoriaLivreMB()
      try {
        const page = await browser.newPage({ viewport: VIEWPORT })
        await instalarSonda(page, c)
        await page.goto(urlDe(c, decompor ? 'diag' : c.build), { waitUntil: 'commit', timeout: 600_000 })
        await esperarPronto(page)
        await page.waitForTimeout(500)
        const outro = c.modo === 'cor' ? 'sepia' : 'cor'
        const trocas = []
        for (const [i, alvo] of [outro, c.modo, outro, c.modo].entries()) {
          const r = await trocarModo(page, alvo, temSvg(c))
          if (!decompor) delete r.spans
          trocas.push({ ordem: i + 1, para: alvo, ...r })
          await page.waitForTimeout(400)
        }
        saida.amostras.push({ cenario: c.id, rodada, memoriaLivreMB: livre, trocas })
        console.log(`r${rodada + 1}/${N} ${c.id}: ${trocas.map((t) => t.ms).join(' / ')} ms`)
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
