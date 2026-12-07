/**
 * Page-side generator of the P3.3 REFINEMENT of D3 (Adarlan): D3o (original attenuation) and D3 (refined attenuation, P3.2) are kept as
 * historical controls; D3a (drifting corridor + preserved-relief avoidance) and D3r (D3a + D2-style clearings) are the candidates.
 * Imported by tests/adarlan/refinamento-p33.mjs through the Vite dev server. Same pipeline as the P3.2 sheets (renderTerrain with the
 * app's options, vector layer on, seed 11, geo v3, hydrography 'alta', Terrasen on). Stress seeds only PLAN (no render), over their own
 * terrain, with the relief observed for both modes. Nothing is optimised and nothing is tuned to a synthetic number.
 */
import biomasJson from '../../src/data/biomas.json'
import { buildField, tracarRios } from '../../src/lib/colorir'
import { criarGeografia, mulberry32, MAP_H, MAP_W } from '../../src/lib/geografia'
import { ativos as hidroAtiva, criarObstaculos, lagoPoligono, rioPontos } from '../../src/lib/hidrografia'
import { relevoDeAmbosOsModos } from '../../src/lib/terreno'
import { aplicarPaletas, ativosDoEstado, planejarBiomas, type PlanoDeBioma } from '../../src/lib/biomas/registro'
import { desenharGlifo } from '../../src/lib/biomas/glifos'
import { cascoDoGlifo } from '../../src/lib/biomas/adarlan/relevo'
import { estruturaBosque } from '../../src/lib/biomas/adarlan/glifos-adarlan'
import { planejarDistribuicao, type GlifoDistribuido, type IdDistribuicao, type PlanoDistribuicao, type PoliticaDeRelevo } from '../../src/lib/biomas/adarlan/distribuicao'
import { ZONAS_ADARLAN } from '../../src/lib/biomas/adarlan/adarlan-bioma'
import { criarPeso } from '../../src/lib/biomas/amostragem'
import type { SimboloRelevo } from '../../src/lib/biomas/bioma'
import type { ModoDesenho } from '../../src/lib/biomas/tipos'
import { CROP, FUNDO, H, M, NOME, SUAVE, TEXTO, W, caixaDoGlifo, caixaDoRelevo, folha, intersecao, jpg, legenda, metricas, pintar, r1, r2, render, unidadesDe, type Caixa, type Id, type Render } from './composicoes-p32-pagina'

const ROTULO: Record<string, string> = { D3o: 'D3 · atenuação original (controle)', D3: 'D3 · atenuação refinada (P3.2, controle)', D3a: 'D3a · deriva do corredor + relevo', D3r: 'D3r · D3a + clareiras (candidata)' }
const COR_ID: Record<string, string> = { D3o: '#e8a33d', D3: '#8fd3b0', D3a: '#8ab4ff', D3r: '#f28ac5' }
export const ESTRESSE = [3, 7, 29, 77]
const CROP_N = { x: 1500, y: 200, w: 640, h: 360 }
const CROP_R = { x: 1480, y: 720, w: 560, h: 300 }
export const SEMENTE_CANONICA = 11

// ---- ink-level geometry (what is really drawn, not bounding boxes) ----------------------------------------------------------------
const N_TINTA = 160
const LIMIAR_EFETIVA = 8 // px² of glyph ink over relief ink: a stroke crossing a canopy is at least about this much

function mascara(desenha: (c: CanvasRenderingContext2D) => void, cx: number, cy: number): Uint8Array {
  const cv = document.createElement('canvas')
  cv.width = N_TINTA
  cv.height = N_TINTA
  const c = cv.getContext('2d', { willReadFrequently: true })!
  c.translate(N_TINTA / 2 - cx, N_TINTA / 2 - cy)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  desenha(c)
  const d = c.getImageData(0, 0, N_TINTA, N_TINTA).data
  const m = new Uint8Array(N_TINTA * N_TINTA)
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3]! > 90 ? 1 : 0
  return m
}

/** The relief symbol drawn as its ink: filled triangle for a mountain, a 3 px line (1.4 px + tolerance) for a hill arc. */
function dentroDoCasco(px: number, py: number, h: readonly (readonly [number, number])[]) {
  let pos = false
  let neg = false
  for (let i = 0; i < h.length; i++) {
    const a = h[i]!
    const b = h[(i + 1) % h.length]!
    const c = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])
    if (c > 0.5) pos = true
    else if (c < -0.5) neg = true
    if (pos && neg) return false
  }
  return true
}

export function desenharRelevo(c: CanvasRenderingContext2D, s: SimboloRelevo) {
  c.fillStyle = '#000'
  c.strokeStyle = '#000'
  if (s.tipo === 'montanha') {
    c.beginPath()
    c.moveTo(s.x - s.tam, s.y)
    c.lineTo(s.x - s.tam * 0.1, s.y - s.tam * 1.35)
    c.lineTo(s.x + s.tam, s.y)
    c.closePath()
    c.fill()
  } else {
    c.lineWidth = 3
    c.beginPath()
    c.arc(s.x, s.y, s.tam, Math.PI * 1.1, Math.PI * 1.9)
    c.stroke()
  }
}

export interface ParColisao {
  glifo: string
  camada: string
  relevo: string
  tinta: number
  classe: 'efetiva' | 'leve' | 'so-caixa'
  gx: number
  gy: number
  rx: number
  ry: number
}

/** Collisions between the new glyphs and a list of preserved relief symbols: bounding boxes (conservative) × real ink. */
export function colisoes(glifos: GlifoDistribuido[], relevo: readonly SimboloRelevo[], modo: ModoDesenho) {
  const pares: ParColisao[] = []
  const afetados = new Set<GlifoDistribuido>()
  const foraDoModelo: Record<string, { tinta: number; fora: number }> = {}
  const caixasR = relevo.map((s) => caixaDoRelevo(s as never) as Caixa)
  for (const g of glifos) {
    const cg = caixaDoGlifo(g, 'P3', modo)
    const perto = relevo.map((s, i) => ({ s, i })).filter(({ i }) => intersecao(cg, caixasR[i]!) > 0)
    // calibration of the visual-extent model used by the planner: how much of the glyph's ink falls outside its circles
    const mg = mascara((c) => desenharGlifo(c, g, 'P3', modo), g.x, g.y)
    const hull = cascoDoGlifo(g).map(([hx, hy]) => [hx + g.x, hy + g.y] as const)
    const acc = (foraDoModelo[g.camada] ??= { tinta: 0, fora: 0 })
    for (let i = 0; i < mg.length; i++) {
      if (!mg[i]) continue
      const px = (i % N_TINTA) - N_TINTA / 2 + g.x + 0.5
      const py = Math.floor(i / N_TINTA) - N_TINTA / 2 + g.y + 0.5
      acc.tinta++
      if (!dentroDoCasco(px, py, hull)) acc.fora++
    }
    for (const { s, i } of perto) {
      const mr = mascara((c) => desenharRelevo(c, s), g.x, g.y)
      let n = 0
      for (let k = 0; k < mg.length; k++) if (mg[k] && mr[k]) n++
      const classe: ParColisao['classe'] = n >= LIMIAR_EFETIVA ? 'efetiva' : n > 0 ? 'leve' : 'so-caixa'
      pares.push({ glifo: `${g.tipo}@${Math.round(g.x)},${Math.round(g.y)}`, camada: g.camada, relevo: `${s.tipo}@${Math.round(s.x)},${Math.round(s.y)}`, tinta: n, classe, gx: g.x, gy: g.y, rx: s.x, ry: s.y })
      if (classe === 'efetiva') afetados.add(g)
      void i
    }
  }
  const por = (c: ParColisao['classe']) => pares.filter((p) => p.classe === c).length
  return {
    paresPorCaixa: pares.length,
    efetivas: por('efetiva'),
    leves: por('leve'),
    soCaixa: por('so-caixa'),
    glifosComColisaoEfetiva: afetados.size,
    tintaForaDoModeloPct: Object.fromEntries(Object.entries(foraDoModelo).map(([k, v]) => [k, v.tinta ? r1((v.fora / v.tinta) * 100) : 0])),
    pares,
  }
}

