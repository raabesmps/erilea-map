// Adarlan P4 (vector integration): visual comparisons from the REAL app + initial diagnostics (paths, bytes, times).
// Not part of the gate (images for visual review, timings depend on the machine). Output: docs/biomas/adarlan/p4/.
//   node tests/adarlan/integracao-p4.mjs   (run it from PowerShell)
// The dev server is started through scripts/servidor-guardado.mjs (it dies with this script). Writes NO fixture and NO master value.
// Raster x SVG: the same URL with and without ?vetor=0, same viewport, same interaction path; the sheets stack
// [raster / vector / difference x4] and report how many pixels of the map area differ.
import { chromium } from '@playwright/test'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createConnection } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SAIDA = join(RAIZ, 'docs', 'biomas', 'adarlan', 'p4')
const PORTA = 5203
const BASE = `http://localhost:${PORTA}`
mkdirSync(SAIDA, { recursive: true })

let servidor
function limpar() {
  if (!servidor?.pid) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(servidor.pid), '/T', '/F'], { stdio: 'ignore' })
  else servidor.kill('SIGKILL')
}
process.on('exit', limpar)
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130))
const aberta = (porta) =>
  new Promise((r) => {
    const c = createConnection({ port: porta, host: 'localhost' })
    c.once('connect', () => (c.destroy(), r(true)))
    c.once('error', () => r(false))
  })
if (await aberta(PORTA)) throw new Error(`porta ${PORTA} ocupada`)
servidor = spawn(process.execPath, [join(RAIZ, 'scripts', 'servidor-guardado.mjs'), String(PORTA), String(process.pid)], { cwd: RAIZ, stdio: 'ignore' })
for (let i = 0; i < 180 && !(await aberta(PORTA)); i++) await new Promise((r) => setTimeout(r, 500))

const MODOS = [
  { nome: 'cor', estilo: '', adarlan: 'A2d3r' },
  { nome: 'sepia', estilo: '&estilo=classico', adarlan: 'A3d3r' },
]
const url = (m, { vetor = true, terrasen = true, adarlan = true } = {}) =>
  `${BASE}/?livro=7&lang=pt${m.estilo}${terrasen ? '&terrasen=AB' : ''}${adarlan ? `&adarlan=${m.adarlan}` : ''}${vetor ? '' : '&vetor=0'}`
