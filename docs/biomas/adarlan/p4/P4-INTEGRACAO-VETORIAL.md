# P4 — Integração vetorial de Adarlan

Escrito para: a direção artística e a usuária, que vão avaliar a etapa. Semente de referência 11. **Nada do que foi aprovado mudou**: distribuição D3r, glifos, paleta, relevo, clareiras, valores mestre e controles históricos estão como no P3.4. Adarlan segue **desligado por padrão**; sem demo e sem merge. R-1 e R-3 seguem **formalmente abertas**; zero colinas novas; nenhuma alegação de fidelidade ao mapa impresso.

## 1. O que foi feito

A camada vetorial genérica (`camada-vetorial.ts`) já desenhava qualquer bioma cujo `vetorial(config)` fosse verdadeiro, e o Adarlan com `?adarlan=A2d3r` (colorido) ou `A3d3r` (sépia) já passava por ela. **Não foi criada nenhuma arquitetura vetorial específica de Adarlan.** O P4 integrou de fato e verificou, e achou uma lacuna:

| Mudança | Arquivo | Motivo |
|---|---|---|
| `?vetor=0` e `?papel=` passam a ser preservados na URL quando **qualquer** bioma está ativo | `src/lib/urlState.ts` | Só Terrasen os mantinha: com `?adarlan=A2d3r&vetor=0` o app reescrevia a URL sem o `vetor=0`, e um recarregamento voltava ao modo vetorial |
| Teste de navegador do P4 (11 testes) | `tests/navegador/adarlan-p4.pw.ts` | verificação abaixo; entra no portão |
| Gerador de comparações e medidas | `tests/adarlan/integracao-p4.mjs` | pranchas e diagnóstico; **fora** do portão; não grava fixture nem valor mestre |

Os nomes dos panes (`terrasenImg`, `terrasenSimbolos`) ficam como estão: o `medir-zoom.mjs` também serve o commit de referência `e34b710`, que usa esses nomes.

## 2. Verificações (todas passam)

| Requisito | Como foi verificado | Resultado |
|---|---|---|
| Equivalência raster × SVG | todos os símbolos no raster × (raster sem os biomas vetoriais + SVG rasterizado), colorido e sépia, só Adarlan e Terrasen + Adarlan | **0 pixels diferentes fora das caixas** dos glifos; dentro delas, < 2 % dos pixels com diferença > 32/255 |
| Ausência de duplicação | 56 grupos de Adarlan no SVG; nenhuma chave `(bioma, x, y)` repetida; o raster sem o vetor só difere do completo dentro das caixas | 56 + 151 = 207 grupos, 207 chaves únicas, nos dois modos |
| Plano congelado | impressão digital do plano que o app usa | **`7f407158`** nos dois modos |
| Ordem global | `data-i` contínuo, `data-y` não decrescente, desempate pelo registro (Terrasen antes de Adarlan), 5 trocas de bioma na faixa de y comum (Terrasen ao norte, Adarlan ao centro: se encontram numa faixa estreita) | ok |
| Cada bioma desenha igual sozinho e junto | o marcação de cada `<g>` de Terrasen (e de Adarlan) é idêntica à do SVG com um só bioma | ok |
| Terrasen preservado | hash do plano de Terrasen com Adarlan ativo = valor mestre (`11\|…\|raster`); `mestre.json › atualizacoes` continua vazio | ok |
| Adarlan desligado = comportamento anterior | `?terrasen=AB` × `&adarlan=Z9` × `&adarlan=`: mesmo `src` do raster e mesmo SVG; `adarlan=A2` (P1, só chão) também não acrescenta glifo | idênticos |
| Ativação independente | nenhum / só Terrasen / só Adarlan / os dois, nos dois modos, e `?vetor=0` | 0 · 151 · 56 · 207 grupos; com `vetor=0` nenhum SVG |
| Alinhamento | desvio SVG × raster em 6 zooms, pan e quadro a quadro durante a animação, com os dois biomas | **0 px** em todos |
| Alternância de modos | quadro a quadro: raster e SVG visíveis sempre do mesmo modo; um plano só; 56 glifos de Adarlan em cada modo | 0 quadros incoerentes |
| URL | `vetor=0` e `papel=2` preservados também com só Adarlan | ok |

## 3. Comparações visuais (app real, raster × vetor, nos dois modos)

Cada prancha empilha: o app com tudo no raster (`?vetor=0`), o app com a camada vetorial e a diferença. Terrasen e Adarlan ativos, enquadrados no par Terrasen–Adarlan mais próximo; marcadores escondidos para não cobrir os glifos. Escalas reais do mapa: 0,4× (continental), 1× (nativa), 2,8× (zoom máximo).

| Modo | Escala | Prancha | Pixels que diferem | Diferença > 32/255 |
|---|---|---|---|---|
| Colorido | continental | [p4-cor-continental.jpg](p4-cor-continental.jpg) | 2,11 % | 0,01 % |
| Colorido | nativa | [p4-cor-nativa.jpg](p4-cor-nativa.jpg) | 14,33 % | 0,01 % |
| Colorido | zoom máximo | [p4-cor-maximo.jpg](p4-cor-maximo.jpg) | 20,64 % | 0,33 % |
| Sépia | continental | [p4-sepia-continental.jpg](p4-sepia-continental.jpg) | 1,93 % | 0,02 % |
| Sépia | nativa | [p4-sepia-nativa.jpg](p4-sepia-nativa.jpg) | 13,16 % | 0,06 % |
| Sépia | zoom máximo | [p4-sepia-maximo.jpg](p4-sepia-maximo.jpg) | 18,19 % | 0,95 % |

