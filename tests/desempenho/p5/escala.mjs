// P5 scalability, on the instrumented build (it exposes the generic functions as window.__lib).
//   node tests/desempenho/p5/escala.mjs
// 1) structural complexity per biome and per glyph type: paths, DOM elements, bytes, raw and gzip size;
// 2) cost of building, inserting and painting the SVG for each biome;
// 3) a SYNTHETIC scaling curve: the combined SVG replicated 1x, 2x, 4x, 6x (copies shifted a few pixels), measuring build
//    (parse), insertion (layout forced), time to the next painted frame and frame intervals during a scale animation.
//    It is a probe of growth, not a prediction for a real biome.
import { gzipSync } from 'node:zlib'
import { VIEWPORT, abrirNavegador, esperarPronto, gravar, instalarSonda, resumo, servir, urlDe, cenario } from './base.mjs'

const servidor = await servir('diag')
const saida = { iniciado: new Date().toISOString(), complexidade: {}, escala: {} }
try {
  const c = cenario('normal|cor|nenhum|padrao')
  const abrir = async () => {
    const browser = await abrirNavegador()
    const page = await browser.newPage({ viewport: VIEWPORT })
    await instalarSonda(page, c)
    await page.goto(urlDe(c, 'diag'), { waitUntil: 'commit' })
    await esperarPronto(page)
    return { browser, page }
  }
  const CONJUNTOS = { terrasen: { terrasen: 'AB', adarlan: null }, adarlan: { terrasen: null, adarlan: 'x' }, ambos: { terrasen: 'AB', adarlan: 'x' } }
  /** Plans once per mode and keeps the SVG markup of each set in the page. */
  const preparar = (page) =>
    page.evaluate((CONJUNTOS) => {
      const { T, R, V } = window.__lib
      window.__markup = {}
      for (const [estilo, modo, valor] of [['colorido', 'cor', 'A2d3r'], ['classico', 'sepia', 'A3d3r']]) {
        for (const [nome, e] of Object.entries(CONJUNTOS)) {
          let planos
          T.renderTerrain(2400, 1680, 11, estilo, 'v3', 'alta', { ativos: R.ativosDoEstado({ terrasen: e.terrasen, adarlan: e.adarlan ? valor : null }, { vetor: true }), aoPlanejar: (p) => (planos = p) })
          const construir = []
          let svg
          for (let i = 0; i < 15; i++) {
            const t0 = performance.now()
            svg = V.construirSvgBiomas(planos, modo, 2400, 1680, 1)
            construir.push(performance.now() - t0)
          }
          const tipos = {}
          const glifos = V.ordenarParaPintura(planos, modo)
          ;[...svg.children].filter((x) => x.matches('g[data-i]')).forEach((g) => {
            const s = glifos[Number(g.getAttribute('data-i'))]
            const k = `${s.bioma}:${s.g.tipo}`
            const t = (tipos[k] ??= { glifos: 0, caminhos: 0, elementos: 0, bytes: 0 })
            t.glifos++
            t.caminhos += g.querySelectorAll('path').length
            t.elementos += g.querySelectorAll('*').length + 1
            t.bytes += new Blob([g.outerHTML]).size
          })
          window.__markup[`${modo}|${nome}`] = { texto: svg.outerHTML, construir, tipos, glifos: glifos.length, caminhos: svg.querySelectorAll('path').length, elementos: svg.querySelectorAll('*').length + 1 }
        }
      }
      return window.__markup
    }, CONJUNTOS)

  /** Inserts k copies of the set's SVG over the page and measures; everything is removed afterwards. */
  const medir = (page, chave, k) =>
    page.evaluate(
      async ({ chave, k }) => {
        const base = window.__markup[chave].texto
        const quadro = () => new Promise((r) => requestAnimationFrame(() => r(performance.now())))
        const abre = base.slice(0, base.indexOf('>') + 1)
        const dentro = base.slice(abre.length, base.lastIndexOf('</svg>'))
        // copy i is shifted so that it does not paint exactly over the others
        const texto = abre + Array.from({ length: k }, (_, i) => (i === 0 ? dentro : `<g transform="translate(${(i % 3) * 37 - 37} ${i * 23})">${dentro}</g>`)).join('') + '</svg>'
        document.querySelector('#app').style.display = 'none'
        const caixa = document.createElement('div')
        caixa.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:896px;transform-origin:50% 50%;will-change:auto'
        document.body.appendChild(caixa)
        await quadro()
        await quadro()
        const t0 = performance.now()
        const molde = document.createElement('template')
        molde.innerHTML = texto
        const svg = molde.content.firstElementChild
        svg.setAttribute('width', '1280')
        svg.setAttribute('height', '896')
        const t1 = performance.now()
        caixa.appendChild(svg)
        svg.getBoundingClientRect()
        const t2 = performance.now()
        await quadro()
        const t3 = await quadro()
        // scale animation like a Leaflet zoom (250 ms CSS transition), six times
        const quadros = []
        let u = performance.now()
        let ligado = true
        const f = () => {
          const n = performance.now()
          quadros.push(n - u)
          u = n
          if (ligado) requestAnimationFrame(f)
        }
        requestAnimationFrame(f)
        caixa.style.transition = 'transform 0.25s cubic-bezier(0,0,0.25,1)'
        for (const s of [2, 1, 2, 4, 2, 1]) {
          caixa.style.transform = `scale(${s})`
          await new Promise((r) => setTimeout(r, 600))
        }
        ligado = false
        caixa.remove()
        document.querySelector('#app').style.display = ''
        return { analisarMs: t1 - t0, inserirMs: t2 - t1, ateQuadroPintadoMs: t3 - t2, caminhos: svg.querySelectorAll('path').length, bytes: texto.length, quadros: quadros.slice(1) }
      },
      { chave, k },
    )

  const { browser, page } = await abrir()
  const markup = await preparar(page)
  for (const [chave, m] of Object.entries(markup)) {
    const bytes = Buffer.byteLength(m.texto)
    saida.complexidade[chave] = {
      glifos: m.glifos,
      caminhos: m.caminhos,
      elementosDom: m.elementos,
      bytes,
      bytesGzip: gzipSync(m.texto).length,
      caminhosPorGlifo: +(m.caminhos / m.glifos).toFixed(1),
      bytesPorGlifo: Math.round(bytes / m.glifos),
      construirMs: resumo(m.construir),
      porTipo: m.tipos,
    }
  }
  await browser.close()
  console.log('complexidade ok')

  const casos = [...['cor', 'sepia'].flatMap((m) => ['terrasen', 'adarlan', 'ambos'].map((n) => [`${m}|${n}`, 1])), ...['cor', 'sepia'].flatMap((m) => [2, 4, 6].map((k) => [`${m}|ambos`, k]))]
  const bruto = {}
  for (let rodada = 0; rodada < 5; rodada++) {
    const { browser, page } = await abrir()
    await preparar(page)
    for (const [chave, k] of rodada % 2 ? [...casos].reverse() : casos) (bruto[`${chave}|${k}x`] ??= []).push(await medir(page, chave, k))
    await browser.close()
    console.log('escala rodada', rodada + 1)
  }
  for (const [chave, v] of Object.entries(bruto)) {
    const quadros = v.flatMap((x) => x.quadros)
    quadros.sort((a, b) => a - b)
    const q = (p) => Math.round(quadros[Math.floor((quadros.length - 1) * p)] * 10) / 10
    saida.escala[chave] = {
      caminhos: v[0].caminhos,
      bytes: v[0].bytes,
      analisarMs: resumo(v.map((x) => x.analisarMs)),
      inserirMs: resumo(v.map((x) => x.inserirMs)),
      ateQuadroPintadoMs: resumo(v.map((x) => x.ateQuadroPintadoMs)),
      quadros: { n: quadros.length, mediana: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1), acima33: quadros.filter((x) => x > 33.4).length, acima50: quadros.filter((x) => x > 50).length },
    }
  }
  saida.escalaBruta = bruto
  gravar('p5-escala.json', saida)
} finally {
  servidor.close()
}
