// Turns a Chrome trace into self time per category and thread. Self time = an event's duration minus its nested children,
// so nothing is counted twice inside one thread. Different threads run in PARALLEL: their times must not be added together.

const CATEGORIA = [
  ['coleta de lixo', /(^|\.|_)(Minor|Major)?GC|V8\.GC|BlinkGC|CppGC|Scavenge|MarkCompact/i],
  ['estilo e layout', /UpdateLayoutTree|RecalculateStyles|^Layout$|LocalFrameView::performLayout|Document::updateStyle|UpdateStyle|IntersectionObserver/],
  ['decodificação de imagem', /Decode ?Image|ImageDecode|Decode LazyPixelRef|ImageFrameGenerator/i],
  ['rasterização', /RasterTask|Rasterize|RasterBuffer|TileManager|PlaybackToMemory|GpuRaster|RasterSource/i],
  ['pintura (thread principal)', /^Paint$|PaintImage|PrePaint|Layerize|UpdateLayer|PaintArtifact|LocalFrameView::Paint|SVG.*Paint/i],
  ['composição', /Commit|Composite|DrawFrame|ActivateLayerTree|ProxyMain|LayerTreeHost|Display::DrawAndSwap|Swap/i],
  ['parse e compilação', /ParseHTML|ParseAuthorStyleSheet|v8\.parse|v8\.compile|V8\.Compile/i],
  ['script (inclui canvas e geração procedural)', /FunctionCall|EvaluateScript|v8\.evaluateModule|V8\.Execute|TimerFire|FireAnimationFrame|EventDispatch|RunMicrotasks|v8\.callFunction|v8\.run/i],
]
const categoria = (nome) => CATEGORIA.find(([, re]) => re.test(nome))?.[0] ?? 'outros'

function threads(eventos) {
  const nomes = {}
  for (const e of eventos) if (e.ph === 'M' && e.name === 'thread_name') nomes[`${e.pid}:${e.tid}`] = e.args.name
  return nomes
}

/** Self-time slices per thread: [{ini, fim, categoria, nome}] (microseconds), non overlapping inside a thread. */
function fatias(lista) {
  lista.sort((a, b) => a.ts - b.ts || b.dur - a.dur)
  const out = []
  const pilha = []
  let cursor = 0
  const emitir = (ate) => {
    const topo = pilha[pilha.length - 1]
    if (topo && ate > cursor) out.push({ ini: cursor, fim: ate, nome: topo.name })
    cursor = Math.max(cursor, ate)
  }
  for (const e of lista) {
    while (pilha.length && pilha[pilha.length - 1].ts + pilha[pilha.length - 1].dur <= e.ts) {
      const t = pilha[pilha.length - 1]
      emitir(t.ts + t.dur)
      pilha.pop()
    }
    emitir(e.ts)
    cursor = e.ts
    pilha.push(e)
  }
  while (pilha.length) {
    const t = pilha[pilha.length - 1]
    emitir(t.ts + t.dur)
    pilha.pop()
  }
  // wrappers such as RunTask carry the name of their category only when nothing more specific is nested in them
  return out.map((f) => ({ ...f, categoria: categoria(f.nome) }))
}

function somar(lista, ini, fim) {
  const porCategoria = {}
  const porNome = {}
  let ocupado = 0
  for (const f of lista) {
    const d = (Math.min(f.fim, fim) - Math.max(f.ini, ini)) / 1000
    if (d <= 0) continue
    ocupado += d
    porCategoria[f.categoria] = (porCategoria[f.categoria] ?? 0) + d
    porNome[f.nome] = (porNome[f.nome] ?? 0) + d
  }
  const arred = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round(v * 10) / 10]))
  return { ocupadoMs: Math.round(ocupado * 10) / 10, porCategoria: arred(porCategoria), principais: Object.fromEntries(Object.entries(arred(porNome)).slice(0, 8)) }
}

export function analisar(trace) {
  const eventos = trace.traceEvents ?? trace
  const nomes = threads(eventos)
  const marcas = eventos.filter((e) => e.name === 'quadro-longo' || e.name === 'mapa-visivel')
  const completos = eventos.filter((e) => e.ph === 'X' && e.dur > 0)
  // the page's renderer is the process that carries our user-timing marks (or the busiest renderer, in the load trace)
  let pid = marcas[0]?.pid
  if (pid === undefined) {
    const peso = {}
    for (const e of completos) if (nomes[`${e.pid}:${e.tid}`] === 'CrRendererMain') peso[e.pid] = (peso[e.pid] ?? 0) + e.dur
    pid = Number(Object.entries(peso).sort((a, b) => b[1] - a[1])[0]?.[0])
  }
  const grupos = {}
  for (const e of completos) {
    const t = nomes[`${e.pid}:${e.tid}`] ?? ''
    let g = null
    if (t === 'CrRendererMain' && e.pid === pid) g = 'principal'
    else if (t === 'Compositor' && e.pid === pid) g = 'compositor'
    else if (/CompositorTileWorker/.test(t) && e.pid === pid) g = `raster ${e.tid}`
    else if (t === 'CrGpuMain') g = 'gpu'
    else if (/VizCompositor/.test(t)) g = 'viz'
    if (g) (grupos[g] ??= []).push(e)
  }
  const porThread = Object.fromEntries(Object.entries(grupos).map(([g, l]) => [g, fatias(l)]))
  const total = {}
  const resumirThreads = (ini, fim) => {
    const r = {}
    let raster = null
    for (const [g, l] of Object.entries(porThread)) {
      const s = somar(l, ini, fim)
      if (g.startsWith('raster')) {
        // several raster workers run in parallel: report the busiest one
        if (!raster || s.ocupadoMs > raster.ocupadoMs) raster = s
      } else r[g] = s
    }
    if (raster) r['raster (worker mais ocupado)'] = raster
    return r
  }
  const quadrosLongos = marcas
    .filter((m) => m.name === 'quadro-longo' && m.pid === pid)
    .map((m) => {
      let dt = m.args?.data?.detail ?? m.args?.detail
      dt = Number(String(dt).replace(/[^\d.]/g, ''))
      return Number.isFinite(dt) && dt > 0 ? { ms: Math.round(dt * 10) / 10, threads: resumirThreads(m.ts - dt * 1000, m.ts) } : null
    })
    .filter(Boolean)
  const todos = Object.values(porThread).flat()
  const ini = Math.min(...todos.map((f) => f.ini))
  const fim = Math.max(...todos.map((f) => f.fim))
  Object.assign(total, resumirThreads(ini, fim))
  const visivel = marcas.find((m) => m.name === 'mapa-visivel')
  const carga = visivel ? { threads: resumirThreads(ini, visivel.ts) } : null
  return { quadrosLongos, total, carga }
}
