/**
 * Page-side generator of the P2 study sheets (Adarlan new glyphs). Imported by tests/adarlan/pranchas-p2.mjs through the Vite
 * dev server. NOTHING here touches the map pipeline: the glyphs are drawn on canvases and on SVG built by the SAME recorder the
 * vector layer uses (so "compatible with the SVG engraver" is exercised for real), over ground crops rendered with the
 * approved P1 choices (colour: A + M2, ?adarlan=A2s; sepia: S3, ?adarlan=A3). Seed 11, geo v3, hydrography 'alta',
 * Terrasen ON as approved (A in colour, B in sepia).
 */
import { renderTerrain } from '../../src/lib/terreno'
import { ativosDoEstado } from '../../src/lib/biomas/registro'
import { desenharGlifo } from '../../src/lib/biomas/glifos'
import { GravadorSvg } from '../../src/lib/biomas/gravador-svg'
import { registrarGlifosAdarlan, TIPOS_ADARLAN } from '../../src/lib/biomas/adarlan/glifos-adarlan'
import type { GlifoBase, ModoDesenho } from '../../src/lib/biomas/tipos'
import { geometria } from '../navegador/adarlan-geometria'

export const W = 2400
export const H = 1680
export const ZM = Math.pow(2, 1.5) // the map's maxZoom (1.5) in scale
const ESTUDO = 6
export const FUNDO = '#211912'
export const TEXTO = '#f1e3c4'
export const SUAVE = '#b9a57f'

registrarGlifosAdarlan()

type Tipo = string
export const glifo = (tipo: Tipo, v: number, tam: number, x: number, y: number): GlifoBase => ({ x, y, tipo, tam, neve: false, rot: 0, v })
/** Terrasen's approved style: A in colour, B in sepia. Adarlan's glyphs ignore the style. */
const estiloDe = (modo: ModoDesenho) => (modo === 'cor' ? 'A' : 'B')

export function render(modo: ModoDesenho): HTMLCanvasElement {
  const ativos = ativosDoEstado({ terrasen: 'AB', adarlan: modo === 'cor' ? 'A2s' : 'A3' }, { vetor: false })
  return renderTerrain(W, H, 11, modo === 'cor' ? 'colorido' : 'classico', 'v3', 'alta', { ativos })
}

export function recortar(cv: HTMLCanvasElement, x: number, y: number, w: number, h: number): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  out.getContext('2d')!.drawImage(cv, x, y, w, h, 0, 0, w, h)
  return out
}

export function mediana(cv: HTMLCanvasElement): string {
  const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data
  const canais = [[], [], []] as number[][]
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) canais[k]!.push(d[i + k]!)
  const m = canais.map((c) => c.sort((a, b) => a - b)[c.length >> 1]!)
  return '#' + m.map((v) => v.toString(16).padStart(2, '0')).join('')
}

/** A glyph (or several) recorded with the SVG recorder, rasterised at scale `z` as a transparent canvas of w × h map units. */
async function vetorial(glifos: GlifoBase[], modo: ModoDesenho, w: number, h: number, z: number): Promise<HTMLCanvasElement> {
  const els: string[] = []
  for (const g of [...glifos].sort((a, b) => a.y - b.y)) {
    const gr = new GravadorSvg()
    desenharGlifo(gr as unknown as CanvasRenderingContext2D, g, g.tipo === 'conifera' || g.tipo === 'colina' ? estiloDe(modo) : 'A', modo)
    els.push(...gr.elementos)
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * z)}" height="${Math.round(h * z)}" viewBox="0 0 ${w} ${h}">${els.join('')}</svg>`
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  const cv = document.createElement('canvas')
  cv.width = Math.round(w * z)
  cv.height = Math.round(h * z)
  cv.getContext('2d')!.drawImage(img, 0, 0)
  return cv
}

function rasterizar(ctx: CanvasRenderingContext2D, glifos: GlifoBase[], modo: ModoDesenho) {
  for (const g of [...glifos].sort((a, b) => a.y - b.y)) desenharGlifo(ctx, g, g.tipo === 'conifera' || g.tipo === 'colina' ? estiloDe(modo) : 'A', modo)
}

