/**
 * Adarlan, prototype P2: NEW GLYPHS for artistic evaluation (docs/biomas/adarlan/REVISAO-ARTISTICA-ADARLAN.md, section 8).
 * Study sheets only: nothing here is distributed on the map, `registrarGlifosAdarlan` is NOT called by the application
 * (the sheet generator calls it) and the Adarlan biome still plans zero glyphs.
 *
 * Types: three broadleaf silhouettes (`folhosa-ampla`, `folhosa-alongada`, `folhosa-irregular`), a grove (`bosque`: a small
 * cluster of broadleaves), a soft rolling hill (`colina-suave`: a glyph study, no canonical location is implied), reeds
 * (`junco`) and low vegetation (`rasteira`).
 *
 * Both modes share ONE structure (`estruturaArvore` / `estruturaColina` / ... take no mode): the geometry is identical, only
 * the paint recipe differs (colour: stepped volume in four tones; sepia: the same masses in brown plus controlled engraving
 * hatching). Only canvas operations that GravadorSvg can record are used (no arc, ellipse, scale, clip or gradient), so the
 * same code serves the raster and the vector layer.
 *
 * Determinism: everything derives from `g.v` through a sine hash; the shared random stream is never touched. Light always
 * comes from the left, like Terrasen's symbols.
 */
import { registrarGlifo, type Desenhista } from '../glifos'
import type { GlifoBase, ModoDesenho } from '../tipos'

type Ctx = CanvasRenderingContext2D
type P = [number, number]

export const TIPOS_ADARLAN = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular', 'bosque', 'colina-suave', 'junco', 'rasteira'] as const
export type TipoAdarlan = (typeof TIPOS_ADARLAN)[number]
type Familia = 'ampla' | 'alongada' | 'irregular'

const frac = (v: number) => v - Math.floor(v)
/** Deterministic 0..1 value per key, from the glyph's own `v`. */
const sorteio = (v: number) => (k: number) => frac(Math.sin(v * 127.1 + k * 311.7) * 43758.5453)
type Q = (k: number) => number

// ---- palettes (palette A copa colour, #244E2D, anchors the colour set; Terrasen's light-from-the-left logic) ----------------
interface Cores {
  sombra: string
  escuro: string
  medio: string
  luz: string
  brilho: string
  tronco: string
  tinta: string
  hachura: string
  halo: string
  solo: string
  /** Soft ground and hill tones. */
  colina: string
  colinaSombra: string
  junco: string
  juncoLuz: string
  espiga: string
}

const cores = (modo: ModoDesenho): Cores =>
  modo === 'cor'
    ? {
        sombra: '#163220',
        escuro: '#244E2D',
        medio: '#2E6234',
        luz: '#4C8040',
        brilho: '#7EA85A',
        tronco: '#4A3A2A',
        tinta: 'rgba(38,40,28,0.9)',
        hachura: 'rgba(22,34,20,0.5)',
        halo: 'rgba(14,30,18,0.6)',
        solo: 'rgba(14,26,18,0.24)',
        colina: '#B2B668',
        colinaSombra: 'rgba(66,76,30,0.46)',
        junco: '#6C7E3C',
        juncoLuz: '#98AC62',
        espiga: '#6A4A2C',
      }
    : {
        sombra: 'rgba(96,74,46,0.82)',
        escuro: 'rgba(118,96,62,0.74)',
        medio: 'rgba(150,126,88,0.72)',
        luz: 'rgba(196,174,128,0.86)',
        brilho: 'rgba(228,212,170,0.95)',
        tronco: 'rgba(62,44,28,0.9)',
        tinta: 'rgba(62,44,28,0.92)',
        hachura: 'rgba(52,38,24,0.78)',
        halo: 'rgba(238,226,190,0.8)',
        solo: 'rgba(62,44,28,0.16)',
        colina: 'rgba(236,222,184,0.7)',
        colinaSombra: 'rgba(92,68,42,0.34)',
        junco: 'rgba(78,62,40,0.85)',
        juncoLuz: 'rgba(118,96,62,0.85)',
        espiga: 'rgba(62,44,28,0.95)',
      }

