/**
 * Page-side generator of the P2.4 material: the sepia consolidated on the C2 geometry (same silhouette and composition as the colour,
 * only the cartographic finish differs), the broadleaves and groves side by side in both modes, the refined complementary families
 * against their P2 controls in both modes, compositions over the approved grounds, the Terrasen comparison, readability at the real map
 * scales, and the E1-E5 SVG diagnostics (diagnostic only: no optimisation). Nothing here is placed on the map.
 * Ground: the approved A + M2 (colour) and S3 (sepia). Seed 11, Terrasen ON as approved.
 */
import { renderTerrain } from '../../src/lib/terreno'
import { desenharGlifo } from '../../src/lib/biomas/glifos'
import { GravadorSvg } from '../../src/lib/biomas/gravador-svg'
import { ordenarParaPintura, partesSvg, type SimboloOrdenado } from '../../src/lib/biomas/camada-vetorial'
import { TERRASEN } from '../../src/lib/proto/terrasen-bioma'
import type { GlifoBase, ModoDesenho } from '../../src/lib/biomas/tipos'
import { CELULA, CENAS, CROP, H, M, PIV, SUAVE, TEXTO, W, ZM, acharJanela, ampliar, folha, glifo, glifosDe, legenda, mediana, png, recortar, render, tile } from './pranchas-p2-pagina'

/**
 * orig   = the P2 drawings everywhere (historical control, sepia and colour);
 * origC2 = C2 trees and groves in both modes, complementary families as in P2 (isolates the complementary variable);
 * final  = C2 trees and groves in both modes + refined complementary families ('R'). Colour C2 is the P2.2 one, unchanged.
 */
type Variante = 'orig' | 'origC2' | 'final'
const COMPLEMENTARES = ['colina-suave', 'junco', 'rasteira']
const ARVORES = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular'] as const
const NOME: Record<string, string> = { 'folhosa-ampla': 'Folhosa · copa ampla', 'folhosa-alongada': 'Folhosa · copa alongada', 'folhosa-irregular': 'Folhosa · copa irregular', bosque: 'Bosque' }
const VS = [0.1, 0.3, 0.5, 0.7, 0.9]
const ESTUDO = 4
const ehArvore = (t: string) => t.startsWith('folhosa') || t === 'bosque'

function estiloPara(g: GlifoBase, v: Variante, modo: ModoDesenho): string {
  if (g.tipo === 'conifera' || g.tipo === 'colina' || g.tipo === 'montanha') return modo === 'cor' ? 'A' : 'B'
  if (v === 'orig') return 'A'
  if (COMPLEMENTARES.includes(g.tipo)) return v === 'final' ? 'R' : 'A'
  return ehArvore(g.tipo) ? 'C2' : 'A'
}

const ordem = (gs: GlifoBase[]) => [...gs].sort((a, b) => a.y - b.y)
function raster(ctx: CanvasRenderingContext2D, gs: GlifoBase[], v: Variante, modo: ModoDesenho) {
  for (const g of ordem(gs)) desenharGlifo(ctx, g, estiloPara(g, v, modo), modo)
}
function svgDe(gs: GlifoBase[], v: Variante, modo: ModoDesenho): string[] {
  const els: string[] = []
  for (const g of ordem(gs)) {
    const gr = new GravadorSvg()
    desenharGlifo(gr as unknown as CanvasRenderingContext2D, g, estiloPara(g, v, modo), modo)
    els.push(...gr.elementos)
  }
  return els
}
async function vetorial(gs: GlifoBase[], v: Variante, modo: ModoDesenho, w: number, h: number, z: number): Promise<HTMLCanvasElement> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * z)}" height="${Math.round(h * z)}" viewBox="0 0 ${w} ${h}">${svgDe(gs, v, modo).join('')}</svg>`
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  const cv = document.createElement('canvas')
  cv.width = Math.round(w * z)
  cv.height = Math.round(h * z)
  cv.getContext('2d')!.drawImage(img, 0, 0)
  return cv
}