/** The raster path of the map: drawn at 1×, then magnified by the browser with smoothing (what zoom does to the raster layer). */
export function ampliar(src: HTMLCanvasElement, z: number, suave = true): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = Math.round(src.width * z)
  out.height = Math.round(src.height * z)
  const c = out.getContext('2d')!
  c.imageSmoothingEnabled = suave
  c.imageSmoothingQuality = 'high'
  c.drawImage(src, 0, 0, out.width, out.height)
  return out
}

// ---- layout helpers ------------------------------------------------------------------------------------------------------
export const M = 18
export function folha(titulo: string, sub: string, w: number, h: number): { cv: HTMLCanvasElement; c: CanvasRenderingContext2D } {
  const cv = document.createElement('canvas')
  cv.width = Math.max(Math.ceil(w), 1100)
  cv.height = Math.ceil(h + 90)
  const c = cv.getContext('2d')!
  c.fillStyle = FUNDO
  c.fillRect(0, 0, cv.width, cv.height)
  c.fillStyle = TEXTO
  c.font = '600 28px Georgia, serif'
  c.fillText(titulo, M, 40)
  c.fillStyle = SUAVE
  c.font = '16px Georgia, serif'
  c.fillText(sub, M, 68)
  return { cv, c }
}
export const legenda = (c: CanvasRenderingContext2D, t: string, x: number, y: number, cor = TEXTO, tam = 16) => {
  c.fillStyle = cor
  c.font = `${tam}px Georgia, serif`
  c.fillText(t, x, y)
}
export const png = (cv: HTMLCanvasElement) => cv.toDataURL('image/png')
export function tile(cor: string, w: number, h: number): HTMLCanvasElement {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const c = cv.getContext('2d')!
  c.fillStyle = cor
  c.fillRect(0, 0, w, h)
  return cv
}

// ---- sheet 1: each family isolated (native, maximum map zoom, 6× study) ----------------------------------------------------------------
interface Familia {
  tipo: Tipo
  nome: string
  tamanhos: [number, number, number]
}
const ARVORES: Familia[] = [
  { tipo: 'folhosa-ampla', nome: 'Folhosa · copa ampla', tamanhos: [6, 9, 12] },
  { tipo: 'folhosa-alongada', nome: 'Folhosa · copa alongada', tamanhos: [6, 9, 12] },
  { tipo: 'folhosa-irregular', nome: 'Folhosa · copa irregular', tamanhos: [6, 9, 12] },
]
const OUTROS: Familia[] = [
  { tipo: 'bosque', nome: 'Bosque (grupo de folhosas)', tamanhos: [6, 8, 10] },
  { tipo: 'colina-suave', nome: 'Colina suave (estudo de glifo)', tamanhos: [7, 9.5, 12] },
  { tipo: 'junco', nome: 'Juncos', tamanhos: [5, 7, 9] },
  { tipo: 'rasteira', nome: 'Vegetação rasteira', tamanhos: [5, 7, 9] },
]
const VARIANTES = [0.1, 0.3, 0.5, 0.7, 0.9]
const ESTUDO_V = [0.2, 0.5, 0.8]
export const CELULA = 64
export const PIV: [number, number] = [32, 52]

