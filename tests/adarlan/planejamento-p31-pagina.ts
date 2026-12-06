/**
 * Page-side generator of the P3.1 PLANNING sheets (Adarlan procedural distribution, proposals D1, D2, D3).
 * Imported by tests/adarlan/planejamento-p31.mjs through the Vite dev server.
 *
 * DESIGN ONLY. Nothing here places a symbol and nothing here is part of the application: it builds the TARGET DENSITY FIELDS of
 * the three proposals over the approved terrain, integrates them (expected counts), measures how much of the land the common
 * acceptance test (biomas/aceitador.ts) would refuse before any spacing happens, and draws the maps for visual evaluation.
 * The fields are pure functions of the map (position, Adarlan weight, Terrasen weight, water distance, the ground's own
 * vegetation patches): the SAME fields serve colour and sepia. Seed 11, geo v3, hydrography 'alta', Terrasen ON (A in colour).
 */
import { renderTerrain } from '../../src/lib/terreno'
import { ativosDoEstado, type BiomaQualquer } from '../../src/lib/biomas/registro'
import { TERRASEN } from '../../src/lib/proto/terrasen-bioma'
import { ZONAS_TERRASEN } from '../../src/lib/proto/terrasen'
import { ZONAS_ADARLAN } from '../../src/lib/biomas/adarlan/adarlan-bioma'
import { criarPeso, sm } from '../../src/lib/biomas/amostragem'
import { fbm } from '../../src/lib/biomas/adarlan/chao'
import { distanciaAoCurso } from '../../src/lib/hidrografia'
import type { EntradaBioma } from '../../src/lib/biomas/bioma'
import lugaresJson from '../../src/data/lugares.json'
import rotasJson from '../../src/data/rotas.json'
import custosJson from '../../docs/biomas/adarlan/p2/p2-4/custo-por-glifo.json'

export const W = 2400
export const H = 1680
/** Crop of the map shown in every sheet (Adarlan and its surroundings), in map px. */
const CROP = { x: 1480, y: 300, w: 740, h: 760 }
const PASSO = 4 // field resolution (px)
const FUNDO = '#211912'
const TEXTO = '#f1e3c4'
const SUAVE = '#b9a57f'

// ---- common acceptance parameters (same as Terrasen's, see aceitador.ts and AJUSTE_PADRAO) --------------------------------------
const TAM_ARVORE = 9 // typical broadleaf size used for the exclusion radii
const FOLGA_ICONE = 30
const MARGEM_ROTA = 13
const MARGEM_AGUA = 14
const R_ARVORE = 21 // spacing radius of one broadleaf: min distance to a neighbour ≈ 0.5·(r + r')·0.95
const PESO_T_MAX = 0.12 // Terrasen's own acceptance threshold: Adarlan never plants where Terrasen could

type Probe = { e: EntradaBioma; ocupados: { x: number; y: number; r: number }[] }

/** Captures the planning input of a real run (terrain, water, weights, occupation after Terrasen) through a synthetic biome. */
function sonda(): Probe {
  let cap: EntradaBioma | undefined
  let ocupados: Probe['ocupados'] = []
  const b: BiomaQualquer = {
    id: 'sonda-p31',
    zonas: ZONAS_ADARLAN,
    paleta: {},
    pesoSubstituicao: 0.5,
    planejar: (e: EntradaBioma) => {
      cap = e
      ocupados = e.ocupacao.itens().map((o) => ({ ...o }))
      return { glifos: [] }
    },
    estilo: () => 'A',
    vetorial: () => false,
    registrarGlifos: () => {},
    parametroUrl: 'sonda',
    configDaUrl: () => ({}),
  }
  const ativos = ativosDoEstado({ terrasen: 'AB' }, { vetor: false })
  ativos.push({ bioma: b, config: {} })
  renderTerrain(W, H, 11, 'colorido', 'v3', 'alta', { ativos, registro: [TERRASEN, b] })
  if (!cap) throw new Error('sonda não planejou')
  return { e: cap, ocupados }
}

function fundo(adarlan: string, modo: 'colorido' | 'classico'): HTMLCanvasElement {
  const ativos = ativosDoEstado({ terrasen: 'AB', adarlan }, { vetor: false })
  return renderTerrain(W, H, 11, modo, 'v3', 'alta', { ativos })
}

// ---- sampled fields ------------------------------------------------------------------------------------------------------------
interface Amostras {
  nx: number
  ny: number
  terra: Float32Array
  wA: Float32Array
  wT: Float32Array
  agua: Float32Array // distance to the nearest lake/river (px, 4 px resolution, capped at 100)
  veg: Float32Array // the approved ground's own vegetation patches (0..1), same definition as chao.ts (M2)
  aberto: Float32Array // soft weight of the approved natural open sub-zone (r05-adarlan-campos)
  baixa: Float32Array // lowland (suitable banks for reeds)
  elev: Float32Array
  /** hard-exclusion masks of the acceptance test for a broadleaf (1 = refused), in the order of the acceptor */
  motivo: Uint8Array // 0 accepted, 1 land/map, 2 weight, 3 icon/label, 4 water, 5 route, 6 Terrasen occupation
}

const pins = (lugaresJson as { x: number; y: number }[]).map((p) => ({ x: p.x * W, y: p.y * H }))
const rotas = (rotasJson as { pontos: [number, number][] }[]).map((r) => r.pontos.map(([x, y]) => ({ x: x * W, y: y * H })))

