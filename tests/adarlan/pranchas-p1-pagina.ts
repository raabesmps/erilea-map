/**
 * Page-side generator of the P1 comparison boards (Adarlan ground identity). Imported by tests/adarlan/pranchas-p1.mjs
 * through the Vite dev server. Every render: seed 11, geo v3, hydrography 'alta', Terrasen ON as approved (A in colour,
 * B in sepia, symbols in the raster), 2400 × 1680. Only the Adarlan parameter changes between renders.
 */
import { renderTerrain } from '../../src/lib/terreno'
import { ativosDoEstado } from '../../src/lib/biomas/registro'
import { alcance, geometria, H, W, type Alcance } from '../navegador/adarlan-geometria'

type Estilo = 'colorido' | 'classico'
interface Regiao {
  nome: string
  titulo: string
  x: number
  y: number
  w: number
  h: number
}

const VISTA: Regiao = { nome: 'vista', titulo: 'Adarlan inteira', x: 0.62, y: 0.17, w: 0.3, h: 0.43 }
const RECORTES: Regiao[] = [
  { nome: 'transicao-norte', titulo: 'Transição norte (Terrasen → Adarlan)', x: 0.66, y: 0.17, w: 0.2, h: 0.12 },
  { nome: 'rifthold', titulo: 'Áreas abertas perto de Rifthold (Forte da Fenda)', x: 0.7, y: 0.4, w: 0.16, h: 0.14 },
  { nome: 'borda-oeste', titulo: 'Borda oeste (Floresta Carvalhal)', x: 0.63, y: 0.27, w: 0.13, h: 0.19 },
  { nome: 'borda-sul', titulo: 'Borda sul (Melisande e Eyllwe)', x: 0.68, y: 0.5, w: 0.2, h: 0.14 },
]
const DIF = { x: 0.52, y: 0.08, w: 0.48, h: 0.66 }

const PALETAS = ['A', 'B', 'C'] as const
const TEXTURAS = [0, 1, 2, 3] as const
const NOME_TEX = ['só paleta', 'M1 · lavagens naturais', 'M2 · manchas orgânicas', 'M3 · relevo e traços'] as const
const NOME_TEX_SEPIA = ['', 'S1 · lavagens naturais', 'S2 · manchas orgânicas', 'S3 · relevo e traços'] as const

function render(estilo: Estilo, adarlan: string | null): HTMLCanvasElement {
  const ativos = ativosDoEstado({ terrasen: 'AB', adarlan }, { vetor: false })
  return renderTerrain(W, H, 11, estilo, 'v3', 'alta', { ativos })
}
const dados = (cv: HTMLCanvasElement) => cv.getContext('2d')!.getImageData(0, 0, W, H).data

function recortar(cv: HTMLCanvasElement, r: { x: number; y: number; w: number; h: number }, escala: number): HTMLCanvasElement {
  const sx = Math.round(r.x * W)
  const sy = Math.round(r.y * H)
  const sw = Math.round(r.w * W)
  const sh = Math.round(r.h * H)
  const out = document.createElement('canvas')
  out.width = Math.round(sw * escala)
  out.height = Math.round(sh * escala)
  const c = out.getContext('2d')!
  c.imageSmoothingQuality = 'high'
  c.drawImage(cv, sx, sy, sw, sh, 0, 0, out.width, out.height)
  return out
}

// ---- board composition --------------------------------------------------------------------------------------------
const FUNDO = '#211912'
const TEXTO = '#f1e3c4'
const SUAVE = '#b9a57f'

interface Celula {
  img: HTMLCanvasElement | null
  legenda: string
}

