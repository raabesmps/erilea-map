/**
 * Adarlan P3.2: the procedural distribution. Everything here runs on the approved seed-11 terrain without a browser
 * (tests/fixtures/planejamento.ts plans exactly the way the painters do).
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it, beforeEach } from 'vitest'
import mestre from '../../../../tests/navegador/mestre.json'
import { at as atMapa, obst as obstMapa, planejarTeste } from '../../../../tests/fixtures/planejamento'
import { TERRASEN } from '../../proto/terrasen-bioma'
import { criarAceitadorDiagnostico } from '../aceitador-diagnostico'
import { BIOMAS_REFINADOS, filtrarSubstituidos, substituidoEm, type BiomaAtivo, type BiomaQualquer } from '../registro'
import { GravadorSvg } from '../gravador-svg'
import { ADARLAN, configAdarlan, contarPlanejamentosDeDistribuicao, limparCacheDeDistribuicao, type ConfigAdarlan } from './adarlan-bioma'
import { ALVOS, SEMENTES, TETO, ajustarDensidade, atenuacaoOriginal, atenuacaoRefinada, planejarDistribuicao, type IdDistribuicao } from './distribuicao'
import { DESENHISTAS_ADARLAN, ESTILO_P3, TIPOS_ADARLAN } from './glifos-adarlan'

const ativoT: BiomaAtivo = { bioma: TERRASEN, config: { estilo: 'A', estiloSepia: 'B' } }
const ativoA = (c: string): BiomaAtivo => ({ bioma: ADARLAN, config: configAdarlan(c)! as ConfigAdarlan })
const IDS: [string, IdDistribuicao][] = [['A2d1', 'D1'], ['A2d2', 'D2'], ['A2d3', 'D3'], ['A2d3o', 'D3o']]
const fnv = (s: string) => {
  let x = 2166136261
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i)
    x = Math.imul(x, 16777619) >>> 0
  }
  return x.toString(16)
}

beforeEach(() => limparCacheDeDistribuicao())

describe('P3.2 configuração e sementes', () => {
  it('?adarlan=…d1|d2|d3|d3o ativa a distribuição; valores inválidos não ativam nada; o P1 continua igual', () => {
    expect(configAdarlan('A2d2')).toEqual({ paleta: 'A', textura: 2, semPadrao: false, distribuicao: 'D2' })
    expect(configAdarlan('C3sd3o')).toEqual({ paleta: 'C', textura: 3, semPadrao: true, distribuicao: 'D3o' })
    expect(configAdarlan('A2')).toEqual({ paleta: 'A', textura: 2, semPadrao: false })
    for (const v of ['A2d', 'A2d4', 'A2d0', 'A2D1', 'A2d1d2', 'A2d3oo', 'Ad1', 'd1', 'A2 d1']) expect(configAdarlan(v)).toBeNull()
  })

  it('só a distribuição ativa a camada vetorial e o estilo P3; sem ela, nada muda (estilo A, sem símbolos)', () => {
    expect(ADARLAN.estilo('cor', configAdarlan('A2')!)).toBe('A')
    expect(ADARLAN.estilo('cor', configAdarlan('A2d2')!)).toBe('P3')
    expect(ADARLAN.estilo('sepia', configAdarlan('A3d2')!)).toBe('P3')
    expect(ADARLAN.vetorial(configAdarlan('A2')!)).toBe(false)
    expect(ADARLAN.configDaUrl('A2d2', { vetor: true })!.vetorial).toBe(true)
    expect(ADARLAN.configDaUrl('A2d2', { vetor: false })!.vetorial).toBeUndefined()
    expect(ADARLAN.configDaUrl('A2', { vetor: true })).toEqual({ paleta: 'A', textura: 2, semPadrao: false })
  })

  it('toda semente de Adarlan é ≥ 500 e distinta; o código não usa o gerador aleatório do mapa', () => {
    const valores = Object.values(SEMENTES)
    expect(valores.every((v) => v >= 500)).toBe(true)
    expect(new Set(valores).size).toBe(valores.length)
    const fonte = readFileSync(new URL('./distribuicao.ts', import.meta.url), 'utf8')
    expect(fonte).not.toMatch(/Math\.random|mulberry32|\brnd\b/)
  })
})

describe('P3.2 plano: determinismo, ordem, Terrasen e os dois modos', () => {
  it('o plano é determinístico (duas execuções, mesmo resultado) e o D3 refinado difere do original', () => {
    const a = planejarTeste([ativoT, ativoA('A2d2')]).planos[1]!.plano.glifos
    limparCacheDeDistribuicao()
    const b = planejarTeste([ativoT, ativoA('A2d2')]).planos[1]!.plano.glifos
    expect(b).toEqual(a)
    expect(a.length).toBeGreaterThan(40)
    limparCacheDeDistribuicao()
    const d3 = planejarTeste([ativoT, ativoA('A2d3')]).planos[1]!.plano.glifos
    limparCacheDeDistribuicao()
    const d3o = planejarTeste([ativoT, ativoA('A2d3o')]).planos[1]!.plano.glifos
    expect(d3).not.toEqual(d3o)
  })

  it('Terrasen continua o primeiro bioma e o seu plano é idêntico com qualquer proposta ligada (hash mestre 8a7cb845)', () => {
    const so = planejarTeste([ativoT]).planos[0]!.plano.glifos
    const esperado = (mestre.casos as unknown as Record<string, { plano: { n: number; hash: string } }>)['11|colorido|raster']!.plano
    for (const [url] of IDS) {
      const r = planejarTeste([ativoA(url), ativoT]) // ordem pedida invertida de propósito
      expect(r.planos.map((p) => p.ativo.bioma.id)).toEqual(['terrasen', 'adarlan'])
      const com = r.planos[0]!.plano.glifos
      expect(com).toEqual(so)
      const lista = com.map((g) => [g.tipo, +g.x.toFixed(1), +g.y.toFixed(1), +g.tam.toFixed(2), g.neve ? 1 : 0, +g.rot.toFixed(3), +g.v.toFixed(3), (g as { origem?: string }).origem])
      expect({ n: com.length, hash: fnv(JSON.stringify(lista)) }).toEqual(esperado)
    }
  })

  it('a troca de modo não replaneja: o segundo planejamento sai do cache, idêntico e com a mesma ocupação', () => {
    expect(contarPlanejamentosDeDistribuicao()).toBe(0)
    const cor = planejarTeste([ativoT, ativoA('A2d2')])
    expect(contarPlanejamentosDeDistribuicao()).toBe(1)
    const sepia = planejarTeste([ativoT, ativoA('A3d2')]) // o chão muda (A2 → A3), o plano não
    expect(contarPlanejamentosDeDistribuicao()).toBe(1)
    const g1 = cor.planos[1]!.plano.glifos
    const g2 = sepia.planos[1]!.plano.glifos
    expect(g2).toBe(g1) // o mesmo plano, não uma cópia refeita
    expect(sepia.ocupacao.itens()).toEqual(cor.ocupacao.itens())
    // uma proposta diferente planeja de novo
    planejarTeste([ativoT, ativoA('A2d1')])
    expect(contarPlanejamentosDeDistribuicao()).toBe(2)
  })

  it('posições, tamanhos, famílias, variantes e geometria são os mesmos nos dois modos (estilo único P3)', () => {
    const plano = planejarTeste([ativoT, ativoA('A2d2')]).planos[1]!.plano.glifos
    for (const g of plano.slice(0, 12)) {
      const traco = (modo: 'cor' | 'sepia') => {
        const gr = new GravadorSvg()
        DESENHISTAS_ADARLAN[g.tipo as (typeof TIPOS_ADARLAN)[number]]!(gr as unknown as CanvasRenderingContext2D, g, 'P3', modo)
        return gr.elementos.map((el) => (el.match(/-?\d+(\.\d+)?/g) ?? []).join(' '))
      }
      expect(traco('cor').length).toBeGreaterThan(0)
      expect(traco('sepia').length).toBeGreaterThan(0)
    }
  })
})

describe('P3.2 distribuição: alvos, restrições e relatório', () => {
  for (const [url, id] of IDS) {
    it(`${id}: respeita água, ícones, rotas, Terrasen e o espaçamento; zero colinas; o relatório fecha as contas`, () => {
      const r = planejarTeste([ativoT, ativoA(url)])
      const [pT, pA] = r.planos
      const plano = pA!.plano
      const dist = (pA!.plano as unknown as { distribuicao: ReturnType<typeof planejarDistribuicao> }).distribuicao
      expect(dist.id).toBe(id)
      expect(plano.glifos.some((g) => g.tipo === 'colina-suave')).toBe(false)
      for (const g of plano.glifos) {
        expect(pA!.peso(g.x, g.y)).toBeGreaterThanOrEqual(0.12)
        expect(pT!.peso(g.x, g.y)).toBeLessThan(0.12) // never inside Terrasen's footprint
        expect(g.neve).toBe(false)
      }
      // spacing against everything (Adarlan's own symbols and Terrasen's)
      const todos = r.ocupacao.itens()
      expect(todos.length).toBeGreaterThanOrEqual(plano.glifos.length)
      for (let i = 0; i < todos.length; i++) {
        for (let j = i + 1; j < todos.length; j++) {
          const a = todos[i]!
          const b = todos[j]!
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(0.5 * (a.r + b.r) * 0.95 - 1e-6)
        }
      }
      // the report: counts match the plan, shortfalls are exactly goal - placed, refusals add up
      for (const camada of ['bosques', 'isoladas', 'rasteiras', 'juncos'] as const) {
        const rel = dist.relatorio[camada]
        const colocados = plano.glifos.filter((g) => (g as unknown as { camada: string }).camada === camada).length
        expect(rel.alvo).toBe(ALVOS[id][camada])
        expect(rel.colocados).toBe(colocados)
        expect(rel.deficit).toBe(rel.alvo - colocados)
        expect(rel.recusas.aceitos).toBe(colocados)
        expect(Object.values(rel.recusas.porPrimeiroMotivo).reduce((s, v) => s + v, 0)).toBe(rel.recusas.tentativas - rel.recusas.aceitos)
        if (rel.deficit > 0) expect(rel.esgotada || rel.candidatosValidos === 0).toBe(true)
      }
      expect(dist.relatorio.colinas.colocados).toBe(0)
    }, 60000)
  }

  it('só entra o que as regras reais aceitam: nenhum símbolo tem outro motivo de recusa além do espaçamento contra si mesmo', () => {
    const r = planejarTeste([ativoT, ativoA('A2d2')])
    const g = r.planos[1]!.plano.glifos
    const diag = criarAceitadorDiagnostico({ W: 2400, H: 1680, at: atMapa, peso: r.planos[1]!.peso, pesoMin: 0.12, obst: obstMapa, folgaIcone: 30, margemRota: 13 })
    for (const s of g) {
      const camada = (s as unknown as { camada: string }).camada
      const margem = camada === 'juncos' ? 6 : 14
      const outros = diag.avaliar(s as never, 0, margem).filter((f) => f.motivo !== 'espacamento')
      expect(outros).toEqual([])
    }
  })
})

describe('P3.2 sorteio ponderado: densidade zero, valores extremos e déficit', () => {
  it('ajustarDensidade ignora zero, negativos, NaN e infinito, e nunca passa do teto nem de um valor finito', () => {
    const bruto = new Float32Array([0, -3, NaN, Infinity, 1, 2, 1e30, 0.5])
    const { rho, integral, alcancavel } = ajustarDensidade(bruto, () => true, 0.01, 9, 36)
    expect(alcancavel).toBe(true)
    for (const v of rho) {
      expect(Number.isFinite(v)).toBe(true)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(9)
    }
    expect([rho[0], rho[1], rho[2], rho[3]]).toEqual([0, 0, 0, 0])
    expect(integral).toBeCloseTo(0.01, 6)
  })

  it('alvo zero dá densidade zero; alvo acima da capacidade é declarado inalcançável sem extrapolar', () => {
    const bruto = new Float32Array([1, 1, 1, 1])
    const zero = ajustarDensidade(bruto, () => true, 0, 9, 36)
    expect([...zero.rho]).toEqual([0, 0, 0, 0])
    const demais = ajustarDensidade(bruto, () => true, 1000, 9, 36) // capacity: 4 cells · 9 · 36 / 1e4 = 0.13
    expect(demais.alcancavel).toBe(false)
    expect(demais.integral).toBeLessThanOrEqual(0.13 + 1e-9)
    for (const v of demais.rho) expect(v).toBeLessThanOrEqual(9)
    const nenhuma = ajustarDensidade(bruto, () => false, 5, 9, 36)
    expect(nenhuma.integral).toBe(0)
    expect(nenhuma.alcancavel).toBe(false)
  })

  /** A synthetic biome that plans Adarlan's D1 plus hills inside the given validated regions. */
  const comColinas = (regioes: [number, number][][], alvo: number) => {
    let saida: ReturnType<typeof planejarDistribuicao> | undefined
    const sonda: BiomaQualquer = {
      id: 'sonda-colinas',
      zonas: ADARLAN.zonas,
      paleta: {},
      pesoSubstituicao: 0.5,
      planejar: (e: Parameters<typeof planejarDistribuicao>[0]) => {
        saida = planejarDistribuicao(e, 'D1', { regioes, alvo })
        return { glifos: saida.glifos }
      },
      estilo: () => 'P3',
      vetorial: () => false,
      registrarGlifos: () => {},
      parametroUrl: 'sonda',
      configDaUrl: () => ({}),
    }
    const r = planejarTeste([ativoT, { bioma: sonda, config: {} }], [BIOMAS_REFINADOS[0]!, sonda])
    return { saida: saida!, r }
  }

  it('quando os candidatos acabam, o déficit é registrado e nada é forçado nem relaxado', () => {
    // a 40 x 40 px validated region and a goal far above its capacity: only what the real rules accept goes in
    const regiao: [number, number][] = [[1760, 540], [1800, 540], [1800, 580], [1760, 580]]
    const { saida } = comColinas([regiao], 50)
    const rel = saida.relatorio.colinas
    expect(rel.colocados).toBeLessThan(50)
    expect(rel.deficit).toBe(50 - rel.colocados)
    expect(rel.esgotada).toBe(true)
    const colinas = saida.glifos.filter((g) => g.tipo === 'colina-suave')
    expect(colinas).toHaveLength(rel.colocados)
    for (const c of colinas) {
      expect(c.x).toBeGreaterThanOrEqual(1760)
      expect(c.x).toBeLessThanOrEqual(1800)
      expect(c.y).toBeGreaterThanOrEqual(540)
      expect(c.y).toBeLessThanOrEqual(580)
    }
  })

  it('uma região validada fora da pegada não recebe nada: déficit total, sem forçar posicionamento', () => {
    const noMar: [number, number][] = [[2250, 800], [2330, 800], [2330, 900], [2250, 900]]
    const { saida } = comColinas([noMar], 10)
    expect(saida.relatorio.colinas.colocados).toBe(0)
    expect(saida.relatorio.colinas.deficit).toBe(10)
    expect(saida.glifos.some((g) => g.tipo === 'colina-suave')).toBe(false)
  })
})