async function folhaFamilias(titulo: string, familias: Familia[], modo: ModoDesenho, chao: string): Promise<string> {
  const wNativo = 15 * (CELULA + 4) + 190
  const wZoom = 5 * (Math.round(CELULA * ZM) + 4) + 190
  const wEst = 3 * (CELULA * ESTUDO + 6) + 190
  const largura = Math.max(wNativo, wZoom, wEst) + M
  const hFam = CELULA + 30 + Math.round(CELULA * ZM) + 30 + CELULA * ESTUDO + 34
  const { cv, c } = folha(titulo, `fundo liso (cor mediana do chão aprovado) · luz da esquerda · v = variação determinística do glifo · sem distribuição no mapa`, largura, familias.length * hFam + 20)
  for (let f = 0; f < familias.length; f++) {
    const fam = familias[f]!
    let y = 96 + f * hFam
    c.fillStyle = TEXTO
    c.font = '600 20px Georgia, serif'
    c.fillText(fam.nome, M, y + 8)
    // native 1×: 5 variants × 3 sizes, drawn straight on the canvas
    legenda(c, 'nativo 1×', M, y + 36, SUAVE)
    legenda(c, `tamanhos ${fam.tamanhos.join(' · ')}`, M, y + 56, SUAVE, 14)
    for (let t = 0; t < 3; t++) {
      for (let k = 0; k < 5; k++) {
        const x = 190 + (t * 5 + k) * (CELULA + 4)
        c.drawImage(tile(chao, CELULA, CELULA), x, y + 14)
        c.save()
        c.translate(x, y + 14)
        rasterizar(c, [glifo(fam.tipo, VARIANTES[k]!, fam.tamanhos[t]!, PIV[0], PIV[1])], modo)
        c.restore()
      }
    }
    y += CELULA + 30
    // maximum map zoom (2.83×): the SVG recorder's output
    legenda(c, `zoom máximo ${ZM.toFixed(2)}×`, M, y + 36, SUAVE)
    legenda(c, `tamanho ${fam.tamanhos[1]} · SVG`, M, y + 56, SUAVE, 14)
    for (let k = 0; k < 5; k++) {
      const x = 190 + k * (Math.round(CELULA * ZM) + 4)
      c.drawImage(tile(chao, Math.round(CELULA * ZM), Math.round(CELULA * ZM)), x, y + 14)
      c.drawImage(await vetorial([glifo(fam.tipo, VARIANTES[k]!, fam.tamanhos[1], PIV[0], PIV[1])], modo, CELULA, CELULA, ZM), x, y + 14)
      legenda(c, `v ${VARIANTES[k]}`, x + 4, y + 30, SUAVE, 13)
    }
    y += Math.round(CELULA * ZM) + 30
    legenda(c, `estudo ${ESTUDO}×`, M, y + 36, SUAVE)
    legenda(c, `tamanho ${fam.tamanhos[2]} · SVG`, M, y + 56, SUAVE, 14)
    for (let k = 0; k < 3; k++) {
      const x = 190 + k * (CELULA * ESTUDO + 6)
      c.drawImage(tile(chao, CELULA * ESTUDO, CELULA * ESTUDO), x, y + 14)
      c.drawImage(await vetorial([glifo(fam.tipo, ESTUDO_V[k]!, fam.tamanhos[2], PIV[0], PIV[1])], modo, CELULA, CELULA, ESTUDO), x, y + 14)
      legenda(c, `v ${ESTUDO_V[k]}`, x + 4, y + 30, SUAVE, 13)
    }
  }
  return png(cv)
}

// ---- scenes over the real ground (sheets 3, 5, 6) ------------------------------------------------------------------------------------------
type Item = [Tipo, number, number, number, number] // tipo, v, tam, x, y (crop-local)
export const CROP = { w: 240, h: 150 }

