/**
 * Adarlan, prototype P1: GROUND IDENTITY only (docs/biomas/adarlan/REVISAO-ARTISTICA-ADARLAN.md, section 8).
 * No new symbols, no spatial distribution, no ecotone, no mountain removal.
 *
 * Why the ground is repainted here instead of through a zone-palette override: the colour field blends every zone up to
 * d < 1.25, and the ellipse of r05-adarlan reaches into the interior of r03-terrasen (d ≤ 1). Overriding the zone colour would
 * therefore change pixels INSIDE Terrasen. Here the same change (exactly what the override would give) is applied pixel by
 * pixel, multiplied by a protection mask that is 0 wherever the distorted distance to a Terrasen zone is ≤ 1.
 *
 * Determinism: everything comes from `h2` (own hash) and the map's noise function; the map's shared random stream is never
 * touched, so nothing else on the map can move (R4 checks it: any shifted default symbol would show up as a far-away diff).
 */
import { h2, sm } from '../amostragem'
import type { ModoDesenho } from '../tipos'

export type RGB = [number, number, number]
export type PaletaId = 'A' | 'B' | 'C'
/** 0 = palette only (no texture); 1, 2, 3 = textures M1, M2, M3 (sepia: S1, S2, S3). */
export type TexturaId = 0 | 1 | 2 | 3

export interface PaletaAdarlan {
  chao: string
  /** Natural open areas (the zone id r05-adarlan-campos is historical: no agricultural reading, C8). */
  aberto: string
  copa: string
}

/** The three candidate palettes of PLANO-ADARLAN.md, section 4.1. A is provisional; none is chosen here. */
export const PALETAS_ADARLAN: Readonly<Record<PaletaId, PaletaAdarlan>> = {
  A: { chao: '#95994A', aberto: '#A5936B', copa: '#244E2D' },
  B: { chao: '#919951', aberto: '#A8A06C', copa: '#244E2D' },
  C: { chao: '#9D9C51', aberto: '#B3A477', copa: '#244E2D' },
}

export const ZONA_CHAO = 'r05-adarlan'
export const ZONA_ABERTA = 'r05-adarlan-campos'
/** Zones whose interior is protected (Terrasen). */
export const protegida = (id: string) => id.startsWith('r03-')

interface ZonaGeo {
  id: string
  cx: number
  cy: number
  rx: number
  ry: number
  peso?: number
  cor: string
}

export interface EntradaChao {
  W: number
  H: number
  at: (x: number, y: number) => number
  noise: (x: number, y: number) => number
  zonas: { id: string }[]
}

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const shade = (c: RGB, f: number): RGB => (f >= 0 ? mix(c, [255, 255, 255], f) : mix(c, [0, 0, 0], -f))
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (t: number) => t * t * (3 - 2 * t)

const S = 4 // same cell size as the colour field (colorir.ts)
/** Area that can change: covers d ≤ 1.6 of both Adarlan zones (R4's allowed reach), in map fractions. */
export const JANELA = { x0: 0.55, y0: 0.12, x1: 1, y1: 0.7 } as const

/** The colour field's zone distortion (same expressions as buildField in colorir.ts), at a normalised point. */
export function distorcer(noise: EntradaChao['noise'], nx: number, ny: number): [number, number] {
  const wx = nx + 0.022 * noise(nx * 5 + 3, ny * 5 + 3) + 0.01 * noise(nx * 14, ny * 14)
  const wy = ny + 0.022 * noise(nx * 5 + 13, ny * 5 + 13) + 0.01 * noise(nx * 14 + 7, ny * 14)
  return [wx, wy]
}

const dist = (z: ZonaGeo, wx: number, wy: number) => Math.hypot((wx - z.cx) / z.rx, (wy - z.cy) / z.ry)

