import { desenharHidroClassico, hidrografiaDoTerreno, paintColorido, planejarClassico, reservarGrao } from './colorir'
import type { ProtoTerrasen } from './proto/terrasen'
import { assinaturaDosAtivos, normalizarBiomas, type OpcoesBiomas } from './biomas/registro'
import type { SimboloRelevo } from './biomas/bioma'
import { desenharFundos, substituidoEm } from './biomas/registro'
import { desenharGlifo } from './biomas/glifos'
import { ativos, type NivelHidro, type Obstaculos } from './hidrografia'
import { criarGeografia, GEO_PADRAO, mulberry32, MAP_H, MAP_W, type GeoId } from './geografia'
import { desenharVinheta, GRAO_PIXEL } from './envelhecimento'

export type MapStyle = 'colorido' | 'classico'

/**
 * Procedural parchment map of an invented continent. Pure canvas, no text:
 * every name is drawn by the UI so the same image serves PT and EN.
 * Replace it later by the hand-drawn art without touching the data.
 */

export { MAP_W, MAP_H } from './geografia'

const INK: [number, number, number] = [62, 44, 28]
const LAND: [number, number, number] = [238, 222, 182]
const LAND_HI: [number, number, number] = [214, 190, 142]
const SEA: [number, number, number] = [205, 192, 154]
const SEA_DEEP: [number, number, number] = [188, 172, 132]

// ---- default relief of both modes, observed without rendering (used by a biome that must avoid it) --------------------------------
const PARADA = Symbol('relevo observado')
const SONDAGENS = new Map<string, readonly SimboloRelevo[]>()

/**
 * The default mountains and hill arcs of BOTH modes for these terrain parameters, merged. Each mode is run with its own
 * `mulberry32(seed)` (the same stream state the real render reaches) and stopped right after the default symbols are planned, so
 * nothing is drawn and the real render's random stream is untouched. `excluirBioma` is left out of the observation (a biome asking
 * for it must not trigger its own plan again).
 */
/** Test/diagnostic hook: forgets the cached observations (the next request observes again). */
export const limparSondagensDeRelevo = () => SONDAGENS.clear()

export function relevoDeAmbosOsModos(W: number, H: number, seed: number, geo: GeoId, nivel: NivelHidro, biomas: OpcoesBiomas, excluirBioma: string): readonly SimboloRelevo[] {
  const ativos = biomas.ativos.filter((a) => a.bioma.id !== excluirBioma)
  const chave = `${W}x${H}|${seed}|${geo}|${nivel}|${assinaturaDosAtivos(ativos)}`
  const guardado = SONDAGENS.get(chave)
  if (guardado) return guardado
  const todos: SimboloRelevo[] = []
  for (const estilo of ['colorido', 'classico'] as const) {
    let itens: { x: number; y: number; tipo: string; tam: number }[] | undefined
    try {
      renderTerrain(W, H, seed, estilo, geo, nivel, { ativos, registro: biomas.registro, aoPlanejarPadrao: (it) => { itens = it; throw PARADA } })
    } catch (e) {
      if (e !== PARADA) throw e
    }
    for (const s of itens ?? []) if (s.tipo === 'montanha' || s.tipo === 'colina') todos.push({ x: s.x, y: s.y, tipo: s.tipo, tam: s.tam })
  }
  SONDAGENS.set(chave, todos)
  if (SONDAGENS.size > 8) SONDAGENS.delete(SONDAGENS.keys().next().value!)
  return todos
}

