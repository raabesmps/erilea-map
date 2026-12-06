# P3.2 — Composições experimentais (D1, D2, D3)

Escrito para: a direção artística e a usuária, que vão avaliar as composições. Semente de referência 11. Adarlan continua **desligado por padrão**. Nenhuma distribuição está aprovada como definitiva; D2 é a favorita preliminar, não a escolhida.

R-1 (referência do mapa impresso) e R-3 (referências externas das folhosas) seguem **formalmente abertas**. Zero colinas novas nas três propostas. Nada aqui afirma fidelidade ao mapa impresso.

## 1. O que foi implementado

| Condição | Como foi atendida |
|---|---|
| T-1 relevo preservado | Montanhas e arcos de colina padrão não são removidos nem movidos. A substituição de símbolos padrão em Adarlan é por tipo (`substituiTipo`: só `arvore`). Sobreposições são diagnosticadas por extensão visual (seção 6). |
| T-2 diagnóstico separado | `aceitador-diagnostico.ts` reaproveita a **mesma lista de regras** (`regrasDoAceitador`) do aceitador real; não há cópia divergente. Testes: ordem dos motivos, cada recusa isolada, múltiplos motivos, limites exatos, e 4.000 candidatos com decisões, glifos e ocupação idênticos ao aceitador real. |
| T-3 alias P3 | `P3` = C2 (folhosas e bosque) + R (colina, junco, rasteira), nos dois modos. Controles A, B, C, C2, R intactos (teste: P3 grava SVG idêntico a C2/R e diferente de A). |
| T-4 densidades | `ajustarDensidade` trata zero, negativo, NaN, Infinity e 1e30 explicitamente. Alvos são metas: sem candidatos válidos, o déficit é registrado e nada é forçado nem relaxado (testes com região de colina minúscula e fora da pegada). |
| T-5 sementes e ordem | Todas ≥ 500 e distintas, cada uma com finalidade documentada no código (500–504, 510–512, 521, 530, 600–604, 610–612, 614–615). Terrasen é o primeiro bioma; ordem de colocação bosques → isoladas → rasteiras → juncos. |
| T-6 plano compartilhado | Um plano por terreno/ocupação, em cache. Trocar de modo reocupa a grade a partir do plano guardado, sem replanejar (teste: 1 planejamento executado, plano `toBe` idêntico, ocupação idêntica). |
| Terrasen | Invariante: hash mestre real `8a7cb845` verificado com Adarlan ligado em qualquer ordem pedida. `mestre.json › atualizacoes` continua vazio. |

### D3, borda norte
Atenuação original `sm(0,30; 0,65; w)` → refinada `sm(0,20; 1,00; w)^1,5`. O fator na faixa de peso 0,5 cai de 0,61 para 0,18; a transição é contínua e monotônica (teste), sem corte em 0,5. A influência do riacho aprovado e a pegada de Terrasen ficam como antes; `bordaSul` não foi tocada. Comparação localizada: prancha 7.

## 2. Contagens: alvo × realizado

Todos os alvos foram atingidos, déficit 0 em todas as camadas, nas três propostas (e na variante D3 original, `D3o`, usada só na comparação).

| Proposta | Bosques | Isoladas | Rasteiras | Juncos | Glifos | Árvores efetivas |
|---|---|---|---|---|---|---|
| D1 | 4/4 | 36/36 | 14/14 | 3/3 | 57 | 52 |
| D2 | 10/10 | 50/50 | 22/22 | 6/6 | 88 | 92 |
| D3 | 6/6 | 26/26 | 14/14 | 10/10 | 56 | 48 |

Recusas (primeiro motivo) são quase todas `espacamento`, com raras `terra`, `lugar`, `agua`. Detalhe por camada em `composicoes.json`.

## 3. Métricas reais por modo

Orçamento provisório R10: 30.000 caminhos e 4 MiB por modo. Terrasen: colorido 2.020 caminhos / 243,0 KiB; sépia 1.738 / 242,0 KiB. O custo é de **rasterização do SVG**, não limite superior comprovado do DOM vivo.

| Proposta | Modo | Caminhos Adarlan | KiB Adarlan | Total caminhos | Total KiB | % caminhos | % bytes |
|---|---|---|---|---|---|---|---|
| D1 | cor | 2.831 | 640,1 | 4.851 | 883,1 | 16,2 | 21,6 |
| D1 | sépia | 3.386 | 725,7 | 5.124 | 967,7 | 17,1 | 23,6 |
| D2 | cor | 4.869 | 1.107,3 | 6.889 | 1.350,4 | 23,0 | 33,0 |
| D2 | sépia | 5.712 | 1.217,0 | 7.450 | 1.459,0 | 24,8 | 35,6 |
| D3 | cor | 2.690 | 595,7 | 4.710 | 838,7 | 15,7 | 20,5 |
| D3 | sépia | 3.111 | 652,4 | 4.849 | 894,4 | 16,2 | 21,8 |

Distribuição espacial (colorido; sépia idêntico, plano compartilhado):

