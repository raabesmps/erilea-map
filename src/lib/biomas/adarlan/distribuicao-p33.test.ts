/**
 * Adarlan P3.3: refinement of D3 (D3a: drifting corridor + avoidance of the preserved relief of both modes; D3r: D3a + D2-style
 * clearings). D1, D2, D3 and D3o are historical controls and must not change by a single pixel. Runs on the approved seed-11
 * terrain without a browser; the default relief of both modes comes from a fixture observed in the browser by the P3.3 generator.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import mestre from '../../../../tests/navegador/mestre.json'
import relevoReal from '../../../../tests/fixtures/relevo-padrao-semente11.json'
import { planejarTeste } from '../../../../tests/fixtures/planejamento'
import { TERRASEN } from '../../proto/terrasen-bioma'
import type { SimboloRelevo } from '../bioma'
import type { BiomaAtivo } from '../registro'
import { ADARLAN, configAdarlan, contarPlanejamentosDeDistribuicao, limparCacheDeDistribuicao, type ConfigAdarlan } from './adarlan-bioma'
import { ALVOS, FOLGA_RELEVO, SEMENTES, planejarDistribuicao, type PlanoDistribuicao } from './distribuicao'
import { casco, cascoDoGlifo, criarBloqueioDeRelevo, figuraDoRelevo, reduzirCasco } from './relevo'

const RELEVO = relevoReal as SimboloRelevo[]
const ativoT: BiomaAtivo = { bioma: TERRASEN, config: { estilo: 'A', estiloSepia: 'B' } }
const ativoA = (c: string): BiomaAtivo => ({ bioma: ADARLAN, config: configAdarlan(c)! as ConfigAdarlan })
const fnv = (s: string) => {
  let x = 2166136261
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i)
    x = Math.imul(x, 16777619) >>> 0
  }
  return x.toString(16)
}
const distDe = (r: ReturnType<typeof planejarTeste>) => (r.planos[1]!.plano as unknown as { distribuicao: PlanoDistribuicao }).distribuicao
const assinatura = (d: PlanoDistribuicao) => fnv(d.glifos.map((g) => `${g.tipo}:${g.x.toFixed(4)},${g.y.toFixed(4)},${g.tam.toFixed(4)},${g.v.toFixed(4)}`).join(';'))
const planejar = (url: string, relevo: readonly SimboloRelevo[] | null = RELEVO) => planejarTeste([ativoT, ativoA(url)], undefined, relevo ? () => relevo : undefined)

beforeEach(() => limparCacheDeDistribuicao())

describe('P3.3 configuração', () => {
  it('?adarlan=…d3a|d3r ativa os refinamentos; os controles e o P1 continuam como estavam', () => {
    expect(configAdarlan('A2d3a')).toEqual({ paleta: 'A', textura: 2, semPadrao: false, distribuicao: 'D3a' })
    expect(configAdarlan('A3d3r')).toEqual({ paleta: 'A', textura: 3, semPadrao: false, distribuicao: 'D3r' })
    for (const v of ['A2d3', 'A2d3o', 'A2d1', 'A2d2']) expect(configAdarlan(v)?.distribuicao).toBeDefined()
    for (const v of ['A2d3x', 'A2d3ar', 'A2d3ra', 'A2d3rr', 'A2d3A']) expect(configAdarlan(v)).toBeNull()
    expect(configAdarlan('A2')).toEqual({ paleta: 'A', textura: 2, semPadrao: false })
  })

  it('as sementes novas são ≥ 500, distintas e documentadas; as metas dos refinamentos são as da D3 (a densidade geral não sobe)', () => {
    const v = Object.values(SEMENTES)
    expect(v.every((s) => s >= 500)).toBe(true)
    expect(new Set(v).size).toBe(v.length)
    for (const k of ['corredorDeslocamento', 'corredorLacunasV2', 'clareiraD3X', 'clareiraD3Y', 'clareiraD3Tamanho', 'clareiraD3Aspecto', 'clareiraD3Rotacao'] as const) expect(SEMENTES[k]).toBeGreaterThanOrEqual(500)
    expect(ALVOS.D3a).toEqual(ALVOS.D3)
    expect(ALVOS.D3r).toEqual(ALVOS.D3)
  })
})

describe('P3.3 controles históricos intactos', () => {
  // fingerprints of the P3.2 plans (positions, sizes, variants), taken before any P3.3 change
  const ESPERADO: [string, string][] = [['A2d1', '73af7635'], ['A2d2', '4a46fd0e'], ['A2d3', 'aed5c6cd'], ['A2d3o', '66b1a1a5']]
  for (const [url, hash] of ESPERADO) {
    it(`${url} gera exatamente o plano do P3.2, com ou sem a observação do relevo disponível`, () => {
      expect(assinatura(distDe(planejar(url, null)))).toBe(hash)
      limparCacheDeDistribuicao()
      let chamadas = 0
      const r = planejarTeste([ativoT, ativoA(url)], undefined, () => {
        chamadas++
        return RELEVO
      })
      expect(assinatura(distDe(r))).toBe(hash)
      expect(chamadas).toBe(0) // the controls never even look at the relief
    })
  }
})

describe('P3.4 impressão digital congelada (semente 11, relevo dos dois modos observado)', () => {
  it('a observação do relevo tem 1.149 símbolos (485 do colorido + 664 do sépia, sem coincidência)', () => {
    expect(RELEVO).toHaveLength(1149)
  })

  it('D3r (distribuição final, sujeita à usuária) e D3a (controle comparativo) geram exatamente o plano aprovado', () => {
    expect(assinatura(distDe(planejar('A2d3r')))).toBe('7f407158')
    limparCacheDeDistribuicao()
    expect(assinatura(distDe(planejar('A2d3a')))).toBe('6e84da74')
    limparCacheDeDistribuicao()
    // the sepia ground does not change the plan, and neither does asking twice
    expect(assinatura(distDe(planejar('A3d3r')))).toBe('7f407158')
    expect(assinatura(distDe(planejar('A3d3r')))).toBe('7f407158')
  })

  it('D3r: 56 glifos, nenhuma meta com déficit, política estrita e zero colinas', () => {
    const d = distDe(planejar('A2d3r'))
    expect(d.glifos).toHaveLength(56)
    for (const camada of ['bosques', 'isoladas', 'rasteiras', 'juncos'] as const) {
      expect(d.relatorio[camada].deficit).toBe(0)
      expect(d.relatorio[camada].colocados).toBe(ALVOS.D3r[camada])
    }
    expect(d.relatorio.colinas.colocados).toBe(0)
    expect(FOLGA_RELEVO).toBe(2)
  })
})

describe('P3.3 D3a / D3r: relevo preservado nos dois modos', () => {
  for (const url of ['A2d3a', 'A2d3r']) {
    const id = url.slice(2).toUpperCase().replace('D3A', 'D3a').replace('D3R', 'D3r')
    it(`${id}: nenhum glifo toca o relevo padrão (cor ∪ sépia); metas atingidas ou déficit registrado; zero colinas; Terrasen intacto`, () => {
      const r = planejar(url)
      const dist = distDe(r)
      expect(dist.id).toBe(id)
      expect(dist.relevo.considerado).toBe(true)
      expect(dist.relevo.simbolos).toBe(RELEVO.length)
      const bloqueio = criarBloqueioDeRelevo(RELEVO, FOLGA_RELEVO)
      for (const g of dist.glifos) expect(bloqueio.tocaGlifo(g)).toBe(false)
      expect(dist.glifos.some((g) => g.tipo === 'colina-suave')).toBe(false)
      for (const camada of ['bosques', 'isoladas', 'rasteiras', 'juncos'] as const) {
        const rel = dist.relatorio[camada]
        expect(rel.colocados + rel.deficit).toBe(rel.alvo)
        expect(rel.colocados).toBeLessThanOrEqual(rel.alvo)
      }
      // Terrasen: same plan as alone, same mestre hash
      const so = planejarTeste([ativoT]).planos[0]!.plano.glifos
      expect(r.planos[0]!.plano.glifos).toEqual(so)
      const lista = so.map((g) => [g.tipo, +g.x.toFixed(1), +g.y.toFixed(1), +g.tam.toFixed(2), g.neve ? 1 : 0, +g.rot.toFixed(3), +g.v.toFixed(3), (g as { origem?: string }).origem])
      expect({ n: so.length, hash: fnv(JSON.stringify(lista)) }).toEqual((mestre.casos as unknown as Record<string, { plano: { n: number; hash: string } }>)['11|colorido|raster']!.plano)
      for (const g of dist.glifos) expect(r.planos[0]!.peso(g.x, g.y)).toBeLessThan(0.12)
    })

    it(`${id}: o plano é um só para os dois modos e o relevo é observado uma única vez`, () => {
      let chamadas = 0
      const fornecedor = (excluir: string) => {
        chamadas++
        expect(excluir).toBe('adarlan')
        return RELEVO
      }
      const cor = planejarTeste([ativoT, ativoA(url)], undefined, fornecedor)
      const sepia = planejarTeste([ativoT, ativoA(url.replace('A2', 'A3'))], undefined, fornecedor)
      expect(contarPlanejamentosDeDistribuicao()).toBe(1)
      expect(sepia.planos[1]!.plano.glifos).toBe(cor.planos[1]!.plano.glifos)
      expect(sepia.ocupacao.itens()).toEqual(cor.ocupacao.itens())
      expect(chamadas).toBe(2) // asked once per planning; the plan itself came from the cache the second time
    })

    it(`${id}: sem o fornecedor do relevo ainda planeja (e diz que não o considerou); o plano com relevo é outro`, () => {
      const sem = distDe(planejar(url, null))
      expect(sem.relevo).toEqual({ considerado: false, simbolos: 0 })
      limparCacheDeDistribuicao()
      const com = distDe(planejar(url))
      expect(assinatura(sem)).not.toBe(assinatura(com))
    })
  }

  it('a política de tolerância é monotônica: casco menor, menos células bloqueadas, e a estrita bloqueia o mais que a tolerante', () => {
    const r = planejar('A2d3a')
    void r
    // plan directly with explicit policies over the same terrain (the registry's input is rebuilt by the fixture)
    const contar = (escala: number) => {
      let saida: PlanoDistribuicao | undefined
      const reg = [{
        ...ADARLAN,
        planejar: (e: Parameters<typeof planejarDistribuicao>[0]) => {
          saida = planejarDistribuicao(e, 'D3a', undefined, RELEVO, { folga: FOLGA_RELEVO, escalaDoCasco: escala })
          return { glifos: saida.glifos, entrada: undefined as never }
        },
      }] as never[]
      planejarTeste([{ bioma: reg[0], config: configAdarlan('A2d3a')! }], reg)
      return saida!.campos.relevoBloqueia.reduce((s, v) => s + v, 0)
    }
    const estrita = contar(1)
    const media = contar(0.85)
    const frouxa = contar(0.7)
    expect(estrita).toBeGreaterThan(media)
    expect(media).toBeGreaterThan(frouxa)
    expect(frouxa).toBeGreaterThan(0)
  })

  it('D3r tem clareiras próprias (sementes 545–549) e as metas não sobem em relação à D3a', () => {
    const a = distDe(planejar('A2d3a'))
    limparCacheDeDistribuicao()
    const r = distDe(planejar('A2d3r'))
    expect(a.campos.clareiras.length).toBe(0)
    expect(r.campos.clareiras.length).toBeGreaterThan(0)
    expect(r.campos.clareiras.length).toBeLessThanOrEqual(6)
    expect(r.glifos.length).toBeLessThanOrEqual(a.glifos.length + 0)
    for (const camada of ['bosques', 'isoladas', 'rasteiras', 'juncos'] as const) expect(r.relatorio[camada].alvo).toBe(a.relatorio[camada].alvo)
  })
})

describe('P3.3 geometria do relevo e dos glifos', () => {
  it('o triângulo da montanha e o arco da colina são os que os pintores desenham', () => {
    const m = figuraDoRelevo({ x: 100, y: 200, tipo: 'montanha', tam: 20 })
    expect(m.fechada).toBe(true)
    expect(m.pts).toEqual([[80, 200], [98, 173], [120, 200]])
    const c = figuraDoRelevo({ x: 100, y: 200, tipo: 'colina', tam: 10 })
    expect(c.fechada).toBe(false)
    const ys = c.pts.map((p) => p[1])
    expect(Math.min(...ys)).toBeCloseTo(190, 5) // the apex rises s above the base
    expect(Math.max(...ys)).toBeCloseTo(200 + 10 * Math.sin(Math.PI * 1.1), 5) // the ends stay above the centre line (0.31 s above it)
    expect(c.pts[0]![0]).toBeLessThan(100)
    expect(c.pts[c.pts.length - 1]![0]).toBeGreaterThan(100)
  })

  it('o casco convexo cobre os pontos e reduzi-lo encolhe em torno do centro', () => {
    const h = casco([[0, 0], [10, 0], [10, 10], [0, 10], [5, 5], [3, 4]])
    expect(h).toHaveLength(4)
    const pequeno = reduzirCasco(h, 0.5)
    const xs = pequeno.map((p) => p[0])
    expect(Math.min(...xs)).toBeCloseTo(2.5)
    expect(Math.max(...xs)).toBeCloseTo(7.5)
    expect(reduzirCasco(h, 1)).toEqual(h)
  })

  it('bloqueio: dentro da montanha e sobre o arco bloqueia; longe, não; a folga conta; sob o arco (chão vazio) não bloqueia', () => {
    const quadrado = (cx: number, cy: number, r: number) => [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]] as const
    const montanha: SimboloRelevo = { x: 100, y: 200, tipo: 'montanha', tam: 20 }
    const b = criarBloqueioDeRelevo([montanha], 2)
    expect(b.tocaCasco(quadrado(100, 190, 3))).toBe(true) // inside the triangle
    expect(b.tocaCasco(quadrado(100, 100, 3))).toBe(false)
    expect(b.tocaCasco(quadrado(145, 195, 3))).toBe(false)
    expect(b.tocaCasco(quadrado(124, 197, 3))).toBe(true) // within the 2 px clearance of the right-hand tip
    expect(b.tocaCasco(quadrado(130, 197, 3))).toBe(false)
    const colina: SimboloRelevo = { x: 300, y: 300, tipo: 'colina', tam: 14 }
    const c = criarBloqueioDeRelevo([colina], 2)
    expect(c.tocaCasco(quadrado(300, 286, 3))).toBe(true) // on the arc's apex line
    expect(c.tocaCasco(quadrado(300, 300, 3))).toBe(false) // under the arc: open ground
    expect(c.tocaCasco(quadrado(300, 250, 3))).toBe(false)
    expect(criarBloqueioDeRelevo([colina], 0).tocaCasco(quadrado(300, 281.5, 3))).toBe(false)
    expect(criarBloqueioDeRelevo([colina], 4).tocaCasco(quadrado(300, 281.5, 3))).toBe(true)
  })

  it('o casco de um glifo é o do seu desenho: cresce com o tamanho e é o mesmo nos dois modos (geometria compartilhada)', () => {
    const base = { tipo: 'folhosa-ampla', v: 0.5, neve: false, rot: 0 }
    const a = cascoDoGlifo({ ...base, tam: 6 })
    const b = cascoDoGlifo({ ...base, tam: 12 })
    const largura = (h: ReturnType<typeof cascoDoGlifo>) => Math.max(...h.map((p) => p[0])) - Math.min(...h.map((p) => p[0]))
    expect(largura(b)).toBeGreaterThan(largura(a) * 1.6)
    expect(cascoDoGlifo({ ...base, tam: 6 })).toBe(a) // cached
    // a grove spans more than a single tree of the same size
    expect(largura(cascoDoGlifo({ ...base, tipo: 'bosque', tam: 9 }))).toBeGreaterThan(largura(cascoDoGlifo({ ...base, tam: 9 })))
  })

  it('valores degenerados não quebram o bloqueio (lista vazia, NaN, tamanho zero)', () => {
    expect(criarBloqueioDeRelevo([], 2).tocaCasco([[0, 0], [1, 0], [1, 1]])).toBe(false)
    const b = criarBloqueioDeRelevo([{ x: NaN, y: 0, tipo: 'montanha', tam: 5 }, { x: 1, y: 1, tipo: 'colina', tam: 0 }, { x: 1, y: 1, tipo: 'duna', tam: 5 }], 2)
    expect(b.simbolos).toBe(0)
    expect(b.tocaCasco([[0, 0], [1, 0], [1, 1]])).toBe(false)
  })
})