// ---- generic block: native strip (5 v x 3 sizes), zoom-maximum row, optional study row ----------------------------------------------------------------
interface Linha {
  rotulo: string
  tipo: string
  modo: ModoDesenho
  v: Variante
  chao: string
  tamanhos: [number, number, number]
}
async function bloco(c: CanvasRenderingContext2D, b: Linha, y0: number, estudo: boolean): Promise<number> {
  let y = y0
  c.fillStyle = TEXTO
  c.font = '600 19px Georgia, serif'
  c.fillText(b.rotulo, M, y + 6)
  legenda(c, 'nativo 1×', M, y + 36, SUAVE)
  legenda(c, `tamanhos ${b.tamanhos.join(' · ')}`, M, y + 56, SUAVE, 14)
  for (let t = 0; t < 3; t++) {
    for (let k = 0; k < 5; k++) {
      const x = 190 + (t * 5 + k) * (CELULA + 4)
      c.drawImage(tile(b.chao, CELULA, CELULA), x, y + 14)
      c.save()
      c.translate(x, y + 14)
      raster(c, [glifo(b.tipo, VS[k]!, b.tamanhos[t]!, PIV[0], PIV[1])], b.v, b.modo)
      c.restore()
    }
  }
  y += CELULA + 30
  const zw = Math.round(CELULA * ZM)
  legenda(c, `zoom máximo ${ZM.toFixed(2)}×`, M, y + 36, SUAVE)
  legenda(c, `tamanho ${b.tamanhos[1]} · SVG`, M, y + 56, SUAVE, 14)
  for (let k = 0; k < 5; k++) {
    const x = 190 + k * (zw + 4)
    c.drawImage(tile(b.chao, zw, zw), x, y + 14)
    c.drawImage(await vetorial([glifo(b.tipo, VS[k]!, b.tamanhos[1], PIV[0], PIV[1])], b.v, b.modo, CELULA, CELULA, ZM), x, y + 14)
    legenda(c, `v ${VS[k]}`, x + 4, y + 30, SUAVE, 13)
  }
  y += zw + 24
  if (estudo) {
    legenda(c, `estudo ${ESTUDO}×`, M, y + 36, SUAVE)
    legenda(c, `tamanho ${b.tamanhos[2]} · SVG`, M, y + 56, SUAVE, 14)
    const ev = [0.31, 0.74, 0.52]
    for (let k = 0; k < ev.length; k++) {
      const x = 190 + k * (CELULA * ESTUDO + 6)
      c.drawImage(tile(b.chao, CELULA * ESTUDO, CELULA * ESTUDO), x, y + 14)
      c.drawImage(await vetorial([glifo(b.tipo, ev[k]!, b.tamanhos[2], PIV[0], PIV[1])], b.v, b.modo, CELULA, CELULA, ESTUDO), x, y + 14)
      legenda(c, `v ${ev[k]}`, x + 4, y + 30, SUAVE, 13)
    }
    y += CELULA * ESTUDO + 24
  }
  return y + 16 - y0
}
const alturaBloco = (estudo: boolean) => CELULA + 30 + Math.round(CELULA * ZM) + 24 + (estudo ? CELULA * ESTUDO + 24 : 0) + 16
const larguraBloco = (estudo: boolean) => Math.max(190 + 15 * (CELULA + 4), 190 + 5 * (Math.round(CELULA * ZM) + 4), estudo ? 190 + 3 * (CELULA * ESTUDO + 6) : 0) + M

async function folhaLinhas(titulo: string, sub: string, linhas: Linha[], estudo: boolean): Promise<string> {
  const { cv, c } = folha(titulo, sub, larguraBloco(estudo), linhas.length * alturaBloco(estudo))
  let y = 96
  for (const l of linhas) y += await bloco(c, l, y, estudo)
  return png(cv)
}

// ---- sheet 1: broadleaves, colour C2 | sepia P2 (control) | sepia C2 ------------------------------------------------------------------------------------
const trio = (tipo: string, chaoCor: string, chaoSepia: string, tam: [number, number, number]): Linha[] => [
  { rotulo: 'Colorido · C2 (aprovado, inalterado)', tipo, modo: 'cor', v: 'origC2', chao: chaoCor, tamanhos: tam },
  { rotulo: 'Sépia · P2 original (controle)', tipo, modo: 'sepia', v: 'orig', chao: chaoSepia, tamanhos: tam },
  { rotulo: 'Sépia · C2 (P2.4: mesma geometria do colorido, acabamento em tinta)', tipo, modo: 'sepia', v: 'origC2', chao: chaoSepia, tamanhos: tam },
]

