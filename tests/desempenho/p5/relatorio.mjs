// P5: reads the raw JSON files and writes the summaries (p5-resumo.json) and the comparison tables (P5-COMPARATIVOS.md).
//   node tests/desempenho/p5/relatorio.mjs
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CENARIOS, SAIDA, gravar, ler, resumo } from './base.mjs'

const NOME = { nenhum: 'nenhum', terrasen: 'Terrasen', adarlan: 'Adarlan', ambos: 'Terrasen + Adarlan' }
const rotulo = (id) => {
  const [build, modo, biomas, variante] = id.split('|')
  return `${build === 'ref' ? 'ref e34b710 · ' : ''}${modo === 'cor' ? 'colorido' : 'sépia'} · ${NOME[biomas]}${variante === 'padrao' ? '' : ' · ' + variante}`
}
const s = (ms) => (ms / 1000).toFixed(2).replace('.', ',')
const n = (x) => String(Math.round(x * 10) / 10).replace('.', ',')
const tabela = (cabeca, linhas) => [`| ${cabeca.join(' | ')} |`, `|${cabeca.map(() => '---').join('|')}|`, ...linhas.map((l) => `| ${l.join(' | ')} |`)].join('\n')
const md = ['# P5 — Comparativos entre cenários', '', 'Gerado por `tests/desempenho/p5/relatorio.mjs` a partir dos JSON brutos desta pasta. Interpretação em [P5-DIAGNOSTICO-PERFORMANCE.md](P5-DIAGNOSTICO-PERFORMANCE.md).', '']
const out = {}

// ---------------------------------------------------------------- load
const carga = ler('p5-carga-bruto.json')
if (carga) {
  out.carga = {}
  for (const cache of ['frio', 'quente']) {
    const linhas = []
    for (const c of CENARIOS) {
      const v = carga.amostras.filter((a) => a.cenario === c.id && a.cache === cache)
      if (!v.length) continue
      const vis = resumo(v.map((a) => a.visivelMs))
      const int = resumo(v.map((a) => a.interativoMs))
      const maior = resumo(v.map((a) => a.maiorTarefaMs))
      out.carga[`${c.id}|${cache}`] = { visivelMs: vis, interativoMs: int, maiorTarefaMs: maior, domContentLoadedMs: resumo(v.map((a) => a.domContentLoadedMs)) }
      linhas.push([rotulo(c.id), vis.n, s(vis.mediana), `${s(vis.q1)}–${s(vis.q3)}`, s(vis.min), s(vis.max), s(int.mediana), s(int.max), s(maior.mediana)])
    }
    md.push(`## Carga ${cache === 'frio' ? 'a frio (navegador novo)' : 'com cache aquecido (recarga)'} — segundos`, '', tabela(['Cenário', 'n', 'Visível (mediana)', 'Quartis', 'Mín', 'Máx', 'Interativo (mediana)', 'Interativo (máx)', 'Maior tarefa (mediana)'], linhas), '')
  }
  // pooled tail
  const frios = carga.amostras.filter((a) => a.cache === 'frio')
  out.carga.memoriaLivreMB = resumo(frios.map((a) => a.memoriaLivreMB))
}

// ---------------------------------------------------------------- decomposition (exclusive, sequential main-thread slices)
const FATIAS = ['geração do terreno (elevação)', 'planejamento Terrasen', 'observação do relevo (2 sondagens)', 'campos espaciais (Adarlan)', 'planejamento e aceitação (Adarlan)', 'renderização raster', 'codificação JPEG (toDataURL)', 'construção do SVG', 'inserção do SVG', 'outros síncronos do app']

