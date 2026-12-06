# Adarlan · P2.4 · consolidação do sépia e avaliação final dos complementares (para avaliação visual)

**Status:** sépia das folhosas e dos bosques consolidado sobre a geometria C2; famílias complementares refinadas (P2.3) apresentadas de novo, agora com as pranchas em ambos os modos; diagnóstico E1–E5 registrado para a futura integração, **sem otimização**. **R-3 pendente.** Sem P3, sem distribuição de símbolos, sem mudança em terreno, montanhas, Terrasen, geografia, hidrografia, lugares, rotas ou bordaSul; sem merge, sem demo, valores mestre e controles históricos intactos, Adarlan desligada por padrão.

## Sépia C2

O argumento de estilo `'C2'` agora também vale no sépia (antes só no colorido), em [glifos-adarlan.ts](../../../../../src/lib/biomas/adarlan/glifos-adarlan.ts). A geometria (copas, pontes, galhos, crescentes, massas de união, estrutura do bosque) é **a mesma função** do colorido; só a pintura muda. O sépia original do P2 (`'A'`) continua como controle histórico, e `'B'`/`'C'` seguem ignorados no sépia.

| | Sépia P2 original | Sépia C2 (P2.4) |
|---|---|---|
| Halo claro | 2,6 px, alfa 0,8, em cada copa | 0,8 px, alfa 0,26 na folhosa isolada; **nenhum** dentro do bosque (os halos dos vizinhos formavam costuras claras nas sobreposições) |
| Realces | pontos de brilho circulares | massas orgânicas em crescente, em tom de pergaminho (alfa 0,3), mais massas de união suaves |
| Contorno | traço por massa | um contorno fino de tinta (1 px) da silhueta unida + acento de tinta mais firme só no lado da sombra, como no colorido |
| Hachura | por massa | hachura curta no lado sombreado de cada copa, sobre a mesma geometria |
| Sombra no chão | uma camada | duas camadas esfumadas em marrom (0,06 e 0,09), e uma só por bosque |
| Luz | esquerda | esquerda |

Testes novos (5): sépia usa as mesmas formas do colorido (toda forma do colorido existe no sépia, nas 4 famílias); gravável, determinístico e diferente do controle; **colorido C2 congelado por hash** (ampla `9e6d30b8`, alongada `68d32521`, irregular `59707221`, bosque `af5ba119`, medidos no código do P2.2 antes da mudança); halo claro de 2,6 px só no controle e nenhum halo claro dentro do bosque; B e C ignorados no sépia.

## Folhas (todas em `p2/p2-4/`)

Gerador: `node tests/adarlan/pranchas-p24.mjs` (a partir do PowerShell). Chão aprovado A + M2 (colorido) e S3 (sépia), semente 11.

| # | Arquivo | Conteúdo |
|---|---|---|
| 1a–1c | `1a-folhosa-ampla…`, `1b-…alongada…`, `1c-…irregular-cor-e-sepia.png` | colorido C2 × sépia P2 original × sépia C2: nativo 1× (5 v × 3 tamanhos) e zoom máximo 2,83× |
| 2 | `2-bosques-cor-e-sepia.png` | bosques nos três acabamentos, 1×, zoom máximo e estudo 4× |
| 2b | `2b-bosques-halo-e-contornos.png` | bosques densos a 3× e no 1× real: halo e contornos nas sobreposições |
| 3a–3c | `3a-colinas…`, `3b-juncos…`, `3c-rasteira-original-x-refinado.png` | original × refinado, colorido e sépia, 1×, zoom máximo e 3× |
| 4 | `4-cenas-cor-x-sepia.png` | quatro composições sobre os terrenos aprovados, colorido × sépia, 1× e zoom máximo |
| 5 | `5-composicoes-complementares-cor.png`, `…-sepia.png` | complementares original × refinado sobre o terreno; árvores C2 nas duas colunas |
| 6 | `6-comparacao-terrasen-cor.png`, `…-sepia.png` | folhosas C2, bosque e colina suave ao lado da conífera e da colina de Terrasen |
| 7 | `7-legibilidade-cor.png`, `…-sepia.png` | 1×, 0,5×, 0,35× e 0,25× (as escalas reais, zoom 0 a −2), com Terrasen para comparação |

## Diagnóstico para a futura integração (sem otimização)

### Custo por glifo (tamanho 9, média de 20 variações)

