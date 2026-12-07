/**
 * Adarlan, P3.2: PROCEDURAL DISTRIBUTION of the P2 glyphs (experimental, off by default; only `?adarlan=<…>d1|d2|d3|d3o` plans it).
 * Plan: docs/biomas/adarlan/p3/p3-1/P3-1-PLANEJAMENTO.md (approved with conditions on 2026-12-06).
 *
 * Three proposals (all counts are ARTISTIC GOALS, not obligations):
 *   D1 open plains · D2 temperate mosaic (organic clearings) · D3 river corridors · (D3o = D3 with the original edge attenuation,
 *   kept only for the localised comparison with the refined one).
 *
 * How it works, per layer (groves → isolated trees → low vegetation → reeds, in that order):
 *   1. a target-density field over the footprint (position, Adarlan weight, Terrasen weight, water distance, the approved ground's
 *      own vegetation patches), normalised so its integral over the cells where the layer is ACCEPTABLE equals the goal and
 *      saturating smoothly toward a packing ceiling (no flat plateaus);
 *   2. a jittered candidate lattice, each candidate with the deterministic key `log(u)/ρ` (weighted sampling without replacement:
 *      denser places tend to come first; ρ = 0 or non-finite never enters);
 *   3. candidates are tried in key order through the DIAGNOSTIC acceptor (the real acceptance rules, with the reason of every
 *      refusal) until the goal is met. When the valid candidates run out the shortfall is RECORDED; no rule is relaxed and nothing
 *      is forced.
 *
 * Randomness: only `h2` (never the map's shared stream, never Terrasen's). Every seed is ≥ 500 and listed in `SEMENTES`.
 * The plan is a pure function of the terrain, so it is the same in both modes (and it is cached across them in adarlan-bioma.ts).
 */
import { criarPeso, h2, sm } from '../amostragem'
import { criarAceitadorDiagnostico, type ContagemRecusas } from '../aceitador-diagnostico'
import type { EntradaBioma } from '../bioma'
import type { GlifoBase } from '../tipos'
import { ZONAS_TERRASEN } from '../../proto/terrasen'
import { fbm } from './chao'
import { cascoRepresentativo, criarBloqueioDeRelevo, type Ponto } from './relevo'
import type { SimboloRelevo } from '../bioma'

export type IdDistribuicao = 'D1' | 'D2' | 'D3' | 'D3o' | 'D3a' | 'D3r'
export type Camada = 'bosques' | 'isoladas' | 'rasteiras' | 'juncos' | 'colinas'

/** Purpose of every independent seed (all ≥ 500: Terrasen uses 1 to 99 and the ground uses the value-noise lattice 101 to 352). */
export const SEMENTES = {
  /** D2 clearings: centre x, centre y, size, aspect, rotation, edge wobble (value-noise seed). */
  clareiraX: 500,
  clareiraY: 501,
  clareiraTamanho: 502,
  clareiraAspecto: 503,
  clareiraRotacao: 504,
  clareiraContorno: 521,
  /** D2 regional regime: warp x, warp y, the regime itself (value-noise seeds; octaves add 17 each). */
  regimeDeformaX: 510,
  regimeDeformaY: 511,
  regime: 512,
  /** D3 corridor interruptions (value-noise seed). */
  corredorLacunas: 530,
  /** D3a/D3r (P3.3): lateral drift of the corridor ridge from the water, and its interruptions (value-noise seeds). */
  corredorDeslocamento: 540,
  corredorLacunasV2: 541,
  /** D3r (P3.3): the clearings borrowed from D2's logic: centre x, centre y, size, aspect, rotation (the outline wobble reuses 521). */
  clareiraD3X: 545,
  clareiraD3Y: 546,
  clareiraD3Tamanho: 547,
  clareiraD3Aspecto: 548,
  clareiraD3Rotacao: 549,
  /** Weighted keys of each layer. */
  chaveBosques: 600,
  chaveIsoladas: 601,
  chaveRasteiras: 602,
  chaveJuncos: 603,
  chaveColinas: 604,
  /** Per-glyph attributes. */
  tamanho: 610,
  familia: 611,
  variante: 612,
  /** Candidate lattice jitter. */
  jitterX: 614,
  jitterY: 615,
} as const