// ---- complementary families, original x refined, both modes -------------------------------------------------------------------------------------------------
const FAM: { tipo: string; nome: string; tam: [number, number, number] }[] = [
  { tipo: 'colina-suave', nome: 'Colinas suaves (estudo de glifo)', tam: [7, 9.5, 12] },
  { tipo: 'junco', nome: 'Juncos', tam: [5, 7, 9] },
  { tipo: 'rasteira', nome: 'Vegetação rasteira', tam: [6, 8, 10] },
]
async function folhaFamilia(f: (typeof FAM)[number], chaoCor: string, chaoSepia: string): Promise<string> {
  const zw = Math.round(CELULA * ZM)
  const metade = 190 + 5 * (zw + 4)
  const hLinha = 70 + CELULA + 14 + zw + 24 + CELULA * 3 + 30
  const { cv, c } = folha(
    `${f.nome}: original (controle P2) × refinado (P2.3, aceito tecnicamente)`,
    'esquerda: colorido (cor mediana do chão A + M2) · direita: sépia (S3) · nativo 1× (5 v × 3 tamanhos), zoom máximo 2,83× e 3 variações a 3× · mesma geometria nos dois modos',
    2 * metade + M,
    2 * hLinha,
  )
  for (let r = 0; r < 2; r++) {
    const v: Variante = r === 0 ? 'orig' : 'final'
    const y = 96 + r * hLinha
    c.fillStyle = TEXTO
    c.font = '600 19px Georgia, serif'
    c.fillText(r === 0 ? 'Original (controle histórico do P2)' : 'Refinado', M, y + 6)
    for (const [mi, modo, chao] of [[0, 'cor', chaoCor], [1, 'sepia', chaoSepia]] as [number, ModoDesenho, string][]) {
      const ox = mi * metade
      legenda(c, modo === 'cor' ? 'colorido' : 'sépia', ox + M, y + 36, SUAVE)
      for (let t = 0; t < 3; t++) {
        for (let k = 0; k < 5; k++) {
          const x = ox + 90 + (t * 5 + k) * ((metade - 100) / 15)
          c.drawImage(tile(chao, CELULA, CELULA), x, y + 14)
          c.save()
          c.translate(x, y + 14)
          raster(c, [glifo(f.tipo, VS[k]!, f.tam[t]!, PIV[0], PIV[1])], v, modo)
          c.restore()
        }
      }
      for (let k = 0; k < 5; k++) {
        const x = ox + 90 + k * (zw + 4)
        c.drawImage(tile(chao, zw, zw), x, y + CELULA + 30)
        c.drawImage(await vetorial([glifo(f.tipo, VS[k]!, f.tam[1], PIV[0], PIV[1])], v, modo, CELULA, CELULA, ZM), x, y + CELULA + 30)
      }
      for (let k = 0; k < 3; k++) {
        const x = ox + 90 + k * (CELULA * 3 + 6)
        const yy = y + CELULA + 30 + zw + 10
        c.drawImage(tile(chao, CELULA * 3, CELULA * 3), x, yy)
        c.drawImage(await vetorial([glifo(f.tipo, [0.2, 0.5, 0.8][k]!, f.tam[2], PIV[0], PIV[1])], v, modo, CELULA, CELULA, 3), x, yy)
      }
    }
  }
  return png(cv)
}

// ---- compositions over the approved grounds ------------------------------------------------------------------------------------------------------------------------
type Item = [string, number, number, number, number]
const CENAS_COMP: { nome: string; itens: Item[] }[] = [
  {
    nome: 'A · colinas, juncos e bosque',
    itens: [
      ['colina-suave', 0.3, 12, 70, 56], ['colina-suave', 0.7, 9, 170, 48], ['colina-suave', 0.5, 10, 120, 80], ['bosque', 0.45, 8, 185, 112],
      ['junco', 0.2, 8, 40, 118], ['junco', 0.6, 7, 68, 128], ['junco', 0.85, 6, 100, 124], ['rasteira', 0.5, 5, 140, 130], ['folhosa-irregular', 0.4, 8, 22, 40],
    ],
  },
  {
    nome: 'B · campo aberto com vegetação rasteira',
    itens: [
      ['folhosa-ampla', 0.15, 9, 50, 50], ['folhosa-ampla', 0.8, 7, 160, 40], ['folhosa-irregular', 0.35, 9, 100, 94], ['folhosa-alongada', 0.6, 8, 210, 96],
      ['rasteira', 0.7, 6, 140, 130], ['rasteira', 0.1, 5, 72, 128], ['rasteira', 0.35, 7, 30, 100], ['rasteira', 0.9, 5, 190, 140], ['junco', 0.4, 6, 224, 134], ['colina-suave', 0.9, 8, 120, 40],
    ],
  },
  {
    nome: 'C · só as famílias complementares, para ler o peso relativo',
    itens: [
      ['colina-suave', 0.15, 11, 50, 50], ['colina-suave', 0.6, 9, 150, 40], ['colina-suave', 0.85, 12, 200, 70],
      ['junco', 0.3, 8, 40, 110], ['junco', 0.55, 7, 90, 120], ['junco', 0.8, 9, 130, 112], ['rasteira', 0.2, 7, 180, 124], ['rasteira', 0.6, 6, 215, 140], ['rasteira', 0.45, 5, 70, 140], ['rasteira', 0.75, 8, 20, 134],
    ],
  },
]

