/** The diagnostic acceptor must be the real acceptor plus the reason: same decisions, same order, same limits. */
import { describe, expect, it } from 'vitest'
import lugaresJson from '../../data/lugares.json'
import rotasJson from '../../data/rotas.json'
import type { Obstaculos } from '../hidrografia'
import { MAP_H, MAP_W } from '../geografia'
import { MOTIVOS, criarAceitador, regrasDoAceitador, obstaculosDoMapa } from './aceitador'
import { criarAceitadorDiagnostico } from './aceitador-diagnostico'
import { h2 } from './amostragem'
import { criarOcupacao } from './ocupacao'

const W = MAP_W
const H = MAP_H
type G = { x: number; y: number; tam: number }
const g = (x: number, y: number, tam = 10): G => ({ x, y, tam })
const base = { W, H, at: () => 1, peso: () => 1, pesoMin: 0.12, folgaIcone: 30, margemRota: 13 }
const orynth = (lugaresJson as { id: string; x: number; y: number }[]).find((p) => p.id === 'orynth')!
const rota = (rotasJson as unknown as { pontos: [number, number][] }[])[2]!
const pin = { x: orynth.x * W, y: orynth.y * H }
const noRota = { x: rota.pontos[1]![0] * W, y: rota.pontos[1]![1] * H }

function pontoLivre() {
  const a = criarAceitador<G>(base)
  for (let y = 900; y < 1600; y += 25) for (let x = 100; x < 800; x += 25) if (a.tentar(g(x, y), 10, 14)) return { x, y }
  throw new Error('sem ponto livre')
}
const livre = pontoLivre()
const motivos = (a: ReturnType<typeof criarAceitadorDiagnostico<G>>, p: G, r = 10, m = 14) => a.avaliar(p, r, m).map((f) => f.motivo)

