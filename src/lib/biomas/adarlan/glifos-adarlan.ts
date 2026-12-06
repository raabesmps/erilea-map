/**
 * Adarlan, prototype P2: NEW GLYPHS for artistic evaluation (docs/biomas/adarlan/REVISAO-ARTISTICA-ADARLAN.md, section 8).
 * Adarlan is OFF by default. `registrarGlifosAdarlan` is called by the Adarlan biome (adarlan-bioma.ts) and by the sheet
 * generators; glyphs reach the map only when a distribution (D1/D2/D3, P3.2) is explicitly enabled. The 'P3' style maps
 * broadleaves/grove to C2 and hills/reeds/low vegetation to R; every historical control stays reachable.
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

/** The style argument selects the finish (A control, B moderate, C hand-illustrated); only colour honours B and C. */
function desenharArvore(familia: Familia): Desenhista {
  return (ctx, g, estilo, modo) => {
    ctx.save()
    ctx.translate(g.x, g.y)
    ctx.rotate(g.rot)
    if ((modo === 'cor' && (estilo === 'B' || estilo === 'C' || estilo === 'C2')) || (modo === 'sepia' && estilo === 'C2')) pintarArvoreRefinada(ctx, estruturaArvoreRefinada(familia, g.tam, g.v, estilo as Refino), g.tam, estilo as Refino, g.v, false, modo)
    else pintarArvore(ctx, estruturaArvore(familia, g.tam, g.v), g.tam, cores(modo), modo, g.v)
    ctx.restore()
  }
}

// ---- P2.1: hand-illustrated finishes B and C for the colour broadleaves ----------------------------------------------------------------
// A (the P2 drawing above) stays byte-identical as the control. B and C are separate functions: lighter halo and outline,
// organic lit masses instead of round highlights, crowns merged by bridge masses, tapered trunks with twigs, softer ground shadow,
// and (alongada) wider proportions. They only apply in colour: sepia is still under evaluation and ignores the finish.
/** C2 = C consolidated in P2.2 (ampla identical to C; taller alongada; better integrated irregular). B and C are frozen historical finishes. */
export type Acabamento = 'A' | 'B' | 'C' | 'C2'
type Refino = 'B' | 'C' | 'C2'

interface Crescente {
  o: Copa
  a0: number
  a1: number
  r: number
}
interface ArvoreRefinada extends Arvore {
  /** Bridge masses that join neighbouring crowns (part of the silhouette, no own outline or light). */
  pontes: Copa[]
  /** Visible twigs (thin quadratic strokes). */
  ramos: [number, number, number, number, number, number][]
  /** Organic light masses following the crown contour on the lit (left / upper) side. */
  crescentes: Crescente[]
  /** Extra lit masses drawn over the whole crown group (they soften the seams between merged crowns). */
  uniao: Copa[]
  trincoCurva: number
}

const luzDe = (q: Q, o: Copa, k: number, fase: number, n: number, k0: number) => gerarCopa(o.cx - o.rx * 0.2, o.cy - o.ry * 0.22, o.rx * k, o.ry * k, n, q, k0, fase)
const ponteEntre = (q: Q, a: Copa, b: Copa, k0: number): Copa => {
  const rx = Math.min(a.rx, b.rx) * 0.62 + Math.max(a.rx, b.rx) * 0.12
  return gerarCopa((a.cx + b.cx) / 2, (a.cy + b.cy) / 2, rx, rx * 0.8, 6, q, k0, 0.3, 0.1)
}
function crescentesDe(q: Q, o: Copa, n: number, k0: number): Crescente[] {
  const out: Crescente[] = []
  for (let j = 0; j < n; j++) {
    const t = n === 1 ? 0.5 : j / (n - 1)
    const a = (1.0 + 0.6 * t + (q(k0 + j) - 0.5) * 0.18) * Math.PI
    const span = 0.32 + 0.22 * q(k0 + 10 + j)
    out.push({ o, a0: a - span, a1: a + span, r: 0.58 + 0.2 * q(k0 + 20 + j) })
  }
  return out
}

/** Crown height gain of C2 for the alongada (P2.2: between 10% and 15%). */
export const ALTURA_C2 = 1.12
/** Stretches crowns vertically about the lowest point of the group (width untouched, bottom edge fixed). */
function alongarY(cs: Copa[], k: number): Copa[] {
  const yb = Math.max(...cs.flatMap((o) => [...o.v, ...o.c].map((p) => p[1])))
  const f = ([x, y]: P): P => [x, yb + (y - yb) * k]
  return cs.map((o) => ({ cx: o.cx, cy: yb + (o.cy - yb) * k, rx: o.rx, ry: o.ry * k, v: o.v.map(f), c: o.c.map(f) }))
}