export function renderTerrain(W = MAP_W, H = MAP_H, seed = 11, style: MapStyle = 'colorido', geo: GeoId = GEO_PADRAO, nivel: NivelHidro = 'alta', proto?: ProtoTerrasen | OpcoesBiomas): HTMLCanvasElement {
  // the historical ?terrasen parameter object is still accepted; everything inside works with the generic options
  const base = normalizarBiomas(proto)
  const biomas: OpcoesBiomas = base.relevoPadrao || !base.ativos.length ? base : { ...base, relevoPadrao: (excluir) => relevoDeAmbosOsModos(W, H, seed, geo, nivel, base, excluir) }
  const rnd = mulberry32(seed)
  const { elevacao, ruido: n2 } = criarGeografia(rnd, W, H, geo)

  const elev = new Float32Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) elev[y * W + x] = elevacao(x, y)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const at = (x: number, y: number) => elev[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]!

  if (style === 'colorido') {
    paintColorido({ ctx, W, H, elev, at, rnd, noise: n2, hidro: ativos(nivel), biomas })
    drawFrame(ctx, W, H)
    drawCompass(ctx, W * 0.95, H * 0.905, 54, true)
    return canvas
  }

  const img = ctx.createImageData(W, H)
  const d = img.data
  const grao = reservarGrao(rnd, W, H)

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const e = elev[y * W + x]!
      const i = (y * W + x) * 4
      let r: number
      let g: number
      let b: number
      const grain = (grao() - 0.5) * GRAO_PIXEL.sepia
      if (e > 0) {
        // land: paper with slope shading, darker toward the highlands
        const t = Math.min(1, Math.max(0, (e - 0.1) / 0.6))
        const slope = (at(x + 2, y + 2) - at(x - 2, y - 2)) * 60
        r = LAND[0] + (LAND_HI[0] - LAND[0]) * t - slope + grain
        g = LAND[1] + (LAND_HI[1] - LAND[1]) * t - slope + grain
        b = LAND[2] + (LAND_HI[2] - LAND[2]) * t - slope * 0.8 + grain
        // coastline ink
        if (at(x - 2, y) <= 0 || at(x + 2, y) <= 0 || at(x, y - 2) <= 0 || at(x, y + 2) <= 0) {
          r = INK[0]
          g = INK[1]
          b = INK[2]
        }
      } else {
        const depth = -e
        const t = Math.min(1, depth / 0.5)
        r = SEA[0] + (SEA_DEEP[0] - SEA[0]) * t + grain
        g = SEA[1] + (SEA_DEEP[1] - SEA[1]) * t + grain
        b = SEA[2] + (SEA_DEEP[2] - SEA[2]) * t + grain
        // shore shadow
        if (depth < 0.03) {
          const k = (1 - depth / 0.03) * 22
          r -= k
          g -= k
          b -= k
        }
        // engraved wave hatching near the coast
        if (depth > 0.035 && depth < 0.075 && (x + y) % 9 === 0) {
          r -= 26
          g -= 26
          b -= 22
        } else if (depth > 0.09 && depth < 0.115 && (x - y + H) % 11 === 0) {
          r -= 16
          g -= 16
          b -= 14
        }
      }
      d[i] = r
      d[i + 1] = g
      d[i + 2] = b
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)

  const { lagos, rios, obst } = hidrografiaDoTerreno({ W, H, at, noise: n2 }, ativos(nivel))
  const biomasAtivos = biomas.ativos
  const pr = biomasAtivos.length ? planejarClassico({ W, H, at, noise: n2 }, biomasAtivos, obst, biomas.registro, biomas.relevoPadrao) : undefined
  if (pr) biomas.aoPlanejar?.(pr)
  if (pr) desenharFundos(ctx, pr, 'sepia')
  desenharHidroClassico(ctx, lagos, rios)
  drawGlyphs(ctx, W, H, at, rnd, n2, obst, pr ? (x, y, tipo) => substituidoEm(x, y, pr, 'sepia', tipo) : undefined, biomas.aoPlanejarPadrao ? (itens) => biomas.aoPlanejarPadrao!(itens, 'sepia') : undefined)
  if (pr) {
    for (const pl of pr) {
      const b = pl.ativo.bioma
      // vector mode: these symbols live in the SVG layer, so the raster must not draw them twice
      if (b.vetorial(pl.ativo.config)) continue
      const estilo = b.estilo('sepia', pl.ativo.config)
      for (const g of pl.plano.glifos) desenharGlifo(ctx, g, estilo, 'sepia')
    }
  }
  desenharVinheta(ctx, W, H, 'sepia')
  drawFrame(ctx, W, H)
  drawCompass(ctx, W * 0.95, H * 0.905, 54, false)
  return canvas
}

type SimboloClassico = { x: number; y: number; tipo: 'montanha' | 'arvore' | 'colina'; tam: number }

/**
 * Decides the default symbols of the sepia map. Every random draw happens here and nothing is drawn; symbols touching water are
 * left out of the result, but still take their draws.
 */
function planejarGlifosClassico(
  W: number,
  H: number,
  at: (x: number, y: number) => number,
  rnd: () => number,
  noise: (x: number, y: number) => number,
  obst?: Obstaculos,
): SimboloClassico[] {
  const vistos: SimboloClassico[] = []
  const step = 26
  for (let gy = 90; gy < H - 90; gy += step) {
    for (let gx = 90; gx < W - 90; gx += step) {
      const x = gx + (rnd() - 0.5) * step * 0.9
      const y = gy + (rnd() - 0.5) * step * 0.9
      const e = at(Math.round(x), Math.round(y))
      if (e < 0.08) continue
      // low-frequency noise groups the glyphs into mountain ranges and woods
      const range = noise((x / W) * 5 + 30, (y / W) * 5 + 30)
      const wood = noise((x / W) * 6 + 60, (y / W) * 6)
      const emite = (tipo: SimboloClassico['tipo'], tam: number) => {
        if (!obst?.perto(x, y, 6 + tam * 0.8)) vistos.push({ x, y, tipo, tam })
      }
      if (range > 0.28 && e > 0.18 && rnd() < 0.65) emite('montanha', 12 + rnd() * 10)
      else if (wood > 0.12 && e > 0.1 && rnd() < 0.55) emite('arvore', 6 + rnd() * 4)
      else if (rnd() < 0.025) emite('colina', 10 + rnd() * 6)
    }
  }
  return vistos
}

const DESENHO_CLASSICO = { montanha: mountain, arvore: tree, colina: hill }

