// P5 Chrome traces, in rounds SEPARATE from the timing runs (tracing slows the page down).
//   node tests/desempenho/p5/rastros.mjs
// For each scenario: (a) one traced load: main-thread self time per category until the map is visible;
// (b) three traced zoom sequences: for every frame above 33.3 ms, what each thread was doing inside that frame.
// Raw traces stay in .portao/traces/p5/ (open them in Chrome DevTools > Performance > Load profile).
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TRACES, VIEWPORT, abrirNavegador, cenario, esperarPronto, gravar, instalarSonda, segmento, servir, urlDe, zoomDeTeclado } from './base.mjs'
import { analisar } from './analise-rastro.mjs'

const IDS = ['normal|cor|nenhum|padrao', 'normal|cor|terrasen|vetor', 'normal|cor|adarlan|vetor', 'normal|cor|ambos|vetor', 'normal|cor|ambos|raster', 'normal|sepia|ambos|vetor']
const REPETICOES = 3
const CATEGORIAS = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'blink.user_timing', 'blink', 'cc', 'gpu', 'v8', 'v8.execute', 'disabled-by-default-v8.gc', 'loading']
mkdirSync(TRACES, { recursive: true })

const servidor = await servir('normal')
const saida = { iniciado: new Date().toISOString(), carga: {}, zoom: {} }
try {
  for (const id of IDS) {
    const c = cenario(id)
    const nome = id.replace(/\|/g, '_')
    // (a) load
    {
      const browser = await abrirNavegador()
      const page = await browser.newPage({ viewport: VIEWPORT })
      await instalarSonda(page, c)
      const arq = join(TRACES, `carga_${nome}.json`)
      await browser.startTracing(page, { path: arq, categories: CATEGORIAS })
      await page.goto(urlDe(c), { waitUntil: 'commit', timeout: 600_000 })
      await page.waitForFunction(() => window.__p5?.visivel != null, undefined, { timeout: 600_000, polling: 100 })
      await page.evaluate(() => performance.mark('mapa-visivel'))
      await browser.stopTracing()
      await browser.close()
      saida.carga[id] = analisar(JSON.parse(readFileSync(arq, 'utf8'))).carga
      console.log('carga', id)
    }
    // (b) zoom
    saida.zoom[id] = []
    for (let k = 0; k < REPETICOES; k++) {
      const browser = await abrirNavegador()
      const page = await browser.newPage({ viewport: VIEWPORT })
      await instalarSonda(page, c)
      await page.goto(urlDe(c), { waitUntil: 'commit', timeout: 600_000 })
      await esperarPronto(page)
      await page.waitForTimeout(1500)
      const arq = join(TRACES, `zoom_${nome}_${k + 1}.json`)
      await browser.startTracing(page, { path: arq, categories: CATEGORIAS })
      const s = await segmento(page, () => zoomDeTeclado(page, '+++---'))
      await browser.stopTracing()
      await browser.close()
      const a = analisar(JSON.parse(readFileSync(arq, 'utf8')))
      saida.zoom[id].push({ rodada: k + 1, quadrosAcima33: s.quadros.filter((x) => x > 33.4), quadrosAcima50: s.quadros.filter((x) => x > 50).length, quadrosLongos: a.quadrosLongos, totalPorThread: a.total })
      console.log('zoom', id, k + 1, '>33:', s.quadros.filter((x) => x > 33.4).length)
    }
    gravar('p5-rastros.json', saida)
  }
} finally {
  servidor.close()
}