/** The geometry of a refined (B, C or C2) broadleaf. Same families, same `v`; independent of the mode. */
export function estruturaArvoreRefinada(familia: Familia, s: number, v: number, acab: Refino): ArvoreRefinada {
  const q = sorteio(v)
  const C = acab !== 'B'
  const rug = C ? 0.2 : 0.15
  const uniao: Copa[] = []
  const copas: Copa[] = []
  const pontes: Copa[] = []
  const luzes: Copa[] = []
  const troncos: Arvore['troncos'] = []
  const ramos: ArvoreRefinada['ramos'] = []
  const crescentes: Crescente[] = []
  const lado = q(66) < 0.5 ? -1 : 1
  const curva = (q(60) - 0.5) * 0.34 * s
  const noTronco = (t: number): P => {
    const [x0, y0, cx, cy, x1, y1] = troncos[0]!
    return [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1]
  }
  const galho = (t: number, dir: number, comp: number, alt: number) => {
    const [px, py] = noTronco(t)
    ramos.push([px, py, px + dir * comp * 0.45, py - alt * 0.4, px + dir * comp, py - alt])
  }

  if (familia === 'ampla') {
    const rx = s * (0.86 + 0.3 * q(1))
    const ry = s * (0.72 + 0.24 * q(2))
    const cy = -s * (1.15 + 0.2 * q(3))
    const cx = (q(4) - 0.5) * 0.35 * s
    const esq = q(22) > 0.3 ? gerarCopa(cx - rx * 0.64, cy + ry * 0.3, rx * (0.4 + 0.18 * q(20)), ry * 0.55, 6, q, 40, 0, rug) : null
    const dir = q(23) > 0.4 ? gerarCopa(cx + rx * 0.62, cy + ry * 0.22, rx * (0.36 + 0.18 * q(21)), ry * 0.5, 6, q, 60, 0, rug) : null
    const main = gerarCopa(cx, cy, rx, ry, 9 + Math.floor(q(5) * 4), q, 10, q(6) * 2, rug)
    for (const c of [esq, dir]) if (c) (copas.push(c), pontes.push(ponteEntre(q, c, main, 130 + copas.length * 9)))
    copas.push(main)
    for (const c of copas) luzes.push(luzDe(q, c, c === main ? 0.58 : 0.52, 0.3 + q(7), c === main ? 7 : 5, 80 + luzes.length * 7))
    crescentes.push(...crescentesDe(q, main, C ? 4 : 2, 150))
    if (C) for (const c of copas) if (c !== main) crescentes.push(...crescentesDe(q, c, 1, 170 + copas.indexOf(c) * 5))
    troncos.push([0, s * 0.08, cx * 0.3 + curva, -s * 0.4, cx * 0.55, cy + ry * 0.4])
    galho(0.42, lado, s * (0.38 + 0.2 * q(61)), s * 0.42)
    if (q(62) > 0.4) galho(0.62, -lado, s * (0.3 + 0.15 * q(63)), s * 0.34)
  } else if (familia === 'alongada') {
    // wider than P2's: an ovate crown with a heavier lower half and a side lobe that breaks the column
    const rx = s * ((C ? 0.7 : 0.62) + 0.24 * q(1))
    const ry = s * (0.9 + 0.28 * q(2))
    const cy = -s * (1.32 + 0.14 * q(3))
    const cx = (q(4) - 0.5) * 0.45 * s
    const base = gerarCopa(cx + (q(6) - 0.5) * 0.3 * rx, cy + ry * 0.32, rx * 0.98, ry * 0.56, 7, q, 40, 0, rug)
    const main = gerarCopa(cx, cy, rx, ry, 8 + Math.floor(q(5) * 3), q, 10, 0.2, rug * 0.9)
    const topo = gerarCopa(cx - rx * 0.12, cy - ry * 0.7, rx * 0.5, ry * 0.26, 5, q, 60, 0, rug)
    const lat = gerarCopa(cx + lado * rx * 0.74, cy + ry * (0.02 + 0.2 * q(8)), rx * 0.5, ry * 0.3, 5, q, 100, 0, rug)
    // C2: the crown is 12% taller, same width, same bottom edge (the trunk keeps its length)
    const peca = acab === 'C2' ? alongarY([base, lat, main, topo], ALTURA_C2) : [base, lat, main, topo]
    const [base2, lat2, main2, topo2] = peca as [Copa, Copa, Copa, Copa]
    copas.push(base2, lat2, main2, topo2)
    pontes.push(ponteEntre(q, lat2, main2, 140), ponteEntre(q, base2, main2, 146))
    luzes.push(luzDe(q, base2, 0.5, 0.3, 5, 90), luzDe(q, lat2, 0.45, 0.2, 4, 95), luzDe(q, main2, 0.56, 0.5, 6, 80), luzDe(q, topo2, 0.5, 0.1, 4, 99))
    crescentes.push(...crescentesDe(q, main2, C ? 4 : 2, 150))
    if (C) crescentes.push(...crescentesDe(q, topo2, 1, 170))
    troncos.push([0, s * 0.08, cx * 0.4 + curva, -s * 0.3, cx * 0.6, main2.cy + main2.ry * 0.5])
    galho(0.5, -lado, s * (0.3 + 0.15 * q(61)), s * 0.3)
  } else if (acab === 'C2') {
    // C2 irregular: the upper mass sits INSIDE the main crown's reach (bigger overlap, big bridges, a shared lit patch). The side of the
    // asymmetry (dir) and its strength (forca) vary with v. Light is never mirrored: every lit mass stays up-left of its crown.
    const dir = q(70) < 0.5 ? -1 : 1
    const forca = 0.65 + 0.7 * q(71)
    const main = gerarCopa(-s * 0.1 + (q(4) - 0.5) * 0.2 * s, -s * 1.12, s * 0.84 * (0.9 + 0.2 * q(1)), s * 0.7 * (0.9 + 0.2 * q(2)), 9, q, 10, q(6) * 2, rug)
    const alta = gerarCopa(main.cx + dir * s * (0.14 + 0.16 * forca), main.cy - s * (0.34 + 0.12 * forca), s * (0.58 + 0.1 * q(9)), s * 0.52, 7, q, 40, 0, rug)
    const baixa = gerarCopa(main.cx - dir * s * (0.5 + 0.2 * q(12)) * (0.8 + 0.3 * forca), s * -(0.8 + 0.15 * q(13)), s * 0.5 * (0.9 + 0.2 * q(14)), s * 0.42, 6, q, 60, 0, rug)
    const lasca = q(15) > 0.5 ? gerarCopa(alta.cx + dir * s * 0.1 * (q(16) - 0.2), alta.cy - alta.ry * 1.05, s * 0.3, s * 0.25, 5, q, 120, 0, rug) : null
    copas.push(baixa, main, alta)
    if (lasca) copas.push(lasca)
    const ponteGrande = (a: Copa, b: Copa, t: number, k0: number): Copa => {
      const rx = Math.max(a.rx, b.rx) * 0.9
      return gerarCopa(a.cx + (b.cx - a.cx) * t, a.cy + (b.cy - a.cy) * t, rx, rx * 0.82, 7, q, k0, 0.3, 0.1)
    }
    pontes.push(ponteGrande(main, alta, 0.45, 130), ponteGrande(main, alta, 0.7, 133), ponteEntre(q, main, baixa, 136))
    for (const c of copas) luzes.push(luzDe(q, c, c === main ? 0.58 : 0.55, 0.3, 5, 90 + copas.indexOf(c) * 7))
    crescentes.push(...crescentesDe(q, main, 4, 150), ...crescentesDe(q, alta, 2, 165))
    uniao.push(gerarCopa((main.cx + alta.cx) / 2 - alta.rx * 0.3, (main.cy + alta.cy) / 2 - alta.ry * 0.25, alta.rx * 0.62, alta.ry * 0.5, 6, q, 180, 0.2))
    troncos.push([0, s * 0.08, -s * 0.06 + curva, -s * 0.3, main.cx * 0.7, main.cy + main.ry * 0.5])
    troncos.push([main.cx * 0.5, -s * 0.5, (main.cx + alta.cx) * 0.3, -s * 0.9, alta.cx, alta.cy + alta.ry * 0.6])
    troncos.push([main.cx * 0.5, -s * 0.45, baixa.cx * 0.6, -s * 0.5, baixa.cx, baixa.cy + baixa.ry * 0.5])
    galho(0.3, -dir, s * 0.32, s * 0.28)
  } else {
    const main = gerarCopa(-s * 0.1 + (q(4) - 0.5) * 0.2 * s, -s * 1.12, s * 0.84 * (0.9 + 0.2 * q(1)), s * 0.7 * (0.9 + 0.2 * q(2)), 9, q, 10, q(6) * 2, rug)
    const alta = gerarCopa(-s * (0.46 + 0.3 * q(7)), -s * (1.66 + 0.18 * q(8)), s * 0.56 * (0.9 + 0.25 * q(9)), s * 0.5, 6, q, 40, 0, rug)
    const baixa = gerarCopa(s * (0.56 + 0.18 * q(12)), -s * (0.8 + 0.15 * q(13)), s * 0.5 * (0.9 + 0.2 * q(14)), s * 0.42, 6, q, 60, 0, rug)
    const lasca = q(15) > 0.5 ? gerarCopa(s * 0.2 * (q(16) - 0.4), -s * 2.2, s * 0.3, s * 0.25, 5, q, 120, 0, rug) : null
    copas.push(baixa, main, alta)
    if (lasca) copas.push(lasca)
    pontes.push(ponteEntre(q, main, alta, 130), ponteEntre(q, main, baixa, 136))
    for (const c of copas) luzes.push(luzDe(q, c, c === main ? 0.58 : 0.55, 0.3, 5, 90 + copas.indexOf(c) * 7))
    crescentes.push(...crescentesDe(q, main, C ? 4 : 2, 150), ...crescentesDe(q, alta, C ? 2 : 1, 165))
    troncos.push([0, s * 0.08, -s * 0.06 + curva, -s * 0.3, main.cx * 0.7, main.cy + main.ry * 0.5])
    troncos.push([main.cx * 0.5, -s * 0.5, alta.cx * 0.5, -s * 0.9, alta.cx, alta.cy + alta.ry * 0.6])
    troncos.push([main.cx * 0.5, -s * 0.45, baixa.cx * 0.6, -s * 0.5, baixa.cx, baixa.cy + baixa.ry * 0.5])
    galho(0.3, -lado, s * 0.32, s * 0.28)
  }
  return { troncos, espessura: Math.max(1.3, s * 0.2), copas, luzes, brilhos: [], sombras: [], pontes, ramos, crescentes, uniao, trincoCurva: curva }
}

