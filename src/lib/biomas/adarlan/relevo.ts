/**
 * Geometry of the map's DEFAULT relief (mountains and hill arcs) as it is really drawn, and of the visual extent of the Adarlan
 * glyphs as they are really drawn, so a planner can ask "would this glyph touch the preserved relief?" without conservative
 * bounding boxes and without a circle that the real ink escapes (P3.3).
 *
 * Relief (colorir.ts and terreno.ts draw the same geometry in both modes):
 *   mountain (x, y, s): filled triangle (x − s, y), (x − 0.1 s, y − 1.35 s), (x + s, y)
 *   hill arc (x, y, s): arc of radius s centred on (x, y), angles 1.1 π to 1.9 π (a 1.4 px line; the ground under it is empty)
 * Glyph: the convex hull of everything the glyph draws (every outline point of its recorded paths, curves sampled), the same
 * geometry in both modes. Nothing here moves, removes or redraws a relief symbol.
 */
import { desenharGlifo } from '../glifos'
import { GravadorSvg } from '../gravador-svg'
import type { SimboloRelevo } from '../bioma'
import type { GlifoBase } from '../tipos'
import { registrarGlifosAdarlan } from './glifos-adarlan'

export type Ponto = readonly [number, number]

// ---- planar geometry ------------------------------------------------------------------------------------------------------------------
const cruz = (o: Ponto, a: Ponto, b: Ponto) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

/** Convex hull (counter-clockwise in a y-down frame it is clockwise on screen; only consistency matters). Fewer than 3 points: returned as is. */
export function casco(pts: readonly Ponto[]): Ponto[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const baixo: Ponto[] = []
  for (const q of p) {
    while (baixo.length >= 2 && cruz(baixo[baixo.length - 2]!, baixo[baixo.length - 1]!, q) <= 0) baixo.pop()
    baixo.push(q)
  }
  const cima: Ponto[] = []
  for (const q of [...p].reverse()) {
    while (cima.length >= 2 && cruz(cima[cima.length - 2]!, cima[cima.length - 1]!, q) <= 0) cima.pop()
    cima.push(q)
  }
  baixo.pop()
  cima.pop()
  return [...baixo, ...cima]
}

const distPontoSegmento = (p: Ponto, a: Ponto, b: Ponto) => {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = dx === 0 && dy === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

const cruzam = (a: Ponto, b: Ponto, c: Ponto, d: Ponto) => {
  const d1 = cruz(a, b, c)
  const d2 = cruz(a, b, d)
  const d3 = cruz(c, d, a)
  const d4 = cruz(c, d, b)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}

const distSegmentos = (a: Ponto, b: Ponto, c: Ponto, d: Ponto) => (cruzam(a, b, c, d) ? 0 : Math.min(distPontoSegmento(a, c, d), distPontoSegmento(b, c, d), distPontoSegmento(c, a, b), distPontoSegmento(d, a, b)))

/** Point inside (or on) a convex polygon given in either orientation. */
function dentroDoConvexo(p: Ponto, poly: readonly Ponto[]): boolean {
  let pos = false
  let neg = false
  for (let i = 0; i < poly.length; i++) {
    const c = cruz(poly[i]!, poly[(i + 1) % poly.length]!, p)
    if (c > 0) pos = true
    else if (c < 0) neg = true
    if (pos && neg) return false
  }
  return true
}

/** Minimum distance between a convex polygon and a polyline or polygon (0 when they overlap). `fechada`: the second one is a closed polygon. */
function distanciaConvexoAFigura(poly: readonly Ponto[], fig: readonly Ponto[], fechada: boolean): number {
  if (poly.length < 2 || fig.length < 2) return Infinity
  if (fig.some((q) => dentroDoConvexo(q, poly))) return 0
  if (fechada && poly.length >= 3 && poly.some((q) => dentroDoConvexo(q, fig))) return 0
  let m = Infinity
  const nf = fechada ? fig.length : fig.length - 1
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!
    const b = poly[(i + 1) % poly.length]!
    for (let j = 0; j < nf; j++) {
      const d = distSegmentos(a, b, fig[j]!, fig[(j + 1) % fig.length]!)
      if (d < m) m = d
      if (m === 0) return 0
    }
  }
  return m
}

// ---- the relief as geometry -----------------------------------------------------------------------------------------------------------
const A0 = Math.PI * 1.1
const A1 = Math.PI * 1.9
const SEGMENTOS_ARCO = 10

/** The ink of a relief symbol: a closed triangle, or the polyline of the arc. */
export function figuraDoRelevo(s: SimboloRelevo): { pts: Ponto[]; fechada: boolean } {
  if (s.tipo === 'montanha') return { pts: [[s.x - s.tam, s.y], [s.x - s.tam * 0.1, s.y - s.tam * 1.35], [s.x + s.tam, s.y]], fechada: true }
  const pts: Ponto[] = []
  for (let i = 0; i <= SEGMENTOS_ARCO; i++) {
    const a = A0 + ((A1 - A0) * i) / SEGMENTOS_ARCO
    pts.push([s.x + s.tam * Math.cos(a), s.y + s.tam * Math.sin(a)])
  }
  return { pts, fechada: false }
}

/** Largest reach of a relief symbol from its anchor, for a cheap rejection. */
const alcance = (s: SimboloRelevo) => (s.tipo === 'montanha' ? s.tam * 1.7 : s.tam * 1.05)