function amostrar(p: Probe): Amostras {
  const { e } = p
  const nx = Math.ceil(CROP.w / PASSO)
  const ny = Math.ceil(CROP.h / PASSO)
  const n = nx * ny
  const wT = criarPeso(e.field, e.zonas, ZONAS_TERRASEN)
  const A: Amostras = {
    nx,
    ny,
    terra: new Float32Array(n),
    wA: new Float32Array(n),
    wT: new Float32Array(n),
    agua: new Float32Array(n),
    veg: new Float32Array(n),
    aberto: new Float32Array(n),
    baixa: new Float32Array(n),
    elev: new Float32Array(n),
    motivo: new Uint8Array(n),
  }
  // the open sub-zone as a soft ellipse around its centre (biomas.json: 0.80, 0.45, rx 0.07, ry 0.08), only the shape matters here
  const ab = (x: number, y: number) => {
    const d = Math.hypot((x / W - 0.8) / 0.07, (y / H - 0.45) / 0.08)
    return 1 - sm(0.55, 1.15, d)
  }
  const passos = Array.from({ length: 25 }, (_, i) => 4 * (i + 1))
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = CROP.x + (i + 0.5) * PASSO
      const y = CROP.y + (j + 0.5) * PASSO
      const k = j * nx + i
      const elev = e.at(Math.round(x), Math.round(y))
      A.elev[k] = elev
      A.terra[k] = elev >= 0.08 ? 1 : 0
      A.wA[k] = e.peso(x, y)
      A.wT[k] = wT(x, y)
      let d = 100
      if (e.obst) for (const m of passos) if (e.obst.perto(x, y, m)) { d = m; break }
      A.agua[k] = d
      // same expression as criarGrade (chao.ts): the ground's vegetation patches, so symbols follow the approved ground
      const qx = fbm(x / 180, y / 180, 201, 2)
      const qy = fbm(x / 180, y / 180, 202, 2)
      const man = fbm((x + 90 * qx) / 75, (y + 90 * qy) / 75, 203, 4)
      A.veg[k] = man // raw for now; turned into a percentile over the acceptable land below
      A.aberto[k] = ab(x, y)
      A.baixa[k] = 1 - sm(0.22, 0.5, elev)
      // acceptance test for a broadleaf, in the acceptor's order (spacing against other Adarlan symbols is not known yet)
      let m = 0
      if (x < 8 || y < 8 || x > W - 8 || elev < 0.08) m = 1
      else if (A.wA[k] < 0.12 || A.wT[k] >= PESO_T_MAX) m = 2
      else if (pins.some((q) => Math.hypot(q.x - x, q.y - y) < FOLGA_ICONE || (Math.abs(x - q.x) < 52 && y > q.y + 6 && y < q.y + 38))) m = 3
      else if (e.obst?.perto(x, y, MARGEM_AGUA + TAM_ARVORE * 0.8)) m = 4
      else if (rotas.some((r) => distanciaAoCurso(x, y, r) < MARGEM_ROTA + TAM_ARVORE * 0.3)) m = 5
      else if (!ocupadoLivre(p.ocupados, x, y, R_ARVORE)) m = 6
      A.motivo[k] = m
    }
  }
  // percentile of the ground's patch field over the land that can be planted: 0 = barest ground, 1 = densest patch
  const validos: number[] = []
  for (let k = 0; k < n; k++) if (A.terra[k] && A.wA[k]! >= 0.5 && A.wT[k]! < PESO_T_MAX) validos.push(A.veg[k]!)
  validos.sort((a, b) => a - b)
  const pct = (v: number) => {
    let lo = 0
    let hi = validos.length
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (validos[m]! < v) lo = m + 1
      else hi = m
    }
    return lo / validos.length
  }
  for (let k = 0; k < n; k++) A.veg[k] = pct(A.veg[k]!)
  return A
}

/** Same rule as Ocupacao.livre (without the 3×3 cell shortcut, which only speeds it up). */
function ocupadoLivre(itens: { x: number; y: number; r: number }[], x: number, y: number, r: number): boolean {
  for (const o of itens) if (Math.hypot(o.x - x, o.y - y) < 0.5 * (r + o.r) * 0.95) return false
  return true
}

// ---- the three proposals --------------------------------------------------------------------------------------------------------
export interface Alvos {
  isoladas: number
  bosques: number
  rasteiras: number
  juncos: number
  colinas: 0
}

interface Proposta {
  id: 'D1' | 'D2' | 'D3'
  nome: string
  alvos: Alvos
  /** Unnormalised shape of each layer, per sample (the normalisation makes the integral over the ACCEPTABLE area equal the target). */
  formas(A: Amostras, k: number, aux: Aux): { iso: number; bosque: number; rast: number; junco: number }
  parametros: Record<string, string | number>
}

interface Aux {
  regime: Float32Array // D2: low-frequency regional regime (-1 open .. +1 wooded)
  clareira: Float32Array // D2: natural clearings (0 inside .. 1 outside)
  corredor: Float32Array // D3: riparian corridor weight (0..1)
}

const faixaJunco = (d: number) => sm(11, 13, d) * (1 - sm(24, 32, d)) // outside the water clearance of a reed (≈ 12 px), hugging the bank