**Como ler os percentuais.** A maior parte dos pixels que "diferem" são ruído de recompressão: o raster é um JPEG (qualidade 0,92) e, sem os glifos, os blocos de 8 × 8 ao redor deles comprimem de outro jeito; a diferença é de poucos níveis e aparece como retângulos rosados na prancha. A diferença **forte** é a que importa: ≤ 0,06 % até a escala nativa. No zoom máximo o sépia chega a 0,95 %: ali entra o acabamento de papel (`papel=1`, padrão aprovado) que só existe no SVG, e os glifos ocupam mais pixels da tela. Nenhuma prancha mostra glifo faltando, deslocado ou duplicado. As diferenças de forma são as de anti-aliasing entre canvas e SVG.

## 4. Diagnóstico inicial (sem otimização)

Orçamento provisório do R10: 30.000 caminhos e 4 MiB por modo. Semente 11, 2400 × 1680, `papel=1`.

| Modo | Camada | Símbolos | Caminhos | SVG (KiB) | gzip (KiB) |
|---|---|---|---|---|---|
| Colorido | Terrasen | 151 | 2.020 | 258,4 | 22,4 |
| Colorido | Adarlan | 56 | 2.572 | 587,0 | 84,0 |
| Colorido | **Terrasen + Adarlan** | 207 | **4.592** (15,3 %) | **845,4** (20,6 %) | 106,3 |
| Sépia | Terrasen | 151 | 1.738 | 302,6 | 63,0 |
| Sépia | Adarlan | 56 | 2.994 | 694,2 | 131,0 |
| Sépia | **Terrasen + Adarlan** | 207 | **4.732** (15,8 %) | **951,4** (23,2 %) | 159,1 |

Os dois modos ficam muito abaixo do orçamento (o teste de navegador falha se passarem). Adarlan sozinho pesa mais que Terrasen (mais caminhos por glifo: folhosas C2 com realces).

Tempos (máquina de desenvolvimento, servidor do Vite sem build de produção: **valores absolutos inflados, valem para comparar linhas**; mediana de 3 cargas a frio):

| Cenário | Colorido | Sépia |
|---|---|---|
| Tudo no raster (`?vetor=0`) | 13,1 s | 13,2 s |
| Só Terrasen vetorial | 4,6 s | 4,2 s |
| Só Adarlan vetorial | 12,2 s | 14,1 s |
| Terrasen + Adarlan vetoriais | 14,9 s | 20,1 s |

O custo de Adarlan na carga é o do **planejamento** (observação do relevo dos dois modos, campos e aceitação) e o do raster, não o do SVG: construir o SVG de 207 símbolos leva 24–27 ms (mediana de 5). A carga com os dois vetoriais no sépia (20,1 s, amostras 28,1 / 19,5 / 20,1) é a mais ruidosa; repetir em build de produção antes de tirar conclusões. A alternância: a primeira ida ao sépia constrói o segundo par (4,4 s); as seguintes só trocam a visibilidade (0,2–0,3 s).

Quadros durante a animação de zoom (8 cliques de zoom, ~350–400 quadros por caso):

| Caso | Mediana | p95 | Máx | Quadros > 50 ms |
|---|---|---|---|---|
| Só Terrasen, vetor | 16,7 ms | 16,9 ms | 43 ms | 0 |
| Só Adarlan, vetor | 16,7 ms | 17,0 ms | 35 ms | 0 |
| Só Terrasen, raster | 16,7 ms | 16,9 ms | 21 ms | 0 |
| Terrasen + Adarlan, **vetor** | 16,7 ms | 17,4 ms | 167 ms | **9** |
| Terrasen + Adarlan, **raster** (`vetor=0`) | 16,7 ms | 16,9 ms | 150 ms | 1 |

Mediana e p95 não mudam. Com os dois biomas ativos aparecem alguns quadros longos, mais no vetor (9) do que no raster (1); na primeira rodada, com os mesmos casos, foram 8 e 0, e **cada bioma sozinho não tem nenhum**. É um sinal real mas pequeno e ruidoso: **fica registrado como ponto de atenção para a avaliação, sem otimização.** Para decidir, o próximo passo seria medir com build de produção e rastros do Chrome (`medir-zoom.mjs`), não mexer no SVG agora.

## 5. Checklist do P4

| Item | Estado |
|---|---|
| Reutilizar a infraestrutura genérica; nenhuma arquitetura vetorial específica | feito |
| Glifos da D3r na camada vetorial, plano único entre colorido e sépia | feito (`7f407158` nos dois modos) |
| Equivalência raster × SVG; alinhamento; ordem global; sem duplicação | verificados (seção 2) |
| Alternância de modos, zoom, pan, ativação independente | verificados |
| Terrasen: hashes mestre; controles históricos | intactos (`atualizacoes` vazio; D3r `7f407158`, D3a `6e84da74`, D1 `73af7635`, D2 `4a46fd0e`, D3 `aed5c6cd`, D3o `66b1a1a5`) |
| Adarlan desligado = comportamento anterior | verificado |
| Caminhos, bytes e tempos medidos | seção 4 (sem otimizar) |
| Pranchas nos dois modos, três escalas, os dois biomas | seção 3 |
| Pendências | **R-1 e R-3 abertas**; quadros longos com os dois biomas a confirmar em build de produção |

## 6. Como reproduzir

```powershell
npx playwright test -c tests/navegador/playwright.config.ts adarlan-p4   # verificações (também no portão)
node tests/adarlan/integracao-p4.mjs                                      # pranchas e medidas desta pasta
```
