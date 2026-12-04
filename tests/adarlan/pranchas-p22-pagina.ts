/**
 * Page-side generator of the P2.2 sheets: C consolidated ("C2": ampla = C, taller alongada, better integrated irregular), the grove
 * drawn with the consolidated broadleaves, the hills / reeds / low vegetation in both modes (unchanged, for evaluation), the
 * comparison with Terrasen and the SVG path counts (diagnostic only). Colour only for B/C/C2; the sepia is the P2 original.
 * Ground: the approved A + M2 (colour) and S3 (sepia). Seed 11, Terrasen ON as approved.
 */
import { desenharGlifo } from '../../src/lib/biomas/glifos'
import { GravadorSvg } from '../../src/lib/biomas/gravador-svg'
import type { GlifoBase, ModoDesenho } from '../../src/lib/biomas/tipos'
import { CELULA, CENAS, CROP, M, PIV, SUAVE, TEXTO, ZM, acharJanela, ampliar, folha, glifo, glifosDe, legenda, mediana, png, recortar, render, tile } from './pranchas-p2-pagina'

type Est = 'A' | 'B' | 'C' | 'C2'
const ESTUDO = 6
const VS = [0.1, 0.3, 0.5, 0.7, 0.9]
const arvores = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular'] as const
const NOME: Record<string, string> = { 'folhosa-ampla': 'Folhosa · copa ampla', 'folhosa-alongada': 'Folhosa · copa alongada', 'folhosa-irregular': 'Folhosa · copa irregular' }

const estiloDe = (g: GlifoBase, est: Est) => (g.tipo === 'conifera' || g.tipo === 'colina' ? 'A' : est)
const ordem = (gs: GlifoBase[]) => [...gs].sort((a, b) => a.y - b.y)

function raster(ctx: CanvasRenderingContext2D, gs: GlifoBase[], est: Est, modo: ModoDesenho = 'cor') {
  for (const g of ordem(gs)) desenharGlifo(ctx, g, estiloDe(g, est), modo)
}

function svgDe(gs: GlifoBase[], est: Est, modo: ModoDesenho): string[] {
  const els: string[] = []
  for (const g of ordem(gs)) {
    const gr = new GravadorSvg()
    desenharGlifo(gr as unknown as CanvasRenderingContext2D, g, estiloDe(g, est), modo)
    els.push(...gr.elementos)
  }
  return els
}

async function vetorial(gs: GlifoBase[], est: Est, w: number, h: number, z: number, modo: ModoDesenho = 'cor'): Promise<HTMLCanvasElement> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * z)}" height="${Math.round(h * z)}" viewBox="0 0 ${w} ${h}">${svgDe(gs, est, modo).join('')}</svg>`
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  const cv = document.createElement('canvas')
  cv.width = Math.round(w * z)
  cv.height = Math.round(h * z)
  cv.getContext('2d')!.drawImage(img, 0, 0)
  return cv
}

interface Bloco {
  rotulo: string
  tipo: string
  est: Est
  modo?: ModoDesenho
  chao: string
  tamanhos: [number, number, number]
  /** Zoom rows: lists of v (one row each). */
  zoomVs?: number[][]
  estudoVs?: number[]
}

/** native strip (5 v × 3 sizes), zoom-maximum row(s), 6× study row: returns the height used. */
async function bloco(c: CanvasRenderingContext2D, b: Bloco, y0: number): Promise<number> {
  const modo = b.modo ?? 'cor'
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
      raster(c, [glifo(b.tipo, VS[k]!, b.tamanhos[t]!, PIV[0], PIV[1])], b.est, modo)
      c.restore()
    }
  }
  y += CELULA + 30
  const zoomVs = b.zoomVs ?? [VS]
  const zw = Math.round(CELULA * ZM)
  for (let r = 0; r < zoomVs.length; r++) {
    legenda(c, r === 0 ? `zoom máximo ${ZM.toFixed(2)}×` : '', M, y + 36, SUAVE)
    legenda(c, r === 0 ? `tamanho ${b.tamanhos[1]} · SVG` : '', M, y + 56, SUAVE, 14)
    for (let k = 0; k < zoomVs[r]!.length; k++) {
      const x = 190 + k * (zw + 4)
      c.drawImage(tile(b.chao, zw, zw), x, y + 14)
      c.drawImage(await vetorial([glifo(b.tipo, zoomVs[r]![k]!, b.tamanhos[1], PIV[0], PIV[1])], b.est, CELULA, CELULA, ZM, modo), x, y + 14)
      legenda(c, `v ${zoomVs[r]![k]}`, x + 4, y + 30, SUAVE, 13)
    }
    y += zw + 24
  }
  const ev = b.estudoVs ?? [0.2, 0.5, 0.8]
  legenda(c, `estudo ${ESTUDO}×`, M, y + 36, SUAVE)
  legenda(c, `tamanho ${b.tamanhos[2]} · SVG`, M, y + 56, SUAVE, 14)
  for (let k = 0; k < ev.length; k++) {
    const x = 190 + k * (CELULA * ESTUDO + 6)
    c.drawImage(tile(b.chao, CELULA * ESTUDO, CELULA * ESTUDO), x, y + 14)
    c.drawImage(await vetorial([glifo(b.tipo, ev[k]!, b.tamanhos[2], PIV[0], PIV[1])], b.est, CELULA, CELULA, ESTUDO, modo), x, y + 14)
    legenda(c, `v ${ev[k]}`, x + 4, y + 30, SUAVE, 13)
  }
  return y + CELULA * ESTUDO + 40 - y0
}

