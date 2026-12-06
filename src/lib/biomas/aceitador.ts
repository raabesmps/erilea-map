/**
 * Acceptor: the common acceptance test every symbol of a biome goes through (extracted VERBATIM from
 * `tentar` in proto/terrasen.ts in step 0c.2). The ORDER of the checks and every limit are unchanged:
 *   1. inside the map (x ≥ 8, y ≥ 8, x ≤ W − 8; there is deliberately no bottom check: the land test below covers it)
 *   2. land (elevation ≥ 0.08)
 *   3. inside the biome (feathered zone weight ≥ `pesoMin`)
 *   4. clear of place icons (`folgaIcone`) and of the label rectangle under each icon
 *   5. clear of lakes and rivers (`margem` + 0.8 · size)
 *   6. clear of the journey routes (`margemRota` + 0.3 · size)
 *   7. spacing against everything already taken (shared `Ocupacao`)
 * Only when all pass is the symbol recorded (in the occupation grid and in `glifos`). Nothing here uses randomness.
 */
import lugaresJson from '../../data/lugares.json'
import rotasJson from '../../data/rotas.json'
import type { Place, Route } from '../../types'
import { distanciaAoCurso, type Obstaculos } from '../hidrografia'
import { criarOcupacao, type Ocupacao } from './ocupacao'

const PINS = (lugaresJson as Place[]).map((p) => ({ x: p.x, y: p.y }))
const ROTAS = (rotasJson as Route[]).map((r) => r.pontos)

export interface EntradaAceitador {
  W: number
  H: number
  at: (x: number, y: number) => number
  /** Feathered weight of the biome at a point (0..1). */
  peso: (x: number, y: number) => number
  /** Minimum weight to be inside the biome (0.12 for Terrasen). */
  pesoMin: number
  obst?: Obstaculos
  /** Clearance (px) around place icons. */
  folgaIcone: number
  /** Clearance (px) from the journey routes. */
  margemRota: number
  /** Occupation to share with other biomes of the same planning run; a new one by default. */
  ocupacao?: Ocupacao
}

export interface Aceitador<G extends { x: number; y: number; tam: number }> {
  /** Accepts the symbol (recording it) or refuses it. `r` is its spacing radius, `margem` its water clearance. */
  tentar(g: G, r: number, margem: number): boolean
  /** Accepted symbols, in acceptance order (the planner may sort it in place afterwards). */
  glifos: G[]
  ocupacao: Ocupacao
  /** Place icons and routes in pixels, for planner steps that need them. */
  pinsPx: { x: number; y: number }[]
}

/** Why a symbol is refused, in the order the checks run. `lugar` covers the place icon and its label (see `detalhe`). */
export const MOTIVOS = ['mapa', 'terra', 'bioma', 'lugar', 'agua', 'rota', 'espacamento'] as const
export type Motivo = (typeof MOTIVOS)[number]

/** One acceptance check: `null` when the symbol passes, otherwise what failed (`detalhe` only refines `lugar`: icone | rotulo). */
export interface Regra {
  motivo: Motivo
  testa(g: { x: number; y: number; tam: number }, r: number, margem: number): null | { detalhe?: string }
}

/**
 * THE rules, in order. `criarAceitador` (used by Terrasen) and the diagnostic acceptor (`aceitador-diagnostico.ts`) both run THIS
 * list, so they cannot diverge: the only difference is that the real acceptor stops at the first failure and the diagnostic one
 * may keep going to list every reason. Nothing here uses randomness and nothing here records anything.
 */
export function regrasDoAceitador(e: EntradaAceitador, pinsPx: { x: number; y: number }[], rotasPx: { x: number; y: number }[][], ocupacao: Ocupacao): Regra[] {
  const { W, at, peso, pesoMin, obst } = e
  return [
    { motivo: 'mapa', testa: (g) => (g.x < 8 || g.y < 8 || g.x > W - 8 ? {} : null) },
    { motivo: 'terra', testa: (g) => (at(Math.round(g.x), Math.round(g.y)) < 0.08 ? {} : null) },
    { motivo: 'bioma', testa: (g) => (peso(g.x, g.y) < pesoMin ? {} : null) },
    {
      motivo: 'lugar',
      testa: (g) => {
        for (const p of pinsPx) {
          if (Math.hypot(p.x - g.x, p.y - g.y) < e.folgaIcone) return { detalhe: 'icone' }
          // the label sits right under the icon
          if (Math.abs(g.x - p.x) < 52 && g.y > p.y + 6 && g.y < p.y + 38) return { detalhe: 'rotulo' }
        }
        return null
      },
    },
    { motivo: 'agua', testa: (g, _r, margem) => (obst?.perto(g.x, g.y, margem + g.tam * 0.8) ? {} : null) },
    {
      motivo: 'rota',
      testa: (g) => {
        for (const rota of rotasPx) if (distanciaAoCurso(g.x, g.y, rota) < e.margemRota + g.tam * 0.3) return {}
        return null
      },
    },
    { motivo: 'espacamento', testa: (g, r) => (ocupacao.livre(g.x, g.y, r) ? null : {}) },
  ]
}

/** Place icons and routes of the map data, in pixels (shared by the real and the diagnostic acceptor). */
export function obstaculosDoMapa(W: number, H: number) {
  return {
    pinsPx: PINS.map((p) => ({ x: p.x * W, y: p.y * H })),
    rotasPx: ROTAS.map((r) => r.map(([x, y]) => ({ x: x * W, y: y * H }))),
  }
}

export function criarAceitador<G extends { x: number; y: number; tam: number }>(e: EntradaAceitador): Aceitador<G> {
  const ocupacao = e.ocupacao ?? criarOcupacao()
  const { pinsPx, rotasPx } = obstaculosDoMapa(e.W, e.H)
  const regras = regrasDoAceitador(e, pinsPx, rotasPx, ocupacao)
  const glifos: G[] = []
  const tentar = (g: G, r: number, margem: number): boolean => {
    // first failure refuses (same order as always); only when all pass is the symbol recorded
    for (const regra of regras) if (regra.testa(g, r, margem)) return false
    ocupacao.ocupar(g.x, g.y, r)
    glifos.push(g)
    return true
  }
  return { tentar, glifos, ocupacao, pinsPx }
}
