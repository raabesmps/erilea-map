# P5 — Comparativos entre cenários

Gerado por `tests/desempenho/p5/relatorio.mjs` a partir dos JSON brutos desta pasta. Interpretação em [P5-DIAGNOSTICO-PERFORMANCE.md](P5-DIAGNOSTICO-PERFORMANCE.md).

## Carga a frio (navegador novo) — segundos

| Cenário | n | Visível (mediana) | Quartis | Mín | Máx | Interativo (mediana) | Interativo (máx) | Maior tarefa (mediana) |
|---|---|---|---|---|---|---|---|---|
| colorido · nenhum | 10 | 2,79 | 1,95–3,66 | 1,95 | 3,85 | 2,79 | 3,85 | 2,70 |
| sépia · nenhum | 10 | 1,68 | 1,62–3,02 | 1,61 | 3,35 | 1,68 | 3,35 | 1,61 |
| colorido · Terrasen · vetor | 10 | 3,15 | 2,27–3,98 | 2,12 | 4,39 | 3,15 | 4,39 | 2,83 |
| sépia · Terrasen · vetor | 10 | 2,12 | 1,96–3,27 | 1,88 | 3,70 | 2,12 | 3,70 | 1,79 |
| colorido · Terrasen · raster | 10 | 2,88 | 2,02–3,68 | 1,93 | 3,94 | 2,88 | 3,94 | 2,79 |
| sépia · Terrasen · raster | 10 | 1,83 | 1,77–2,04 | 1,75 | 3,59 | 1,83 | 3,59 | 1,72 |
| colorido · Adarlan · vetor | 10 | 6,15 | 5,89–10,56 | 5,79 | 10,83 | 6,15 | 10,83 | 5,83 |
| sépia · Adarlan · vetor | 10 | 5,83 | 5,71–8,78 | 5,64 | 10,14 | 5,83 | 10,14 | 5,54 |
| colorido · Adarlan · raster | 10 | 5,83 | 5,78–9,00 | 5,67 | 10,82 | 5,83 | 10,82 | 5,75 |
| sépia · Adarlan · raster | 10 | 7,67 | 5,58–10,35 | 5,48 | 10,97 | 7,67 | 10,97 | 7,59 |
| colorido · Terrasen + Adarlan · vetor | 10 | 8,44 | 6,09–11,42 | 6,02 | 12,08 | 8,44 | 12,08 | 7,94 |
| sépia · Terrasen + Adarlan · vetor | 10 | 6,10 | 5,92–9,30 | 5,85 | 11,06 | 6,10 | 11,06 | 5,85 |
| colorido · Terrasen + Adarlan · raster | 10 | 6,21 | 5,95–10,69 | 5,86 | 12,52 | 6,21 | 12,52 | 6,11 |
| sépia · Terrasen + Adarlan · raster | 10 | 6,97 | 6,00–10,41 | 5,64 | 11,29 | 6,97 | 11,29 | 6,89 |
| ref e34b710 · colorido · nenhum | 10 | 2,00 | 1,96–3,55 | 1,92 | 4,08 | 2,00 | 4,08 | 1,93 |
| ref e34b710 · sépia · nenhum | 10 | 2,42 | 1,61–3,21 | 1,60 | 3,45 | 2,42 | 3,45 | 2,32 |
| ref e34b710 · colorido · Terrasen · vetor | 10 | 3,06 | 2,15–4,04 | 2,13 | 4,55 | 3,06 | 4,55 | 2,75 |
| ref e34b710 · sépia · Terrasen · vetor | 10 | 2,75 | 2,02–3,42 | 1,94 | 3,84 | 2,75 | 3,84 | 2,42 |
| ref e34b710 · colorido · Terrasen · raster | 10 | 2,05 | 2,02–2,10 | 1,99 | 3,95 | 2,05 | 3,95 | 1,98 |
| ref e34b710 · sépia · Terrasen · raster | 10 | 1,80 | 1,78–2,83 | 1,75 | 3,25 | 1,80 | 3,25 | 1,72 |

## Carga com cache aquecido (recarga) — segundos