function tracarCrescente(ctx: Ctx, c: Crescente) {
  const P = (a: number, k: number): P => [c.o.cx + Math.cos(a) * c.o.rx * k, c.o.cy + Math.sin(a) * c.o.ry * k]
  const am = (c.a0 + c.a1) / 2
  const p0 = P(c.a0, c.r)
  const p1 = P(c.a1, c.r)
  const co = P(am, c.r * 1.12)
  const ci = P(am, c.r * 0.7)
  ctx.beginPath()
  ctx.moveTo(p0[0], p0[1])
  ctx.quadraticCurveTo(co[0], co[1], p1[0], p1[1])
  ctx.quadraticCurveTo(ci[0], ci[1], p0[0], p0[1])
  ctx.closePath()
}

/** Only the contour segments on the shaded side (right / lower), one path. */
function tracarSombraDoContorno(ctx: Ctx, o: Copa) {
  ctx.beginPath()
  for (let i = 0; i < o.v.length; i++) {
    const c = o.c[i]!
    const a = Math.atan2((c[1] - o.cy) / o.ry, (c[0] - o.cx) / o.rx)
    if (a < -0.25 * Math.PI || a > 0.75 * Math.PI) continue
    const v0 = o.v[i]!
    const e = o.v[(i + 1) % o.v.length]!
    ctx.moveTo(v0[0], v0[1])
    ctx.quadraticCurveTo(c[0], c[1], e[0], e[1])
  }
}

