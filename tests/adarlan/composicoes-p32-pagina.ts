/**
 * Page-side generator of the P3.2 EXPERIMENTAL COMPOSITIONS (Adarlan distribution proposals D1, D2, D3 and D3o).
 * Imported by tests/adarlan/composicoes-p32.mjs through the Vite dev server. It uses the REAL pipeline: renderTerrain with the
 * biome options of the app (vector layer on: ground + default relief in the raster, every biome's symbols in the SVG layer, drawn
 * here exactly as MapaView does), seed 11, geo v3, hydrography 'alta', Terrasen ON (A in colour, B in sepia), paper integration off.
 * Colour: ground A + M2 (`A2…`); sepia: ground S3 (`A3…`). Nothing is optimised and nothing is tuned to a synthetic number.
 */
import { renderTerrain } from '../../src/lib/terreno'
import { ativosDoEstado, type PlanoDeBioma, type SimboloPadrao } from '../../src/lib/biomas/registro'
import { desenharGlifo } from '../../src/lib/biomas/glifos'
import { GravadorSvg } from '../../src/lib/biomas/gravador-svg'
import { ordenarParaPintura, partesSvg } from '../../src/lib/biomas/camada-vetorial'
import { estruturaBosque } from '../../src/lib/biomas/adarlan/glifos-adarlan'
import { atenuacaoOriginal, atenuacaoRefinada, type GlifoDistribuido, type PlanoDistribuicao } from '../../src/lib/biomas/adarlan/distribuicao'
import { MOTIVOS } from '../../src/lib/biomas/aceitador'
import type { ModoDesenho } from '../../src/lib/biomas/tipos'
import planejamento from '../../docs/biomas/adarlan/p3/p3-1/planejamento.json'

export const W = 2400
export const H = 1680
export const CROP = { x: 1480, y: 300, w: 740, h: 760 }
export const FUNDO = '#211912'
export const TEXTO = '#f1e3c4'
export const SUAVE = '#b9a57f'
export const M = 18
export const ORCAMENTO = { caminhos: 30000, bytes: 4 * 1024 * 1024 }
export type Id = 'D1' | 'D2' | 'D3' | 'D3o' | 'D3a' | 'D3r'
const URL_DE: Record<Id, string> = { D1: 'd1', D2: 'd2', D3: 'd3', D3o: 'd3o', D3a: 'd3a', D3r: 'd3r' }
export const NOME: Record<Id | 'off' | 'chao', string> = { D3a: 'D3a · deriva do corredor + relevo', D3r: 'D3r · deriva + clareiras + relevo', D1: 'D1 · planícies abertas', D2: 'D2 · mosaico temperado', D3: 'D3 · corredores fluviais (atenuação refinada)', D3o: 'D3 · atenuação original (comparação)', off: 'Adarlan desligado (mapa padrão)', chao: 'só o chão aprovado (P1, sem símbolos)' }

export interface Render {
  modo: ModoDesenho
  cv: HTMLCanvasElement
  planos: PlanoDeBioma[]
  padrao: SimboloPadrao[]
  /** Painting-order markup of every vector symbol (Terrasen + Adarlan) and the same split by biome. */
  partes: string[]
  porBioma: Record<string, { caminhos: number; bytes: number; simbolos: number }>
  dist?: PlanoDistribuicao
}

const enc = new TextEncoder()

/** Counts the SVG paths of a symbol exactly as the vector layer would write them. */
export function custoDe(planos: PlanoDeBioma[], modo: ModoDesenho) {
  const porBioma: Render['porBioma'] = {}
  for (const p of planos) {
    if (!p.ativo.bioma.vetorial(p.ativo.config)) continue
    const estilo = p.ativo.bioma.estilo(modo, p.ativo.config)
    let caminhos = 0
    let bytes = 0
    for (const g of p.plano.glifos) {
      const gr = new GravadorSvg()
      desenharGlifo(gr as unknown as CanvasRenderingContext2D, g, estilo, modo)
      caminhos += gr.elementos.length
      bytes += enc.encode(`<g data-i="0" data-x="${g.x.toFixed(1)}" data-y="${g.y.toFixed(1)}">${gr.elementos.join('')}</g>`).length
    }
    porBioma[p.ativo.bioma.id] = { caminhos, bytes, simbolos: p.plano.glifos.length }
  }
  return porBioma
}

export function render(modo: ModoDesenho, quem: Id | 'off' | 'chao'): Render {
  const solo = modo === 'cor' ? 'A2' : 'A3'
  const adarlan = quem === 'off' ? undefined : quem === 'chao' ? solo : solo + URL_DE[quem]
  const ativos = ativosDoEstado({ terrasen: 'AB', adarlan }, { vetor: true })
  let planos: PlanoDeBioma[] = []
  let padrao: SimboloPadrao[] = []
  const cv = renderTerrain(W, H, 11, modo === 'cor' ? 'colorido' : 'classico', 'v3', 'alta', {
    ativos,
    aoPlanejar: (p) => (planos = p),
    aoPlanejarPadrao: (it) => (padrao = it),
  })
  const simbolos = ordenarParaPintura(planos, modo)
  const partes = partesSvg(simbolos, modo, W, H, 0)
  const ad = planos.find((p) => p.ativo.bioma.id === 'adarlan')
  return { modo, cv, planos, padrao, partes, porBioma: custoDe(planos, modo), dist: (ad?.plano as unknown as { distribuicao?: PlanoDistribuicao } | undefined)?.distribuicao }
}