// ---- riparian alignment ---------------------------------------------------------------------------------------------------------------
export function alinhamento(d: PlanoDistribuicao) {
  const j = d.campos.janela
  const aguaEm = (x: number, y: number) => {
    const i = Math.floor((x - j.x0) / j.passo)
    const jj = Math.floor((y - j.y0) / j.passo)
    return i < 0 || jj < 0 || i >= j.nx || jj >= j.ny ? 100 : d.campos.agua[jj * j.nx + i]!
  }
  const pts = d.glifos.filter((g) => (g.camada === 'isoladas' || g.camada === 'bosques') && aguaEm(g.x, g.y) <= 70).map((g) => ({ x: g.x, y: g.y, d: aguaEm(g.x, g.y) }))
  const n = pts.length
  if (n < 3) return { glifosRiparios: n, desvioDaDistanciaAgua: 0, cvVizinhoMaisProximo: 0, fracaoAlinhados: 0, maiorComponente: { glifos: n, comprimentoPx: 0, alongamento: 0 }, arestas: [] as [number, number, number, number][] }
  const media = pts.reduce((s, p) => s + p.d, 0) / n
  const desvio = Math.sqrt(pts.reduce((s, p) => s + (p.d - media) ** 2, 0) / n)
  const nn = pts.map((p) => Math.min(...pts.filter((q) => q !== p).map((q) => Math.hypot(p.x - q.x, p.y - q.y))))
  const mnn = nn.reduce((s, v) => s + v, 0) / n
  const cv = Math.sqrt(nn.reduce((s, v) => s + (v - mnn) ** 2, 0) / n) / mnn
  // collinear triples: the two nearest neighbours (within 60 px) on opposite sides, within 20° of a straight line
  let alinhados = 0
  for (const p of pts) {
    const viz = pts.filter((q) => q !== p).map((q) => ({ q, dist: Math.hypot(p.x - q.x, p.y - q.y) })).filter((v) => v.dist <= 60).sort((a, b) => a.dist - b.dist).slice(0, 2)
    if (viz.length < 2) continue
    const a1 = Math.atan2(viz[0]!.q.y - p.y, viz[0]!.q.x - p.x)
    const a2 = Math.atan2(viz[1]!.q.y - p.y, viz[1]!.q.x - p.x)
    let dif = Math.abs(a1 - a2)
    if (dif > Math.PI) dif = 2 * Math.PI - dif
    if (dif > Math.PI - (20 * Math.PI) / 180) alinhados++
  }
  // connected components (links up to 48 px): the longest one and how elongated it is (a continuous ribbon is long AND thin)
  const pai = pts.map((_, i) => i)
  const raiz = (i: number): number => (pai[i] === i ? i : (pai[i] = raiz(pai[i]!)))
  const arestas: [number, number, number, number][] = []
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (Math.hypot(pts[a]!.x - pts[b]!.x, pts[a]!.y - pts[b]!.y) <= 48) { pai[raiz(a)] = raiz(b); arestas.push([pts[a]!.x, pts[a]!.y, pts[b]!.x, pts[b]!.y]) }
  const grupos = new Map<number, number[]>()
  pts.forEach((_, i) => grupos.set(raiz(i), [...(grupos.get(raiz(i)) ?? []), i]))
  let melhor = { glifos: 0, comprimentoPx: 0, alongamento: 0 }
  for (const ids of grupos.values()) {
    if (ids.length < 3) continue
    const mx = ids.reduce((s, i) => s + pts[i]!.x, 0) / ids.length
    const my = ids.reduce((s, i) => s + pts[i]!.y, 0) / ids.length
    let sxx = 0
    let syy = 0
    let sxy = 0
    for (const i of ids) { sxx += (pts[i]!.x - mx) ** 2; syy += (pts[i]!.y - my) ** 2; sxy += (pts[i]!.x - mx) * (pts[i]!.y - my) }
    sxx /= ids.length; syy /= ids.length; sxy /= ids.length
    const tr = sxx + syy
    const det = sxx * syy - sxy * sxy
    const l1 = tr / 2 + Math.sqrt(Math.max(0, (tr * tr) / 4 - det))
    const l2 = Math.max(1e-6, tr / 2 - Math.sqrt(Math.max(0, (tr * tr) / 4 - det)))
    const comp = 4 * Math.sqrt(l1)
    if (ids.length > melhor.glifos || (ids.length === melhor.glifos && comp > melhor.comprimentoPx)) melhor = { glifos: ids.length, comprimentoPx: Math.round(comp), alongamento: r1(Math.sqrt(l1 / l2)) }
  }
  return { glifosRiparios: n, desvioDaDistanciaAgua: r1(desvio), cvVizinhoMaisProximo: r2(cv), fracaoAlinhados: r2(alinhados / n), maiorComponente: melhor, arestas }
}

// ---- free ground: natural openness × emptiness caused by mandatory restrictions ---------------------------------------------------------
export function solo(d: PlanoDistribuicao, controle: PlanoDistribuicao) {
  const c = d.campos
  const j = c.janela
  const n = j.nx * j.ny
  const { arvores } = unidadesDe(d)
  const membros = arvores.flatMap((a) => a.copas)
  const cx = (k: number) => j.x0 + ((k % j.nx) + 0.5) * j.passo
  const cy = (k: number) => j.y0 + (Math.floor(k / j.nx) + 0.5) * j.passo
  // 1 restricted by the real rules · 2 restricted only by the preserved relief · 3 covered by a canopy (≤ 30 px) · 4 natural open
  const cl = new Uint8Array(n)
  const cnt = [0, 0, 0, 0, 0]
  for (let k = 0; k < n; k++) {
    if (!c.terra[k] || c.wA[k]! < 0.12 || c.wT[k]! >= 0.12) continue
    if (c.relevoBloqueia[k]) cl[k] = 2
    else if (!c.aceitavel.isoladas[k]) cl[k] = 1
    else {
      const x = cx(k)
      const y = cy(k)
      cl[k] = membros.some((m) => Math.hypot(m.x - x, m.y - y) < 30) ? 3 : 4
    }
    cnt[cl[k]!]!++
  }
  const total = cnt[1]! + cnt[2]! + cnt[3]! + cnt[4]!
  const maiorCirculo = (conta: (k: number) => boolean) => {
    const dist = new Float32Array(n).fill(1e9)
    for (let k = 0; k < n; k++) if (!conta(k)) dist[k] = 0
    const at = (i: number, jj: number) => (i < 0 || jj < 0 || i >= j.nx || jj >= j.ny ? 0 : dist[jj * j.nx + i]!)
    for (let jj = 0; jj < j.ny; jj++) for (let i = 0; i < j.nx; i++) { const k = jj * j.nx + i; if (dist[k] === 0) continue; dist[k] = Math.min(dist[k]!, at(i - 1, jj) + 1, at(i, jj - 1) + 1, at(i - 1, jj - 1) + 1.414, at(i + 1, jj - 1) + 1.414) }
    for (let jj = j.ny - 1; jj >= 0; jj--) for (let i = j.nx - 1; i >= 0; i--) { const k = jj * j.nx + i; if (dist[k] === 0) continue; dist[k] = Math.min(dist[k]!, at(i + 1, jj) + 1, at(i, jj + 1) + 1, at(i + 1, jj + 1) + 1.414, at(i - 1, jj + 1) + 1.414) }
    let m = 0
    for (let k = 0; k < n; k++) if (conta(k)) m = Math.max(m, dist[k]!)
    return Math.round(m * j.passo * 2)
  }
  // how much of the CONTROL's (D3) target canopy mass sits where the relief now forbids a tree: the density that had to move
  let massa = 0
  let massaTotal = 0
  for (let k = 0; k < n; k++) {
    const v = controle.campos.rho.isoladas[k]! + controle.campos.rho.bosques[k]!
    massaTotal += v
    if (c.relevoBloqueia[k]) massa += v
  }
  return {
    pegadaPx2: total * j.passo * j.passo,
    restritoPorRegraPct: r1((cnt[1]! / total) * 100),
    restritoSoPeloRelevoPct: r1((cnt[2]! / total) * 100),
    cobertoPct: r1((cnt[3]! / total) * 100),
    abertoNaturalPct: r1((cnt[4]! / total) * 100),
    maiorCirculoAbertoNaturalDiametroPx: maiorCirculo((k) => cl[k] === 4),
    maiorCirculoAbertoComRelevoComoSoloPx: maiorCirculo((k) => cl[k] === 4 || cl[k] === 2),
    maiorVazioPorRelevoDiametroPx: maiorCirculo((k) => cl[k] === 2),
    massaDeDensidadeDeslocadaPct: massaTotal ? r1((massa / massaTotal) * 100) : 0,
    clareiras: c.clareiras.length,
  }
}