/** Goals of each proposal (artistic goals; the plan reports what it really placed). */
export const ALVOS: Readonly<Record<IdDistribuicao, Readonly<Record<Exclude<Camada, 'colinas'>, number>>>> = {
  D1: { isoladas: 36, bosques: 4, rasteiras: 14, juncos: 3 },
  D2: { isoladas: 50, bosques: 10, rasteiras: 22, juncos: 6 },
  D3: { isoladas: 26, bosques: 6, rasteiras: 14, juncos: 10 },
  D3o: { isoladas: 26, bosques: 6, rasteiras: 14, juncos: 10 },
  // P3.3: the SAME goals as D3 (the refinement must not raise the overall density)
  D3a: { isoladas: 26, bosques: 6, rasteiras: 14, juncos: 10 },
  D3r: { isoladas: 26, bosques: 6, rasteiras: 14, juncos: 10 },
}

/** Packing ceilings (expected symbols per 100 × 100 px): a layer can never be denser than its spacing allows. */
export const TETO: Readonly<Record<Exclude<Camada, 'colinas'>, number>> = { isoladas: 9, bosques: 1.6, rasteiras: 6, juncos: 16 }

/** Per-layer acceptance parameters (spacing radius as a multiple of the size, and the water clearance in px). */
const PARAM = {
  isoladas: { raio: 2.3, margem: 14, tam: (h: number) => 9 * (0.68 + 0.72 * h) },
  bosques: { raio: 3.3, margem: 14, tam: (h: number) => 8 + 2.5 * h },
  rasteiras: { raio: 1.8, margem: 14, tam: (h: number) => 7 + 3 * h },
  juncos: { raio: 1.9, margem: 6, tam: (h: number) => 7 + 3 * h },
  colinas: { raio: 3, margem: 14, tam: (h: number) => 9 + 3 * h },
} as const
const TIPO_DA_CAMADA = { bosques: 'bosque', rasteiras: 'rasteira', juncos: 'junco', colinas: 'colina-suave' } as const
const ORDEM: Exclude<Camada, 'colinas'>[] = ['bosques', 'isoladas', 'rasteiras', 'juncos']
/** Candidate lattice step (px) of each layer. */
const PASSO_CANDIDATOS = { bosques: 10, isoladas: 7, rasteiras: 7, juncos: 4, colinas: 14 } as const
const CHAVE = { bosques: SEMENTES.chaveBosques, isoladas: SEMENTES.chaveIsoladas, rasteiras: SEMENTES.chaveRasteiras, juncos: SEMENTES.chaveJuncos, colinas: SEMENTES.chaveColinas } as const

/** Family mix of the isolated trees: ampla 45%, alongada 25%, irregular 30%. */
export const familiaIsolada = (h: number) => (h < 0.45 ? 'folhosa-ampla' : h < 0.7 ? 'folhosa-alongada' : 'folhosa-irregular')

export interface GlifoDistribuido extends GlifoBase {
  camada: Camada
  /** Spacing radius it was accepted with (kept so a cached plan can re-occupy the shared grid). */
  raio: number
}

export interface RelatorioCamada {
  alvo: number
  colocados: number
  /** `alvo - colocados`, never negative. A shortfall is a result, not an error. */
  deficit: number
  /** Candidates with a usable density (> 0 and finite). */
  candidatosValidos: number
  /** True when every valid candidate was tried before the goal was met. */
  esgotada: boolean
  recusas: ContagemRecusas
  /** P3.3: candidates refused only because they would touch the preserved default relief (not a rule of the acceptor). */
  recusasPorRelevo: number
}

export interface Janela {
  x0: number
  y0: number
  nx: number
  ny: number
  passo: number
}

/** Fields of a plan, for the diagnostics and the study sheets (cells of `janela.passo` px, row-major). */
export interface CamposDistribuicao {
  janela: Janela
  terra: Uint8Array
  wA: Float32Array
  wT: Float32Array
  agua: Float32Array
  veg: Float32Array
  /** Cells where each layer is acceptable (the real acceptance rules for a representative symbol). */
  aceitavel: Record<'isoladas' | 'rasteiras' | 'juncos', Uint8Array>
  /** First refusal reason of a representative tree at each cell (0 = accepted); index in `MOTIVOS` + 1. */
  motivoArvore: Uint8Array
  rho: Record<Exclude<Camada, 'colinas'>, Float32Array>
  /** Whether the goal is reachable at all on the acceptable cells (with the packing ceiling). */
  alcancavel: Record<Exclude<Camada, 'colinas'>, boolean>
  clareiras: { x: number; y: number; rx: number; ry: number; rot: number }[]
  /** P3.3: cells where a representative tree would touch the preserved relief (1) and the same for a low symbol (2 = both); 0 outside. */
  relevoBloqueia: Uint8Array
}