/** Value noise in [0,1] on an integer lattice, smoothstep-interpolated, from the project's own hash. */
function vnoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = smooth(x - xi)
  const v = smooth(y - yi)
  const a = h2(xi, yi, seed)
  const b = h2(xi + 1, yi, seed)
  const c = h2(xi, yi + 1, seed)
  const d = h2(xi + 1, yi + 1, seed)
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
}

/** Fractal value noise in about [-1,1]; each octave is rotated so no lattice axis shows through. */
export function fbm(x: number, y: number, seed: number, oitavas: number): number {
  let s = 0
  let n = 0
  let amp = 1
  let px = x
  let py = y
  for (let i = 0; i < oitavas; i++) {
    s += amp * (vnoise(px, py, seed + i * 17) * 2 - 1)
    n += amp
    amp *= 0.5
    const rx = px * 0.8 - py * 0.6
    const ry = px * 0.6 + py * 0.8
    px = rx * 2.03 + 11.3
    py = ry * 2.03 - 7.1
  }
  return s / n
}

/** Cell grid over the window: Adarlan's share of the field and the colour change of the palette (per cell, like the field). */
interface Grade {
  cx0: number
  cy0: number
  cw: number
  ch: number
  frac: Float32Array
  dr: Float32Array
  dg: Float32Array
  db: Float32Array
  /** Low-frequency texture fields per cell (shared by the colour and sepia variants). */
  lav: Float32Array
  man: Float32Array
  rel: Float32Array
}

function criarGrade(e: EntradaChao, paleta: PaletaAdarlan | null): Grade {
  const LW = Math.ceil(e.W / S)
  const LH = Math.ceil(e.H / S)
  const cx0 = Math.max(0, Math.floor((JANELA.x0 * e.W) / S) - 1)
  const cy0 = Math.max(0, Math.floor((JANELA.y0 * e.H) / S) - 1)
  const cx1 = Math.min(LW, Math.ceil((JANELA.x1 * e.W) / S) + 1)
  const cy1 = Math.min(LH, Math.ceil((JANELA.y1 * e.H) / S) + 1)
  const cw = cx1 - cx0
  const ch = cy1 - cy0
  const n = cw * ch
  const g: Grade = { cx0, cy0, cw, ch, frac: new Float32Array(n), dr: new Float32Array(n), dg: new Float32Array(n), db: new Float32Array(n), lav: new Float32Array(n), man: new Float32Array(n), rel: new Float32Array(n) }
  const zonas = e.zonas as unknown as ZonaGeo[]
  const novo: Record<string, RGB> = paleta ? { [ZONA_CHAO]: hex(paleta.chao), [ZONA_ABERTA]: hex(paleta.aberto) } : {}
  for (let j = 0; j < ch; j++) {
    for (let i = 0; i < cw; i++) {
      const lx = cx0 + i
      const ly = cy0 + j
      const nx = ((lx + 0.5) * S) / e.W
      const ny = ((ly + 0.5) * S) / e.H
      const [wx, wy] = distorcer(e.noise, nx, ny)
      // same weights as buildField: default share 0.1, smoothstep falloff to d = 1.25, zone weight factor
      let sw = 0.1
      let wa = 0
      let dr = 0
      let dg = 0
      let db = 0
      for (const z of zonas) {
        const d = dist(z, wx, wy)
        if (d >= 1.25) continue
        const w = smooth(clamp01((1.25 - d) / 0.75)) * (z.peso ?? 1)
        sw += w
        if (z.id === ZONA_CHAO || z.id === ZONA_ABERTA) {
          wa += w
          const alvo = novo[z.id]
          if (alvo) {
            const c = hex(z.cor)
            dr += (alvo[0] - c[0]) * w
            dg += (alvo[1] - c[1]) * w
            db += (alvo[2] - c[2]) * w
          }
        }
      }
      const k = j * cw + i
      g.frac[k] = wa / sw
      g.dr[k] = dr / sw
      g.dg[k] = dg / sw
      g.db[k] = db / sw
      const px = (lx + 0.5) * S
      const py = (ly + 0.5) * S
      g.lav[k] = fbm(px / 230, py / 230, 101, 3)
      const qx = fbm(px / 180, py / 180, 201, 2)
      const qy = fbm(px / 180, py / 180, 202, 2)
      g.man[k] = fbm((px + 90 * qx) / 75, (py + 90 * qy) / 75, 203, 4)
      g.rel[k] = fbm(px / 140, py / 140, 301, 4)
    }
  }
  return g
}

