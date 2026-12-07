/**
 * P4 (Adarlan, vector integration): the D3r glyphs go through the GENERIC vector layer (camada-vetorial.ts), shared with Terrasen.
 * Covered here: raster x SVG equivalence, no duplication, global painting order across biomes, Terrasen master values with
 * Adarlan active, the independent on/off matrix, alignment under zoom/pan, mode switching, and "Adarlan off = previous behaviour".
 * The distribution, glyphs, palette, relief and clearings are NOT touched: the D3r plan is checked against its frozen fingerprint.
 */
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const W = 2400
const H = 1680
const AQUI = fileURLToPath(new URL('.', import.meta.url))
const MESTRE = JSON.parse(readFileSync(join(AQUI, 'mestre.json'), 'utf8')) as { casos: Record<string, { plano: { n: number; hash: string } }>; atualizacoes?: unknown[] }
const D3R = '7f407158'
/** Provisional R10 budget, per mode. */
const ORCAMENTO = { caminhos: 30000, bytes: 4 * 1024 * 1024 }

async function abrirApp(page: Page, consulta: string) {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })
  await page.goto(consulta)
  await page.waitForSelector('.leaflet-image-layer', { state: 'attached', timeout: 120_000 })
  await page.waitForTimeout(2500)
  return erros
}

/** Largest difference (px) between the VISIBLE raster and the VISIBLE symbol SVG. */
const desvio = (page: Page) =>
  page.evaluate(() => {
    const vis = (e: Element) => getComputedStyle(e).visibility === 'visible'
    const img = [...document.querySelectorAll('.leaflet-terrasenImg-pane img')].find(vis)
    const svg = [...document.querySelectorAll('.leaflet-terrasenSimbolos-pane svg')].find(vis)
    if (!img || !svg) return null
    const a = img.getBoundingClientRect()
    const s = svg.getBoundingClientRect()
    return Math.max(Math.abs(s.left - a.left), Math.abs(s.top - a.top), Math.abs(s.width - a.width), Math.abs(s.height - a.height))
  })

test.describe.configure({ mode: 'serial' })

interface Equivalencia {
  modo: string
  simbolos: { terrasen: number; adarlan: number }
  planosIguais: boolean
  fora: number
  dentro: number
  pixelsDaCaixa: number
  difAcima32: number
  difAcima96: number
  impressaoD3r: string
  hashTerrasen: { n: number; hash: string }
}

