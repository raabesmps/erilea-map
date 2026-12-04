# Adarlan · P2.2 · consolidação das folhosas e revisão das demais famílias (para avaliação visual)

**Status:** entregue para avaliação visual; **a aprovação artística é sua** (o acabamento C está escolhido como direção, sujeito à aprovação visual da usuária). Não iniciei o P3, não distribuí símbolos no mapa, não alterei o chão aprovado, não removi montanhas, não toquei em Terrasen, geografia, hidrografia, lugares, rotas ou `bordaSul`; não regenerei valores mestre, não atualizei a demo, sem merge, Adarlan desligada por padrão. **R-3 não foi consolidada** (referências ainda pendentes). Nada foi otimizado.

## Controles históricos (preservados)

| Acabamento | Situação | Garantia |
|---|---|---|
| **A** (P2) | controle histórico | hashes congelados (cor e sépia, todos os tipos) |
| **B** (P2.1) | controle histórico | hashes congelados (três folhosas) |
| **C** (P2.1) | "C atual", base da comparação | hashes congelados (três folhosas) |
| **C2** (P2.2) | **C consolidado**, o que esta etapa apresenta | não é uma quarta proposta: é o C com os ajustes pedidos |

Os hashes de B e C foram calculados **antes** de qualquer edição e conferidos depois (iguais). Selecionar C2: argumento de estilo `'C2'` do glifo.

## O que mudou (C → C2)

1. **Folhosa ampla:** idêntica ao C (teste de igualdade de hash).
2. **Folhosa alongada:** copa **12% mais alta**, **mesma largura**, **mesma borda inferior** (o tronco mantém o comprimento); acabamento, iluminação e sombra do C. Testado em 3 tamanhos × 5 variações: razão de altura entre 1,10 e 1,15, largura e base idênticas. A razão altura/largura média da copa (medida em 10 valores de `v`) é **1,27, contra 2,03 do P2** (38% menor): mais alta que o C, mas longe do cipreste.
3. **Folhosa irregular:** a massa superior agora **nasce dentro do alcance da copa principal** (distância relativa 35% menor), com **duas massas-ponte grandes** entre elas e uma **mancha de luz compartilhada** sobre a junção, o que reduz a leitura de massas independentes. A **direção** da assimetria (lado da massa superior; a massa baixa vai ao lado oposto) e a **intensidade** variam deterministicamente com `v`. **A luz não é espelhada**: toda massa de luz fica acima e à esquerda da sua copa, e os crescentes só ficam na metade esquerda/superior (testado em 10 valores de `v`). Identidade irregular e bifurcação do tronco preservadas (3 troncos e galho).
4. **Bosque colorido:** com `'C2'` usa as folhosas C2. Preservados: variações de tamanho, árvore dominante, ordem de fundo para frente e ausência de centros empilhados (a estrutura do bosque é a mesma e não depende do acabamento). Mudança só de acabamento: **uma sombra esfumada por bosque** (as árvores não somam sombras no chão).
5. **Sépia, colinas, juncos e rasteira:** **não alterados** (o sépia ignora o acabamento; um teste garante que as outras famílias ignoram `'C2'`).

**Geometria compartilhada com o sépia:** a geometria das folhosas é calculada por funções que **não recebem o modo** (`estruturaArvoreRefinada`), então a geometria final do colorido já pode ser compartilhada. A troca do sépia para ela **não foi feita**: o sépia só será consolidado depois da sua avaliação das pranchas originais (abaixo).

## Peso dos contornos nas sobreposições do bosque

[4-bosque-contornos-A-vs-C2.png](4-bosque-contornos-A-vs-C2.png) compara o bosque do P2 (A) e o C2, a 3× e no 1× real, em quatro valores de `v`. Leitura: no A, cada árvore tem halo de 2,6 px e contorno escuro, e nas sobreposições as bordas se acumulam em faixas escuras; no C2 o halo é 1,1 px e o contorno é fino, então a árvore da frente continua se separando da de trás (pista de oclusão), sem a faixa escura. Não achei necessário reduzir mais; se quiser o contorno ainda mais leve nas sobreposições, é um ajuste pontual.

## Pranchas

Todas em [`p2/p2-2/`](.), chão A + M2, semente 11, Terrasen ligada. Gerador: `node tests/adarlan/pranchas-p22.mjs`.