export async function svgParaCanvas(svg: string, w: number, h: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  const img = new Image()
  img.src = url
  await img.decode()
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  c.getContext('2d')!.drawImage(img, 0, 0, w, h)
  URL.revokeObjectURL(url)
  return c
}

/** The map window `crop` at scale `z`: ground raster + the vector symbols, as the app composes them. */
export async function pintar(r: Render, crop: { x: number; y: number; w: number; h: number }, z: number): Promise<HTMLCanvasElement> {
  const w = Math.round(crop.w * z)
  const h = Math.round(crop.h * z)
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const c = out.getContext('2d')!
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  c.drawImage(r.cv, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${crop.x} ${crop.y} ${crop.w} ${crop.h}">${r.partes.join('')}</svg>`
  c.drawImage(await svgParaCanvas(svg, w, h), 0, 0)
  return out
}

export function folha(titulo: string, sub: string, w: number, h: number) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const c = cv.getContext('2d')!
  c.fillStyle = FUNDO
  c.fillRect(0, 0, w, h)
  c.fillStyle = TEXTO
  c.font = '600 26px sans-serif'
  c.fillText(titulo, M, 36)
  c.fillStyle = SUAVE
  c.font = '15px sans-serif'
  c.fillText(sub, M, 60)
  return { cv, c }
}
export const legenda = (c: CanvasRenderingContext2D, t: string, x: number, y: number, cor = TEXTO, tam = 16) => {
  c.fillStyle = cor
  c.font = `${tam}px sans-serif`
  c.fillText(t, x, y)
}
export const jpg = (cv: HTMLCanvasElement) => cv.toDataURL('image/jpeg', 0.9)
export const r1 = (v: number) => Math.round(v * 10) / 10
export const r2 = (v: number) => Math.round(v * 100) / 100

// ---- geometry of the symbols (visual extents, not just centres) --------------------------------------------------------------------
export type Caixa = { x0: number; y0: number; x1: number; y1: number }

/** Bounding box of everything a refined glyph draws (every coordinate of its recorded paths; control points included, so slightly generous). */
export function caixaDoGlifo(g: GlifoDistribuido, estilo: string, modo: ModoDesenho): Caixa {
  const gr = new GravadorSvg()
  desenharGlifo(gr as unknown as CanvasRenderingContext2D, g, estilo, modo)
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const el of gr.elementos) {
    const d = /d="([^"]*)"/.exec(el)![1]!
    const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number)
    for (let i = 0; i + 1 < n.length; i += 2) {
      x0 = Math.min(x0, n[i]!)
      x1 = Math.max(x1, n[i]!)
      y0 = Math.min(y0, n[i + 1]!)
      y1 = Math.max(y1, n[i + 1]!)
    }
  }
  return { x0, y0, x1, y1 }
}

/** Visual extent of a DEFAULT relief symbol: a mountain is the triangle (±s wide, 1.35 s tall); a hill arc spans ±0.95 s and rises s above its base. */
export function caixaDoRelevo(s: SimboloPadrao): Caixa {
  if (s.tipo === 'montanha') return { x0: s.x - s.tam, y0: s.y - s.tam * 1.35, x1: s.x + s.tam, y1: s.y }
  return { x0: s.x - s.tam * 0.95, y0: s.y - s.tam, x1: s.x + s.tam * 0.95, y1: s.y - s.tam * 0.31 }
}
export const intersecao = (a: Caixa, b: Caixa) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))
export const area = (a: Caixa) => (a.x1 - a.x0) * (a.y1 - a.y0)
export const contem = (a: Caixa, x: number, y: number) => x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1

// ---- metrics ----------------------------------------------------------------------------------------------------------------------
interface Unidade {
  x: number
  y: number
  tam: number
  /** canopy members (grove members included), absolute positions */
  copas: { x: number; y: number; r: number }[]
}

export function unidadesDe(d: PlanoDistribuicao) {
  const arvores: Unidade[] = []
  let efetivas = 0
  for (const g of d.glifos) {
    if (g.camada === 'isoladas') {
      arvores.push({ x: g.x, y: g.y, tam: g.tam, copas: [{ x: g.x, y: g.y, r: g.tam * 1.15 }] })
      efetivas++
    } else if (g.camada === 'bosques') {
      const membros = estruturaBosque(g.tam, g.v)
      arvores.push({ x: g.x, y: g.y, tam: g.tam, copas: membros.map((m) => ({ x: g.x + m.x, y: g.y + m.y, r: m.s * 1.15 })) })
      efetivas += membros.length
    }
  }
  return { arvores, efetivas }
}