// ---- crowns: a scalloped closed curve (valleys joined by outward-bulging quadratic arcs) --------------------------------------
interface Copa {
  cx: number
  cy: number
  rx: number
  ry: number
  v: P[]
  c: P[]
}

function gerarCopa(cx: number, cy: number, rx: number, ry: number, n: number, q: Q, k0: number, fase = 0, rugosidade = 0.12): Copa {
  const v: P[] = []
  const c: P[] = []
  const volta = Math.PI * 2
  const ang = (i: number): number => (i >= n ? ang(0) + volta : fase + (i / n) * volta + (q(k0 + i * 3) - 0.5) * 0.35 * (volta / n))
  for (let i = 0; i < n; i++) {
    const a = ang(i)
    const am = (a + ang(i + 1)) / 2
    const rv = 0.84 + (q(k0 + i * 3 + 1) - 0.5) * rugosidade * 2
    const rc = 1.2 + (q(k0 + i * 3 + 2) - 0.5) * rugosidade * 2.4
    v.push([cx + Math.cos(a) * rx * rv, cy + Math.sin(a) * ry * rv])
    c.push([cx + Math.cos(am) * rx * rc, cy + Math.sin(am) * ry * rc])
  }
  return { cx, cy, rx, ry, v, c }
}

/** Same crown scaled about its centre by `k` and moved by (dx, dy). */
function derivar(o: Copa, k: number, dx: number, dy: number): Copa {
  const f = ([x, y]: P): P => [o.cx + (x - o.cx) * k + dx, o.cy + (y - o.cy) * k + dy]
  return { cx: o.cx + dx, cy: o.cy + dy, rx: o.rx * k, ry: o.ry * k, v: o.v.map(f), c: o.c.map(f) }
}

function tracar(ctx: Ctx, o: Copa) {
  const v0 = o.v[0]!
  ctx.beginPath()
  ctx.moveTo(v0[0], v0[1])
  for (let i = 0; i < o.v.length; i++) {
    const c = o.c[i]!
    const e = o.v[(i + 1) % o.v.length]!
    ctx.quadraticCurveTo(c[0], c[1], e[0], e[1])
  }
  ctx.closePath()
}

function preencher(ctx: Ctx, o: Copa, cor: string) {
  tracar(ctx, o)
  ctx.fillStyle = cor
  ctx.fill()
}

// ---- trees ------------------------------------------------------------------------------------------------------------------
interface Arvore {
  /** Trunk and branches as polylines from the ground up (each [x0,y0,cx,cy,x1,y1] quadratic). */
  troncos: [number, number, number, number, number, number][]
  espessura: number
  /** Crowns, back to front. */
  copas: Copa[]
  /** Lit mass of each crown (same index as `copas`). */
  luzes: Copa[]
  brilhos: Copa[]
  sombras: Copa[]
}