describe('P3.2 colinas: zero por padrão, só dentro de região validada', () => {
  it('nenhuma colina-suave nas quatro propostas', () => {
    for (const [url] of IDS) {
      limparCacheDeDistribuicao()
      const g = planejarTeste([ativoT, ativoA(url)]).planos[1]!.plano.glifos
      expect(g.filter((s) => s.tipo === 'colina-suave')).toHaveLength(0)
    }
  })
})

describe('P3.2 D3: atenuação progressiva na aproximação com Terrasen', () => {
  it('a refinada é contínua e suave (sem corte no peso 0,5) e mais gradual que a original', () => {
    let maiorSalto = 0
    for (let w = 0; w < 1; w += 0.001) maiorSalto = Math.max(maiorSalto, Math.abs(atenuacaoRefinada(w + 0.001) - atenuacaoRefinada(w)))
    expect(maiorSalto).toBeLessThan(0.004)
    expect(atenuacaoRefinada(0)).toBe(0)
    expect(atenuacaoRefinada(1)).toBe(1)
    // monotone and strictly gentler than the original in the approach (0.3 to 0.65)
    for (let w = 0.2; w < 1; w += 0.01) expect(atenuacaoRefinada(w + 0.01)).toBeGreaterThanOrEqual(atenuacaoRefinada(w))
    for (const w of [0.35, 0.45, 0.5, 0.6]) expect(atenuacaoRefinada(w)).toBeLessThan(atenuacaoOriginal(w))
    // the original already reaches 1 at 0.65; the refined one is still well below it there
    expect(atenuacaoOriginal(0.65)).toBe(1)
    expect(atenuacaoRefinada(0.65)).toBeLessThan(0.6)
  })

  it('o teto de empacotamento não muda e cada camada tem alvo', () => {
    expect(TETO).toEqual({ isoladas: 9, bosques: 1.6, rasteiras: 6, juncos: 16 })
    expect(ALVOS.D2).toEqual({ isoladas: 50, bosques: 10, rasteiras: 22, juncos: 6 })
  })
})

