# Adarlan · P1 · identidade do chão (para avaliação visual)

**Status:** **P1 aprovado técnica e artisticamente (2026-12-04)**. Protótipo **desligado por padrão**, só acessível pelo parâmetro experimental `?adarlan=`. Sem glifos novos neste protótipo, sem distribuição espacial, sem ecótono, sem remoção de montanhas, sem otimizações; demo não atualizada; sem merge.

## Decisão de 2026-12-04 (responsável pelo projeto)

| Modo | Escolha | `?adarlan=` | Justificativa registrada |
|---|---|---|---|
| Colorido | **paleta A + textura M2** (manchas orgânicas de vegetação e campos abertos naturais) | `A2` | chão distinto dos vizinhos (ΔE ≈ 10 a 12 contra 3,7 a 5,2 antes); a M2 é a de maior variação de dispersão sem divisões, sem leitura de parcelas e sem grade; dá a direção de **planícies naturais temperadas, com vegetação irregular, áreas abertas intencionais e identidade própria** |
| Sépia | **textura S3** (relevo natural e traços delicados) | `A3` (a paleta não age no sépia) | traços finos de tinta sépia, no idioma do pergaminho, sem alterar o tom médio |

**Alternativas estudadas e mantidas documentadas** (não implementadas como padrão): paletas **B** e **C**; texturas **M1** e **M3**; **S1** e **S2**. **Não retomar a hipótese de predominância agrícola.** Não haverá nova etapa de refinamento exclusivo do chão: a intensidade da M2 e dos traços da S3 será **reavaliada quando os novos glifos estiverem presentes** (P2/P3).

## Rastreabilidade das métricas e das pranchas

`metricas-p1.json` foi gerada em 2026-11-27 (21:31, hora local) com o `HEAD` em `cd7dd41` **mais as alterações de P1 ainda não commitadas** (o campo `commit` do arquivo original aponta `cd7dd41` por isso; `cd7dd41` só tinha documentação). O código do P1 entrou em `3ff684f` e as pranchas em `e99271a`.

Verificação feita em 2026-12-04: nenhum arquivo de `src/`, `scripts/` ou de configuração foi modificado depois da geração (só `tests/navegador/integracao.pw.ts`, que não participa da renderização, e `src/` é idêntico entre `3ff684f` e `e99271a`). Como prova direta, o gerador foi **reexecutado em `e99271a`**: as **18 imagens ficaram idênticas byte a byte** às commitadas e as métricas mudaram **apenas** em `geradoEm` e `commit` (agora `e99271a`). Conclusão: **nenhuma renderização relevante mudou entre `cd7dd41` e `e99271a`; nenhuma prancha ou métrica precisou ser refeita**, e os valores mestre não foram tocados.

## Como ver no app

`?adarlan=<paleta><textura>[s]`, por exemplo `/?livro=7&terrasen=AB&adarlan=A2` (colorido) ou `&estilo=classico` (sépia).

| Parte | Valores | O que é |
|---|---|---|
| paleta | `A`, `B`, `C` | as três candidatas do plano (A provisória; B e C alternativas). **No sépia a paleta não age** (verificado: A2 e C2 são idênticos pixel a pixel) |
| textura | `0` | só a paleta, sem textura |
| | `1` | **M1**: lavagens naturais suaves, sem divisões |
| | `2` | **M2**: manchas orgânicas de vegetação (mais escuras, levemente salpicadas) e áreas abertas naturais (mais claras) |
| | `3` | **M3**: variação natural do relevo (luz de noroeste), lavagem leve e **traços delicados** (tufos de capim e arcos curtos de contorno, agrupados por ruído) |
| sufixo `s` | opcional | **só no colorido**: oculta os símbolos padrão onde o peso de Adarlan > 0,5, para julgar o chão sozinho. No sépia não remove nada (as montanhas padrão ficam, decisão 2 da revisão) |

No sépia, as texturas 1, 2 e 3 são as propostas **S1, S2 e S3**, equivalentes de M1, M2 e M3 na linguagem do pergaminho (tons de papel e de sépia, tinta sépia nos traços).

## Pranchas

Todas com semente 11, geo v3, hidrografia alta, **Terrasen ligada como aprovada** (A no colorido, B no sépia), 2400 × 1680; só o parâmetro de Adarlan muda. Geradas por `node tests/adarlan/pranchas-p1.mjs`.

