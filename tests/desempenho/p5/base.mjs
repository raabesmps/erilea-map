// P5: common ground of the diagnostics: static server for the production builds, scenario matrix, in-page probe, result files.
import { chromium } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { freemem } from 'node:os'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
export const BUILDS = join(RAIZ, '.portao', 'p5')
export const TRACES = join(RAIZ, '.portao', 'traces', 'p5')
export const SAIDA = join(RAIZ, 'docs', 'biomas', 'adarlan', 'p5')
export const REF = 'e34b710fd729b6f0f1979dffaaa13990d971e401'
export const git = (...a) => spawnSync('git', a, { cwd: RAIZ, encoding: 'utf8' })
export const VIEWPORT = { width: 1280, height: 760 }
export const PORTAS = { normal: 5301, diag: 5302, ref: 5303 }

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }

/** Serves .portao/p5/<build>: hashed assets are immutable (as on a static host), index.html is always revalidated. No compression. */
export function servir(build) {
  const raiz = join(BUILDS, build)
  if (!existsSync(join(raiz, 'index.html'))) throw new Error(`falta o build ${build}: rode node tests/desempenho/p5/preparar.mjs`)
  return new Promise((ok, falha) => {
    const s = createServer((req, res) => {
      const caminho = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([\\/]|\.\.)+/, '')
      let arq = join(raiz, caminho)
      if (!caminho || !existsSync(arq) || statSync(arq).isDirectory()) arq = join(raiz, 'index.html')
      res.writeHead(200, { 'Content-Type': TIPOS[extname(arq)] ?? 'application/octet-stream', 'Cache-Control': arq.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable' })
      res.end(readFileSync(arq))
    })
    s.once('error', falha)
    s.listen(PORTAS[build], () => ok(s))
  })
}

// The Google Fonts requests are made to fail: the network must not enter the timings (the map layers do not use the fonts).
export const abrirNavegador = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND, MAP fonts.gstatic.com ~NOTFOUND'] })

export const MODOS = ['cor', 'sepia']
/** Load scenarios of the current build, plus the ones the immutable reference can run (it only knows Terrasen). */
export const CENARIOS = [
  ...[
    { biomas: 'nenhum', variante: 'padrao' },
    ...['terrasen', 'adarlan', 'ambos'].flatMap((biomas) => ['vetor', 'raster'].map((variante) => ({ biomas, variante }))),
  ].map((c) => ({ ...c, build: 'normal' })),
  { biomas: 'nenhum', variante: 'padrao', build: 'ref' },
  { biomas: 'terrasen', variante: 'vetor', build: 'ref' },
  { biomas: 'terrasen', variante: 'raster', build: 'ref' },
].flatMap((c) => MODOS.map((modo) => ({ ...c, modo, id: `${c.build}|${modo}|${c.biomas}|${c.variante}` })))

export const cenario = (id) => {
  const c = CENARIOS.find((x) => x.id === id)
  if (!c) throw new Error(`cenário desconhecido: ${id}`)
  return c
}

export function urlDe(c, build = c.build) {
  const q = ['livro=7', 'lang=pt']
  if (c.modo === 'sepia') q.push('estilo=classico')
  if (c.biomas === 'terrasen' || c.biomas === 'ambos') q.push('terrasen=AB')
  if (c.biomas === 'adarlan' || c.biomas === 'ambos') q.push(`adarlan=${c.modo === 'sepia' ? 'A3d3r' : 'A2d3r'}`)
  if (c.variante === 'raster') q.push('vetor=0')
  return `http://localhost:${PORTAS[build]}/?${q.join('&')}`
}

/**
 * Probe installed before any page script (same for every build): long tasks, image encode/decode timing, and the milestones
 * "visible" (the raster, and the SVG when the scenario has one, are in the DOM and visible, plus two animation frames).
 */
function sonda(esperaSvg) {
  const p = (window.__p5 = { longas: [], codificar: [], decodificar: [], visivel: null, prontoDom: null })
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) p.longas.push({ t0: e.startTime, d: e.duration })
  }).observe({ type: 'longtask', buffered: true })
  const toDataURL = HTMLCanvasElement.prototype.toDataURL
  HTMLCanvasElement.prototype.toDataURL = function (...a) {
    const t0 = performance.now()
    const r = toDataURL.apply(this, a)
    p.codificar.push({ t0, t1: performance.now(), chars: r.length })
    return r
  }
  const decode = HTMLImageElement.prototype.decode
  HTMLImageElement.prototype.decode = function () {
    const t0 = performance.now()
    const r = decode.call(this)
    r.finally(() => p.decodificar.push({ t0, t1: performance.now() })).catch(() => {})
    return r
  }
  const visivel = (e) => e && getComputedStyle(e).visibility === 'visible'
  const olhar = () => {
    const img = [...document.querySelectorAll('.leaflet-image-layer')].find(visivel)
    const svg = esperaSvg ? [...document.querySelectorAll('.leaflet-terrasenSimbolos-pane svg')].find(visivel) : true
    if (img && img.complete && img.naturalWidth > 0 && svg) {
      p.prontoDom = performance.now()
      requestAnimationFrame(() => requestAnimationFrame(() => (p.visivel = performance.now())))
    } else requestAnimationFrame(olhar)
  }
  requestAnimationFrame(olhar)
}