| Cenário | n | Visível (mediana) | Quartis | Mín | Máx | Interativo (mediana) | Interativo (máx) | Maior tarefa (mediana) |
|---|---|---|---|---|---|---|---|---|
| colorido · nenhum | 10 | 2,61 | 1,82–3,45 | 1,79 | 3,66 | 2,61 | 3,66 | 2,52 |
| sépia · nenhum | 10 | 1,50 | 1,48–2,81 | 1,46 | 3,05 | 1,50 | 3,05 | 1,43 |
| colorido · Terrasen · vetor | 10 | 2,73 | 1,99–3,49 | 1,90 | 3,91 | 2,73 | 3,91 | 2,60 |
| sépia · Terrasen · vetor | 10 | 1,98 | 1,71–2,78 | 1,68 | 3,49 | 1,98 | 3,49 | 1,86 |
| colorido · Terrasen · raster | 10 | 2,65 | 1,87–3,43 | 1,85 | 3,45 | 2,65 | 3,45 | 2,55 |
| sépia · Terrasen · raster | 10 | 1,69 | 1,65–2,71 | 1,63 | 3,42 | 1,69 | 3,42 | 1,63 |
| colorido · Adarlan · vetor | 10 | 5,78 | 5,73–8,61 | 5,68 | 11,33 | 5,78 | 11,33 | 5,64 |
| sépia · Adarlan · vetor | 10 | 7,80 | 5,72–9,81 | 5,50 | 10,14 | 7,80 | 10,14 | 7,61 |
| colorido · Adarlan · raster | 10 | 5,85 | 5,82–9,18 | 5,61 | 10,55 | 5,85 | 10,55 | 5,76 |
| sépia · Adarlan · raster | 10 | 7,40 | 5,40–9,89 | 5,30 | 10,36 | 7,40 | 10,36 | 7,30 |
| colorido · Terrasen + Adarlan · vetor | 10 | 6,17 | 5,88–10,82 | 5,83 | 11,06 | 6,17 | 11,06 | 6,03 |
| sépia · Terrasen + Adarlan · vetor | 10 | 5,85 | 5,69–8,63 | 5,56 | 10,40 | 5,85 | 10,40 | 5,69 |
| colorido · Terrasen + Adarlan · raster | 10 | 6,05 | 5,96–10,97 | 5,89 | 11,78 | 6,05 | 11,78 | 5,96 |
| sépia · Terrasen + Adarlan · raster | 10 | 7,75 | 5,69–10,39 | 5,56 | 10,81 | 7,75 | 10,81 | 7,63 |
| ref e34b710 · colorido · nenhum | 10 | 2,30 | 1,84–3,57 | 1,78 | 4,43 | 2,30 | 4,43 | 2,22 |
| ref e34b710 · sépia · nenhum | 10 | 2,14 | 1,48–2,85 | 1,48 | 3,27 | 2,14 | 3,27 | 2,06 |
| ref e34b710 · colorido · Terrasen · vetor | 10 | 2,74 | 1,91–3,66 | 1,88 | 3,81 | 2,74 | 3,81 | 2,62 |
| ref e34b710 · sépia · Terrasen · vetor | 10 | 2,41 | 1,78–3,01 | 1,76 | 3,19 | 2,41 | 3,19 | 2,27 |
| ref e34b710 · colorido · Terrasen · raster | 10 | 1,93 | 1,88–1,94 | 1,84 | 3,48 | 1,93 | 3,48 | 1,83 |
| ref e34b710 · sépia · Terrasen · raster | 10 | 1,65 | 1,64–2,68 | 1,62 | 3,23 | 1,65 | 3,23 | 1,58 |

## Decomposição da carga, colorido — segundos (medianas, build instrumentado)

As linhas são fatias exclusivas e sequenciais da thread principal; medianas por linha não somam exatamente o total.

| Etapa | nenhum | Terrasen · vetor | Terrasen · raster | Adarlan · vetor | Adarlan · raster | Terrasen + Adarlan · vetor | Terrasen + Adarlan · raster |
|---|---|---|---|---|---|---|---|
| antes do app (rede local, parse, montagem do Vue) | 0,18 | 0,24 | 0,19 | 0,24 | 0,19 | 0,24 | 0,18 |
| geração do terreno (elevação) | 1,91 | 1,93 | 2,00 | 1,93 | 1,93 | 1,96 | 1,96 |
| planejamento Terrasen | 0,00 | 0,03 | 0,03 | 0,00 | 0,00 | 0,03 | 0,03 |
| observação do relevo (2 sondagens) | 0,00 | 0,00 | 0,00 | 4,21 | 4,24 | 4,46 | 4,37 |
| campos espaciais (Adarlan) | 0,00 | 0,00 | 0,00 | 0,55 | 0,55 | 0,56 | 0,57 |
| planejamento e aceitação (Adarlan) | 0,00 | 0,00 | 0,00 | 0,11 | 0,11 | 0,11 | 0,10 |
| renderização raster | 0,58 | 0,57 | 0,59 | 0,83 | 0,83 | 0,85 | 0,84 |
| codificação JPEG (toDataURL) | 0,20 | 0,20 | 0,24 | 0,18 | 0,28 | 0,17 | 0,30 |
| construção do SVG | 0,00 | 0,01 | 0,00 | 0,02 | 0,00 | 0,02 | 0,00 |
| inserção do SVG | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| outros síncronos do app | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| depois do app até visível (layout, decodificação, pintura, composição) | 0,11 | 0,26 | 0,11 | 0,36 | 0,11 | 0,33 | 0,11 |
| **total até visível** | **3,04** | **3,22** | **3,16** | **8,46** | **8,29** | **8,90** | **8,45** |

