# Adarlan · P2.3 · famílias complementares refinadas, custo SVG e cenários sintéticos (para avaliação visual)

**Status:** uma proposta refinada por família (colinas suaves, juncos, vegetação rasteira), comparada ao controle original do P2, em colorido e sépia. **Sépia das folhosas e dos bosques NÃO foi alterado**: segue como no P2, à espera da avaliação das seis pranchas originais (ver abaixo). **R-3 continua pendente**. Sem P3, sem distribuição de símbolos, sem mudança em terreno, montanhas, Terrasen, geografia, hidrografia, lugares, rotas ou bordaSul; sem merge, sem demo, valores mestre intactos, Adarlan desligada por padrão.

## Controles e estilo

Os desenhos do P2 continuam intactos como controles históricos. O refinamento é selecionado pelo argumento de estilo 'R' em [glifos-adarlan.ts](../../../../../src/lib/biomas/adarlan/glifos-adarlan.ts); qualquer outro estilo ('A', 'B', 'C', 'C2') desenha o original (teste dedicado). Mesma geometria nos dois modos (teste: toda geometria do colorido existe no sépia); o sépia só troca o acabamento (tinta, hachuras).

| Família | Original (P2) | Refinado (P2.3) |
|---|---|---|
| Colinas suaves | 2 a 3 cumes em arco, lidos como pequenas montanhas triangulares | 2 a 3 domos **baixos e alongados** (altura/largura 0,17–0,30), cume arredondado e assimétrico, pés suaves, larguras e alturas variando com v; luz à esquerda, flanco direito sombreado, só um traço suave na crista, tufos de grama no pé; no sépia, hachuras curtas no flanco sombreado |
| Juncos | feixe de tubos verticais com contorno | 4 a 10 **lâminas finas e afiladas**, curvadas em S suave, alturas, inclinações e espaçamentos variados em 2 a 3 tufos, espigas finas ocasionais; sem contorno pesado (colorido), contorno de 0,5 px no sépia |
| Vegetação rasteira | duas pedras arredondadas com riscos | 2 a 3 **tufos de 6 a 9 folhas** em leque, às vezes com uma moita baixa atrás; silhueta orgânica, baixo peso visual |

## Folhas (todas em [`p2/p2-3/`](.))

Gerador: `node tests/adarlan/pranchas-p23.mjs` (a partir do PowerShell).

| # | Arquivo | Conteúdo |
|---|---|---|
| 1a | `1a-colinas-original-x-refinado.png` | original × refinado, colorido e sépia, nativo 1× (5 v × 3 tamanhos), zoom máximo 2,83× e 3 variações a 3× |
| 1b | `1b-juncos-original-x-refinado.png` | idem para juncos |
| 1c | `1c-rasteira-original-x-refinado.png` | idem para vegetação rasteira |
| 2 | `2-composicoes-cor.png` | três composições sobre o chão aprovado (A + M2): original × refinado em 1× e zoom máximo; árvores e bosques em C2 |
| 2 | `2-composicoes-sepia.png` | o mesmo no sépia S3; árvores como no P2 (sépia das árvores ainda não consolidado) |
| – | `custo-por-glifo.json`, `cenarios-sinteticos.json` | diagnósticos de caminhos SVG e cenários |

## Custo por glifo (tamanho 9, média de 20 variações)

| Glifo · estilo · modo | Caminhos SVG | Bytes |
|---|---|---|
| colina-suave · P2 (controle) · cor | 8.4 (6–9) | 1.1 KiB |
| colina-suave · P2 (controle) · sepia | 19.6 (14–21) | 2.6 KiB |
| colina-suave · R (P2.3) · cor | 17.1 (12–18) | 3.7 KiB |
| colina-suave · R (P2.3) · sepia | 25.6 (18–29) | 5.0 KiB |
| junco · P2 (controle) · cor | 18.5 (13–24) | 2.7 KiB |
| junco · P2 (controle) · sepia | 18.5 (13–24) | 2.8 KiB |
| junco · R (P2.3) · cor | 19.4 (11–29) | 3.5 KiB |
| junco · R (P2.3) · sepia | 19.4 (11–29) | 3.6 KiB |
| rasteira · P2 (controle) · cor | 32.4 (24–36) | 6.3 KiB |
| rasteira · P2 (controle) · sepia | 32.4 (24–36) | 6.6 KiB |
| rasteira · R (P2.3) · cor | 41.8 (29–56) | 5.5 KiB |
| rasteira · R (P2.3) · sepia | 41.8 (29–56) | 5.9 KiB |

Folhosas e bosque para referência: ampla 21 → 36, alongada 24 → 48, irregular 29 → 53, bosque 120 → 210 caminhos (colorido, P2 → C2). Terrasen: conífera 16, montanha 6.

## Cenários sintéticos de composição

**Não há distribuição real de Adarlan no mapa.** Os glifos são espalhados numa caixa só para montar um SVG realista, somados à camada **real** de Terrasen (semente 11: 2020 caminhos / 243 KiB no colorido, 1738 / 242 KiB no sépia). Orçamento provisório do R10: 30.000 caminhos e 4 MiB por modo.

