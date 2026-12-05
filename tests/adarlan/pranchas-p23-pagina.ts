/**
 * Page-side generator of the P2.3 material: the refined complementary families (style 'R': hills, reeds, low vegetation) against their
 * historical P2 controls, in colour and sepia; compositions over the approved grounds (colour A + M2, sepia S3); the SVG path diagnostic
 * and the SYNTHETIC composition scenarios for performance evaluation. Nothing here is placed on the map: the scenario glyphs are
 * scattered in a box purely to build a realistic SVG document. Path counts are NOT evidence of slowness; the timings are indicative
 * (desktop headless Chrome, no throttling) and are not a device measurement.
 */
import { renderTerrain } from '../../src/lib/terreno'
import { desenharGlifo } from '../../src/lib/biomas/glifos'
import { GravadorSvg } from '../../src/lib/biomas/gravador-svg'
import { ordenarParaPintura, partesSvg, type SimboloOrdenado } from '../../src/lib/biomas/camada-vetorial'
import { TERRASEN } from '../../src/lib/proto/terrasen-bioma'
import type { GlifoBase, ModoDesenho } from '../../src/lib/biomas/tipos'
import { CELULA, CROP, M, PIV, SUAVE, TEXTO, W, H, ZM, acharJanela, ampliar, folha, glifo, legenda, mediana, png, recortar, render, tile } from './pranchas-p2-pagina'

type Variante = 'orig' | 'ref' | 'origC2'
const VS = [0.1, 0.3, 0.5, 0.7, 0.9]
const COMPLEMENTARES = ['colina-suave', 'junco', 'rasteira']
const ehArvore = (t: string) => t.startsWith('folhosa') || t === 'bosque'

/**
 * The style argument each glyph receives. Original = the P2 drawings everywhere. Refined colour = C2 trees and groves (approved in P2.2)
 * + 'R' complementary. Refined sepia = the sepia trees are NOT consolidated yet (direction pending), so they stay as P2; only the
 * complementary families are refined. Terrasen keeps A (colour) / B (sepia).
 */