export const temSvg = (c) => c.variante === 'vetor'

export async function instalarSonda(page, c) {
  await page.addInitScript(sonda, temSvg(c))
}

/**
 * Waits for the map to be visible and then interactive: interactive = end of the last long task, once 500 ms pass without a new
 * one (never earlier than visible). Returns times in ms since navigation start.
 */
export async function esperarPronto(page) {
  await page.waitForFunction(() => window.__p5?.visivel != null, undefined, { timeout: 600_000, polling: 100 })
  await page.waitForFunction(
    () => {
      const p = window.__p5
      const ultima = p.longas.reduce((m, l) => Math.max(m, l.t0 + l.d), p.visivel)
      return performance.now() - ultima > 500
    },
    undefined,
    { timeout: 600_000, polling: 100 },
  )
  return page.evaluate(() => {
    const p = window.__p5
    const interativo = p.longas.reduce((m, l) => Math.max(m, l.t0 + l.d), p.visivel)
    const nav = performance.getEntriesByType('navigation')[0]
    const scripts = performance.getEntriesByType('resource').filter((r) => r.name.includes('/assets/'))
    const soma = (v) => v.reduce((a, b) => a + b, 0)
    return {
      visivelMs: Math.round(p.visivel),
      interativoMs: Math.round(interativo),
      domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
      recursosMs: Math.round(Math.max(0, ...scripts.map((r) => r.responseEnd))),
      bytesTransferidos: soma(scripts.map((r) => r.transferSize)),
      tarefasLongas: p.longas.length,
      somaTarefasLongasMs: Math.round(soma(p.longas.map((l) => l.d))),
      maiorTarefaMs: Math.round(Math.max(0, ...p.longas.map((l) => l.d))),
      codificarMs: Math.round(soma(p.codificar.map((x) => x.t1 - x.t0))),
      codificacoes: p.codificar.length,
    }
  })
}

/** Seeded shuffle: every round runs the scenarios in a different, reproducible order. */
export function embaralhar(lista, semente) {
  let s = semente >>> 0
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const memoriaLivreMB = () => Math.round(freemem() / 1048576)

/** Summary of samples: median, quartiles, extremes and the median absolute deviation. p95 only with 20 samples or more. */
export function resumo(v) {
  const a = [...v].sort((x, y) => x - y)
  const q = (p) => {
    const i = (a.length - 1) * p
    const b = Math.floor(i)
    return a[b] + (a[Math.min(a.length - 1, b + 1)] - a[b]) * (i - b)
  }
  const med = q(0.5)
  const desvios = a.map((x) => Math.abs(x - med)).sort((x, y) => x - y)
  const r = (x) => Math.round(x * 10) / 10
  return { n: a.length, mediana: r(med), q1: r(q(0.25)), q3: r(q(0.75)), min: r(a[0]), max: r(a[a.length - 1]), mad: r(desvios[Math.floor(desvios.length / 2)]), ...(a.length >= 20 ? { p95: r(q(0.95)) } : {}) }
}

export function gravar(nome, dados) {
  mkdirSync(SAIDA, { recursive: true })
  writeFileSync(join(SAIDA, nome), JSON.stringify(dados, null, 1) + '\n')
}
export const ler = (nome) => (existsSync(join(SAIDA, nome)) ? JSON.parse(readFileSync(join(SAIDA, nome), 'utf8')) : null)

/** Runs in the page: clicks the toggle and resolves when the target mode is on screen (two frames after it is in the DOM). */
export async function trocarModo(page, alvo, vetor) {
  return page.evaluate(
    async ({ alvo, vetor }) => {
      const rotulo = alvo === 'sepia' ? 'Sépia' : 'Colorido'
      const botao = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === rotulo)
      const visivel = (e) => getComputedStyle(e).visibility === 'visible'
      const imagem = () => [...document.querySelectorAll('.leaflet-image-layer')].find(visivel)
      const antes = imagem()?.src
      const nSpans = (window.__diag ?? []).length
      const t0 = performance.now()
      botao.click()
      await new Promise((res) => {
        const f = () => {
          const img = imagem()
          const svg = vetor ? [...document.querySelectorAll('.leaflet-terrasenSimbolos-pane svg')].find(visivel) : null
          const trocou = vetor ? svg?.dataset.modo === alvo : img && img.src !== antes && img.complete
          if (trocou && !document.querySelector('.painting')) requestAnimationFrame(() => requestAnimationFrame(res))
          else requestAnimationFrame(f)
        }
        requestAnimationFrame(f)
      })
      const t1 = performance.now()
      await new Promise((r) => setTimeout(r, 100))
      const longas = window.__p5.longas.filter((l) => l.t0 + l.d > t0 && l.t0 < t1)
      return {
        ms: Math.round(t1 - t0),
        maiorTarefaMs: Math.round(Math.max(0, ...longas.map((l) => l.d))),
        somaTarefasLongasMs: Math.round(longas.reduce((a, l) => a + l.d, 0)),
        codificarMs: Math.round(window.__p5.codificar.filter((x) => x.t0 >= t0 && x.t0 < t1).reduce((a, x) => a + x.t1 - x.t0, 0)),
        spans: (window.__diag ?? []).slice(nSpans),
      }
    },
    { alvo, vetor },
  )
}