| # | Arquivo | Conteúdo |
|---|---|---|
| 1a | [1a-alongada-C-vs-C2.png](1a-alongada-C-vs-C2.png) | alongada: C atual × C2 (nativo, zoom máximo, estudo 6×) |
| 1b | [1b-irregular-C-vs-C2.png](1b-irregular-C-vs-C2.png) | irregular: C atual × C2, com 10 valores de `v` para ver a direção e a intensidade da assimetria |
| 2 | [2-folhosas-C2-nativo-zoom.png](2-folhosas-C2-nativo-zoom.png) | as três folhosas C2: nativo 1×, zoom máximo 2,83× e estudo 6× |
| 3 | [3-bosques-C2-estudo.png](3-bosques-C2-estudo.png), [3b-bosques-C2-sobre-chao.png](3b-bosques-C2-sobre-chao.png) | bosque A × C2 (nativo, zoom, estudo) e as 4 composições do P2 refeitas com C2 sobre o chão aprovado |
| 4 | [4-bosque-contornos-A-vs-C2.png](4-bosque-contornos-A-vs-C2.png) | peso dos contornos nas sobreposições |
| 5 | [5-comparacao-terrasen-C2.png](5-comparacao-terrasen-C2.png) | folhosas C2 e bosque ao lado da conífera aprovada de Terrasen |
| 6 | [6-colinas-juncos-rasteira-cor-sepia.png](6-colinas-juncos-rasteira-cor-sepia.png) | colinas suaves, juncos e rasteira **nos dois modos, sem alterações** |

**Pranchas originais do P2 em sépia (para a sua avaliação, ainda pendente):** [1a árvores](../1a-arvores-sepia.png), [1b bosque, colina, junco, rasteira](../1b-bosque-colina-junco-sepia.png), [3 sobre o chão S3](../3-sobre-chao-sepia.png), [4 comparação com Terrasen](../4-comparacao-terrasen-sepia.png), [5 bosques](../5-bosques-sepia.png), [6 legibilidade](../6-legibilidade-sepia.png).

## Contagem de caminhos SVG (diagnóstico; nada foi otimizado)

Caminhos = elementos `<path>` gravados pelo gravador; tamanho 9; 20 valores de `v` (média). Dados completos: [contagem-caminhos.json](contagem-caminhos.json).

| Glifo | A cor | A sépia | B cor | C cor | **C2 cor** |
|---|---|---|---|---|---|
| folhosa ampla | 21 | 32 | 28 | 36 | **36** |
| folhosa alongada | 24 | 37 | 39 | 48 | **48** |
| folhosa irregular | 29 | 44 | 39 | 47 | **53** |
| bosque (tamanho 8) | 120 (63 a 169) | 180 (93 a 255) | n/a | n/a | **210 (106 a 295)** |
| colina suave | 8 | 20 | n/a | n/a | 8 (sem mudança) |
| junco | 19 | 19 | n/a | n/a | 19 (sem mudança) |
| rasteira | 32 | 32 | n/a | n/a | 32 (sem mudança) |
| *referência: conífera de Terrasen (A, cor)* | 16 | | | | |
| *referência: montanha de Terrasen (A, cor)* | 6 | | | | |

Composições das 4 cenas (9, 7, 9 e 9 glifos): A cor 536 / 279 / 278 / 200 caminhos; **C2 cor 870 / 453 / 413 / 297**; A sépia 761 / 395 / 394 / 271. Bosques isolados (tamanho 8, `v` 0,12 / 0,31 / 0,52 / 0,74 / 0,9): A 155 / 81 / 99 / 69 / 117; **C2 274 / 144 / 166 / 118 / 199**.

**Leitura:** o C2 custa cerca de **1,7× os caminhos do A** (e o bosque C2, cerca de 200, é uns 13× uma conífera). É um dado para o orçamento do R10 e para a revisão de desempenho **antes da distribuição (P3)**: o mapa terá centenas de árvores. Nenhuma decisão foi tomada a partir disso.

## Testes (22 no arquivo de glifos)

Hashes de A, B e C congelados; C2 ampla = C; alongada C2 (12% de altura, mesma largura e base); irregular C2 (integração, lados e intensidade variáveis, luz nunca espelhada, tronco bifurcado, pontes e mancha de luz); bosque C2 (usa as folhosas refinadas, determinístico, A e sépia intactos); colina, junco e rasteira ignoram o acabamento; todos graváveis em SVG e determinísticos.

## O que olhar

- **Irregular:** a massa superior agora parece parte da copa; em alguns valores de `v` ela virou uma "calota" sobre a principal. Posso suavizar mais a junção ou voltar parte da separação.
- **Alongada:** mais alta que o C, mas ainda arredondada (não é cipreste).
- **Bosque C2:** contornos mais leves nas sobreposições; sombra única.
- **Custo de caminhos** da tabela acima.

## Pendências

Aprovação artística do C2; avaliação do sépia (as pranchas originais acima) antes de consolidá-lo; avaliação de colinas, juncos e rasteira (prancha 6) antes de alterá-los; **R-3**.