## Decomposição da carga, sépia — segundos (medianas, build instrumentado)

As linhas são fatias exclusivas e sequenciais da thread principal; medianas por linha não somam exatamente o total.

| Etapa | nenhum | Terrasen · vetor | Terrasen · raster | Adarlan · vetor | Adarlan · raster | Terrasen + Adarlan · vetor | Terrasen + Adarlan · raster |
|---|---|---|---|---|---|---|---|
| antes do app (rede local, parse, montagem do Vue) | 0,18 | 0,23 | 0,16 | 0,25 | 0,18 | 0,22 | 0,19 |
| geração do terreno (elevação) | 1,90 | 1,91 | 1,90 | 2,06 | 1,92 | 1,94 | 1,95 |
| planejamento Terrasen | 0,00 | 0,03 | 0,03 | 0,00 | 0,00 | 0,03 | 0,03 |
| observação do relevo (2 sondagens) | 0,00 | 0,00 | 0,00 | 4,39 | 4,27 | 4,49 | 4,39 |
| campos espaciais (Adarlan) | 0,00 | 0,00 | 0,00 | 0,55 | 0,55 | 0,57 | 0,57 |
| planejamento e aceitação (Adarlan) | 0,00 | 0,00 | 0,00 | 0,11 | 0,11 | 0,10 | 0,11 |
| renderização raster | 0,16 | 0,28 | 0,30 | 0,51 | 0,49 | 0,53 | 0,52 |
| codificação JPEG (toDataURL) | 0,17 | 0,20 | 0,21 | 0,19 | 0,24 | 0,19 | 0,26 |
| construção do SVG | 0,00 | 0,03 | 0,00 | 0,03 | 0,00 | 0,04 | 0,00 |
| inserção do SVG | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| outros síncronos do app | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| depois do app até visível (layout, decodificação, pintura, composição) | 0,11 | 0,34 | 0,11 | 0,33 | 0,12 | 0,37 | 0,11 |
| **total até visível** | **2,52** | **3,00** | **2,69** | **8,40** | **7,88** | **8,61** | **8,11** |

## Alternância de modos — segundos

A coluna do cenário diz o modo inicial e o destino da primeira troca.