/** The geometry of one broadleaf, independent of the mode (colour and sepia draw exactly this). */
export function estruturaArvore(familia: Familia, s: number, v: number): Arvore {
  const q = sorteio(v)
  const copas: Copa[] = []
  const luzes: Copa[] = []
  const brilhos: Copa[] = []
  const sombras: Copa[] = []
  const troncos: Arvore['troncos'] = []
  const lit = (o: Copa, k: number, fase: number, n: number, k0: number) =>
    gerarCopa(o.cx - o.rx * 0.2, o.cy - o.ry * 0.22, o.rx * k, o.ry * k, n, q, k0, fase)
  const mancha = (cx: number, cy: number, r: number, k0: number) => gerarCopa(cx, cy, r, r * 0.8, 5, q, k0, q(k0) * 2)

  if (familia === 'ampla') {
    const rx = s * (0.84 + 0.34 * q(1))
    const ry = s * (0.72 + 0.26 * q(2))
    const cy = -s * (1.12 + 0.22 * q(3))
    const cx = (q(4) - 0.5) * 0.4 * s
    const esq = q(22) > 0.3 ? gerarCopa(cx - rx * 0.64, cy + ry * 0.3, rx * (0.4 + 0.18 * q(20)), ry * 0.55, 6, q, 40) : null
    const dir = q(23) > 0.4 ? gerarCopa(cx + rx * 0.62, cy + ry * 0.22, rx * (0.36 + 0.18 * q(21)), ry * 0.5, 6, q, 60) : null
    const main = gerarCopa(cx, cy, rx, ry, 8 + Math.floor(q(5) * 5), q, 10, q(6) * 2, 0.17)
    for (const c of [esq, dir, main]) if (c) copas.push(c)
    for (const c of copas) luzes.push(lit(c, c === main ? 0.58 : 0.52, 0.3 + q(7), c === main ? 7 : 5, 80 + luzes.length * 7))
    brilhos.push(mancha(cx - rx * 0.38, cy - ry * 0.38, rx * 0.2, 100), mancha(cx - rx * 0.05, cy - ry * 0.5, rx * 0.16, 105))
    sombras.push(mancha(cx + rx * 0.45, cy + ry * 0.35, rx * 0.22, 110), mancha(cx + rx * 0.1, cy + ry * 0.62, rx * 0.2, 115))
    troncos.push([0, s * 0.08, cx * 0.3, -s * 0.35, cx * 0.5, cy + ry * 0.45])
  } else if (familia === 'alongada') {
    const rx = s * (0.48 + 0.26 * q(1))
    const ry = s * (1.0 + 0.5 * q(2))
    const cy = -s * (1.4 + 0.15 * q(3))
    const cx = (q(4) - 0.5) * 0.4 * s
    const base = gerarCopa(cx + (q(6) - 0.5) * 0.3 * rx, cy + ry * 0.3, rx * 0.82, ry * 0.62, 6, q, 40)
    const main = gerarCopa(cx, cy, rx, ry, 8, q, 10, 0.2, 0.1)
    const topo = gerarCopa(cx - rx * 0.1, cy - ry * 0.74, rx * 0.55, ry * 0.3, 5, q, 60)
    for (const c of [base, main, topo]) copas.push(c)
    luzes.push(lit(base, 0.5, 0.3, 5, 90), lit(main, 0.56, 0.5, 6, 80), lit(topo, 0.5, 0.1, 4, 95))
    brilhos.push(mancha(cx - rx * 0.32, cy - ry * 0.34, rx * 0.2, 100), mancha(cx - rx * 0.12, cy - ry * 0.12, rx * 0.16, 105))
    sombras.push(mancha(cx + rx * 0.4, cy + ry * 0.28, rx * 0.22, 110), mancha(cx + rx * 0.2, cy + ry * 0.62, rx * 0.2, 115))
    troncos.push([0, s * 0.08, cx * 0.4, -s * 0.3, cx * 0.6, cy + ry * 0.55])
  } else {
    const main = gerarCopa(-s * 0.1 + (q(4) - 0.5) * 0.2 * s, -s * 1.1, s * 0.78 * (0.9 + 0.2 * q(1)), s * 0.66 * (0.9 + 0.2 * q(2)), 8, q, 10)
    const alta = gerarCopa(-s * (0.5 + 0.35 * q(7)), -s * (1.7 + 0.2 * q(8)), s * 0.52 * (0.9 + 0.25 * q(9)), s * 0.48, 6, q, 40)
    const baixa = gerarCopa(s * (0.62 + 0.2 * q(12)), -s * (0.78 + 0.15 * q(13)), s * 0.46 * (0.9 + 0.2 * q(14)), s * 0.4, 6, q, 60)
    const lasca = q(15) > 0.5 ? gerarCopa(s * 0.2 * (q(16) - 0.4), -s * 2.25, s * 0.28, s * 0.24, 5, q, 120) : null
    for (const c of [baixa, main, alta, ...(lasca ? [lasca] : [])]) copas.push(c)
    for (const c of copas) luzes.push(lit(c, c === main ? 0.58 : 0.55, 0.3, 5, 90 + copas.indexOf(c) * 7))
    brilhos.push(mancha(main.cx - main.rx * 0.36, main.cy - main.ry * 0.36, main.rx * 0.2, 100), mancha(alta.cx - alta.rx * 0.2, alta.cy - alta.ry * 0.35, alta.rx * 0.2, 105))
    sombras.push(mancha(main.cx + main.rx * 0.42, main.cy + main.ry * 0.38, main.rx * 0.22, 110), mancha(baixa.cx + baixa.rx * 0.25, baixa.cy + baixa.ry * 0.4, baixa.rx * 0.22, 115))
    // trunk forks: the branches show between the clumps
    troncos.push([0, s * 0.08, -s * 0.06, -s * 0.3, main.cx * 0.7, main.cy + main.ry * 0.5])
    troncos.push([main.cx * 0.5, -s * 0.5, alta.cx * 0.5, -s * 0.9, alta.cx, alta.cy + alta.ry * 0.6])
    troncos.push([main.cx * 0.5, -s * 0.45, baixa.cx * 0.6, -s * 0.5, baixa.cx, baixa.cy + baixa.ry * 0.5])
  }
  return { troncos, espessura: Math.max(1.3, s * 0.2), copas, luzes, brilhos, sombras }
}