export const PROPOSTAS: Proposta[] = [
  {
    id: 'D1',
    nome: 'Planícies abertas',
    alvos: { isoladas: 36, bosques: 4, rasteiras: 14, juncos: 3, colinas: 0 },
    formas: (A, k) => {
      const v = A.veg[k]!
      const lv = 1 - 0.85 * A.aberto[k]!
      return {
        iso: (0.1 + 0.9 * sm(0.4, 0.95, v)) * lv,
        bosque: Math.pow(sm(0.62, 0.98, v), 1.2) * lv,
        rast: (0.3 + 0.7 * v) * (1 - 0.6 * A.aberto[k]!),
        junco: faixaJunco(A.agua[k]!) * A.baixa[k]!,
      }
    },
    parametros: { 'árvores isoladas': 36, bosques: 4, rasteiras: 14, juncos: 3, colinas: 0, 'isoladas seguem a mancha do chão acima do percentil': 40, 'bosques só acima do percentil': 62, 'redução no sub-aberto aprovado': '85%' },
  },
  {
    id: 'D2',
    nome: 'Mosaico temperado',
    alvos: { isoladas: 50, bosques: 10, rasteiras: 22, juncos: 6, colinas: 0 },
    formas: (A, k, aux) => {
      const v = A.veg[k]!
      const r = aux.regime[k]!
      const c = aux.clareira[k]!
      const lv = 1 - 0.7 * A.aberto[k]!
      return {
        iso: (0.3 + 1.0 * sm(-0.2, 0.35, r)) * (0.35 + 0.65 * v) * c * lv,
        bosque: (0.06 + 0.94 * sm(0.0, 0.5, r)) * (0.15 + 0.85 * sm(0.25, 0.9, v)) * c * lv,
        rast: (0.3 + 0.7 * sm(-0.3, 0.3, r)) * (0.5 + 0.5 * v) * (1 - 0.5 * A.aberto[k]!),
        junco: faixaJunco(A.agua[k]!) * A.baixa[k]!,
      }
    },
    parametros: { 'árvores isoladas': 50, bosques: 10, rasteiras: 22, juncos: 6, colinas: 0, 'escala do regime regional (px)': 260, 'limiar do bosque (regime)': '0,10 a 0,50', 'clareiras naturais': '8 a 12, raio 42 a 78 px, sem grade', 'redução no sub-aberto aprovado': '70%' },
  },
  {
    id: 'D3',
    nome: 'Corredores fluviais',
    alvos: { isoladas: 26, bosques: 6, rasteiras: 14, juncos: 10, colinas: 0 },
    formas: (A, k, aux) => {
      const v = A.veg[k]!
      const c = aux.corredor[k]!
      // the corridor stays inside the core of the footprint: the shore of Perranth's lake is Terrasen's edge, not Adarlan's
      const lv = (1 - 0.7 * A.aberto[k]!) * sm(0.3, 0.65, A.wA[k]!)
      return {
        iso: (0.06 + 1.0 * c) * (0.5 + 0.5 * v) * lv,
        bosque: (0.015 + Math.pow(c, 1.6)) * (0.4 + 0.6 * v) * lv,
        rast: (0.15 + 0.85 * c) * (1 - 0.5 * A.aberto[k]!),
        junco: faixaJunco(A.agua[k]!) * A.baixa[k]! * (0.4 + 0.6 * c),
      }
    },
    parametros: { 'árvores isoladas': 26, bosques: 6, rasteiras: 14, juncos: 10, colinas: 0, 'pico do corredor (px da água)': 26, 'largura do corredor (σ, px)': 34, 'piso do interior (fração do pico do corredor)': '6% das isoladas, 1,5% dos bosques', 'interrupções do corredor': 'ruído de 140 px, 45% de modulação' },
  },
]

/** D2 / D3 helper fields from the map's own noise and the sampled water distance. */
function auxiliares(A: Amostras): Aux {
  const n = A.nx * A.ny
  const regime = new Float32Array(n)
  const clareira = new Float32Array(n).fill(1)
  const corredor = new Float32Array(n)
  for (let j = 0; j < A.ny; j++) {
    for (let i = 0; i < A.nx; i++) {
      const x = CROP.x + (i + 0.5) * PASSO
      const y = CROP.y + (j + 0.5) * PASSO
      const k = j * A.nx + i
      const wx = fbm(x / 300, y / 300, 311, 2)
      const wy = fbm(x / 300, y / 300, 312, 2)
      regime[k] = fbm((x + 120 * wx) / 260, (y + 120 * wy) / 260, 313, 3) * 2.2
      const d = A.agua[k]!
      const faixa = Math.exp(-(((d - 26) / 34) ** 2)) * (d >= 14 ? 1 : 0)
      const gaps = 0.55 + 0.45 * sm(-0.25, 0.3, fbm(x / 140, y / 140, 331, 3))
      corredor[k] = d >= 100 ? 0 : faixa * gaps
    }
  }
  // natural clearings (D2): deterministic dart throwing with the project's hash on the eligible land, no grid
  const clareiras: { x: number; y: number; r: number }[] = []
  const h = (a: number, b: number, s: number) => {
    let q = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s | 0, 2147483647)
    q = Math.imul(q ^ (q >>> 13), 1274126177)
    return ((q ^ (q >>> 16)) >>> 0) / 4294967296
  }
  for (let g = 0; g < 400 && clareiras.length < 11; g++) {
    const x = CROP.x + 60 + h(g, 1, 401) * (CROP.w - 120)
    const y = CROP.y + 60 + h(g, 2, 401) * (CROP.h - 120)
    const i = Math.min(A.nx - 1, Math.floor((x - CROP.x) / PASSO))
    const j = Math.min(A.ny - 1, Math.floor((y - CROP.y) / PASSO))
    const k = j * A.nx + i
    if (A.motivo[k] !== 0) continue
    const r = 42 + 36 * h(g, 3, 401)
    if (clareiras.some((c) => Math.hypot(c.x - x, c.y - y) < (c.r + r) * 0.95)) continue
    clareiras.push({ x, y, r })
  }
  for (let j = 0; j < A.ny; j++) {
    for (let i = 0; i < A.nx; i++) {
      const x = CROP.x + (i + 0.5) * PASSO
      const y = CROP.y + (j + 0.5) * PASSO
      let c = 1
      for (const cl of clareiras) {
        const d = Math.hypot(x - cl.x, y - cl.y) / cl.r
        c = Math.min(c, 0.06 + 0.94 * sm(0.7, 1.15, d))
      }
      clareira[j * A.nx + i] = c
    }
  }
  clareirasDeD2 = clareiras
  return { regime, clareira, corredor }
}
let clareirasDeD2: { x: number; y: number; r: number }[] = []