// ---- target vs realised density by Adarlan's weight (ecotone) ---------------------------------------------------------------------------
const BINS = [0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.85, 1.01]
function perfilEcotono(d: PlanoDistribuicao) {
  const c = d.campos
  const j = c.janela
  const area = new Float64Array(BINS.length - 1)
  const alvo = { isoladas: new Float64Array(BINS.length - 1), bosques: new Float64Array(BINS.length - 1) }
  const bin = (w: number) => BINS.findIndex((b, i) => i < BINS.length - 1 && w >= b && w < BINS[i + 1]!)
  for (let k = 0; k < j.nx * j.ny; k++) {
    if (!c.terra[k] || c.wT[k]! >= 0.12) continue
    const b = bin(c.wA[k]!)
    if (b < 0) continue
    area[b]! += j.passo * j.passo
    alvo.isoladas[b]! += (c.rho.isoladas[k]! * j.passo * j.passo) / 1e4
    alvo.bosques[b]! += (c.rho.bosques[k]! * j.passo * j.passo) / 1e4
  }
  const real = { isoladas: new Float64Array(BINS.length - 1), bosques: new Float64Array(BINS.length - 1), copas: new Float64Array(BINS.length - 1) }
  const copasPorBosque = (g: GlifoDistribuido) => estruturaBosque(g.tam, g.v).length
  for (const g of d.glifos) {
    const i = Math.floor((g.x - j.x0) / j.passo)
    const jj = Math.floor((g.y - j.y0) / j.passo)
    if (i < 0 || jj < 0 || i >= j.nx || jj >= j.ny) continue
    const b = bin(c.wA[jj * j.nx + i]!)
    if (b < 0) continue
    if (g.camada === 'isoladas') { real.isoladas[b]!++; real.copas[b]!++ }
    if (g.camada === 'bosques') { real.bosques[b]!++; real.copas[b]! += copasPorBosque(g) }
  }
  return BINS.slice(0, -1).map((b, i) => ({
    pesoDe: b,
    pesoAte: BINS[i + 1]!,
    areaPx2: Math.round(area[i]!),
    alvoIsoladas: r2(alvo.isoladas[i]!),
    realizadasIsoladas: real.isoladas[i]!,
    alvoBosques: r2(alvo.bosques[i]!),
    realizadosBosques: real.bosques[i]!,
    copasRealizadasPor10k: area[i]! ? r2((real.copas[i]! / area[i]!) * 1e4) : 0,
    alvoUnidadesPor10k: area[i]! ? r2(((alvo.isoladas[i]! + alvo.bosques[i]!) / area[i]!) * 1e4) : 0,
    realizadasUnidadesPor10k: area[i]! ? r2(((real.isoladas[i]! + real.bosques[i]!) / area[i]!) * 1e4) : 0,
  }))
}

// ---- how many glyphs move / are added / are no longer accepted between two plans -----------------------------------------------------------
function comparar(velho: PlanoDistribuicao, novo: PlanoDistribuicao, faixa?: (g: GlifoDistribuido, d: PlanoDistribuicao) => boolean) {
  const pesoDe = (d: PlanoDistribuicao) => (g: GlifoDistribuido) => {
    const j = d.campos.janela
    const i = Math.floor((g.x - j.x0) / j.passo)
    const jj = Math.floor((g.y - j.y0) / j.passo)
    return i < 0 || jj < 0 || i >= j.nx || jj >= j.ny ? 0 : d.campos.wA[jj * j.nx + i]!
  }
  const a = velho.glifos.filter((g) => !faixa || faixa(g, velho))
  const b = novo.glifos.filter((g) => !faixa || faixa(g, novo))
  void pesoDe
  const pares: { i: number; k: number; dist: number }[] = []
  a.forEach((g, i) => b.forEach((h, k) => { if (g.camada === h.camada) { const dist = Math.hypot(g.x - h.x, g.y - h.y); if (dist <= 40) pares.push({ i, k, dist }) } }))
  pares.sort((p, q) => p.dist - q.dist)
  const ua = new Set<number>()
  const ub = new Set<number>()
  let iguais = 0
  let deslocados = 0
  let somaDesloc = 0
  for (const p of pares) {
    if (ua.has(p.i) || ub.has(p.k)) continue
    ua.add(p.i)
    ub.add(p.k)
    if (p.dist < 0.5 && a[p.i]!.tipo === b[p.k]!.tipo) iguais++
    else { deslocados++; somaDesloc += p.dist }
  }
  return { antes: a.length, depois: b.length, iguais, deslocados, deslocamentoMedioPx: deslocados ? r1(somaDesloc / deslocados) : 0, adicionados: b.length - ub.size, deixaramDeSerAceitos: a.length - ua.size }
}