function prancha(titulo: string, subtitulo: string, linhas: { rotulo: string; celulas: Celula[] }[], nota?: string): HTMLCanvasElement {
  const amostra = linhas.flatMap((l) => l.celulas).find((c) => c.img)!.img!
  const tw = amostra.width
  const th = amostra.height
  const ncol = Math.max(...linhas.map((l) => l.celulas.length))
  const m = 18
  const rotuloW = 120
  const topo = 96
  const leg = 30
  // wide enough for the longest text line, so no caption is cut at the right edge
  const medidor = document.createElement('canvas').getContext('2d')!
  const largura = (t: string, fonte: string) => ((medidor.font = fonte), medidor.measureText(t).width)
  const textos = [
    largura(titulo, '600 30px Georgia, serif') + 2 * m,
    largura(subtitulo, '18px Georgia, serif') + 2 * m,
    nota ? largura(nota, '16px Georgia, serif') + 2 * m : 0,
    ...linhas.flatMap((l) => l.celulas.map((cel, j) => rotuloW + j * (tw + m) + largura(cel.legenda, '17px Georgia, serif') + m)),
  ]
  const W2 = Math.ceil(Math.max(rotuloW + ncol * (tw + m) + m, ...textos))
  const H2 = topo + linhas.length * (th + leg + m) + (nota ? 46 : 14)
  const cv = document.createElement('canvas')
  cv.width = W2
  cv.height = H2
  const c = cv.getContext('2d')!
  c.fillStyle = FUNDO
  c.fillRect(0, 0, W2, H2)
  c.fillStyle = TEXTO
  c.font = '600 30px Georgia, serif'
  c.fillText(titulo, m, 42)
  c.fillStyle = SUAVE
  c.font = '18px Georgia, serif'
  c.fillText(subtitulo, m, 74)
  linhas.forEach((l, i) => {
    const y = topo + i * (th + leg + m)
    c.fillStyle = TEXTO
    c.font = '600 22px Georgia, serif'
    c.fillText(l.rotulo, m, y + th / 2)
    l.celulas.forEach((cel, j) => {
      const x = rotuloW + j * (tw + m)
      if (!cel.img) return
      c.drawImage(cel.img, x, y)
      c.strokeStyle = 'rgba(241,227,196,0.35)'
      c.strokeRect(x + 0.5, y + 0.5, cel.img.width - 1, cel.img.height - 1)
      c.fillStyle = TEXTO
      c.font = '17px Georgia, serif'
      c.fillText(cel.legenda, x, y + th + 22)
    })
  })
  if (nota) {
    c.fillStyle = SUAVE
    c.font = '16px Georgia, serif'
    c.fillText(nota, m, H2 - 18)
  }
  return cv
}

