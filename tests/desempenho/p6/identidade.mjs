// P6: for the 14 scenarios of the P5 matrix, on a production build, the full SHA-256 of the raster data URL and of the SVG markup,
// plus how many times the terrain was generated during the load. Not a timing run.
//   node tests/desempenho/p6/identidade.mjs antes|depois
//
// Counting: every `renderTerrain` call allocates exactly one Float32Array(W * H), and nothing else allocates that size. So the
// number of such allocations is both the number of terrain generations and the number of `renderTerrain` calls; a load makes one
// top-level call, and every call above that one is nested.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BUILDS, CENARIOS, PORTAS, RAIZ, VIEWPORT, abrirNavegador, esperarPronto, instalarSonda, servir, urlDe } from '../p5/base.mjs'

const rotulo = process.argv[2]
if (!['antes', 'depois'].includes(rotulo)) throw new Error('uso: identidade.mjs antes|depois')
const build = `p6-${rotulo}`
PORTAS[build] = rotulo === 'antes' ? 5304 : 5305
const commit = readFileSync(join(BUILDS, `${build}.commit`), 'utf8').trim()
const sha = (s) => createHash('sha256').update(s).digest('hex')

const servidor = await servir(build)
const browser = await abrirNavegador()
const out = { commit, navegador: browser.version(), cenarios: {} }
try {
  for (const c of CENARIOS.filter((c) => c.build === 'normal')) {
    const page = await browser.newPage({ viewport: VIEWPORT })
    const erros = []
    page.on('pageerror', (e) => erros.push(e.message))
    await page.addInitScript((alvo) => {
      window.__terrenos = 0
      window.Float32Array = new Proxy(window.Float32Array, {
        construct(t, args, nt) {
          if (args[0] === alvo) window.__terrenos++
          return Reflect.construct(t, args, nt)
        },
      })
    }, 2400 * 1680)
    await instalarSonda(page, c)
    await page.goto(urlDe(c, build), { waitUntil: 'commit' })
    await esperarPronto(page)
    const s = await page.evaluate(() => ({
      img: document.querySelector('.leaflet-image-layer').src,
      svg: document.querySelector('.leaflet-terrasenSimbolos-pane svg')?.outerHTML ?? '',
      terrenos: window.__terrenos,
    }))
    if (erros.length) throw new Error(`${c.id}: ${erros.join(' | ')}`)
    out.cenarios[c.id] = { raster: sha(s.img), svg: s.svg ? sha(s.svg) : null, geracoesDeTerreno: s.terrenos, chamadasAninhadas: s.terrenos - 1 }
    console.log(c.id, out.cenarios[c.id].raster.slice(0, 12), out.cenarios[c.id].svg?.slice(0, 12) ?? '-', `terrenos: ${s.terrenos}`)
    await page.close()
  }
} finally {
  await browser.close()
  servidor.close()
}
const pasta = join(RAIZ, 'docs', 'biomas', 'adarlan', 'p6')
mkdirSync(pasta, { recursive: true })
writeFileSync(join(pasta, `p6-identidade-${rotulo}.json`), JSON.stringify(out, null, 1) + '\n')