/** Renders every symbol in the raster, then raster-without-vector-biomes + the SVG rasterised on top, and compares them. */
async function equivalencia(page: Page, estado: { terrasen: string | null; adarlan: string | null }, estilo: 'colorido' | 'classico', papel: 0 | 1): Promise<Equivalencia> {
  return page.evaluate(
    async ({ estado, estilo, papel, W, H }) => {
      const T = await import('/src/lib/terreno.ts')
      const R = await import('/src/lib/biomas/registro.ts')
      const V = await import('/src/lib/biomas/camada-vetorial.ts')
      const modo = estilo === 'colorido' ? 'cor' : 'sepia'
      const fnv = (s: string) => {
        let x = 2166136261
        for (let i = 0; i < s.length; i++) {
          x ^= s.charCodeAt(i)
          x = Math.imul(x, 16777619) >>> 0
        }
        return x.toString(16)
      }
      type Planos = { ativo: { bioma: { id: string } }; plano: { glifos: { tipo: string; x: number; y: number; tam: number; neve: boolean; rot: number; v: number; origem: string }[] } }[]
      let planosRaster: Planos = []
      let planosVetor: Planos = []
      const cvRaster = T.renderTerrain(W, H, 11, estilo, 'v3', 'alta', { ativos: R.ativosDoEstado(estado, { vetor: false }), aoPlanejar: (p) => (planosRaster = p as never) })
      const cvVetor = T.renderTerrain(W, H, 11, estilo, 'v3', 'alta', { ativos: R.ativosDoEstado(estado, { vetor: true }), aoPlanejar: (p) => (planosVetor = p as never) })
      const svg = V.construirSvgBiomas(planosVetor as never, modo, W, H, papel)
      // a hidden, attached copy: getBBox needs layout, and the SVG is rasterised exactly as the browser draws it
      const caixa = document.createElement('div')
      caixa.style.cssText = `position:absolute;left:-9999px;top:0;width:${W}px;height:${H}px`
      svg.setAttribute('width', String(W))
      svg.setAttribute('height', String(H))
      caixa.appendChild(svg)
      document.body.appendChild(caixa)
      const mascara = new Uint8Array(W * H)
      for (const g of svg.querySelectorAll('g[data-i]')) {
        const b = (g as SVGGElement).getBBox()
        for (let y = Math.max(0, Math.floor(b.y - 2)); y < Math.min(H, Math.ceil(b.y + b.height + 2)); y++)
          for (let x = Math.max(0, Math.floor(b.x - 2)); x < Math.min(W, Math.ceil(b.x + b.width + 2)); x++) mascara[y * W + x] = 1
      }
      const xml = new XMLSerializer().serializeToString(svg)
      document.body.removeChild(caixa)
      const img = new Image()
      img.src = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }))
      await img.decode()
      const comp = document.createElement('canvas')
      comp.width = W
      comp.height = H
      const c2 = comp.getContext('2d')!
      c2.drawImage(cvVetor, 0, 0)
      c2.drawImage(img, 0, 0, W, H)
      const a = cvRaster.getContext('2d')!.getImageData(0, 0, W, H).data
      const b = c2.getImageData(0, 0, W, H).data
      let fora = 0
      let dentro = 0
      let caixaPx = 0
      let acima32 = 0
      let acima96 = 0
      for (let i = 0; i < W * H; i++) {
        const d = Math.max(Math.abs(a[i * 4]! - b[i * 4]!), Math.abs(a[i * 4 + 1]! - b[i * 4 + 1]!), Math.abs(a[i * 4 + 2]! - b[i * 4 + 2]!))
        if (mascara[i]) caixaPx++
        if (d === 0) continue
        if (!mascara[i]) fora++
        else {
          dentro++
          if (d > 32) acima32++
          if (d > 96) acima96++
        }
      }
      const de = (planos: Planos, id: string) => planos.find((p) => p.ativo.bioma.id === id)?.plano.glifos ?? []
      const lista = (gs: ReturnType<typeof de>) => gs.map((g) => [g.tipo, +g.x.toFixed(1), +g.y.toFixed(1), +g.tam.toFixed(2), g.neve ? 1 : 0, +g.rot.toFixed(3), +g.v.toFixed(3), g.origem])
      const ad = planosVetor.find((p) => p.ativo.bioma.id === 'adarlan') as unknown as { plano: { distribuicao?: { glifos: { tipo: string; x: number; y: number; tam: number; v: number }[] } } } | undefined
      const impressao = ad?.plano.distribuicao ? fnv(ad.plano.distribuicao.glifos.map((g) => `${g.tipo}:${g.x.toFixed(4)},${g.y.toFixed(4)},${g.tam.toFixed(4)},${g.v.toFixed(4)}`).join(';')) : ''
      const gT = de(planosVetor, 'terrasen')
      return {
        modo,
        simbolos: { terrasen: gT.length, adarlan: de(planosVetor, 'adarlan').length },
        planosIguais: JSON.stringify(planosVetor.map((p) => p.plano.glifos)) === JSON.stringify(planosRaster.map((p) => p.plano.glifos)),
        fora,
        dentro,
        pixelsDaCaixa: caixaPx,
        difAcima32: acima32,
        difAcima96: acima96,
        impressaoD3r: impressao,
        hashTerrasen: { n: gT.length, hash: fnv(JSON.stringify(lista(gT))) },
      }
    },
    { estado, estilo, papel, W, H },
  )
}