const med = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
const r1 = (x) => Math.round(x * 10) / 10

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const dados = { gerado: new Date().toISOString(), escalas: {}, estaticas: {}, tempos: {}, quadros: {} }
try {
  // ---------------------------------------------------------------------------------------------------------------- static diagnostics
  {
    const page = await browser.newPage()
    page.on('pageerror', (e) => console.error('[erro]', e.message))
    await page.goto(`${BASE}/tests/navegador/pagina.html`)
    dados.estaticas = await page.evaluate(async () => {
      const T = await import('/src/lib/terreno.ts')
      const R = await import('/src/lib/biomas/registro.ts')
      const V = await import('/src/lib/biomas/camada-vetorial.ts')
      const med = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
      const gz = async (texto) => {
        const s = new Blob([texto]).stream().pipeThrough(new CompressionStream('gzip'))
        return (await new Response(s).blob()).size
      }
      const sai = {}
      for (const [estilo, modo, valor] of [['colorido', 'cor', 'A2d3r'], ['classico', 'sepia', 'A3d3r']]) {
        const casos = { 'terrasen': { terrasen: 'AB', adarlan: null }, 'adarlan': { terrasen: null, adarlan: valor }, 'terrasen+adarlan': { terrasen: 'AB', adarlan: valor } }
        sai[modo] = {}
        for (const [nome, estado] of Object.entries(casos)) {
          let planos = []
          const tr = []
          for (let i = 0; i < 3; i++) {
            const t0 = performance.now()
            T.renderTerrain(2400, 1680, 11, estilo, 'v3', 'alta', { ativos: R.ativosDoEstado(estado, { vetor: true }), aoPlanejar: (p) => (planos = p) })
            tr.push(performance.now() - t0)
          }
          const tc = []
          let svg
          for (let i = 0; i < 5; i++) {
            const t0 = performance.now()
            svg = V.construirSvgBiomas(planos, modo, 2400, 1680, 1)
            tc.push(performance.now() - t0)
          }
          const texto = svg.outerHTML
          const porBioma = {}
          for (const g of svg.querySelectorAll('g[data-i]')) {
            const b = g.getAttribute('data-bioma')
            const e = (porBioma[b] ??= { simbolos: 0, caminhos: 0, bytes: 0 })
            e.simbolos++
            e.caminhos += g.querySelectorAll('path').length
            e.bytes += new Blob([g.outerHTML]).size
          }
          sai[modo][nome] = {
            simbolos: svg.querySelectorAll('g[data-i]').length,
            caminhos: svg.querySelectorAll('path').length,
            elementos: svg.querySelectorAll('*').length,
            bytes: new Blob([texto]).size,
            bytesGzip: await gz(texto),
            porBioma,
            msRenderComPlano: Math.round(med(tr)),
            msConstruirSvg: Math.round(med(tc) * 10) / 10,
          }
        }
        // the same render with every symbol in the raster (what ?vetor=0 does)
        const tr = []
        for (let i = 0; i < 3; i++) {
          const t0 = performance.now()
          T.renderTerrain(2400, 1680, 11, estilo, 'v3', 'alta', { ativos: R.ativosDoEstado({ terrasen: 'AB', adarlan: valor }, { vetor: false }) })
          tr.push(performance.now() - t0)
        }
        sai[modo].msRenderTudoNoRaster = Math.round(med(tr))
        const t0 = performance.now()
        T.renderTerrain(2400, 1680, 11, estilo, 'v3', 'alta', { ativos: R.ativosDoEstado({ terrasen: 'AB', adarlan: null }, { vetor: false }) })
        sai[modo].msRenderSoTerrasenRaster = Math.round(performance.now() - t0)
      }
      return sai
    })
    await page.close()
    console.log('estáticas medidas')
  }

  // ---------------------------------------------------------------------------------------------------------------- the app, step by step
  const ESCALAS = [
    { nome: 'continental', cliques: 0 },
    { nome: 'nativa', cliques: -1 }, // until the map scale reaches 1 (zoom 0)
    { nome: 'zoom-maximo', cliques: -2 }, // until the zoom control stops (1.5)
  ]
  const abrir = async (m, opcoes) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 760 } })
    page.on('pageerror', (e) => console.error('[erro]', e.message))
    await page.addInitScript(() => {
      // pins and labels would cover the glyphs: this comparison is about the symbol layers
      const css = document.createElement('style')
      css.textContent = '.leaflet-marker-pane,.leaflet-tooltip-pane,.leaflet-shadow-pane,.leaflet-popup-pane{display:none!important}'
      document.addEventListener('DOMContentLoaded', () => document.head.appendChild(css))
    })
    await page.goto(url(m, opcoes))
    await page.waitForSelector('.leaflet-image-layer', { state: 'attached', timeout: 180_000 })
    await page.waitForTimeout(2500)
    return page
  }
  const escala = (page) =>
    page.evaluate(() => {
      const vis = (e) => getComputedStyle(e).visibility === 'visible'
      const img = [...document.querySelectorAll('.leaflet-image-layer')].find(vis)
      return img ? img.getBoundingClientRect().width / 2400 : 0
    })
  // the nearest Terrasen/Adarlan pair (in map pixels): the place where both biomes are on screen together
  const alvoDoMapa = async (page) =>
    page.evaluate(() => {
      const svg = document.querySelector('.leaflet-terrasenSimbolos-pane svg')
      const pt = (b) => [...svg.querySelectorAll(`g[data-bioma="${b}"]`)].map((g) => [Number(g.getAttribute('data-x')), Number(g.getAttribute('data-y'))])
      const T = pt('terrasen')
      const A = pt('adarlan')
      let melhor = { d: 1e9 }
      for (const t of T) for (const a of A) {
        const d = Math.hypot(t[0] - a[0], t[1] - a[1])
        if (d < melhor.d) melhor = { d, x: (t[0] + a[0]) / 2, y: (t[1] + a[1]) / 2 }
      }
      return melhor
    })
  const centrar = async (page, alvo) => {
    for (let k = 0; k < 2; k++) {
      const p = await page.evaluate((a) => {
        const vis = (e) => getComputedStyle(e).visibility === 'visible'
        const img = [...document.querySelectorAll('.leaflet-image-layer')].find(vis)
        const r = img.getBoundingClientRect()
        const c = document.querySelector('.leaflet-container').getBoundingClientRect()
        const s = r.width / 2400
        return { dx: c.left + c.width / 2 - (r.left + a.x * s), dy: c.top + c.height / 2 - (r.top + a.y * s), cx: c.left + c.width / 2, cy: c.top + c.height / 2 }
      }, alvo)
      await page.mouse.move(p.cx, p.cy)
      await page.mouse.down()
      await page.mouse.move(p.cx + p.dx, p.cy + p.dy, { steps: 14 })
      await page.mouse.up()
      await page.waitForTimeout(700)
    }
  }
  const ate = async (page, alvoEscala, alvo) => {
    for (let i = 0; i < 12; i++) {
      const s = await escala(page)
      if (alvoEscala === 'max' ? false : s >= alvoEscala - 1e-6) break
      if (alvoEscala === 'max') {
        const desab = await page.evaluate(() => document.querySelector('.leaflet-control-zoom-in').classList.contains('leaflet-disabled'))
        if (desab) break
      }
      await centrar(page, alvo)
      await page.click('.leaflet-control-zoom-in')
      await page.waitForTimeout(900)
    }
    await centrar(page, alvo)
  }
  const tirar = async (page, m, opcoes, alvoDado) => {
    const out = {}
    const alvo = alvoDado ?? (await alvoDoMapa(page))
    out.alvo = alvo
    const caixa = await page.evaluate(() => {
      const c = document.querySelector('.leaflet-container').getBoundingClientRect()
      return { x: Math.max(0, c.left), y: Math.max(0, c.top), width: c.width, height: c.height }
    })
    out.continental = await page.screenshot({ clip: caixa })
    out.escalaContinental = await escala(page)
    await ate(page, 1, alvo)
    out.nativa = await page.screenshot({ clip: caixa })
    out.escalaNativa = await escala(page)
    await ate(page, 'max', alvo)
    out.maximo = await page.screenshot({ clip: caixa })
    out.escalaMaxima = await escala(page)
    return out
  }

  const capturas = {}
  for (const m of MODOS) {
    for (const [rotulo, opcoes] of [['vetor', { vetor: true }], ['raster', { vetor: false }]]) {
      const page = await abrir(m, opcoes)
      capturas[`${m.nome}|${rotulo}`] = await tirar(page, m, opcoes, rotulo === 'raster' ? capturas[`${m.nome}|vetor`].alvo : undefined)
      await page.close()
      console.log('capturas', m.nome, rotulo)
    }
  }

  // ---------------------------------------------------------------------------------------------------------------- sheets (decoded in a blank page)
  const folha = await browser.newPage()
  await folha.goto('about:blank')
  for (const m of MODOS) {
    for (const esc of [['continental', 'escalaContinental'], ['nativa', 'escalaNativa'], ['maximo', 'escalaMaxima']]) {
      const a = capturas[`${m.nome}|raster`]
      const b = capturas[`${m.nome}|vetor`]
      const r = await folha.evaluate(
        async ({ A, B, rotuloA, rotuloB, titulo }) => {
          const dec = async (s) => createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob())
          const ia = await dec(A)
          const ib = await dec(B)
          const w = ia.width
          const h = ia.height
          const ca = new OffscreenCanvas(w, h)
          const cb = new OffscreenCanvas(w, h)
          const ga = ca.getContext('2d')
          const gb = cb.getContext('2d')
          ga.drawImage(ia, 0, 0)
          gb.drawImage(ib, 0, 0)
          const da = ga.getImageData(0, 0, w, h)
          const db = gb.getImageData(0, 0, w, h)
          const dif = new ImageData(w, h)
          let n = 0
          let forte = 0
          for (let i = 0; i < w * h; i++) {
            const d = Math.max(Math.abs(da.data[i * 4] - db.data[i * 4]), Math.abs(da.data[i * 4 + 1] - db.data[i * 4 + 1]), Math.abs(da.data[i * 4 + 2] - db.data[i * 4 + 2]))
            if (d > 0) n++
            if (d > 32) forte++
            const v = d === 0 ? 255 : Math.max(0, 200 - d * 4)
            dif.data[i * 4] = d === 0 ? 255 : 220
            dif.data[i * 4 + 1] = v
            dif.data[i * 4 + 2] = v
            dif.data[i * 4 + 3] = 255
          }
          const L = 26
          const out = new OffscreenCanvas(w, h * 3 + L * 3)
          const g = out.getContext('2d')
          g.fillStyle = '#1b1713'
          g.fillRect(0, 0, out.width, out.height)
          g.font = '600 15px system-ui, sans-serif'
          g.fillStyle = '#efe4cd'
          g.fillText(`${titulo} · ${rotuloA}`, 8, 18)
          g.drawImage(ca, 0, L)
          g.fillText(`${rotuloB}`, 8, L + h + 18)
          g.drawImage(cb, 0, L * 2 + h)
          g.fillText(`diferença (vermelho = pixels que diferem): ${n} px, ${forte} com diferença > 32/255`, 8, L * 2 + h * 2 + 18)
          const tmp = new OffscreenCanvas(w, h)
          tmp.getContext('2d').putImageData(dif, 0, 0)
          g.drawImage(tmp, 0, L * 3 + h * 2)
          const blob = await out.convertToBlob({ type: 'image/jpeg', quality: 0.9 })
          const buf = new Uint8Array(await blob.arrayBuffer())
          let bin = ''
          for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
          return { jpg: btoa(bin), pixels: w * h, diferentes: n, fortes: forte }
        },
        { A: a[esc[0]].toString('base64'), B: b[esc[0]].toString('base64'), rotuloA: 'raster (?vetor=0: todos os símbolos no raster)', rotuloB: 'camada vetorial (raster sem os biomas vetoriais + SVG)', titulo: `${m.nome} · ${esc[0]} (escala ${r1(a[esc[1]])}×)` },
      )
      const arq = `p4-${m.nome}-${esc[0]}.jpg`
      writeFileSync(join(SAIDA, arq), Buffer.from(r.jpg, 'base64'))
      dados.escalas[`${m.nome}|${esc[0]}`] = { arquivo: arq, escala: r1(a[esc[1]]), pixelsDaTela: r.pixels, diferentes: r.diferentes, pctDiferentes: Math.round((r.diferentes / r.pixels) * 10000) / 100, diferencaForte: r.fortes, pctForte: Math.round((r.fortes / r.pixels) * 10000) / 100 }
      console.log('folha', arq, dados.escalas[`${m.nome}|${esc[0]}`].pctDiferentes + '%')
    }
  }
  await folha.close()

  // ---------------------------------------------------------------------------------------------------------------- times in the app (dev server: absolute values are inflated, compare between rows)
  const REPS = 3
  for (const m of MODOS) {
    dados.tempos[m.nome] = {}
    for (const [nome, opcoes] of [
      ['tudo no raster (?vetor=0)', { vetor: false }],
      ['Terrasen vetorial', { adarlan: false }],
      ['Adarlan vetorial', { terrasen: false }],
      ['Terrasen + Adarlan vetoriais', {}],
    ]) {
      const t = []
      for (let i = 0; i < REPS; i++) {
        const page = await browser.newPage({ viewport: { width: 1280, height: 760 } })
        const t0 = Date.now()
        await page.goto(url(m, opcoes))
        await page.waitForFunction(() => {
          const vis = (e) => getComputedStyle(e).visibility === 'visible'
          const img = [...document.querySelectorAll('.leaflet-image-layer')].find(vis)
          const svgs = document.querySelectorAll('.leaflet-terrasenSimbolos-pane svg')
          return !!img && (svgs.length === 0 || [...svgs].some(vis))
        }, undefined, { timeout: 240_000 })
        t.push(Date.now() - t0)
        await page.close()
      }
      dados.tempos[m.nome][nome] = { msCargaAteVisivel: med(t), amostras: t }
    }
    console.log('tempos', m.nome)
  }
  // mode switching in the app (first switch builds the second layer pair; the following only flip visibility) and zoom frames
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 760 } })
    await page.goto(`${BASE}/?livro=7&lang=pt&terrasen=AB&adarlan=A2d3r`)
    await page.waitForSelector('.leaflet-image-layer', { state: 'attached', timeout: 180_000 })
    await page.waitForTimeout(2500)
    const trocar = async (rotulo) => {
      const t0 = Date.now()
      await page.click(`text=${rotulo}`)
      await page.waitForFunction((alvo) => {
        const vis = (e) => getComputedStyle(e).visibility === 'visible'
        const svg = [...document.querySelectorAll('.leaflet-terrasenSimbolos-pane svg')].find(vis)
        return !!svg && svg.dataset.modo === alvo && !document.querySelector('.painting')
      }, rotulo === 'Sépia' ? 'sepia' : 'cor', { timeout: 240_000 })
      return Date.now() - t0
    }
    dados.tempos.alternancia = { primeiraParaSepia: await trocar('Sépia'), voltaParaCor: await trocar('Colorido'), segundaParaSepia: await trocar('Sépia'), outraVoltaParaCor: await trocar('Colorido') }
    // frame times during zoom animations (rAF deltas), vector layer with both biomes
    for (const [nome, opcoes] of [['vetor', {}], ['raster', { vetor: false }], ['so-terrasen-vetor', { adarlan: false }], ['so-adarlan-vetor', { terrasen: false }], ['so-terrasen-raster', { adarlan: false, vetor: false }]]) {
      const p = await abrir(MODOS[0], opcoes)
      await p.evaluate(() => {
        const w = window
        w.__d = []
        let u = performance.now()
        const f = (t) => {
          w.__d.push(t - u)
          u = t
          w.__l = requestAnimationFrame(f)
        }
        w.__l = requestAnimationFrame(f)
      })
      for (const b of ['in', 'in', 'in', 'out', 'out', 'out', 'in', 'in']) {
        await p.click(`.leaflet-control-zoom-${b}`)
        await p.waitForTimeout(800)
      }
      const d = await p.evaluate(() => {
        cancelAnimationFrame(window.__l)
        return window.__d.slice(1)
      })
      d.sort((a, b) => a - b)
      dados.quadros[nome] = { quadros: d.length, medianaMs: r1(d[Math.floor(d.length / 2)]), p95Ms: r1(d[Math.floor(d.length * 0.95)]), maxMs: r1(d[d.length - 1]), acima50ms: d.filter((x) => x > 50).length }
      await p.close()
    }
    await page.close()
    console.log('alternância e quadros')
  }
  writeFileSync(join(SAIDA, 'integracao-p4.json'), JSON.stringify(dados, null, 1) + '\n')
  console.log(JSON.stringify(dados.escalas, null, 1))
} catch (e) {
  console.error('FALHA:', e?.stack ?? e)
  process.exitCode = 1
} finally {
  await browser.close()
  process.exit(process.exitCode ?? 0)
}
