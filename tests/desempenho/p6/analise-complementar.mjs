// P6.3: analysis of the no-biome scenario of a battery file. Reads saved samples only; it never loads a page.
//   node tests/desempenho/p6/analise-complementar.mjs p6-carga-bruto.json
//   node tests/desempenho/p6/analise-complementar.mjs p6-carga-complementar-bruto.json
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { RAIZ, resumo } from '../p5/base.mjs'

const CENARIO = 'normal|cor|nenhum|padrao'
const DISPERSAO_MAX = 0.15
const TETO_PCT = 5
const dados = JSON.parse(readFileSync(join(RAIZ, 'docs', 'biomas', 'adarlan', 'p6', process.argv[2]), 'utf8'))
if (dados.interrompido) {
  console.log(`INCONCLUSIVO: bateria interrompida (${dados.interrompido}); ${dados.amostras.length} cargas registradas`)
  process.exit(0)
}

const de = (lado) => dados.amostras.filter((a) => a.cenario === CENARIO && a.lado === lado).sort((a, b) => a.par - b.par)
const [antes, depois] = [de('antes'), de('depois')]
if (antes.length !== 10 || depois.length !== 10) throw new Error('esperava 10 pares completos')
const pares = antes.map((a, i) => ({ par: a.par + 1, primeiro: a.primeiroDoPar ? 'antes' : 'depois', antes: a.visivelMs, depois: depois[i].visivelMs, variacaoPct: (depois[i].visivelMs / a.visivelMs - 1) * 100 }))
const mediana = (v) => resumo(v).mediana
const diferenca = (ps) => (mediana(ps.map((p) => p.depois)) / mediana(ps.map((p) => p.antes)) - 1) * 100

// paired bootstrap (pairs are resampled whole) of the difference between medians; fixed seed, 20,000 resamples, percentile interval
let s = 12345
const rnd = () => {
  s = (s + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const boot = Array.from({ length: 20000 }, () => diferenca(Array.from({ length: 10 }, () => pares[Math.floor(rnd() * 10)]))).sort((a, b) => a - b)

const lado = (nome, v) => {
  const r = resumo(v)
  return { lado: nome, ...r, dispersaoPct: +((r.mad / r.mediana) * 100).toFixed(1) }
}
const lados = [lado('antes', antes.map((a) => a.visivelMs)), lado('depois', depois.map((a) => a.visivelMs))]
const f = (x) => +x.toFixed(2)
console.table(pares.map((p) => ({ ...p, variacaoPct: f(p.variacaoPct) })))
console.table(lados)
const dif = diferenca(pares)
console.log('variação entre medianas       ', f(dif), '%')
console.log('mediana das variações pareadas', f(mediana(pares.map((p) => p.variacaoPct))), '%')
for (const o of ['antes', 'depois']) {
  const g = pares.filter((p) => p.primeiro === o)
  console.log(`  quando "${o}" rodou primeiro (n=${g.length}): mediana ${f(mediana(g.map((p) => p.variacaoPct)))} %`)
}
console.log('IC 95 % (bootstrap pareado)   ', f(boot[500]), 'a', f(boot[19499]), '%')
console.log('pares em que "depois" foi mais lento:', pares.filter((p) => p.variacaoPct > 0).length, 'de 10')
for (const k of ['picoRendererMB', 'heapAposGcMB', 'buffersAposGcMB']) console.log(k, mediana(antes.map((a) => a[k])), '->', mediana(depois.map((a) => a[k])))
const livres = [...antes, ...depois].map((a) => a.memoriaLivreMB)
console.log('memória livre antes das cargas (MB): mín', Math.min(...livres), 'mediana', mediana(livres), 'máx', Math.max(...livres))
const disperso = lados.some((l) => l.mad / l.mediana > DISPERSAO_MAX)
console.log('VEREDITO:', disperso ? 'INCONCLUSIVO (dispersão acima de 15 %)' : dif <= TETO_PCT ? 'ATENDIDO (variação entre medianas <= +5 %)' : 'NÃO ATENDIDO (variação entre medianas > +5 %)')