// ---- metrics -----------------------------------------------------------------------------------------------------
const lin = (v: number) => {
  const s = v / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const LIN = Array.from({ length: 256 }, (_, i) => lin(i))
function lab(r: number, g: number, b: number): [number, number, number] {
  const R = LIN[Math.round(Math.min(255, Math.max(0, r)))]!
  const G = LIN[Math.round(Math.min(255, Math.max(0, g)))]!
  const B = LIN[Math.round(Math.min(255, Math.max(0, b)))]!
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]
}
const de76 = (a: [number, number, number], b: [number, number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const hexDe = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()

const GRUPOS: { id: string; nome: string; zonas: string[] }[] = [
  { id: 'adarlan', nome: 'Adarlan (chão + áreas abertas)', zonas: ['r05-adarlan', 'r05-adarlan-campos'] },
  { id: 'adarlan-chao', nome: 'Adarlan, chão (r05-adarlan)', zonas: ['r05-adarlan'] },
  { id: 'adarlan-aberto', nome: 'Adarlan, áreas abertas (r05-adarlan-campos)', zonas: ['r05-adarlan-campos'] },
  { id: 'melisande', nome: 'Melisande', zonas: ['r08-melisande'] },
  { id: 'eyllwe', nome: 'Eyllwe', zonas: ['r09-eyllwe'] },
  { id: 'eyllwe-ouro', nome: 'Eyllwe-ouro', zonas: ['r09-eyllwe-ouro'] },
  { id: 'carvalhal', nome: 'Floresta Carvalhal', zonas: ['r04-floresta-central'] },
  { id: 'terrasen', nome: 'Terrasen', zonas: ['r03-terrasen'] },
  { id: 'padrao', nome: 'padrão do mapa (vizinhança)', zonas: [] },
]
const VIZINHOS = ['melisande', 'eyllwe', 'eyllwe-ouro', 'carvalhal', 'terrasen', 'padrao']

interface Estat {
  n: number
  media: string
  mediana: string
  desvioRGB: number[]
  desvioLab: number[]
  lab: number[]
}

let pixelsDosGrupos: Map<string, Uint32Array> | undefined
/** Pixel indices of each group (every 2nd pixel in x and y, land only), computed once. */
function pixelsDe(grupo: (typeof GRUPOS)[number]): Uint32Array {
  if (!pixelsDosGrupos) {
    const g = geometria()
    const idx = new Map(g.zonas.map((z, i) => [z.id, i]))
    const listas = new Map<string, number[]>(GRUPOS.map((gr) => [gr.id, []]))
    const alvos = GRUPOS.map((gr) => ({ id: gr.id, alvo: new Set(gr.zonas.map((z) => idx.get(z)!)) }))
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        const k = y * W + x
        if (!g.terra[k]) continue
        const m = g.melhor[k]!
        for (const { id, alvo } of alvos) {
          // 'padrao': default-coloured land in Adarlan's neighbourhood (Perranth, Endovier's edge, Meah's coast)
          const dentro = id === 'padrao' ? m === 255 && x >= 0.55 * W && x <= 0.95 * W && y >= 0.15 * H && y <= 0.75 * H : alvo.has(m)
          if (dentro) listas.get(id)!.push(k)
        }
      }
    }
    pixelsDosGrupos = new Map([...listas].map(([id, l]) => [id, Uint32Array.from(l)]))
  }
  return pixelsDosGrupos.get(grupo.id)!
}

function estatisticas(d: Uint8ClampedArray): Record<string, Estat> {
  const out: Record<string, Estat> = {}
  for (const grupo of GRUPOS) {
    let n = 0
    const s = [0, 0, 0]
    const s2 = [0, 0, 0]
    const ls = [0, 0, 0]
    const ls2 = [0, 0, 0]
    const hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]
    {
      for (const k of pixelsDe(grupo)) {
        const i = k * 4
        const c = [d[i]!, d[i + 1]!, d[i + 2]!]
        const L = lab(c[0]!, c[1]!, c[2]!)
        for (let q = 0; q < 3; q++) {
          s[q]! += c[q]!
          s2[q]! += c[q]! * c[q]!
          ls[q]! += L[q]!
          ls2[q]! += L[q]! * L[q]!
          hist[q]![c[q]!]!++
        }
        n++
      }
    }
    if (!n) continue
    const media = s.map((v) => v / n)
    const med = hist.map((h) => {
      let acc = 0
      for (let v = 0; v < 256; v++) if ((acc += h[v]!) >= n / 2) return v
      return 255
    })
    out[grupo.id] = {
      n,
      media: hexDe(media),
      mediana: hexDe(med),
      desvioRGB: s.map((v, q) => +Math.sqrt(Math.max(0, s2[q]! / n - (v / n) ** 2)).toFixed(1)),
      desvioLab: ls.map((v, q) => +Math.sqrt(Math.max(0, ls2[q]! / n - (v / n) ** 2)).toFixed(1)),
      lab: lab(media[0]!, media[1]!, media[2]!).map((v) => +v.toFixed(1)),
    }
  }
  return out
}

function deltas(e: Record<string, Estat>) {
  const a = e['adarlan']
  if (!a) return {}
  const out: Record<string, number> = {}
  for (const v of VIZINHOS) if (e[v]) out[v] = +de76(a.lab as [number, number, number], e[v]!.lab as [number, number, number]).toFixed(1)
  if (e['adarlan-chao'] && e['adarlan-aberto']) out['chao×aberto'] = +de76(e['adarlan-chao']!.lab as never, e['adarlan-aberto']!.lab as never).toFixed(1)
  return out
}