export function metricas(r: Render) {
  const d = r.dist!
  const { arvores, efetivas } = unidadesDe(d)
  const c = d.campos
  const j = c.janela
  const n = j.nx * j.ny
  const cx = (k: number) => j.x0 + ((k % j.nx) + 0.5) * j.passo
  const cy = (k: number) => j.y0 + (Math.floor(k / j.nx) + 0.5) * j.passo
  // ---- classes: restricted (the real rules refuse a tree), covered (a canopy member within 30 px), natural open ----
  const classe = new Uint8Array(n) // 0 outside the footprint, 1 restricted, 2 covered, 3 natural open
  const membros = arvores.flatMap((a) => a.copas)
  let pegada = 0
  let restrito = 0
  let coberto = 0
  let aberto = 0
  for (let k = 0; k < n; k++) {
    if (!c.terra[k] || c.wA[k]! < 0.12 || c.wT[k]! >= 0.12) continue
    pegada++
    if (!c.aceitavel.isoladas[k]) {
      classe[k] = 1
      restrito++
      continue
    }
    const x = cx(k)
    const y = cy(k)
    let perto = false
    for (const m of membros) if (Math.hypot(m.x - x, m.y - y) < 30) { perto = true; break }
    classe[k] = perto ? 2 : 3
    if (perto) coberto++
    else aberto++
  }
  // largest empty circle inside the natural open ground (chamfer distance to the nearest non-open cell)
  const dist = new Float32Array(n).fill(1e9)
  for (let k = 0; k < n; k++) if (classe[k] !== 3) dist[k] = 0
  const at = (i: number, jj: number) => (i < 0 || jj < 0 || i >= j.nx || jj >= j.ny ? 0 : dist[jj * j.nx + i]!)
  for (let jj = 0; jj < j.ny; jj++) for (let i = 0; i < j.nx; i++) { const k = jj * j.nx + i; if (dist[k] === 0) continue; dist[k] = Math.min(dist[k]!, at(i - 1, jj) + 1, at(i, jj - 1) + 1, at(i - 1, jj - 1) + 1.414, at(i + 1, jj - 1) + 1.414) }
  for (let jj = j.ny - 1; jj >= 0; jj--) for (let i = j.nx - 1; i >= 0; i--) { const k = jj * j.nx + i; if (dist[k] === 0) continue; dist[k] = Math.min(dist[k]!, at(i + 1, jj) + 1, at(i, jj + 1) + 1, at(i + 1, jj + 1) + 1.414, at(i - 1, jj + 1) + 1.414) }
  let maxCel = 0
  for (let k = 0; k < n; k++) if (classe[k] === 3) maxCel = Math.max(maxCel, dist[k]!)
  const maiorAberto = maxCel * j.passo * 2
  // ---- regional density (footprint core, weight >= 0.5) ----
  const quad: Record<string, [number, number]> = { NO: [0, 0], NE: [0, 0], SO: [0, 0], SE: [0, 0] }
  for (let k = 0; k < n; k++) {
    if (!c.terra[k] || c.wA[k]! < 0.5 || c.wT[k]! >= 0.12) continue
    const key = (cy(k) < 0.4 * H ? 'N' : 'S') + (cx(k) < 0.78 * W ? 'O' : 'E')
    quad[key]![1] += j.passo * j.passo
  }
  for (const m of membros) {
    const i = Math.floor((m.x - j.x0) / j.passo)
    const jj = Math.floor((m.y - j.y0) / j.passo)
    if (i < 0 || jj < 0 || i >= j.nx || jj >= j.ny || !c.terra[jj * j.nx + i] || c.wA[jj * j.nx + i]! < 0.5) continue
    quad[(m.y < 0.4 * H ? 'N' : 'S') + (m.x < 0.78 * W ? 'O' : 'E')]![0] += 1
  }
  const regional = Object.fromEntries(Object.entries(quad).map(([k, [s, a]]) => [k, a ? r2((s / a) * 1e4) : 0]))
  // ---- Clark–Evans, variance/mean of quadrat counts, CV of sizes (diagnostics, no edge correction) ----
  const pts = arvores
  let somaNN = 0
  for (const p of pts) {
    let m = Infinity
    for (const q of pts) if (q !== p) m = Math.min(m, Math.hypot(p.x - q.x, p.y - q.y))
    somaNN += m
  }
  const areaPlantavel = c.aceitavel.isoladas.reduce((s, v) => s + v, 0) * j.passo * j.passo
  const lambda = pts.length / areaPlantavel
  const clarkEvans = r2(somaNN / pts.length / (0.5 / Math.sqrt(lambda)))
  const Q = 72
  const cont = new Map<string, { n: number; ok: number; tot: number }>()
  for (let k = 0; k < n; k++) {
    const key = `${Math.floor((cx(k) - j.x0) / Q)},${Math.floor((cy(k) - j.y0) / Q)}`
    const e = cont.get(key) ?? { n: 0, ok: 0, tot: 0 }
    e.tot++
    if (c.aceitavel.isoladas[k]) e.ok++
    cont.set(key, e)
  }
  for (const p of pts) {
    const e = cont.get(`${Math.floor((p.x - j.x0) / Q)},${Math.floor((p.y - j.y0) / Q)}`)
    if (e) e.n++
  }
  const quadrats = [...cont.values()].filter((e) => e.ok / e.tot >= 0.6).map((e) => e.n)
  const mediaQ = quadrats.reduce((s, v) => s + v, 0) / quadrats.length
  const varQ = quadrats.reduce((s, v) => s + (v - mediaQ) ** 2, 0) / quadrats.length
  const tamanhos = d.glifos.filter((g) => g.camada === 'isoladas').map((g) => g.tam)
  const mt = tamanhos.reduce((s, v) => s + v, 0) / tamanhos.length
  const cv = Math.sqrt(tamanhos.reduce((s, v) => s + (v - mt) ** 2, 0) / tamanhos.length) / mt
  // ---- counts by family ----
  const familias: Record<string, number> = {}
  for (const g of d.glifos) familias[g.tipo] = (familias[g.tipo] ?? 0) + 1
  const folhosasTotais: Record<string, number> = { 'folhosa-ampla': 0, 'folhosa-alongada': 0, 'folhosa-irregular': 0 }
  for (const g of d.glifos) {
    if (g.camada === 'isoladas') folhosasTotais[g.tipo]!++
    if (g.camada === 'bosques') for (const m of estruturaBosque(g.tam, g.v)) folhosasTotais[`folhosa-${m.familia}`]!++
  }
  const relatorio = Object.fromEntries(
    (Object.entries(d.relatorio) as [string, PlanoDistribuicao['relatorio']['bosques']][]).map(([k, v]) => [k, { alvo: v.alvo, colocados: v.colocados, deficit: v.deficit, candidatosValidos: v.candidatosValidos, esgotada: v.esgotada, tentativas: v.recusas.tentativas, recusasPorPrimeiroMotivo: v.recusas.porPrimeiroMotivo, recusasComVariosMotivos: v.recusas.comVariosMotivos }]),
  )
  const total = { caminhos: 0, bytes: 0 }
  for (const v of Object.values(r.porBioma)) { total.caminhos += v.caminhos; total.bytes += v.bytes }
  return {
    classe,
    resumo: {
      glifosPorTipo: familias,
      folhosasIncluindoInternas: Object.fromEntries(Object.entries(folhosasTotais).map(([k, v]) => [k, v])),
      glifosTotais: d.glifos.length,
      arvoresEfetivas: efetivas,
      relatorio,
      densidadeRegionalCopasPor10k: regional,
      pegadaPx2: pegada * j.passo * j.passo,
      restritoPct: r1((restrito / pegada) * 100),
      cobertoPct: r1((coberto / pegada) * 100),
      abertoNaturalPct: r1((aberto / pegada) * 100),
      soloLivreEntrePlantavelPct: r1((aberto / (aberto + coberto)) * 100),
      maiorCirculoAbertoNaturalDiametroPx: Math.round(maiorAberto),
      clarkEvans,
      varianciaSobreMedia: r2(varQ / mediaQ),
      cvTamanhoIsoladas: r2(cv),
      svg: {
        terrasen: r.porBioma.terrasen,
        adarlan: r.porBioma.adarlan,
        totalCaminhos: total.caminhos,
        totalKiB: r1(total.bytes / 1024),
        totalMiB: r2(total.bytes / 1048576),
        pctCaminhos: r1((total.caminhos / ORCAMENTO.caminhos) * 100),
        pctBytes: r1((total.bytes / ORCAMENTO.bytes) * 100),
        adarlanKiB: r1((r.porBioma.adarlan?.bytes ?? 0) / 1024),
      },
    },
  }
}

