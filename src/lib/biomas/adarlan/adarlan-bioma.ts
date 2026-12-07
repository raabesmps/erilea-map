/**
 * Adarlan as a `BiomaRefinado`. Off by default; activated only by the experimental `?adarlan=` parameter.
 *
 *   ?adarlan=<palette><texture>[s][d<1|2|3|3o|3a|3r>]
 *     palette  A | B | C          the three candidates of PLANO-ADARLAN.md 4.1 (A provisional; none chosen)
 *     texture  0 | 1 | 2 | 3      0 palette only; M1 natural washes; M2 organic vegetation patches and natural open ground;
 *                                 M3 natural relief variation with delicate strokes (sepia: the equivalent S1, S2, S3)
 *     s                           COLOUR ONLY: hide the default symbols inside the footprint, to judge the ground alone
 *     d1 | d2 | d3 | d3o          P3.2: plan the glyphs of a distribution proposal (distribuicao.ts); d3o is D3 with the original
 *                                 edge attenuation, for the localised comparison only. Without it Adarlan plans NO symbols (P1).
 *     d3a | d3r                   P3.3 refinements of D3 (same goals): d3a drifts the river corridor and avoids the preserved relief
 *                                 of both modes; d3r adds D2-style clearings. D1, D2, D3 and D3o stay as historical controls.
 *
 * With a distribution the biome draws its own broadleaves, groves and complements (style 'P3' = C2 + R) and replaces ONLY the
 * default TREES inside its footprint: default mountains and hill arcs stay (the relief of Adarlan is open until R-1), in both modes.
 * Terrasen is always planned first (registry order), so nothing here can move one of its symbols.
 */
import type { BiomaRefinado, EntradaBioma, PlanoBioma, SimboloRelevo } from '../bioma'
import { desenharChao, PALETAS_ADARLAN, ZONA_ABERTA, ZONA_CHAO, type EntradaChao, type PaletaId, type TexturaId } from './chao'
import { planejarDistribuicao, type GlifoDistribuido, type IdDistribuicao, type PlanoDistribuicao } from './distribuicao'
import { registrarGlifosAdarlan } from './glifos-adarlan'

export interface ConfigAdarlan {
  paleta: PaletaId
  textura: TexturaId
  /** Colour mode only: the default symbols inside the footprint are hidden (comparison aid). */
  semPadrao: boolean
  /** P3.2: the distribution proposal to plan; absent = no symbols (P1). */
  distribuicao?: IdDistribuicao
  /** The symbols of the distribution are drawn by the vector layer (set from the URL options, only with a distribution). */
  vetorial?: boolean
}

export interface PlanoAdarlan extends PlanoBioma {
  glifos: GlifoDistribuido[]
  /** What the ground painter needs from the run (the plan is computed in both modes). */
  entrada: EntradaChao
  /** The distribution plan with its report and fields (only when a distribution is active). */
  distribuicao?: PlanoDistribuicao
}

export const ZONAS_ADARLAN = (id: string) => id.startsWith('r05-')

const DISTRIBUICOES: Record<string, IdDistribuicao> = { '1': 'D1', '2': 'D2', '3': 'D3', '3o': 'D3o', '3a': 'D3a', '3r': 'D3r' }
/** The refinements that must avoid the preserved default relief of BOTH modes (P3.3). The historical controls never look at it. */
const USA_RELEVO: ReadonlySet<IdDistribuicao> = new Set(['D3a', 'D3r'])

/** Parses the URL value; null when it does not activate Adarlan. */
export function configAdarlan(valor: string): ConfigAdarlan | null {
  const m = /^([ABC])([0-3])(s?)(?:d(1|2|3|3o|3a|3r))?$/.exec(valor)
  if (!m) return null
  const c: ConfigAdarlan = { paleta: m[1] as PaletaId, textura: Number(m[2]) as TexturaId, semPadrao: m[3] === 's' }
  if (m[4]) c.distribuicao = DISTRIBUICOES[m[4]]!
  return c
}

/** Only the canopy colour of the default trees goes through the zone override; the ground is repainted with protection (chao.ts). */
const copaDe = (p: PaletaId) => ({ [ZONA_CHAO]: { arv: PALETAS_ADARLAN[p].copa }, [ZONA_ABERTA]: { arv: PALETAS_ADARLAN[p].copa } })