// ---- stress seeds: plan only, over the seed's own terrain ---------------------------------------------------------------------------------
export function planejarSemente(seed: number, quem: Id): { dist: PlanoDistribuicao; relevo: readonly SimboloRelevo[] } {
  const { elevacao, ruido } = criarGeografia(mulberry32(seed), MAP_W, MAP_H, 'v3')
  const at = (x: number, y: number) => elevacao(Math.min(MAP_W - 1, Math.max(0, x)), Math.min(MAP_H - 1, Math.max(0, y)))
  const hidro = hidroAtiva('alta')
  const obst = criarObstaculos(hidro.lagos.map((l) => lagoPoligono(l, MAP_W, MAP_H)), [...tracarRios({ W: MAP_W, H: MAP_H, at, noise: ruido }, hidro.substituidos).map((r) => r.pts), ...hidro.rios.map((r) => rioPontos(r, MAP_W, MAP_H, at))])
  const ativos = ativosDoEstado({ terrasen: 'AB', adarlan: 'A2d' + quem.slice(1).toLowerCase() }, { vetor: true })
  const zonas = aplicarPaletas(biomasJson.zonas as never[], ativos) as never[]
  const field = buildField(MAP_W, MAP_H, ruido, zonas)
  const terrasen = ativos.filter((a) => a.bioma.id !== 'adarlan')
  const relevoPadrao = (ex: string) => relevoDeAmbosOsModos(MAP_W, MAP_H, seed, 'v3', 'alta', { ativos: terrasen }, ex)
  const r = planejarBiomas(ativos, { W: MAP_W, H: MAP_H, at, noise: ruido, obst, field, zonas, relevoPadrao })
  const ad = r.planos.find((p: PlanoDeBioma) => p.ativo.bioma.id === 'adarlan')!
  return { dist: (ad.plano as unknown as { distribuicao: PlanoDistribuicao }).distribuicao, relevo: relevoPadrao('adarlan') }
}

/** Plans a proposal directly (no registry), with an explicit relief policy: used for the sensitivity of the avoidance. */
export function planejarComPolitica(seed: number, id: IdDistribuicao, politica: PoliticaDeRelevo): PlanoDistribuicao {
  const { elevacao, ruido } = criarGeografia(mulberry32(seed), MAP_W, MAP_H, 'v3')
  const at = (x: number, y: number) => elevacao(Math.min(MAP_W - 1, Math.max(0, x)), Math.min(MAP_H - 1, Math.max(0, y)))
  const hidro = hidroAtiva('alta')
  const obst = criarObstaculos(hidro.lagos.map((l) => lagoPoligono(l, MAP_W, MAP_H)), [...tracarRios({ W: MAP_W, H: MAP_H, at, noise: ruido }, hidro.substituidos).map((r) => r.pts), ...hidro.rios.map((r) => rioPontos(r, MAP_W, MAP_H, at))])
  const terrasen = ativosDoEstado({ terrasen: 'AB' }, { vetor: true })
  const zonas = aplicarPaletas(biomasJson.zonas as never[], terrasen) as never[]
  const field = buildField(MAP_W, MAP_H, ruido, zonas)
  const r = planejarBiomas(terrasen, { W: MAP_W, H: MAP_H, at, noise: ruido, obst, field, zonas })
  const relevo = relevoDeAmbosOsModos(MAP_W, MAP_H, seed, 'v3', 'alta', { ativos: terrasen }, 'adarlan')
  const peso = criarPeso(field, zonas, ZONAS_ADARLAN)
  return planejarDistribuicao({ W: MAP_W, H: MAP_H, at, noise: ruido, obst, field, zonas, peso, ocupacao: r.ocupacao }, id, undefined, relevo, politica)
}

// ---- sheet helpers ------------------------------------------------------------------------------------------------------------------------
const chave = (s: SimboloRelevo) => `${s.tipo}|${s.x}|${s.y}|${s.tam}`

function grafico(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, series: { nome: string; cor: string; v: number[]; tracejado?: boolean }[], titulo: string) {
  c.fillStyle = '#2a211a'
  c.fillRect(x, y, w, h)
  legenda(c, titulo, x + 12, y + 22, TEXTO, 14)
  const max = Math.max(0.01, ...series.flatMap((s) => s.v)) * 1.1
  const n = series[0]!.v.length
  const px = (i: number) => x + 50 + (i / (n - 1)) * (w - 80)
  const py = (v: number) => y + h - 36 - (v / max) * (h - 80)
  c.strokeStyle = '#5a4a3a'
  c.lineWidth = 1
  c.strokeRect(x + 50, y + 40, w - 80, h - 76)
  for (const s of series) {
    c.strokeStyle = s.cor
    c.lineWidth = 2
    c.setLineDash(s.tracejado ? [6, 4] : [])
    c.beginPath()
    s.v.forEach((v, i) => (i === 0 ? c.moveTo(px(i), py(v)) : c.lineTo(px(i), py(v))))
    c.stroke()
  }
  c.setLineDash([])
  c.fillStyle = SUAVE
  c.font = '11px sans-serif'
  BINS.slice(0, -1).forEach((b, i) => c.fillText(String(b), px(i) - 8, y + h - 18))
  c.fillText('peso de Adarlan →', x + w / 2 - 40, y + h - 4)
  let lx = x + 60
  for (const s of series) {
    c.fillStyle = s.cor
    c.fillRect(lx, y + 28, 14, 4)
    legenda(c, s.nome, lx + 18, y + 34, SUAVE, 12)
    lx += 140
  }
}

/** Calibration of the visual-extent model: radial reach of the real ink (alpha above the same threshold) per glyph kind. */
export function calibrar() {
  const alvo = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(p * v.length))]!
  const saida: Record<string, unknown> = {}
  for (const modo of ['cor', 'sepia'] as ModoDesenho[]) {
    const por: Record<string, number[]> = { isoladas: [], rasteiras: [], juncos: [], bosques: [] }
    const tipos: Record<string, string[]> = { isoladas: ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular'], rasteiras: ['rasteira'], juncos: ['junco'], bosques: ['bosque'] }
    const tams: Record<string, [number, number]> = { isoladas: [6, 12.6], rasteiras: [7, 10], juncos: [7, 10], bosques: [8, 10.5] }
    for (const camada of Object.keys(por)) {
      for (const tipo of tipos[camada]!) for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) {
        const tam = tams[camada]![0] + ((tams[camada]![1] - tams[camada]![0]) * a) / 5
        const g = { x: 500, y: 500, tipo, tam, neve: false, rot: 0, v: b / 5, camada, raio: 0 } as GlifoDistribuido
        const m = mascara((c) => desenharGlifo(c, g, 'P3', modo), g.x, g.y)
        const membros = camada === 'bosques' ? estruturaBosque(g.tam, g.v) : null
        for (let i = 0; i < m.length; i++) {
          if (!m[i]) continue
          const px = (i % N_TINTA) - N_TINTA / 2 + g.x + 0.5
          const py = Math.floor(i / N_TINTA) - N_TINTA / 2 + g.y + 0.5
          if (membros) por[camada]!.push(Math.min(...membros.map((q) => Math.hypot(px - (g.x + q.x), py - (g.y + q.y)) / q.s)))
          else por[camada]!.push(Math.hypot(px - g.x, py - g.y) / tam)
        }
      }
    }
    saida[modo] = Object.fromEntries(Object.entries(por).map(([k, v]) => [k, { p50: r2(alvo(v, 0.5)), p90: r2(alvo(v, 0.9)), p95: r2(alvo(v, 0.95)), p99: r2(alvo(v, 0.99)), max: r2(Math.max(...v)) }]))
  }
  return saida
}

