/**
 * Adarlan, prototype P1 (ground identity): the configuration, its place in the registry, and the guarantees that do not need a
 * browser. The pixel reach (R4: 0 pixels inside Terrasen, nothing beyond 1.6 of Adarlan's zones) is in tests/navegador/adarlan-r4.pw.ts.
 */
import { describe, expect, it } from 'vitest'
import biomas from '../../../data/biomas.json'
import mestre from '../../../../tests/navegador/mestre.json'
import { planejarTeste } from '../../../../tests/fixtures/planejamento'
import { TERRASEN } from '../../proto/terrasen-bioma'
import { aplicarPaletas, ativosDoEstado, BIOMAS_REFINADOS, filtrarSubstituidos, substituidoEm, validarRegistro, type BiomaAtivo } from '../registro'
import { ADARLAN, configAdarlan, type ConfigAdarlan } from './adarlan-bioma'
import { distorcer, fbm, PALETAS_ADARLAN } from './chao'

const ids = biomas.zonas.map((z) => z.id)
const ativoT: BiomaAtivo = { bioma: TERRASEN, config: { estilo: 'A', estiloSepia: 'B' } }
const ativoA = (c: ConfigAdarlan): BiomaAtivo => ({ bioma: ADARLAN, config: c })
const fnv = (s: string) => {
  let x = 2166136261
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i)
    x = Math.imul(x, 16777619) >>> 0
  }
  return x.toString(16)
}

describe('Adarlan P1: configuração pelo parâmetro experimental ?adarlan=', () => {
  it('aceita paleta A|B|C, textura 0..3 e o sufixo s (só colorido: sem símbolos padrão)', () => {
    expect(configAdarlan('A1')).toEqual({ paleta: 'A', textura: 1, semPadrao: false })
    expect(configAdarlan('C3s')).toEqual({ paleta: 'C', textura: 3, semPadrao: true })
    expect(configAdarlan('B0')).toEqual({ paleta: 'B', textura: 0, semPadrao: false })
  })

  it('valores inválidos não ativam nada (o mapa padrão continua igual)', () => {
    for (const v of ['', 'A', 'D1', 'A4', 'a1', 'A1S', 'A1ss', 'AB', ' A1']) expect(configAdarlan(v)).toBeNull()
    expect(ativosDoEstado({ adarlan: 'X9' }, { vetor: true })).toEqual([])
    expect(ativosDoEstado({}, { vetor: true })).toEqual([])
  })

  it('com Terrasen e Adarlan, a ordem é a do registro (Terrasen primeiro), qualquer que seja a ordem dos parâmetros', () => {
    const r = ativosDoEstado({ adarlan: 'A2', terrasen: 'AB' }, { vetor: true })
    expect(r.map((a) => a.bioma.id)).toEqual(['terrasen', 'adarlan'])
  })
})

describe('Adarlan P1: registro e propriedade das zonas', () => {
  it('o registro de produção continua sem problemas; Adarlan possui exatamente as zonas r05-*', () => {
    expect(validarRegistro(BIOMAS_REFINADOS, ids)).toEqual([])
    expect(ids.filter((id) => ADARLAN.zonas(id)).sort()).toEqual(['r05-adarlan', 'r05-adarlan-campos'])
  })

  it('as três paletas só alteram zonas de Adarlan e só a cor da copa (o chão é repintado com proteção, em chao.ts)', () => {
    for (const p of ['A', 'B', 'C'] as const) {
      const pal = ADARLAN.paletaDe!({ paleta: p, textura: 0, semPadrao: false })
      for (const [zona, parte] of Object.entries(pal)) {
        expect(ADARLAN.zonas(zona)).toBe(true)
        expect(Object.keys(parte)).toEqual(['arv'])
        expect(parte.arv).toBe(PALETAS_ADARLAN[p].copa)
      }
    }
  })

  it('as paletas candidatas são as do plano (A provisória; B e C alternativas), sem escolha', () => {
    expect(PALETAS_ADARLAN).toEqual({
      A: { chao: '#95994A', aberto: '#A5936B', copa: '#244E2D' },
      B: { chao: '#919951', aberto: '#A8A06C', copa: '#244E2D' },
      C: { chao: '#9D9C51', aberto: '#B3A477', copa: '#244E2D' },
    })
  })

  it('com Adarlan ativo, as zonas dos outros biomas (Terrasen inclusive) ficam iguais às de Terrasen sozinha, e a cor do chão de Adarlan não passa pela zona', () => {
    const zonas = aplicarPaletas(biomas.zonas as never[], [ativoT, ativoA({ paleta: 'C', textura: 3, semPadrao: false })]) as { id: string; cor: string }[]
    const soT = aplicarPaletas(biomas.zonas as never[], [ativoT]) as { id: string; cor: string }[]
    for (let i = 0; i < zonas.length; i++) {
      if (ADARLAN.zonas(zonas[i]!.id)) expect(zonas[i]!.cor).toBe(biomas.zonas[i]!.cor)
      else expect(zonas[i]).toEqual(soT[i])
    }
  })
})