| # | Arquivo | Conteúdo |
|---|---|---|
| 1 | [1-prancha-cor-9-combinacoes.jpg](1-prancha-cor-9-combinacoes.jpg) | as **9 combinações** (A, B, C × M1, M2, M3), mais "só a paleta" e o mapa atual; mesmo enquadramento e escala (55%) |
| 2 | [2-prancha-cor-sem-simbolos-padrao.jpg](2-prancha-cor-sem-simbolos-padrao.jpg) | as mesmas 12 variantes **sem os símbolos padrão** na pegada |
| 3 | `3-recorte-cor-*.png` | recortes a **100%**: [transição norte](3-recorte-cor-transicao-norte.png), [áreas abertas perto de Rifthold](3-recorte-cor-rifthold.png), [borda oeste (Carvalhal)](3-recorte-cor-borda-oeste.png), [borda sul (Melisande e Eyllwe)](3-recorte-cor-borda-sul.png) |
| 4 | [4-visao-geral-cor-antes-depois.jpg](4-visao-geral-cor-antes-depois.jpg) | mapa inteiro, antes e as 9 combinações |
| 5 | [5-diferencas-cor.png](5-diferencas-cor.png) | **mapa de diferenças** (união das 12 variantes), com o interior protegido de Terrasen e o alcance permitido |
| 6 | [6-prancha-sepia.jpg](6-prancha-sepia.jpg) | sépia: mapa atual, **S1, S2, S3** |
| 7 | [7-visao-geral-sepia-antes-depois.jpg](7-visao-geral-sepia-antes-depois.jpg) | mapa inteiro no sépia, antes e depois |
| 8 | `8-recorte-sepia-*.png` | os mesmos quatro recortes a 100% no sépia |
| 9 | [9-diferencas-sepia.png](9-diferencas-sepia.png) | mapa de diferenças do sépia |
| — | [metricas-p1.json](metricas-p1.json) | números brutos (alcance de cada variante, cor média, mediana, dispersão, ΔE) |

## R4: alcance dos pixels (teste automatizado, no portão)

`tests/navegador/adarlan-r4.pw.ts`, pixel a pixel no buffer inteiro, contra o mesmo render com Adarlan **desligada**.

**Definições** (`tests/navegador/adarlan-geometria.ts`, escritas a partir da definição do campo de cor, independentemente do código do chão): distância `d` a uma zona medida no ponto **deformado** pelo mesmo ruído do campo de cor, no centro de cada pixel.
- **Interior protegido de Terrasen:** `d ≤ 1` para alguma zona `r03-*`.
- **Alcance permitido de Adarlan:** `d ≤ 1,6` para alguma zona `r05-*`.

| Casos | Pixels alterados | No interior de Terrasen | Fora do alcance | Maior `d` de Adarlan alterado | Menor `d` de Terrasen alterado |
|---|---|---|---|---|---|
| colorido, sem Terrasen: 9 combinações + A0, C0, B2s | 228 mil a 233 mil | **0** | **0** | 1,23 | 1,016 |
| colorido, com Terrasen AB: A1, B2, C3, A0, C3s | 228 mil a 233 mil | **0** | **0** | 1,23 | 1,016 |
| sépia, sem e com Terrasen: S1, S2, S3 | 102 mil a 165 mil | **0** | **0** | 1,18 | 1,023 |
| sépia: paleta A2 × C2; A3 × A3s | — | — | — | idênticos (0 px) | — |

**Plano × pixels:** R1/R2 provam que o **plano** de Terrasen não muda (testado também com Adarlan ativa: 151 símbolos, hash `8a7cb845`); **R4** prova que os **pixels** do interior protegido não mudam. São garantias distintas.

**Por que o chão não usa a sobreposição de zona:** o campo de cor mistura as zonas até `d < 1,25`, e a elipse de `r05-adarlan` entra no interior de `r03-terrasen`. Trocar a cor da zona mudaria pixels dentro de Terrasen. O chão é repintado num passo próprio que reproduz exatamente a mudança da sobreposição, multiplicada por uma **máscara de proteção** (0 onde `d_Terrasen ≤ 1`, subindo até 1 em `d = 1,12`). Só a cor da **copa** dos símbolos padrão de Adarlan usa a sobreposição de zona. O R4 mostra que a proteção funciona: nenhum pixel alterado tem `d_Terrasen ≤ 1`.

**Gerador aleatório compartilhado:** o chão usa só o hash próprio (`h2`) e o ruído do mapa, por construção. O R4 é uma **evidência indireta** da preservação do gerador compartilhado, **não uma prova isolada** de que ele não é consumido: se algum passo o consumisse de modo a deslocar os símbolos padrão do resto do mapa, esses símbolos apareceriam como pixels fora do alcance declarado, e o R4 acusou **0**. Um consumo que não alterasse nenhum pixel (por exemplo, depois do último desenho que usa o gerador) **não seria detectado** pelo R4. A garantia vem da combinação: construção (só `h2` e ruído do mapa), o R4 e os testes unitários de determinismo.

**R4 no portão:** `tests/navegador/adarlan-r4.pw.ts` (4 testes) continua na etapa `navegador` do portão e foi preservado sem alterações.

## Métricas de cor (colorido, chão sem os símbolos padrão)

Cor média **renderizada** na pegada de Adarlan (pixels de terra cuja zona dominante do campo é de Adarlan, um a cada 2 px em x e y, 35.668 amostras), dispersão em Lab e ΔE76 contra a cor média renderizada de cada vizinho, no mesmo render (os vizinhos incluem os próprios símbolos).