function pintarArvoreRefinada(ctx: Ctx, a: ArvoreRefinada, s: number, acab: Refino, v: number, semSolo = false, modo: ModoDesenho = 'cor') {
  const c = cores(modo)
  // P2.4: in sepia the SAME C2 geometry is finished as pen and ink on parchment (no pale sticker halo, soft lit masses, hatching on the shaded side)
  const S = modo === 'sepia'
  const C = acab !== 'B'
  const q = sorteio(v)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const silhueta = [...a.copas, ...a.pontes]
  // light halo only: it keeps the crown readable on the ground without a dark sticker edge
  const halo = S ? 'rgba(238,226,190,0.26)' : C ? 'rgba(14,30,18,0.26)' : 'rgba(14,30,18,0.38)'
  ctx.strokeStyle = halo
  ctx.fillStyle = halo
  ctx.lineWidth = S ? 0.8 : C ? 1.1 : 1.7
  // sepia: no halo at all inside a grove, where the pale edges of neighbours would pile up into light seams
  if (!(S && semSolo)) {
    for (const o of silhueta) {
      tracar(ctx, o)
      ctx.fill()
      ctx.stroke()
    }
  }
  // soft ground shadow: lower alpha, C layers two feathered blobs
  if (semSolo) {
    // inside a grove the group casts one shadow (drawn by the grove), so shadows do not stack
  } else if (S) {
    sombraNoSolo(ctx, s * 0.55, s * 0.13, s * 1.05, s * 0.3, 'rgba(62,44,28,0.06)', q)
    sombraNoSolo(ctx, s * 0.5, s * 0.12, s * 0.7, s * 0.18, 'rgba(62,44,28,0.09)', q)
  } else if (C) {
    sombraNoSolo(ctx, s * 0.55, s * 0.13, s * 1.05, s * 0.3, 'rgba(14,26,18,0.07)', q)
    sombraNoSolo(ctx, s * 0.5, s * 0.12, s * 0.7, s * 0.18, 'rgba(14,26,18,0.11)', q)
  } else sombraNoSolo(ctx, s * 0.55, s * 0.12, s * 0.85, s * 0.2, 'rgba(14,26,18,0.15)', q)
  // trunk: tapered, with a root flare; twigs thinner
  const [x0, y0, cx, cy, x1, y1] = a.troncos[0]!
  const wb = a.espessura * 0.62
  const wt = a.espessura * 0.34
  ctx.beginPath()
  ctx.moveTo(x0 - wb * 1.35, y0)
  ctx.quadraticCurveTo(cx - (wb + wt) / 2, cy, x1 - wt, y1)
  ctx.lineTo(x1 + wt, y1)
  ctx.quadraticCurveTo(cx + (wb + wt) / 2, cy, x0 + wb * 1.35, y0)
  ctx.closePath()
  ctx.fillStyle = c.tronco
  ctx.fill()
  if (C) {
    ctx.strokeStyle = 'rgba(28,20,12,0.42)'
    ctx.lineWidth = Math.max(0.6, a.espessura * 0.3)
    ctx.beginPath()
    ctx.moveTo(x0 + wb * 0.5, y0)
    ctx.quadraticCurveTo(cx + (wb + wt) * 0.3, cy, x1 + wt * 0.5, y1)
    ctx.stroke()
  }
  ctx.strokeStyle = c.tronco
  for (let i = 1; i < a.troncos.length; i++) {
    const [ax, ay, bx, by, ex, ey] = a.troncos[i]!
    ctx.lineWidth = Math.max(0.9, a.espessura * 0.6)
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.quadraticCurveTo(bx, by, ex, ey)
    ctx.stroke()
  }
  ctx.lineWidth = Math.max(0.8, a.espessura * 0.45)
  for (const [ax, ay, bx, by, ex, ey] of a.ramos) {
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.quadraticCurveTo(bx, by, ex, ey)
    ctx.stroke()
  }
  // one thin ink underlay for the merged silhouette; the fills below cover its inner half and every inner seam
  ctx.strokeStyle = S ? 'rgba(62,44,28,0.66)' : C ? 'rgba(40,42,30,0.55)' : 'rgba(38,40,28,0.75)'
  ctx.lineWidth = S ? 1 : C ? 1.2 : 1.5
  for (const o of silhueta) {
    tracar(ctx, o)
    ctx.stroke()
  }
  for (const o of a.pontes) {
    preencher(ctx, o, c.sombra)
    preencher(ctx, derivar(o, 0.9, -o.rx * 0.04, -o.ry * 0.05), c.medio)
  }
  const dasCrescentes = (o: Copa) => a.crescentes.filter((k) => k.o === o)
  a.copas.forEach((o, i) => {
    preencher(ctx, o, c.sombra)
    preencher(ctx, derivar(o, 0.92, -o.rx * 0.04, -o.ry * 0.05), c.medio)
    preencher(ctx, a.luzes[i]!, c.luz)
    ctx.fillStyle = S ? 'rgba(238,226,190,0.3)' : C ? 'rgba(126,168,90,0.5)' : 'rgba(126,168,90,0.55)'
    for (const k of dasCrescentes(o)) {
      tracarCrescente(ctx, k)
      ctx.fill()
    }
    // C: a slightly heavier ink accent on the shaded side only, like a pen that presses harder away from the light
    if (C) {
      tracarSombraDoContorno(ctx, o)
      ctx.strokeStyle = S ? 'rgba(52,38,24,0.82)' : 'rgba(30,34,22,0.7)'
      ctx.lineWidth = 1.1
      ctx.stroke()
    }
  })
  ctx.fillStyle = S ? 'rgba(212,192,148,0.34)' : 'rgba(76,128,64,0.5)'
  for (const o of a.uniao) preencher(ctx, o, S ? 'rgba(212,192,148,0.34)' : 'rgba(76,128,64,0.5)')
  if (S) for (const o of a.copas) hachurar(ctx, o, c)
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

/** Style C2 (colour only) draws the grove with the consolidated C broadleaves; anything else keeps the P2 trees (control). */
function desenharBosque(ctx: Ctx, g: GlifoBase, estilo: string, modo: ModoDesenho) {
  const c = cores(modo)
  const q = sorteio(g.v)
  const refinado = estilo === 'C2'
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate(g.rot)
  if (refinado) {
    const sepia = modo === 'sepia'
    sombraNoSolo(ctx, g.tam * 0.45, g.tam * 0.2, g.tam * 2.7, g.tam * 0.95, sepia ? 'rgba(62,44,28,0.06)' : 'rgba(14,26,18,0.07)', q)
    sombraNoSolo(ctx, g.tam * 0.4, g.tam * 0.18, g.tam * 2.1, g.tam * 0.6, sepia ? 'rgba(62,44,28,0.09)' : 'rgba(14,26,18,0.1)', q)
  } else sombraNoSolo(ctx, g.tam * 0.45, g.tam * 0.2, g.tam * 2.5, g.tam * 0.8, c.solo, q)
  for (const m of estruturaBosque(g.tam, g.v)) {
    ctx.save()
    ctx.translate(m.x, m.y)
    if (refinado) pintarArvoreRefinada(ctx, estruturaArvoreRefinada(m.familia, m.s, m.v, 'C2'), m.s, 'C2', m.v, true, modo)
    else pintarArvore(ctx, estruturaArvore(m.familia, m.s, m.v), m.s, c, modo, m.v)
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

// ---- P2.3: refined complementary families (style 'R'): rounded low hills, fine curved reeds, leafy low vegetation -----------------------
// The P2 drawings above stay as the historical controls (any style other than 'R'). Same geometry in colour and sepia: the modes only
// differ in the finish. Nothing here places or distributes anything on the map.
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]]
const ptMedio = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

/** A tapered blade (leaf or reed): base width `w`, pointed tip, bending through `ctrl`. */
function lamina(ctx: Ctx, base: P, tip: P, ctrl: P, w: number) {
  const d = sub(tip, base)
  const n = Math.hypot(d[0], d[1]) || 1
  const nx = -d[1] / n
  const ny = d[0] / n
  ctx.beginPath()
  ctx.moveTo(base[0] + (nx * w) / 2, base[1] + (ny * w) / 2)
  ctx.quadraticCurveTo(ctrl[0] + nx * w * 0.35, ctrl[1] + ny * w * 0.35, tip[0], tip[1])
  ctx.quadraticCurveTo(ctrl[0] - nx * w * 0.35, ctrl[1] - ny * w * 0.35, base[0] - (nx * w) / 2, base[1] - (ny * w) / 2)
  ctx.closePath()
}

/** An S-curved blade: two quadratic segments through `meio`, so reeds bend organically instead of leaning straight. */
function laminaS(ctx: Ctx, base: P, c1: P, meio: P, c2: P, tip: P, w: number) {
  const d = sub(tip, base)
  const n = Math.hypot(d[0], d[1]) || 1
  const nx = -d[1] / n
  const ny = d[0] / n
  ctx.beginPath()
  ctx.moveTo(base[0] + (nx * w) / 2, base[1] + (ny * w) / 2)
  ctx.quadraticCurveTo(c1[0] + nx * w * 0.3, c1[1] + ny * w * 0.3, meio[0] + nx * w * 0.2, meio[1] + ny * w * 0.2)
  ctx.quadraticCurveTo(c2[0] + nx * w * 0.1, c2[1] + ny * w * 0.1, tip[0], tip[1])
  ctx.quadraticCurveTo(c2[0] - nx * w * 0.1, c2[1] - ny * w * 0.1, meio[0] - nx * w * 0.2, meio[1] - ny * w * 0.2)
  ctx.quadraticCurveTo(c1[0] - nx * w * 0.3, c1[1] - ny * w * 0.3, base[0] - (nx * w) / 2, base[1] - (ny * w) / 2)
  ctx.closePath()
}

/** Rounded polygon through the points (midpoint quadratics): no corner, so no triangular apex. */
function tracarArredondado(ctx: Ctx, pts: P[], fechar: boolean) {
  ctx.beginPath()
  ctx.moveTo(pts[0]![0], pts[0]![1])
  for (let i = 1; i < pts.length - 1; i++) {
    const m = ptMedio(pts[i]!, pts[i + 1]!)
    ctx.quadraticCurveTo(pts[i]![0], pts[i]![1], i === pts.length - 2 ? pts[pts.length - 1]![0] : m[0], i === pts.length - 2 ? pts[pts.length - 1]![1] : m[1])
  }
  if (fechar) ctx.closePath()
}

interface DomoR {
  x0: number
  x1: number
  /** Crest height. */
  h: number
  /** Profile from the left foot to the right foot (rounded crest, soft feet). */
  perfil: P[]
  /** Index of the crest sample. */
  topo: number
}

/** The geometry of one refined hill group: 2 to 3 low, long, rounded domes, heights and widths varying with v. */
export function estruturaColinaR(s: number, v: number): DomoR[] {
  const q = sorteio(v)
  const n = 2 + (q(1) > 0.35 ? 1 : 0)
  const out: DomoR[] = []
  let x = -s * 1.6
  for (let i = 0; i < n; i++) {
    const w = s * (1.25 + 0.8 * q(2 + i))
    const h = w * (0.17 + 0.13 * q(6 + i))
    const tc = 0.36 + 0.28 * q(10 + i) // crest position along the width (asymmetry)
    const ts = [0, 0.1, 0.22, 0.36, 0.5, 0.64, 0.78, 0.9, 1]
    const perfil: P[] = ts.map((t) => {
      const u = t < tc ? (0.5 * t) / tc : 0.5 + (0.5 * (t - tc)) / (1 - tc)
      return [x + w * t, -h * Math.pow(Math.sin(Math.PI * u), 1.5)]
    })
    // the sample nearest to the crest is the crest
    const topo = perfil.reduce((b, p, k) => (p[1] < perfil[b]![1] ? k : b), 0)
    out.push({ x0: x, x1: x + w, h, perfil, topo })
    x += w * (0.5 + 0.15 * q(14 + i))
  }
  return out.sort((a, b) => a.h - b.h) // the tallest in front
}

function desenharColinaR(ctx: Ctx, g: GlifoBase, _estilo: string, modo: ModoDesenho) {
  const c = cores(modo)
  const q = sorteio(g.v)
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate(g.rot)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const d of estruturaColinaR(g.tam, g.v)) {
    const p = d.perfil
    tracarArredondado(ctx, p, true)
    ctx.fillStyle = c.colina
    ctx.fill()
    // light from the left: a faint lit wash on the left half, a soft shaded flank on the right half
    const esq = p.slice(0, d.topo + 1)
    const dir = p.slice(d.topo)
    tracarArredondado(ctx, [...esq.map((a): P => a), ...esq.map((a): P => [a[0], a[1] * 0.45]).reverse(), esq[0]!], true)
    ctx.fillStyle = modo === 'cor' ? 'rgba(206,212,128,0.3)' : 'rgba(248,238,206,0.55)'
    ctx.fill()
    tracarArredondado(ctx, [...dir, ...dir.map((a): P => [a[0], a[1] * 0.4]).reverse(), dir[0]!], true)
    ctx.fillStyle = c.colinaSombra
    ctx.fill()
    if (modo === 'sepia') {
      // engraving: short curved strokes down the shaded flank, same flank as the colour wash
      ctx.strokeStyle = c.hachura
      ctx.lineWidth = 0.7
      for (let j = 1; j < dir.length - 1; j++) {
        const a = dir[j]!
        ctx.beginPath()
        ctx.moveTo(a[0], a[1])
        ctx.quadraticCurveTo(a[0] + d.h * 0.1, a[1] * 0.7, a[0] + d.h * 0.22, a[1] * 0.35)
        ctx.stroke()
      }
    }
    // a couple of grass ticks on the lit slope: it reads as a grassy swell, not a rock
    ctx.strokeStyle = modo === 'cor' ? 'rgba(80,96,40,0.6)' : c.tinta
    ctx.lineWidth = 0.6
    for (let j = 0; j < 2; j++) {
      const a = esq[Math.min(esq.length - 1, 1 + Math.floor(q(30 + j) * Math.max(1, esq.length - 2)))]!
      ctx.beginPath()
      ctx.moveTo(a[0] - 0.8, a[1] * 0.55)
      ctx.lineTo(a[0], a[1] * 0.55 - 1.6)
      ctx.lineTo(a[0] + 0.8, a[1] * 0.55)
      ctx.stroke()
    }
    // soft crest rim only (never the base line)
    tracarArredondado(ctx, p, false)
    ctx.strokeStyle = modo === 'cor' ? 'rgba(70,62,38,0.45)' : c.tinta
    ctx.lineWidth = modo === 'cor' ? 0.8 : 0.9
    ctx.stroke()
  }
  ctx.restore()
}