async function folhaComposicoes(modo: ModoDesenho, base: HTMLCanvasElement, rx: number, ry: number): Promise<string> {
  const zw = Math.round(CROP.w * ZM)
  const zh = Math.round(CROP.h * ZM)
  const largura = 2 * (CROP.w + 10) + 2 * (zw + 10) + 2 * M
  const { cv, c } = folha(
    `Composições sobre o terreno aprovado (${modo === 'cor' ? 'colorido A + M2' : 'sépia S3'}): complementares original × refinado`,
    `colunas: 1× original · 1× refinado · zoom máximo ${ZM.toFixed(2)}× original · zoom máximo refinado · árvores e bosques em C2 nas duas colunas (só as complementares mudam)`,
    largura,
    CENAS_COMP.length * (zh + 48),
  )
  for (let i = 0; i < CENAS_COMP.length; i++) {
    const y = 96 + i * (zh + 48)
    const gs = glifosDe(CENAS_COMP[i]!.itens)
    for (const [ci, v] of [[0, 'origC2'], [1, 'final']] as [number, Variante][]) {
      const crop = recortar(base, rx, ry, CROP.w, CROP.h)
      raster(crop.getContext('2d')!, gs, v, modo)
      c.drawImage(crop, M + ci * (CROP.w + 10), y)
      c.drawImage(ampliar(recortar(base, rx, ry, CROP.w, CROP.h), ZM), M + 2 * (CROP.w + 10) + ci * (zw + 10), y)
      c.drawImage(await vetorial(gs, v, modo, CROP.w, CROP.h, ZM), M + 2 * (CROP.w + 10) + ci * (zw + 10), y)
    }
    legenda(c, CENAS_COMP[i]!.nome, M, y + zh + 24, TEXTO, 16)
  }
  return png(cv)
}

/** The hand-placed P2 scenes (trees, groves, hills...) in the final state: colour and sepia side by side, 1x and maximum zoom. */
async function folhaCenasLadoALado(cor: HTMLCanvasElement, sepia: HTMLCanvasElement, rx: number, ry: number): Promise<string> {
  const zw = Math.round(CROP.w * ZM)
  const zh = Math.round(CROP.h * ZM)
  const { cv, c } = folha(
    'Folhosas e bosques C2 sobre os terrenos aprovados: colorido × sépia, lado a lado',
    `por linha: 1× colorido · 1× sépia · zoom máximo ${ZM.toFixed(2)}× colorido · zoom máximo sépia (SVG) · mesma composição, mesma silhueta; muda só o acabamento · posições à mão (não é distribuição)`,
    2 * (CROP.w + 10) + 2 * (zw + 10) + 2 * M,
    CENAS.length * (zh + 44),
  )
  for (let i = 0; i < CENAS.length; i++) {
    const y = 96 + i * (zh + 44)
    const gs = glifosDe(CENAS[i]!.itens)
    for (const [ci, modo, base] of [[0, 'cor', cor], [1, 'sepia', sepia]] as [number, ModoDesenho, HTMLCanvasElement][]) {
      const crop = recortar(base, rx, ry, CROP.w, CROP.h)
      raster(crop.getContext('2d')!, gs, 'final', modo)
      c.drawImage(crop, M + ci * (CROP.w + 10), y)
      c.drawImage(ampliar(recortar(base, rx, ry, CROP.w, CROP.h), ZM), M + 2 * (CROP.w + 10) + ci * (zw + 10), y)
      c.drawImage(await vetorial(gs, 'final', modo, CROP.w, CROP.h, ZM), M + 2 * (CROP.w + 10) + ci * (zw + 10), y)
    }
    legenda(c, CENAS[i]!.nome, M, y + zh + 22, TEXTO, 16)
  }
  return png(cv)
}

/** Outline weight and light seams where crowns overlap: the grove in colour C2, sepia P2 and sepia C2, at 2x (SVG) and at the real 1x. */
async function folhaBosqueContornos(chaoCor: string, chaoSepia: string): Promise<string> {
  const casos: [number, number][] = [[0.31, 10], [0.74, 10], [0.52, 10], [0.12, 10]]
  const w = 100
  const h = 80
  const sc = 3
  const linhas: { nome: string; modo: ModoDesenho; v: Variante; chao: string }[] = [
    { nome: 'Colorido · C2', modo: 'cor', v: 'origC2', chao: chaoCor },
    { nome: 'Sépia · P2 original', modo: 'sepia', v: 'orig', chao: chaoSepia },
    { nome: 'Sépia · C2 (P2.4)', modo: 'sepia', v: 'origC2', chao: chaoSepia },
  ]
  const hLinha = h * sc + 30 + h + 20
  const { cv, c } = folha('Bosques densos: halo claro e contornos nas sobreposições', 'bosques a 3× (SVG); abaixo de cada um, o mesmo bosque no 1× real · v = 0,31 · 0,74 · 0,52 · 0,12 · tamanho 10', 2 * M + 230 + casos.length * (w * sc + 8), linhas.length * hLinha + 20)
  let y = 96
  for (const l of linhas) {
    c.fillStyle = TEXTO
    c.font = '600 16px Georgia, serif'
    c.fillText(l.nome, M, y + 40)
    let x = 230
    for (const [v, t] of casos) {
      const g = [glifo('bosque', v, t, w / 2, h * 0.7)]
      c.drawImage(tile(l.chao, w * sc, h * sc), x, y)
      c.drawImage(await vetorial(g, l.v, l.modo, w, h, sc), x, y)
      const nat = tile(l.chao, w, h)
      raster(nat.getContext('2d')!, g, l.v, l.modo)
      c.drawImage(nat, x, y + h * sc + 8)
      x += w * sc + 8
    }
    y += hLinha
  }
  return png(cv)
}