const alturaBloco = (b: Bloco) => CELULA + 30 + (b.zoomVs ?? [VS]).length * (Math.round(CELULA * ZM) + 24) + CELULA * ESTUDO + 40
const larguraMax = (nZoom: number, nEst: number) => Math.max(190 + 15 * (CELULA + 4), 190 + nZoom * (Math.round(CELULA * ZM) + 4), 190 + nEst * (CELULA * ESTUDO + 6)) + M

async function folhaBlocos(titulo: string, sub: string, blocos: Bloco[]): Promise<string> {
  const h = blocos.reduce((s, b) => s + alturaBloco(b), 0)
  const { cv, c } = folha(titulo, sub, larguraMax(5, 3), h)
  let y = 96
  for (const b of blocos) y += await bloco(c, b, y)
  return png(cv)
}

// ---- scenes ------------------------------------------------------------------------------------------------------------------
async function folhaCenas(base: HTMLCanvasElement, rx: number, ry: number): Promise<string> {
  const zw = Math.round(CROP.w * ZM)
  const zh = Math.round(CROP.h * ZM)
  const { cv, c } = folha(
    'Bosques com folhosas C2 sobre o chão A + M2',
    `1× (raster) à esquerda, zoom máximo (SVG) à direita · colinas, juncos e rasteiras como no P2 · posições à mão`,
    CROP.w + zw + 3 * M + 20,
    CENAS.length * (zh + 44),
  )
  for (let i = 0; i < CENAS.length; i++) {
    const y = 96 + i * (zh + 44)
    const crop = recortar(base, rx, ry, CROP.w, CROP.h)
    const gs = glifosDe(CENAS[i]!.itens)
    raster(crop.getContext('2d')!, gs, 'C2')
    c.drawImage(crop, M, y)
    c.drawImage(ampliar(recortar(base, rx, ry, CROP.w, CROP.h), ZM), 2 * M + CROP.w + 20, y)
    c.drawImage(await vetorial(gs, 'C2', CROP.w, CROP.h, ZM), 2 * M + CROP.w + 20, y)
    legenda(c, CENAS[i]!.nome, M, y + zh + 22, TEXTO, 16)
  }
  return png(cv)
}

/** Outline weight where crowns overlap: the grove with the P2 trees (A) and with C2, at 6× and at 1×. */
async function folhaContornos(chao: string): Promise<string> {
  const casos: [number, number][] = [[0.31, 10], [0.74, 10], [0.52, 10], [0.12, 10]]
  const w = 100
  const h = 80
  const cel = ESTUDO * w
  const { cv, c } = folha('Peso dos contornos nas sobreposições do bosque: A (P2) × C2', `bosques densos a 3× (SVG); abaixo de cada par, o mesmo bosque no 1× real · v = 0,31 · 0,74 · 0,52 · 0,12 · tamanho 10`, 2 * M + casos.length * (cel / 2 + 8) * 2, h * 3 + 30 + h + 30)
  let x = M
  for (const [v, t] of casos) {
    for (const est of ['A', 'C2'] as const) {
      const g = [glifo('bosque', v, t, w / 2, h * 0.7)]
      const sc = ESTUDO / 2
      c.drawImage(tile(chao, (w * ESTUDO) / 2, (h * ESTUDO) / 2), x, 96)
      c.drawImage(await vetorial(g, est, w, h, sc), x, 96)
      legenda(c, `${est === 'A' ? 'A · P2' : 'C2'} · v ${v}`, x + 4, 96 + (h * ESTUDO) / 2 + 18, TEXTO, 14)
      const nat = tile(chao, w, h)
      raster(nat.getContext('2d')!, g, est)
      c.drawImage(nat, x, 96 + (h * ESTUDO) / 2 + 30)
      x += (w * ESTUDO) / 2 + 8
    }
  }
  return png(cv)
}

