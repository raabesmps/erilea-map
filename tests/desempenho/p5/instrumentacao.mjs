// P5 diagnostic instrumentation, applied ONLY by the diagnostic build (preparar.mjs). No application file is modified: this Vite
// plugin rewrites the sources in memory, wrapping chosen functions with timers that push spans to `window.__diag`.
// Every rewrite must match exactly once, otherwise the build fails (a silent miss would produce a wrong decomposition).

const AUXILIAR = `
function __m(n: string, f: () => any): any {
  const d = ((globalThis as any).__diag ||= [])
  const e: any = { n, t0: performance.now() }
  d.push(e)
  try { return f() } finally { e.t1 = performance.now() }
}
`

function trocar(codigo, de, para, arquivo) {
  const partes = codigo.split(de)
  if (partes.length !== 2) throw new Error(`instrumentação P5: esperava 1 ocorrência em ${arquivo}, achei ${partes.length - 1}: ${de}`)
  return partes[0] + para + partes[1]
}

/** Renames `function nome(` and declares a hoisted wrapper with the original name, so every internal call is timed too. */
function envolver(codigo, nome, arquivo, exportada = true) {
  const cabeca = `${exportada ? 'export ' : ''}function ${nome}(`
  const novo = `${exportada ? 'export ' : ''}function ${nome}(...a: any[]): any { return __m('${nome}', () => (${nome}__orig as any)(...a)) }\nfunction ${nome}__orig(`
  return trocar(codigo, `\n${cabeca}`, `\n${novo}`, arquivo)
}

const REGRAS = {
  'src/lib/terreno.ts': (c, a) => {
    c = envolver(c, 'renderTerrain', a)
    c = envolver(c, 'relevoDeAmbosOsModos', a)
    c = trocar(
      c,
      'const elev = new Float32Array(W * H)\n  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) elev[y * W + x] = elevacao(x, y)\n',
      "const elev = new Float32Array(W * H)\n  __m('elevacao', () => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) elev[y * W + x] = elevacao(x, y) })\n",
      a,
    )
    return c
  },
  'src/lib/colorir.ts': (c, a) => envolver(envolver(c, 'paintColorido', a), 'planejarClassico', a),
  'src/lib/biomas/registro.ts': (c, a) => {
    c = envolver(c, 'planejarBiomas', a)
    c = envolver(c, 'desenharFundos', a)
    c = trocar(c, 'const plano = ativo.bioma.planejar(', "const plano = __m('planejar:' + ativo.bioma.id, () => ativo.bioma.planejar(", a)
    return trocar(c, 'ativo.config) as PlanoBioma', 'ativo.config)) as PlanoBioma', a)
  },
  'src/lib/biomas/adarlan/distribuicao.ts': (c, a) => envolver(envolver(c, 'construirCampos', a), 'planejarDistribuicao', a),
  'src/lib/biomas/camada-vetorial.ts': (c, a) => envolver(c, 'construirSvgBiomas', a),
  'src/components/MapaView.vue': (c, a) => {
    c = envolver(c, 'criarCapa', a, false)
    c = envolver(c, 'overlayUrl', a, false)
    return trocar(c, "const svg = L.svgOverlay(svgEl, bounds, { pane: 'terrasenSimbolos', interactive: false }).addTo(map)", "const svg = __m('inserirSvg', () => L.svgOverlay(svgEl, bounds, { pane: 'terrasenSimbolos', interactive: false }).addTo(map))", a)
  },
  // exposes the generic functions to the scalability measurements (diagnostic build only)
  'src/main.ts': (c) =>
    c + "\nimport * as __T from './lib/terreno'\nimport * as __R from './lib/biomas/registro'\nimport * as __V from './lib/biomas/camada-vetorial'\n;(window as any).__lib = { T: __T, R: __R, V: __V }\n",
}

export function instrumentacaoP5() {
  const aplicadas = new Set()
  return {
    name: 'p5-instrumentacao',
    enforce: 'pre',
    transform(codigo, id) {
      const caminho = id.replace(/\\/g, '/')
      const arquivo = Object.keys(REGRAS).find((k) => caminho.endsWith('/' + k))
      if (!arquivo) return null
      let c = codigo.replace(/^﻿/, '').replace(/\r\n/g, '\n')
      c = REGRAS[arquivo](c, arquivo)
      if (arquivo.endsWith('.vue')) c = trocar(c, '<script setup lang="ts">\n', `<script setup lang="ts">\n${AUXILIAR}`, arquivo)
      else if (arquivo !== 'src/main.ts') c += AUXILIAR
      aplicadas.add(arquivo)
      return { code: c, map: null }
    },
    buildEnd() {
      const faltando = Object.keys(REGRAS).filter((k) => !aplicadas.has(k))
      if (faltando.length) throw new Error(`instrumentação P5 não aplicada a: ${faltando.join(', ')}`)
    },
  }
}