export interface PlanoDistribuicao {
  id: IdDistribuicao
  /** Painting order (y ascending). */
  glifos: GlifoDistribuido[]
  /** The same symbols in the order they were placed (what the shared occupation received). */
  colocados: GlifoDistribuido[]
  relatorio: Record<Camada, RelatorioCamada>
  campos: CamposDistribuicao
  /** P3.3: whether the preserved relief of both modes was taken into account, and how many relief symbols were in the window. */
  relevo: { considerado: boolean; simbolos: number }
}

export interface EntradaColinas {
  /** Validated regions only (R-1). EMPTY by default: no hill is ever placed outside a validated region. */
  regioes: [number, number][][]
  alvo: number
}

const PASSO = 6
/** Representative symbols used to decide where each layer is acceptable (same size/clearance as the real ones). */
const REPRESENTANTE = { isoladas: { tam: 9, camada: 'isoladas' as const }, rasteiras: { tam: 8.5, camada: 'rasteiras' as const }, juncos: { tam: 8.5, camada: 'juncos' as const } }

/** Edge attenuation of the D3 corridor toward Terrasen: the original (P3.1) and the refined (P3.2), both functions of Adarlan's weight. */
export const atenuacaoOriginal = (wA: number) => sm(0.3, 0.65, wA)
export const atenuacaoRefinada = (wA: number) => Math.pow(sm(0.2, 1.0, wA), 1.5)

interface Amostra {
  v: number
  aberto: number
  regime: number
  clareira: number
  corredor: number
  baixa: number
  wA: number
  agua: number
}

interface Forma {
  isoladas: number
  bosques: number
  rasteiras: number
  juncos: number
}

const faixaJunco = (d: number) => sm(11, 13, d) * (1 - sm(24, 32, d))

const FORMAS: Record<IdDistribuicao, (a: Amostra) => Forma> = {
  D1: (a) => {
    const lv = 1 - 0.85 * a.aberto
    return {
      isoladas: (0.1 + 0.9 * sm(0.4, 0.95, a.v)) * lv,
      bosques: Math.pow(sm(0.62, 0.98, a.v), 1.2) * lv,
      rasteiras: (0.3 + 0.7 * a.v) * (1 - 0.6 * a.aberto),
      juncos: faixaJunco(a.agua) * a.baixa,
    }
  },
  D2: (a) => {
    const lv = 1 - 0.7 * a.aberto
    const r = a.regime
    return {
      isoladas: (0.3 + 1.0 * sm(-0.2, 0.35, r)) * (0.35 + 0.65 * a.v) * a.clareira * lv,
      bosques: (0.06 + 0.94 * sm(0.0, 0.5, r)) * (0.15 + 0.85 * sm(0.25, 0.9, a.v)) * a.clareira * lv,
      rasteiras: (0.3 + 0.7 * sm(-0.3, 0.3, r)) * (0.5 + 0.5 * a.v) * (1 - 0.5 * a.aberto),
      juncos: faixaJunco(a.agua) * a.baixa,
    }
  },
  D3: (a) => D3(a, atenuacaoRefinada),
  D3o: (a) => D3(a, atenuacaoOriginal),
  D3a: (a) => D3(a, atenuacaoRefinada),
  D3r: (a) => D3(a, atenuacaoRefinada),
}

function D3(a: Amostra, atenuacao: (wA: number) => number): Forma {
  // the corridor fades out toward Terrasen's edge; the shore of Perranth's lake is Terrasen's, not Adarlan's
  const lv = (1 - 0.7 * a.aberto) * atenuacao(a.wA)
  const c = a.corredor
  // `clareira` is 1 everywhere except in D3r (organic gaps borrowed from D2's logic)
  return {
    isoladas: (0.06 + 1.0 * c) * (0.5 + 0.5 * a.v) * lv * a.clareira,
    bosques: (0.015 + Math.pow(c, 1.6)) * (0.4 + 0.6 * a.v) * lv * a.clareira,
    rasteiras: (0.15 + 0.85 * c) * (1 - 0.5 * a.aberto),
    juncos: faixaJunco(a.agua) * a.baixa * (0.4 + 0.6 * c),
  }
}

/**
 * Scales a raw shape so its integral over the acceptable cells is `alvo` (symbols per 100 × 100 px × cell area), with a SMOOTH
 * saturation toward `teto` (bisection on the scale). Zero, negative or non-finite shapes contribute nothing; when even the
 * ceiling everywhere cannot reach the goal, `alcancavel` is false and the scale is the largest tried (no extrapolation).
 */