| | Copas/10⁴ px² NO / NE / SO / SE | Restrito | Coberto | Aberto natural | Maior vazio natural (diâm.) | Clark–Evans | Variância/média | CV tamanho |
|---|---|---|---|---|---|---|---|---|
| D1 | 3,58 / 4,35 / 2,29 / 1,73 | 22,1% | 42,8% | 35,1% | 97 px | 1,34 | 0,75 | 0,20 |
| D2 | 8,27 / 9,66 / 4,17 / 1,29 | 22,1% | 52,9% | 25,0% | 60 px | 1,26 | 1,19 | 0,20 |
| D3 | 5,59 / 1,93 / 3,34 / 1,29 | 22,1% | 34,3% | 43,6% | 101 px | 1,02 | 1,19 | 0,18 |

"Restrito" = vazio por regra obrigatória (água, lugar, rota, pegada de Terrasen, via regras reais). "Aberto natural" = plantável sem copa a menos de 30 px. Prancha 8.

## 4. Projeção do P3.1 × medido

| | Caminhos Adarlan (proj. → medido) | KiB Adarlan (proj. → medido) |
|---|---|---|
| D1 cor | 3.076 → 2.831 (−8,0%) | 599,1 → 640,1 (+6,8%) |
| D2 cor | 5.349 → 4.869 (−9,0%) | 1.048,5 → 1.107,3 (+5,6%) |
| D3 cor | 3.190 → 2.690 (−15,7%) | 618,7 → 595,7 (−3,7%) |
| D1 sépia | 3.652 → 3.386 (−7,3%) | 682,8 → 725,7 (+6,3%) |
| D2 sépia | 6.218 → 5.712 (−8,1%) | 1.157,1 → 1.217,0 (+5,2%) |
| D3 sépia | 3.655 → 3.111 (−14,9%) | 675,3 → 652,4 (−3,4%) |

A projeção ficou dentro de ±16%. O D3 tem menos árvores efetivas que o previsto (48 contra 53) pela atenuação refinada, e portanto menos caminhos.

## 5. Observações sobre as três perguntas artísticas

Estas são leituras minhas das pranchas, para a avaliação visual, não aprovação.

- **D1 nas escalas reduzidas (prancha 5b):** a 0,5× as copas ainda se leem como bosquetes ao longo do vale. A 0,35× e 0,25× viram pontos verdes sobre o amarelo; a planície continua com um centro aberto legível, mas o interesse vem quase só dos grupos do sul e do oeste. Há pouca variação interna: Clark–Evans 1,34 (mais regular que aleatório).
- **D2 clareiras (pranchas 2 e 9):** as clareiras têm contorno elíptico com oscilação, e na composição a borda não aparece como círculo. Na prancha 9 desenhei só a elipse nominal tracejada, **sem a oscilação**; ela serve para localizar as clareiras, não mostra o contorno real. O risco que vejo é outro: a densidade (52,9% coberto, vazios naturais de no máximo 60 px) deixa o norte e o centro muito "florestais" e se afasta da planície aberta do P1. Vale avaliar se isso compromete a identidade temperada.
- **D3 corredores (pranchas 4 e 7):** as copas seguem o riacho e a baía, mas em aglomerados separados por lacunas (sementes 530), sem fita contínua. A borda norte agora some de forma gradual; a comparação mostra a densidade caindo antes que na versão original. O NE ficou quase vazio (1,93), por consequência da atenuação, o que pode ser lido como planície aberta ou como falta de vegetação junto ao mar.

## 6. Sobreposição com o relevo padrão preservado

Pares glifo novo × símbolo de relevo, por extensão visual (caixa do glifo gravado × caixa analítica do relevo) e, para comparação, por centro:

| | Pares por extensão | Pares por centro | Glifos afetados (cor) |
|---|---|---|---|
| D1 cor / sépia | 10 / 38 | 7 / 18 | 9 / 21 |
| D2 cor / sépia | 33 / 62 | 17 / 26 | 26 / 26 |
| D3 cor / sépia | 19 / 21 | 10 / 10 | 15 / 10 |

Sobreposições são quase todas com arcos de colina (na pegada: 0 montanhas, 24 arcos). Como a caixa do glifo é conservadora, "por extensão" superestima o contato visual real; as maiores são de 100–200 px², até 30% da área do glifo. **O relevo não foi removido nem movido**, como exigido. Isso é um diagnóstico para a avaliação, e nenhum ajuste foi feito. D2 é a que mais toca o relevo, em especial no sépia (62 pares por extensão).

## 7. Índice das pranchas

Cada uma em `cor` e `sepia` (exceto a 8, só no colorido por ser a mesma máscara).

1. `1-mapa-completo-{d1,d2,d3,desligado}-*`: mapa completo.
2. `2-comparacao-recorte-*`: Adarlan, D1 × D2 × D3 e desligado, mesmo enquadramento, escala e semente.
3. `3-transicao-terrasen-adarlan-*`
4. `4-regioes-proximas-aos-rios-*`
5. `5-escalas-{d1,d2,d3}-*` (2,83×, 1×, 0,5×, 0,35×, 0,25×) e `5b-escalas-reduzidas-comparacao-*`
6. `6-sobreposicoes-com-o-relevo-*`
7. `7-d3-atenuacao-original-x-refinada-*`
8. `8-solo-livre-natural-x-restricao.jpg`
9. `9-d2-clareiras-*`

Dados completos: `composicoes.json`. Gerador: `tests/adarlan/composicoes-p32.mjs` (porta 5200).

## 8. Fora do escopo desta etapa

Nenhuma otimização, nenhum P4, demo não atualizada, sem merge, valores mestre não regenerados, R-1 e R-3 abertas.