/** Hand-placed scenes, only to read the glyphs over the ground. Not a distribution scheme (P3). */
export const CENAS: { nome: string; itens: Item[] }[] = [
  {
    nome: 'A · bosques de tamanhos diferentes',
    itens: [
      ['bosque', 0.31, 10, 60, 62], ['bosque', 0.74, 7, 150, 52], ['bosque', 0.52, 8, 120, 112], ['bosque', 0.12, 6, 205, 100],
      ['rasteira', 0.4, 6, 30, 108], ['rasteira', 0.8, 5, 175, 78], ['rasteira', 0.2, 5, 85, 136], ['folhosa-ampla', 0.6, 9, 20, 48], ['folhosa-alongada', 0.35, 8, 228, 60],
    ],
  },
  {
    nome: 'B · um bosque dominante e folhosas isoladas',
    itens: [
      ['bosque', 0.66, 11, 120, 92], ['folhosa-irregular', 0.2, 9, 30, 70], ['folhosa-ampla', 0.9, 7, 205, 60], ['folhosa-alongada', 0.55, 8, 214, 124],
      ['folhosa-irregular', 0.7, 8, 48, 128], ['rasteira', 0.3, 6, 175, 126], ['rasteira', 0.6, 5, 76, 40],
    ],
  },
  {
    nome: 'C · colinas suaves, juncos e bosque',
    itens: [
      ['colina-suave', 0.3, 12, 70, 56], ['colina-suave', 0.7, 9, 170, 48], ['colina-suave', 0.5, 10, 120, 80], ['bosque', 0.45, 8, 185, 112],
      ['junco', 0.2, 8, 40, 118], ['junco', 0.6, 7, 68, 128], ['junco', 0.85, 6, 100, 124], ['rasteira', 0.5, 5, 140, 130], ['folhosa-irregular', 0.4, 8, 22, 40],
    ],
  },
  {
    nome: 'D · folhosas esparsas (campo aberto)',
    itens: [
      ['folhosa-ampla', 0.15, 9, 50, 50], ['folhosa-ampla', 0.8, 7, 160, 40], ['folhosa-irregular', 0.35, 9, 100, 94], ['folhosa-alongada', 0.6, 8, 210, 96], ['folhosa-alongada', 0.25, 7, 30, 120],
      ['rasteira', 0.7, 6, 140, 130], ['rasteira', 0.1, 5, 72, 128], ['junco', 0.4, 6, 224, 134], ['colina-suave', 0.9, 8, 120, 40],
    ],
  },
]
export const glifosDe = (itens: Item[]) => itens.map(([t, v, s, x, y]) => glifo(t, v, s, x, y))

/** A Terrasen-style scene of conifers for the readability comparison (same crop size, comparable count, Terrasen's own sizes). */
function cenaTerrasen(): GlifoBase[] {
  const out: GlifoBase[] = []
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 26; i++) out.push(glifo('conifera', r(), 6.5 + 5.5 * r(), 14 + r() * (CROP.w - 28), 26 + r() * (CROP.h - 30)))
  return out
}

async function folhaSobreChao(modo: ModoDesenho, base: HTMLCanvasElement, rx: number, ry: number): Promise<string> {
  const crop = recortar(base, rx, ry, CROP.w, CROP.h)
  const itens = glifosDe(CENAS[0]!.itens.concat(CENAS[2]!.itens.slice(0, 3)))
  const comRaster = document.createElement('canvas')
  comRaster.width = CROP.w
  comRaster.height = CROP.h
  const cr = comRaster.getContext('2d')!
  cr.drawImage(crop, 0, 0)
  rasterizar(cr, itens, modo)
  const zw = Math.round(CROP.w * ZM)
  const zh = Math.round(CROP.h * ZM)
  const { cv, c } = folha(
    `Glifos sobre o chão aprovado (${modo === 'cor' ? 'colorido A + M2' : 'sépia S3'})`,
    `recorte ${CROP.w}×${CROP.h} do mapa, semente 11 · glifos só para leitura, posições à mão (sem distribuição) · zoom máximo ${ZM.toFixed(2)}×`,
    2 * zw + 3 * M,
    CROP.h + zh * 2 + 120,
  )
  const y0 = 96
  c.drawImage(comRaster, M, y0)
  legenda(c, 'nativo 1× (raster)', M, y0 + CROP.h + 18, TEXTO, 15)
  c.drawImage(ampliar(crop, ZM), 2 * M + 0 + CROP.w + 30, y0)
  legenda(c, 'só o chão, ampliado (referência)', 2 * M + CROP.w + 30, y0 + zh + 18, TEXTO, 15)
  const y1 = y0 + zh + 44
  c.drawImage(ampliar(comRaster, ZM), M, y1)
  legenda(c, 'zoom máximo, camada raster (a ampliação suaviza os glifos)', M, y1 + zh + 18, TEXTO, 15)
  const fundoZ = ampliar(crop, ZM)
  c.drawImage(fundoZ, 2 * M + zw, y1)
  c.drawImage(await vetorial(itens, modo, CROP.w, CROP.h, ZM), 2 * M + zw, y1)
  legenda(c, 'zoom máximo, camada vetorial (SVG do gravador, nítido)', 2 * M + zw, y1 + zh + 18, TEXTO, 15)
  return png(cv)
}

