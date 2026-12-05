import { describe, expect, it } from 'vitest'
import { GravadorSvg } from '../gravador-svg'
import { glifosRegistrados } from '../glifos'
import type { GlifoBase } from '../tipos'
import { DESENHISTAS_ADARLAN, TIPOS_ADARLAN, estruturaArvore, estruturaArvoreRefinada, estruturaBosque, estruturaColina, estruturaColinaR, estruturaJunco, estruturaJuncoR, estruturaRasteiraR, registrarGlifosAdarlan } from './glifos-adarlan'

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

  // ---- P2.2 ----
  const fnv22 = (s: string) => {
    let h = 0x811c9dc5
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
    return (h >>> 0).toString(16).padStart(8, '0')
  }
  const hashEstilo = (t: (typeof FOLHOSAS)[number], est: string) => {
    const gr = new GravadorSvg()
    for (const v of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      for (const tam of [6, 9, 12]) {
        gr.save()
        gr.translate(v * 100, tam * 10)
        DESENHISTAS_ADARLAN[t](gr as unknown as CanvasRenderingContext2D, glifo(t, v, tam), est, 'cor')
        gr.restore()
      }
    }
    return fnv22(gr.elementos.join(''))
  }

  it('P2.2: B e C do P2.1 continuam exatamente como foram apresentados (controles históricos congelados)', () => {
    const esperado: Record<string, string> = {
      'folhosa-ampla/B': 'aaedce17', 'folhosa-ampla/C': '06ac193e', 'folhosa-alongada/B': '53ccd475', 'folhosa-alongada/C': '73fc5f36', 'folhosa-irregular/B': '21747429', 'folhosa-irregular/C': 'e3342c41',
    }
    for (const t of FOLHOSAS) for (const est of ['B', 'C']) expect(hashEstilo(t, est), `${t}/${est}`).toBe(esperado[`${t}/${est}`])
  })

  it('P2.2: C2 — a copa ampla é idêntica à C', () => {
    expect(hashEstilo('folhosa-ampla', 'C2')).toBe(hashEstilo('folhosa-ampla', 'C'))
  })

  it('P2.2: C2 — a alongada tem a copa 12% mais alta, com a mesma largura e a mesma borda inferior', () => {
    const caixa = (a: ReturnType<typeof estruturaArvoreRefinada>) => {
      const pts = a.copas.flatMap((o) => [...o.v, ...o.c])
      const xs = pts.map((p) => p[0])
      const ys = pts.map((p) => p[1])
      return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), base: Math.max(...ys) }
    }
    for (const v of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      for (const tam of [6, 9, 12]) {
        const c = caixa(estruturaArvoreRefinada('alongada', tam, v, 'C'))
        const c2 = caixa(estruturaArvoreRefinada('alongada', tam, v, 'C2'))
        expect(c2.h / c.h).toBeGreaterThan(1.1)
        expect(c2.h / c.h).toBeLessThan(1.15)
        expect(c2.w).toBeCloseTo(c.w, 6)
        expect(c2.base).toBeCloseTo(c.base, 6)
      }
    }
    // still not a cypress: wider than P2's alongada
    const razao = (est: 'A' | 'C2') => {
      const rs = [0.1, 0.3, 0.5, 0.7, 0.9].map((v) => {
        const a = est === 'A' ? estruturaArvore('alongada', 9, v) : estruturaArvoreRefinada('alongada', 9, v, est)
        const pts = a.copas.flatMap((o) => [...o.v, ...o.c])
        const xs = pts.map((p) => p[0])
        const ys = pts.map((p) => p[1])
        return (Math.max(...ys) - Math.min(...ys)) / (Math.max(...xs) - Math.min(...xs))
      })
      return rs.reduce((x, y) => x + y, 0) / rs.length
    }
    expect(razao('C2')).toBeLessThan(razao('A') * 0.9)
  })

  it('P2.2: C2 irregular — massa superior mais integrada, assimetria que varia, luz nunca espelhada, tronco bifurcado', () => {
    const vs = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95]
    const dist = (est: 'C' | 'C2', v: number) => {
      const a = estruturaArvoreRefinada('irregular', 9, v, est)
      const main = a.copas.reduce((x, c) => (c.rx * c.ry > x.rx * x.ry ? c : x))
      const alta = a.copas[2]! // [baixa, main, alta, lasca?] in both finishes
      return { d: Math.hypot(alta.cx - main.cx, alta.cy - main.cy) / (main.rx + alta.rx), lado: Math.sign(alta.cx - main.cx), a }
    }
    const media = (est: 'C' | 'C2') => vs.reduce((s, v) => s + dist(est, v).d, 0) / vs.length
    expect(media('C2')).toBeLessThan(media('C') * 0.85)
    const lados = new Set(vs.map((v) => dist('C2', v).lado))
    expect(lados.has(-1) && lados.has(1)).toBe(true) // the asymmetry changes side with v
    expect(new Set(vs.map((v) => dist('C2', v).d.toFixed(3))).size).toBeGreaterThan(6) // and strength
    for (const v of vs) {
      const a = dist('C2', v).a
      a.copas.forEach((o, i) => expect(a.luzes[i]!.cx).toBeLessThan(o.cx)) // lit mass up-left of its crown
      a.copas.forEach((o, i) => expect(a.luzes[i]!.cy).toBeLessThan(o.cy))
      for (const k of a.crescentes) expect(Math.cos((k.a0 + k.a1) / 2)).toBeLessThan(0.55) // crescents on the left / top half only
      expect(a.troncos.length).toBeGreaterThanOrEqual(3) // forked trunk kept
      expect(a.pontes.length).toBeGreaterThanOrEqual(3)
      expect(a.uniao.length).toBe(1)
    }
  })

  it('P2.2: bosque C2 usa as folhosas refinadas; A fica como estava; a estrutura do bosque não muda', () => {
    const gravarB = (est: string, modo: 'cor' | 'sepia', v: number) => {
      const gr = new GravadorSvg()
      DESENHISTAS_ADARLAN.bosque(gr as unknown as CanvasRenderingContext2D, glifo('bosque', v, 8), est, modo)
      return gr.elementos
    }
    for (const v of [0.1, 0.5, 0.9]) {
      expect(gravarB('C2', 'cor', v).join('')).not.toBe(gravarB('A', 'cor', v).join(''))
      expect(gravarB('C2', 'cor', v)).toEqual(gravarB('C2', 'cor', v))
      expect(gravarB('B', 'sepia', v)).toEqual(gravarB('A', 'sepia', v)) // B/C stay ignored in sepia; C2 is the P2.4 sepia finish
    }
    // structure (sizes, dominant tree, back-to-front order, no stacked centres) is the one tested above and does not depend on the finish
    expect(estruturaBosque(9, 0.5)).toEqual(estruturaBosque(9, 0.5))
  })

  it('P2.2: colina, junco e rasteira ignoram o acabamento (não foram alteradas)', () => {
    for (const t of ['colina-suave', 'junco', 'rasteira'] as const) {
      for (const modo of ['cor', 'sepia'] as const) {
        const um = (est: string) => {
          const gr = new GravadorSvg()
          DESENHISTAS_ADARLAN[t](gr as unknown as CanvasRenderingContext2D, glifo(t, 0.4, 9), est, modo)
          return gr.elementos
        }
        expect(um('C2')).toEqual(um('A'))
      }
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


describe("P2.3: colinas, juncos e vegetação rasteira refinados (estilo 'R')", () => {
  const FAM = ["colina-suave", "junco", "rasteira"] as const
  const VS = [0.05, 0.2, 0.4, 0.6, 0.8, 0.95]
  const um = (t: (typeof FAM)[number], est: string, modo: "cor" | "sepia", v = 0.4) => {
    const gr = new GravadorSvg()
    DESENHISTAS_ADARLAN[t](gr as unknown as CanvasRenderingContext2D, glifo(t, v, 9), est, modo)
    return gr.elementos
  }

  it("é gravável em SVG, determinístico e varia com v, nos dois modos", () => {
    for (const t of FAM) {
      for (const modo of ["cor", "sepia"] as const) {
        expect(um(t, "R", modo).length).toBeGreaterThan(3)
        expect(um(t, "R", modo, 0.42)).toEqual(um(t, "R", modo, 0.42))
        expect(new Set(VS.map((v) => um(t, "R", modo, v).join(""))).size).toBe(VS.length)
      }
    }
  })

  it("mesma geometria nos dois modos: tudo do colorido existe no sépia", () => {
    for (const t of FAM) for (const v of VS) for (const d of ds(um(t, "R", "cor", v))) expect(ds(um(t, "R", "sepia", v)).has(d)).toBe(true)
  })

  it("os controles do P2 continuam intactos: qualquer outro estilo desenha o original", () => {
    for (const t of FAM) for (const modo of ["cor", "sepia"] as const) for (const e of ["A", "B", "C", "C2"]) expect(um(t, e, modo)).toEqual(um(t, "A", modo))
    for (const t of FAM) expect(um(t, "R", "cor")).not.toEqual(um(t, "A", "cor"))
  })

  it("colinas: baixas e alongadas, cumes arredondados, alturas e larguras variam", () => {
    const alturas = new Set<number>()
    for (const v of VS) {
      const domos = estruturaColinaR(9, v)
      expect(domos.length).toBeGreaterThanOrEqual(2)
      for (const d of domos) {
        expect(d.h / (d.x1 - d.x0)).toBeLessThan(0.32)
        expect(d.h / (d.x1 - d.x0)).toBeGreaterThan(0.1)
        // rounded crest: the three samples around the crest are all close to the top (no apex)
        const i = d.topo
        expect(d.perfil[i]![1]).toBeLessThanOrEqual(d.perfil[i - 1]![1])
        expect(Math.abs(d.perfil[i - 1]![1] / d.perfil[i]![1])).toBeGreaterThan(0.55)
        alturas.add(Math.round(d.h * 100))
      }
    }
    expect(alturas.size).toBeGreaterThan(8)
  })

  it("juncos: 4 a 10 hastes finas, alturas e inclinações variadas, sem tubos retos idênticos", () => {
    for (const v of VS) {
      const hs = estruturaJuncoR(9, v)
      expect(hs.length).toBeGreaterThanOrEqual(4)
      expect(hs.length).toBeLessThanOrEqual(10)
      for (const h of hs) expect(h.w).toBeLessThan(2.2)
      expect(new Set(hs.map((h) => Math.round(h.tip[1] * 10))).size).toBeGreaterThan(2)
      expect(new Set(hs.map((h) => Math.round((h.tip[0] - h.x) * 10))).size).toBeGreaterThan(2)
      expect(hs.some((h) => Math.abs(h.meio[0] - (h.x + h.tip[0]) / 2) > 0.1)).toBe(true) // curved
    }
  })

  it("vegetação rasteira: tufos de folhas e hastes, não pedras arredondadas", () => {
    for (const v of VS) {
      const tufos = estruturaRasteiraR(9, v)
      expect(tufos.length).toBeGreaterThanOrEqual(2)
      expect(tufos.reduce((n, t) => n + t.folhas.length, 0)).toBeGreaterThanOrEqual(12)
    }
  })

  it("o junco original continua com a estrutura do P2", () => {
    expect(estruturaJunco(9, 0.4).length).toBeGreaterThan(0)
    expect(estruturaColina(9, 0.4).length).toBeGreaterThan(0)
  })
})

describe('P2.4: sépia das folhosas e dos bosques com a geometria C2', () => {
  const FOL = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular', 'bosque'] as const
  const VS4 = [0.05, 0.3, 0.55, 0.8, 0.97]
  const um = (t: (typeof FOL)[number], est: string, modo: 'cor' | 'sepia', v: number, tam = 9) => {
    const gr = new GravadorSvg()
    DESENHISTAS_ADARLAN[t](gr as unknown as CanvasRenderingContext2D, glifo(t, v, tam), est, modo)
    return gr.elementos
  }

  it('usa a MESMA geometria C2 do colorido: toda forma do colorido existe no sépia', () => {
    for (const t of FOL) for (const v of VS4) for (const d of ds(um(t, 'C2', 'cor', v))) expect(ds(um(t, 'C2', 'sepia', v)).has(d)).toBe(true)
  })

  it('é gravável, determinístico e diferente do sépia original do P2 (controle intacto)', () => {
    for (const t of FOL) {
      for (const v of VS4) {
        expect(um(t, 'C2', 'sepia', v).length).toBeGreaterThan(8)
        expect(um(t, 'C2', 'sepia', v)).toEqual(um(t, 'C2', 'sepia', v))
        expect(um(t, 'C2', 'sepia', v)).not.toEqual(um(t, 'A', 'sepia', v))
      }
    }
  })

  it('o colorido C2 não mudou (valores congelados do P2.2: ampla, alongada, irregular e bosque, 3 tamanhos × 5 variações)', () => {
    const h = (t: (typeof FOL)[number]) => {
      const gr = new GravadorSvg()
      for (const tam of [6, 9, 12]) for (const v of [0.1, 0.3, 0.5, 0.7, 0.9]) DESENHISTAS_ADARLAN[t](gr as unknown as CanvasRenderingContext2D, glifo(t, v, tam), 'C2', 'cor')
      let x = 2166136261
      for (const ch of gr.elementos.join('')) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0
      return x.toString(16)
    }
    expect({ a: h('folhosa-ampla'), l: h('folhosa-alongada'), i: h('folhosa-irregular'), b: h('bosque') }).toEqual({ a: '9e6d30b8', l: '68d32521', i: '59707221', b: 'af5ba119' })
  })

  it('halo claro reduzido: nenhum contorno claro de 2,6 px; dentro do bosque não há halo claro nenhum', () => {
    const claros = (els: string[]) => els.filter((e) => e.includes('stroke="rgba(238,226,190') || e.includes("stroke='rgba(238,226,190"))
    for (const v of VS4) {
      expect(claros(um('bosque', 'C2', 'sepia', v)).length).toBe(0)
      expect(claros(um('bosque', 'A', 'sepia', v)).length).toBeGreaterThan(0)
      const largura = (els: string[]) => Math.max(0, ...claros(els).map((e) => Number(/stroke-width="([0-9.]+)"/.exec(e)?.[1] ?? 0)))
      expect(largura(um('folhosa-ampla', 'A', 'sepia', v))).toBeCloseTo(2.6, 1)
      expect(largura(um('folhosa-ampla', 'C2', 'sepia', v))).toBeLessThan(1)
    }
  })

  it('B e C continuam ignorados no sépia', () => {
    for (const t of FOL) for (const e of ['B', 'C']) expect(um(t, e, 'sepia', 0.4)).toEqual(um(t, 'A', 'sepia', 0.4))
  })
})
