/**
 * Page-side generator of the P2.1 sheets: finishes A (control = the P2 drawing, byte-identical), B (moderate) and C (hand-illustrated)
 * for the three colour broadleaves. Colour only (sepia is still under evaluation). Same ground as P2 (A + M2), seed 11, Terrasen
 * ON as approved. Glyphs are drawn on canvases (native) and through the SVG recorder (zoom), exactly as in P2.
 */
import { desenharGlifo } from '../../src/lib/biomas/glifos'
import { GravadorSvg } from '../../src/lib/biomas/gravador-svg'
import type { GlifoBase } from '../../src/lib/biomas/tipos'
import { CELULA, CROP, M, PIV, SUAVE, TEXTO, W, H, ZM, acharJanela, ampliar, folha, glifo, legenda, mediana, png, recortar, render, tile } from './pranchas-p2-pagina'

type Acab = 'A' | 'B' | 'C'
const ACAB: { id: Acab; nome: string }[] = [
  { id: 'A', nome: 'A · controle (P2 aprovado tecnicamente)' },
  { id: 'B', nome: 'B · refinamento moderado' },
  { id: 'C', nome: 'C · ilustração cartográfica manual' },
]
const ESTUDO = 6
const VARIANTES = [0.1, 0.3, 0.5, 0.7, 0.9]
const FAMILIAS = [
  { tipo: 'folhosa-ampla', nome: 'Folhosa · copa ampla' },
  { tipo: 'folhosa-alongada', nome: 'Folhosa · copa alongada' },
  { tipo: 'folhosa-irregular', nome: 'Folhosa · copa irregular' },
]

/** A and every Terrasen glyph keep their own style argument; B and C only exist for the Adarlan broadleaves. */
const estiloDe = (g: GlifoBase, acab: Acab) => (g.tipo === 'conifera' || g.tipo === 'colina' ? 'A' : acab)

function raster(ctx: CanvasRenderingContext2D, gs: GlifoBase[], acab: Acab) {
  for (const g of [...gs].sort((a, b) => a.y - b.y)) desenharGlifo(ctx, g, estiloDe(g, acab), 'cor')
}