for (const [estilo, modo, valor] of [['colorido', 'cor', 'A2d3r'], ['classico', 'sepia', 'A3d3r']] as const) {
  for (const quem of ['adarlan', 'terrasen+adarlan'] as const) {
    test(`equivalência raster × SVG, sem duplicação e sem tocar Terrasen: ${modo}, ${quem}`, async ({ page }) => {
      await page.goto('/tests/navegador/pagina.html')
      const estado = { terrasen: quem === 'adarlan' ? null : 'AB', adarlan: valor }
      const r = await equivalencia(page, estado, estilo, 0)
      expect(r.modo).toBe(modo)
      // the D3r plan is the frozen one, and 56 glyphs are drawn by the SVG (the raster leaves them out)
      expect(r.impressaoD3r).toBe(D3R)
      expect(r.simbolos.adarlan).toBe(56)
      expect(r.simbolos.terrasen).toBe(quem === 'adarlan' ? 0 : 151)
      // the plan does not depend on where the symbols are drawn
      expect(r.planosIguais).toBe(true)
      // raster without the vector symbols + SVG == all-raster, OUTSIDE the symbols' boxes: nothing else moved, nothing duplicated
      expect(r.fora).toBe(0)
      expect(r.dentro).toBeGreaterThan(0)
      // inside the boxes the two renderers agree on the ink (anti-aliasing differs; the default relief now sits under the glyphs)
      expect(r.difAcima32 / r.pixelsDaCaixa, 'pixels com diferença forte dentro das caixas').toBeLessThan(0.02)
      // Terrasen: the master plan hash is unchanged with Adarlan active
      if (quem !== 'adarlan') expect(r.hashTerrasen).toEqual(MESTRE.casos[`11|${estilo}|raster`]!.plano)
    })
  }
}

test('ordem global de pintura: Terrasen e Adarlan intercalados por y, desempate pelo registro, sem duplicatas', async ({ page }) => {
  await page.goto('/tests/navegador/pagina.html')
  const r = await page.evaluate(async () => {
    const T = await import('/src/lib/terreno.ts')
    const R = await import('/src/lib/biomas/registro.ts')
    const V = await import('/src/lib/biomas/camada-vetorial.ts')
    const sai: Record<string, unknown> = { registro: R.BIOMAS_REFINADOS.map((b) => b.id) }
    for (const [estilo, modo, valor] of [['colorido', 'cor', 'A2d3r'], ['classico', 'sepia', 'A3d3r']] as const) {
      const montar = (estado: { terrasen: string | null; adarlan: string | null }) => {
        let planos: unknown[] = []
        T.renderTerrain(2400, 1680, 11, estilo, 'v3', 'alta', { ativos: R.ativosDoEstado(estado, { vetor: true }), aoPlanejar: (p) => (planos = p) })
        return V.construirSvgBiomas(planos as never, modo, 2400, 1680, 1)
      }
      const dois = montar({ terrasen: 'AB', adarlan: valor })
      const soT = montar({ terrasen: 'AB', adarlan: null })
      const soA = montar({ terrasen: null, adarlan: valor })
      const gs = [...dois.querySelectorAll('g[data-i]')]
      const chaves = gs.map((g) => `${g.getAttribute('data-bioma')}|${g.getAttribute('data-x')}|${g.getAttribute('data-y')}`)
      const interno = (svg: SVGSVGElement, b: string) => [...svg.querySelectorAll(`g[data-bioma="${b}"]`)].map((g) => g.innerHTML)
      sai[modo] = {
        total: gs.length,
        filhosDiretos: dois.children.length,
        is: gs.map((g) => Number(g.getAttribute('data-i'))),
        ys: gs.map((g) => Number(g.getAttribute('data-y'))),
        biomas: gs.map((g) => g.getAttribute('data-bioma')),
        unicos: new Set(chaves).size,
        trocas: gs.filter((g, k) => k > 0 && g.getAttribute('data-bioma') !== gs[k - 1]!.getAttribute('data-bioma')).length,
        // each biome draws the same markup as when it is alone: only the numbering/position in the global order differs
        terrasenIgual: JSON.stringify(interno(dois, 'terrasen')) === JSON.stringify(interno(soT, 'terrasen')),
        adarlanIgual: JSON.stringify(interno(dois, 'adarlan')) === JSON.stringify(interno(soA, 'adarlan')),
        contagens: { dois: [interno(dois, 'terrasen').length, interno(dois, 'adarlan').length], soT: soT.querySelectorAll('g[data-i]').length, soA: soA.querySelectorAll('g[data-i]').length },
        textoSemBioma: !V.textoDeReferencia(dois).includes('data-bioma'),
      }
    }
    return sai
  })
  expect(r.registro).toEqual(['terrasen', 'adarlan'])
  for (const modo of ['cor', 'sepia']) {
    const m = r[modo] as {
      total: number; filhosDiretos: number; is: number[]; ys: number[]; biomas: string[]; unicos: number; trocas: number
      terrasenIgual: boolean; adarlanIgual: boolean; contagens: { dois: number[]; soT: number; soA: number }; textoSemBioma: boolean
    }
    expect(m.total, modo).toBe(151 + 56)
    expect(m.filhosDiretos, modo).toBe(m.total)
    expect(m.is, modo).toEqual(m.is.map((_, k) => k))
    for (let k = 1; k < m.ys.length; k++) expect(m.ys[k]!, modo).toBeGreaterThanOrEqual(m.ys[k - 1]! - 0.05)
    expect(m.unicos, `${modo}: nenhum glifo duplicado`).toBe(m.total)
    // the biomes are geographically apart (Terrasen north, Adarlan centre): they only meet in a band of y, so a few alternations
    expect(m.trocas, `${modo}: os dois biomas se intercalam na faixa de y comum`).toBeGreaterThan(0)
    // a tie in y is broken by the registry order (Terrasen before Adarlan)
    for (let k = 1; k < m.ys.length; k++) if (m.ys[k] === m.ys[k - 1] && m.biomas[k] !== m.biomas[k - 1]) expect(m.biomas[k - 1], `${modo}: desempate`).toBe('terrasen')
    expect(m.terrasenIgual, modo).toBe(true)
    expect(m.adarlanIgual, modo).toBe(true)
    expect(m.contagens, modo).toEqual({ dois: [151, 56], soT: 151, soA: 56 })
    expect(m.textoSemBioma, modo).toBe(true)
  }
})