/** Controlled engraving hatching on the shaded (right / lower) side of one crown. Sepia only. */
function hachurar(ctx: Ctx, o: Copa, c: Cores) {
  const n = o.rx > 5 ? 5 : 4
  ctx.strokeStyle = c.hachura
  ctx.lineWidth = 0.9
  for (let j = 0; j < n; j++) {
    const a = -0.1 * Math.PI + (j * 0.7 * Math.PI) / (n - 1)
    ctx.beginPath()
    ctx.moveTo(o.cx + Math.cos(a) * o.rx * 0.88, o.cy + Math.sin(a) * o.ry * 0.88)
    ctx.quadraticCurveTo(o.cx + Math.cos(a + 0.25) * o.rx * 0.7, o.cy + Math.sin(a + 0.25) * o.ry * 0.7, o.cx + Math.cos(a + 0.1) * o.rx * 0.5, o.cy + Math.sin(a + 0.1) * o.ry * 0.5)
    ctx.stroke()
  }
}

function sombraNoSolo(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, cor: string, q: Q) {
  preencher(ctx, gerarCopa(cx, cy, rx, ry, 6, q, 200, 0, 0.06), cor)
}

function pintarArvore(ctx: Ctx, a: Arvore, s: number, c: Cores, modo: ModoDesenho, v: number) {
  const q = sorteio(v)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  // the halo (silhouette) goes first in both modes
  ctx.strokeStyle = c.halo
  ctx.fillStyle = c.halo
  ctx.lineWidth = 2.6
  for (const o of a.copas) {
    tracar(ctx, o)
    ctx.fill()
    ctx.stroke()
  }
  sombraNoSolo(ctx, s * 0.55, s * 0.12, s * 1.0, s * 0.26, c.solo, q)
  ctx.strokeStyle = c.tronco
  ctx.lineWidth = a.espessura
  for (const [x0, y0, cx, cy, x1, y1] of a.troncos) {
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.quadraticCurveTo(cx, cy, x1, y1)
    ctx.stroke()
  }
  a.copas.forEach((o, i) => {
    preencher(ctx, o, c.sombra)
    preencher(ctx, derivar(o, 0.92, -o.rx * 0.04, -o.ry * 0.05), c.medio)
    preencher(ctx, a.luzes[i]!, c.luz)
    tracar(ctx, o)
    ctx.strokeStyle = c.tinta
    ctx.lineWidth = modo === 'cor' ? 1 : 1.1
    ctx.stroke()
  })
  for (const o of a.brilhos) preencher(ctx, o, c.brilho)
  for (const o of a.sombras) preencher(ctx, o, c.sombra)
  if (modo === 'sepia') for (const o of a.copas) hachurar(ctx, o, c)
}