| Cenário | n | 1ª troca (mediana) | 1ª (máx) | Maior tarefa na 1ª | Volta (mediana) | Volta (máx) | 3ª | 4ª |
|---|---|---|---|---|---|---|---|---|
| colorido · nenhum → sépia | 5 | 1,81 | 1,85 | 1,75 | 0,08 | 0,09 | 0,09 | 0,08 |
| sépia · nenhum → colorido | 5 | 2,29 | 2,83 | 2,23 | 0,09 | 0,10 | 0,08 | 0,08 |
| colorido · Terrasen · vetor → sépia | 5 | 2,00 | 2,02 | 1,88 | 0,10 | 0,11 | 0,10 | 0,10 |
| sépia · Terrasen · vetor → colorido | 5 | 2,25 | 2,50 | 2,16 | 0,10 | 0,12 | 0,10 | 0,10 |
| colorido · Terrasen · raster → sépia | 5 | 1,95 | 2,18 | 1,89 | 0,09 | 0,09 | 0,08 | 0,09 |
| sépia · Terrasen · raster → colorido | 5 | 2,26 | 2,34 | 2,20 | 0,08 | 0,09 | 0,08 | 0,08 |
| colorido · Adarlan · vetor → sépia | 5 | 2,04 | 2,44 | 1,92 | 0,10 | 0,12 | 0,10 | 0,10 |
| sépia · Adarlan · vetor → colorido | 5 | 2,35 | 2,83 | 2,24 | 0,10 | 0,10 | 0,11 | 0,09 |
| colorido · Adarlan · raster → sépia | 5 | 2,07 | 2,33 | 2,00 | 0,09 | 0,10 | 0,08 | 0,09 |
| sépia · Adarlan · raster → colorido | 5 | 2,45 | 2,97 | 2,40 | 0,09 | 0,10 | 0,08 | 0,08 |
| colorido · Terrasen + Adarlan · vetor → sépia | 5 | 2,12 | 2,26 | 1,94 | 0,10 | 0,12 | 0,11 | 0,10 |
| sépia · Terrasen + Adarlan · vetor → colorido | 5 | 2,45 | 2,88 | 2,30 | 0,10 | 0,12 | 0,10 | 0,10 |
| colorido · Terrasen + Adarlan · raster → sépia | 5 | 2,12 | 2,19 | 2,06 | 0,08 | 0,09 | 0,09 | 0,08 |
| sépia · Terrasen + Adarlan · raster → colorido | 5 | 2,50 | 2,65 | 2,44 | 0,09 | 0,09 | 0,08 | 0,09 |
| ref e34b710 · colorido · nenhum → sépia | 5 | 1,78 | 1,82 | 1,72 | 0,08 | 0,09 | 0,08 | 0,08 |
| ref e34b710 · sépia · nenhum → colorido | 5 | 2,27 | 2,31 | 2,21 | 0,08 | 0,09 | 0,08 | 0,08 |
| ref e34b710 · colorido · Terrasen · vetor → sépia | 5 | 1,99 | 1,99 | 1,86 | 0,10 | 0,11 | 0,10 | 0,10 |
| ref e34b710 · sépia · Terrasen · vetor → colorido | 5 | 2,29 | 2,39 | 2,19 | 0,10 | 0,11 | 0,10 | 0,11 |
| ref e34b710 · colorido · Terrasen · raster → sépia | 5 | 1,98 | 2,05 | 1,92 | 0,09 | 0,10 | 0,08 | 0,08 |
| ref e34b710 · sépia · Terrasen · raster → colorido | 5 | 2,24 | 2,32 | 2,18 | 0,08 | 0,09 | 0,08 | 0,08 |

## Primeira troca colorido → sépia, decomposta — segundos

| Etapa | nenhum | Terrasen · vetor | Terrasen · raster | Adarlan · vetor | Adarlan · raster | Terrasen + Adarlan · vetor | Terrasen + Adarlan · raster |
|---|---|---|---|---|---|---|---|
| geração do terreno (elevação) | 1,41 | 1,63 | 1,39 | 1,42 | 1,39 | 1,36 | 1,42 |
| planejamento Terrasen | 0,00 | 0,04 | 0,02 | 0,00 | 0,00 | 0,02 | 0,02 |
| observação do relevo (2 sondagens) | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| campos espaciais (Adarlan) | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| planejamento e aceitação (Adarlan) | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| renderização raster | 0,19 | 0,36 | 0,30 | 0,45 | 0,43 | 0,42 | 0,59 |
| codificação JPEG (toDataURL) | 0,15 | 0,18 | 0,17 | 0,11 | 0,16 | 0,11 | 0,17 |
| construção do SVG | 0,00 | 0,02 | 0,00 | 0,03 | 0,00 | 0,04 | 0,00 |
| inserção do SVG | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| outros síncronos do app | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| **total** | **1,82** | **2,37** | **1,96** | **2,14** | **2,05** | **2,08** | **2,27** |

## Primeira troca sépia → colorido, decomposta — segundos

| Etapa | nenhum | Terrasen · vetor | Terrasen · raster | Adarlan · vetor | Adarlan · raster | Terrasen + Adarlan · vetor | Terrasen + Adarlan · raster |
|---|---|---|---|---|---|---|---|
| geração do terreno (elevação) | 1,42 | 1,40 | 1,54 | 1,38 | 1,40 | 1,36 | 1,45 |
| planejamento Terrasen | 0,00 | 0,03 | 0,03 | 0,00 | 0,00 | 0,02 | 0,02 |
| observação do relevo (2 sondagens) | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| campos espaciais (Adarlan) | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| planejamento e aceitação (Adarlan) | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| renderização raster | 0,58 | 0,62 | 0,60 | 0,83 | 0,82 | 0,74 | 0,82 |
| codificação JPEG (toDataURL) | 0,25 | 0,15 | 0,18 | 0,12 | 0,19 | 0,12 | 0,47 |
| construção do SVG | 0,00 | 0,01 | 0,00 | 0,01 | 0,00 | 0,02 | 0,00 |
| inserção do SVG | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| outros síncronos do app | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 |
| **total** | **2,32** | **2,33** | **2,41** | **2,46** | **2,48** | **2,42** | **2,83** |