test('Adarlan desligado reproduz o comportamento anterior (mesmo raster e mesmo SVG)', async ({ page }) => {
  // an invalid value activates nothing: the app must be byte-identical to the URL without the parameter
  const snap = async (url: string) => {
    const erros = await abrirApp(page, url)
    const s = await page.evaluate(() => {
      const fnv = (t: string) => {
        let x = 2166136261
        for (let i = 0; i < t.length; i++) {
          x ^= t.charCodeAt(i)
          x = Math.imul(x, 16777619) >>> 0
        }
        return x.toString(16)
      }
      const img = document.querySelector('.leaflet-image-layer') as HTMLImageElement
      const svg = document.querySelector('.leaflet-terrasenSimbolos-pane svg')
      return { img: fnv(img.src), svg: svg ? fnv(svg.outerHTML) : null, search: location.search }
    })
    expect(erros, url).toEqual([])
    return s
  }
  const base = await snap('/?livro=7&lang=pt&terrasen=AB')
  const invalido = await snap('/?livro=7&lang=pt&terrasen=AB&adarlan=Z9')
  const sem = await snap('/?livro=7&lang=pt&terrasen=AB&adarlan=')
  expect(base.svg).not.toBeNull()
  expect(invalido.img).toBe(base.img)
  expect(invalido.svg).toBe(base.svg)
  expect(sem.img).toBe(base.img)
  expect(sem.svg).toBe(base.svg)
  // Adarlan P1 (ground only, no distribution) is not "off", but it must not add a single glyph to the SVG
  const p1 = await snap('/?livro=7&lang=pt&terrasen=AB&adarlan=A2')
  expect(p1.svg).toBe(base.svg)
  const nenhum = await snap('/?livro=7&lang=pt')
  expect(nenhum.svg).toBeNull()
})