| Cenário | Descrição | Árvores isoladas | Bosques | Colinas | Juncos | Rasteiras |
|---|---|---|---|---|---|---|
| E1 | esparso | 60 | 6 | 6 | 8 | 20 |
| E2 | árvores isoladas | 200 | 0 | 10 | 12 | 40 |
| E3 | equilibrado | 120 | 25 | 10 | 12 | 40 |
| E4 | bosques dominantes | 40 | 60 | 10 | 12 | 40 |
| E5 | denso (estresse) | 250 | 120 | 20 | 25 | 80 |

| Cenário | Variante | Caminhos totais (% do orçamento) | Tamanho total (% do orçamento) | Gravação (ms) | Decodificar + rasterizar (ms) |
|---|---|---|---|---|---|
| E1 | colorido · P2 (controle) | 4904 (16.3%) | 943 KiB (23%) | 36 | 10 |
| E1 | colorido · C2 + R | 6910 (23%) | 1364 KiB (33.3%) | 42 | 16 |
| E1 | sépia · P2 (controle) | 5774 (19.2%) | 1149 KiB (28.1%) | 27 | 12 |
| E1 | sépia · complementares R (árvores como P2) | 6045 (20.2%) | 1164 KiB (28.4%) | 26 | 14 |
| E2 | colorido · P2 (controle) | 8293 (27.6%) | 1772 KiB (43.3%) | 55 | 33 |
| E2 | colorido · C2 + R | 12859 (42.9%) | 2751 KiB (67.2%) | 90 | 34 |
| E2 | sépia · P2 (controle) | 10667 (35.6%) | 2247 KiB (54.9%) | 63 | 25 |
| E2 | sépia · complementares R (árvores como P2) | 11052 (36.8%) | 2242 KiB (54.7%) | 73 | 38 |
| E3 | colorido · P2 (controle) | 8974 (29.9%) | 1946 KiB (47.5%) | 79 | 30 |
| E3 | colorido · C2 + R | 13839 (46.1%) | 2982 KiB (72.8%) | 80 | 33 |
| E3 | sépia · P2 (controle) | 11597 (38.7%) | 2466 KiB (60.2%) | 78 | 36 |
| E3 | sépia · complementares R (árvores como P2) | 12039 (40.1%) | 2467 KiB (60.2%) | 81 | 39 |
| E4 | colorido · P2 (controle) | 10154 (33.8%) | 2253 KiB (55%) | 83 | 29 |
| E4 | colorido · C2 + R | 15697 (52.3%) | 3430 KiB (83.7%) | 66 | 30 |
| E4 | sépia · P2 (controle) | 13281 (44.3%) | 2864 KiB (69.9%) | 61 | 168 |
| E4 | sépia · complementares R (árvores como P2) | 13775 (45.9%) | 2871 KiB (70.1%) | 44 | 21 |
| E5 | colorido · P2 (controle) | 24108 (80.4%) | 5703 KiB (139.2%) | 161 | 95 |
| E5 | colorido · C2 + R | 39834 (132.8%) | 9188 KiB (224.3%) | 298 | 118 |
| E5 | sépia · P2 (controle) | 33716 (112.4%) | 7467 KiB (182.3%) | 253 | 66 |
| E5 | sépia · complementares R (árvores como P2) | 34512 (115%) | 7464 KiB (182.2%) | 340 | 111 |

### Como ler

- **Quantidade de caminhos não é prova de lentidão.** Os tempos são indicativos (Chrome headless de mesa, sem limitação de CPU), não medição em aparelho real. "Gravação" é montar o texto SVG de todos os símbolos; "decodificar + rasterizar" é o navegador interpretar o SVG como imagem e pintá-lo uma vez em 2400 × 1680, um limite superior pessimista (a camada real é DOM vivo).
- O custo dominante vem de bosques e árvores C2; as famílias complementares pesam pouco (colinas, juncos e rasteira somam poucas dezenas de caminhos por glifo e são minoria nos cenários).
- Os cenários E1 a E4 são plausíveis para a densidade final; **E5 é de estresse** e passa do orçamento provisório, o que indica onde uma estratégia (limite de densidade, simplificar o glifo em distância, agrupar caminhos) precisaria entrar **se** a distribuição real se aproximar dele. Nenhuma otimização foi feita agora.
- Os tempos de decodificação têm ruído (medianas de 3 repetições).

## Pendências

- Direção do sépia: avaliação das seis pranchas originais do P2 em sépia (`../1a-arvores-sepia.png`, `1b-bosque-colina-junco-sepia.png`, `3-sobre-chao-sepia.png`, `4-comparacao-terrasen-sepia.png`, `5-bosques-sepia.png`, `6-legibilidade-sepia.png`). Depois disso o sépia usará a geometria C2 (incluindo os bosques) com diferença só de acabamento cartográfico.
- Aprovação artística das famílias complementares refinadas.
- R-3 (referências externas).
