// P5 fluidity: a reproducible sequence per scenario, WITHOUT tracing. Segments: zoom, pan, first mode switch, cached switch,
// then zoom and pan again with both layer pairs alive. Frame intervals come from requestAnimationFrame; long tasks come from the
// PerformanceObserver and are reported separately. Memory: JS heap and DOM nodes after a forced GC (canvas, GPU and decoded
// image memory are NOT included).
//   node tests/desempenho/p5/fluidez.mjs [--n 5]
//   node tests/desempenho/p5/fluidez.mjs --cpu 4 [--n 3]     CPU throttled (SIMULATION, not a real device); also times the load
import { CENARIOS, VIEWPORT, abrirNavegador, embaralhar, esperarPronto, gravar, instalarSonda, memoriaLivreMB, sequenciaDeFluidez, servir, urlDe } from './base.mjs'

const arg = (nome) => {
  const i = process.argv.indexOf(nome)
  return i >= 0 ? Number(process.argv[i + 1]) : undefined
}
const cpu = arg('--cpu')
const N = arg('--n') ?? (cpu ? 3 : 5)
const DA_CPU = ['normal|cor|nenhum|padrao', 'normal|cor|terrasen|vetor', 'normal|cor|adarlan|vetor', 'normal|cor|ambos|vetor', 'normal|cor|ambos|raster', 'normal|sepia|ambos|vetor']
const cenarios = cpu ? CENARIOS.filter((c) => DA_CPU.includes(c.id)) : CENARIOS
const arquivo = cpu ? `p5-cpu${cpu}x-bruto.json` : 'p5-fluidez-bruto.json'

const servidores = [await servir('normal'), await servir('ref')]
const saida = { iniciado: new Date().toISOString(), rodadas: N, cpu: cpu ?? 1, amostras: [] }
try {
  for (let rodada = 0; rodada < N; rodada++) {
    for (const c of embaralhar(cenarios, 3000 + rodada)) {
      const browser = await abrirNavegador()
      saida.navegador = browser.version()
      const livre = memoriaLivreMB()
      try {
        const page = await browser.newPage({ viewport: VIEWPORT })
        const cdp = await page.context().newCDPSession(page)
        if (cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
        await cdp.send('Performance.enable')
        await instalarSonda(page, c)
        await page.goto(urlDe(c), { waitUntil: 'commit', timeout: 600_000 })
        const carga = await esperarPronto(page)
        await page.waitForTimeout(1500)
        const memoria = async () => {
          await cdp.send('HeapProfiler.collectGarbage')
          const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]))
          return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nos: m.Nodes }
        }
        const antes = await memoria()
        const segmentos = await sequenciaDeFluidez(page, c)
        const depois = await memoria()
        saida.amostras.push({ cenario: c.id, rodada, memoriaLivreMB: livre, carga, memoria: { antes, depois }, segmentos })
        const z = segmentos.zoom1.quadros
        console.log(`r${rodada + 1}/${N} ${c.id}: zoom1 máx ${Math.max(...z)} ms, >50: ${z.filter((x) => x > 50).length}`)
      } finally {
        await browser.close()
      }
    }
    gravar(arquivo, saida)
  }
  saida.terminado = new Date().toISOString()
  gravar(arquivo, saida)
} finally {
  for (const s of servidores) s.close()
}