export async function gerar(): Promise<{ imagens: Record<string, string>; dados: unknown; relevoSemente11: readonly SimboloRelevo[] }> {
  const imagens: Record<string, string> = {}
  const dados: Record<string, unknown> = {}
  const modos: ModoDesenho[] = ['cor', 'sepia']
  const nomeModo = (m: ModoDesenho) => (m === 'cor' ? 'colorido' : 'sépia')
  const sufixo = (m: ModoDesenho) => (m === 'cor' ? 'cor' : 'sepia')
  const IDS: Id[] = ['D3o', 'D3', 'D3a', 'D3r']

  const t0 = performance.now()
  const R: Record<ModoDesenho, Record<string, Render>> = { cor: {}, sepia: {} }
  for (const modo of modos) for (const q of ['off', ...IDS] as const) R[modo][q] = render(modo, q)
  dados.tempoDeRenderMs = Math.round(performance.now() - t0)

  // ---- the relief observation: does the lazy probe reproduce what the real renders drew, in both modes? ----
  const ativosT = ativosDoEstado({ terrasen: 'AB' }, { vetor: true })
  const tp0 = performance.now()
  const UNIAO = relevoDeAmbosOsModos(W, H, SEMENTE_CANONICA, 'v3', 'alta', { ativos: ativosT }, 'adarlan')
  const tSondagem = Math.round(performance.now() - tp0)
  const chavesUniao = new Set(UNIAO.map(chave))
  const sondagem: Record<string, unknown> = { simbolosNaUniao: UNIAO.length, tempoDeUmaSondagemMs: tSondagem }
  for (const modo of modos) {
    const reais = R[modo].D3r!.padrao.filter((s) => s.tipo === 'montanha' || s.tipo === 'colina')
    sondagem[`relevoReal_${modo}`] = reais.length
    sondagem[`todoRelevoRealEstaNaSondagem_${modo}`] = reais.every((s) => chavesUniao.has(chave(s)))
  }
  const reaisCor = new Set(R.cor.D3r!.padrao.filter((s) => s.tipo === 'montanha' || s.tipo === 'colina').map(chave))
  const reaisSepia = new Set(R.sepia.D3r!.padrao.filter((s) => s.tipo === 'montanha' || s.tipo === 'colina').map(chave))
  sondagem.uniaoIgualAosDoisModos = UNIAO.length === new Set([...reaisCor, ...reaisSepia]).size && [...UNIAO].every((s) => reaisCor.has(chave(s)) || reaisSepia.has(chave(s)))
  sondagem.relevoSoNoColorido = [...reaisCor].filter((k) => !reaisSepia.has(k)).length
  sondagem.relevoSoNoSepia = [...reaisSepia].filter((k) => !reaisCor.has(k)).length
  dados.sondagemDoRelevo = sondagem

  // ---- metrics per proposal and mode ----
  const MET: Record<string, Record<string, ReturnType<typeof metricas>>> = { cor: {}, sepia: {} }
  const COL: Record<string, Record<string, ReturnType<typeof colisoes>>> = { cor: {}, sepia: {} }
  const COL_OUTRO: Record<string, Record<string, ReturnType<typeof colisoes>>> = { cor: {}, sepia: {} }
  const ALN: Record<string, ReturnType<typeof alinhamento>> = {}
  const ECO: Record<string, ReturnType<typeof perfilEcotono>> = {}
  for (const modo of modos) {
    for (const id of IDS) {
      const r = R[modo][id]!
      MET[modo]![id] = metricas(r)
      const proprio = r.padrao.filter((s) => s.tipo === 'montanha' || s.tipo === 'colina') as SimboloRelevo[]
      COL[modo]![id] = colisoes(r.dist!.glifos, proprio, modo)
      // against the relief of the OTHER mode (what a shared plan must also avoid)
      const outro = R[modo === 'cor' ? 'sepia' : 'cor'][id]!.padrao.filter((s) => s.tipo === 'montanha' || s.tipo === 'colina') as SimboloRelevo[]
      COL_OUTRO[modo]![id] = colisoes(r.dist!.glifos, outro, modo)
    }
  }
  for (const id of IDS) {
    ALN[id] = alinhamento(R.cor[id]!.dist!)
    ECO[id] = perfilEcotono(R.cor[id]!.dist!)
  }
  const planoCor = (id: string) => R.cor[id]!.dist!
  const borda = (g: GlifoDistribuido, d: PlanoDistribuicao) => {
    const j = d.campos.janela
    const i = Math.floor((g.x - j.x0) / j.passo)
    const jj = Math.floor((g.y - j.y0) / j.passo)
    return i >= 0 && jj >= 0 && i < j.nx && jj < j.ny && d.campos.wA[jj * j.nx + i]! < 0.65
  }
  dados.mudancas = {
    'D3o→D3 (atenuação original → refinada), plano inteiro': comparar(planoCor('D3o'), planoCor('D3')),
    'D3o→D3 só no ecótono (peso < 0,65)': comparar(planoCor('D3o'), planoCor('D3'), borda),
    'D3o→D3r, plano inteiro': comparar(planoCor('D3o'), planoCor('D3r')),
    'D3o→D3r só no ecótono (peso < 0,65)': comparar(planoCor('D3o'), planoCor('D3r'), borda),
    'D3→D3a, plano inteiro': comparar(planoCor('D3'), planoCor('D3a')),
    'D3a→D3r, plano inteiro': comparar(planoCor('D3a'), planoCor('D3r')),
    'D3→D3r, plano inteiro': comparar(planoCor('D3'), planoCor('D3r')),
  }
  dados.porProposta = Object.fromEntries(
    IDS.map((id) => [
      id,
      {
        planoIgualNosDoisModos: JSON.stringify(R.cor[id]!.dist!.glifos) === JSON.stringify(R.sepia[id]!.dist!.glifos),
        relevoConsiderado: R.cor[id]!.dist!.relevo,
        relatorio: Object.fromEntries(Object.entries(R.cor[id]!.dist!.relatorio).map(([k, v]) => [k, { alvo: v.alvo, colocados: v.colocados, deficit: v.deficit, candidatosValidos: v.candidatosValidos, esgotada: v.esgotada, recusasPorRelevo: v.recusasPorRelevo, recusasPorPrimeiroMotivo: v.recusas.porPrimeiroMotivo }])),
        cor: { ...MET.cor![id]!.resumo, colisoes: { ...COL.cor![id]!, pares: undefined }, colisoesContraRelevoDoOutroModo: { ...COL_OUTRO.cor![id]!, pares: undefined } },
        sepia: { ...MET.sepia![id]!.resumo, colisoes: { ...COL.sepia![id]!, pares: undefined }, colisoesContraRelevoDoOutroModo: { ...COL_OUTRO.sepia![id]!, pares: undefined } },
        alinhamentoRiparioEEcotono: { alinhamento: { ...ALN[id]!, arestas: undefined }, perfilEcotono: ECO[id] },
        solo: solo(R.cor[id]!.dist!, R.cor.D3!.dist!),
        vaziosPorRelevo: (() => {
          const c = R.cor[id]!.dist!.campos
          let cel = 0
          let base = 0
          for (let k = 0; k < c.relevoBloqueia.length; k++) {
            if (c.terra[k] && c.wA[k]! >= 0.12 && c.wT[k]! < 0.12) base++
            if (c.relevoBloqueia[k]) cel++
          }
          return { celulasExcluidas: cel, areaPx2: cel * c.janela.passo ** 2, pctDaPegada: base ? r2((cel / base) * 100) : 0 }
        })(),
      },
    ]),
  )

  // ---- stress seeds (plan only) ----
  const ts0 = performance.now()
  const sementes: Record<string, unknown> = {}
  const mapasDePontos: { seed: number; d3: PlanoDistribuicao; d3r: PlanoDistribuicao }[] = []
  for (const seed of [SEMENTE_CANONICA, ...ESTRESSE]) {
    const o = seed === SEMENTE_CANONICA ? { dist: planoCor('D3o'), relevo: UNIAO } : planejarSemente(seed, 'D3o')
    const a = seed === SEMENTE_CANONICA ? { dist: planoCor('D3'), relevo: UNIAO } : planejarSemente(seed, 'D3')
    const rr = seed === SEMENTE_CANONICA ? { dist: planoCor('D3r'), relevo: UNIAO } : planejarSemente(seed, 'D3r')
    const rel = rr.relevo
    const linhas: Record<string, unknown> = {}
    for (const [nome, p] of [['D3o', o.dist], ['D3', a.dist], ['D3r', rr.dist]] as const) {
      const c = colisoes(p.glifos, rel, 'cor')
      linhas[nome] = {
        glifos: p.glifos.length,
        metas: Object.fromEntries(Object.entries(p.relatorio).filter(([k]) => k !== 'colinas').map(([k, v]) => [k, `${v.colocados}/${v.alvo}${v.deficit ? ` (déficit ${v.deficit})` : ''}`])),
        recusasPorRelevo: Object.values(p.relatorio).reduce((s, v) => s + v.recusasPorRelevo, 0),
        colisoesContraORelevoDosDoisModos: { paresPorCaixa: c.paresPorCaixa, efetivas: c.efetivas, leves: c.leves, soCaixa: c.soCaixa },
        alinhamento: { ...alinhamento(p), arestas: undefined },
      }
    }
    sementes[seed === SEMENTE_CANONICA ? '11 (canônica)' : String(seed) + ' (estresse)'] = {
      relevoNaUniao: rel.length,
      ...linhas,
      mudancas: {
        'D3o→D3 ecótono': comparar(o.dist, a.dist, borda),
        'D3o→D3r ecótono': comparar(o.dist, rr.dist, borda),
        'D3→D3r plano inteiro': comparar(a.dist, rr.dist),
      },
    }
    mapasDePontos.push({ seed, d3: a.dist, d3r: rr.dist })
  }
  dados.sementes = sementes
  // ---- sensitivity of the relief avoidance: how strict must it be? (canonical seed, D3r) ----
  {
    const politicas: { nome: string; p: PoliticaDeRelevo }[] = [
      { nome: 'estrita (folga 2 px, casco inteiro) = a usada na D3r', p: { folga: 2, escalaDoCasco: 1 } },
      { nome: 'folga 2 px, casco a 85%', p: { folga: 2, escalaDoCasco: 0.85 } },
      { nome: 'folga 2 px, casco a 70%', p: { folga: 2, escalaDoCasco: 0.7 } },
      { nome: 'folga 0 px, casco a 70%', p: { folga: 0, escalaDoCasco: 0.7 } },
    ]
    const proprio = (m: ModoDesenho) => R[m].D3r!.padrao.filter((q) => q.tipo === 'montanha' || q.tipo === 'colina') as SimboloRelevo[]
    const linhas: unknown[] = []
    for (const { nome, p } of politicas) {
      const pl = planejarComPolitica(SEMENTE_CANONICA, 'D3r', p)
      const so = solo(pl, planoCor('D3'))
      const cc = colisoes(pl.glifos, proprio('cor'), 'cor')
      const cs = colisoes(pl.glifos, proprio('sepia'), 'sepia')
      linhas.push({
        politica: nome,
        igualAoPlanoDaD3r: JSON.stringify(pl.glifos) === JSON.stringify(planoCor('D3r').glifos),
        metas: Object.fromEntries(Object.entries(pl.relatorio).filter(([k]) => k !== 'colinas').map(([k, v]) => [k, `${v.colocados}/${v.alvo}`])),
        solo: so,
        colisoes: { cor: { efetivas: cc.efetivas, leves: cc.leves, soCaixa: cc.soCaixa }, sepia: { efetivas: cs.efetivas, leves: cs.leves, soCaixa: cs.soCaixa } },
      })
    }
    dados.sensibilidadeDaPolitica = linhas
  }
  dados.tempoDasSementesMs = Math.round(performance.now() - ts0)

  // ---- crop of the southern mountains: window with most mountains near new glyphs ----
  const montanhas = UNIAO.filter((s) => s.tipo === 'montanha')
  const todosGlifos = IDS.flatMap((id) => planoCor(id).glifos)
  let CROP_S = { x: 1460, y: 760, w: 440, h: 340 }
  {
    let melhor = -1
    for (let y = 560; y <= 1300; y += 30) for (let x = 1380; x <= 2000; x += 30) {
      const nm = montanhas.filter((s) => s.x > x && s.x < x + 440 && s.y > y && s.y < y + 340).length
      const ng = todosGlifos.filter((g) => g.x > x && g.x < x + 440 && g.y > y && g.y < y + 340).length
      const sc = nm >= 3 ? nm + 2 * ng : 0
      if (sc > melhor) { melhor = sc; CROP_S = { x, y, w: 440, h: 340 } }
    }
  }
  dados.recorteDasMontanhasAoSul = CROP_S

  // ---- sheets, both modes ----
  const COLS = 4
  for (const modo of modos) {
    const rot = nomeModo(modo)
    const suf = sufixo(modo)
    // 1. original × refined, four columns
    {
      const z = 0.8
      const cw = Math.round(CROP.w * z)
      const ch = Math.round(CROP.h * z)
      const { cv, c } = folha(`1 · D3 original × D3 refinada (e as candidatas) · ${rot}`, 'mesma escala (0,8×), mesmo enquadramento e semente 11; Terrasen igual em todos · controles: D3o e D3 · candidatas: D3a e D3r', cw * COLS + M * (COLS + 1), ch + 140)
      for (let i = 0; i < COLS; i++) {
        const id = IDS[i]!
        const x = M + i * (cw + M)
        legenda(c, ROTULO[id]!, x, 90, COR_ID[id]!, 15)
        c.drawImage(await pintar(R[modo][id]!, CROP, z), x, 100)
        const m = MET[modo]![id]!.resumo
        legenda(c, `${m.glifosTotais} glifos · ${m.arvoresEfetivas} árvores efetivas · aberto natural ${m.abertoNaturalPct}% · colisões efetivas ${COL[modo]![id]!.efetivas}`, x, 100 + ch + 22, SUAVE, 13)
      }
      imagens[`1-d3-original-x-refinada-${suf}.jpg`] = jpg(cv)
    }
    // 2. scales
    {
      const escalas = [1, 0.5, 0.35, 0.25]
      const cols = ['D3', 'D3r'] as const
      const altura = escalas.reduce((s, z) => s + Math.round(CROP.h * z) + 40, 0)
      const { cv, c } = folha(`2 · Escalas reais: D3 (P3.2) × D3r (candidata) · ${rot}`, 'linhas: 1×, 0,5×, 0,35×, 0,25× · mesmo recorte e semente', CROP.w * 2 + M * 3, altura + 100)
      let y = 96
      for (const z of escalas) {
        for (let i = 0; i < 2; i++) {
          const x = M + i * (CROP.w + M)
          legenda(c, `${z}× · ${ROTULO[cols[i]!]}`, x, y + 12, COR_ID[cols[i]!]!, 14)
          c.drawImage(await pintar(R[modo][cols[i]!]!, CROP, z), x, y + 20)
        }
        y += Math.round(CROP.h * z) + 40
      }
      imagens[`2-escalas-d3-d3r-${suf}.jpg`] = jpg(cv)
    }
    // 3. north transition, enlarged, with target × realised
    {
      const z = 1.25
      const cw = Math.round(CROP_N.w * z)
      const ch = Math.round(CROP_N.h * z)
      const tres = ['D3o', 'D3', 'D3r'] as const
      const { cv, c } = folha(`3 · Transição norte ampliada (1,25×) · ${rot}`, 'D3 original × D3 refinada × D3r · gráfico: densidade-alvo (tracejado) × realizada (contínuo) por peso de Adarlan, plano inteiro', cw * 3 + M * 4, ch + 420)
      for (let i = 0; i < 3; i++) {
        const x = M + i * (cw + M)
        legenda(c, ROTULO[tres[i]!]!, x, 90, COR_ID[tres[i]!]!, 15)
        c.drawImage(await pintar(R[modo][tres[i]!]!, CROP_N, z), x, 100)
      }
      grafico(
        c, M, ch + 120, cw * 3 + M * 2, 290,
        tres.flatMap((id) => [
          { nome: `${id} realizada`, cor: COR_ID[id]!, v: ECO[id]!.map((b) => b.realizadasUnidadesPor10k) },
          { nome: `${id} alvo`, cor: COR_ID[id]!, v: ECO[id]!.map((b) => b.alvoUnidadesPor10k), tracejado: true },
        ]),
        'unidades (árvores isoladas + bosques) por 10⁴ px² de terra plantável, por faixa de peso',
      )
      imagens[`3-transicao-norte-${suf}.jpg`] = jpg(cv)
    }
    // 4. southern mountains, enlarged, clean + diagnostic overlay
    {
      const z = 2
      const cw = CROP_S.w * z
      const ch = CROP_S.h * z
      const ids2 = ['D3', 'D3r'] as const
      const { cv, c } = folha(`4 · Montanhas ao sul, ampliado (2×) · ${rot}`, 'linha 1: composição · linha 2: relevo preservado (vermelho), contorno real dos glifos (azul, o mesmo usado no planejamento), colisão efetiva pela tinta (magenta), só-caixa (amarelo)', cw * 2 + M * 3, ch * 2 + 190)
      const relevoLocal = (modo === 'cor' ? R.cor : R.sepia).D3!.padrao.filter((s) => (s.tipo === 'montanha' || s.tipo === 'colina') && s.x > CROP_S.x - 60 && s.x < CROP_S.x + CROP_S.w + 60 && s.y > CROP_S.y - 60 && s.y < CROP_S.y + CROP_S.h + 60) as SimboloRelevo[]
      for (let i = 0; i < 2; i++) {
        const id = ids2[i]!
        const x = M + i * (cw + M)
        legenda(c, ROTULO[id]!, x, 90, COR_ID[id]!, 15)
        c.drawImage(await pintar(R[modo][id]!, CROP_S, z), x, 100)
        c.drawImage(await pintar(R[modo][id]!, CROP_S, z), x, 120 + ch)
        c.save()
        c.beginPath()
        c.rect(x, 120 + ch, cw, ch)
        c.clip()
        c.translate(x - CROP_S.x * z, 120 + ch - CROP_S.y * z)
        c.scale(z, z)
        c.lineWidth = 1 / z
        c.strokeStyle = '#ff4d4d'
        c.fillStyle = 'rgba(255,77,77,0.25)'
        for (const s of relevoLocal) {
          c.beginPath()
          if (s.tipo === 'montanha') { c.moveTo(s.x - s.tam, s.y); c.lineTo(s.x - s.tam * 0.1, s.y - s.tam * 1.35); c.lineTo(s.x + s.tam, s.y); c.closePath(); c.fill() }
          else c.arc(s.x, s.y, s.tam, Math.PI * 1.1, Math.PI * 1.9)
          c.stroke()
        }
        c.strokeStyle = '#6aa9ff'
        for (const g of R[modo][id]!.dist!.glifos) { const h = cascoDoGlifo(g); c.beginPath(); h.forEach(([hx, hy], i) => (i === 0 ? c.moveTo(g.x + hx, g.y + hy) : c.lineTo(g.x + hx, g.y + hy))); c.closePath(); c.stroke() }
        for (const p of COL[modo]![id]!.pares) {
          if (p.gx < CROP_S.x || p.gx > CROP_S.x + CROP_S.w || p.gy < CROP_S.y || p.gy > CROP_S.y + CROP_S.h) continue
          c.strokeStyle = p.classe === 'efetiva' ? '#ff3dd0' : p.classe === 'leve' ? '#ff9ae6' : '#ffd84a'
          c.lineWidth = 1.4 / z
          c.beginPath(); c.moveTo(p.gx, p.gy); c.lineTo(p.rx, p.ry); c.stroke()
        }
        c.restore()
        const cc = COL[modo]![id]!
        legenda(c, `neste recorte e no mapa todo: ${cc.efetivas} colisões efetivas, ${cc.leves} leves, ${cc.soCaixa} só-caixa`, x, 120 + ch * 2 + 20, SUAVE, 13)
      }
      imagens[`4-montanhas-ao-sul-${suf}.jpg`] = jpg(cv)
    }
    // 5. remaining collisions, bbox × ink, Adarlan crop
    {
      const tres = ['D3', 'D3a', 'D3r'] as const
      const z = 1
      const { cv, c } = folha(`5 · Diagnóstico das colisões remanescentes · ${rot}`, 'caixa conservadora (amarelo) × tinta efetiva (magenta ≥ 8 px²) × contato leve (rosa, 1 a 7 px²); relevo do próprio modo em vermelho', CROP.w * 3 + M * 4, CROP.h + 170)
      for (let i = 0; i < 3; i++) {
        const id = tres[i]!
        const x = M + i * (CROP.w + M)
        legenda(c, ROTULO[id]!, x, 90, COR_ID[id]!, 15)
        c.drawImage(await pintar(R[modo][id]!, CROP, z), x, 100)
        c.save()
        c.beginPath()
        c.rect(x, 100, CROP.w, CROP.h)
        c.clip()
        c.translate(x - CROP.x, 100 - CROP.y)
        for (const p of COL[modo]![id]!.pares) {
          c.lineWidth = p.classe === 'efetiva' ? 3 : 1.5
          c.strokeStyle = p.classe === 'efetiva' ? '#ff3dd0' : p.classe === 'leve' ? '#ff9ae6' : '#ffd84a'
          c.beginPath()
          c.arc(p.gx, p.gy, p.classe === 'efetiva' ? 15 : 10, 0, Math.PI * 2)
          c.stroke()
        }
        c.restore()
        const cc = COL[modo]![id]!
        legenda(c, `${cc.paresPorCaixa} pares por caixa · ${cc.efetivas} efetivas · ${cc.leves} leves · ${cc.soCaixa} só-caixa`, x, 100 + CROP.h + 22, TEXTO, 14)
        const o = COL_OUTRO[modo]![id]!
        legenda(c, `contra o relevo do outro modo: ${o.efetivas} efetivas · ${o.leves} leves`, x, 100 + CROP.h + 42, SUAVE, 13)
      }
      imagens[`5-colisoes-remanescentes-${suf}.jpg`] = jpg(cv)
    }
    // 6. continental map: off × D3r (Adarlan's identity next to Terrasen)
    {
      const z = 0.58
      const cw = Math.round(W * z)
      const ch = Math.round(H * z)
      const { cv, c } = folha(`6 · Mapa continental completo (0,58×): Adarlan desligado × D3r · ${rot}`, 'Terrasen ao norte-oeste, Adarlan ao leste/centro; mesma semente e mesmo enquadramento', cw * 2 + M * 3, ch + 130)
      legenda(c, NOME.off, M, 90)
      c.drawImage(await pintar(R[modo].off!, { x: 0, y: 0, w: W, h: H }, z), M, 100)
      legenda(c, ROTULO.D3r!, M * 2 + cw, 90, COR_ID.D3r!)
      c.drawImage(await pintar(R[modo].D3r!, { x: 0, y: 0, w: W, h: H }, z), M * 2 + cw, 100)
      imagens[`6-mapa-continental-d3r-${suf}.jpg`] = jpg(cv)
      // and the control D3 at full-map scale, for the direct comparison of identity
      const { cv: cv2, c: c2 } = folha(`6b · Mapa continental completo (0,58×): D3 (P3.2) × D3r · ${rot}`, 'mesma semente e mesmo enquadramento', cw * 2 + M * 3, ch + 130)
      legenda(c2, ROTULO.D3!, M, 90, COR_ID.D3!)
      c2.drawImage(await pintar(R[modo].D3!, { x: 0, y: 0, w: W, h: H }, z), M, 100)
      legenda(c2, ROTULO.D3r!, M * 2 + cw, 90, COR_ID.D3r!)
      c2.drawImage(await pintar(R[modo].D3r!, { x: 0, y: 0, w: W, h: H }, z), M * 2 + cw, 100)
      imagens[`6b-mapa-continental-d3-x-d3r-${suf}.jpg`] = jpg(cv2)
    }
    // 7. riparian alignment: D3 × D3a × D3r near the river, with the chains
    {
      const z = 1.4
      const cw = Math.round(CROP_R.w * z)
      const ch = Math.round(CROP_R.h * z)
      const tres = ['D3', 'D3a', 'D3r'] as const
      const { cv, c } = folha(`7 · Vegetação ripária e alinhamento (1,4×) · ${rot}`, 'linha 2: cadeias de glifos a até 48 px (linhas) · métricas de alinhamento do plano inteiro', cw * 3 + M * 4, ch * 2 + 190)
      for (let i = 0; i < 3; i++) {
        const id = tres[i]!
        const x = M + i * (cw + M)
        legenda(c, ROTULO[id]!, x, 90, COR_ID[id]!, 15)
        c.drawImage(await pintar(R[modo][id]!, CROP_R, z), x, 100)
        c.drawImage(await pintar(R[modo][id]!, CROP_R, z), x, 120 + ch)
        c.save()
        c.beginPath()
        c.rect(x, 120 + ch, cw, ch)
        c.clip()
        c.translate(x - CROP_R.x * z, 120 + ch - CROP_R.y * z)
        c.scale(z, z)
        c.strokeStyle = '#fff3a0'
        c.lineWidth = 2 / z
        for (const [x1, y1, x2, y2] of ALN[id]!.arestas) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke() }
        c.restore()
        const a = ALN[id]!
        legenda(c, `ripários ${a.glifosRiparios} · alinhados ${Math.round(a.fracaoAlinhados * 100)}% · maior cadeia ${a.maiorComponente.glifos} glifos, ${a.maiorComponente.comprimentoPx} px, alongamento ${a.maiorComponente.alongamento}`, x, 120 + ch * 2 + 20, SUAVE, 12)
        legenda(c, `desvio da distância à água ${a.desvioDaDistanciaAgua} px · CV do vizinho mais próximo ${a.cvVizinhoMaisProximo}`, x, 120 + ch * 2 + 38, SUAVE, 12)
      }
      imagens[`7-vegetacao-riparia-${suf}.jpg`] = jpg(cv)
    }
    // 8. D2-style clearings in D3r
    {
      const z = 1
      const { cv, c } = folha(`8 · Clareiras na D3r (lógica da D2, mesmas metas) · ${rot}`, 'esquerda: D3a (sem clareiras) · centro: D3r · direita: D3r com o contorno nominal das clareiras (sem a oscilação do contorno real)', CROP.w * 3 + M * 4, CROP.h + 130)
      const trio = ['D3a', 'D3r', 'D3r'] as const
      for (let i = 0; i < 3; i++) {
        const x = M + i * (CROP.w + M)
        legenda(c, ROTULO[trio[i]!]!, x, 90, COR_ID[trio[i]!]!, 15)
        c.drawImage(await pintar(R[modo][trio[i]!]!, CROP, z), x, 100)
        if (i === 2) {
          c.save()
          c.translate(x - CROP.x, 100 - CROP.y)
          c.strokeStyle = 'rgba(255,240,170,0.95)'
          c.lineWidth = 1.6
          c.setLineDash([5, 4])
          for (const cl of R[modo].D3r!.dist!.campos.clareiras) { c.beginPath(); c.ellipse(cl.x, cl.y, cl.rx, cl.ry, cl.rot, 0, Math.PI * 2); c.stroke() }
          c.restore()
        }
      }
      imagens[`8-clareiras-d3r-${suf}.jpg`] = jpg(cv)
    }
  }
  // 9. stress seeds: where the glyphs are (dots), D3 vs D3r (colour-independent)
  {
    const z = 0.34
    const j0 = planoCor('D3').campos.janela
    const lw = j0.nx * j0.passo
    const lh = j0.ny * j0.passo
    const cw = Math.round(lw * z)
    const ch = Math.round(lh * z)
    const { cv, c } = folha('9 · Semente canônica (11) e sementes de estresse: onde ficam os glifos (D3 cinza × D3r colorido)', 'plano apenas (sem render): terreno próprio de cada semente; sombreado = peso de Adarlan; relevo de qualquer modo em vermelho', cw * mapasDePontos.length + M * (mapasDePontos.length + 1), ch + 130)
    for (let i = 0; i < mapasDePontos.length; i++) {
      const { seed, d3, d3r } = mapasDePontos[i]!
      const x = M + i * (cw + M)
      legenda(c, seed === SEMENTE_CANONICA ? 'semente 11 (canônica)' : `semente ${seed} (estresse)`, x, 90, seed === SEMENTE_CANONICA ? '#8fd3b0' : TEXTO, 15)
      c.fillStyle = '#2a211a'
      c.fillRect(x, 100, cw, ch)
      const cm = d3r.campos
      for (let jj = 0; jj < j0.ny; jj++) for (let ii = 0; ii < j0.nx; ii++) {
        const k = jj * j0.nx + ii
        if (!cm.terra[k]) continue
        c.fillStyle = `rgba(143,211,176,${0.06 + 0.3 * cm.wA[k]!})`
        c.fillRect(x + ii * j0.passo * z, 100 + jj * j0.passo * z, j0.passo * z + 0.6, j0.passo * z + 0.6)
        if (cm.relevoBloqueia[k]) { c.fillStyle = 'rgba(255,77,77,0.7)'; c.fillRect(x + ii * j0.passo * z, 100 + jj * j0.passo * z, j0.passo * z + 0.6, j0.passo * z + 0.6) }
      }
      for (const g of d3.glifos) { c.fillStyle = 'rgba(190,190,190,0.9)'; c.beginPath(); c.arc(x + (g.x - j0.x0) * z, 100 + (g.y - j0.y0) * z, g.camada === 'bosques' ? 4 : 3, 0, Math.PI * 2); c.fill() }
      for (const g of d3r.glifos) { c.strokeStyle = COR_ID.D3r!; c.lineWidth = 1.6; c.beginPath(); c.arc(x + (g.x - j0.x0) * z, 100 + (g.y - j0.y0) * z, g.camada === 'bosques' ? 5 : 3.6, 0, Math.PI * 2); c.stroke() }
    }
    imagens['9-sementes-canonica-e-estresse.jpg'] = jpg(cv)
  }
  void FUNDO
  void unidadesDe
  return { imagens, dados, relevoSemente11: UNIAO }
}