interface HasteR {
  x: number
  tip: P
  c1: P
  meio: P
  c2: P
  w: number
  espiga: boolean
  luz: boolean
}
/** The geometry of one refined reed clump: 2 or 3 sub-tufts with gaps, stems of different heights, leans and curves. */
export function estruturaJuncoR(s: number, v: number): HasteR[] {
  const q = sorteio(v)
  const nT = 2 + (q(1) > 0.4 ? 1 : 0)
  const out: HasteR[] = []
  for (let t = 0; t < nT; t++) {
    const cx = (t - (nT - 1) / 2) * s * (0.75 + 0.5 * q(2 + t)) + (q(5 + t) - 0.5) * s * 0.3
    const lean = (q(8 + t) - 0.5) * s * 0.55
    const m = 2 + Math.floor(q(11 + t) * 3)
    for (let k = 0; k < m; k++) {
      const key = 20 + t * 17 + k * 3
      const x = cx + (q(key) - 0.5) * s * 0.35
      const alt = s * (0.8 + 1.8 * q(key + 1)) * (k === 0 ? 1 : 0.8)
      const tipx = x + lean + (q(key + 2) - 0.5) * s * 0.5
      const bend = (q(key + 2) < 0.5 ? -1 : 1) * s * (0.05 + 0.11 * q(key + 1))
      const meio: P = [x + (tipx - x) * 0.45 + bend, -alt * 0.52]
      out.push({
        x,
        tip: [tipx, -alt],
        c1: [x + (tipx - x) * 0.1 + bend * 0.6, -alt * 0.25],
        meio,
        c2: [meio[0] + (tipx - meio[0]) * 0.3 - bend * 0.5, -alt * 0.78],
        w: Math.max(0.9, s * (0.12 + 0.05 * q(key + 1))),
        espiga: q(key + 2) > 0.78,
        luz: q(key) > 0.5,
      })
    }
  }
  return out.sort((a, b) => a.x - b.x)
}