// ---- difference map ----------------------------------------------------------------------------------------------
function mapaDiferencas(antes: Uint8ClampedArray, mascara: Uint8Array, titulo: string, subtitulo: string): HTMLCanvasElement {
  const g = geometria()
  const x0 = Math.round(DIF.x * W)
  const y0 = Math.round(DIF.y * H)
  const w = Math.round(DIF.w * W)
  const h = Math.round(DIF.h * H)
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const c = cv.getContext('2d')!
  const img = c.createImageData(w, h)
  let afetados = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = (y + y0) * W + (x + x0)
      const i = k * 4
      const o = (y * w + x) * 4
      const cinza = 0.3 * antes[i]! + 0.59 * antes[i + 1]! + 0.11 * antes[i + 2]!
      let r = 120 + cinza * 0.45
      let gg = 120 + cinza * 0.45
      let b = 120 + cinza * 0.45
      if (mascara[k]) {
        afetados++
        r = r * 0.35 + 230 * 0.65
        gg = gg * 0.35 + 40 * 0.65
        b = b * 0.35 + 170 * 0.65
      }
      const dt = g.dT[k]!
      const da = g.dA[k]!
      const kd = k + 1
      const kb = k + W
      // contours: protected interior of Terrasen (d_T = 1) in red; allowed reach of Adarlan (d_A = 1.6) in cyan
      if (kd < W * H && kb < W * H) {
        if (dt <= 1 !== g.dT[kd]! <= 1 || dt <= 1 !== g.dT[kb]! <= 1) {
          r = 220
          gg = 30
          b = 30
        }
        if (da <= 1.6 !== g.dA[kd]! <= 1.6 || da <= 1.6 !== g.dA[kb]! <= 1.6) {
          r = 20
          gg = 200
          b = 220
        }
      }
      img.data[o] = r
      img.data[o + 1] = gg
      img.data[o + 2] = b
      img.data[o + 3] = 255
    }
  }
  c.putImageData(img, 0, 0)
  // engraved red hatch inside the protected interior, so "no change there" is visible
  c.save()
  c.beginPath()
  for (let y = 0; y < h; y += 3) for (let x = (y * 2) % 12; x < w; x += 12) if (g.dT[(y + y0) * W + x + x0]! <= 1) c.rect(x, y, 1.4, 1.4)
  c.fillStyle = 'rgba(220,30,30,0.55)'
  c.fill()
  c.restore()
  const escala = 0.75
  const sc = document.createElement('canvas')
  sc.width = Math.round(w * escala)
  sc.height = Math.round(h * escala)
  sc.getContext('2d')!.drawImage(cv, 0, 0, sc.width, sc.height)
  return prancha(titulo, subtitulo, [{ rotulo: '', celulas: [{ img: sc, legenda: `magenta: pixels alterados (união) · vermelho: interior protegido de Terrasen (d ≤ 1) · ciano: alcance permitido de Adarlan (d = 1,6) · ${afetados.toLocaleString('pt-BR')} px na janela` }] }])
}

const url = (cv: HTMLCanvasElement, tipo: 'png' | 'jpeg') => (tipo === 'png' ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.92))