/** Starts a frame recorder in the page; frames above 33.3 ms also leave a user-timing mark (visible in traces). */
async function gravarQuadros(page) {
  await page.evaluate(() => {
    const w = window
    w.__q = []
    let u = performance.now()
    const f = () => {
      const n = performance.now()
      w.__q.push([n, n - u])
      if (n - u > 33.4) performance.mark('quadro-longo', { detail: n - u })
      u = n
      w.__r = requestAnimationFrame(f)
    }
    w.__r = requestAnimationFrame(f)
  })
}

/** Runs `acao` and returns the frame intervals and long tasks that happened while it ran. */
export async function segmento(page, acao) {
  await gravarQuadros(page)
  await page.waitForTimeout(100)
  const t0 = await page.evaluate(() => performance.now())
  await acao()
  return page.evaluate((t0) => {
    cancelAnimationFrame(window.__r)
    const t1 = performance.now()
    const r = (x) => Math.round(x * 10) / 10
    return {
      duracaoMs: r(t1 - t0),
      quadros: window.__q.filter(([t]) => t > t0).map(([, d]) => r(d)),
      tarefasLongas: window.__p5.longas.filter((l) => l.t0 + l.d > t0 && l.t0 < t1).map((l) => r(l.d)),
    }
  }, t0)
}

const focar = (page) => page.evaluate(() => document.querySelector('.leaflet-container').focus())

export async function zoomDeTeclado(page, teclas) {
  await focar(page)
  for (const t of teclas) {
    await page.keyboard.press(t === '+' ? 'NumpadAdd' : 'NumpadSubtract')
    await page.waitForTimeout(800)
  }
}

export async function arrastar(page) {
  for (const [dx, dy] of [[-320, -120], [320, 120], [260, -140], [-260, 140]]) {
    await page.mouse.move(700, 380)
    await page.mouse.down()
    await page.mouse.move(700 + dx, 380 + dy, { steps: 30 })
    await page.mouse.up()
    await page.waitForTimeout(500)
  }
}

/** zoom → pan (two zoom levels in) → first mode switch → switch back → zoom → pan, always in the same order. */
export async function sequenciaDeFluidez(page, c) {
  const vetor = temSvg(c)
  const outro = c.modo === 'cor' ? 'sepia' : 'cor'
  const s = {}
  const pan = async () => {
    await zoomDeTeclado(page, '++')
    const r = await segmento(page, () => arrastar(page))
    await zoomDeTeclado(page, '--')
    return r
  }
  s.zoom1 = await segmento(page, () => zoomDeTeclado(page, '+++---'))
  s.pan1 = await pan()
  s.troca1 = await segmento(page, () => trocarModo(page, outro, vetor))
  s.troca2 = await segmento(page, () => trocarModo(page, c.modo, vetor))
  await page.waitForTimeout(800)
  s.zoom2 = await segmento(page, () => zoomDeTeclado(page, '+++---'))
  s.pan2 = await pan()
  return s
}
