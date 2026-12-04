/**
 * Page-side helper (served by Vite) for R4 and the P1 comparison boards: the geometry against which pixel changes are judged.
 * Written independently of src/lib/biomas/adarlan/chao.ts, from the colour field's own definition (buildField in colorir.ts):
 *   distorted point:  wx = nx + 0.022·n(5nx+3, 5ny+3) + 0.01·n(14nx, 14ny);  wy = ny + 0.022·n(5nx+13, 5ny+13) + 0.01·n(14nx+7, 14ny)
 *   zone distance:    d = |((wx − cx)/rx, (wy − cy)/ry)|
 * at pixel centres ((x + 0.5)/W, (y + 0.5)/H), with the map noise of seed 11.
 *
 *   interior protegido de Terrasen:  d ≤ 1 for some r03-* zone
 *   alcance permitido de Adarlan:    d ≤ 1.6 for some r05-* zone
 */
import biomas from '../../src/data/biomas.json'
import { criarGeografia, mulberry32 } from '../../src/lib/geografia'

export const W = 2400
export const H = 1680

export interface Geometria {
  /** Smallest distorted distance to a Terrasen zone, per pixel. */
  dT: Float32Array
  /** Smallest distorted distance to an Adarlan zone, per pixel. */
  dA: Float32Array
  /** Zone with the largest field weight (index into biomas.zonas), 255 when the default colour dominates (as buildField). */
  melhor: Uint8Array
  /** Land, away from the coastline ink (both painters ink 2 px around the coast). */
  terra: Uint8Array
  zonas: { id: string }[]
}

let cache: Geometria | undefined

export function geometria(): Geometria {
  if (cache) return cache
  const { elevacao, ruido } = criarGeografia(mulberry32(11), W, H, 'v3')
  const zonas = biomas.zonas as { id: string; cx: number; cy: number; rx: number; ry: number; peso?: number }[]
  const n = W * H
  const elev = new Float32Array(n)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) elev[y * W + x] = elevacao(x, y)
  const at = (x: number, y: number) => elev[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]!
  const dT = new Float32Array(n)
  const dA = new Float32Array(n)
  const melhor = new Uint8Array(n)
  const terra = new Uint8Array(n)
  const sm = (t: number) => t * t * (3 - 2 * t)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const nx = (x + 0.5) / W
      const ny = (y + 0.5) / H
      const wx = nx + 0.022 * ruido(nx * 5 + 3, ny * 5 + 3) + 0.01 * ruido(nx * 14, ny * 14)
      const wy = ny + 0.022 * ruido(nx * 5 + 13, ny * 5 + 13) + 0.01 * ruido(nx * 14 + 7, ny * 14)
      let t = Infinity
      let a = Infinity
      let bw = 0
      let bi = 255
      for (let i = 0; i < zonas.length; i++) {
        const z = zonas[i]!
        const d = Math.hypot((wx - z.cx) / z.rx, (wy - z.cy) / z.ry)
        if (z.id.startsWith('r03-')) t = Math.min(t, d)
        if (z.id.startsWith('r05-')) a = Math.min(a, d)
        if (d < 1.25) {
          const w = sm(Math.min(1, Math.max(0, (1.25 - d) / 0.75))) * (z.peso ?? 1)
          if (w > bw) {
            bw = w
            bi = i
          }
        }
      }
      const k = y * W + x
      dT[k] = t
      dA[k] = a
      melhor[k] = bw < 0.3 ? 255 : bi
      terra[k] = elev[k]! > 0 && at(x - 2, y) > 0 && at(x + 2, y) > 0 && at(x, y - 2) > 0 && at(x, y + 2) > 0 ? 1 : 0
    }
  }
  cache = { dT, dA, melhor, terra, zonas }
  return cache
}

export interface Alcance {
  diferentes: number
  /** Changed pixels inside the protected interior of Terrasen (must be 0). */
  noInteriorDeTerrasen: number
  /** Changed pixels beyond 1.6 of Adarlan's zones (must be 0). */
  foraDoAlcance: number
  caixa: [number, number, number, number] | null
  maiorDistanciaA: number
  menorDistanciaT: number
}

/** R4 on two RGBA buffers of the same render size. */
export function alcance(base: Uint8ClampedArray, outro: Uint8ClampedArray, mascara?: Uint8Array): Alcance {
  const g = geometria()
  let dif = 0
  let interior = 0
  let fora = 0
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -1
  let y1 = -1
  let maxA = 0
  let minT = Infinity
  for (let k = 0, i = 0; k < W * H; k++, i += 4) {
    if (base[i] === outro[i] && base[i + 1] === outro[i + 1] && base[i + 2] === outro[i + 2] && base[i + 3] === outro[i + 3]) continue
    dif++
    if (mascara) mascara[k] = 1
    const dt = g.dT[k]!
    const da = g.dA[k]!
    if (dt <= 1) interior++
    if (da > 1.6) fora++
    if (da > maxA) maxA = da
    if (dt < minT) minT = dt
    const x = k % W
    const y = (k / W) | 0
    if (x < x0) x0 = x
    if (y < y0) y0 = y
    if (x > x1) x1 = x
    if (y > y1) y1 = y
  }
  return { diferentes: dif, noInteriorDeTerrasen: interior, foraDoAlcance: fora, caixa: dif ? [x0, y0, x1, y1] : null, maiorDistanciaA: +maxA.toFixed(3), menorDistanciaT: dif ? +minT.toFixed(3) : 0 }
}