function desenharArvore(familia: Familia): Desenhista {
  return (ctx, g, _estilo, modo) => {
    ctx.save()
    ctx.translate(g.x, g.y)
    ctx.rotate(g.rot)
    pintarArvore(ctx, estruturaArvore(familia, g.tam, g.v), g.tam, cores(modo), modo, g.v)
    ctx.restore()
  }
}

// ---- grove: a small cluster of broadleaves, no mirror symmetry, one dominant tree ------------------------------------------------
interface Membro {
  familia: Familia
  x: number
  y: number
  s: number
  v: number
}

export function estruturaBosque(s: number, v: number): Membro[] {
  const q = sorteio(v)
  const n = 3 + Math.floor(q(1) * 4)
  const raio = s * 1.9
  const out: Membro[] = []
  const familias: Familia[] = ['ampla', 'irregular', 'alongada']
  for (let i = 0; i < n; i++) {
    const dom = i === 0
    const tam = s * (dom ? 0.95 : 0.52 + 0.3 * q(10 + i))
    for (let t = 0; t < 40; t++) {
      const a = q(20 + i * 13 + t) * Math.PI * 2
      const r = raio * Math.sqrt(q(21 + i * 13 + t)) * (dom ? 0.3 : 1)
      const x = Math.cos(a) * r * 1.15
      const y = Math.sin(a) * r * 0.62
      // mild overlap is natural; centres closer than this look stacked, so they are rejected
      if (out.every((m) => Math.hypot((m.x - x) / 1.15, (m.y - y) / 0.62) > (m.s + tam) * 0.5)) {
        const fam = familias[Math.floor(q(30 + i) * 3) % 3]!
        out.push({ familia: dom ? 'ampla' : fam, x, y, s: tam, v: q(40 + i) })
        break
      }
    }
  }
  return out.sort((a, b) => a.y - b.y)
}

function desenharBosque(ctx: Ctx, g: GlifoBase, _estilo: string, modo: ModoDesenho) {
  const c = cores(modo)
  const q = sorteio(g.v)
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate(g.rot)
  sombraNoSolo(ctx, g.tam * 0.45, g.tam * 0.2, g.tam * 2.5, g.tam * 0.8, c.solo, q)
  for (const m of estruturaBosque(g.tam, g.v)) {
    ctx.save()
    ctx.translate(m.x, m.y)
    pintarArvore(ctx, estruturaArvore(m.familia, m.s, m.v), m.s, c, modo, m.v)
    ctx.restore()
  }
  ctx.restore()
}

// ---- soft rolling hill: low domes with a shaded flank, nothing rocky -------------------------------------------------------------
interface Duna {
  x0: number
  x1: number
  xc: number
  h: number
}
export function estruturaColina(s: number, v: number): Duna[] {
  const q = sorteio(v)
  const n = 2 + (q(1) > 0.45 ? 1 : 0)
  const out: Duna[] = []
  let x = -s * 1.5
  for (let i = 0; i < n; i++) {
    const w = s * (1.3 + 0.9 * q(2 + i))
    const h = s * (0.5 + 0.36 * q(6 + i))
    out.push({ x0: x, x1: x + w, xc: x + w * (0.42 + 0.2 * q(10 + i)), h })
    x += w * (0.55 + 0.15 * q(14 + i))
  }
  return out.sort((a, b) => a.h - b.h) // the tallest dome is in front
}

const qpt = (p0: P, c: P, p1: P, t: number): P => [(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]]