// ---- the glyph as geometry ------------------------------------------------------------------------------------------------------------
const CACHE_CASCO = new Map<string, Ponto[]>()

/** Outline points (curves sampled) of everything a glyph draws, relative to its anchor. Geometry is shared between modes. */
function pontosDesenhados(g: GlifoBase): Ponto[] {
  registrarGlifosAdarlan()
  const gr = new GravadorSvg()
  desenharGlifo(gr as unknown as CanvasRenderingContext2D, { ...g, x: 0, y: 0 }, 'P3', 'cor')
  const pts: Ponto[] = []
  for (const el of gr.elementos) {
    const d = /d="([^"]*)"/.exec(el)?.[1]
    if (!d) continue
    let atual: Ponto = [0, 0]
    for (const [, cmd, args] of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
      const n = (args ?? '').trim().split(/[ ,]+/).filter(Boolean).map(Number)
      if (cmd === 'M' || cmd === 'L') {
        atual = [n[0]!, n[1]!]
        pts.push(atual)
      } else if (cmd === 'Q') {
        const c: Ponto = [n[0]!, n[1]!]
        const f: Ponto = [n[2]!, n[3]!]
        for (let i = 1; i <= 6; i++) {
          const t = i / 6
          pts.push([(1 - t) * (1 - t) * atual[0] + 2 * (1 - t) * t * c[0] + t * t * f[0], (1 - t) * (1 - t) * atual[1] + 2 * (1 - t) * t * c[1] + t * t * f[1]])
        }
        atual = f
      }
    }
  }
  return pts.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))
}

/** Convex hull of a glyph's drawing relative to its anchor (cached by kind, size and variant). */
export function cascoDoGlifo(g: Pick<GlifoBase, 'tipo' | 'tam' | 'v' | 'neve' | 'rot'>): Ponto[] {
  const k = `${g.tipo}|${g.tam.toFixed(3)}|${g.v.toFixed(3)}`
  let c = CACHE_CASCO.get(k)
  if (!c) {
    c = casco(pontosDesenhados({ x: 0, y: 0, tipo: g.tipo, tam: g.tam, neve: g.neve, rot: g.rot, v: g.v }))
    CACHE_CASCO.set(k, c)
    if (CACHE_CASCO.size > 4000) CACHE_CASCO.delete(CACHE_CASCO.keys().next().value!)
  }
  return c
}

/** Hull of the union of several drawings (the representative symbol of a layer: the three broadleaf families, for instance). */
export function cascoRepresentativo(gs: readonly Pick<GlifoBase, 'tipo' | 'tam' | 'v' | 'neve' | 'rot'>[]): Ponto[] {
  return casco(gs.flatMap((g) => cascoDoGlifo(g)))
}

const transladar = (c: readonly Ponto[], x: number, y: number): Ponto[] => c.map((p) => [p[0] + x, p[1] + y])
const caixaDe = (c: readonly Ponto[]) => {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const p of c) {
    x0 = Math.min(x0, p[0])
    x1 = Math.max(x1, p[0])
    y0 = Math.min(y0, p[1])
    y1 = Math.max(y1, p[1])
  }
  return { x0, y0, x1, y1 }
}

/** Shrinks a hull about its bounding-box centre (a tolerance for a few pixels of contact; 1 = the hull as drawn). */
export function reduzirCasco(c: readonly Ponto[], k: number): Ponto[] {
  if (k === 1 || c.length === 0) return [...c]
  const b = caixaDe(c)
  const mx = (b.x0 + b.x1) / 2
  const my = (b.y0 + b.y1) / 2
  return c.map((p) => [mx + (p[0] - mx) * k, my + (p[1] - my) * k])
}

/**
 * Answers "does this drawing touch the preserved relief (with a clearance)?" for a fixed list of symbols. `escala` (default 1)
 * shrinks every glyph's hull before the test: below 1 a few pixels of contact are tolerated (the policy is reported, never hidden).
 */
export function criarBloqueioDeRelevo(relevo: readonly SimboloRelevo[], folga: number, escala = 1) {
  const lista = relevo.filter((s) => (s.tipo === 'montanha' || s.tipo === 'colina') && Number.isFinite(s.x) && Number.isFinite(s.y) && s.tam > 0).map((s) => ({ s, fig: figuraDoRelevo(s), al: alcance(s) }))
  /** `cascoAbs`: the hull in map coordinates. */
  const tocaCasco = (cascoAbs: readonly Ponto[]): boolean => {
    if (cascoAbs.length === 0) return false
    const b = caixaDe(cascoAbs)
    for (const { s, fig, al } of lista) {
      if (s.x + al < b.x0 - folga || s.x - al > b.x1 + folga || s.y + al < b.y0 - folga || s.y - al > b.y1 + folga) continue
      if (distanciaConvexoAFigura(cascoAbs, fig.pts, fig.fechada) <= folga) return true
    }
    return false
  }
  return {
    simbolos: lista.length,
    tocaCasco,
    /** A hull given relative to its anchor, placed at (x, y). */
    tocaCascoEm: (rel: readonly Ponto[], x: number, y: number) => tocaCasco(transladar(reduzirCasco(rel, escala), x, y)),
    tocaGlifo: (g: Pick<GlifoBase, 'x' | 'y' | 'tipo' | 'tam' | 'v' | 'neve' | 'rot'>) => tocaCasco(transladar(reduzirCasco(cascoDoGlifo(g), escala), g.x, g.y)),
  }
}