describe('Adarlan P1: o plano de Terrasen não muda (R2) — distinto dos pixels do interior, que só R4 prova', () => {
  it('Adarlan não planeja símbolos (glifos novos são o P2)', () => {
    for (const c of ['A1', 'B2', 'C3s']) {
      const r = planejarTeste([ativoA(configAdarlan(c)!)])
      expect(r.planos[0]!.plano.glifos).toEqual([])
    }
  })

  it('o plano de Terrasen com Adarlan ativo é idêntico, símbolo a símbolo, e reproduz o hash mestre 8a7cb845', () => {
    const so = planejarTeste([ativoT]).planos[0]!.plano.glifos
    const esperado = (mestre.casos as unknown as Record<string, { plano: { n: number; hash: string } }>)['11|colorido|raster']!.plano
    for (const c of ['A1', 'B2', 'C3s']) {
      const com = planejarTeste([ativoT, ativoA(configAdarlan(c)!)]).planos[0]!.plano.glifos
      expect(com).toEqual(so)
      const lista = com.map((g) => [g.tipo, +g.x.toFixed(1), +g.y.toFixed(1), +g.tam.toFixed(2), g.neve ? 1 : 0, +g.rot.toFixed(3), +g.v.toFixed(3), (g as { origem?: string }).origem])
      expect({ n: com.length, hash: fnv(JSON.stringify(lista)) }).toEqual(esperado)
    }
  })
})

describe('Adarlan P1: símbolos padrão (comparação com e sem) e montanhas do sépia', () => {
  const r = planejarTeste([ativoA({ paleta: 'A', textura: 1, semPadrao: true })])
  const rCom = planejarTeste([ativoA({ paleta: 'A', textura: 1, semPadrao: false })])
  const pontos = Array.from({ length: 400 }, (_, i) => ({ x: 1500 + (i % 20) * 35, y: 350 + Math.floor(i / 20) * 33 }))

  it('no SÉPIA nenhum símbolo padrão é substituído, nem com o sufixo s: as montanhas padrão ficam (decisão 2 da revisão)', () => {
    for (const p of pontos) {
      expect(substituidoEm(p.x, p.y, r.planos, 'sepia')).toBe(false)
      expect(substituidoEm(p.x, p.y, rCom.planos, 'sepia')).toBe(false)
    }
  })

  it('no COLORIDO, só com o sufixo s, os símbolos padrão saem onde o peso de Adarlan passa de 0,5 (a pegada)', () => {
    expect(filtrarSubstituidos(pontos, rCom.planos, 'cor')).toEqual(pontos)
    const fica = filtrarSubstituidos(pontos, r.planos, 'cor')
    const peso = r.planos[0]!.peso
    expect(fica).toEqual(pontos.filter((p) => peso(p.x, p.y) <= 0.5))
    expect(fica.length).toBeLessThan(pontos.length) // the window really crosses the footprint
    expect(fica.length).toBeGreaterThan(0)
  })
})

describe('Adarlan P1: textura determinística e sem o gerador aleatório do mapa', () => {
  it('o ruído próprio (fbm sobre h2) é determinístico e fica em [-1, 1]', () => {
    for (let i = 0; i < 300; i++) {
      const x = i * 13.7
      const y = i * 7.3
      const v = fbm(x / 70, y / 70, 203, 4)
      expect(fbm(x / 70, y / 70, 203, 4)).toBe(v)
      expect(Math.abs(v)).toBeLessThanOrEqual(1)
    }
  })

  it('a distorção das zonas é a mesma expressão do campo de cor (buildField)', () => {
    const noise = (x: number, y: number) => Math.sin(x * 1.3) * Math.cos(y * 0.7)
    const [wx, wy] = distorcer(noise, 0.7, 0.25)
    expect(wx).toBeCloseTo(0.7 + 0.022 * noise(0.7 * 5 + 3, 0.25 * 5 + 3) + 0.01 * noise(0.7 * 14, 0.25 * 14), 12)
    expect(wy).toBeCloseTo(0.25 + 0.022 * noise(0.7 * 5 + 13, 0.25 * 5 + 13) + 0.01 * noise(0.7 * 14 + 7, 0.25 * 14), 12)
  })
})