/** Bilinear sample of a cell array at a pixel (same convention as sampleField in colorir.ts). */
function amostra(g: Grade, a: Float32Array, x: number, y: number): number {
  const fx = Math.min(g.cw - 1.001, Math.max(0, x / S - 0.5 - g.cx0))
  const fy = Math.min(g.ch - 1.001, Math.max(0, y / S - 0.5 - g.cy0))
  const x0 = fx | 0
  const y0 = fy | 0
  const tx = fx - x0
  const ty = fy - y0
  const i00 = y0 * g.cw + x0
  return (a[i00]! * (1 - tx) + a[i00 + 1]! * tx) * (1 - ty) + (a[i00 + g.cw]! * (1 - tx) + a[i00 + g.cw + 1]! * tx) * ty
}

/**
 * Protection mask at a pixel: 0 wherever the distorted distance to a protected (Terrasen) zone is ≤ 1, rising to 1 by d = 1.12.
 * Exact per pixel (not interpolated), so R4 can check it with the same definition.
 */
function criarProtecao(e: EntradaChao) {
  const zonas = (e.zonas as unknown as ZonaGeo[]).filter((z) => protegida(z.id))
  // rows that can be near a protected zone at all (with the largest possible distortion of 0.032)
  const yMax = Math.max(...zonas.map((z) => z.cy + z.ry * 1.12 + 0.04)) * e.H
  return (x: number, y: number): number => {
    if (y > yMax) return 1
    const [wx, wy] = distorcer(e.noise, (x + 0.5) / e.W, (y + 0.5) / e.H)
    let d = Infinity
    for (const z of zonas) d = Math.min(d, dist(z, wx, wy))
    return d <= 1 ? 0 : sm(1, 1.12, d)
  }
}

// ---- textures --------------------------------------------------------------------------------------------------------
// Natural ground only: no field divisions, no grid, no polygons (review of 2026-11-27, C8). Each texture is a soft pull of the
// ground colour toward a target, weighted by Adarlan's share of the field and by the protection mask.

interface Tons {
  claro: RGB
  escuro: RGB
  veg: RGB
  aberto: RGB
  sombra: RGB
  luz: RGB
  pontilhado: RGB
}

function tonsCor(p: PaletaAdarlan): Tons {
  const chao = hex(p.chao)
  const aberto = hex(p.aberto)
  const copa = hex(p.copa)
  return {
    claro: shade(mix(chao, aberto, 0.5), 0.06),
    escuro: shade(chao, -0.18),
    veg: mix(copa, chao, 0.45),
    aberto: shade(aberto, 0.04),
    sombra: shade(chao, -0.14),
    luz: shade(mix(chao, aberto, 0.35), 0.1),
    pontilhado: copa,
  }
}

/** Sepia equivalents: umber and paper tones of the approved parchment language (no zone colours in sepia). */
const TONS_SEPIA: Tons = {
  claro: [245, 234, 202],
  escuro: [212, 194, 148],
  veg: [196, 176, 128],
  aberto: [246, 236, 206],
  sombra: [214, 196, 152],
  luz: [247, 238, 210],
  pontilhado: [62, 44, 28],
}

function puxar(c: RGB, alvo: RGB, a: number): void {
  if (a <= 0) return
  c[0] += (alvo[0] - c[0]) * a
  c[1] += (alvo[1] - c[1]) * a
  c[2] += (alvo[2] - c[2]) * a
}

