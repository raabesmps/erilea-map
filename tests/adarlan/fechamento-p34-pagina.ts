/**
 * Page-side checks of P3.4 (closing of P3): the three separate "open ground" measures per mode, determinism of the D3r plan on the
 * canonical and the stress seeds, zero effective collisions, and proof that observing/caching the relief leaves the original
 * render's random stream (and Terrasen) untouched. It draws nothing new and changes no composition: it only measures.
 */
import { renderTerrain, limparSondagensDeRelevo } from '../../src/lib/terreno'
import { ativosDoEstado } from '../../src/lib/biomas/registro'
import { desenharGlifo } from '../../src/lib/biomas/glifos'
import { limparCacheDeDistribuicao } from '../../src/lib/biomas/adarlan/adarlan-bioma'
import type { PlanoDistribuicao } from '../../src/lib/biomas/adarlan/distribuicao'
import type { SimboloRelevo } from '../../src/lib/biomas/bioma'
import type { ModoDesenho } from '../../src/lib/biomas/tipos'
import { H, W, r1, render, type Render } from './composicoes-p32-pagina'
import { ESTRESSE, SEMENTE_CANONICA, colisoes, desenharRelevo, planejarSemente, solo } from './refinamento-p33-pagina'

const fnv = (s: string) => {
  let x = 2166136261
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i)
    x = Math.imul(x, 16777619) >>> 0
  }
  return x.toString(16)
}
const impressao = (d: PlanoDistribuicao) => fnv(d.glifos.map((g) => `${g.tipo}:${g.x.toFixed(4)},${g.y.toFixed(4)},${g.tam.toFixed(4)},${g.v.toFixed(4)}`).join(';'))
const hashDoCanvas = (cv: HTMLCanvasElement) => {
  const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data
  let x = 2166136261
  for (let i = 0; i < d.length; i += 3) {
    x ^= d[i]!
    x = Math.imul(x, 16777619) >>> 0
  }
  return x.toString(16)
}

