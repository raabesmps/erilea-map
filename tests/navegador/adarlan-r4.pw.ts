/**
 * R4 · pixel reach of Adarlan, from prototype P1 (review of 2026-11-27): every palette / texture change is checked against the
 * render with Adarlan OFF, pixel by pixel, on the full 2400 × 1680 buffer.
 *   - 0 changed pixels in the protected interior of Terrasen (distorted d ≤ 1 to an r03-* zone);
 *   - 0 changed pixels beyond the allowed reach (distorted d > 1.6 to every r05-* zone);
 *   - something does change (the test is not empty).
 * This is NOT the same guarantee as R1/R2 (Terrasen's PLAN): a ground change could alter Terrasen's pixels without moving a
 * symbol. Because the default symbols elsewhere depend on the shared random stream, a stray draw from it would also show up
 * here as changes far outside the reach.
 * Geometry: tests/navegador/adarlan-geometria.ts.
 */
import { expect, test, type Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })

let page: Page
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage()
  await page.goto('/tests/navegador/pagina.html')
})
test.afterAll(async () => page?.close())

type Estilo = 'colorido' | 'classico'
type Terrasen = 'nenhum' | 'AB'

interface Resultado {
  caso: string
  diferentes: number
  noInteriorDeTerrasen: number
  foraDoAlcance: number
  caixa: number[] | null
  maiorDistanciaA: number
  menorDistanciaT: number
  igualA?: string
}

/** Renders the base (Adarlan off) and each variant in the page; compares there and returns only the R4 numbers. */
async function medir(estilo: Estilo, terrasen: Terrasen, variantes: string[], iguais: [string, string][] = []): Promise<Resultado[]> {
  return page.evaluate(
    async ({ estilo, terrasen, variantes, iguais }) => {
      const T = await import('/src/lib/terreno.ts')
      const R = await import('/src/lib/biomas/registro.ts')
      const G = await import('/tests/navegador/adarlan-geometria.ts')
      G.geometria()
      const render = (adarlan: string | null) => {
        const ativos = R.ativosDoEstado({ terrasen: terrasen === 'AB' ? 'AB' : null, adarlan }, { vetor: false })
        return T.renderTerrain(G.W, G.H, 11, estilo, 'v3', 'alta', { ativos }).getContext('2d')!.getImageData(0, 0, G.W, G.H).data
      }
      const base = render(null)
      const out: Resultado[] = []
      const guardados: Record<string, Uint8ClampedArray> = {}
      for (const v of variantes) {
        const buf = render(v)
        if (iguais.some(([a, b]) => a === v || b === v)) guardados[v] = buf
        out.push({ caso: `${estilo}|${terrasen}|${v}`, ...G.alcance(base, buf) })
      }
      for (const [a, b] of iguais) {
        const x = guardados[a]!
        const y = guardados[b]!
        let dif = 0
        for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) dif++
        out.push({ caso: `${estilo}|${terrasen}|${a}=${b}`, diferentes: dif, noInteriorDeTerrasen: 0, foraDoAlcance: 0, caixa: null, maiorDistanciaA: 0, menorDistanciaT: 0, igualA: b })
      }
      return out
    },
    { estilo, terrasen, variantes, iguais },
  )
}

function conferir(rs: Resultado[]) {
  for (const r of rs) {
    console.log(`R4 ${r.caso}: ${r.diferentes} px diferentes · interior de Terrasen ${r.noInteriorDeTerrasen} · fora do alcance ${r.foraDoAlcance} · d_A máx ${r.maiorDistanciaA} · d_T mín ${r.menorDistanciaT} · caixa ${JSON.stringify(r.caixa)}`)
    if (r.igualA) {
      expect(r.diferentes, `${r.caso}: as duas variantes deviam ser idênticas`).toBe(0)
      continue
    }
    expect(r.noInteriorDeTerrasen, `${r.caso}: pixels alterados no interior protegido de Terrasen`).toBe(0)
    expect(r.foraDoAlcance, `${r.caso}: pixels alterados além de 1,6 das zonas de Adarlan`).toBe(0)
    expect(r.diferentes, `${r.caso}: a variante não alterou nada (teste vazio)`).toBeGreaterThan(1000)
  }
}

const NOVE = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3']

test('R4 colorido, sem Terrasen: as 9 combinações de paleta × textura, a paleta sozinha e a variante sem símbolos padrão', async () => {
  conferir(await medir('colorido', 'nenhum', [...NOVE, 'A0', 'C0', 'B2s']))
})

test('R4 colorido, com Terrasen (AB): 0 pixels no interior protegido com as duas camadas juntas', async () => {
  conferir(await medir('colorido', 'AB', ['A1', 'B2', 'C3', 'A0', 'C3s']))
})

test('R4 sépia, sem Terrasen: as três texturas; a paleta não age no sépia e o sufixo s não remove nada (montanhas ficam)', async () => {
  conferir(await medir('classico', 'nenhum', ['A1', 'A2', 'A3', 'C2', 'A3s'], [['A2', 'C2'], ['A3', 'A3s']]))
})

test('R4 sépia, com Terrasen (AB): 0 pixels no interior protegido', async () => {
  conferir(await medir('classico', 'AB', ['A1', 'A2', 'A3']))
})