async function folhaComparacao(modo: ModoDesenho, chaoAdarlan: string, chaoTerrasen: string): Promise<string> {
  const tam = [6.5, 9, 12]
  const colunas = 3
  const cw = CELULA
  const zw = Math.round(CELULA * ZM)
  const linhas: { nome: string; tipo: Tipo; chao: string; tamanhos: number[]; conj?: boolean }[] = [
    { nome: 'Terrasen · conifera (aprovada)', tipo: 'conifera', chao: chaoTerrasen, tamanhos: tam },
    { nome: 'Adarlan · folhosa ampla', tipo: 'folhosa-ampla', chao: chaoAdarlan, tamanhos: tam },
    { nome: 'Adarlan · folhosa alongada', tipo: 'folhosa-alongada', chao: chaoAdarlan, tamanhos: tam },
    { nome: 'Adarlan · folhosa irregular', tipo: 'folhosa-irregular', chao: chaoAdarlan, tamanhos: tam },
    { nome: 'Terrasen · colina (rocha, aprovada)', tipo: 'colina', chao: chaoTerrasen, tamanhos: [6, 9, 12] },
    { nome: 'Adarlan · colina suave (estudo)', tipo: 'colina-suave', chao: chaoAdarlan, tamanhos: [7, 9.5, 12] },
  ]
  const hLinha = cw + 12 + zw + 36
  const largura = Math.max(300 + colunas * (zw + 10) + 2 * M, 900)
  const { cv, c } = folha(
    `Adarlan × Terrasen, lado a lado (${modo === 'cor' ? 'colorido: Terrasen A' : 'sépia: Terrasen B'})`,
    `cada glifo sobre o chão do seu bioma (Terrasen: cor lisa do chão aprovado) · mesma escala · 1× e zoom máximo ${ZM.toFixed(2)}× · v = 0,5`,
    largura,
    linhas.length * hLinha + 40 + 2 * (CELULA + 14 + 86) + 70,
  )
  let y = 96
  for (const l of linhas) {
    c.fillStyle = TEXTO
    c.font = '600 17px Georgia, serif'
    c.fillText(l.nome, M, y + 28)
    legenda(c, `tamanhos ${l.tamanhos.join(' · ')}`, M, y + 50, SUAVE, 14)
    for (let k = 0; k < colunas; k++) {
      const xn = 300 + k * (zw + 10)
      c.drawImage(tile(l.chao, cw, cw), xn, y)
      c.save()
      c.translate(xn, y)
      rasterizar(c, [glifo(l.tipo, 0.5, l.tamanhos[k]!, PIV[0], PIV[1])], modo)
      c.restore()
      c.drawImage(tile(l.chao, zw, zw), xn, y + cw + 12)
      c.drawImage(await vetorial([glifo(l.tipo, 0.5, l.tamanhos[k]!, PIV[0], PIV[1])], modo, CELULA, CELULA, ZM), xn, y + cw + 12)
    }
    y += hLinha
  }
  // groves: a Terrasen conifer cluster vs an Adarlan grove, native only
  c.fillStyle = TEXTO
  c.font = '600 17px Georgia, serif'
  c.fillText('Grupos: Terrasen (aglomerado de coníferas) × Adarlan (bosque)', M, y + 24)
  const grupo = (chao: string, g: GlifoBase[], x: number, yy: number, w: number, h: number) => {
    c.drawImage(tile(chao, w, h), x, yy)
    c.save()
    c.translate(x, yy)
    rasterizar(c, g, modo)
    c.restore()
  }
  const coniferas = [[28, 50, 9], [44, 56, 7], [60, 48, 8], [38, 68, 8], [70, 66, 7.5], [20, 66, 6.5]].map(([x, yy, s], i) => glifo('conifera', (i * 0.37) % 1, s!, x!, yy!))
  grupo(chaoTerrasen, coniferas, M, y + 38, 100, 86)
  grupo(chaoAdarlan, [glifo('bosque', 0.31, 8, 50, 52)], M + 110, y + 38, 100, 86)
  grupo(chaoAdarlan, [glifo('bosque', 0.74, 10, 50, 56)], M + 220, y + 38, 100, 86)
  grupo(chaoAdarlan, [glifo('bosque', 0.52, 6, 50, 52)], M + 330, y + 38, 100, 86)
  return png(cv)
}