test('matriz de ativação independente: Terrasen, Adarlan, os dois, nenhum e ?vetor=0', async ({ page }) => {
  const casos: [string, { svgs: number; adarlan: number; terrasen: number }][] = [
    ['/?livro=7&lang=pt', { svgs: 0, adarlan: 0, terrasen: 0 }],
    ['/?livro=7&lang=pt&terrasen=AB', { svgs: 1, adarlan: 0, terrasen: 151 }],
    ['/?livro=7&lang=pt&adarlan=A2d3r', { svgs: 1, adarlan: 56, terrasen: 0 }],
    ['/?livro=7&lang=pt&terrasen=AB&adarlan=A2d3r', { svgs: 1, adarlan: 56, terrasen: 151 }],
    ['/?livro=7&lang=pt&estilo=classico&terrasen=AB&adarlan=A3d3r', { svgs: 1, adarlan: 56, terrasen: 151 }],
    ['/?livro=7&lang=pt&estilo=classico&adarlan=A3d3r', { svgs: 1, adarlan: 56, terrasen: 0 }],
    // everything in the raster
    ['/?livro=7&lang=pt&terrasen=AB&adarlan=A2d3r&vetor=0', { svgs: 0, adarlan: 0, terrasen: 0 }],
    ['/?livro=7&lang=pt&adarlan=A2d3r&vetor=0', { svgs: 0, adarlan: 0, terrasen: 0 }],
  ]
  for (const [url, esperado] of casos) {
    const erros = await abrirApp(page, url)
    const r = await page.evaluate(() => {
      const svgs = document.querySelectorAll('.leaflet-terrasenSimbolos-pane svg')
      const svg = svgs[0]
      return {
        svgs: svgs.length,
        adarlan: svg ? svg.querySelectorAll('g[data-bioma="adarlan"]').length : 0,
        terrasen: svg ? svg.querySelectorAll('g[data-bioma="terrasen"]').length : 0,
        search: location.search,
      }
    })
    expect({ svgs: r.svgs, adarlan: r.adarlan, terrasen: r.terrasen }, url).toEqual(esperado)
    // the URL keeps every parameter it was opened with (vetor=0 included, also with Adarlan alone)
    const pedidos = new URLSearchParams(url.slice(2))
    const atuais = new URLSearchParams(r.search)
    for (const [k, v] of pedidos) expect(atuais.get(k), `${url}: ${k}`).toBe(v)
    expect(erros, url).toEqual([])
  }
  // papel is preserved with Adarlan alone too
  await abrirApp(page, '/?livro=7&lang=pt&estilo=classico&adarlan=A3d3r&papel=2')
  expect(await page.evaluate(() => new URLSearchParams(location.search).get('papel'))).toBe('2')
})

test('app com Terrasen e Adarlan: alinhamento 0 px em zoom, pan e durante a animação; símbolos identificados', async ({ page }) => {
  const erros = await abrirApp(page, '/?livro=7&lang=pt&terrasen=AB&adarlan=A2d3r')
  const est = await page.evaluate(() => {
    const svg = document.querySelector('.leaflet-terrasenSimbolos-pane svg')!
    return { grupos: svg.querySelectorAll('g[data-i]').length, terrasen: svg.querySelectorAll('g[data-bioma="terrasen"]').length, adarlan: svg.querySelectorAll('g[data-bioma="adarlan"]').length }
  })
  expect(est).toEqual({ grupos: 207, terrasen: 151, adarlan: 56 })
  const medidas: number[] = [(await desvio(page))!]
  for (let i = 0; i < 6; i++) {
    await page.click('.leaflet-control-zoom-in')
    await page.waitForTimeout(650)
    medidas.push((await desvio(page))!)
  }
  await page.mouse.move(640, 400)
  await page.mouse.down()
  await page.mouse.move(340, 330, { steps: 12 })
  await page.mouse.up()
  await page.waitForTimeout(400)
  medidas.push((await desvio(page))!)
  expect(Math.max(...medidas)).toBe(0)
  await page.evaluate(() => {
    const w = window as unknown as { __a: number[]; __l: number }
    w.__a = []
    const vis = (e: Element) => getComputedStyle(e).visibility === 'visible'
    const f = () => {
      const img = [...document.querySelectorAll('.leaflet-terrasenImg-pane img')].find(vis)
      const svg = [...document.querySelectorAll('.leaflet-terrasenSimbolos-pane svg')].find(vis)
      if (img && svg) {
        const a = img.getBoundingClientRect()
        const s = svg.getBoundingClientRect()
        w.__a.push(Math.max(Math.abs(s.left - a.left), Math.abs(s.top - a.top), Math.abs(s.width - a.width), Math.abs(s.height - a.height)))
      }
      w.__l = requestAnimationFrame(f)
    }
    f()
  })
  for (const b of ['out', 'out', 'in']) {
    await page.click(`.leaflet-control-zoom-${b}`)
    await page.waitForTimeout(800)
  }
  const anim = await page.evaluate(() => {
    const w = window as unknown as { __a: number[]; __l: number }
    cancelAnimationFrame(w.__l)
    return { quadros: w.__a.length, max: Math.max(...w.__a) }
  })
  expect(anim.quadros).toBeGreaterThan(20)
  expect(anim.max).toBe(0)
  expect(erros).toEqual([])
})