function desenharJuncoR(ctx: Ctx, g: GlifoBase, _estilo: string, modo: ModoDesenho) {
  const c = cores(modo)
  const q = sorteio(g.v)
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate(g.rot)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const hastes = estruturaJuncoR(g.tam, g.v)
  sombraNoSolo(ctx, g.tam * 0.1, g.tam * 0.08, g.tam * 1.0, g.tam * 0.16, modo === 'cor' ? 'rgba(14,26,18,0.12)' : 'rgba(62,44,28,0.1)', q)
  const escuro = modo === 'cor' ? '#56682F' : 'rgba(92,72,46,0.9)'
  const claro = modo === 'cor' ? '#8DA35A' : 'rgba(138,114,76,0.9)'
  for (const h of hastes) {
    laminaS(ctx, [h.x, 0], h.c1, h.meio, h.c2, h.tip, h.w)
    if (modo === 'cor') {
      ctx.strokeStyle = 'rgba(20,30,16,0.28)'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
    ctx.fillStyle = h.luz ? claro : escuro
    ctx.fill()
    if (modo === 'sepia') {
      ctx.strokeStyle = c.tinta
      ctx.lineWidth = 0.5
      ctx.stroke()
    }
    if (h.espiga) {
      // slim cattail head near the tip
      const e = qpt(h.meio, h.c2, h.tip, 0.7)
      const sp = gerarCopa(e[0], e[1], g.tam * 0.07 + 0.4, g.tam * 0.17 + 0.7, 4, q, 300 + Math.round(h.x * 10), 0, 0.04)
      preencher(ctx, sp, c.espiga)
    }
  }
  ctx.restore()
}

interface FolhaR {
  base: P
  tip: P
  ctrl: P
  w: number
  luz: boolean
}
interface TufoR {
  folhas: FolhaR[]
  /** Optional low shrub mass behind the leaves. */
  moita: Copa | null
}
/** The geometry of one refined low-vegetation clump: 2 or 3 leafy tufts, leaves fanning out, a few loose blades. */
export function estruturaRasteiraR(s: number, v: number): TufoR[] {
  const q = sorteio(v)
  const nT = 2 + (q(1) > 0.55 ? 1 : 0)
  const out: TufoR[] = []
  for (let t = 0; t < nT; t++) {
    const bx = (t - (nT - 1) / 2) * s * (0.7 + 0.4 * q(2 + t)) + (q(6 + t) - 0.5) * s * 0.3
    const by = (q(9 + t) - 0.5) * s * 0.18
    const n = 6 + Math.floor(q(12 + t) * 4)
    const folhas: FolhaR[] = []
    for (let k = 0; k < n; k++) {
      const key = 30 + t * 23 + k * 3
      const f = n === 1 ? 0 : k / (n - 1)
      const ang = (-1.15 + 2.3 * f + (q(key) - 0.5) * 0.3) // radians from vertical, left to right
      const central = 1 - Math.abs(f - 0.5) * 1.1
      const L = s * (0.36 + 0.5 * q(key + 1)) * (0.65 + 0.5 * central)
      const tip: P = [bx + Math.sin(ang) * L, by - Math.cos(ang) * L]
      const bend = (q(key + 2) - 0.5) * L * 0.5
      folhas.push({
        base: [bx + (q(key + 2) - 0.5) * s * 0.12, by],
        tip,
        ctrl: [(bx + tip[0]) / 2 + bend, (by + tip[1]) / 2 - L * 0.08],
        w: Math.max(0.7, s * (0.09 + 0.06 * q(key + 1))),
        luz: ang < 0.1,
      })
    }
    const moita = q(15 + t) > 0.55 ? gerarCopa(bx, by - s * 0.14, s * 0.3, s * 0.2, 5, q, 400 + t * 9, 0.2, 0.18) : null
    out.push({ folhas, moita })
  }
  return out
}

function desenharRasteiraR(ctx: Ctx, g: GlifoBase, _estilo: string, modo: ModoDesenho) {
  const c = cores(modo)
  const q = sorteio(g.v)
  const s = g.tam
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate(g.rot)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  sombraNoSolo(ctx, s * 0.1, s * 0.08, s * 1.0, s * 0.15, modo === 'cor' ? 'rgba(14,26,18,0.1)' : 'rgba(62,44,28,0.08)', q)
  const escuro = modo === 'cor' ? '#2E6234' : 'rgba(110,88,56,0.9)'
  const claro = modo === 'cor' ? '#4C8040' : 'rgba(160,136,96,0.9)'
  const sombra = modo === 'cor' ? '#1F4A28' : 'rgba(84,64,40,0.95)'
  for (const tufo of estruturaRasteiraR(s, g.v)) {
    if (tufo.moita) {
      preencher(ctx, tufo.moita, modo === 'cor' ? 'rgba(38,84,44,0.8)' : 'rgba(120,98,64,0.55)')
    }
    for (const f of tufo.folhas) {
      lamina(ctx, f.base, f.tip, f.ctrl, f.w)
      ctx.fillStyle = f.luz ? claro : escuro
      ctx.fill()
      if (modo === 'cor') {
        ctx.strokeStyle = sombra
        ctx.lineWidth = 0.4
        ctx.stroke()
      } else {
        ctx.strokeStyle = c.tinta
        ctx.lineWidth = 0.45
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

/**
 * Style 'P3' (P3.2): the consolidated finish of every family in ONE argument. Broadleaves and groves use C2, the complementary
 * families use R, in both modes. Every other style keeps its historical meaning (controls A, B, C, C2, R untouched).
 */
export const ESTILO_P3: Readonly<Record<TipoAdarlan, string>> = {
  'folhosa-ampla': 'C2',
  'folhosa-alongada': 'C2',
  'folhosa-irregular': 'C2',
  bosque: 'C2',
  'colina-suave': 'R',
  junco: 'R',
  rasteira: 'R',
}
const comP3 = (tipo: TipoAdarlan, d: Desenhista): Desenhista => (ctx, g, e, m) => d(ctx, g, e === 'P3' ? ESTILO_P3[tipo] : e, m)

const DESENHISTAS_BASE: Readonly<Record<TipoAdarlan, Desenhista>> = {
  'folhosa-ampla': desenharArvore('ampla'),
  'folhosa-alongada': desenharArvore('alongada'),
  'folhosa-irregular': desenharArvore('irregular'),
  bosque: desenharBosque,
  // style 'R' (P2.3) selects the refined complementary families; any other style keeps the P2 drawing (historical control)
  'colina-suave': (ctx, g, e, m) => (e === 'R' ? desenharColinaR(ctx, g, e, m) : desenharColina(ctx, g, e, m)),
  junco: (ctx, g, e, m) => (e === 'R' ? desenharJuncoR(ctx, g, e, m) : desenharJunco(ctx, g, e, m)),
  rasteira: (ctx, g, e, m) => (e === 'R' ? desenharRasteiraR(ctx, g, e, m) : desenharRasteira(ctx, g, e, m)),
}

export const DESENHISTAS_ADARLAN: Readonly<Record<TipoAdarlan, Desenhista>> = Object.fromEntries(TIPOS_ADARLAN.map((t) => [t, comP3(t, DESENHISTAS_BASE[t])])) as Record<TipoAdarlan, Desenhista>

/** Registers the Adarlan glyph types in the glyph registry (idempotent). The Adarlan biome calls it; planning nothing means drawing nothing. */
export function registrarGlifosAdarlan(): void {
  for (const t of TIPOS_ADARLAN) registrarGlifo(t, DESENHISTAS_ADARLAN[t])
}