// ---- integration ---------------------------------------------------------------------------------------------------------------
const CAMADAS = ['iso', 'bosque', 'rast', 'junco'] as const
type Camada = (typeof CAMADAS)[number]
const ALVO_DE: Record<Camada, keyof Alvos> = { iso: 'isoladas', bosque: 'bosques', rast: 'rasteiras', junco: 'juncos' }
const UNIDADE = 1e4 // densities are expressed per 100 × 100 px
const AREA_AMOSTRA = PASSO * PASSO

interface Campos {
  rho: Record<Camada, Float32Array>
  integral: Record<Camada, number>
  /** fraction of the unnormalised mass that falls where the acceptance test refuses (it is renormalised away) */
  perdaDura: Record<Camada, number>
  /** false when even the packing ceiling everywhere cannot reach the target on the acceptable land */
  factivel: Record<Camada, boolean>
  livre: Float32Array
  cobertura: Float32Array
}

/** Packing ceilings (per 10⁴ px²): a layer can never be denser than its spacing radius allows. */
const TETO: Record<Camada, number> = { iso: 9, bosque: 1.6, rast: 6, junco: 16 }

/** Scales a raw shape so its integral over the acceptable cells is `alvo`; the density saturates SMOOTHLY toward `teto` (no flat plateaus), by bisection on the scale. */
function ajustar(bruto: Float32Array, ok: (k: number) => boolean, alvo: number, teto: number): { rho: Float32Array; integral: number; factivel: boolean } {
  const n = bruto.length
  const total = (esc: number) => {
    let t = 0
    for (let k = 0; k < n; k++) if (ok(k)) t += teto * (1 - Math.exp((-bruto[k]! * esc) / teto)) * AREA_AMOSTRA
    return t / UNIDADE
  }
  let lo = 0
  let hi = 1
  while (total(hi) < alvo && hi < 1e9) hi *= 2
  const factivel = total(hi) >= alvo * 0.999
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2
    if (total(m) < alvo) lo = m
    else hi = m
  }
  const esc = factivel ? (lo + hi) / 2 : hi
  const rho = new Float32Array(n)
  for (let k = 0; k < n; k++) rho[k] = ok(k) ? teto * (1 - Math.exp((-bruto[k]! * esc) / teto)) : 0
  return { rho, integral: total(esc), factivel }
}

/** Builds the normalised density of each layer: zero where the common acceptance test already refuses, integral = the target. */
function campos(P: Proposta, A: Amostras, aux: Aux): Campos {
  const n = A.nx * A.ny
  const rho = {} as Record<Camada, Float32Array>
  const integral = {} as Record<Camada, number>
  const perdaDura = {} as Record<Camada, number>
  const factivel = {} as Record<Camada, boolean>
  const bruto = {} as Record<Camada, Float32Array>
  for (const c of CAMADAS) bruto[c] = new Float32Array(n)
  for (let k = 0; k < n; k++) {
    const s = P.formas(A, k, aux)
    // the soft footprint factor: Adarlan's weight feathers the density out toward Terrasen (0.12 → 0.5)
    const f = A.terra[k]! * sm(0.12, 0.5, A.wA[k]!) * (A.wT[k]! < PESO_T_MAX ? 1 : 0)
    for (const c of CAMADAS) bruto[c][k] = s[c] * f
  }
  for (const c of CAMADAS) {
    let total = 0
    let aceito = 0
    const aceitoPorJunco = (k: number) => (c === 'junco' ? A.motivo[k] === 4 || A.motivo[k] === 0 : A.motivo[k] === 0)
    for (let k = 0; k < n; k++) {
      total += bruto[c][k]!
      // reeds live in the band just outside the water clearance of a tree, so they are judged against the reed's own clearance
      if (c === 'junco' ? A.agua[k]! >= 12 && A.motivo[k]! !== 1 && A.motivo[k]! !== 2 && A.motivo[k]! !== 3 && A.motivo[k]! !== 5 && A.motivo[k]! !== 6 : aceitoPorJunco(k)) aceito += bruto[c][k]!
    }
    perdaDura[c] = total > 0 ? 1 - aceito / total : 0
    const alvo = P.alvos[ALVO_DE[c]]
    const ok = (k: number) => (c === 'junco' ? A.agua[k]! >= 12 && A.motivo[k]! !== 1 && A.motivo[k]! !== 2 && A.motivo[k]! !== 3 && A.motivo[k]! !== 5 && A.motivo[k]! !== 6 : aceitoPorJunco(k))
    const aj = ajustar(bruto[c], ok, alvo, TETO[c])
    rho[c] = aj.rho
    integral[c] = aj.integral
    factivel[c] = aj.factivel
  }
  // free ground: probability of no canopy within 30 px around the point (Poisson), canopy intensity = isolated + 4.5 per grove
  const livre = new Float32Array(n)
  const cobertura = new Float32Array(n)
  for (let k = 0; k < n; k++) {
    const lam = rho.iso[k]! + 4.5 * rho.bosque[k]!
    cobertura[k] = lam
    livre[k] = Math.exp(-0.283 * lam)
  }
  return { rho, integral, perdaDura, livre, cobertura, factivel }
}