// ---- Terrasen comparison, both modes -----------------------------------------------------------------------------------------------------------------------------------------
async function folhaTerrasen(modo: ModoDesenho, chaoA: string, chaoT: string): Promise<string> {
  const zw = Math.round(CELULA * ZM)
  const tam = [6.5, 9, 12]
  const linhas: { nome: string; tipo: string; chao: string; ts: number[] }[] = [
    { nome: `Terrasen · conífera (aprovada, ${modo === 'cor' ? 'A' : 'B'})`, tipo: 'conifera', chao: chaoT, ts: tam },
    ...ARVORES.map((tipo) => ({ nome: `${NOME[tipo]!.replace('Folhosa', 'Adarlan')} · C2`, tipo, chao: chaoA, ts: tam })),
    { nome: 'Adarlan · bosque · C2 (tamanhos 5 · 7 · 9)', tipo: 'bosque', chao: chaoA, ts: [5, 7, 9] },
    { nome: `Terrasen · colina (rocha, aprovada)`, tipo: 'colina', chao: chaoT, ts: [6, 9, 12] },
    { nome: 'Adarlan · colina suave (refinada)', tipo: 'colina-suave', chao: chaoA, ts: [7, 9.5, 12] },
  ]
  const hLinha = CELULA + 12 + zw + 20
  const { cv, c } = folha(
    `Adarlan × Terrasen, lado a lado (${modo === 'cor' ? 'colorido' : 'sépia'})`,
    'mesma escala, 1× e zoom máximo · v = 0,5 · cada glifo sobre o chão do seu bioma' + (modo === 'sepia' ? ' (no sépia, o mesmo pergaminho)' : ''),
    Math.max(300 + 3 * (zw + 10) + 2 * M, 900),
    linhas.length * hLinha + 140,
  )
  let y = 96
  for (const l of linhas) {
    c.fillStyle = TEXTO
    c.font = '600 16px Georgia, serif'
    c.fillText(l.nome, M, y + 30)
    for (let k = 0; k < 3; k++) {
      const xn = 300 + k * (zw + 10)
      c.drawImage(tile(l.chao, CELULA, CELULA), xn, y)
      c.save()
      c.translate(xn, y)
      raster(c, [glifo(l.tipo, 0.5, l.ts[k]!, PIV[0], PIV[1])], 'final', modo)
      c.restore()
      c.drawImage(tile(l.chao, zw, zw), xn, y + CELULA + 12)
      c.drawImage(await vetorial([glifo(l.tipo, 0.5, l.ts[k]!, PIV[0], PIV[1])], 'final', modo, CELULA, CELULA, ZM), xn, y + CELULA + 12)
    }
    y += hLinha
  }
  c.fillStyle = TEXTO
  c.font = '600 16px Georgia, serif'
  c.fillText('Grupos no 1×: aglomerado de coníferas de Terrasen × bosques C2 (v 0,31 · 0,74 · 0,52)', M, y + 20)
  const coniferas = [[28, 50, 9], [44, 56, 7], [60, 48, 8], [38, 68, 8], [70, 66, 7.5], [20, 66, 6.5]].map(([x, yy, s], i) => glifo('conifera', (i * 0.37) % 1, s!, x!, yy!))
  const grupo = (chao: string, g: GlifoBase[], x: number) => {
    c.drawImage(tile(chao, 100, 86), x, y + 32)
    c.save()
    c.translate(x, y + 32)
    raster(c, g, 'final', modo)
    c.restore()
  }
  grupo(chaoT, coniferas, M)
  ;[0.31, 0.74, 0.52].forEach((v, i) => grupo(chaoA, [glifo('bosque', v, [8, 10, 7][i]!, 50, 56)], M + 110 * (i + 1)))
  return png(cv)
}

