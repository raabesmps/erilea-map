/**
 * Adarlan as a `BiomaRefinado`, prototype P1 (ground identity). Off by default; activated only by the experimental
 * `?adarlan=` parameter. It plans NO symbols (new glyphs are P2), so it cannot change Terrasen's plan (R2), and in P1 it never
 * replaces default symbols in sepia (the default mountains stay: review of 2026-11-27, decision 2).
 *
 *   ?adarlan=<palette><texture>[s]
 *     palette  A | B | C          the three candidates of PLANO-ADARLAN.md 4.1 (A provisional; none chosen)
 *     texture  0 | 1 | 2 | 3      0 palette only; M1 natural washes; M2 organic vegetation patches and natural open ground;
 *                                 M3 natural relief variation with delicate strokes (sepia: the equivalent S1, S2, S3)
 *     s                           COLOUR ONLY: hide the default symbols inside the footprint, to judge the ground alone
 */
import type { BiomaRefinado, PlanoBioma } from '../bioma'
import { desenharChao, PALETAS_ADARLAN, ZONA_ABERTA, ZONA_CHAO, type EntradaChao, type PaletaId, type TexturaId } from './chao'

export interface ConfigAdarlan {
  paleta: PaletaId
  textura: TexturaId
  /** Colour mode only: the default symbols inside the footprint are hidden (comparison aid). */
  semPadrao: boolean
}

export interface PlanoAdarlan extends PlanoBioma {
  /** What the ground painter needs from the run (the plan is computed in both modes). */
  entrada: EntradaChao
}

export const ZONAS_ADARLAN = (id: string) => id.startsWith('r05-')

/** Parses the URL value; null when it does not activate Adarlan. */
export function configAdarlan(valor: string): ConfigAdarlan | null {
  const m = /^([ABC])([0-3])(s?)$/.exec(valor)
  if (!m) return null
  return { paleta: m[1] as PaletaId, textura: Number(m[2]) as TexturaId, semPadrao: m[3] === 's' }
}

/** Only the canopy colour of the default trees goes through the zone override; the ground is repainted with protection (chao.ts). */
const copaDe = (p: PaletaId) => ({ [ZONA_CHAO]: { arv: PALETAS_ADARLAN[p].copa }, [ZONA_ABERTA]: { arv: PALETAS_ADARLAN[p].copa } })

export const ADARLAN: BiomaRefinado<ConfigAdarlan, PlanoAdarlan> = {
  id: 'adarlan',
  zonas: ZONAS_ADARLAN,
  paleta: copaDe('A'),
  paletaDe: (config) => copaDe(config.paleta),
  // the comparison aid hides default symbols where Adarlan's feathered weight passes 0.5 (its footprint)
  pesoSubstituicao: 0.5,
  substituiPadrao: (config, modo) => modo === 'cor' && config.semPadrao,
  planejar: (e) => ({ glifos: [], entrada: { W: e.W, H: e.H, at: e.at, noise: e.noise, zonas: e.zonas } }),
  desenharFundo: (ctx, plano, modo, config) => desenharChao(ctx, plano.entrada, modo, config.paleta, config.textura),
  estilo: () => 'A',
  vetorial: () => false,
  registrarGlifos: () => {},
  parametroUrl: 'adarlan',
  configDaUrl: (valor) => configAdarlan(valor),
}
