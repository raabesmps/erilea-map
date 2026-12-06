/**
 * Diagnostic acceptor (P3.2): the SAME acceptance rules as `criarAceitador`, but it says WHY a symbol is refused (every failing
 * reason, in the order of the rules) and keeps the counts. It is a separate object on purpose: Terrasen keeps using
 * `criarAceitador` unchanged, and both run the single rule list `regrasDoAceitador`, so there is no second copy that could drift.
 *
 * `tentar` accepts exactly when the real acceptor would (an invariant checked by tests over limits, order and multiple reasons)
 * and records the symbol in the shared occupation the same way. Nothing here uses randomness.
 */
import { criarOcupacao } from './ocupacao'
import { MOTIVOS, obstaculosDoMapa, regrasDoAceitador, type EntradaAceitador, type Motivo } from './aceitador'

export interface Falha {
  motivo: Motivo
  detalhe?: string
}

export interface ResultadoDiagnostico {
  aceito: boolean
  /** Every rule that failed, in the order of the rules (empty when accepted). The first one is what the real acceptor reports. */
  falhas: Falha[]
}

export interface ContagemRecusas {
  tentativas: number
  aceitos: number
  /** Refusals by FIRST failing reason (they add up to `tentativas - aceitos`). */
  porPrimeiroMotivo: Record<Motivo, number>
  /** Refusals in which each reason was present, alone or together with others (they can add up to more than the refusals). */
  porMotivoPresente: Record<Motivo, number>
  /** Refusals with more than one failing reason. */
  comVariosMotivos: number
}

export interface AceitadorDiagnostico<G extends { x: number; y: number; tam: number }> {
  /** Evaluates every rule without recording anything. */
  avaliar(g: G, r: number, margem: number): Falha[]
  /** Same decision as the real acceptor; records the symbol when accepted and always updates the counts. */
  tentar(g: G, r: number, margem: number): ResultadoDiagnostico
  glifos: G[]
  ocupacao: ReturnType<typeof criarOcupacao>
  contagem(): ContagemRecusas
}

const zerar = () => Object.fromEntries(MOTIVOS.map((m) => [m, 0])) as Record<Motivo, number>

export function criarAceitadorDiagnostico<G extends { x: number; y: number; tam: number }>(e: EntradaAceitador): AceitadorDiagnostico<G> {
  const ocupacao = e.ocupacao ?? criarOcupacao()
  const { pinsPx, rotasPx } = obstaculosDoMapa(e.W, e.H)
  const regras = regrasDoAceitador(e, pinsPx, rotasPx, ocupacao)
  const glifos: G[] = []
  const c: ContagemRecusas = { tentativas: 0, aceitos: 0, porPrimeiroMotivo: zerar(), porMotivoPresente: zerar(), comVariosMotivos: 0 }
  const avaliar = (g: G, r: number, margem: number): Falha[] => {
    const falhas: Falha[] = []
    for (const regra of regras) {
      const f = regra.testa(g, r, margem)
      if (f) falhas.push(f.detalhe ? { motivo: regra.motivo, detalhe: f.detalhe } : { motivo: regra.motivo })
    }
    return falhas
  }
  const tentar = (g: G, r: number, margem: number): ResultadoDiagnostico => {
    const falhas = avaliar(g, r, margem)
    c.tentativas++
    if (falhas.length === 0) {
      ocupacao.ocupar(g.x, g.y, r)
      glifos.push(g)
      c.aceitos++
      return { aceito: true, falhas }
    }
    c.porPrimeiroMotivo[falhas[0]!.motivo]++
    for (const f of falhas) c.porMotivoPresente[f.motivo]++
    if (falhas.length > 1) c.comVariosMotivos++
    return { aceito: false, falhas }
  }
  return { avaliar, tentar, glifos, ocupacao, contagem: () => ({ ...c, porPrimeiroMotivo: { ...c.porPrimeiroMotivo }, porMotivoPresente: { ...c.porMotivoPresente } }) }
}
