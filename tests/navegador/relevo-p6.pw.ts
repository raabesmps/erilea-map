/**
 * P6: the default relief handed to the biomes must be EXACTLY what the two painters plan.
 *
 * For each seed the test renders the map in both modes, captures the default symbols the painters themselves plan
 * (`aoPlanejarPadrao`) and compares them, bit for bit and in order, with `relevoDeAmbosOsModos`. A random draw added, removed or
 * reordered in a painter and not reflected in the relief planning fails here. The list is also pinned to the fingerprint recorded
 * with the code from BEFORE P6 (tests/fixtures/relevo-p6.json), so both sides cannot drift together unnoticed.
 */
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const FIXTURE = fileURLToPath(new URL('../fixtures/relevo-p6.json', import.meta.url))
const SEMENTES = [11, 184, 21, 37]

for (const estilo of ['colorido', 'classico'] as const) {
  test(`com Adarlan pedindo o relevo, o mapa ${estilo} gera o terreno uma única vez e não chama renderTerrain de dentro`, async ({ page }) => {
    await page.goto('/tests/navegador/pagina.html')
    const r = await page.evaluate(async (estilo) => {
      const T = await import('/src/lib/terreno.ts')
      const R = await import('/src/lib/biomas/registro.ts')
      T.limparSondagensDeRelevo()
      // every renderTerrain call allocates exactly one Float32Array(W * H), and nothing else allocates that size
      const Original = window.Float32Array
      let terrenos = 0
      window.Float32Array = new Proxy(Original, {
        construct(alvo, args, nt) {
          if (args[0] === 2400 * 1680) terrenos++
          return Reflect.construct(alvo, args, nt) as object
        },
      })
      let glifos = 0
      try {
        T.renderTerrain(2400, 1680, 11, estilo, 'v3', 'alta', {
          ativos: R.ativosDoEstado({ terrasen: 'AB', adarlan: estilo === 'colorido' ? 'A2d3r' : 'A3d3r' }, { vetor: true }),
          aoPlanejar: (planos) => (glifos = planos.find((p) => p.ativo.bioma.id === 'adarlan')?.plano.glifos.length ?? 0),
        })
      } finally {
        window.Float32Array = Original
      }
      return { terrenos, glifos }
    }, estilo)
    // the 56 glyphs prove that the D3r plan, which asks for the relief, really ran
    expect(r).toEqual({ terrenos: 1, glifos: 56 })
  })
}

for (const semente of SEMENTES) {
  test(`relevo padrão dos dois modos, semente ${semente}: igual ao dos pintores e ao registrado antes da P6`, async ({ page }) => {
    await page.goto('/tests/navegador/pagina.html')
    const r = await page.evaluate(async (semente) => {
      const T = await import('/src/lib/terreno.ts')
      const parada = new Error('símbolos capturados')
      const dosPintores: { x: number; y: number; tipo: string; tam: number }[] = []
      for (const estilo of ['colorido', 'classico'] as const) {
        let capturado = false
        try {
          T.renderTerrain(2400, 1680, semente, estilo, 'v3', 'alta', {
            ativos: [],
            aoPlanejarPadrao: (itens) => {
              capturado = true
              for (const s of itens) if (s.tipo === 'montanha' || s.tipo === 'colina') dosPintores.push({ x: s.x, y: s.y, tipo: s.tipo, tam: s.tam })
              throw parada
            },
          })
        } catch (e) {
          if (e !== parada) throw e
        }
        if (!capturado) throw new Error(`o pintor ${estilo} não entregou os símbolos padrão`)
      }
      T.limparSondagensDeRelevo()
      const relevo = T.relevoDeAmbosOsModos(2400, 1680, semente, 'v3', 'alta', { ativos: [] }, 'adarlan')
      const texto = JSON.stringify(relevo)
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
      return {
        n: relevo.length,
        sha256: [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join(''),
        igualAosPintores: texto === JSON.stringify(dosPintores),
      }
    }, semente)
    expect(r.igualAosPintores).toBe(true)
    expect(r.n).toBeGreaterThan(0)
    if (process.env.MOSTRAR_RELEVO === '1') console.log(`RELEVO ${semente} ${JSON.stringify({ n: r.n, sha256: r.sha256 })}`)
    else {
      const registrado = (JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, { n: number; sha256: string }>)[semente]
      expect({ n: r.n, sha256: r.sha256 }).toEqual(registrado)
    }
  })
}