function aplicarTextura(c: RGB, tex: TexturaId, t: Tons, g: Grade, x: number, y: number, peso: number): void {
  if (tex === 0 || peso <= 0) return
  if (tex === 1) {
    // M1: soft natural washes, large and slow (no divisions)
    const n = amostra(g, g.lav, x, y)
    puxar(c, t.claro, 0.3 * sm(0, 0.45, n) * peso)
    puxar(c, t.escuro, 0.24 * sm(0, 0.45, -n) * peso)
  } else if (tex === 2) {
    // M2: organic patches of vegetation (darker, finely mottled) and natural open ground (lighter)
    const v = amostra(g, g.man, x, y)
    const veg = sm(0.1, 0.36, v)
    puxar(c, t.veg, 0.3 * veg * peso)
    if (veg > 0) puxar(c, t.pontilhado, 0.12 * veg * sm(0.6, 0.86, vnoise(x / 3.1, y / 3.1, 208)) * peso)
    puxar(c, t.aberto, 0.32 * sm(-0.1, -0.34, v) * peso)
  } else {
    // M3: natural relief variation (light from the north-west) plus a faint wash; the delicate strokes are drawn afterwards
    const n = amostra(g, g.lav, x, y)
    const luz = (amostra(g, g.rel, x - 6, y - 6) - amostra(g, g.rel, x + 6, y + 6)) * 9
    puxar(c, t.luz, 0.26 * sm(0, 0.6, luz) * peso)
    puxar(c, t.sombra, 0.26 * sm(0, 0.6, -luz) * peso)
    puxar(c, t.claro, 0.12 * sm(0, 0.45, n) * peso)
  }
}

/** M3/S3 strokes: small grass tufts and short contour arcs, clustered by noise (never on a grid), in ink at low alpha. */
function desenharTracos(ctx: CanvasRenderingContext2D, e: EntradaChao, g: Grade, protecao: (x: number, y: number) => number, tinta: RGB) {
  const passo = 10
  const x0 = Math.floor(JANELA.x0 * e.W)
  const x1 = Math.ceil(JANELA.x1 * e.W)
  const y0 = Math.floor(JANELA.y0 * e.H)
  const y1 = Math.ceil(JANELA.y1 * e.H)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineWidth = 0.8
  for (let gy = y0; gy < y1; gy += passo) {
    for (let gx = x0; gx < x1; gx += passo) {
      const x = gx + h2(gx, gy, 311) * passo
      const y = gy + h2(gx, gy, 312) * passo
      const peso = sm(0.45, 0.8, amostra(g, g.frac, x, y))
      if (peso <= 0) continue
      // clustered acceptance: dense in some stretches, almost empty in others
      const dens = 0.06 + 0.3 * sm(-0.05, 0.4, fbm(x / 70, y / 70, 305, 2))
      if (h2(gx, gy, 313) > dens * peso) continue
      // land only, away from the coast (the river and lake strokes are painted over this layer anyway)
      if (e.at(x | 0, y | 0) < 0.03 || e.at((x - 8) | 0, y | 0) <= 0.01 || e.at((x + 8) | 0, y | 0) <= 0.01 || e.at(x | 0, (y - 8) | 0) <= 0.01 || e.at(x | 0, (y + 8) | 0) <= 0.01) continue
      if (protecao(x - 8, y - 8) < 1 || protecao(x + 8, y + 8) < 1) continue
      const a = 0.14 + 0.1 * h2(gx, gy, 314)
      ctx.strokeStyle = `rgba(${tinta[0]},${tinta[1]},${tinta[2]},${a.toFixed(3)})`
      ctx.beginPath()
      if (h2(gx, gy, 315) < 0.55) {
        // grass tuft: three short strokes fanning up from one base
        const l = 3 + 2.2 * h2(gx, gy, 316)
        for (const ang of [-0.5, 0, 0.45]) {
          const a2 = ang + (h2(gx, gy, 317) - 0.5) * 0.3
          ctx.moveTo(x + ang * 1.4, y)
          ctx.quadraticCurveTo(x + ang * 1.6 + Math.sin(a2) * l * 0.4, y - l * 0.6, x + Math.sin(a2) * l, y - Math.cos(a2) * l)
        }
      } else {
        // short contour arc, oriented along the relief (perpendicular to its gradient)
        const gxr = amostra(g, g.rel, x + 6, y) - amostra(g, g.rel, x - 6, y)
        const gyr = amostra(g, g.rel, x, y + 6) - amostra(g, g.rel, x, y - 6)
        const ang = Math.atan2(gyr, gxr) + Math.PI / 2
        const l = 4 + 3 * h2(gx, gy, 318)
        const ux = Math.cos(ang) * l
        const uy = Math.sin(ang) * l
        ctx.moveTo(x - ux, y - uy)
        ctx.quadraticCurveTo(x - uy * 0.35, y + ux * 0.35, x + ux, y + uy)
      }
      ctx.stroke()
    }
  }
  ctx.restore()
}