describe('aceitador de diagnóstico: mesma regra do aceitador real', () => {
  it('os sete motivos, na ordem das verificações', () => {
    expect([...MOTIVOS]).toEqual(['mapa', 'terra', 'bioma', 'lugar', 'agua', 'rota', 'espacamento'])
    const regras = regrasDoAceitador({ ...base }, [], [], criarOcupacao())
    expect(regras.map((r) => r.motivo)).toEqual([...MOTIVOS])
  })

  it('cada recusa isolada tem exatamente um motivo, o que o aceitador real recusa', () => {
    const casos: [string, () => ReturnType<typeof criarAceitadorDiagnostico<G>>, G, string[]][] = [
      ['x < 8', () => criarAceitadorDiagnostico<G>(base), g(7, livre.y), ['mapa']],
      ['y < 8', () => criarAceitadorDiagnostico<G>(base), g(livre.x, 7), ['mapa']],
      ['x > W − 8', () => criarAceitadorDiagnostico<G>(base), g(W - 7, livre.y), ['mapa']],
      ['terra', () => criarAceitadorDiagnostico<G>({ ...base, at: () => 0.07 }), g(livre.x, livre.y), ['terra']],
      ['bioma', () => criarAceitadorDiagnostico<G>({ ...base, peso: () => 0.11 }), g(livre.x, livre.y), ['bioma']],
      ['ícone', () => criarAceitadorDiagnostico<G>(base), g(pin.x + 20, pin.y), ['lugar']],
      ['rótulo', () => criarAceitadorDiagnostico<G>(base), g(pin.x + 40, pin.y + 25), ['lugar']],
      ['água', () => criarAceitadorDiagnostico<G>({ ...base, obst: { perto: () => true } as unknown as Obstaculos }), g(livre.x, livre.y), ['agua']],
      ['rota', () => criarAceitadorDiagnostico<G>(base), g(noRota.x, noRota.y + 8), ['rota']],
    ]
    for (const [, cria, p, esperado] of casos) {
      const d = cria()
      expect(motivos(d, p)).toEqual(esperado)
      const real = criarAceitador<G>({ ...base, ...(esperado[0] === 'terra' ? { at: () => 0.07 } : {}), ...(esperado[0] === 'bioma' ? { peso: () => 0.11 } : {}), ...(esperado[0] === 'agua' ? { obst: { perto: () => true } as unknown as Obstaculos } : {}) })
      expect(real.tentar(p, 10, 14)).toBe(false)
    }
  })

  it('espaçamento: recusa o vizinho do que já foi aceito, e o detalhe do lugar distingue ícone e rótulo', () => {
    const d = criarAceitadorDiagnostico<G>(base)
    expect(d.tentar(g(livre.x, livre.y), 20, 14).aceito).toBe(true)
    expect(motivos(d, g(livre.x + 5, livre.y), 20)).toEqual(['espacamento'])
    expect(d.avaliar(g(pin.x + 20, pin.y), 10, 14)[0]).toEqual({ motivo: 'lugar', detalhe: 'icone' })
    expect(d.avaliar(g(pin.x + 40, pin.y + 25), 10, 14)[0]).toEqual({ motivo: 'lugar', detalhe: 'rotulo' })
  })

  it('vários motivos ao mesmo tempo: todos listados, na ordem das regras; o primeiro é o que o real reporta', () => {
    const d = criarAceitadorDiagnostico<G>({ ...base, obst: { perto: () => true } as unknown as Obstaculos })
    d.ocupacao.ocupar(noRota.x, noRota.y + 8, 30)
    const falhas = d.avaliar(g(noRota.x, noRota.y + 8), 10, 14)
    expect(falhas.map((f) => f.motivo)).toEqual(['agua', 'rota', 'espacamento'])
    const t = d.tentar(g(noRota.x, noRota.y + 8), 10, 14)
    expect(t.aceito).toBe(false)
    expect(d.contagem().porPrimeiroMotivo.agua).toBe(1)
    expect(d.contagem().porMotivoPresente).toMatchObject({ agua: 1, rota: 1, espacamento: 1, mapa: 0 })
    expect(d.contagem().comVariosMotivos).toBe(1)
    // fora do mapa E sem terra: o primeiro é o do mapa
    const e = criarAceitadorDiagnostico<G>({ ...base, at: () => 0 })
    expect(e.avaliar(g(3, livre.y), 10, 14).map((f) => f.motivo)).toEqual(['mapa', 'terra'])
  })

  it('limites exatos: x = 8, x = W − 8, elevação 0,08, peso = pesoMin passam; um passo além recusa', () => {
    const d = criarAceitadorDiagnostico<G>({ ...base, at: (x) => (x === Math.round(livre.x) ? 0.08 : 1), peso: (x) => (x === livre.x ? 0.12 : 1) })
    expect(motivos(d, g(livre.x, livre.y))).toEqual([])
    const e = criarAceitadorDiagnostico<G>(base)
    expect(motivos(e, g(8, livre.y))).not.toContain('mapa')
    expect(motivos(e, g(7.999, livre.y))).toContain('mapa')
    expect(motivos(e, g(W - 8, livre.y))).not.toContain('mapa')
    expect(motivos(e, g(W - 7.999, livre.y))).toContain('mapa')
    expect(motivos(criarAceitadorDiagnostico<G>({ ...base, at: () => 0.0799 }), g(livre.x, livre.y))).toEqual(['terra'])
    expect(motivos(criarAceitadorDiagnostico<G>({ ...base, peso: () => 0.1199 }), g(livre.x, livre.y))).toEqual(['bioma'])
    // folga do ícone: estritamente menor recusa, igual passa
    expect(motivos(e, g(pin.x + 29.9, pin.y))).toEqual(['lugar'])
    expect(motivos(e, g(pin.x + 30, pin.y - 5))).not.toContain('lugar')
  })

  it('equivalência em massa: mesmas decisões, mesma lista de aceitos e mesma ocupação que o aceitador real', () => {
    const entrada = { ...base, at: (x: number, y: number) => 0.3 + 0.7 * Math.sin(x / 90) * Math.cos(y / 70), peso: (_x: number) => (_x > 1300 ? 1 : 0.05), obst: { perto: (_x: number, y: number, m: number) => Math.abs(y - 800) < m + 6 } as unknown as Obstaculos }
    const real = criarAceitador<G>(entrada)
    const diag = criarAceitadorDiagnostico<G>({ ...entrada, ocupacao: criarOcupacao() })
    let aceitos = 0
    for (let i = 0; i < 4000; i++) {
      const p = g(10 + h2(i, 1, 900) * (W - 20), 10 + h2(i, 2, 900) * (H - 20), 6 + h2(i, 3, 900) * 6)
      const r = 8 + h2(i, 4, 900) * 14
      const a = real.tentar(p, r, 14)
      const b = diag.tentar(p, r, 14)
      expect(b.aceito).toBe(a)
      expect(b.aceito).toBe(b.falhas.length === 0)
      if (a) aceitos++
    }
    expect(aceitos).toBeGreaterThan(50)
    expect(diag.glifos).toEqual(real.glifos)
    expect(diag.ocupacao.itens()).toEqual(real.ocupacao.itens())
    const c = diag.contagem()
    expect(c.tentativas).toBe(4000)
    expect(c.aceitos).toBe(aceitos)
    expect(Object.values(c.porPrimeiroMotivo).reduce((s, v) => s + v, 0)).toBe(4000 - aceitos)
    expect(c.comVariosMotivos).toBeGreaterThan(0)
  })

  it('ícones e rotas vêm dos mesmos dados do mapa para os dois aceitadores', () => {
    const o = obstaculosDoMapa(W, H)
    expect(o.pinsPx).toHaveLength((lugaresJson as unknown[]).length)
    expect(criarAceitador<G>(base).pinsPx).toEqual(o.pinsPx)
  })
})