/** Splits the sync spans into exclusive buckets: a span's self time goes to one bucket; everything under the relief observation counts as observation. */
function decompor(spans, codificar) {
  const lista = spans.filter((x) => x.t1 !== undefined).sort((a, b) => a.t0 - b.t0 || b.t1 - a.t1)
  const pilha = []
  for (const x of lista) {
    while (pilha.length && pilha[pilha.length - 1].t1 <= x.t0 + 1e-6) pilha.pop()
    x.pai = pilha[pilha.length - 1]
    x.filhos = 0
    if (x.pai) x.pai.filhos += x.t1 - x.t0
    x.emObservacao = x.n === 'relevoDeAmbosOsModos' || !!x.pai?.emObservacao
    pilha.push(x)
  }
  const f = Object.fromEntries(FATIAS.map((k) => [k, 0]))
  for (const x of lista) {
    const proprio = x.t1 - x.t0 - x.filhos
    let k
    if (x.emObservacao) k = 'observação do relevo (2 sondagens)'
    else if (x.n === 'elevacao') k = 'geração do terreno (elevação)'
    else if (x.n === 'planejar:terrasen') k = 'planejamento Terrasen'
    else if (x.n === 'construirCampos') k = 'campos espaciais (Adarlan)'
    else if (x.n === 'planejarDistribuicao' || x.n === 'planejar:adarlan') k = 'planejamento e aceitação (Adarlan)'
    else if (['renderTerrain', 'paintColorido', 'planejarClassico', 'planejarBiomas', 'desenharFundos'].includes(x.n)) k = 'renderização raster'
    else if (x.n === 'construirSvgBiomas') k = 'construção do SVG'
    else if (x.n === 'inserirSvg') k = 'inserção do SVG'
    else k = 'outros síncronos do app'
    f[k] += proprio
  }
  const enc = codificar.reduce((a, c) => a + (c.t1 - c.t0), 0)
  f['codificação JPEG (toDataURL)'] += enc
  f['outros síncronos do app'] = Math.max(0, f['outros síncronos do app'] - enc)
  return { fatias: f, inicio: Math.min(...lista.map((x) => x.t0)), fim: Math.max(...lista.map((x) => x.t1)), sondagens: lista.filter((x) => x.n === 'renderTerrain' && x.pai?.n === 'relevoDeAmbosOsModos').map((x) => x.t1 - x.t0) }
}

const dec = ler('p5-decomposicao-bruto.json')
if (dec) {
  out.decomposicao = {}
  for (const c of CENARIOS.filter((c) => c.build === 'normal')) {
    const v = dec.amostras.filter((a) => a.cenario === c.id)
    if (!v.length) continue
    const partes = v.map((a) => {
      const d = decompor(a.spans, a.codificar)
      return { ...d, antes: d.inicio, depois: a.visivelMs - d.fim, visivel: a.visivelMs, decodificar: a.decodificar.map((x) => x.t1 - x.t0) }
    })
    const med = (fn) => resumo(partes.map(fn)).mediana
    out.decomposicao[c.id] = {
      n: v.length,
      antesMs: med((p) => p.antes),
      fatiasMs: Object.fromEntries(FATIAS.map((k) => [k, med((p) => p.fatias[k])])),
      depoisMs: med((p) => p.depois),
      visivelMs: med((p) => p.visivel),
      sondagemColoridoMs: partes[0].sondagens.length ? med((p) => p.sondagens[0] ?? 0) : null,
      sondagemSepiaMs: partes[0].sondagens.length ? med((p) => p.sondagens[1] ?? 0) : null,
      decodificacaoAssincronaMs: partes.some((p) => p.decodificar.length) ? med((p) => Math.max(0, ...p.decodificar)) : null,
    }
  }
  for (const modo of ['cor', 'sepia']) {
    const ids = Object.keys(out.decomposicao).filter((id) => id.split('|')[1] === modo)
    const linhas = [
      ['antes do app (rede local, parse, montagem do Vue)', ...ids.map((id) => s(out.decomposicao[id].antesMs))],
      ...FATIAS.map((k) => [k, ...ids.map((id) => s(out.decomposicao[id].fatiasMs[k]))]),
      ['depois do app até visível (layout, decodificação, pintura, composição)', ...ids.map((id) => s(out.decomposicao[id].depoisMs))],
      ['**total até visível**', ...ids.map((id) => `**${s(out.decomposicao[id].visivelMs)}**`)],
    ]
    md.push(`## Decomposição da carga, ${modo === 'cor' ? 'colorido' : 'sépia'} — segundos (medianas, build instrumentado)`, '', 'As linhas são fatias exclusivas e sequenciais da thread principal; medianas por linha não somam exatamente o total.', '', tabela(['Etapa', ...ids.map((id) => rotulo(id).replace(/^(colorido|sépia) · /, ''))], linhas), '')
  }
}