| Glifo · estilo · modo | Caminhos SVG | Tamanho |
|---|---|---|
| folhosa-ampla · P2 (controle) · cor | 21 (18–24) | 4.7 KiB |
| folhosa-ampla · P2 (controle) · sepia | 32.3 (27–38) | 6.6 KiB |
| folhosa-ampla · C2 · cor | 36.1 (29–43) | 7.6 KiB |
| folhosa-ampla · C2 · sepia | 47.3 (38–57) | 9.5 KiB |
| folhosa-alongada · P2 (controle) · cor | 24 (24–24) | 5 KiB |
| folhosa-alongada · P2 (controle) · sepia | 37.3 (36–38) | 7.2 KiB |
| folhosa-alongada · C2 · cor | 48 (48–48) | 10 KiB |
| folhosa-alongada · C2 · sepia | 66 (66–66) | 13 KiB |
| folhosa-irregular · P2 (controle) · cor | 28.7 (26–32) | 5.9 KiB |
| folhosa-irregular · P2 (controle) · sepia | 44.1 (39–50) | 8.5 KiB |
| folhosa-irregular · C2 · cor | 53.2 (50–57) | 11.3 KiB |
| folhosa-irregular · C2 · sepia | 69 (64–75) | 13.9 KiB |
| bosque · P2 (controle) · cor | 120.4 (63–169) | 25.6 KiB |
| bosque · P2 (controle) · sepia | 180.4 (93–255) | 35.6 KiB |
| bosque · C2 · cor | 210.3 (106–295) | 44.1 KiB |
| bosque · C2 · sepia | 225.8 (112–314) | 42.1 KiB |
| colina-suave · P2 (controle) · cor | 8.4 (6–9) | 1.1 KiB |
| colina-suave · P2 (controle) · sepia | 19.6 (14–21) | 2.6 KiB |
| colina-suave · R · cor | 17.1 (12–18) | 3.7 KiB |
| colina-suave · R · sepia | 25.6 (18–29) | 5 KiB |
| junco · P2 (controle) · cor | 18.5 (13–24) | 2.7 KiB |
| junco · P2 (controle) · sepia | 18.5 (13–24) | 2.8 KiB |
| junco · R · cor | 19.4 (11–29) | 3.5 KiB |
| junco · R · sepia | 19.4 (11–29) | 3.6 KiB |
| rasteira · P2 (controle) · cor | 32.4 (24–36) | 6.3 KiB |
| rasteira · P2 (controle) · sepia | 32.4 (24–36) | 6.6 KiB |
| rasteira · R · cor | 41.8 (29–56) | 5.5 KiB |
| rasteira · R · sepia | 41.8 (29–56) | 5.9 KiB |

### Cenários sintéticos E1–E5

**Não há distribuição de Adarlan no mapa.** Os glifos são espalhados numa caixa só para montar um SVG realista, somados à camada **real** de Terrasen (semente 11: 2020 caminhos / 243 KiB no colorido, 1738 / 242 KiB no sépia). Orçamento provisório do R10: 30.000 caminhos e 4 MiB por modo.

| Cenário | Descrição | Árvores isoladas | Bosques | Colinas | Juncos | Rasteiras |
|---|---|---|---|---|---|---|
| E1 | esparso | 60 | 6 | 6 | 8 | 20 |
| E2 | árvores isoladas | 200 | 0 | 10 | 12 | 40 |
| E3 | equilibrado | 120 | 25 | 10 | 12 | 40 |
| E4 | bosques dominantes | 40 | 60 | 10 | 12 | 40 |
| E5 | denso (estresse) | 250 | 120 | 20 | 25 | 80 |

| Cenário | Variante | Caminhos totais (% do orçamento) | Tamanho total (% do orçamento) | Gravação (ms) | Decodificar + rasterizar (ms) |
|---|---|---|---|---|---|
| E1 | colorido · P2 (controle) | 4904 (16.3%) | 943 KiB (23%) | 11 | 5 |
| E1 | colorido · C2 + R | 6910 (23%) | 1364 KiB (33.3%) | 16 | 7 |
| E1 | sépia · P2 (controle) | 5774 (19.2%) | 1149 KiB (28.1%) | 14 | 7 |
| E1 | sépia · C2 + R | 7631 (25.4%) | 1517 KiB (37%) | 20 | 10 |
| E2 | colorido · P2 (controle) | 8293 (27.6%) | 1772 KiB (43.3%) | 25 | 10 |
| E2 | colorido · C2 + R | 12859 (42.9%) | 2751 KiB (67.2%) | 58 | 22 |
| E2 | sépia · P2 (controle) | 10667 (35.6%) | 2247 KiB (54.9%) | 34 | 16 |
| E2 | sépia · C2 + R | 15598 (52%) | 3300 KiB (80.6%) | 46 | 19 |
| E3 | colorido · P2 (controle) | 8974 (29.9%) | 1946 KiB (47.5%) | 29 | 10 |
| E3 | colorido · C2 + R | 13839 (46.1%) | 2982 KiB (72.8%) | 29 | 13 |
| E3 | sépia · P2 (controle) | 11597 (38.7%) | 2466 KiB (60.2%) | 28 | 41 |
| E3 | sépia · C2 + R | 15741 (52.5%) | 3255 KiB (79.5%) | 46 | 21 |
| E4 | colorido · P2 (controle) | 10154 (33.8%) | 2253 KiB (55%) | 43 | 15 |
| E4 | colorido · C2 + R | 15697 (52.3%) | 3430 KiB (83.7%) | 81 | 31 |
| E4 | sépia · P2 (controle) | 13281 (44.3%) | 2864 KiB (69.9%) | 52 | 20 |
| E4 | sépia · C2 + R | 16751 (55.8%) | 3391 KiB (82.8%) | 57 | 24 |
| E5 | colorido · P2 (controle) | 24108 (80.4%) | 5703 KiB (139.2%) | 110 | 43 |
| E5 | colorido · C2 + R | 39834 (132.8%) | 9188 KiB (224.3%) | 161 | 55 |
| E5 | sépia · P2 (controle) | 33716 (112.4%) | 7467 KiB (182.3%) | 109 | 44 |
| E5 | sépia · C2 + R | 45007 (150%) | 9513 KiB (232.2%) | 102 | 47 |

- Quantidade de caminhos **não é prova de lentidão**; os tempos são indicativos (Chrome headless de mesa, sem limitação de CPU), não medição em aparelho real, e têm ruído (mediana de 3 repetições).
- O sépia C2 custa mais que o sépia P2 (mais camadas por árvore), na mesma ordem de grandeza do colorido C2.
- Registrado como **diagnóstico para a futura integração**; nenhuma otimização foi feita nesta etapa. O cenário E5 é de estresse.

## Pendências

- Aprovação artística do sépia C2 e dos complementares refinados.
- R-3 (referências externas).