function desenharColina(ctx: Ctx, g: GlifoBase, _estilo: string, modo: ModoDesenho) {
  const c = cores(modo)
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate(g.rot)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const d of estruturaColina(g.tam, g.v)) {
    const w = d.x1 - d.x0
    const topo: P = [d.xc, -d.h]
    const a: P = [d.x0, 0]
    const b: P = [d.x1, 0]
    const ca: P = [d.x0 + w * 0.34, -d.h]
    const cb: P = [d.x1 - w * 0.34, -d.h]
    ctx.beginPath()
    ctx.moveTo(a[0], a[1])
    ctx.quadraticCurveTo(ca[0], ca[1], topo[0], topo[1])
    ctx.quadraticCurveTo(cb[0], cb[1], b[0], b[1])
    ctx.closePath()
    ctx.fillStyle = c.colina
    ctx.fill()
    // shaded flank: a crescent from the crest to the right foot (light from the left)
    const dentro: P = [d.xc + w * 0.2, -d.h * 0.38]
    ctx.beginPath()
    ctx.moveTo(topo[0], topo[1])
    ctx.quadraticCurveTo(cb[0], cb[1], b[0], b[1])
    ctx.quadraticCurveTo(d.xc + w * 0.34, -d.h * 0.18, dentro[0], dentro[1])
    ctx.quadraticCurveTo(d.xc + w * 0.06, -d.h * 0.7, topo[0], topo[1])
    ctx.closePath()
    ctx.fillStyle = c.colinaSombra
    ctx.fill()
    if (modo === 'sepia') {
      // engraving: hatches between the outer rim and the inner edge of the crescent, same crescent as the colour wash
      ctx.strokeStyle = c.hachura
      ctx.lineWidth = 0.7
      for (let j = 1; j <= 4; j++) {
        const t = 0.15 + j * 0.2
        const o = qpt(topo, cb, b, t)
        const i = qpt(topo, [d.xc + w * 0.06, -d.h * 0.7], dentro, Math.min(1, t * 0.9))
        ctx.beginPath()
        ctx.moveTo(o[0], o[1])
        ctx.lineTo(i[0] * 0.55 + o[0] * 0.45, i[1] * 0.55 + o[1] * 0.45 + d.h * 0.06)
        ctx.stroke()
      }
    }
    // soft rim: the crest only, never the base line
    ctx.beginPath()
    ctx.moveTo(a[0], a[1])
    ctx.quadraticCurveTo(ca[0], ca[1], topo[0], topo[1])
    ctx.quadraticCurveTo(cb[0], cb[1], b[0], b[1])
    ctx.strokeStyle = modo === 'cor' ? 'rgba(70,62,38,0.55)' : c.tinta
    ctx.lineWidth = modo === 'cor' ? 0.9 : 1
    ctx.stroke()
  }
  ctx.restore()
}

// ---- reeds and low vegetation -------------------------------------------------------------------------------------------------------
interface Haste {
  x: number
  /** Tip offset and bend. */
  tx: number
  ty: number
  cx: number
  espiga: boolean
  luz: boolean
}
export function estruturaJunco(s: number, v: number): Haste[] {
  const q = sorteio(v)
  const n = 5 + Math.floor(q(1) * 5)
  const out: Haste[] = []
  for (let i = 0; i < n; i++) {
    const x = (q(2 + i) - 0.5) * s * 1.1
    const lean = (q(12 + i) - 0.5) * s * 0.9 + x * 0.5
    const alt = s * (1.2 + 1.2 * q(22 + i))
    out.push({ x, tx: x + lean, ty: -alt, cx: x + lean * 0.2 + (q(32 + i) - 0.5) * s * 0.3, espiga: q(42 + i) > 0.7, luz: q(52 + i) > 0.5 })
  }
  return out.sort((a, b) => a.x - b.x)
}