async function folhaBosques(modo: ModoDesenho, base: HTMLCanvasElement, rx: number, ry: number): Promise<string> {
  const zw = Math.round(CROP.w * ZM)
  const zh = Math.round(CROP.h * ZM)
  const { cv, c } = folha(
    `Composições experimentais de bosques (${modo === 'cor' ? 'colorido A + M2' : 'sépia S3'})`,
    `só em folha, fora do mapa · à esquerda 1× (raster), à direita zoom máximo ${ZM.toFixed(2)}× (SVG) · posições à mão para ler agrupamento, sobreposição e simetria`,
    CROP.w + zw + 3 * M + 20,
    CENAS.length * (zh + 44),
  )
  for (let i = 0; i < CENAS.length; i++) {
    const y = 96 + i * (zh + 44)
    const crop = recortar(base, rx, ry, CROP.w, CROP.h)
    const itens = glifosDe(CENAS[i]!.itens)
    const cr = crop.getContext('2d')!
    rasterizar(cr, itens, modo)
    c.drawImage(crop, M, y)
    const fundo = ampliar(recortar(base, rx, ry, CROP.w, CROP.h), ZM)
    c.drawImage(fundo, 2 * M + CROP.w + 20, y)
    c.drawImage(await vetorial(itens, modo, CROP.w, CROP.h, ZM), 2 * M + CROP.w + 20, y)
    legenda(c, CENAS[i]!.nome, M, y + zh + 20, TEXTO, 16)
  }
  return png(cv)
}

async function folhaLegibilidade(modo: ModoDesenho, base: HTMLCanvasElement, rx: number, ry: number, chaoTerrasen: string): Promise<string> {
  const escalas = [1, 0.75, 0.5, 0.35, 0.25]
  const nomes = ['1× (zoom 0)', '0,75×', '0,5× (zoom −1)', '0,35×', '0,25× (zoom −2, mínimo)']
  const montar = (g: GlifoBase[], chao: HTMLCanvasElement | string) => {
    const cv = typeof chao === 'string' ? tile(chao, CROP.w, CROP.h) : recortar(chao, 0, 0, CROP.w, CROP.h)
    rasterizar(cv.getContext('2d')!, g, modo)
    return cv
  }
  const adarlan = montar(glifosDe(CENAS[0]!.itens.concat(CENAS[3]!.itens)), recortar(base, rx, ry, CROP.w, CROP.h))
  const terrasen = montar(cenaTerrasen(), chaoTerrasen)
  const larg = 2 * M + escalas.length * (CROP.w + 14)
  const alt = 2 * (CROP.h + 4 * Math.round(CROP.h * 0.25) + 70) + 40
  const { cv, c } = folha(
    `Legibilidade em escalas reduzidas (${modo === 'cor' ? 'colorido' : 'sépia'})`,
    'a composição em 1×, reduzida como o navegador reduz o raster do mapa (zoom −2 = 0,25×); abaixo de cada redução, a mesma imagem ampliada 4× sem suavização, para inspeção',
    larg,
    alt,
  )
  let y = 96
  for (const [nome, img] of [['Adarlan (folhosas, bosques, colinas, juncos)', adarlan], ['Terrasen (coníferas aprovadas) para comparação', terrasen]] as const) {
    c.fillStyle = TEXTO
    c.font = '600 17px Georgia, serif'
    c.fillText(nome, M, y)
    for (let k = 0; k < escalas.length; k++) {
      const x = M + k * (CROP.w + 14)
      const e = escalas[k]!
      const pequeno = ampliar(img, e)
      c.drawImage(pequeno, x, y + 12)
      legenda(c, nomes[k]!, x, y + 12 + CROP.h + 16, SUAVE, 13)
      if (e < 1) {
        // inspection zoom: nearest neighbour, at most 4× so it fits the column
        const insp = ampliar(pequeno, Math.min(4, (CROP.w - 4) / pequeno.width), false)
        c.drawImage(insp, x, y + 12 + CROP.h + 24)
      }
    }
    y += CROP.h + 4 * Math.round(CROP.h * 0.25) + 70
  }
  return png(cv)
}