// ---------------------------------------------------------------- mode switching
const alt = ler('p5-alternancia-bruto.json')
if (alt) {
  out.alternancia = {}
  const linhas = []
  for (const c of CENARIOS) {
    const v = alt.amostras.filter((a) => a.cenario === c.id)
    if (!v.length) continue
    const r = [0, 1, 2, 3].map((i) => resumo(v.map((a) => a.trocas[i].ms)))
    const tarefa = resumo(v.map((a) => a.trocas[0].maiorTarefaMs))
    out.alternancia[c.id] = { primeira: r[0], volta: r[1], terceira: r[2], quarta: r[3], maiorTarefaNaPrimeiraMs: tarefa }
    linhas.push([`${rotulo(c.id)} → ${c.modo === 'cor' ? 'sépia' : 'colorido'}`, r[0].n, s(r[0].mediana), s(r[0].max), s(tarefa.mediana), s(r[1].mediana), s(r[1].max), s(r[2].mediana), s(r[3].mediana)])
  }
  md.push('## Alternância de modos — segundos', '', 'A coluna do cenário diz o modo inicial e o destino da primeira troca.', '', tabela(['Cenário', 'n', '1ª troca (mediana)', '1ª (máx)', 'Maior tarefa na 1ª', 'Volta (mediana)', 'Volta (máx)', '3ª', '4ª'], linhas), '')
}
const altDec = ler('p5-alternancia-decomposta-bruto.json')
if (altDec) {
  out.alternanciaDecomposta = {}
  const linhas = []
  for (const c of CENARIOS.filter((c) => c.build === 'normal')) {
    const v = altDec.amostras.filter((a) => a.cenario === c.id)
    if (!v.length) continue
    const partes = v.map((a) => ({ d: decompor(a.trocas[0].spans, []), t: a.trocas[0] }))
    const med = (fn) => resumo(partes.map(fn)).mediana
    const fatias = Object.fromEntries(FATIAS.map((k) => [k, med((p) => (p.d.fatias[k] ?? 0))]))
    // the encoding happens inside criarCapa/overlayUrl: move it out of "outros"
    fatias['codificação JPEG (toDataURL)'] = med((p) => p.t.codificarMs)
    fatias['outros síncronos do app'] = Math.max(0, fatias['outros síncronos do app'] - fatias['codificação JPEG (toDataURL)'])
    out.alternanciaDecomposta[c.id] = { totalMs: med((p) => p.t.ms), fatiasMs: fatias }
  }
  const ids = Object.keys(out.alternanciaDecomposta)
  for (const modo of ['cor', 'sepia']) {
    const doModo = ids.filter((id) => id.split('|')[1] === modo)
    md.push(`## Primeira troca ${modo === 'cor' ? 'colorido → sépia' : 'sépia → colorido'}, decomposta — segundos`, '', tabela(['Etapa', ...doModo.map((id) => rotulo(id).replace(/^(colorido|sépia) · /, ''))], [...FATIAS.map((k) => [k, ...doModo.map((id) => s(out.alternanciaDecomposta[id].fatiasMs[k]))]), ['**total**', ...doModo.map((id) => `**${s(out.alternanciaDecomposta[id].totalMs)}**`)]]), '')
  }
}