function desenharJunco(ctx: Ctx, g: GlifoBase, _estilo: string, modo: ModoDesenho) {
  const c = cores(modo)
  const q = sorteio(g.v)
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate(g.rot)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const hastes = estruturaJunco(g.tam, g.v)
  sombraNoSolo(ctx, g.tam * 0.2, g.tam * 0.1, g.tam * 0.75, g.tam * 0.2, c.solo, q)
  ctx.strokeStyle = c.halo
  ctx.lineWidth = 2.3
  for (const h of hastes) {
    ctx.beginPath()
    ctx.moveTo(h.x, 0)
    ctx.quadraticCurveTo(h.cx, h.ty * 0.55, h.tx, h.ty)
    ctx.stroke()
  }
  for (const h of hastes) {
    ctx.beginPath()
    ctx.moveTo(h.x, 0)
    ctx.quadraticCurveTo(h.cx, h.ty * 0.55, h.tx, h.ty)
    ctx.strokeStyle = h.luz ? c.juncoLuz : c.junco
    ctx.lineWidth = 1.1
    ctx.stroke()
    if (h.espiga) {
      // cattail head: a short dark oval on the upper third of the stem
      const e = qpt([h.x, 0], [h.cx, h.ty * 0.55], [h.tx, h.ty], 0.86)
      const sp = gerarCopa(e[0], e[1], g.tam * 0.1 + 0.5, g.tam * 0.24 + 0.8, 4, q, 300 + Math.round(h.x * 10), 0, 0.04)
      preencher(ctx, sp, c.espiga)
    }
  }
  ctx.restore()
}

function desenharRasteira(ctx: Ctx, g: GlifoBase, _estilo: string, modo: ModoDesenho) {
  const c = cores(modo)
  const q = sorteio(g.v)
  const s = g.tam
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate(g.rot)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const n = 3 + Math.floor(q(1) * 3)
  const moitas: Copa[] = []
  for (let i = 0; i < n; i++) {
    const r = s * (0.34 + 0.22 * q(2 + i))
    moitas.push(gerarCopa((q(10 + i) - 0.5) * s * 1.7, -r * 0.6 + (q(20 + i) - 0.5) * s * 0.3, r, r * 0.72, 6, q, 50 + i * 20))
  }
  moitas.sort((a, b) => a.cy - b.cy)
  sombraNoSolo(ctx, s * 0.2, s * 0.08, s * 1.1, s * 0.2, c.solo, q)
  ctx.strokeStyle = c.halo
  ctx.fillStyle = c.halo
  ctx.lineWidth = 2.2
  for (const m of moitas) {
    tracar(ctx, m)
    ctx.fill()
    ctx.stroke()
  }
  for (const m of moitas) {
    preencher(ctx, m, c.sombra)
    preencher(ctx, derivar(m, 0.9, -m.rx * 0.04, -m.ry * 0.06), c.medio)
    preencher(ctx, gerarCopa(m.cx - m.rx * 0.22, m.cy - m.ry * 0.25, m.rx * 0.55, m.ry * 0.5, 5, q, 400 + Math.round(m.cx * 10), 0.3), c.luz)
    tracar(ctx, m)
    ctx.strokeStyle = c.tinta
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
  // a few grass blades at the edges
  ctx.strokeStyle = c.junco
  ctx.lineWidth = 0.9
  for (let i = 0; i < 5; i++) {
    const x = (q(70 + i) - 0.5) * s * 2.1
    const h = s * (0.35 + 0.35 * q(80 + i))
    const l = (q(90 + i) - 0.5) * s * 0.4
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.quadraticCurveTo(x + l * 0.3, -h * 0.6, x + l, -h)
    ctx.stroke()
  }
  ctx.restore()
}

export const DESENHISTAS_ADARLAN: Readonly<Record<TipoAdarlan, Desenhista>> = {
  'folhosa-ampla': desenharArvore('ampla'),
  'folhosa-alongada': desenharArvore('alongada'),
  'folhosa-irregular': desenharArvore('irregular'),
  bosque: desenharBosque,
  'colina-suave': desenharColina,
  junco: desenharJunco,
  rasteira: desenharRasteira,
}

/** Registers the P2 study glyphs in the glyph registry. NOT called by the application: only the study-sheet generator does. */
export function registrarGlifosAdarlan(): void {
  for (const t of TIPOS_ADARLAN) registrarGlifo(t, DESENHISTAS_ADARLAN[t])
}