// ---- cost projection (per-glyph averages measured in P2.4: C2 broadleaves, R complements, size 9) -----------------------------
type Custo = { caminhos: { media: number }; kb: { media: number } }
const custos = custosJson as unknown as Record<string, Custo>
const c = (nome: string, modo: 'cor' | 'sepia') => custos[`${nome} · ${modo}`]!
function custoMedio(modo: 'cor' | 'sepia') {
  const arv = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular'].map((f) => c(`${f} · C2`, modo))
  const mix = [0.45, 0.25, 0.3] // family mix proposed for the isolated trees
  const arvP = arv.reduce((s, v, i) => s + v.caminhos.media * mix[i]!, 0)
  const arvB = arv.reduce((s, v, i) => s + v.kb.media * mix[i]!, 0)
  return {
    iso: { p: arvP, kib: arvB },
    bosque: { p: c('bosque · C2', modo).caminhos.media, kib: c('bosque · C2', modo).kb.media },
    rast: { p: c('rasteira · R', modo).caminhos.media, kib: c('rasteira · R', modo).kb.media },
    junco: { p: c('junco · R', modo).caminhos.media, kib: c('junco · R', modo).kb.media },
  }
}
// Terrasen's own layer measured in P2.3/P2.4 (colour 2,020 paths / 249,058 B; sepia 1,738 / 248,019 B)
const TERRASEN_CAMADA = { cor: { p: 2020, B: 249058 }, sepia: { p: 1738, B: 248019 } }
const ORCAMENTO = { caminhos: 30000, bytes: 4 * 1024 * 1024 }

// ---- drawing --------------------------------------------------------------------------------------------------------------------
function crop(cv: HTMLCanvasElement): HTMLCanvasElement {
  const o = document.createElement('canvas')
  o.width = CROP.w
  o.height = CROP.h
  o.getContext('2d')!.drawImage(cv, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, CROP.w, CROP.h)
  return o
}

/** The ground, desaturated and darkened so the density ramp reads over it. */
function chaoCinza(cv: HTMLCanvasElement): HTMLCanvasElement {
  const o = crop(cv)
  const c2 = o.getContext('2d')!
  const img = c2.getImageData(0, 0, o.width, o.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.3 * d[i]! + 0.59 * d[i + 1]! + 0.11 * d[i + 2]!
    const m = 0.4
    d[i] = (l + (d[i]! - l) * m) * 0.62
    d[i + 1] = (l + (d[i + 1]! - l) * m) * 0.6
    d[i + 2] = (l + (d[i + 2]! - l) * m) * 0.56
  }
  c2.putImageData(img, 0, 0)
  return o
}

/** Sequential ramp (viridis-like, colour-vision safe) for a value in 0..1. */
function rampa(t: number): [number, number, number] {
  const p: [number, number, number][] = [[68, 1, 84], [59, 82, 139], [33, 144, 141], [93, 201, 99], [253, 231, 37]]
  const u = Math.min(1, Math.max(0, t)) * (p.length - 1)
  const i = Math.min(p.length - 2, Math.floor(u))
  const f = u - i
  return [0, 1, 2].map((q) => p[i]![q]! + (p[i + 1]![q]! - p[i]![q]!) * f) as [number, number, number]
}

interface PainelEntrada {
  base: HTMLCanvasElement
  A: Amostras
  campo: Float32Array
  max: number
  /** drawn over the field: what is hard-excluded (hatched) */
  mostrarExclusoes: boolean
  clareiras?: { x: number; y: number; r: number }[]
  terrasen: Probe['ocupados']
}

function painel(e: PainelEntrada): HTMLCanvasElement {
  const o = document.createElement('canvas')
  o.width = CROP.w
  o.height = CROP.h
  const c2 = o.getContext('2d')!
  c2.drawImage(e.base, 0, 0)
  const cel = document.createElement('canvas')
  cel.width = e.A.nx
  cel.height = e.A.ny
  const cc = cel.getContext('2d')!
  const img = cc.createImageData(e.A.nx, e.A.ny)
  for (let k = 0; k < e.A.nx * e.A.ny; k++) {
    const t = e.campo[k]! / e.max
    const [r, g, b] = rampa(Math.pow(t, 0.8))
    const a = e.campo[k]! <= 0 ? 0 : 70 + 170 * Math.min(1, t)
    img.data.set([r, g, b, a], k * 4)
  }
  cc.putImageData(img, 0, 0)
  c2.imageSmoothingEnabled = true
  c2.imageSmoothingQuality = 'high'
  c2.drawImage(cel, 0, 0, CROP.w, CROP.h)
  if (e.mostrarExclusoes) {
    // hatch where a broadleaf is refused by water (4), icon (3), route (5) or Terrasen occupation (6)
    c2.strokeStyle = 'rgba(255,255,255,0.5)'
    c2.lineWidth = 1
    c2.beginPath()
    for (let j = 0; j < e.A.ny; j += 2) {
      for (let i = 0; i < e.A.nx; i += 2) {
        const m = e.A.motivo[j * e.A.nx + i]!
        if (m >= 3 && (i + j) % 4 === 0) {
          const x = i * PASSO
          const y = j * PASSO
          c2.moveTo(x, y + 6)
          c2.lineTo(x + 6, y)
        }
      }
    }
    c2.stroke()
  }
  // Terrasen's planned symbols (already occupying the ground), the places and the routes
  c2.fillStyle = 'rgba(235,235,235,0.5)'
  for (const t of e.terrasen) {
    const x = t.x - CROP.x
    const y = t.y - CROP.y
    if (x > -10 && y > -10 && x < CROP.w + 10 && y < CROP.h + 10) {
      c2.beginPath()
      c2.arc(x, y, 1.8, 0, Math.PI * 2)
      c2.fill()
    }
  }
  c2.strokeStyle = 'rgba(255,255,255,0.85)'
  c2.setLineDash([5, 4])
  c2.lineWidth = 1.2
  for (const r of rotas) {
    c2.beginPath()
    r.forEach((p, i) => (i ? c2.lineTo(p.x - CROP.x, p.y - CROP.y) : c2.moveTo(p.x - CROP.x, p.y - CROP.y)))
    c2.stroke()
  }
  c2.setLineDash([])
  for (const p of pins) {
    const x = p.x - CROP.x
    const y = p.y - CROP.y
    if (x < 0 || y < 0 || x > CROP.w || y > CROP.h) continue
    c2.fillStyle = '#fff'
    c2.strokeStyle = '#000'
    c2.lineWidth = 1.5
    c2.beginPath()
    c2.arc(x, y, 5, 0, Math.PI * 2)
    c2.fill()
    c2.stroke()
  }
  if (e.clareiras) {
    c2.strokeStyle = 'rgba(255,240,170,0.95)'
    c2.lineWidth = 1.6
    c2.setLineDash([3, 3])
    for (const cl of e.clareiras) {
      c2.beginPath()
      c2.arc(cl.x - CROP.x, cl.y - CROP.y, cl.r, 0, Math.PI * 2)
      c2.stroke()
    }
    c2.setLineDash([])
  }
  return o
}