test('app com Adarlan: alternância colorido ↔ sépia coerente, um plano só, 56 glifos em cada modo', async ({ page }) => {
  const erros = await abrirApp(page, '/?livro=7&lang=pt&terrasen=AB&adarlan=A2d3r')
  await page.evaluate(() => {
    const w = window as unknown as { __t: { q: number; inc: number; nada: number }; __l: number }
    w.__t = { q: 0, inc: 0, nada: 0 }
    const idx = (n: Element[]) => n.findIndex((e) => getComputedStyle(e).visibility === 'visible')
    const f = () => {
      const imgs = [...document.querySelectorAll('.leaflet-terrasenImg-pane img')]
      const svgs = [...document.querySelectorAll('.leaflet-terrasenSimbolos-pane svg')]
      if (imgs.length && imgs.length === svgs.length) {
        w.__t.q++
        const a = idx(imgs)
        const b = idx(svgs)
        if (a !== b) w.__t.inc++
        if (a < 0 && b < 0) w.__t.nada++
      }
      w.__l = requestAnimationFrame(f)
    }
    f()
  })
  await page.click('text=Sépia')
  await page.waitForSelector('.painting', { state: 'detached', timeout: 120_000 }).catch(() => undefined)
  await page.waitForTimeout(500)
  for (const b of ['Colorido', 'Sépia', 'Colorido']) {
    await page.click(`text=${b}`)
    await page.waitForTimeout(600)
  }
  const t = await page.evaluate(() => {
    const w = window as unknown as { __t: { q: number; inc: number; nada: number }; __l: number }
    cancelAnimationFrame(w.__l)
    return w.__t
  })
  expect(t.q).toBeGreaterThan(30)
  expect(t.inc).toBe(0)
  expect(t.nada).toBe(0)
  const modos = await page.evaluate(() =>
    [...document.querySelectorAll('.leaflet-terrasenSimbolos-pane svg')].map((s) => ({ modo: (s as SVGSVGElement).dataset.modo, adarlan: s.querySelectorAll('g[data-bioma="adarlan"]').length, total: s.querySelectorAll('g[data-i]').length })),
  )
  expect(modos.sort((a, b) => String(a.modo).localeCompare(String(b.modo)))).toEqual([
    { modo: 'cor', adarlan: 56, total: 207 },
    { modo: 'sepia', adarlan: 56, total: 207 },
  ])
  expect(erros).toEqual([])
})

test('orçamento provisório R10 (diagnóstico): caminhos e bytes por modo com Terrasen + Adarlan', async ({ page }) => {
  await page.goto('/tests/navegador/pagina.html')
  const r = await page.evaluate(async () => {
    const T = await import('/src/lib/terreno.ts')
    const R = await import('/src/lib/biomas/registro.ts')
    const V = await import('/src/lib/biomas/camada-vetorial.ts')
    const sai: Record<string, { caminhos: number; bytes: number }> = {}
    for (const [estilo, modo, valor] of [['colorido', 'cor', 'A2d3r'], ['classico', 'sepia', 'A3d3r']] as const) {
      let planos: unknown[] = []
      T.renderTerrain(2400, 1680, 11, estilo, 'v3', 'alta', { ativos: R.ativosDoEstado({ terrasen: 'AB', adarlan: valor }, { vetor: true }), aoPlanejar: (p) => (planos = p) })
      const svg = V.construirSvgBiomas(planos as never, modo, 2400, 1680, 1)
      sai[modo] = { caminhos: svg.querySelectorAll('path').length, bytes: new Blob([svg.outerHTML]).size }
    }
    return sai
  })
  for (const modo of ['cor', 'sepia']) {
    expect(r[modo]!.caminhos, modo).toBeLessThan(ORCAMENTO.caminhos)
    expect(r[modo]!.bytes, modo).toBeLessThan(ORCAMENTO.bytes)
  }
})

test('os valores mestre não foram atualizados (atualizacoes continua vazio)', () => {
  expect(MESTRE.atualizacoes ?? []).toEqual([])
})