/** The window (CROP-sized) inside Adarlan with the least water/river (blue pixels) and only land, nearest to Rifthold's area. */
export function acharJanela(cor: HTMLCanvasElement): [number, number] {
  const geo = geometria()
  const d = cor.getContext('2d')!.getImageData(0, 0, W, H).data
  let melhor: [number, number] = [Math.round(0.7 * W), Math.round(0.4 * H)]
  let pontos = Infinity
  for (let y = Math.round(0.2 * H); y <= Math.round(0.62 * H); y += 15) {
    for (let x = Math.round(0.6 * W); x <= Math.round(0.95 * W) - CROP.w; x += 15) {
      let azul = 0
      let fora = 0
      for (let j = 0; j < CROP.h; j += 2) {
        for (let i = 0; i < CROP.w; i += 2) {
          const p = (y + j) * W + x + i
          if (!geo.terra[p] || geo.dA[p]! > 1) fora++
          const r = d[p * 4]!
          const b = d[p * 4 + 2]!
          if (b > r + 18) azul++
        }
      }
      const custo = azul * 100 + fora * 100 + Math.hypot(x - 0.7 * W, y - 0.4 * H) * 0.01
      if (custo < pontos) {
        pontos = custo
        melhor = [x, y]
      }
    }
  }
  return melhor
}

export async function gerar(): Promise<{ imagens: Record<string, string>; contagem: Record<string, number> }> {
  const imagens: Record<string, string> = {}
  const cor = render('cor')
  const sepia = render('sepia')
  // an interior window of Adarlan away from rivers: open ground near Rifthold (P1's crop, shifted to keep clear of the coast)
  const [rx, ry] = acharJanela(cor)
  const chaoCor = mediana(recortar(cor, rx, ry, CROP.w, CROP.h))
  const chaoSepia = mediana(recortar(sepia, rx, ry, CROP.w, CROP.h))
  const terrasenCor = '#527A70' // the approved Terrasen ground (palette)
  // sepia has no zone colours: the same paper for both biomes
  const familias = async (modo: ModoDesenho, chao: string) => {
    const s = modo === 'cor' ? 'cor' : 'sepia'
    imagens[`1a-arvores-${s}.png`] = await folhaFamilias(`Folhosas de Adarlan, ${modo === 'cor' ? 'colorido' : 'sépia'}: três silhuetas`, ARVORES, modo, chao)
    imagens[`1b-bosque-colina-junco-${s}.png`] = await folhaFamilias(`Bosque, colina suave, juncos e vegetação rasteira, ${modo === 'cor' ? 'colorido' : 'sépia'}`, OUTROS, modo, chao)
  }
  await familias('cor', chaoCor)
  await familias('sepia', chaoSepia)
  imagens['3-sobre-chao-cor.png'] = await folhaSobreChao('cor', cor, rx, ry)
  imagens['3-sobre-chao-sepia.png'] = await folhaSobreChao('sepia', sepia, rx, ry)
  imagens['4-comparacao-terrasen-cor.png'] = await folhaComparacao('cor', chaoCor, terrasenCor)
  imagens['4-comparacao-terrasen-sepia.png'] = await folhaComparacao('sepia', chaoSepia, chaoSepia)
  imagens['5-bosques-cor.png'] = await folhaBosques('cor', cor, rx, ry)
  imagens['5-bosques-sepia.png'] = await folhaBosques('sepia', sepia, rx, ry)
  imagens['6-legibilidade-cor.png'] = await folhaLegibilidade('cor', cor, rx, ry, terrasenCor)
  imagens['6-legibilidade-sepia.png'] = await folhaLegibilidade('sepia', sepia, rx, ry, chaoSepia)
  return { imagens, contagem: { tipos: TIPOS_ADARLAN.length } }
}