/** Overlaps between the new glyphs and the PRESERVED default relief, by visual extent (and by centre, for contrast). */
function sobreposicoes(r: Render) {
  const d = r.dist!
  const estilo = 'P3'
  const relevo = r.padrao.filter((s) => (s.tipo === 'montanha' || s.tipo === 'colina') && s.x > CROP.x - 60 && s.x < CROP.x + CROP.w + 60 && s.y > CROP.y - 60 && s.y < CROP.y + CROP.h + 60)
  // the relief the biome keeps is the one in the footprint (weight above 0.5); the rest is shown for context only
  const ad = r.planos.find((p) => p.ativo.bioma.id === 'adarlan')!
  const naPegada = relevo.filter((s) => ad.peso(s.x, s.y) > 0.5)
  const caixas = relevo.map(caixaDoRelevo)
  const pares: { glifo: string; relevo: string; areaPx2: number; fracaoDoGlifo: number }[] = []
  const afetados = new Set<GlifoDistribuido>()
  const relevoAfetado = new Set<number>()
  let porCentro = 0
  const detalhe: { g: GlifoDistribuido; caixa: Caixa; rel: number }[] = []
  for (const g of d.glifos) {
    const cg = caixaDoGlifo(g, estilo, r.modo)
    relevo.forEach((s, i) => {
      const a = intersecao(cg, caixas[i]!)
      if (a > 0) {
        pares.push({ glifo: `${g.tipo}@${Math.round(g.x)},${Math.round(g.y)}`, relevo: `${s.tipo}@${Math.round(s.x)},${Math.round(s.y)}`, areaPx2: Math.round(a), fracaoDoGlifo: r2(a / area(cg)) })
        afetados.add(g)
        relevoAfetado.add(i)
        detalhe.push({ g, caixa: cg, rel: i })
      }
      if (contem(caixas[i]!, g.x, g.y) || contem(cg, s.x, s.y)) porCentro++
    })
  }
  pares.sort((a, b) => b.areaPx2 - a.areaPx2)
  return {
    relevoNoRecorte: { montanhas: relevo.filter((s) => s.tipo === 'montanha').length, arcosDeColina: relevo.filter((s) => s.tipo === 'colina').length },
    relevoNaPegada: { montanhas: naPegada.filter((s) => s.tipo === 'montanha').length, arcosDeColina: naPegada.filter((s) => s.tipo === 'colina').length },
    paresPorExtensaoVisual: pares.length,
    paresPorCentro: porCentro,
    glifosAfetados: afetados.size,
    relevoAfetado: relevoAfetado.size,
    maioresSobreposicoes: pares.slice(0, 8),
    _desenho: { relevo, caixas, detalhe },
  }
}