async function folhaTerrasen(chaoA: string): Promise<string> {
  const chaoT = '#527A70'
  const zw = Math.round(CELULA * ZM)
  const tam = [6.5, 9, 12]
  const linhas: { nome: string; tipo: string; est: Est; chao: string }[] = [
    { nome: 'Terrasen · conifera (aprovada)', tipo: 'conifera', est: 'A', chao: chaoT },
    ...arvores.map((tipo) => ({ nome: `${NOME[tipo]!.replace('Folhosa', 'Adarlan')} · C2`, tipo, est: 'C2' as Est, chao: chaoA })),
    { nome: 'Adarlan · bosque · C2 (tamanhos 5 · 7 · 9)', tipo: 'bosque', est: 'C2', chao: chaoA },
  ]
  const hLinha = CELULA + 12 + zw + 20
  const { cv, c } = folha('Folhosas C2 ao lado da conífera aprovada de Terrasen (colorido)', 'mesma escala, 1× e zoom máximo · v = 0,5 · tamanhos 6,5 · 9 · 12 · cada glifo sobre o chão do seu bioma', Math.max(300 + 3 * (zw + 10) + 2 * M, 900), linhas.length * hLinha + 140)
  let y = 96
  for (const l of linhas) {
    c.fillStyle = TEXTO
    c.font = '600 16px Georgia, serif'
    c.fillText(l.nome, M, y + 30)
    const ts = l.tipo === 'bosque' ? [5, 7, 9] : tam
    for (let k = 0; k < 3; k++) {
      const xn = 300 + k * (zw + 10)
      c.drawImage(tile(l.chao, CELULA, CELULA), xn, y)
      c.save()
      c.translate(xn, y)
      raster(c, [glifo(l.tipo, 0.5, ts[k]!, PIV[0], PIV[1])], l.est)
      c.restore()
      c.drawImage(tile(l.chao, zw, zw), xn, y + CELULA + 12)
      c.drawImage(await vetorial([glifo(l.tipo, 0.5, ts[k]!, PIV[0], PIV[1])], l.est, CELULA, CELULA, ZM), xn, y + CELULA + 12)
    }
    y += hLinha
  }
  // groves at native: Terrasen conifer cluster × C2 groves
  c.fillStyle = TEXTO
  c.font = '600 16px Georgia, serif'
  c.fillText('Grupos no 1×: aglomerado de coníferas de Terrasen × bosques C2 (v 0,31 · 0,74 · 0,52)', M, y + 20)
  const coniferas = [[28, 50, 9], [44, 56, 7], [60, 48, 8], [38, 68, 8], [70, 66, 7.5], [20, 66, 6.5]].map(([x, yy, s], i) => glifo('conifera', (i * 0.37) % 1, s!, x!, yy!))
  const grupo = (chao: string, g: GlifoBase[], x: number, est: Est) => {
    c.drawImage(tile(chao, 100, 86), x, y + 32)
    c.save()
    c.translate(x, y + 32)
    raster(c, g, est)
    c.restore()
  }
  grupo(chaoT, coniferas, M, 'A')
  ;[0.31, 0.74, 0.52].forEach((v, i) => grupo(chaoA, [glifo('bosque', v, [8, 10, 7][i]!, 50, 56)], M + 110 * (i + 1), 'C2'))
  return png(cv)
}