function drawGlyphs(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  at: (x: number, y: number) => number,
  rnd: () => number,
  noise: (x: number, y: number) => number,
  obst?: Obstaculos,
  omitir?: (x: number, y: number, tipo: string) => boolean,
  /** Diagnostics only: receives every default symbol that is not blocked by water, before any biome replacement. */
  coletar?: (itens: SimboloClassico[]) => void,
) {
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const vistos = planejarGlifosClassico(W, H, at, rnd, noise, obst)
  for (const { x, y, tipo, tam } of vistos) if (!omitir?.(x, y, tipo)) DESENHO_CLASSICO[tipo](ctx, x, y, tam)
  coletar?.(vistos)
}

function mountain(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(x - s, y)
  ctx.lineTo(x - s * 0.1, y - s * 1.35)
  ctx.lineTo(x + s, y)
  ctx.closePath()
  ctx.fillStyle = 'rgba(244,232,198,0.95)'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x - s * 0.1, y - s * 1.35)
  ctx.lineTo(x + s, y)
  ctx.lineTo(x + s * 0.1, y)
  ctx.closePath()
  ctx.fillStyle = 'rgba(92,68,42,0.5)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(62,44,28,0.9)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(x - s, y)
  ctx.lineTo(x - s * 0.1, y - s * 1.35)
  ctx.lineTo(x + s, y)
  ctx.stroke()
}

function hill(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.strokeStyle = 'rgba(62,44,28,0.7)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(x, y, s, Math.PI * 1.1, Math.PI * 1.9)
  ctx.stroke()
}

function tree(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.fillStyle = 'rgba(96,104,60,0.55)'
  ctx.strokeStyle = 'rgba(62,44,28,0.85)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(x, y - s * 0.5, s * 0.7, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x, y + s * 0.2)
  ctx.lineTo(x, y + s * 0.9)
  ctx.stroke()
}

function drawFrame(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const a = 26
  const b = 46
  ctx.fillStyle = 'rgba(236,220,178,0.97)'
  // border strip
  ctx.fillRect(0, 0, W, a)
  ctx.fillRect(0, H - a, W, a)
  ctx.fillRect(0, 0, a, H)
  ctx.fillRect(W - a, 0, a, H)
  ctx.strokeStyle = 'rgb(62,44,28)'
  ctx.lineWidth = 4
  ctx.strokeRect(a, a, W - a * 2, H - a * 2)
  ctx.lineWidth = 1.5
  ctx.strokeRect(b, b, W - b * 2, H - b * 2)
  // checker graduation between both lines
  ctx.fillStyle = 'rgb(62,44,28)'
  const seg = 36
  for (let x = b, i = 0; x < W - b - seg; x += seg, i++) {
    if (i % 2 === 0) {
      ctx.fillRect(x, a + 2, seg, b - a - 4)
      ctx.fillRect(x, H - b + 2, seg, b - a - 4)
    }
  }
  for (let y = b, i = 0; y < H - b - seg; y += seg, i++) {
    if (i % 2 === 0) {
      ctx.fillRect(a + 2, y, b - a - 4, seg)
      ctx.fillRect(W - b + 2, y, b - a - 4, seg)
    }
  }
  // outer edge
  ctx.strokeStyle = 'rgb(62,44,28)'
  ctx.lineWidth = 6
  ctx.strokeRect(3, 3, W - 6, H - 6)
}

function drawCompass(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, gold: boolean) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = 'rgb(62,44,28)'
  ctx.fillStyle = 'rgb(62,44,28)'
  ctx.lineWidth = 2
  for (const k of [1, 0.78, 0.5]) {
    ctx.beginPath()
    ctx.arc(0, 0, r * k, 0, Math.PI * 2)
    ctx.stroke()
  }
  const star = (len: number, wid: number, rot: number, fill: string) => {
    ctx.save()
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.moveTo(0, -len)
    ctx.lineTo(wid, 0)
    ctx.lineTo(0, len)
    ctx.lineTo(-wid, 0)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  star(r * 0.8, r * 0.13, Math.PI / 4, gold ? 'rgba(194,165,107,0.95)' : 'rgba(236,220,178,0.9)')
  star(r * 0.8, r * 0.13, -Math.PI / 4, gold ? 'rgba(194,165,107,0.95)' : 'rgba(236,220,178,0.9)')
  star(r * 1.25, r * 0.17, 0, gold ? '#C2A56B' : 'rgba(236,220,178,0.95)')
  star(r * 1.25, r * 0.17, Math.PI / 2, gold ? '#C2A56B' : 'rgba(236,220,178,0.95)')
  // north point in wax red, drawn without lettering
  ctx.beginPath()
  ctx.moveTo(0, -r * 1.25)
  ctx.lineTo(r * 0.17, 0)
  ctx.lineTo(-r * 0.17, 0)
  ctx.closePath()
  ctx.fillStyle = 'rgb(122,46,43)'
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.07, 0, Math.PI * 2)
  ctx.fillStyle = 'rgb(62,44,28)'
  ctx.fill()
  ctx.restore()
}