/** Ink actually drawn in a mode over Adarlan's footprint window: the new glyphs and the default relief of THAT mode. */
function areasPorTinta(r: Render, controle: PlanoDistribuicao) {
  const d = r.dist!
  const c = d.campos
  const j = c.janela
  const w = j.nx * j.passo
  const h = j.ny * j.passo
  const mascara = (desenha: (ctx: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d', { willReadFrequently: true })!
    ctx.translate(-j.x0, -j.y0)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    desenha(ctx)
    const a = ctx.getImageData(0, 0, w, h).data
    const m = new Uint8Array(w * h)
    for (let i = 0; i < m.length; i++) m[i] = a[i * 4 + 3]! > 90 ? 1 : 0
    return m
  }
  const tintaGlifos = mascara((ctx) => d.glifos.forEach((g) => desenharGlifo(ctx, g, 'P3', r.modo)))
  const relevo = r.padrao.filter((s) => s.tipo === 'montanha' || s.tipo === 'colina') as SimboloRelevo[]
  const tintaRelevo = mascara((ctx) => relevo.forEach((s) => desenharRelevo(ctx, s)))
  const n = j.nx * j.ny
  const cel = (m: Uint8Array, k: number) => {
    const x0 = (k % j.nx) * j.passo
    const y0 = Math.floor(k / j.nx) * j.passo
    for (let y = y0; y < y0 + j.passo; y++) for (let x = x0; x < x0 + j.passo; x++) if (m[y * w + x]) return true
    return false
  }
  // 1 glyph ink · 2 default-relief ink only · 3 no ink (visually open)
  const cl = new Uint8Array(n)
  let pegada = 0
  let comGlifo = 0
  let soRelevo = 0
  let livre = 0
  let indispLivre = 0
  let indisp = 0
  for (let k = 0; k < n; k++) {
    if (!c.terra[k] || c.wA[k]! < 0.12 || c.wT[k]! >= 0.12) continue
    pegada++
    const naoAceita = !c.aceitavel.isoladas[k]
    if (naoAceita) indisp++
    const g = cel(tintaGlifos, k)
    const rl = cel(tintaRelevo, k)
    if (g) { cl[k] = 1; comGlifo++ } else if (rl) { cl[k] = 2; soRelevo++ } else { cl[k] = 3; livre++; if (naoAceita) indispLivre++ }
  }
  const dist = new Float32Array(n).fill(1e9)
  for (let k = 0; k < n; k++) if (cl[k] !== 3) dist[k] = 0
  const at = (i: number, jj: number) => (i < 0 || jj < 0 || i >= j.nx || jj >= j.ny ? 0 : dist[jj * j.nx + i]!)
  for (let jj = 0; jj < j.ny; jj++) for (let i = 0; i < j.nx; i++) { const k = jj * j.nx + i; if (dist[k] === 0) continue; dist[k] = Math.min(dist[k]!, at(i - 1, jj) + 1, at(i, jj - 1) + 1, at(i - 1, jj - 1) + 1.414, at(i + 1, jj - 1) + 1.414) }
  for (let jj = j.ny - 1; jj >= 0; jj--) for (let i = j.nx - 1; i >= 0; i--) { const k = jj * j.nx + i; if (dist[k] === 0) continue; dist[k] = Math.min(dist[k]!, at(i + 1, jj) + 1, at(i, jj + 1) + 1, at(i + 1, jj + 1) + 1.414, at(i - 1, jj + 1) + 1.414) }
  let m = 0
  for (let k = 0; k < n; k++) if (cl[k] === 3) m = Math.max(m, dist[k]!)
  const planner = solo(d, controle)
  return {
    pegadaPx2: pegada * j.passo * j.passo,
    // (a) unavailable for vegetation: refused by the real rules or by the preserved relief
    indisponivelParaVegetacaoPct: r1((indisp / pegada) * 100),
    indisponivelPorRegraPct: planner.restritoPorRegraPct,
    indisponivelSoPeloRelevoPct: planner.restritoSoPeloRelevoPct,
    // (b) naturally open according to the planner's constraints (available and no canopy within 30 px)
    abertoNaturalSegundoOPlanejadorPct: planner.abertoNaturalPct,
    // (c) visually open according to the ink really drawn in THIS mode (cells of 6 px with no glyph ink and no default-relief ink)
    visualmenteAbertaPct: r1((livre / pegada) * 100),
    comTintaDeGlifoPct: r1((comGlifo / pegada) * 100),
    soComTintaDeRelevoPct: r1((soRelevo / pegada) * 100),
    maiorCirculoVisualmenteAbertoDiametroPx: Math.round(m * j.passo * 2),
    // the ground the planner calls unavailable is mostly NOT visually full: how much of it carries no ink at all
    indisponivelMasVisualmenteAbertoPct: indisp ? r1((indispLivre / indisp) * 100) : 0,
  }
}

export async function gerar(): Promise<{ imagens: Record<string, string>; dados: unknown }> {
  const dados: Record<string, unknown> = {}
  const modos: ModoDesenho[] = ['cor', 'sepia']
  const R: Record<string, Record<string, Render>> = { cor: {}, sepia: {} }
  for (const m of modos) for (const q of ['off', 'D3', 'D3a', 'D3r'] as const) R[m]![q] = render(m, q)

  // ---- 1. frozen fingerprint of the canonical D3r plan, both modes ----
  dados.impressaoDaD3rNaSemente11 = { cor: impressao(R.cor!.D3r!.dist!), sepia: impressao(R.sepia!.D3r!.dist!), congelada: '7f407158', glifos: R.cor!.D3r!.dist!.glifos.length }

  // ---- 2. the three separate open-ground measures, per mode ----
  const areas: Record<string, unknown> = {}
  for (const q of ['D3', 'D3a', 'D3r']) areas[q] = Object.fromEntries(modos.map((m) => [m, areasPorTinta(R[m]![q]!, R.cor!.D3!.dist!)]))
  dados.tresMedidasDeSoloLivre = areas

  // ---- 3. determinism, no deficit, zero effective collisions, per evaluated seed ----
  const sementes: Record<string, unknown> = {}
  for (const seed of [SEMENTE_CANONICA, ...ESTRESSE]) {
    limparCacheDeDistribuicao()
    const a = planejarSemente(seed, 'D3r')
    limparCacheDeDistribuicao()
    limparSondagensDeRelevo() // the relief is observed again from scratch
    const b = planejarSemente(seed, 'D3r')
    const col = colisoes(a.dist.glifos, a.relevo, 'cor') // against the union of both modes (a superset of what each mode draws)
    const deficits = Object.entries(a.dist.relatorio).filter(([k]) => k !== 'colinas').map(([k, v]) => [k, v.deficit] as const)
    sementes[seed === SEMENTE_CANONICA ? '11 (canônica)' : `${seed} (estresse)`] = {
      impressao: impressao(a.dist),
      deterministico: JSON.stringify(a.dist.glifos) === JSON.stringify(b.dist.glifos) && JSON.stringify(a.relevo) === JSON.stringify(b.relevo),
      relevoObservadoIgualNasDuasVezes: JSON.stringify(a.relevo) === JSON.stringify(b.relevo),
      deficitTotal: deficits.reduce((s, [, v]) => s + v, 0),
      colisoesEfetivasContraAUniaoDosModos: col.efetivas,
      leves: col.leves,
      soCaixa: col.soCaixa,
      glifos: a.dist.glifos.length,
    }
  }
  dados.sementes = sementes
  dados.impressaoDaD3rCoincideComACongelada = (sementes['11 (canônica)'] as { impressao: string }).impressao === '7f407158'

  // ---- 4. observing and caching the relief does not touch the original render's random stream ----
  const terrasen = ativosDoEstado({ terrasen: 'AB' }, { vetor: true })
  const so = (estilo: 'colorido' | 'classico') => hashDoCanvas(renderTerrain(W, H, 11, estilo, 'v3', 'alta', { ativos: terrasen }))
  const antes = { cor: so('colorido'), sepia: so('classico') }
  limparSondagensDeRelevo()
  for (const m of modos) render(m, 'D3r') // triggers (and caches) the observation
  const depois = { cor: so('colorido'), sepia: so('classico') }
  limparSondagensDeRelevo()
  const semCache = { cor: so('colorido'), sepia: so('classico') }
  const padraoIgual = (m: string) => JSON.stringify(R[m]!.off!.padrao) === JSON.stringify(R[m]!.D3r!.padrao)
  const terrasenIgual = (m: string) => JSON.stringify(R[m]!.off!.planos.find((p) => p.ativo.bioma.id === 'terrasen')!.plano.glifos) === JSON.stringify(R[m]!.D3r!.planos.find((p) => p.ativo.bioma.id === 'terrasen')!.plano.glifos)
  dados.fluxoAleatorioIntacto = {
    imagemSoComTerrasen: { antes, depoisDeObservarECachear: depois, depoisDeLimparOCache: semCache },
    imagensIguais: antes.cor === depois.cor && antes.sepia === depois.sepia && antes.cor === semCache.cor && antes.sepia === semCache.sepia,
    simbolosPadraoIguaisComEmSemD3r: { cor: padraoIgual('cor'), sepia: padraoIgual('sepia') },
    planoDeTerrasenIgualComEmSemD3r: { cor: terrasenIgual('cor'), sepia: terrasenIgual('sepia') },
    simbolosPadraoObservados: { cor: R.cor!.D3r!.padrao.length, sepia: R.sepia!.D3r!.padrao.length },
  }
  return { imagens: {}, dados }
}