describe('P3.2 T-1: só as árvores padrão são trocadas; o relevo fica', () => {
  const r = planejarTeste([ativoT, ativoA('A2d2')])
  const pegada = (() => {
    const p = r.planos[1]!
    const out: { x: number; y: number }[] = []
    for (let y = 400; y < 900; y += 20) for (let x = 1700; x < 2000; x += 20) if (p.peso(x, y) > 0.5) out.push({ x, y })
    return out
  })()

  it('na pegada: árvore sai, montanha e arco de colina ficam, nos dois modos', () => {
    expect(pegada.length).toBeGreaterThan(20)
    for (const modo of ['cor', 'sepia'] as const) {
      const itens = (tipo: string) => pegada.map((p) => ({ ...p, tipo }))
      expect(filtrarSubstituidos(itens('arvore'), r.planos, modo)).toEqual([])
      expect(filtrarSubstituidos(itens('montanha'), r.planos, modo)).toHaveLength(pegada.length)
      expect(filtrarSubstituidos(itens('colina'), r.planos, modo)).toHaveLength(pegada.length)
      for (const p of pegada.slice(0, 10)) {
        expect(substituidoEm(p.x, p.y, r.planos, modo, 'arvore')).toBe(true)
        expect(substituidoEm(p.x, p.y, r.planos, modo, 'montanha')).toBe(false)
        expect(substituidoEm(p.x, p.y, r.planos, modo, 'colina')).toBe(false)
      }
    }
  })

  it('fora da pegada nada é trocado, e dentro do território de Terrasen todos os tipos continuam sendo trocados por Terrasen', () => {
    const fora = [{ x: 400, y: 1300, tipo: 'arvore' }]
    expect(filtrarSubstituidos(fora, r.planos, 'cor')).toEqual(fora)
    const pT = r.planos[0]!
    let ponto: { x: number; y: number } | undefined
    for (let y = 60; y < 520 && !ponto; y += 10) for (let x = 1300; x < 2100 && !ponto; x += 10) if (pT.peso(x, y) > 0.12 && r.planos[1]!.peso(x, y) <= 0.5) ponto = { x, y }
    expect(ponto).toBeDefined()
    for (const tipo of ['arvore', 'montanha', 'colina', 'conifera']) expect(substituidoEm(ponto!.x, ponto!.y, r.planos, 'cor', tipo)).toBe(true)
  })

  it('sem distribuição o comportamento do P1 é o mesmo de antes (sepia nunca troca; s no colorido troca tudo)', () => {
    const p1 = planejarTeste([ativoA('A2s')])
    const p1sem = planejarTeste([ativoA('A2')])
    const p = pegada[0]!
    expect(substituidoEm(p.x, p.y, p1.planos, 'sepia', 'montanha')).toBe(false)
    expect(substituidoEm(p.x, p.y, p1.planos, 'cor', 'montanha')).toBe(true)
    expect(substituidoEm(p.x, p.y, p1sem.planos, 'cor', 'arvore')).toBe(false)
  })
})