// ---- readability at the real map scales ----------------------------------------------------------------------------------------------------------------------------------------
function cenaTerrasen(): GlifoBase[] {
  const out: GlifoBase[] = []
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 26; i++) out.push(glifo('conifera', r(), 6.5 + 5.5 * r(), 14 + r() * (CROP.w - 28), 26 + r() * (CROP.h - 30)))
  return out
}
async function folhaLegibilidade(modo: ModoDesenho, base: HTMLCanvasElement, rx: number, ry: number, chaoTerrasen: string): Promise<string> {
  const escalas = [1.5, 1, 0.5, 0.35, 0.25]
  const nomes = ['2,83× (zoom máximo)', '1× (zoom 0)', '0,5× (zoom −1)', '0,35×', '0,25× (zoom −2, mínimo)']
  const montar = (g: GlifoBase[], chao: HTMLCanvasElement | string) => {
    const cv = typeof chao === 'string' ? tile(chao, CROP.w, CROP.h) : recortar(chao, 0, 0, CROP.w, CROP.h)
    raster(cv.getContext('2d')!, g, 'final', modo)
    return cv
  }
  const adarlan = montar(glifosDe(CENAS[0]!.itens.concat(CENAS[3]!.itens)), recortar(base, rx, ry, CROP.w, CROP.h))
  const terrasen = montar(cenaTerrasen(), chaoTerrasen)
  const e0 = escalas.slice(1)
  const larg = Math.max(1500, 2 * M + e0.length * (CROP.w + 14))
  const alt = 2 * (CROP.h + 4 * Math.round(CROP.h * 0.25) + 70) + 40
  const { cv, c } = folha(
    `Legibilidade nas escalas reais do mapa (${modo === 'cor' ? 'colorido' : 'sépia'})`,
    'a composição em 1×, reduzida como o navegador reduz o raster do mapa (zoom −2 = 0,25×); abaixo de cada redução, a mesma imagem ampliada 4× sem suavização, para inspeção',
    larg,
    alt,
  )
  let y = 96
  for (const [nome, img] of [['Adarlan (folhosas C2, bosques C2, colinas, juncos, rasteiras refinados)', adarlan], ['Terrasen (coníferas aprovadas) para comparação', terrasen]] as const) {
    c.fillStyle = TEXTO
    c.font = '600 17px Georgia, serif'
    c.fillText(nome, M, y)
    for (let k = 0; k < e0.length; k++) {
      const x = M + k * (CROP.w + 14)
      const e = e0[k]!
      const pequeno = ampliar(img, e)
      c.drawImage(pequeno, x, y + 12)
      legenda(c, nomes[k + 1]!, x, y + 12 + CROP.h + 16, SUAVE, 13)
      if (e < 1) {
        const insp = ampliar(pequeno, Math.min(4, (CROP.w - 4) / pequeno.width), false)
        c.drawImage(insp, x, y + 12 + CROP.h + 24)
      }
    }
    y += CROP.h + 4 * Math.round(CROP.h * 0.25) + 70
  }
  return png(cv)
}

// ---- diagnostics: per-glyph SVG cost and the E1-E5 synthetic scenarios (diagnostic only) -------------------------------------------------------------------------
const estat = (xs: number[]) => ({ min: Math.min(...xs), media: Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10, max: Math.max(...xs) })
const VS20 = Array.from({ length: 20 }, (_, i) => (i + 0.5) / 20)
const kb = (n: number) => Math.round(n / 102.4) / 10

function custoPorGlifo() {
  const out: Record<string, unknown> = {}
  const tipos = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular', 'bosque', 'colina-suave', 'junco', 'rasteira']
  for (const t of tipos) {
    for (const v of ['orig', 'final'] as Variante[]) {
      for (const modo of ['cor', 'sepia'] as ModoDesenho[]) {
        const cam = VS20.map((x) => svgDe([glifo(t, x, 9, 0, 0)], v, modo).length)
        const by = VS20.map((x) => svgDe([glifo(t, x, 9, 0, 0)], v, modo).join('').length)
        out[`${t} · ${v === 'orig' ? 'P2 (controle)' : ehArvore(t) ? 'C2' : 'R'} · ${modo}`] = { caminhos: estat(cam), kb: { min: kb(Math.min(...by)), media: kb(by.reduce((a, b) => a + b, 0) / by.length), max: kb(Math.max(...by)) } }
      }
    }
  }
  return out
}