const M = 18
function folha(titulo: string, sub: string, w: number, h: number): { cv: HTMLCanvasElement; c: CanvasRenderingContext2D } {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const c2 = cv.getContext('2d')!
  c2.fillStyle = FUNDO
  c2.fillRect(0, 0, w, h)
  c2.fillStyle = TEXTO
  c2.font = '600 26px sans-serif'
  c2.fillText(titulo, M, 36)
  c2.fillStyle = SUAVE
  c2.font = '15px sans-serif'
  c2.fillText(sub, M, 60)
  return { cv, c: c2 }
}
const legenda = (c2: CanvasRenderingContext2D, t: string, x: number, y: number, cor = TEXTO, tam = 16) => {
  c2.fillStyle = cor
  c2.font = `${tam}px sans-serif`
  c2.fillText(t, x, y)
}
const png = (cv: HTMLCanvasElement) => cv.toDataURL('image/png')
const f1 = (v: number) => v.toFixed(1).replace('.', ',')

function barraRampa(c2: CanvasRenderingContext2D, x: number, y: number, w: number, max: number, rotulo: string) {
  for (let i = 0; i < w; i++) {
    const [r, g, b] = rampa(Math.pow(i / w, 0.8))
    c2.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`
    c2.fillRect(x + i, y, 1, 12)
  }
  legenda(c2, '0', x, y + 28, SUAVE, 13)
  legenda(c2, `${f1(max)} ${rotulo}`, x + w - 150, y + 28, SUAVE, 13)
}

function pctMotivo(A: Amostras) {
  let terra = 0
  const cont = [0, 0, 0, 0, 0, 0, 0]
  for (let k = 0; k < A.nx * A.ny; k++) {
    if (A.terra[k]! && A.wA[k]! >= 0.12 && A.wT[k]! < PESO_T_MAX) {
      terra++
      cont[A.motivo[k]!]!++
    }
  }
  return { areaPx: terra * AREA_AMOSTRA, cont, terra }
}

export async function gerar(): Promise<{ imagens: Record<string, string>; dados: unknown }> {
  const p = sonda()
  const A = amostrar(p)
  const aux = auxiliares(A)
  const imagens: Record<string, string> = {}

  // ---- 0. restrictions over the approved ground ----
  const base = crop(fundo('A2', 'colorido'))
  const cinza = chaoCinza(fundo('A2s', 'colorido'))
  {
    const { cv, c: c2 } = folha('0 · O que já existe e o que o aceitador recusa (Adarlan, colorido A + M2)', 'esquerda: terreno aprovado com os símbolos padrão atuais · direita: onde uma folhosa é recusada, por motivo, antes de qualquer espaçamento', CROP.w * 2 + M * 3, CROP.h + 160)
    c2.drawImage(base, M, 90)
    // right: reason map
    const o = document.createElement('canvas')
    o.width = CROP.w
    o.height = CROP.h
    const oc = o.getContext('2d')!
    oc.drawImage(cinza, 0, 0)
    const cores: Record<number, string> = { 0: 'rgba(93,201,99,0.55)', 1: 'rgba(0,0,0,0)', 2: 'rgba(120,120,120,0.55)', 3: 'rgba(250,200,60,0.85)', 4: 'rgba(60,140,255,0.8)', 5: 'rgba(255,120,60,0.85)', 6: 'rgba(200,90,200,0.7)' }
    for (let j = 0; j < A.ny; j++) {
      for (let i = 0; i < A.nx; i++) {
        oc.fillStyle = cores[A.motivo[j * A.nx + i]!]!
        oc.fillRect(i * PASSO, j * PASSO, PASSO, PASSO)
      }
    }
    for (const q of pins) {
      const x = q.x - CROP.x
      const y = q.y - CROP.y
      if (x < 0 || y < 0 || x > CROP.w || y > CROP.h) continue
      oc.fillStyle = '#fff'
      oc.strokeStyle = '#000'
      oc.beginPath()
      oc.arc(x, y, 5, 0, Math.PI * 2)
      oc.fill()
      oc.stroke()
    }
    c2.drawImage(o, CROP.w + M * 2, 90)
    const leg: [string, string][] = [
      ['rgba(93,201,99,0.9)', 'livre para uma folhosa'],
      ['rgba(120,120,120,0.9)', 'fora da pegada (peso de Adarlan < 0,12) ou dentro de Terrasen (peso ≥ 0,12)'],
      ['rgba(250,200,60,0.95)', 'ícone de lugar (30 px) ou rótulo'],
      ['rgba(60,140,255,0.95)', 'água (margem 14 px + 0,8 · tamanho)'],
      ['rgba(255,120,60,0.95)', 'rota (13 px + 0,3 · tamanho)'],
      ['rgba(200,90,200,0.9)', 'ocupado por símbolo de Terrasen (disco de espaçamento)'],
    ]
    leg.forEach(([cor, t], i) => {
      c2.fillStyle = cor
      c2.fillRect(CROP.w + M * 2, CROP.h + 100 + i * 9, 0, 0)
    })
    leg.forEach(([cor, t], i) => {
      const lx = M + (i % 3) * 560
      const ly = CROP.h + 116 + Math.floor(i / 3) * 24
      c2.fillStyle = cor
      c2.fillRect(lx, ly - 12, 16, 14)
      legenda(c2, t, lx + 24, ly, TEXTO, 14)
    })
    imagens['0-restricoes-e-chao.png'] = png(cv)
  }

  // ---- 1..3. per proposal ----
  const resultados: Record<string, unknown> = {}
  const todos: { P: Proposta; K: Campos }[] = []
  const pm = pctMotivo(A)
  for (const P of PROPOSTAS) {
    // D2's clearings are specific to it: its aux field is rebuilt from the same deterministic darts
    const K = campos(P, A, aux)
    todos.push({ P, K })
  }
  // the clearing field only matters to D2; clear it for D1/D3 by construction (their `formas` do not read it)

  for (const { P, K } of todos) {
    const larg = CROP.w * 3 + M * 4
    const { cv, c: c2 } = folha(`${P.id} · ${P.nome}`, 'densidade-alvo esperada (por 100 × 100 px) sobre o chão aprovado · mesma distribuição nos dois modos · tracejado branco = rotas, círculos = lugares, pontos cinza = símbolos de Terrasen, hachura = recusa dura', larg, CROP.h + 150)
    const iso = painel({ base: cinza, A, campo: K.rho.iso, max: Math.max(...K.rho.iso), mostrarExclusoes: true, terrasen: p.ocupados })
    const bos = painel({ base: cinza, A, campo: K.rho.bosque, max: Math.max(...K.rho.bosque), mostrarExclusoes: true, terrasen: p.ocupados, clareiras: P.id === 'D2' ? clareirasDeD2 : undefined })
    // third panel: free ground (probability of no canopy within 30 px), brighter = more open
    const lv = new Float32Array(A.nx * A.ny)
    for (let k = 0; k < lv.length; k++) lv[k] = A.terra[k]! && A.wA[k]! >= 0.12 && A.wT[k]! < PESO_T_MAX ? K.livre[k]! : 0
    const liv = painel({ base: cinza, A, campo: lv, max: 1, mostrarExclusoes: false, terrasen: p.ocupados })
    const xs = [M, M * 2 + CROP.w, M * 3 + CROP.w * 2]
    ;[iso, bos, liv].forEach((pn, i) => c2.drawImage(pn, xs[i]!, 100))
    legenda(c2, `árvores isoladas · alvo ${P.alvos.isoladas}`, xs[0]!, 92)
    legenda(c2, `bosques · alvo ${P.alvos.bosques}${P.id === 'D2' ? ' · tracejado amarelo = clareiras naturais' : ''}`, xs[1]!, 92)
    legenda(c2, 'solo livre (probabilidade de nenhuma copa em 30 px)', xs[2]!, 92)
    barraRampa(c2, xs[0]!, CROP.h + 112, 260, Math.max(...K.rho.iso), 'árv./10⁴ px²')
    barraRampa(c2, xs[1]!, CROP.h + 112, 260, Math.max(...K.rho.bosque), 'bosq./10⁴ px²')
    barraRampa(c2, xs[2]!, CROP.h + 112, 260, 1, 'livre')
    imagens[`${P.id}-${{ D1: 'planicies-abertas', D2: 'mosaico-temperado', D3: 'corredores-fluviais' }[P.id]}.png`] = png(cv)
  }

  // ---- 4. comparison (total canopy intensity) ----
  {
    const larg = CROP.w * 3 + M * 4
    const { cv, c: c2 } = folha('Comparação D1 × D2 × D3 · intensidade de copa (isoladas + 4,5 por bosque)', 'mesma escala de cor nos três mapas · a escala é a do máximo entre as propostas', larg, CROP.h + 150)
    const mx = Math.max(...todos.map(({ K }) => Math.max(...K.cobertura)))
    todos.forEach(({ P, K }, i) => {
      const x = M + i * (CROP.w + M)
      c2.drawImage(painel({ base: cinza, A, campo: K.cobertura, max: mx, mostrarExclusoes: false, terrasen: p.ocupados, clareiras: P.id === 'D2' ? clareirasDeD2 : undefined }), x, 100)
      legenda(c2, `${P.id} · ${P.nome}`, x, 92)
    })
    barraRampa(c2, M, CROP.h + 112, 360, mx, 'copas/10⁴ px²')
    imagens['comparacao-d1-d2-d3.png'] = png(cv)
  }

  // ---- numbers ----
  const km = (n: number) => n
  const cm = { cor: custoMedio('cor'), sepia: custoMedio('sepia') }
  const MEMBROS = 4.5 // mean members of a grove (3 + floor(4·q))
  for (const { P, K } of todos) {
    const al = P.alvos
    const arvoresEfetivas = al.isoladas + al.bosques * MEMBROS
    const porModo = (modo: 'cor' | 'sepia') => {
      const m = cm[modo]
      const p1 = al.isoladas * m.iso.p + al.bosques * m.bosque.p + al.rasteiras * m.rast.p + al.juncos * m.junco.p
      const kib = al.isoladas * m.iso.kib + al.bosques * m.bosque.kib + al.rasteiras * m.rast.kib + al.juncos * m.junco.kib
      const t = TERRASEN_CAMADA[modo]
      const caminhos = p1 + t.p
      const bytes = kib * 1024 + t.B
      return {
        caminhosAdarlan: Math.round(p1),
        kibAdarlan: Math.round(kib * 10) / 10,
        caminhosTotal: Math.round(caminhos),
        kibTotal: Math.round((bytes / 1024) * 10) / 10,
        miBTotal: Math.round((bytes / 1048576) * 100) / 100,
        pctCaminhos: Math.round((caminhos / ORCAMENTO.caminhos) * 1000) / 10,
        pctBytes: Math.round((bytes / ORCAMENTO.bytes) * 1000) / 10,
      }
    }
    // free-area share over the acceptable land
    let aceitavel = 0
    let livre50 = 0
    for (let k = 0; k < A.nx * A.ny; k++) {
      if (A.terra[k]! && A.wA[k]! >= 0.12 && A.wT[k]! < PESO_T_MAX && A.motivo[k] === 0) {
        aceitavel++
        if (K.livre[k]! >= 0.5) livre50++
      }
    }
    // mean density per quadrant of the footprint (north/south × west/east of the footprint centre), expected canopy per 10⁴ px²
    const q = { NO: [0, 0], NE: [0, 0], SO: [0, 0], SE: [0, 0] } as Record<string, [number, number]>
    for (let j = 0; j < A.ny; j++) {
      for (let i = 0; i < A.nx; i++) {
        const k = j * A.nx + i
        if (!(A.terra[k]! && A.wA[k]! >= 0.5)) continue
        const x = CROP.x + (i + 0.5) * PASSO
        const y = CROP.y + (j + 0.5) * PASSO
        const key = (y < 0.4 * H ? 'N' : 'S') + (x < 0.78 * W ? 'O' : 'E')
        q[key]![0] += K.cobertura[k]! * AREA_AMOSTRA
        q[key]![1] += AREA_AMOSTRA
      }
    }
    resultados[P.id] = {
      nome: P.nome,
      alvos: al,
      alcancavel: Object.fromEntries(CAMADAS.map((c3) => [ALVO_DE[c3], K.factivel[c3]])),
      picoPor10k: Object.fromEntries(CAMADAS.map((c3) => [ALVO_DE[c3], Math.round(Math.max(...K.rho[c3]) * 100) / 100])),
      integraisEsperadas: Object.fromEntries(CAMADAS.map((c3) => [ALVO_DE[c3], Math.round(K.integral[c3] * 10) / 10])),
      massaRecusadaPelosFiltrosDurosPct: Object.fromEntries(CAMADAS.map((c3) => [ALVO_DE[c3], Math.round(K.perdaDura[c3] * 1000) / 10])),
      arvoresEfetivas: Math.round(arvoresEfetivas * 10) / 10,
      porFamilia: {
        'folhosa-ampla': Math.round((al.isoladas * 0.45 + al.bosques * (1 + 3.5 / 3)) * 10) / 10,
        'folhosa-alongada': Math.round((al.isoladas * 0.25 + al.bosques * (3.5 / 3)) * 10) / 10,
        'folhosa-irregular': Math.round((al.isoladas * 0.3 + al.bosques * (3.5 / 3)) * 10) / 10,
        bosque: al.bosques,
        rasteira: al.rasteiras,
        junco: al.juncos,
        'colina-suave': 0,
      },
      glifosTotais: al.isoladas + al.bosques + al.rasteiras + al.juncos,
      massaPerto90pxDaAguaPct: (() => {
        let perto = 0
        let tot = 0
        for (let k = 0; k < A.nx * A.ny; k++) {
          const m = K.rho.iso[k]! + 4.5 * K.rho.bosque[k]!
          tot += m
          if (A.agua[k]! <= 90) perto += m
        }
        return Math.round((perto / tot) * 1000) / 10
      })(),
      areaLivrePct: Math.round((livre50 / aceitavel) * 1000) / 10,
      densidadeCopaPor10k: Object.fromEntries(Object.entries(q).map(([k2, [s, a]]) => [k2, a ? Math.round((s / a) * 100) / 100 : 0])),
      projecao: { cor: porModo('cor'), sepia: porModo('sepia') },
      parametros: P.parametros,
      clareiras: P.id === 'D2' ? clareirasDeD2.map((cl) => ({ x: Math.round(cl.x), y: Math.round(cl.y), r: Math.round(cl.r) })) : undefined,
    }
  }
  void km
  const dados = {
    mapa: { W, H, semente: 11, recorte: CROP },
    areaAceitavelPx: pm.areaPx,
    motivosDeRecusaPctDaPegada: {
      livre: Math.round((pm.cont[0]! / pm.terra) * 1000) / 10,
      icone: Math.round((pm.cont[3]! / pm.terra) * 1000) / 10,
      agua: Math.round((pm.cont[4]! / pm.terra) * 1000) / 10,
      rota: Math.round((pm.cont[5]! / pm.terra) * 1000) / 10,
      ocupacaoTerrasen: Math.round((pm.cont[6]! / pm.terra) * 1000) / 10,
    },
    simbolosTerrasen: p.ocupados.length,
    margemDeAguaNaPegada: (() => {
      let banda = 0
      let ok = 0
      for (let k = 0; k < A.nx * A.ny; k++) {
        if (A.terra[k]! && A.wA[k]! >= 0.12 && A.wT[k]! < PESO_T_MAX && A.agua[k]! <= 90 && A.agua[k]! > 12) banda++
        if (A.terra[k]! && A.wA[k]! >= 0.12 && A.wT[k]! < PESO_T_MAX && A.agua[k]! > 12 && A.agua[k]! <= 32 && A.baixa[k]! > 0.5) ok++
      }
      return { bandaAte90pxPx2: banda * AREA_AMOSTRA, faixaDeJuncoBaixaPx2: ok * AREA_AMOSTRA }
    })(),
    orcamento: { caminhosPorModo: ORCAMENTO.caminhos, bytesPorModo: ORCAMENTO.bytes, unidade: 'bytes = 4 MiB (4 × 1024²)' },
    custoMedioPorGlifo: cm,
    propostas: resultados,
  }
  return { imagens, dados }
}