export function ajustarDensidade(bruto: Float32Array, ok: (k: number) => boolean, alvo: number, teto: number, areaCelula: number): { rho: Float32Array; integral: number; alcancavel: boolean } {
  const n = bruto.length
  // the shape is only a RELATIVE weight: divide by the largest usable value, so an extreme value cannot pin its cell at the ceiling
  let maior = 0
  for (let k = 0; k < n; k++) if (ok(k) && bruto[k]! > maior && Number.isFinite(bruto[k]!)) maior = bruto[k]!
  const valor = (k: number, esc: number) => {
    const b = bruto[k]!
    if (!ok(k) || !(b > 0) || !Number.isFinite(b) || !(maior > 0)) return 0
    const x = Math.min((b / maior) * esc, 1e6 * teto) // cannot overflow the exponential
    return teto * (1 - Math.exp(-x / teto))
  }
  const total = (esc: number) => {
    let t = 0
    for (let k = 0; k < n; k++) t += valor(k, esc) * areaCelula
    return t / 1e4
  }
  const rho = new Float32Array(n)
  if (!(alvo > 0)) return { rho, integral: 0, alcancavel: true }
  let lo = 0
  let hi = 1
  while (total(hi) < alvo && hi < 1e9) hi *= 2
  const alcancavel = total(hi) >= alvo * 0.999
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2
    if (total(m) < alvo) lo = m
    else hi = m
  }
  const esc = alcancavel ? (lo + hi) / 2 : hi
  for (let k = 0; k < n; k++) rho[k] = valor(k, esc)
  return { rho, integral: total(esc), alcancavel }
}

/** Natural clearings of D2: organic outlines (ellipse with random aspect and rotation, plus an angular wobble), no grid. */
interface ConfigClareiras {
  max: number
  rMin: number
  rVar: number
  sementes: { x: number; y: number; tamanho: number; aspecto: number; rotacao: number }
}
const CLAREIRAS_D2: ConfigClareiras = { max: 11, rMin: 42, rVar: 36, sementes: { x: SEMENTES.clareiraX, y: SEMENTES.clareiraY, tamanho: SEMENTES.clareiraTamanho, aspecto: SEMENTES.clareiraAspecto, rotacao: SEMENTES.clareiraRotacao } }
/** D3r borrows the logic with FEWER and SMALLER gaps (they break the corridor, they do not clear the plain), on seeds of its own. */
const CLAREIRAS_D3R: ConfigClareiras = { max: 6, rMin: 30, rVar: 26, sementes: { x: SEMENTES.clareiraD3X, y: SEMENTES.clareiraD3Y, tamanho: SEMENTES.clareiraD3Tamanho, aspecto: SEMENTES.clareiraD3Aspecto, rotacao: SEMENTES.clareiraD3Rotacao } }

function clareirasD2(e: EntradaBioma, aceita: (x: number, y: number) => boolean, j: Janela, cfg: ConfigClareiras = CLAREIRAS_D2): CamposDistribuicao['clareiras'] {
  const out: CamposDistribuicao['clareiras'] = []
  const lw = j.nx * j.passo
  const lh = j.ny * j.passo
  for (let g = 0; g < 400 && out.length < cfg.max; g++) {
    const x = j.x0 + 60 + h2(g, 1, cfg.sementes.x) * (lw - 120)
    const y = j.y0 + 60 + h2(g, 2, cfg.sementes.y) * (lh - 120)
    if (!aceita(x, y)) continue
    const r = cfg.rMin + cfg.rVar * h2(g, 3, cfg.sementes.tamanho)
    const aspecto = 0.68 + 0.5 * h2(g, 4, cfg.sementes.aspecto)
    const c = { x, y, rx: r * Math.sqrt(aspecto), ry: r / Math.sqrt(aspecto), rot: h2(g, 5, cfg.sementes.rotacao) * Math.PI }
    // keep clearings apart (by their larger radius)
    if (out.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < (Math.max(o.rx, o.ry) + Math.max(c.rx, c.ry)) * 0.95)) continue
    out.push(c)
  }
  void e
  return out
}

/** `piso` (0.06 by default) inside a clearing, 1 outside, with a soft and irregular edge. */
function fatorClareira(x: number, y: number, cs: CamposDistribuicao['clareiras'], piso = 0.06): number {
  let f = 1
  for (const c of cs) {
    const dx = x - c.x
    const dy = y - c.y
    const co = Math.cos(c.rot)
    const si = Math.sin(c.rot)
    const u = (dx * co + dy * si) / c.rx
    const v = (-dx * si + dy * co) / c.ry
    const ang = Math.atan2(v, u)
    const contorno = 1 + 0.3 * fbm(Math.cos(ang) * 1.3 + c.x / 200, Math.sin(ang) * 1.3 + c.y / 200, SEMENTES.clareiraContorno, 2)
    const d = Math.hypot(u, v) / contorno
    f = Math.min(f, piso + (1 - piso) * sm(0.6, 1.25, d))
  }
  return f
}