// ---- one plan for both modes ----------------------------------------------------------------------------------------------------
// The plan is a pure function of the terrain, the proposal and the symbols already occupying the ground, and none of those depends on
// the mode, so switching mode must not plan again. The cache is keyed by a fingerprint of exactly those inputs.
const CACHE = new Map<string, PlanoDistribuicao>()
let planejamentosExecutados = 0

/** How many distribution plans were really computed (a cache hit does not count): tests use it to prove a mode switch re-plans nothing. */
export const contarPlanejamentosDeDistribuicao = () => planejamentosExecutados
export const limparCacheDeDistribuicao = () => {
  CACHE.clear()
  planejamentosExecutados = 0
}

function impressao(e: EntradaBioma, id: IdDistribuicao, relevo?: readonly SimboloRelevo[]): string {
  const pontos: [number, number][] = [[0.62, 0.2], [0.7, 0.3], [0.75, 0.4], [0.8, 0.45], [0.85, 0.5], [0.7, 0.55], [0.66, 0.35], [0.9, 0.3], [0.78, 0.25], [0.74, 0.5]]
  const terreno = pontos.map(([a, b]) => `${e.at(Math.round(a * e.W), Math.round(b * e.H)).toFixed(6)},${e.noise(a * 10, b * 10).toFixed(6)},${e.peso(a * e.W, b * e.H).toFixed(6)}`).join(';')
  const ocupados = e.ocupacao.itens()
  let soma = 0
  for (const o of ocupados) soma += o.x * 31 + o.y * 17 + o.r
  let rel = ''
  if (relevo) {
    let r = 0
    for (const q of relevo) r += q.x * 13 + q.y * 7 + q.tam * 3
    rel = `|rel${relevo.length}:${r.toFixed(3)}`
  }
  return `${e.W}x${e.H}|${id}|${ocupados.length}:${soma.toFixed(3)}|${terreno}${rel}`
}

function distribuicaoDe(e: EntradaBioma, id: IdDistribuicao): PlanoDistribuicao {
  // the refinements ask for the preserved relief of both modes (a lazy observation); the others never do
  const relevo = USA_RELEVO.has(id) ? e.relevoPadrao?.('adarlan') : undefined
  const chave = impressao(e, id, relevo)
  const guardado = CACHE.get(chave)
  if (guardado) {
    // the shared occupation must end up exactly as after a real planning: the later biomes (and the diagnostics) rely on it
    for (const g of guardado.colocados) e.ocupacao.ocupar(g.x, g.y, g.raio)
    return guardado
  }
  const plano = planejarDistribuicao(e, id, undefined, relevo)
  planejamentosExecutados++
  CACHE.set(chave, plano)
  if (CACHE.size > 6) CACHE.delete(CACHE.keys().next().value!)
  return plano
}

export const ADARLAN: BiomaRefinado<ConfigAdarlan, PlanoAdarlan> = {
  id: 'adarlan',
  zonas: ZONAS_ADARLAN,
  paleta: copaDe('A'),
  paletaDe: (config) => copaDe(config.paleta),
  // the comparison aid hides default symbols where Adarlan's feathered weight passes 0.5 (its footprint)
  pesoSubstituicao: 0.5,
  // P1: only the colour comparison aid (`s`). P3.2: with a distribution, the default TREES go in both modes (see substituiTipo)
  substituiPadrao: (config, modo) => config.distribuicao !== undefined || (modo === 'cor' && config.semPadrao),
  substituiTipo: (config, tipo) => (config.distribuicao !== undefined ? tipo === 'arvore' : true),
  planejar: (e, config) => {
    const entrada: EntradaChao = { W: e.W, H: e.H, at: e.at, noise: e.noise, zonas: e.zonas }
    if (!config.distribuicao) return { glifos: [], entrada }
    const distribuicao = distribuicaoDe(e, config.distribuicao)
    return { glifos: distribuicao.glifos, entrada, distribuicao }
  },
  desenharFundo: (ctx, plano, modo, config) => desenharChao(ctx, plano.entrada, modo, config.paleta, config.textura),
  estilo: (_modo, config) => (config.distribuicao ? 'P3' : 'A'),
  vetorial: (config) => config.vetorial === true,
  registrarGlifos: registrarGlifosAdarlan,
  parametroUrl: 'adarlan',
  configDaUrl: (valor, { vetor }) => {
    const c = configAdarlan(valor)
    if (c && c.distribuicao && vetor) c.vetorial = true
    return c
  },
}