/** Hills, reeds and low vegetation, unchanged: colour and sepia side by side for evaluation BEFORE any change. */
async function folhaOutras(chaoCor: string, chaoSepia: string): Promise<string> {
  const fam: { tipo: string; nome: string; tam: [number, number, number] }[] = [
    { tipo: 'colina-suave', nome: 'Colina suave (estudo de glifo)', tam: [7, 9.5, 12] },
    { tipo: 'junco', nome: 'Juncos', tam: [5, 7, 9] },
    { tipo: 'rasteira', nome: 'Vegetação rasteira', tam: [6, 8, 10] },
  ]
  const zw = Math.round(CELULA * ZM)
  const hF = 56 + CELULA + 14 + zw + 20 + CELULA * 3 + 30
  const largura = 2 * (190 + 5 * (zw + 4)) / 1.0 + M
  const { cv, c } = folha('Colinas suaves, juncos e vegetação rasteira, nos dois modos (sem alterações, para avaliação)', 'esquerda: colorido (chão A + M2, cor mediana) · direita: sépia (S3) · nativo 1× (5 v × 3 tamanhos), zoom máximo e 3 variações a 3×', largura, fam.length * hF)
  const metade = 190 + 5 * (zw + 4)
  for (let f = 0; f < fam.length; f++) {
    const y = 96 + f * hF
    c.fillStyle = TEXTO
    c.font = '600 19px Georgia, serif'
    c.fillText(fam[f]!.nome, M, y + 6)
    for (const [mi, modo, chao] of [[0, 'cor', chaoCor], [1, 'sepia', chaoSepia]] as [number, ModoDesenho, string][]) {
      const ox = mi * metade
      legenda(c, modo === 'cor' ? 'colorido' : 'sépia', ox + M, y + 36, SUAVE)
      for (let t = 0; t < 3; t++) {
        for (let k = 0; k < 5; k++) {
          const x = ox + 90 + (t * 5 + k) * ((metade - 100) / 15 - 0)
          c.drawImage(tile(chao, CELULA, CELULA), x, y + 14)
          c.save()
          c.translate(x, y + 14)
          raster(c, [glifo(fam[f]!.tipo, VS[k]!, fam[f]!.tam[t]!, PIV[0], PIV[1])], 'A', modo)
          c.restore()
        }
      }
      for (let k = 0; k < 5; k++) {
        const x = ox + 90 + k * (zw + 4)
        c.drawImage(tile(chao, zw, zw), x, y + CELULA + 30)
        c.drawImage(await vetorial([glifo(fam[f]!.tipo, VS[k]!, fam[f]!.tam[1], PIV[0], PIV[1])], 'A', CELULA, CELULA, ZM, modo), x, y + CELULA + 30)
      }
      for (let k = 0; k < 3; k++) {
        const x = ox + 90 + k * (CELULA * 3 + 6)
        const yy = y + CELULA + 30 + zw + 10
        c.drawImage(tile(chao, CELULA * 3, CELULA * 3), x, yy)
        c.drawImage(await vetorial([glifo(fam[f]!.tipo, [0.2, 0.5, 0.8][k]!, fam[f]!.tam[2], PIV[0], PIV[1])], 'A', CELULA, CELULA, 3, modo), x, yy)
      }
    }
  }
  return png(cv)
}

// ---- SVG path counts (diagnostic only) -------------------------------------------------------------------------------------------------
const nPaths = (els: string[]) => els.length
const bytes = (els: string[]) => els.join('').length
function estat(xs: number[]) {
  return { min: Math.min(...xs), media: Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10, max: Math.max(...xs) }
}

function contagens() {
  const tipos = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular', 'bosque', 'colina-suave', 'junco', 'rasteira']
  const porGlifo: Record<string, unknown> = {}
  const vsMuitos = Array.from({ length: 20 }, (_, i) => (i + 0.5) / 20)
  for (const t of tipos) {
    for (const est of ['A', 'B', 'C', 'C2'] as const) {
      for (const modo of ['cor', 'sepia'] as const) {
        const aplica = est === 'A' || (modo === 'cor' && (t.startsWith('folhosa') || (t === 'bosque' && est === 'C2')))
        if (!aplica) continue
        const caminhos: number[] = []
        const tamanhoB: number[] = []
        for (const v of vsMuitos) {
          const els = svgDe([glifo(t, v, 9, 0, 0)], est, modo)
          caminhos.push(nPaths(els))
          tamanhoB.push(bytes(els))
        }
        porGlifo[`${t}/${est}/${modo}`] = { caminhos: estat(caminhos), bytes: estat(tamanhoB) }
      }
    }
  }
  const porComposicao: Record<string, unknown> = {}
  CENAS.forEach((cena, i) => {
    for (const est of ['A', 'C2'] as const) {
      const els = svgDe(glifosDe(cena.itens), est, 'cor')
      const elsS = svgDe(glifosDe(cena.itens), 'A', 'sepia')
      porComposicao[`cena-${'ABCD'[i]}/${est}/cor`] = { glifos: cena.itens.length, caminhos: nPaths(els), bytes: bytes(els) }
      if (est === 'A') porComposicao[`cena-${'ABCD'[i]}/A/sepia`] = { glifos: cena.itens.length, caminhos: nPaths(elsS), bytes: bytes(elsS) }
    }
  })
  const bosques: Record<string, unknown> = {}
  for (const v of [0.12, 0.31, 0.52, 0.74, 0.9]) {
    for (const est of ['A', 'C2'] as const) {
      const els = svgDe([glifo('bosque', v, 8, 0, 0)], est, 'cor')
      bosques[`bosque v${v}/${est}/cor`] = { caminhos: nPaths(els), bytes: bytes(els) }
    }
  }
  // reference: one Terrasen conifer (style A, colour) and one mountain (style A)
  const ref: Record<string, unknown> = {}
  for (const [tipo, estilo] of [['conifera', 'A'], ['montanha', 'A']] as const) {
    const caminhos: number[] = []
    for (const v of vsMuitos) {
      const gr = new GravadorSvg()
      desenharGlifo(gr as unknown as CanvasRenderingContext2D, { x: 0, y: 0, tipo, tam: 9, neve: false, rot: 0, v }, estilo, 'cor')
      caminhos.push(gr.elementos.length)
    }
    ref[`Terrasen ${tipo} (${estilo}, cor)`] = estat(caminhos)
  }
  return { porGlifo, porComposicao, bosques, referenciaTerrasen: ref, nota: 'diagnóstico: caminhos = elementos <path> gravados; bytes = comprimento do texto SVG; tamanho 9, 20 valores de v; nada foi otimizado' }
}

