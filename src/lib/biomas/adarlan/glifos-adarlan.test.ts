import { describe, expect, it } from 'vitest'
import { GravadorSvg } from '../gravador-svg'
import { glifosRegistrados } from '../glifos'
import type { GlifoBase } from '../tipos'
import { DESENHISTAS_ADARLAN, TIPOS_ADARLAN, estruturaArvore, estruturaArvoreRefinada, estruturaBosque, estruturaColina, estruturaJunco, registrarGlifosAdarlan } from './glifos-adarlan'

const glifo = (tipo: string, v: number, tam = 9): GlifoBase => ({ x: 0, y: 0, tipo, tam, neve: false, rot: 0, v })
const gravar = (tipo: (typeof TIPOS_ADARLAN)[number], v: number, modo: 'cor' | 'sepia', tam = 9) => {
  const gr = new GravadorSvg()
  DESENHISTAS_ADARLAN[tipo](gr as unknown as CanvasRenderingContext2D, glifo(tipo, v, tam), 'A', modo)
  return gr.elementos
}
const ds = (els: string[]) => new Set(els.map((e) => /d="([^"]*)"/.exec(e)?.[1] ?? ''))

describe('glifos de Adarlan (P2, só folhas de estudo)', () => {
  it('todo tipo é gravável em SVG nos dois modos (sem operações fora do gravador)', () => {
    for (const t of TIPOS_ADARLAN) for (const modo of ['cor', 'sepia'] as const) for (const v of [0.05, 0.3, 0.55, 0.8, 0.97]) expect(gravar(t, v, modo).length).toBeGreaterThan(3)
  })

  it('é determinístico: mesma entrada, mesmo SVG', () => {
    for (const t of TIPOS_ADARLAN) expect(gravar(t, 0.42, 'cor')).toEqual(gravar(t, 0.42, 'cor'))
  })

  it('cor e sépia desenham a mesma estrutura botânica: toda geometria do colorido existe no sépia', () => {
    for (const t of TIPOS_ADARLAN) {
      for (const v of [0.1, 0.5, 0.9]) {
        const cor = ds(gravar(t, v, 'cor'))
        const sepia = ds(gravar(t, v, 'sepia'))
        for (const d of cor) expect(sepia.has(d)).toBe(true)
      }
    }
  })

  it('o sépia só acrescenta hachuras (traços), nunca massas novas', () => {
    for (const t of ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular', 'colina-suave'] as const) {
      const cor = gravar(t, 0.5, 'cor')
      const sepia = gravar(t, 0.5, 'sepia')
      expect(sepia.filter((e) => e.includes('stroke="none"')).length).toBe(cor.filter((e) => e.includes('stroke="none"')).length)
      expect(sepia.length).toBeGreaterThan(cor.length)
    }
  })

  it('o valor v varia a silhueta dentro de cada família', () => {
    for (const t of TIPOS_ADARLAN) expect(new Set([0.1, 0.3, 0.5, 0.7, 0.9].map((v) => gravar(t, v, 'cor').join(''))).size).toBe(5)
  })

  it('as três silhuetas de folhosa são distintas entre si (mesmo v e tamanho)', () => {
    const a = JSON.stringify(estruturaArvore('ampla', 9, 0.5).copas.map((c) => [c.rx, c.ry]))
    const b = JSON.stringify(estruturaArvore('alongada', 9, 0.5).copas.map((c) => [c.rx, c.ry]))
    const i = JSON.stringify(estruturaArvore('irregular', 9, 0.5).copas.map((c) => [c.rx, c.ry]))
    expect(new Set([a, b, i]).size).toBe(3)
    // alongada is taller than wide, ampla wider than tall
    const m = (f: 'ampla' | 'alongada') => estruturaArvore(f, 9, 0.5).copas[f === 'ampla' ? estruturaArvore(f, 9, 0.5).copas.length - 1 : 1]! // the main crown
    expect(m('alongada').ry).toBeGreaterThan(m('alongada').rx * 1.5)
    expect(m('ampla').rx).toBeGreaterThan(m('ampla').ry)
  })

  it('bosque: 2 a 6 árvores, sem centros empilhados, sem simetria especular', () => {
    for (let k = 0; k < 40; k++) {
      const v = (k * 0.137 + 0.05) % 1
      const b = estruturaBosque(9, v)
      expect(b.length).toBeGreaterThanOrEqual(2)
      expect(b.length).toBeLessThanOrEqual(6)
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) expect(Math.hypot((b[i]!.x - b[j]!.x) / 1.15, (b[i]!.y - b[j]!.y) / 0.62)).toBeGreaterThan((b[i]!.s + b[j]!.s) * 0.5 - 1e-9)
      if (b.length >= 3) {
        // mirror test: the cluster mirrored about its own x centroid must not coincide with itself
        const cx = b.reduce((s, m) => s + m.x, 0) / b.length
        const espelho = b.map((m) => `${(2 * cx - m.x).toFixed(1)},${m.y.toFixed(1)},${m.s.toFixed(1)}`).sort()
        const orig = b.map((m) => `${m.x.toFixed(1)},${m.y.toFixed(1)},${m.s.toFixed(1)}`).sort()
        expect(espelho).not.toEqual(orig)
      }
      expect(b.map((m) => m.y)).toEqual([...b.map((m) => m.y)].sort((x, y) => x - y)) // far to near
    }
  })

  it('colina suave: domos baixos e largos, nada pontudo', () => {
    for (const v of [0.1, 0.5, 0.9]) for (const d of estruturaColina(9, v)) expect(d.h / (d.x1 - d.x0)).toBeLessThan(0.62)
  })

  it('junco: de 5 a 9 hastes, algumas com espiga', () => {
    const contagens = [0.1, 0.3, 0.5, 0.7, 0.9].map((v) => estruturaJunco(9, v).length)
    for (const n of contagens) expect(n >= 5 && n <= 9).toBe(true)
  })

  it('P2.1: o acabamento A (controle) é exatamente o desenho aprovado no P2 (hashes congelados)', () => {
    const fnv = (s: string) => {
      let h = 0x811c9dc5
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i)
        h = Math.imul(h, 0x01000193)
      }
      return (h >>> 0).toString(16).padStart(8, '0')
    }
    const esperado: Record<string, string> = {
      'folhosa-ampla/cor': '11ae5660', 'folhosa-ampla/sepia': '3117fb68', 'folhosa-alongada/cor': '13ba295c', 'folhosa-alongada/sepia': '228d6412',
      'folhosa-irregular/cor': '90999fda', 'folhosa-irregular/sepia': '7343f76f', 'bosque/cor': '3adee594', 'bosque/sepia': 'e05b5b95',
      'colina-suave/cor': '74cde5cf', 'colina-suave/sepia': 'e5d2f8a7', 'junco/cor': '5e2c37c8', 'junco/sepia': 'a80835fc', 'rasteira/cor': '77d9d4b5', 'rasteira/sepia': 'eb6a3bfe',
    }
    for (const t of TIPOS_ADARLAN) {
      for (const modo of ['cor', 'sepia'] as const) {
        const gr = new GravadorSvg()
        for (const v of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          for (const tam of [6, 9, 12]) {
            gr.save()
            gr.translate(v * 100, tam * 10)
            DESENHISTAS_ADARLAN[t](gr as unknown as CanvasRenderingContext2D, glifo(t, v, tam), 'A', modo)
            gr.restore()
          }
        }
        expect(fnv(gr.elementos.join('')), `${t}/${modo}`).toBe(esperado[`${t}/${modo}`])
      }
    }
  })

  const FOLHOSAS = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular'] as const
  const gravarE = (tipo: (typeof FOLHOSAS)[number], v: number, modo: 'cor' | 'sepia', estilo: string, tam = 9) => {
    const gr = new GravadorSvg()
    DESENHISTAS_ADARLAN[tipo](gr as unknown as CanvasRenderingContext2D, glifo(tipo, v, tam), estilo, modo)
    return gr.elementos
  }

  it('P2.1: B e C são graváveis em SVG, determinísticos e variam com v', () => {
    for (const t of FOLHOSAS) {
      for (const est of ['B', 'C']) {
        for (const tam of [6, 9, 12]) expect(gravarE(t, 0.4, 'cor', est, tam).length).toBeGreaterThan(8)
        expect(gravarE(t, 0.42, 'cor', est)).toEqual(gravarE(t, 0.42, 'cor', est))
        expect(new Set([0.1, 0.3, 0.5, 0.7, 0.9].map((v) => gravarE(t, v, 'cor', est).join(''))).size).toBe(5)
        expect(gravarE(t, 0.42, 'cor', est).join('')).not.toBe(gravarE(t, 0.42, 'cor', 'A').join(''))
      }
    }
  })

  it('P2.1: o sépia ignora o acabamento (avaliação do sépia pendente)', () => {
    for (const t of FOLHOSAS) for (const est of ['B', 'C']) expect(gravarE(t, 0.5, 'sepia', est)).toEqual(gravarE(t, 0.5, 'sepia', 'A'))
  })

  it('P2.1: halo e contorno escuros mais leves em B e C (o halo de A tem 2,6 px)', () => {
    const maior = (els: string[]) => Math.max(...els.map((e) => Number(/stroke-width="([\d.]+)"/.exec(e)?.[1] ?? 0)))
    for (const t of FOLHOSAS) {
      expect(maior(gravarE(t, 0.5, 'cor', 'A'))).toBe(2.6)
      expect(maior(gravarE(t, 0.5, 'cor', 'B'))).toBeLessThan(2.6)
      expect(maior(gravarE(t, 0.5, 'cor', 'C'))).toBeLessThan(maior(gravarE(t, 0.5, 'cor', 'B')))
    }
  })

  it('P2.1: a copa alongada é menos estreita em B e C (razão altura/largura menor que a do P2)', () => {
    const razao = (est: 'A' | 'B' | 'C') => {
      const rs = [0.1, 0.3, 0.5, 0.7, 0.9].map((v) => {
        const a = est === 'A' ? estruturaArvore('alongada', 9, v) : estruturaArvoreRefinada('alongada', 9, v, est)
        const m = a.copas.reduce((x, c) => (c.rx * c.ry > x.rx * x.ry ? c : x))
        return m.ry / m.rx
      })
      return rs.reduce((x, y) => x + y, 0) / rs.length
    }
    expect(razao('B')).toBeLessThan(razao('A') * 0.85)
    expect(razao('C')).toBeLessThan(razao('A') * 0.85)
    expect(razao('B')).toBeGreaterThan(1.1)
  })

  it('P2.1: troncos e ramos variam discretamente com v e a copa irregular tem pontes entre as massas', () => {
    for (const est of ['B', 'C'] as const) {
      const curvas = new Set([0.1, 0.3, 0.5, 0.7, 0.9].map((v) => estruturaArvoreRefinada('ampla', 9, v, est).troncos[0]!.join(',')))
      expect(curvas.size).toBe(5)
      expect(estruturaArvoreRefinada('irregular', 9, 0.5, est).pontes.length).toBeGreaterThanOrEqual(2)
      expect(estruturaArvoreRefinada('irregular', 9, 0.5, est).ramos.length).toBeGreaterThanOrEqual(1)
    }
  })

  it('registrar não altera o conjunto de glifos de Terrasen', () => {
    const antes = glifosRegistrados()
    registrarGlifosAdarlan()
    registrarGlifosAdarlan() // idempotente
    const depois = glifosRegistrados()
    for (const t of antes) expect(depois).toContain(t)
    expect(depois.filter((t) => !antes.includes(t)).sort()).toEqual([...TIPOS_ADARLAN].sort())
  })
})