/** Builds every field of a proposal over the footprint window. Pure (no randomness beyond `h2` and the ground's own noise). */
export const FOLGA_RELEVO = 2

/** How strictly a candidate must keep away from the preserved relief: clearance in px and the hull scale (1 = no contact at all). */
export interface PoliticaDeRelevo {
  folga: number
  escalaDoCasco: number
}
export const POLITICA_PADRAO: PoliticaDeRelevo = { folga: FOLGA_RELEVO, escalaDoCasco: 1 }

/** Hull (relative to the anchor) of the representative symbol of each layer, used to decide where a cell is acceptable near the relief. */
function cascoDaCamada(camada: 'isoladas' | 'rasteiras' | 'juncos'): Ponto[] {
  const base = { tam: 9, v: 0.5, neve: false, rot: 0 }
  if (camada === 'isoladas') return cascoRepresentativo(['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular'].map((tipo) => ({ ...base, tipo })))
  return cascoRepresentativo([{ ...base, tam: 8.5, tipo: camada === 'rasteiras' ? 'rasteira' : 'junco' }])
}

export function construirCampos(e: EntradaBioma, id: IdDistribuicao, relevo: readonly SimboloRelevo[] = [], politica: PoliticaDeRelevo = POLITICA_PADRAO): CamposDistribuicao {
  const x0 = Math.floor(0.6 * e.W)
  const y0 = Math.floor(0.15 * e.H)
  const nx = Math.ceil((0.93 * e.W - x0) / PASSO)
  const ny = Math.ceil((0.66 * e.H - y0) / PASSO)
  const janela: Janela = { x0, y0, nx, ny, passo: PASSO }
  const n = nx * ny
  const pesoT = criarPeso(e.field, e.zonas, ZONAS_TERRASEN)
  const terra = new Uint8Array(n)
  const wA = new Float32Array(n)
  const wT = new Float32Array(n)
  const agua = new Float32Array(n)
  const man = new Float32Array(n)
  const aberto = new Float32Array(n)
  const baixa = new Float32Array(n)
  const motivoArvore = new Uint8Array(n)
  const relevoBloqueia = new Uint8Array(n)
  const bloqueio = criarBloqueioDeRelevo(relevo, politica.folga, politica.escalaDoCasco)
  const cascos = bloqueio.simbolos > 0 ? { isoladas: cascoDaCamada('isoladas'), rasteiras: cascoDaCamada('rasteiras'), juncos: cascoDaCamada('juncos') } : undefined
  const aceitavel = { isoladas: new Uint8Array(n), rasteiras: new Uint8Array(n), juncos: new Uint8Array(n) }
  const passosAgua = Array.from({ length: 25 }, (_, i) => 4 * (i + 1))
  const diag = criarAceitadorDiagnostico<GlifoBase & { tam: number }>({ W: e.W, H: e.H, at: e.at, peso: e.peso, pesoMin: 0.12, obst: e.obst, folgaIcone: 30, margemRota: 13, ocupacao: e.ocupacao })
  const naPegadaDeTerrasen = (k: number) => wT[k]! >= 0.12
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      const x = x0 + (i + 0.5) * PASSO
      const y = y0 + (j + 0.5) * PASSO
      const elev = e.at(Math.round(x), Math.round(y))
      terra[k] = elev >= 0.08 ? 1 : 0
      wA[k] = e.peso(x, y)
      wT[k] = pesoT(x, y)
      baixa[k] = 1 - sm(0.22, 0.5, elev)
      // the open sub-zone approved with the ground (biomas.json r05-adarlan-campos: 0.80, 0.45, rx 0.07, ry 0.08): only its shape matters here
      aberto[k] = 1 - sm(0.55, 1.15, Math.hypot((x / e.W - 0.8) / 0.07, (y / e.H - 0.45) / 0.08))
      let d = 100
      if (e.obst) for (const m of passosAgua) if (e.obst.perto(x, y, m)) { d = m; break }
      agua[k] = d
      // the ground's own vegetation patches (same expression as chao.ts, read-only: it consumes nothing)
      const qx = fbm(x / 180, y / 180, 201, 2)
      const qy = fbm(x / 180, y / 180, 202, 2)
      man[k] = fbm((x + 90 * qx) / 75, (y + 90 * qy) / 75, 203, 4)
      // where each layer is acceptable: the REAL rules, for a representative symbol of the layer
      for (const camada of ['isoladas', 'rasteiras', 'juncos'] as const) {
        const rep = REPRESENTANTE[camada]
        const p = PARAM[camada]
        const f = diag.avaliar({ x, y, tam: rep.tam, tipo: '', neve: false, rot: 0, v: 0 }, p.raio * rep.tam, p.margem)
        let livre = f.length === 0 && !naPegadaDeTerrasen(k)
        // P3.3: where a representative symbol would touch the preserved relief the cell is not acceptable either (the goal is
        // normalised over the cells that remain, so the density moves to the neighbours instead of failing there)
        if (livre && cascos && bloqueio.tocaCascoEm(cascos[camada], x, y)) {
          livre = false
          relevoBloqueia[k] = 1
        }
        aceitavel[camada][k] = livre ? 1 : 0
        if (camada === 'isoladas') motivoArvore[k] = f.length ? 1 + (['mapa', 'terra', 'bioma', 'lugar', 'agua', 'rota', 'espacamento'] as const).indexOf(f[0]!.motivo) : 0
      }
    }
  }
  // percentile of the ground's patch field over the plantable land: 0 = barest ground, 1 = densest patch
  const validos: number[] = []
  for (let k = 0; k < n; k++) if (terra[k] && wA[k]! >= 0.5 && !naPegadaDeTerrasen(k)) validos.push(man[k]!)
  validos.sort((a, b) => a - b)
  const pct = (v: number) => {
    if (validos.length === 0) return 0
    let lo = 0
    let hi = validos.length
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (validos[m]! < v) lo = m + 1
      else hi = m
    }
    return lo / validos.length
  }
  const veg = new Float32Array(n)
  for (let k = 0; k < n; k++) veg[k] = pct(man[k]!)

  const regime = new Float32Array(n)
  const corredor = new Float32Array(n)
  let clareiras: CamposDistribuicao['clareiras'] = []
  if (id === 'D2') {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const x = x0 + (i + 0.5) * PASSO
        const y = y0 + (j + 0.5) * PASSO
        const wx = fbm(x / 300, y / 300, SEMENTES.regimeDeformaX, 2)
        const wy = fbm(x / 300, y / 300, SEMENTES.regimeDeformaY, 2)
        regime[j * nx + i] = fbm((x + 120 * wx) / 260, (y + 120 * wy) / 260, SEMENTES.regime, 3) * 2.2
      }
    }
    const aceitaClareira = (x: number, y: number) => {
      const i = Math.min(nx - 1, Math.max(0, Math.floor((x - x0) / PASSO)))
      const jj = Math.min(ny - 1, Math.max(0, Math.floor((y - y0) / PASSO)))
      return aceitavel.isoladas[jj * nx + i] === 1
    }
    clareiras = clareirasD2(e, aceitaClareira, janela)
  }
  const v2 = id === 'D3a' || id === 'D3r'
  if (id === 'D3' || id === 'D3o' || v2) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i
        const x = x0 + (i + 0.5) * PASSO
        const y = y0 + (j + 0.5) * PASSO
        const d = agua[k]!
        if (v2) {
          // P3.3: the ridge of the corridor DRIFTS away from and toward the water (it no longer runs at a fixed distance), is a bit
          // wider, and its interruptions are deeper and patchier; the association with the hydrography is kept (still a band around it)
          const dPref = 28 + 16 * fbm(x / 120, y / 120, SEMENTES.corredorDeslocamento, 2)
          const faixa = Math.exp(-(((d - dPref) / 38) ** 2)) * (d >= 14 ? 1 : 0)
          const lacunas = 0.3 + 0.7 * sm(-0.15, 0.3, fbm(x / 105, y / 105, SEMENTES.corredorLacunasV2, 3))
          corredor[k] = d >= 100 ? 0 : faixa * lacunas
        } else {
          const faixa = Math.exp(-(((d - 26) / 34) ** 2)) * (d >= 14 ? 1 : 0)
          const lacunas = 0.55 + 0.45 * sm(-0.25, 0.3, fbm(x / 140, y / 140, SEMENTES.corredorLacunas, 3))
          corredor[k] = d >= 100 ? 0 : faixa * lacunas
        }
      }
    }
  }
  if (id === 'D3r') {
    // gaps where the corridor is real (they interrupt it); never on the footprint's weak edge or off the plantable ground
    const aceitaClareira = (x: number, y: number) => {
      const i = Math.min(nx - 1, Math.max(0, Math.floor((x - x0) / PASSO)))
      const jj = Math.min(ny - 1, Math.max(0, Math.floor((y - y0) / PASSO)))
      const k = jj * nx + i
      return (aceitavel.isoladas[k] === 1 || relevoBloqueia[k] === 1) && corredor[k]! > 0.25 && wA[k]! >= 0.55
    }
    clareiras = clareirasD2(e, aceitaClareira, janela, CLAREIRAS_D3R)
  }

  const bruto = { isoladas: new Float32Array(n), bosques: new Float32Array(n), rasteiras: new Float32Array(n), juncos: new Float32Array(n) }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      const x = x0 + (i + 0.5) * PASSO
      const y = y0 + (j + 0.5) * PASSO
      const s = FORMAS[id]({ v: veg[k]!, aberto: aberto[k]!, regime: regime[k]!, clareira: id === 'D2' ? fatorClareira(x, y, clareiras) : id === 'D3r' ? fatorClareira(x, y, clareiras, 0.2) : 1, corredor: corredor[k]!, baixa: baixa[k]!, wA: wA[k]!, agua: agua[k]! })
      // Adarlan's weight feathers every layer out toward Terrasen (0.12 to 0.5); Terrasen's own footprint is never planted
      const f = terra[k]! * sm(0.12, 0.5, wA[k]!) * (naPegadaDeTerrasen(k) ? 0 : 1)
      bruto.isoladas[k] = s.isoladas * f
      bruto.bosques[k] = s.bosques * f
      bruto.rasteiras[k] = s.rasteiras * f
      bruto.juncos[k] = s.juncos * f
    }
  }
  const alvos = ALVOS[id]
  const rho = {} as CamposDistribuicao['rho']
  const alcancavel = {} as CamposDistribuicao['alcancavel']
  const mascara: Record<Exclude<Camada, 'colinas'>, Uint8Array> = { isoladas: aceitavel.isoladas, bosques: aceitavel.isoladas, rasteiras: aceitavel.rasteiras, juncos: aceitavel.juncos }
  for (const c of ORDEM) {
    const aj = ajustarDensidade(bruto[c], (k) => mascara[c][k] === 1, alvos[c], TETO[c], PASSO * PASSO)
    rho[c] = aj.rho
    alcancavel[c] = aj.alcancavel
  }
  return { janela, terra, wA, wT, agua, veg, aceitavel, motivoArvore, rho, alcancavel, clareiras, relevoBloqueia }
}