interface Cenario { id: string; nome: string; isoladas: number; bosques: number; colinas: number; juncos: number; rasteiras: number }
const CENARIOS: Cenario[] = [
  { id: 'E1', nome: 'esparso', isoladas: 60, bosques: 6, colinas: 6, juncos: 8, rasteiras: 20 },
  { id: 'E2', nome: 'árvores isoladas', isoladas: 200, bosques: 0, colinas: 10, juncos: 12, rasteiras: 40 },
  { id: 'E3', nome: 'equilibrado', isoladas: 120, bosques: 25, colinas: 10, juncos: 12, rasteiras: 40 },
  { id: 'E4', nome: 'bosques dominantes', isoladas: 40, bosques: 60, colinas: 10, juncos: 12, rasteiras: 40 },
  { id: 'E5', nome: 'denso (estresse)', isoladas: 250, bosques: 120, colinas: 20, juncos: 25, rasteiras: 80 },
]
function sintetico(c: Cenario): GlifoBase[] {
  let s = 1234567
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pos = () => ({ x: (0.62 + 0.28 * r()) * W, y: (0.2 + 0.35 * r()) * H })
  const out: GlifoBase[] = []
  const arv = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular']
  const add = (tipo: string, n: number, t0: number, t1: number) => {
    for (let i = 0; i < n; i++) out.push(glifo(tipo, r(), t0 + (t1 - t0) * r(), pos().x, pos().y))
  }
  for (let i = 0; i < c.isoladas; i++) out.push(glifo(arv[Math.floor(r() * 3)]!, r(), 7 + 4 * r(), pos().x, pos().y))
  add('bosque', c.bosques, 6, 10)
  add('colina-suave', c.colinas, 7, 12)
  add('junco', c.juncos, 5, 9)
  add('rasteira', c.rasteiras, 5, 8)
  return out
}
const mediana3 = (xs: number[]) => [...xs].sort((a, b) => a - b)[1]!