export async function gerar(): Promise<{ imagens: Record<string, string>; contagens: unknown; hashes: unknown }> {
  const imagens: Record<string, string> = {}
  const cor = render('cor')
  const sepia = render('sepia')
  const [rx, ry] = acharJanela(cor)
  const chaoCor = mediana(recortar(cor, rx, ry, CROP.w, CROP.h))
  const chaoSepia = mediana(recortar(sepia, rx, ry, CROP.w, CROP.h))
  const T: [number, number, number] = [6, 9, 12]
  const dir10: number[][] = [[0.05, 0.15, 0.25, 0.35, 0.45], [0.55, 0.65, 0.75, 0.85, 0.95]]
  imagens['1a-alongada-C-vs-C2.png'] = await folhaBlocos('Folhosa alongada: C atual × C2 (copa 12% mais alta, mesma largura)', 'mesmo v, mesmo chão, mesma iluminação e sombra · C é o acabamento aprovado do P2.1 · só a altura da copa muda', [
    { rotulo: 'C · atual (P2.1)', tipo: 'folhosa-alongada', est: 'C', chao: chaoCor, tamanhos: T },
    { rotulo: 'C2 · consolidado (P2.2)', tipo: 'folhosa-alongada', est: 'C2', chao: chaoCor, tamanhos: T },
  ])
  imagens['1b-irregular-C-vs-C2.png'] = await folhaBlocos('Folhosa irregular: C atual × C2 (massa superior integrada, assimetria variável)', 'duas linhas de zoom por versão: 10 valores de v mostram a direção e a intensidade da assimetria · a luz vem sempre da esquerda', [
    { rotulo: 'C · atual (P2.1)', tipo: 'folhosa-irregular', est: 'C', chao: chaoCor, tamanhos: T, zoomVs: dir10 },
    { rotulo: 'C2 · consolidado (P2.2)', tipo: 'folhosa-irregular', est: 'C2', chao: chaoCor, tamanhos: T, zoomVs: dir10 },
  ])
  imagens['2-folhosas-C2-nativo-zoom.png'] = await folhaBlocos('As três folhosas C2: escala nativa, zoom máximo e estudo', 'ampla = C sem alterações · alongada +12% de altura · irregular integrada · colorido, chão A + M2', arvores.map((t) => ({ rotulo: `${NOME[t]!} · C2`, tipo: t, est: 'C2' as Est, chao: chaoCor, tamanhos: T })))
  imagens['3-bosques-C2-estudo.png'] = await folhaBlocos('Bosque com as folhosas C2 × bosque do P2 (A)', 'a estrutura do bosque (tamanhos, árvore dominante, ordem de fundo para frente, sem centros empilhados) é a mesma nas duas versões · a sombra do chão é uma só por bosque', [
    { rotulo: 'Bosque · A (P2, controle)', tipo: 'bosque', est: 'A', chao: chaoCor, tamanhos: [6, 8, 10] },
    { rotulo: 'Bosque · C2', tipo: 'bosque', est: 'C2', chao: chaoCor, tamanhos: [6, 8, 10] },
  ])
  imagens['3b-bosques-C2-sobre-chao.png'] = await folhaCenas(cor, rx, ry)
  imagens['4-bosque-contornos-A-vs-C2.png'] = await folhaContornos(chaoCor)
  imagens['5-comparacao-terrasen-C2.png'] = await folhaTerrasen(chaoCor)
  imagens['6-colinas-juncos-rasteira-cor-sepia.png'] = await folhaOutras(chaoCor, chaoSepia)
  return { imagens, contagens: contagens(), hashes: {} }
}