const dentroDoPoligono = (x: number, y: number, p: [number, number][]) => {
  let dentro = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i]!
    const [xj, yj] = p[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

function relatorioVazio(alvo: number): RelatorioCamada {
  const z = { mapa: 0, terra: 0, bioma: 0, lugar: 0, agua: 0, rota: 0, espacamento: 0 }
  return { alvo, colocados: 0, deficit: alvo, recusasPorRelevo: 0, candidatosValidos: 0, esgotada: false, recusas: { tentativas: 0, aceitos: 0, porPrimeiroMotivo: { ...z }, porMotivoPresente: { ...z }, comVariosMotivos: 0 } }
}

/**
 * Plans one proposal over the shared occupation (Terrasen's symbols are already in it). Deterministic; layers in the order
 * groves → isolated → low vegetation → reeds; hills only inside `colinas.regioes` (empty by default: zero hills).
 */
export function planejarDistribuicao(e: EntradaBioma, id: IdDistribuicao, colinas: EntradaColinas = { regioes: [], alvo: 0 }, relevo?: readonly SimboloRelevo[], politica: PoliticaDeRelevo = POLITICA_PADRAO): PlanoDistribuicao {
  const campos = construirCampos(e, id, relevo, politica)
  const bloqueio = criarBloqueioDeRelevo(relevo ?? [], politica.folga, politica.escalaDoCasco)
  const { janela: j } = campos
  const alvos = ALVOS[id]
  const diag = criarAceitadorDiagnostico<GlifoDistribuido>({ W: e.W, H: e.H, at: e.at, peso: e.peso, pesoMin: 0.12, obst: e.obst, folgaIcone: 30, margemRota: 13, ocupacao: e.ocupacao })
  const relatorio = { bosques: relatorioVazio(alvos.bosques), isoladas: relatorioVazio(alvos.isoladas), rasteiras: relatorioVazio(alvos.rasteiras), juncos: relatorioVazio(alvos.juncos), colinas: relatorioVazio(colinas.alvo) }
  const celula = (x: number, y: number) => {
    const i = Math.floor((x - j.x0) / j.passo)
    const jj = Math.floor((y - j.y0) / j.passo)
    return i < 0 || jj < 0 || i >= j.nx || jj >= j.ny ? -1 : jj * j.nx + i
  }
  const colocar = (camada: Camada, densidade: (x: number, y: number) => number, alvo: number) => {
    const rel = relatorio[camada]
    const p = PARAM[camada]
    const passo = PASSO_CANDIDATOS[camada]
    const cand: { x: number; y: number; chave: number; gx: number; gy: number }[] = []
    for (let gy = j.y0; gy < j.y0 + j.ny * j.passo; gy += passo) {
      for (let gx = j.x0; gx < j.x0 + j.nx * j.passo; gx += passo) {
        const x = gx + (h2(gx, gy, SEMENTES.jitterX) - 0.5) * passo
        const y = gy + (h2(gx, gy, SEMENTES.jitterY) - 0.5) * passo
        const rho = densidade(x, y)
        // zero, negative, NaN or infinite density never enters; the key is finite for every other value
        if (!(rho > 1e-9) || !Number.isFinite(rho)) continue
        const u = Math.min(1 - 1e-12, Math.max(1e-12, h2(gx, gy, CHAVE[camada])))
        cand.push({ x, y, chave: Math.log(u) / rho, gx, gy })
      }
    }
    rel.candidatosValidos = cand.length
    // descending key; ties (practically impossible) keep the lattice order, so the result never depends on the sort implementation
    const ordem = cand.map((c, i) => ({ c, i })).sort((a, b) => b.c.chave - a.c.chave || a.i - b.i)
    let colocados = 0
    let k = 0
    for (; k < ordem.length && colocados < alvo; k++) {
      const { c } = ordem[k]!
      const tam = p.tam(h2(c.gx, c.gy, SEMENTES.tamanho))
      const tipo = camada === 'isoladas' ? familiaIsolada(h2(c.gx, c.gy, SEMENTES.familia)) : TIPO_DA_CAMADA[camada]
      const g: GlifoDistribuido = { x: c.x, y: c.y, tipo, tam, neve: false, rot: 0, v: h2(c.gx, c.gy, SEMENTES.variante), camada, raio: p.raio * tam }
      // P3.3: a candidate that would touch the preserved relief is skipped (counted apart; the acceptor's own rules are untouched)
      if (bloqueio.simbolos > 0 && bloqueio.tocaGlifo(g)) {
        rel.recusasPorRelevo++
        continue
      }
      if (diag.tentar(g, g.raio, p.margem).aceito) colocados++
    }
    rel.colocados = colocados
    rel.deficit = Math.max(0, alvo - colocados)
    rel.esgotada = colocados < alvo && k >= ordem.length
    rel.recusas = diag.contagem()
    // the diagnostic counts are cumulative; keep the delta of this layer
    return rel
  }
  const antes = (): ContagemRecusas => diag.contagem()
  const delta = (a: ContagemRecusas, b: ContagemRecusas): ContagemRecusas => {
    const sub = (x: Record<string, number>, y: Record<string, number>) => Object.fromEntries(Object.keys(x).map((m) => [m, x[m]! - y[m]!]))
    return { tentativas: b.tentativas - a.tentativas, aceitos: b.aceitos - a.aceitos, porPrimeiroMotivo: sub(b.porPrimeiroMotivo, a.porPrimeiroMotivo) as ContagemRecusas['porPrimeiroMotivo'], porMotivoPresente: sub(b.porMotivoPresente, a.porMotivoPresente) as ContagemRecusas['porMotivoPresente'], comVariosMotivos: b.comVariosMotivos - a.comVariosMotivos }
  }
  for (const camada of ORDEM) {
    const a = antes()
    colocar(camada, (x, y) => {
      const k = celula(x, y)
      return k < 0 ? 0 : campos.rho[camada][k]!
    }, alvos[camada])
    relatorio[camada].recusas = delta(a, diag.contagem())
  }
  if (colinas.regioes.length > 0 && colinas.alvo > 0) {
    const a = antes()
    colocar('colinas', (x, y) => (colinas.regioes.some((r) => dentroDoPoligono(x, y, r)) && celula(x, y) >= 0 ? 1 : 0), colinas.alvo)
    relatorio.colinas.recusas = delta(a, diag.contagem())
  }
  const glifos = [...diag.glifos].sort((a, b) => a.y - b.y)
  return { id, glifos, colocados: [...diag.glifos], relatorio, campos, relevo: { considerado: relevo !== undefined && relevo.length > 0, simbolos: bloqueio.simbolos } }
}
