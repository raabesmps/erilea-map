# Adarlan · P2.1 · refinamento artístico das folhosas (para avaliação visual)

**Status:** três acabamentos comparativos entregues; **nenhum escolhido**. Só as três folhosas (ampla, alongada, irregular), **só no colorido**. A avaliação do sépia e das demais famílias (bosque, colina suave, juncos, rasteira) **continua pendente** e elas não foram alteradas. **R-3 não foi consolidada** (aguardando as referências visuais). Não iniciei o P3, não distribuí símbolos, não alterei o chão aprovado nem Terrasen, não regenerei valores mestre, não atualizei a demo, sem merge, Adarlan desligada por padrão. As folhas originais do P2 continuam intactas em [`../`](..).

## Os três acabamentos

Selecionados pelo argumento de estilo do glifo (`'A'`, `'B'`, `'C'`), em [glifos-adarlan.ts](../../../../../src/lib/biomas/adarlan/glifos-adarlan.ts). Mesmas famílias, mesmo `v`, mesma paleta A, mesma direção de luz (esquerda).

| | A · controle | B · refinamento moderado | C · ilustração cartográfica manual |
|---|---|---|---|
| Halo | 2,6 px, escuro (alfa 0,6) | 1,7 px, alfa 0,38 | 1,1 px, alfa 0,26 |
| Contorno | traço escuro por massa (1 px) | **um** contorno fino da silhueta unida (1,5 px) | contorno mais fino (1,2 px, alfa 0,55) **+ acento de tinta só no lado da sombra**, como uma pena que pressiona mais longe da luz |
| Iluminação | pontos de brilho arredondados | **massas orgânicas em crescente**, seguindo o contorno da copa, no lado iluminado (2 na copa principal) | as mesmas massas, **4 na principal e 1 a 2 nas outras**, em tom translúcido |
| Sombras escuras internas | "buracos" escuros | removidas (o volume vem dos degraus de tom e dos crescentes) | removidas |
| Integração das massas | cada massa com contorno próprio | **massas-ponte** entre as copas e sem costuras internas de contorno | idem |
| Troncos | traço de espessura constante | **tronco afilado**, curvatura variável com `v`, 1 a 2 **galhos** visíveis | idem + alargamento na raiz e **lado do tronco sombreado** |
| Sombra no chão | alfa 0,24 | alfa 0,15, menor | duas camadas esfumadas (0,07 e 0,11) |
| Copa alongada | razão altura/largura ≈ 2,0 a 2,4 | **menos estreita** (≈ 1,3 a 1,9): copa ovada, base mais pesada, lóbulo lateral que quebra a coluna | idem, um pouco mais larga |

O acabamento **A é exatamente o desenho do P2**: hashes congelados no teste (cor e sépia, 3 tamanhos × 5 variações) provam que nada mudou nele. **No sépia, B e C são ignorados** (o teste garante que o resultado é idêntico ao A).

## Restrições cumpridas

- Mesmo gravador SVG: só `moveTo/lineTo/quadraticCurveTo/closePath/fill/stroke` e transformações; as folhas de zoom usam o SVG do gravador.
- Determinístico (hash de `v`), sem o gerador aleatório compartilhado.
- Sem complexidade que desapareça no 1×: os detalhes finos (galhos, acento de tinta, crescentes) são o que muda de A para B e C, e a silhueta, o tom e a massa continuam legíveis no nativo; os detalhes de menos de 1 px somem no 1× e só aparecem no zoom, como é natural.
- Testes (6 novos, 16 no arquivo): hashes de A; B e C graváveis, determinísticos e variando com `v`; sépia ignora o acabamento; halo mais leve em B e C; alongada menos estreita (razão média < 85% da de A); troncos e galhos variam com `v` e a irregular tem pontes entre as massas.

## Folhas (todas em [`p2/p2-1/`](.))

Chão aprovado A + M2 (colorido), semente 11, Terrasen ligada. Gerador: `node tests/adarlan/pranchas-p21.mjs`.

| # | Arquivo | Conteúdo |
|---|---|---|
| 1a | `1a-ampla-ABC.png` | copa ampla: A, B e C, cada uma com nativo 1× (5 variações × 3 tamanhos), zoom máximo 2,83× e estudo 6× |
| 1b | `1b-alongada-ABC.png` | o mesmo para a copa alongada |
| 1c | `1c-irregular-ABC.png` | o mesmo para a copa irregular |
| 2 | `2-sobre-chao-ABC.png` | a mesma cena de 10 árvores sobre o chão aprovado em A, B e C, 1× e zoom máximo |
| 3 | `3-comparacao-terrasen-ABC.png` | A, B e C ao lado da conífera aprovada de Terrasen |
| 4 | `4-legibilidade-ABC.png` | a mesma cena de 1× a 0,25×, em A, B e C |

## O que olhar

- **B × C:** C tem o halo mais fino, a sombra esfumada e o acento de tinta; B é mais próximo do P2 e mais "limpo". A diferença entre eles é deliberadamente moderada.
- **Alongada:** deixou de ser cipreste, mas em B e C ficou **mais arredondada**; se a leitura de "copa alongada" se perdeu, posso aumentar a altura sem voltar ao cipreste.
- **Irregular:** as massas se leem como uma copa só, com a bifurcação do tronco no lugar dos contornos internos.
- **Nativo:** B e C leem-se como manchas verdes com tronco, como A; o ganho é na suavidade do contorno e da sombra.

## Limitações

- Só colorido; sépia e as outras famílias não foram tocadas.
- Os brilhos em crescente são sutis no 1× (de propósito, para não voltarem a parecer superfície brilhante).
- Bosque ainda usa o desenho A das árvores; se B ou C for escolhido, o bosque precisa ser refeito com o acabamento.
- Sem medição de caminhos SVG ou desempenho nesta etapa.