/**
 * Paints Adarlan's ground over the raster, after the terrain and before lakes, rivers and symbols.
 * Colour: the palette change of the two Adarlan zones (exactly what the zone override would give) and the texture.
 * Sepia: the texture only (the parchment has no zone colours).
 */
export function desenharChao(ctx: CanvasRenderingContext2D, e: EntradaChao, modo: ModoDesenho, paleta: PaletaId, textura: TexturaId): void {
  const pal = PALETAS_ADARLAN[paleta]
  const g = criarGrade(e, modo === 'cor' ? pal : null)
  const tons = modo === 'cor' ? tonsCor(pal) : TONS_SEPIA
  const protecao = criarProtecao(e)
  const x0 = Math.floor(JANELA.x0 * e.W)
  const y0 = Math.floor(JANELA.y0 * e.H)
  const x1 = Math.min(e.W, Math.ceil(JANELA.x1 * e.W))
  const y1 = Math.min(e.H, Math.ceil(JANELA.y1 * e.H))
  const img = ctx.getImageData(x0, y0, x1 - x0, y1 - y0)
  const d = img.data
  const largura = x1 - x0
  const vidro: RGB = [0.98, 0.96, 0.9] // the warm glaze of paintColorido
  const c: RGB = [0, 0, 0]
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const frac = amostra(g, g.frac, x, y)
      if (frac <= 0) continue
      const el = e.at(x, y)
      if (el <= 0) continue
      // the coastline ink of both painters is left alone
      if (e.at(x - 2, y) <= 0 || e.at(x + 2, y) <= 0 || e.at(x, y - 2) <= 0 || e.at(x, y + 2) <= 0) continue
      const p = protecao(x, y)
      if (p <= 0) continue
      const i = ((y - y0) * largura + (x - x0)) * 4
      c[0] = d[i]!
      c[1] = d[i + 1]!
      c[2] = d[i + 2]!
      if (modo === 'cor') {
        // the field change carried through the same factors paintColorido applies to the field colour
        const mott = 1 + 0.09 * e.noise((x / e.W) * 20 + 80, (y / e.W) * 20)
        const dark = 1 - 0.1 * clamp01((el - 0.15) / 0.7)
        const praia = 1 - 0.5 * clamp01(1 - el / 0.07)
        const k = mott * dark * praia * p
        c[0] += amostra(g, g.dr, x, y) * k * vidro[0]
        c[1] += amostra(g, g.dg, x, y) * k * vidro[1]
        c[2] += amostra(g, g.db, x, y) * k * vidro[2]
      }
      aplicarTextura(c, textura, tons, g, x, y, sm(0.15, 0.75, frac) * p)
      d[i] = c[0]
      d[i + 1] = c[1]
      d[i + 2] = c[2]
    }
  }
  ctx.putImageData(img, x0, y0)
  if (textura === 3) desenharTracos(ctx, e, g, protecao, modo === 'cor' ? [64, 56, 45] : TONS_SEPIA.pontilhado)
}