export async function gerar(): Promise<{ imagens: Record<string, string>; metricas: unknown }> {
  const g = geometria()
  void g
  const imagens: Record<string, string> = {}
  const metricas: Record<string, unknown> = {}
  const alcances: Record<string, Alcance> = {}

  // ---- colour ----
  const antesCv = render('colorido', null)
  const antes = new Uint8ClampedArray(dados(antesCv))
  const estAntes = estatisticas(antes)
  metricas['colorido|antes'] = { estatisticas: estAntes, deltaE: deltas(estAntes) }
  const vistaAntes = recortar(antesCv, VISTA, 0.55)
  const geralAntes = recortar(antesCv, { x: 0, y: 0, w: 1, h: 1 }, 0.2)
  const recAntes = RECORTES.map((r) => recortar(antesCv, r, 1))
  const vista: Record<string, HTMLCanvasElement> = {}
  const vistaSem: Record<string, HTMLCanvasElement> = {}
  const geral: Record<string, HTMLCanvasElement> = {}
  const rec: Record<string, HTMLCanvasElement[]> = {}
  const uniao = new Uint8Array(W * H)
  for (const p of PALETAS) {
    for (const t of TEXTURAS) {
      const cod = `${p}${t}`
      const cv = render('colorido', cod)
      const d = dados(cv)
      alcances[`colorido|${cod}`] = alcance(antes, d, uniao)
      vista[cod] = recortar(cv, VISTA, 0.55)
      geral[cod] = recortar(cv, { x: 0, y: 0, w: 1, h: 1 }, 0.2)
      rec[cod] = RECORTES.map((r) => recortar(cv, r, 1))
      const cvS = render('colorido', cod + 's')
      const dS = dados(cvS)
      alcances[`colorido|${cod}s`] = alcance(antes, dS)
      vistaSem[cod] = recortar(cvS, VISTA, 0.55)
      const e = estatisticas(dS)
      const eCom = estatisticas(d)
      metricas[`colorido|${cod}`] = { estatisticasSemSimbolos: e, deltaESemSimbolos: deltas(e), estatisticasComSimbolos: eCom, deltaEComSimbolos: deltas(eCom) }
    }
  }
  const linhasVista = (fonte: Record<string, HTMLCanvasElement>, ref: HTMLCanvasElement, refLeg: string) => [
    { rotulo: 'atual', celulas: [{ img: ref, legenda: refLeg }] },
    ...PALETAS.map((p) => ({ rotulo: `Paleta ${p}`, celulas: TEXTURAS.map((t) => ({ img: fonte[`${p}${t}`]!, legenda: `${p} · ${NOME_TEX[t]}` })) })),
  ]
  imagens['1-prancha-cor-9-combinacoes.jpg'] = url(
    prancha('Adarlan P1 · identidade do chão · colorido', 'Paletas A, B e C × texturas M1, M2, M3 (e só a paleta), mesmo enquadramento e escala (55%), símbolos padrão visíveis, Terrasen A ligada', linhasVista(vista, vistaAntes, 'mapa atual (Adarlan desligada)'), 'Nenhuma combinação foi escolhida. A paleta A é provisória; B e C são alternativas.'),
    'jpeg',
  )
  imagens['2-prancha-cor-sem-simbolos-padrao.jpg'] = url(
    prancha('Adarlan P1 · colorido sem os símbolos padrão na pegada', 'Mesmas 12 variantes com os símbolos padrão ocultos onde o peso de Adarlan > 0,5 (só para julgar o chão; o P2 traz os glifos novos)', linhasVista(vistaSem, vistaAntes, 'mapa atual (com símbolos)')),
    'jpeg',
  )
  imagens['4-visao-geral-cor-antes-depois.jpg'] = url(
    prancha('Visão geral · colorido · antes e depois', 'Mapa inteiro a 20%; Terrasen A ligada; a primeira coluna é o mapa atual', PALETAS.map((p) => ({ rotulo: `Paleta ${p}`, celulas: [{ img: geralAntes, legenda: 'antes' }, ...[1, 2, 3].map((t) => ({ img: geral[`${p}${t}`]!, legenda: `${p} · ${NOME_TEX[t]}` }))] }))),
    'jpeg',
  )
  RECORTES.forEach((r, i) => {
    imagens[`3-recorte-cor-${r.nome}.png`] = url(
      prancha(`Recorte 100% · ${r.titulo} · colorido`, 'Mesmo recorte em todas as variantes; a primeira linha é o mapa atual', [
        { rotulo: 'atual', celulas: [{ img: recAntes[i]!, legenda: 'mapa atual' }] },
        ...PALETAS.map((p) => ({ rotulo: `Paleta ${p}`, celulas: [1, 2, 3].map((t) => ({ img: rec[`${p}${t}`]![i]!, legenda: `${p} · ${NOME_TEX[t]}` })) })),
      ]),
      'png',
    )
  })
  imagens['5-diferencas-cor.png'] = url(mapaDiferencas(antes, uniao, 'Mapa de diferenças · colorido', 'União dos pixels alterados pelas 12 variantes (com símbolos) em relação ao mapa atual; Terrasen A ligada nos dois'), 'png')

  // ---- sepia ----
  const antesS = render('classico', null)
  const antesSD = new Uint8ClampedArray(dados(antesS))
  const estAntesS = estatisticas(antesSD)
  metricas['sepia|antes'] = { estatisticas: estAntesS, deltaE: deltas(estAntesS) }
  const uniaoS = new Uint8Array(W * H)
  const vistaS: HTMLCanvasElement[] = [recortar(antesS, VISTA, 0.55)]
  const geralS: HTMLCanvasElement[] = [recortar(antesS, { x: 0, y: 0, w: 1, h: 1 }, 0.25)]
  const recS: HTMLCanvasElement[][] = [RECORTES.map((r) => recortar(antesS, r, 1))]
  for (const t of [1, 2, 3]) {
    const cv = render('classico', `A${t}`)
    const d = dados(cv)
    alcances[`sepia|S${t}`] = alcance(antesSD, d, uniaoS)
    vistaS.push(recortar(cv, VISTA, 0.55))
    geralS.push(recortar(cv, { x: 0, y: 0, w: 1, h: 1 }, 0.25))
    recS.push(RECORTES.map((r) => recortar(cv, r, 1)))
    const e = estatisticas(d)
    metricas[`sepia|S${t}`] = { estatisticas: e, deltaE: deltas(e) }
  }
  const legS = ['mapa atual', ...[1, 2, 3].map((t) => NOME_TEX_SEPIA[t])]
  imagens['6-prancha-sepia.jpg'] = url(
    prancha('Adarlan P1 · identidade do chão · sépia', 'Propostas S1, S2, S3, equivalentes de M1, M2, M3 na linguagem do pergaminho (a paleta não age no sépia); montanhas padrão mantidas; Terrasen B ligada', [
      { rotulo: '', celulas: vistaS.slice(0, 2).map((img, i) => ({ img, legenda: legS[i]! })) },
      { rotulo: '', celulas: vistaS.slice(2).map((img, i) => ({ img, legenda: legS[i + 2]! })) },
    ]),
    'jpeg',
  )
  imagens['7-visao-geral-sepia-antes-depois.jpg'] = url(
    prancha('Visão geral · sépia · antes e depois', 'Mapa inteiro a 25%', [
      { rotulo: '', celulas: geralS.slice(0, 2).map((img, i) => ({ img, legenda: legS[i]! })) },
      { rotulo: '', celulas: geralS.slice(2).map((img, i) => ({ img, legenda: legS[i + 2]! })) },
    ]),
    'jpeg',
  )
  RECORTES.forEach((r, i) => {
    imagens[`8-recorte-sepia-${r.nome}.png`] = url(
      prancha(`Recorte 100% · ${r.titulo} · sépia`, 'Mapa atual e S1, S2, S3', [
        { rotulo: '', celulas: recS.slice(0, 2).map((v, j) => ({ img: v[i]!, legenda: legS[j]! })) },
        { rotulo: '', celulas: recS.slice(2).map((v, j) => ({ img: v[i]!, legenda: legS[j + 2]! })) },
      ]),
      'png',
    )
  })
  imagens['9-diferencas-sepia.png'] = url(mapaDiferencas(antesSD, uniaoS, 'Mapa de diferenças · sépia', 'União dos pixels alterados por S1, S2 e S3 em relação ao mapa atual; Terrasen B ligada nos dois'), 'png')

  return { imagens, metricas: { alcance: alcances, ...metricas } }
}