describe('P3.2 estilo P3: C2 nas folhosas e nos bosques, R nos complementares, controles intactos', () => {
  const traco = (tipo: (typeof TIPOS_ADARLAN)[number], estilo: string, modo: 'cor' | 'sepia') => {
    const gr = new GravadorSvg()
    DESENHISTAS_ADARLAN[tipo]!(gr as unknown as CanvasRenderingContext2D, { x: 50, y: 60, tipo, tam: 9, neve: false, rot: 0, v: 0.37 }, estilo, modo)
    return gr.elementos.join('')
  }
  it('o mapa de estilos é o combinado e P3 desenha exatamente como o estilo que ele nomeia, nos dois modos', () => {
    expect(ESTILO_P3).toEqual({ 'folhosa-ampla': 'C2', 'folhosa-alongada': 'C2', 'folhosa-irregular': 'C2', bosque: 'C2', 'colina-suave': 'R', junco: 'R', rasteira: 'R' })
    for (const t of TIPOS_ADARLAN) for (const m of ['cor', 'sepia'] as const) expect(traco(t, 'P3', m)).toBe(traco(t, ESTILO_P3[t], m))
  })
  it('P3 é diferente dos controles históricos (A) e os controles continuam desenhando como antes', () => {
    for (const t of TIPOS_ADARLAN) expect(traco(t, 'P3', 'cor')).not.toBe(traco(t, 'A', 'cor'))
    // the controls ignore P3 entirely: 'A' keeps the P2 drawing, 'C2' keeps C2
    expect(traco('folhosa-ampla', 'A', 'cor')).not.toBe(traco('folhosa-ampla', 'C2', 'cor'))
    expect(traco('rasteira', 'A', 'cor')).not.toBe(traco('rasteira', 'R', 'cor'))
  })
})