async function vetorial(gs: GlifoBase[], acab: Acab, w: number, h: number, z: number): Promise<HTMLCanvasElement> {
  const els: string[] = []
  for (const g of [...gs].sort((a, b) => a.y - b.y)) {
    const gr = new GravadorSvg()
    desenharGlifo(gr as unknown as CanvasRenderingContext2D, g, estiloDe(g, acab), 'cor')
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

/** Trees only (no groves, hills, reeds: those families are not part of P2.1), hand-placed just to read the finish over the ground. */
type Item = [string, number, number, number, number]
const CENA: Item[] = [
  ['folhosa-ampla', 0.6, 9, 28, 52], ['folhosa-alongada', 0.35, 9, 78, 46], ['folhosa-irregular', 0.2, 10, 128, 58], ['folhosa-ampla', 0.9, 8, 190, 44],
  ['folhosa-alongada', 0.7, 8, 224, 66], ['folhosa-irregular', 0.75, 9, 52, 110], ['folhosa-ampla', 0.3, 10, 104, 118], ['folhosa-alongada', 0.15, 7, 156, 104],
  ['folhosa-irregular', 0.45, 8, 204, 124], ['folhosa-ampla', 0.55, 7, 20, 138],
]
const cena = (): GlifoBase[] => CENA.map(([t, v, s, x, y]) => glifo(t, v, s, x, y))

async function folhaFamilia(fam: { tipo: string; nome: string }, chao: string): Promise<string> {
  const wNativo = 15 * (CELULA + 4) + 190
  const wZoom = 5 * (Math.round(CELULA * ZM) + 4) + 190
  const wEst = 3 * (CELULA * ESTUDO + 6) + 190
  const hAcab = CELULA + 30 + Math.round(CELULA * ZM) + 30 + CELULA * ESTUDO + 44
  const { cv, c } = folha(
    `${fam.nome}: A × B × C (colorido)`,
    'A é o controle, idêntico ao P2 · B e C só no colorido · fundo liso (cor mediana do chão A + M2) · luz da esquerda · mesmo v em todas as versões',
    Math.max(wNativo, wZoom, wEst) + M,
    ACAB.length * hAcab,
  )
  for (let f = 0; f < ACAB.length; f++) {
    let y = 96 + f * hAcab
    const ac = ACAB[f]!
    c.fillStyle = TEXTO
    c.font = '600 20px Georgia, serif'
    c.fillText(ac.nome, M, y + 6)
    legenda(c, 'nativo 1×', M, y + 36, SUAVE)
    legenda(c, 'tamanhos 6 · 9 · 12', M, y + 56, SUAVE, 14)
    for (let t = 0; t < 3; t++) {
      for (let k = 0; k < 5; k++) {
        const x = 190 + (t * 5 + k) * (CELULA + 4)
        c.drawImage(tile(chao, CELULA, CELULA), x, y + 14)
        c.save()
        c.translate(x, y + 14)
        raster(c, [glifo(fam.tipo, VARIANTES[k]!, [6, 9, 12][t]!, PIV[0], PIV[1])], ac.id)
        c.restore()
      }
    }
    y += CELULA + 30
    legenda(c, `zoom máximo ${ZM.toFixed(2)}×`, M, y + 36, SUAVE)
    legenda(c, 'tamanho 9 · SVG', M, y + 56, SUAVE, 14)
    for (let k = 0; k < 5; k++) {
      const x = 190 + k * (Math.round(CELULA * ZM) + 4)
      c.drawImage(tile(chao, Math.round(CELULA * ZM), Math.round(CELULA * ZM)), x, y + 14)
      c.drawImage(await vetorial([glifo(fam.tipo, VARIANTES[k]!, 9, PIV[0], PIV[1])], ac.id, CELULA, CELULA, ZM), x, y + 14)
      legenda(c, `v ${VARIANTES[k]}`, x + 4, y + 30, SUAVE, 13)
    }
    y += Math.round(CELULA * ZM) + 30
    legenda(c, `estudo ${ESTUDO}×`, M, y + 36, SUAVE)
    legenda(c, 'tamanho 12 · SVG', M, y + 56, SUAVE, 14)
    for (let k = 0; k < 3; k++) {
      const x = 190 + k * (CELULA * ESTUDO + 6)
      c.drawImage(tile(chao, CELULA * ESTUDO, CELULA * ESTUDO), x, y + 14)
      c.drawImage(await vetorial([glifo(fam.tipo, [0.2, 0.5, 0.8][k]!, 12, PIV[0], PIV[1])], ac.id, CELULA, CELULA, ESTUDO), x, y + 14)
      legenda(c, `v ${[0.2, 0.5, 0.8][k]}`, x + 4, y + 30, SUAVE, 13)
    }
  }
  return png(cv)
}

async function folhaSobreChao(base: HTMLCanvasElement, rx: number, ry: number): Promise<string> {
  const zw = Math.round(CROP.w * ZM)
  const zh = Math.round(CROP.h * ZM)
  const { cv, c } = folha('Folhosas A × B × C sobre o chão aprovado (colorido A + M2)', `a mesma cena de 10 árvores em cada versão · à esquerda 1× (raster), à direita zoom máximo ${ZM.toFixed(2)}× (SVG) · posições à mão, sem distribuição`, CROP.w + zw + 3 * M + 20, ACAB.length * (zh + 44))
  for (let i = 0; i < ACAB.length; i++) {
    const y = 96 + i * (zh + 44)
    const crop = recortar(base, rx, ry, CROP.w, CROP.h)
    raster(crop.getContext('2d')!, cena(), ACAB[i]!.id)
    c.drawImage(crop, M, y)
    c.drawImage(ampliar(recortar(base, rx, ry, CROP.w, CROP.h), ZM), 2 * M + CROP.w + 20, y)
    c.drawImage(await vetorial(cena(), ACAB[i]!.id, CROP.w, CROP.h, ZM), 2 * M + CROP.w + 20, y)
    legenda(c, ACAB[i]!.nome, M, y + zh + 22, TEXTO, 16)
  }
  return png(cv)
}

async function folhaTerrasen(chaoAdarlan: string): Promise<string> {
  const chaoT = '#527A70'
  const zw = Math.round(CELULA * ZM)
  const tam = [6.5, 9, 12]
  const linhas: { nome: string; tipo: string; acab: Acab; chao: string }[] = [
    { nome: 'Terrasen · conifera (aprovada)', tipo: 'conifera', acab: 'A', chao: chaoT },
    ...(['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular'] as const).flatMap((tipo) =>
      (['A', 'B', 'C'] as const).map((acab) => ({ nome: `${tipo.replace('folhosa-', 'Adarlan · ')} · ${acab}`, tipo, acab, chao: chaoAdarlan })),
    ),
  ]
  const hLinha = CELULA + 12 + zw + 20
  const { cv, c } = folha('Adarlan A × B × C ao lado da conífera aprovada de Terrasen (colorido)', 'mesma escala, 1× e zoom máximo · v = 0,5 · tamanhos 6,5 · 9 · 12 · cada glifo sobre o chão do seu bioma', 300 + 3 * (zw + 10) + 2 * M, linhas.length * hLinha)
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
      raster(c, [glifo(l.tipo, 0.5, tam[k]!, PIV[0], PIV[1])], l.acab)
      c.restore()
      c.drawImage(tile(l.chao, zw, zw), xn, y + CELULA + 12)
      c.drawImage(await vetorial([glifo(l.tipo, 0.5, tam[k]!, PIV[0], PIV[1])], l.acab, CELULA, CELULA, ZM), xn, y + CELULA + 12)
    }
    y += hLinha
  }
  return png(cv)
}