// ---------------------------------------------------------------- fluidity
function fluidez(arquivo, titulo, chave) {
  const bruto = ler(arquivo)
  if (!bruto) return
  out[chave] = {}
  const SEGMENTOS = { zoom: ['zoom1', 'zoom2'], pan: ['pan1', 'pan2'], 'primeira troca': ['troca1'], 'troca em cache': ['troca2'] }
  for (const [nome, segs] of Object.entries(SEGMENTOS)) {
    const linhas = []
    for (const c of CENARIOS) {
      const v = bruto.amostras.filter((a) => a.cenario === c.id)
      if (!v.length) continue
      const q = v.flatMap((a) => segs.flatMap((x) => a.segmentos[x].quadros)).sort((a, b) => a - b)
      const longas = v.flatMap((a) => segs.flatMap((x) => a.segmentos[x].tarefasLongas))
      const p = (f) => q[Math.floor((q.length - 1) * f)]
      const a33 = q.filter((x) => x > 33.4)
      const a50 = q.filter((x) => x > 50)
      const r = { rodadas: v.length, quadros: q.length, mediana: p(0.5), p95: p(0.95), p99: p(0.99), max: p(1), acima33: a33.length, acima50: a50.length, pct33: +((a33.length / q.length) * 100).toFixed(2), pct50: +((a50.length / q.length) * 100).toFixed(2), interrupcaoMsPorRodada: Math.round(a33.reduce((x, y) => x + y, 0) / v.length), tarefasLongas: longas.length, maiorTarefaMs: longas.length ? Math.max(...longas) : 0, somaTarefasLongasMsPorRodada: Math.round(longas.reduce((x, y) => x + y, 0) / v.length) }
      ;(out[chave][c.id] ??= {})[nome] = r
      linhas.push([rotulo(c.id), r.quadros, n(r.mediana), n(r.p95), n(r.p99), n(r.max), `${r.acima33} (${n(r.pct33)} %)`, `${r.acima50} (${n(r.pct50)} %)`, r.interrupcaoMsPorRodada, `${r.tarefasLongas} / ${Math.round(r.maiorTarefaMs)}`])
    }
    md.push(`## ${titulo}: ${nome} — ms`, '', tabela(['Cenário', 'Quadros', 'Mediana', 'p95', 'p99', 'Máx', '> 33,3 ms', '> 50 ms', 'Interrupção por rodada', 'Long tasks (n / maior)'], linhas), '')
  }
  const linhas = []
  for (const c of CENARIOS) {
    const v = bruto.amostras.filter((a) => a.cenario === c.id)
    if (!v.length) continue
    const med = (fn) => resumo(v.map(fn)).mediana
    const r = { heapAntesMB: med((a) => a.memoria.antes.heapMB), heapDepoisMB: med((a) => a.memoria.depois.heapMB), nosAntes: med((a) => a.memoria.antes.nos), nosDepois: med((a) => a.memoria.depois.nos), visivelMs: med((a) => a.carga.visivelMs) }
    ;(out[chave][c.id] ??= {}).memoria = r
    linhas.push([rotulo(c.id), n(r.heapAntesMB), n(r.heapDepoisMB), r.nosAntes, r.nosDepois, s(r.visivelMs)])
  }
  md.push(`## ${titulo}: memória (heap JS após coleta; não inclui canvas, GPU nem imagens decodificadas)`, '', tabela(['Cenário', 'Heap após carga (MB)', 'Heap após a sequência (MB)', 'Nós DOM após carga', 'Nós DOM depois', 'Visível (s)'], linhas), '')
}
fluidez('p5-fluidez-bruto.json', 'Fluidez', 'fluidez')
fluidez('p5-cpu4x-bruto.json', 'SIMULAÇÃO com CPU 4× mais lenta (não é um aparelho móvel real)', 'cpu4x')

// ---------------------------------------------------------------- scalability
const esc = ler('p5-escala.json')
if (esc) {
  md.push('## Complexidade por bioma', '', tabela(['Modo · conjunto', 'Glifos', 'Caminhos', 'Caminhos/glifo', 'Elementos DOM', 'KiB', 'KiB gzip', 'Bytes/glifo', 'Construção (ms, mediana)'], Object.entries(esc.complexidade).map(([k, v]) => [k.replace('|', ' · '), v.glifos, v.caminhos, n(v.caminhosPorGlifo), v.elementosDom, n(v.bytes / 1024), n(v.bytesGzip / 1024), v.bytesPorGlifo, n(v.construirMs.mediana)])), '')
  const tipos = Object.entries(esc.complexidade).filter(([k]) => k.endsWith('|ambos')).flatMap(([k, v]) => Object.entries(v.porTipo).map(([t, x]) => [k.split('|')[0], t, x.glifos, n(x.caminhos / x.glifos), n(x.elementos / x.glifos), Math.round(x.bytes / x.glifos), n((x.caminhos / v.caminhos) * 100) + ' %']))
  md.push('## Complexidade por tipo de glifo', '', tabela(['Modo', 'Bioma:tipo', 'Glifos', 'Caminhos/glifo', 'Elementos/glifo', 'Bytes/glifo', 'Parte dos caminhos'], tipos), '')
  md.push('## Curva sintética de escala (SVG replicado; sonda de crescimento, não previsão)', '', tabela(['Caso', 'Caminhos', 'MiB', 'Análise do texto (ms)', 'Inserção + layout (ms)', 'Até quadro pintado (ms)', 'Quadros p95', 'p99', 'Máx', '> 50 ms'], Object.entries(esc.escala).map(([k, v]) => [k.replace(/\|/g, ' · '), v.caminhos, n(v.bytes / 1048576), n(v.analisarMs.mediana), n(v.inserirMs.mediana), n(v.ateQuadroPintadoMs.mediana), n(v.quadros.p95), n(v.quadros.p99), n(v.quadros.max), v.quadros.acima50])), '')
}

gravar('p5-resumo.json', out)
writeFileSync(join(SAIDA, 'P5-COMPARATIVOS.md'), md.join('\n') + '\n')
console.log('ok')
