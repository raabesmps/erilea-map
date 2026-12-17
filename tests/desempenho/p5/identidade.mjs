// P5: proof that the instrumented build draws exactly what the normal one draws: for every scenario, the SHA-256 of the raster
// data URL and of the SVG markup must be identical. Also records one span list per scenario (sanity of the instrumentation).
//   node tests/desempenho/p5/identidade.mjs
import { createHash } from 'node:crypto'
import { CENARIOS, VIEWPORT, abrirNavegador, esperarPronto, gravar, instalarSonda, servir, urlDe } from './base.mjs'

const servidores = [await servir('normal'), await servir('diag')]
const browser = await abrirNavegador()
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16)
const out = {}
let falhas = 0
try {
  for (const c of CENARIOS.filter((c) => c.build === 'normal')) {
    const r = {}
    for (const build of ['normal', 'diag']) {
      const page = await browser.newPage({ viewport: VIEWPORT })
      const erros = []
      page.on('pageerror', (e) => erros.push(e.message))
      await instalarSonda(page, c)
      await page.goto(urlDe(c, build), { waitUntil: 'commit' })
      await esperarPronto(page)
      const s = await page.evaluate(() => ({
        img: document.querySelector('.leaflet-image-layer').src,
        svg: document.querySelector('.leaflet-terrasenSimbolos-pane svg')?.outerHTML ?? '',
        spans: (window.__diag ?? []).map((e) => e.n),
      }))
      if (erros.length) throw new Error(`${c.id} ${build}: ${erros.join(' | ')}`)
      r[build] = { raster: sha(s.img), svg: s.svg ? sha(s.svg) : null }
      if (build === 'diag') r.spans = [...new Set(s.spans)]
      else if (s.spans.length) throw new Error('o build normal contém instrumentação')
      await page.close()
    }
    r.identico = r.normal.raster === r.diag.raster && r.normal.svg === r.diag.svg
    if (!r.identico) falhas++
    out[c.id] = r
    console.log(r.identico ? 'igual ' : 'DIFERE', c.id)
  }
  gravar('p5-identidade.json', out)
} finally {
  await browser.close()
  for (const s of servidores) s.close()
}
if (falhas) process.exit(1)