| Variante | Média | Desvio L* / a* / b* | ΔE Melisande | ΔE Eyllwe | ΔE padrão (vizinhança) | ΔE Carvalhal | ΔE Terrasen |
|---|---|---|---|---|---|---|---|
| **atual** (com símbolos) | `#878E57` | 5,6 / 2,0 / 5,4 | 3,7 | 4,8 | 5,2 | 19,9 | 26,8 |
| A · só paleta | `#8D8C48` | 3,7 / 1,7 / 5,3 | 11,3 | 12,0 | 11,9 | 24,5 | 33,4 |
| A · M1 | `#8B8A47` | 3,3 / 1,6 / 5,0 | 11,0 | 11,6 | 11,5 | 23,7 | 32,6 |
| A · M2 | `#8C8C4A` | 3,9 / 2,4 / 5,4 | 10,1 | 10,8 | 10,7 | 23,5 | 32,3 |
| A · M3 | `#8E8D4B` | 3,4 / 1,5 / 5,0 | 10,3 | 11,1 | 10,3 | 23,9 | 32,6 |
| B · só paleta | `#8A8D4C` | 3,8 / 1,2 / 4,9 | 8,8 | 9,5 | 9,9 | 23,0 | 31,5 |
| B · M1 | `#888C4C` | 3,5 / 1,2 / 4,7 | 8,2 | 8,8 | 9,4 | 22,2 | 30,7 |
| B · M2 | `#8A8D4E` | 4,1 / 1,7 / 4,9 | 8,0 | 8,7 | 8,9 | 22,3 | 30,6 |
| B · M3 | `#8C8F4F` | 3,6 / 1,1 / 4,7 | 8,3 | 9,1 | 9,4 | 22,5 | 31,4 |
| C · só paleta | `#938F4D` | 4,0 / 1,4 / 5,1 | 11,2 | 12,2 | 10,6 | 24,8 | 33,5 |
| C · M1 | `#928E4D` | 3,7 / 1,3 / 4,9 | 10,9 | 11,9 | 10,6 | 24,2 | 32,9 |
| C · M2 | `#93904F` | 4,3 / 1,9 / 5,2 | 10,5 | 11,6 | 10,5 | 24,5 | 33,0 |
| C · M3 | `#959150` | 3,7 / 1,2 / 4,9 | 10,8 | 12,0 | 10,5 | 24,5 | 33,4 |

Leitura dos números, **sem escolher**:
- As três paletas afastam Adarlan dos vizinhos do sul e da vizinhança "padrão", que hoje se confundem com ela (ΔE de 3,7 a 5,2). A e C ficam em torno de 10 a 12; B, em torno de 8 a 10.
- Os ΔE **renderizados** são menores que os do plano (15 a 16 para A), que foram calculados com as cores-base lisas. O render mistura as zonas nas bordas e aplica relevo, praia e o verniz quente do pergaminho, e os vizinhos são medidos com os próprios símbolos.
- As texturas pouco mudam a **cor média**; o que muda é a **dispersão**. M2 é a de maior dispersão em a* (a mancha verde da vegetação); M1 e M3 ficam perto da paleta lisa.
- A métrica é auxiliar (seção 9.3 da revisão); a decisão é visual.

**Sépia:** a cor média da pegada praticamente não muda (`#D4C095` antes; S1 `#D4C095`, S2 `#D4C096`, S3 `#D6C299`) e o ΔE com os vizinhos fica entre 0,7 e 7,5, igual ao de antes. As propostas do sépia mudam a **textura** (lavagem, manchas, traços), não o tom; no pergaminho não há cor de zona. Os números completos estão em `metricas-p1.json`.

## Limitações e observações

1. **Área aberta** (`r05-adarlan-campos`, peso 0,6): nunca é a zona dominante do campo, então não tem métrica própria (o grupo ficou vazio); ela entra na média de Adarlan. O mesmo vale para Eyllwe-ouro.
2. **Bordas oeste e sul:** a mudança de cor segue a mistura natural do campo (sem linha), mas a diferença de linguagem com o Carvalhal continua (aceita temporariamente). Veja os recortes 3 e 8.
3. **Transição norte:** não há ecótono (é o P3). O chão de Adarlan para antes do interior de Terrasen pela proteção; avalie no recorte da transição se aparece alguma emenda.
4. **Traços do M3/S3** são desenhados no raster (não no SVG) e ficam sob rios, lagos e símbolos.
5. **Símbolos padrão** continuam os antigos (árvore redonda e arco); só a cor da copa segue a paleta. Os glifos novos são o P2.
6. **Desempenho:** não medido nesta etapa (sem otimizações, como pedido). O chão de Adarlan acrescenta uma passada sobre a janela `x 0,55–1`, `y 0,12–0,70` quando ligado; com Adarlan desligada nada muda.
7. **Gerador das pranchas:** leva cerca de 3 minutos; fica fora do portão.

## Regressão

Valores mestre preservados, sem regenerar (portão completo). Com Adarlan desligada o mapa é o da referência (R3). Testes novos: `src/lib/biomas/adarlan/adarlan.test.ts` (configuração, registro, propriedade das zonas, plano de Terrasen idêntico com Adarlan ativa, substituição dos símbolos padrão por modo, determinismo da textura) e `tests/navegador/adarlan-r4.pw.ts` (R4). `tests/navegador/integracao.pw.ts` passou a verificar o registro `['terrasen', 'adarlan']` e quatro URLs de Adarlan.