// ---- drawing helpers for diagnostics -----------------------------------------------------------------------------------------------
function campoNaGrade(c: PlanoDistribuicao['campos'], campo: Float32Array, max: number, cor: [number, number, number]): HTMLCanvasElement {
  const j = c.janela
  const cv = document.createElement('canvas')
  cv.width = j.nx
  cv.height = j.ny
  const cc = cv.getContext('2d')!
  const img = cc.createImageData(j.nx, j.ny)
  for (let k = 0; k < j.nx * j.ny; k++) {
    const t = Math.min(1, campo[k]! / max)
    img.data.set([cor[0], cor[1], cor[2], Math.round(235 * Math.pow(t, 0.8))], k * 4)
  }
  cc.putImageData(img, 0, 0)
  return cv
}

const dentroDoCrop = (x: number, y: number, crop = CROP) => x >= crop.x && y >= crop.y && x <= crop.x + crop.w && y <= crop.y + crop.h

export async function gerar(): Promise<{ imagens: Record<string, string>; dados: unknown }> {
  const imagens: Record<string, string> = {}
  const dados: Record<string, unknown> = {}
  const ids: Id[] = ['D1', 'D2', 'D3']
  const modos: ModoDesenho[] = ['cor', 'sepia']
  const rotulo = (m: ModoDesenho) => (m === 'cor' ? 'colorido' : 'sépia')
  const arquivoModo = (m: ModoDesenho) => (m === 'cor' ? 'cor' : 'sepia')

  for (const modo of modos) {
    const R: Record<string, Render> = {}
    for (const q of ['off', 'chao', 'D1', 'D2', 'D3', 'D3o'] as const) R[q] = render(modo, q)
    const MET: Record<string, ReturnType<typeof metricas>> = {}
    const SOB: Record<string, ReturnType<typeof sobreposicoes>> = {}
    for (const id of [...ids, 'D3o' as Id]) {
      MET[id] = metricas(R[id]!)
      SOB[id] = sobreposicoes(R[id]!)
    }
    const baseCusto = R.off!.porBioma

    // ---- 1. complete maps ----
    for (const id of ids) {
      const cv = await pintar(R[id]!, { x: 0, y: 0, w: W, h: H }, 0.667)
      imagens[`1-mapa-completo-${id.toLowerCase()}-${arquivoModo(modo)}.jpg`] = jpg(cv)
    }
    {
      const cv = await pintar(R.off!, { x: 0, y: 0, w: W, h: H }, 0.667)
      imagens[`1-mapa-completo-desligado-${arquivoModo(modo)}.jpg`] = jpg(cv)
    }

    // ---- 2. Adarlan crop, same scale / framing / seed: off, ground only, D1, D2, D3 ----
    {
      const painel = [['off', 'off'], ['chao', 'chao'], ['D1', 'D1'], ['D2', 'D2'], ['D3', 'D3']] as const
      const { cv, c } = folha(`2 · Adarlan, mesmo enquadramento, escala (1×) e semente 11 · ${rotulo(modo)}`, 'linha 1: desligado, só o chão aprovado, D1 · linha 2: D2, D3 · Terrasen igual em todos', CROP.w * 3 + M * 4, CROP.h * 2 + 150)
      for (let i = 0; i < painel.length; i++) {
        const col = i % 3
        const lin = Math.floor(i / 3)
        const x = M + col * (CROP.w + M)
        const y = 96 + lin * (CROP.h + 44)
        legenda(c, NOME[painel[i]![1]!], x, y - 8)
        c.drawImage(await pintar(R[painel[i]![0]!]!, CROP, 1), x, y)
      }
      // free slot: legend of the symbols
      legenda(c, 'Contagens (alvo → colocado)', M + 2 * (CROP.w + M), 96 + CROP.h + 44 + 24, TEXTO, 18)
      let yy = 96 + CROP.h + 44 + 56
      for (const id of ids) {
        const rel = MET[id]!.resumo.relatorio as Record<string, { alvo: number; colocados: number }>
        legenda(c, `${id}: isoladas ${rel.isoladas!.colocados}/${rel.isoladas!.alvo} · bosques ${rel.bosques!.colocados}/${rel.bosques!.alvo} · rasteiras ${rel.rasteiras!.colocados}/${rel.rasteiras!.alvo} · juncos ${rel.juncos!.colocados}/${rel.juncos!.alvo} · colinas 0`, M + 2 * (CROP.w + M), yy, SUAVE, 15)
        yy += 26
      }
      imagens[`2-comparacao-recorte-${arquivoModo(modo)}.jpg`] = jpg(cv)
    }

    // ---- 3. Terrasen–Adarlan transition ----
    {
      const T = { x: 1500, y: 215, w: 600, h: 330 }
      const z = 1.5
      const { cv, c } = folha(`3 · Transição Terrasen–Adarlan (${z}×) · ${rotulo(modo)}`, 'o bordo norte da pegada: o que muda de um lado e do outro da fronteira de Terrasen (nada de Terrasen muda)', T.w * z + M * 2, (T.h * z + 40) * 4 + 80)
      const itens = ['off', 'D1', 'D2', 'D3'] as const
      for (let i = 0; i < itens.length; i++) {
        const y = 80 + i * (T.h * z + 40)
        legenda(c, NOME[itens[i]!], M, y - 6)
        c.drawImage(await pintar(R[itens[i]!]!, T, z), M, y)
      }
      imagens[`3-transicao-terrasen-adarlan-${arquivoModo(modo)}.jpg`] = jpg(cv)
    }

    // ---- 4. near the rivers ----
    {
      const A = { x: 1560, y: 740, w: 420, h: 240 }
      const N = { x: 1700, y: 300, w: 420, h: 260 }
      const z = 1.6
      const { cv, c } = folha(`4 · Regiões próximas aos rios (${z}×) · ${rotulo(modo)}`, 'linha 1: o rio que desce para a enseada · linha 2: o riacho do canto nordeste e a borda norte', A.w * z * 3 + M * 4, (A.h * z + 36) + (N.h * z + 36) + 110)
      for (let i = 0; i < 3; i++) {
        const x = M + i * (A.w * z + M)
        legenda(c, NOME[ids[i]!], x, 90)
        c.drawImage(await pintar(R[ids[i]!]!, A, z), x, 100)
        c.drawImage(await pintar(R[ids[i]!]!, N, z), x, 100 + A.h * z + 36)
      }
      imagens[`4-regioes-proximas-aos-rios-${arquivoModo(modo)}.jpg`] = jpg(cv)
    }

    // ---- 5. real zoom scales: per proposal, plus the comparison at the reduced scales ----
    for (const id of ids) {
      const escalas: [string, number, typeof CROP][] = [['2,83× (zoom máximo)', 2.83, { x: 1690, y: 480, w: 260, h: 270 }], ['1×', 1, CROP], ['0,5×', 0.5, CROP], ['0,35×', 0.35, CROP], ['0,25×', 0.25, CROP]]
      const largura = escalas.reduce((s, [, z, cr]) => s + cr.w * z + M, M)
      const { cv, c } = folha(`5 · ${NOME[id]} nas escalas reais de zoom · ${rotulo(modo)}`, 'o recorte de 2,83× é uma janela menor (260 × 270 do mapa) para caber; as demais escalas mostram o recorte inteiro de Adarlan', largura, 270 * 2.83 + 110)
      let x = M
      for (const [nome, z, cr] of escalas) {
        legenda(c, nome, x, 92)
        c.drawImage(await pintar(R[id]!, cr, z), x, 104)
        x += cr.w * z + M
      }
      imagens[`5-escalas-${id.toLowerCase()}-${arquivoModo(modo)}.jpg`] = jpg(cv)
    }
    {
      const cols = ['off', 'D1', 'D2', 'D3'] as const
      const escalas: [string, number][] = [['0,5×', 0.5], ['0,35×', 0.35], ['0,25×', 0.25]]
      const cw = CROP.w * 0.5 + M
      const { cv, c } = folha(`5b · Escalas reduzidas lado a lado (a pergunta do D1: a paisagem continua interessante?) · ${rotulo(modo)}`, 'colunas: desligado, D1, D2, D3 · linhas: 0,5×, 0,35×, 0,25× (mesmo recorte, mesma semente)', cw * 4 + M, 100 + escalas.reduce((s, [, z]) => s + CROP.h * z + 34, 0))
      let y = 96
      for (const [nome, z] of escalas) {
        for (let i = 0; i < cols.length; i++) {
          const x = M + i * cw
          legenda(c, `${nome} · ${cols[i] === 'off' ? 'desligado' : cols[i]}`, x, y - 4, SUAVE, 14)
          c.drawImage(await pintar(R[cols[i]!]!, CROP, z), x, y)
        }
        y += CROP.h * z + 34
      }
      imagens[`5b-escalas-reduzidas-comparacao-${arquivoModo(modo)}.jpg`] = jpg(cv)
    }

    // ---- 6. overlaps with the preserved relief (visual extents) ----
    {
      const z = 1
      const { cv, c } = folha(`6 · Sobreposições com o relevo padrão preservado (extensões visuais) · ${rotulo(modo)}`, 'vermelho = montanha ou arco de colina padrão (preservados) · azul = extensão do glifo novo · magenta = interseção. Nada é removido nem movido.', CROP.w * 3 + M * 4, CROP.h + 150)
      for (let i = 0; i < 3; i++) {
        const id = ids[i]!
        const x = M + i * (CROP.w + M)
        legenda(c, `${id} · ${SOB[id]!.paresPorExtensaoVisual} pares (${SOB[id]!.glifosAfetados} glifos, ${SOB[id]!.relevoAfetado} relevos)`, x, 92)
        c.drawImage(await pintar(R[id]!, CROP, z), x, 100)
        const ds = SOB[id]!._desenho
        c.save()
        c.translate(x - CROP.x, 100 - CROP.y)
        c.lineWidth = 1.2
        ds.relevo.forEach((s, k) => {
          if (!dentroDoCrop(s.x, s.y)) return
          const b = ds.caixas[k]!
          c.strokeStyle = 'rgba(255,60,60,0.95)'
          c.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0)
        })
        for (const d of ds.detalhe) {
          if (!dentroDoCrop(d.g.x, d.g.y)) continue
          c.strokeStyle = 'rgba(80,160,255,0.95)'
          c.strokeRect(d.caixa.x0, d.caixa.y0, d.caixa.x1 - d.caixa.x0, d.caixa.y1 - d.caixa.y0)
          const b = ds.caixas[d.rel]!
          c.fillStyle = 'rgba(255,0,255,0.55)'
          c.fillRect(Math.max(d.caixa.x0, b.x0), Math.max(d.caixa.y0, b.y0), Math.max(0, Math.min(d.caixa.x1, b.x1) - Math.max(d.caixa.x0, b.x0)), Math.max(0, Math.min(d.caixa.y1, b.y1) - Math.max(d.caixa.y0, b.y0)))
        }
        c.restore()
      }
      imagens[`6-sobreposicoes-com-o-relevo-${arquivoModo(modo)}.jpg`] = jpg(cv)
    }

    // ---- 7. D3 edge attenuation: original vs refined, localised ----
    {
      const T = { x: 1540, y: 235, w: 640, h: 330 }
      const z = 1.5
      const { cv, c } = folha(`7 · D3: atenuação na borda norte, original × refinada (${z}×) · ${rotulo(modo)}`, 'linha 1: densidade-alvo de copa (verde-azulado = pouco, amarelo = muito) · linha 2: composição · gráfico: densidade média por peso de Adarlan (mesmos dados, normalizados pelo mesmo alvo)', T.w * z * 2 + M * 3, 80 + (T.h * z + 34) * 2 + 330)
      const pares = [['D3o', 'atenuação original sm(0,30; 0,65)'], ['D3', 'atenuação refinada sm(0,20; 1,00)^1,5']] as const
      for (let i = 0; i < 2; i++) {
        const [id, nome] = pares[i]!
        const x = M + i * (T.w * z + M)
        legenda(c, `${nome}`, x, 90)
        const d = R[id]!.dist!
        const j = d.campos.janela
        const cob = new Float32Array(j.nx * j.ny)
        for (let k = 0; k < cob.length; k++) cob[k] = d.campos.rho.isoladas[k]! + 4.5 * d.campos.rho.bosques[k]!
        const base = await pintar(R.chao!, T, z)
        c.drawImage(base, x, 100)
        const mapa = campoNaGrade(d.campos, cob, 14, [253, 231, 37])
        c.save()
        c.imageSmoothingEnabled = true
        c.drawImage(mapa, (T.x - j.x0) / j.passo, (T.y - j.y0) / j.passo, T.w / j.passo, T.h / j.passo, x, 100, T.w * z, T.h * z)
        c.restore()
        c.drawImage(await pintar(R[id]!, T, z), x, 100 + T.h * z + 34)
        legenda(c, 'composição', x, 100 + T.h * z + 28, SUAVE, 14)
      }
      // profile chart: mean canopy density by Adarlan weight, both attenuations
      const gx = M
      const gy = 100 + (T.h * z + 34) * 2 + 20
      const gw = T.w * z * 2 + M
      const gh = 250
      c.fillStyle = 'rgba(255,255,255,0.05)'
      c.fillRect(gx, gy, gw, gh)
      const perfil = (id: Id) => {
        const d = R[id]!.dist!.campos
        const bins = Array.from({ length: 22 }, () => [0, 0])
        for (let k = 0; k < d.wA.length; k++) {
          if (!d.terra[k] || d.wT[k]! >= 0.12 || !d.aceitavel.isoladas[k] || d.wA[k]! < 0.12) continue
          const b = Math.min(21, Math.floor((d.wA[k]! - 0.12) / 0.04))
          bins[b]![0] += d.rho.isoladas[k]! + 4.5 * d.rho.bosques[k]!
          bins[b]![1]++
        }
        return bins.map(([s, n]) => (n ? s / n : 0))
      }
      const po = perfil('D3o')
      const pr = perfil('D3')
      const mx = Math.max(...po, ...pr) * 1.1
      const xs = (b: number) => gx + 40 + (b / 21) * (gw - 80)
      const ys = (v: number) => gy + gh - 30 - (v / mx) * (gh - 60)
      for (const [pf, cor] of [[po, '#e8a43a'], [pr, '#6fd0a6']] as const) {
        c.strokeStyle = cor
        c.lineWidth = 2.4
        c.beginPath()
        pf.forEach((v, b) => (b ? c.lineTo(xs(b), ys(v)) : c.moveTo(xs(b), ys(v))))
        c.stroke()
      }
      legenda(c, 'densidade média de copa (por 100 × 100 px) × peso de Adarlan 0,12 → 1,0 (apenas células plantáveis)', gx + 40, gy + 22, TEXTO, 15)
      legenda(c, 'laranja: atenuação original · verde: refinada', gx + 40, gy + gh - 8, SUAVE, 14)
      imagens[`7-d3-atenuacao-original-x-refinada-${arquivoModo(modo)}.jpg`] = jpg(cv)
      dados[`atenuacao_${modo}`] = { pesoDeAdarlan: Array.from({ length: 22 }, (_, b) => r2(0.12 + b * 0.04)), densidadeMediaOriginal: po.map(r2), densidadeMediaRefinada: pr.map(r2), fatorOriginal: [0.3, 0.4, 0.5, 0.6, 0.65, 0.8, 1].map((w) => [w, r2(atenuacaoOriginal(w))]), fatorRefinado: [0.3, 0.4, 0.5, 0.6, 0.65, 0.8, 1].map((w) => [w, r2(atenuacaoRefinada(w))]) }
    }

    // ---- 8. free ground: natural open vs emptiness caused by restrictions (geometry is mode-independent: drawn once, in colour) ----
    if (modo === 'cor') {
      const { cv, c } = folha('8 · Solo livre: aberto natural × vazio por restrição obrigatória', 'cinza hachurado = recusado pelas regras reais (água, lugar, rota, Terrasen) · verde = copa (a menos de 30 px de uma copa) · creme = aberto natural; o círculo é o maior vazio natural', CROP.w * 3 + M * 4, CROP.h + 150)
      for (let i = 0; i < 3; i++) {
        const id = ids[i]!
        const x = M + i * (CROP.w + M)
        const m = MET[id]!
        const j = R[id]!.dist!.campos.janela
        legenda(c, `${id} · aberto natural ${m.resumo.abertoNaturalPct}% · coberto ${m.resumo.cobertoPct}% · restrito ${m.resumo.restritoPct}%`, x, 92, TEXTO, 15)
        const base = await pintar(R.chao!, CROP, 1)
        c.drawImage(base, x, 100)
        c.fillStyle = 'rgba(20,12,6,0.45)'
        c.fillRect(x, 100, CROP.w, CROP.h)
        for (let k = 0; k < j.nx * j.ny; k++) {
          const cl = m.classe[k]!
          if (!cl) continue
          const px = j.x0 + (k % j.nx) * j.passo - CROP.x
          const py = j.y0 + Math.floor(k / j.nx) * j.passo - CROP.y
          if (px < -6 || py < -6 || px > CROP.w || py > CROP.h) continue
          c.fillStyle = cl === 1 ? 'rgba(140,140,150,0.75)' : cl === 2 ? 'rgba(60,150,80,0.7)' : 'rgba(250,236,190,0.55)'
          c.fillRect(x + px, 100 + py, j.passo, j.passo)
        }
        c.strokeStyle = 'rgba(255,255,255,0.8)'
        c.lineWidth = 1
        for (const u of R[id]!.dist!.glifos) {
          if (u.camada !== 'isoladas' && u.camada !== 'bosques') continue
          c.beginPath()
          c.arc(x + u.x - CROP.x, 100 + u.y - CROP.y, 2.5, 0, Math.PI * 2)
          c.stroke()
        }
        legenda(c, `maior vazio natural: diâmetro ${m.resumo.maiorCirculoAbertoNaturalDiametroPx} px`, x, 100 + CROP.h + 24, SUAVE, 14)
      }
      imagens['8-solo-livre-natural-x-restricao.jpg'] = jpg(cv)
    }

    // ---- 9. D2 clearings: do they read as natural? ----
    {
      const T = { x: 1560, y: 330, w: 560, h: 620 }
      const z = 1.2
      const { cv, c } = folha(`9 · D2: as clareiras parecem naturais? (${z}×) · ${rotulo(modo)}`, 'esquerda: composição limpa · direita: as mesmas clareiras sobrepostas (tracejado)', T.w * z * 2 + M * 3, T.h * z + 130)
      const base = await pintar(R.D2!, T, z)
      c.drawImage(base, M, 100)
      c.drawImage(base, M * 2 + T.w * z, 100)
      c.save()
      c.translate(M * 2 + T.w * z, 100)
      c.strokeStyle = 'rgba(255,240,170,0.95)'
      c.lineWidth = 1.6
      c.setLineDash([5, 4])
      for (const cl of R.D2!.dist!.campos.clareiras) {
        c.beginPath()
        c.ellipse((cl.x - T.x) * z, (cl.y - T.y) * z, cl.rx * z, cl.ry * z, cl.rot, 0, Math.PI * 2)
        c.stroke()
      }
      c.restore()
      imagens[`9-d2-clareiras-${arquivoModo(modo)}.jpg`] = jpg(cv)
    }

    // ---- data for this mode ----
    dados[modo] = {
      desligado: baseCusto,
      propostas: Object.fromEntries(
        [...ids, 'D3o' as Id].map((id) => {
          const { _desenho, ...sob } = SOB[id]!
          void _desenho
          return [id, { ...MET[id]!.resumo, sobreposicoesComORelevo: sob }]
        }),
      ),
    }
  }

  // ---- projection (P3.1) × measured ----
  const proj = (planejamento as unknown as { propostas: Record<string, { projecao: Record<string, { caminhosAdarlan: number; kibAdarlan: number; caminhosTotal: number; kibTotal: number }> }> }).propostas
  const comparacao: Record<string, unknown> = {}
  for (const id of ids) {
    for (const modo of modos) {
      const m = (dados[modo] as { propostas: Record<string, { svg: { adarlan: { caminhos: number }; adarlanKiB: number; totalCaminhos: number; totalKiB: number } }> }).propostas[id]!.svg
      const p = proj[id]!.projecao[modo]!
      comparacao[`${id}_${modo}`] = {
        caminhosAdarlan: { projetado: p.caminhosAdarlan, medido: m.adarlan.caminhos, diferencaPct: r1(((m.adarlan.caminhos - p.caminhosAdarlan) / p.caminhosAdarlan) * 100) },
        kibAdarlan: { projetado: p.kibAdarlan, medido: m.adarlanKiB, diferencaPct: r1(((m.adarlanKiB - p.kibAdarlan) / p.kibAdarlan) * 100) },
        caminhosTotais: { projetado: p.caminhosTotal, medido: m.totalCaminhos },
        kibTotais: { projetado: p.kibTotal, medido: m.totalKiB },
      }
    }
  }
  dados.projecaoP31ContraMedido = comparacao
  dados.motivos = [...MOTIVOS]
  return { imagens, dados }
}