function estiloPara(g: GlifoBase, v: Variante, modo: ModoDesenho): string {
  if (g.tipo === 'conifera' || g.tipo === 'colina' || g.tipo === 'montanha') return modo === 'cor' ? 'A' : 'B'
  if (v === 'orig') return 'A'
  if (v === 'origC2') return COMPLEMENTARES.includes(g.tipo) ? 'A' : modo === 'cor' && ehArvore(g.tipo) ? 'C2' : 'A'
  if (COMPLEMENTARES.includes(g.tipo)) return 'R'
  return modo === 'cor' && ehArvore(g.tipo) ? 'C2' : 'A'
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

// ---- sheet 1: original × refined, per complementary family, colour | sepia ------------------------------------------------------------------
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
    `${f.nome}: original (controle P2) × refinado (P2.3)`,
    'esquerda: colorido (cor mediana do chão A + M2) · direita: sépia (S3) · nativo 1× (5 v × 3 tamanhos), zoom máximo 2,83× e 3 variações a 3× · mesma geometria nos dois modos',
    2 * metade + M,
    2 * hLinha,
  )
  for (let r = 0; r < 2; r++) {
    const v: Variante = r === 0 ? 'orig' : 'ref'
    const y = 96 + r * hLinha
    c.fillStyle = TEXTO
    c.font = '600 19px Georgia, serif'
    c.fillText(r === 0 ? 'Original (controle histórico do P2)' : 'Refinado (P2.3)', M, y + 6)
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

// ---- sheet 2: compositions over the approved grounds ---------------------------------------------------------------------------------------
type Item = [string, number, number, number, number]
const CENAS: { nome: string; itens: Item[] }[] = [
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
const itensDe = (it: Item[]) => it.map(([t, v, s, x, y]) => glifo(t, v, s, x, y))

async function folhaComposicoes(modo: ModoDesenho, base: HTMLCanvasElement, rx: number, ry: number): Promise<string> {
  const zw = Math.round(CROP.w * ZM)
  const zh = Math.round(CROP.h * ZM)
  const largura = 2 * (CROP.w + 10) + 2 * (zw + 10) + 2 * M
  const { cv, c } = folha(
    `Composições sobre o terreno aprovado (${modo === 'cor' ? 'colorido A + M2' : 'sépia S3'}): original × refinado`,
    `colunas: 1× original · 1× refinado · zoom máximo ${ZM.toFixed(2)}× original · zoom máximo refinado · ${modo === 'cor' ? 'árvores e bosques em C2 nas duas colunas' : 'folhosas e bosques do P2 nas duas colunas (sépia das árvores ainda não consolidado)'}`,
    largura,
    CENAS.length * (zh + 48),
  )
  for (let i = 0; i < CENAS.length; i++) {
    const y = 96 + i * (zh + 48)
    const gs = itensDe(CENAS[i]!.itens)
    for (const [ci, v] of [[0, 'orig'], [1, 'ref']] as [number, Variante][]) {
      const crop = recortar(base, rx, ry, CROP.w, CROP.h)
      // the trees follow the same rule in both columns: the control keeps the P2 trees everywhere
      raster(crop.getContext('2d')!, gs, v === 'orig' ? 'origC2' : 'ref', modo)
      c.drawImage(crop, M + ci * (CROP.w + 10), y)
      c.drawImage(ampliar(recortar(base, rx, ry, CROP.w, CROP.h), ZM), M + 2 * (CROP.w + 10) + ci * (zw + 10), y)
      c.drawImage(await vetorial(gs, v === 'orig' ? 'origC2' : v, modo, CROP.w, CROP.h, ZM), M + 2 * (CROP.w + 10) + ci * (zw + 10), y)
    }
    legenda(c, CENAS[i]!.nome, M, y + zh + 24, TEXTO, 16)
  }
  return png(cv)
}

// ---- diagnostics: per-glyph SVG cost and synthetic scenarios ------------------------------------------------------------------------------------------------
const estat = (xs: number[]) => ({ min: Math.min(...xs), media: Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10, max: Math.max(...xs) })
const VS20 = Array.from({ length: 20 }, (_, i) => (i + 0.5) / 20)

function custoPorGlifo() {
  const out: Record<string, unknown> = {}
  const tipos = ['folhosa-ampla', 'folhosa-alongada', 'folhosa-irregular', 'bosque', 'colina-suave', 'junco', 'rasteira']
  for (const t of tipos) {
    for (const v of ['orig', 'ref'] as Variante[]) {
      for (const modo of ['cor', 'sepia'] as ModoDesenho[]) {
        // the sepia trees are not refined yet: only record what exists
        if (v === 'ref' && ehArvore(t) && modo === 'sepia') continue
        const cam = VS20.map((x) => svgDe([glifo(t, x, 9, 0, 0)], v, modo).length)
        const by = VS20.map((x) => svgDe([glifo(t, x, 9, 0, 0)], v, modo).join('').length)
        out[`${t}/${v === 'orig' ? 'P2 (controle)' : ehArvore(t) ? 'C2' : 'R (P2.3)'}/${modo}`] = { caminhos: estat(cam), bytes: estat(by) }
      }
    }
  }
  return out
}

interface Cenario {
  id: string
  nome: string
  isoladas: number
  bosques: number
  colinas: number
  juncos: number
  rasteiras: number
}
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
  // Terrasen's existing vector layer, measured live (colour with papel 0; sepia with papel 1 as in the app)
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
    for (const [rotulo, v, modo] of [['colorido · P2 (controle)', 'orig', 'cor'], ['colorido · C2 + R', 'ref', 'cor'], ['sépia · P2 (controle)', 'orig', 'sepia'], ['sépia · complementares R (árvores como P2)', 'ref', 'sepia']] as [string, Variante, ModoDesenho][]) {
      const simbolos: SimboloOrdenado[] = [
        ...terrasen[modo]!.simbolos,
        ...gs.map((g) => ({ g, bioma: 'adarlan-sintetico', estilo: estiloPara(g, v, modo), i: 0 })),
      ].sort((a, b) => a.g.y - b.g.y).map((s, i) => ({ ...s, i }))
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
      'Cenários SINTÉTICOS: os glifos são espalhados numa caixa só para montar um SVG realista; não há distribuição de Adarlan no mapa.',
      'Quantidade de caminhos NÃO é prova de lentidão. Os tempos são indicativos: Chrome headless de mesa, sem limitação de CPU, uma máquina de desenvolvimento; não são medição em aparelho real.',
      'Tempo de gravação = construir o texto SVG de todos os símbolos (Terrasen + sintético). Tempo de decodificar e rasterizar = o navegador interpretar o SVG como imagem e desenhá-lo uma vez em 2400 × 1680, que é um limite superior pessimista do custo de pintura inicial (a camada real é DOM vivo, não imagem).',
      'O sépia das árvores ainda não foi consolidado: a linha "sépia · complementares R" só refina as três famílias complementares.',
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
  imagens['1a-colinas-original-x-refinado.png'] = await folhaFamilia(FAM[0]!, chaoCor, chaoSepia)
  imagens['1b-juncos-original-x-refinado.png'] = await folhaFamilia(FAM[1]!, chaoCor, chaoSepia)
  imagens['1c-rasteira-original-x-refinado.png'] = await folhaFamilia(FAM[2]!, chaoCor, chaoSepia)
  imagens['2-composicoes-cor.png'] = await folhaComposicoes('cor', cor, rx, ry)
  imagens['2-composicoes-sepia.png'] = await folhaComposicoes('sepia', sepia, rx, ry)
  return { imagens, custos: custoPorGlifo(), cenarios: await cenarios() }
}