function folhaLegibilidade(base: HTMLCanvasElement, rx: number, ry: number): string {
  const escalas = [1, 0.75, 0.5, 0.35, 0.25]
  const nomes = ['1×', '0,75×', '0,5×', '0,35×', '0,25× (mínimo)']
  const altLinha = CROP.h + 40
  const { cv, c } = folha('Legibilidade das folhosas A × B × C em escalas reduzidas (colorido)', 'cena de 10 árvores reduzida como o navegador reduz o raster (zoom −2 = 0,25×)', 2 * M + escalas.length * (CROP.w + 14), ACAB.length * altLinha + 20)
  ACAB.forEach((ac, i) => {
    const y = 96 + i * altLinha
    const img = recortar(base, rx, ry, CROP.w, CROP.h)
    raster(img.getContext('2d')!, cena(), ac.id)
    c.fillStyle = TEXTO
    c.font = '600 16px Georgia, serif'
    c.fillText(ac.nome, M, y)
    escalas.forEach((e, k) => {
      const x = M + k * (CROP.w + 14)
      c.drawImage(ampliar(img, e), x, y + 10)
      legenda(c, nomes[k]!, x, y + 10 + CROP.h + 16, SUAVE, 13)
    })
  })
  return png(cv)
}

export async function gerar(): Promise<{ imagens: Record<string, string> }> {
  const imagens: Record<string, string> = {}
  const cor = render('cor')
  const [rx, ry] = acharJanela(cor)
  const chao = mediana(recortar(cor, rx, ry, CROP.w, CROP.h))
  imagens['1a-ampla-ABC.png'] = await folhaFamilia(FAMILIAS[0]!, chao)
  imagens['1b-alongada-ABC.png'] = await folhaFamilia(FAMILIAS[1]!, chao)
  imagens['1c-irregular-ABC.png'] = await folhaFamilia(FAMILIAS[2]!, chao)
  imagens['2-sobre-chao-ABC.png'] = await folhaSobreChao(cor, rx, ry)
  imagens['3-comparacao-terrasen-ABC.png'] = await folhaTerrasen(chao)
  imagens['4-legibilidade-ABC.png'] = folhaLegibilidade(cor, rx, ry)
  void W
  void H
  return { imagens }
}