async function cenarios() {
  let planos: unknown[] = []
  renderTerrain(W, H, 11, 'colorido', 'v3', 'alta', { ativos: [{ bioma: TERRASEN, config: { estilo: 'A', estiloSepia: 'B', vetorial: true } }], registro: [TERRASEN], aoPlanejar: (p) => (planos = p) })
  const terrasen: Record<string, { simbolos: SimboloOrdenado[]; partes: string[] }> = {}
  for (const modo of ['cor', 'sepia'] as ModoDesenho[]) {
    const simbolos = ordenarParaPintura(planos as never, modo)
    terrasen[modo] = { simbolos, partes: partesSvg(simbolos, modo, W, H, 0) }
  }
  const contar = (partes: string[]) => ({ caminhos: partes.reduce((n, p) => n + (p.match(/<path /g)?.length ?? 0), 0), bytes: partes.join('').length })
  const base = { cor: contar(terrasen.cor!.partes), sepia: contar(terrasen.sepia!.partes), simbolosTerrasen: terrasen.cor!.simbolos.length }
  const linhas: Record<string, unknown>[] = []
  for (const c of CENARIOS) {
    const gs = sintetico(c)
    for (const [rotulo, v, modo] of [['colorido · P2 (controle)', 'orig', 'cor'], ['colorido · C2 + R', 'final', 'cor'], ['sépia · P2 (controle)', 'orig', 'sepia'], ['sépia · C2 + R', 'final', 'sepia']] as [string, Variante, ModoDesenho][]) {
      const simbolos: SimboloOrdenado[] = [...terrasen[modo]!.simbolos, ...gs.map((g) => ({ g, bioma: 'adarlan-sintetico', estilo: estiloPara(g, v, modo), i: 0 }))].sort((a, b) => a.g.y - b.g.y).map((s, i) => ({ ...s, i }))
      const tGrav: number[] = []
      const tRender: number[] = []
      let partes: string[] = []
      for (let rep = 0; rep < 3; rep++) {
        const t0 = performance.now()
        partes = partesSvg(simbolos, modo, W, H, 0)
        const t1 = performance.now()
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${partes.join('')}</svg>`
        const img = new Image()
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
        await img.decode()
        const cv = document.createElement('canvas')
        cv.width = W
        cv.height = H
        cv.getContext('2d')!.drawImage(img, 0, 0)
        const t2 = performance.now()
        tGrav.push(t1 - t0)
        tRender.push(t2 - t1)
      }
      const total = contar(partes)
      linhas.push({
        cenario: c.id,
        nome: c.nome,
        variante: rotulo,
        glifosAdarlan: gs.length,
        caminhosTotal: total.caminhos,
        kbTotal: Math.round(total.bytes / 1024),
        caminhosAdarlan: total.caminhos - base[modo].caminhos,
        kbAdarlan: Math.round((total.bytes - base[modo].bytes) / 1024),
        pctOrcamentoCaminhos: Math.round((total.caminhos / 30000) * 1000) / 10,
        pctOrcamentoBytes: Math.round((total.bytes / (4 * 1024 * 1024)) * 1000) / 10,
        msGravacaoMediana: Math.round(mediana3(tGrav)),
        msDecodificarRasterizarMediana: Math.round(mediana3(tRender)),
      })
    }
  }
  return {
    terrasenAtual: base,
    orcamentoProvisorioR10: { caminhosPorModo: 30000, bytesPorModo: '4 MB' },
    cenarios: CENARIOS,
    resultados: linhas,
    avisos: [
      'DIAGNÓSTICO para a futura integração. Nenhuma otimização foi feita.',
      'Cenários SINTÉTICOS: os glifos são espalhados numa caixa só para montar um SVG realista; não há distribuição de Adarlan no mapa.',
      'Quantidade de caminhos NÃO é prova de lentidão. Os tempos são indicativos: Chrome headless de mesa, sem limitação de CPU, uma máquina de desenvolvimento; não são medição em aparelho real.',
      'Tempo de gravação = construir o texto SVG de todos os símbolos (Terrasen + sintético). Tempo de decodificar e rasterizar = o navegador interpretar o SVG como imagem e desenhá-lo uma vez em 2400 × 1680, limite superior pessimista do custo de pintura inicial (a camada real é DOM vivo, não imagem).',
    ],
  }
}

export async function gerar(): Promise<{ imagens: Record<string, string>; custos: unknown; cenarios: unknown }> {
  const imagens: Record<string, string> = {}
  const cor = render('cor')
  const sepia = render('sepia')
  const [rx, ry] = acharJanela(cor)
  const chaoCor = mediana(recortar(cor, rx, ry, CROP.w, CROP.h))
  const chaoSepia = mediana(recortar(sepia, rx, ry, CROP.w, CROP.h))
  const terrasenCor = '#527A70' // the approved Terrasen ground (palette); sepia uses the same paper for both biomes

  const tam: [number, number, number] = [6.5, 9, 12]
  imagens['1a-folhosa-ampla-cor-e-sepia.png'] = await folhaLinhas('Folhosa · copa ampla: colorido C2 × sépia original × sépia C2', 'mesma geometria C2 nos dois modos; no sépia muda o acabamento (tinta sobre pergaminho) · v = 0,1 · 0,3 · 0,5 · 0,7 · 0,9', trio('folhosa-ampla', chaoCor, chaoSepia, tam), false)
  imagens['1b-folhosa-alongada-cor-e-sepia.png'] = await folhaLinhas('Folhosa · copa alongada: colorido C2 × sépia original × sépia C2', 'mesma geometria C2 nos dois modos; no sépia muda o acabamento (tinta sobre pergaminho) · v = 0,1 · 0,3 · 0,5 · 0,7 · 0,9', trio('folhosa-alongada', chaoCor, chaoSepia, tam), false)
  imagens['1c-folhosa-irregular-cor-e-sepia.png'] = await folhaLinhas('Folhosa · copa irregular: colorido C2 × sépia original × sépia C2', 'mesma geometria C2 nos dois modos; no sépia muda o acabamento (tinta sobre pergaminho) · v = 0,1 · 0,3 · 0,5 · 0,7 · 0,9', trio('folhosa-irregular', chaoCor, chaoSepia, tam), false)
  imagens['2-bosques-cor-e-sepia.png'] = await folhaLinhas('Bosques: colorido C2 × sépia original × sépia C2', 'a estrutura do bosque (tamanhos, árvore dominante, ordem, sem centros empilhados) é a mesma nos dois modos · tamanhos 5 · 7 · 9 · estudo 4× nas sobreposições', trio('bosque', chaoCor, chaoSepia, [5, 7, 9]), true)
  imagens['2b-bosques-halo-e-contornos.png'] = await folhaBosqueContornos(chaoCor, chaoSepia)
  imagens['3a-colinas-original-x-refinado.png'] = await folhaFamilia(FAM[0]!, chaoCor, chaoSepia)
  imagens['3b-juncos-original-x-refinado.png'] = await folhaFamilia(FAM[1]!, chaoCor, chaoSepia)
  imagens['3c-rasteira-original-x-refinado.png'] = await folhaFamilia(FAM[2]!, chaoCor, chaoSepia)
  imagens['4-cenas-cor-x-sepia.png'] = await folhaCenasLadoALado(cor, sepia, rx, ry)
  imagens['5-composicoes-complementares-cor.png'] = await folhaComposicoes('cor', cor, rx, ry)
  imagens['5-composicoes-complementares-sepia.png'] = await folhaComposicoes('sepia', sepia, rx, ry)
  imagens['6-comparacao-terrasen-cor.png'] = await folhaTerrasen('cor', chaoCor, terrasenCor)
  imagens['6-comparacao-terrasen-sepia.png'] = await folhaTerrasen('sepia', chaoSepia, chaoSepia)
  imagens['7-legibilidade-cor.png'] = await folhaLegibilidade('cor', cor, rx, ry, terrasenCor)
  imagens['7-legibilidade-sepia.png'] = await folhaLegibilidade('sepia', sepia, rx, ry, chaoSepia)
  return { imagens, custos: custoPorGlifo(), cenarios: await cenarios() }
}
