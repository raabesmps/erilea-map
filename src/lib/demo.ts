import { configAdarlan } from './biomas/adarlan/adarlan-bioma'
import type { VariacaoTerrasen } from './proto/terrasen'

/**
 * Public demo build (`vite build --mode demo`, which reads .env.demo). Only this build shows Terrasen and the
 * experimental Adarlan without URL parameters. Every other build (and `npm run dev`) keeps both off by default.
 */
export const DEMO = import.meta.env.VITE_DEMO === '1'

/** Terrasen variation used when the URL says nothing: A in colour and B in sepia, in the demo only. */
export const TERRASEN_PADRAO: VariacaoTerrasen | null = DEMO ? 'AB' : null

/**
 * ?terrasen=A|B|C|AB picks a variation, ?terrasen=off switches Terrasen off (to compare with the original map
 * in the demo); anything else falls back to the build default.
 */
export function resolverTerrasen(param: unknown, padrao: VariacaoTerrasen | null = TERRASEN_PADRAO): VariacaoTerrasen | null {
  if (param === 'A' || param === 'B' || param === 'C' || param === 'AB') return param
  if (param === 'off') return null
  return padrao
}

/**
 * The approved Adarlan composition (D3r) uses a different ground texture in each mode, so it is not one `?adarlan=`
 * value: this name stands for the pair and `adarlanNoModo` picks the right one when a mode is painted.
 */
export const ADARLAN_D3R = 'D3r'

export const ADARLAN_PADRAO: string | null = DEMO ? ADARLAN_D3R : null

/**
 * ?adarlan=off switches Adarlan off (the map of the Terrasen demo); a valid experimental value is used as written;
 * anything else falls back to the build default.
 */
export function resolverAdarlan(param: unknown, padrao: string | null = ADARLAN_PADRAO): string | null {
  if (typeof param === 'string' && configAdarlan(param)) return param
  if (param === 'off') return null
  return padrao
}

export function adarlanNoModo(valor: string | null, estilo: 'colorido' | 'classico'): string | null {
  if (valor !== ADARLAN_D3R) return valor
  return estilo === 'colorido' ? 'A2d3r' : 'A3d3r'
}
