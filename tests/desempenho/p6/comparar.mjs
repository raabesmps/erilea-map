// P6: compares p6-identidade-antes.json with p6-identidade-depois.json. Exits non-zero if any raster or SVG differs.
//   node tests/desempenho/p6/comparar.mjs
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { RAIZ } from '../p5/base.mjs'

const ler = (r) => JSON.parse(readFileSync(join(RAIZ, 'docs', 'biomas', 'adarlan', 'p6', `p6-identidade-${r}.json`), 'utf8'))
const antes = ler('antes')
const depois = ler('depois')
console.log(`antes ${antes.commit.slice(0, 7)}  depois ${depois.commit.slice(0, 7)}  Chrome ${antes.navegador} / ${depois.navegador}`)
const ids = Object.keys(antes.cenarios)
let diferentes = ids.length === 14 && Object.keys(depois.cenarios).length === 14 ? 0 : 1
for (const id of ids) {
  const a = antes.cenarios[id]
  const d = depois.cenarios[id]
  const igual = !!d && a.raster === d.raster && a.svg === d.svg
  if (!igual) diferentes++
  console.log(`${igual ? 'idêntico' : 'DIFERE  '}  ${id.padEnd(28)} terrenos ${a.geracoesDeTerreno} -> ${d?.geracoesDeTerreno}`)
}
if (diferentes) process.exit(1)
