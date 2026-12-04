# Adarlan · P2 · novos glifos (para avaliação visual)

**Status:** folhas de estudo entregues para avaliação. **Nenhuma proposta foi escolhida.** Os glifos **não estão no mapa**: não há distribuição, ecótono nem corredores fluviais (P3 não iniciado); o plano de Adarlan continua com 0 símbolos; as montanhas padrão ficam; geografia, hidrografia, lugares, rotas, `bordaSul`, Terrasen e valores mestre intocados; sem otimizações; demo não atualizada; sem merge; Adarlan **desligada por padrão**.

**R-3 (referências de estilo de folhosas) continua pendente.** Os desenhos abaixo são **propostas de partida**, feitas sem referência externa e sem copiar arte oficial; **não devem ser consolidados** antes de você me enviar R-3 (uma referência para a cor, uma para a gravura do sépia). Peço que as envie junto com a avaliação.

## O que existe

Código: [glifos-adarlan.ts](../../../../src/lib/biomas/adarlan/glifos-adarlan.ts). Os tipos são registrados no registro de glifos **só pelo gerador das folhas** (`registrarGlifosAdarlan`); a aplicação não chama essa função, então nada muda no mapa.

| Tipo | Proposta | Variação interna (`v` determinístico, tamanho) |
|---|---|---|
| `folhosa-ampla` | copa larga e baixa, 1 copa principal e 0 a 2 massas laterais | largura, altura, altura do tronco, inclinação, nº de lóbulos (8 a 12), presença das massas laterais |
| `folhosa-alongada` | copa ovalada e vertical, tufo no topo | largura, altura, inclinação, massa baixa, tufo |
| `folhosa-irregular` | 3 a 4 massas desiguais, tronco bifurcado com os galhos visíveis entre elas | posição e tamanho de cada massa, presença da lasca no topo |
| `bosque` | grupo de 2 a 6 folhosas das três famílias, uma dominante, sombra comum no solo | quantidade, posições, tamanhos (0,5 a 1,0 do dominante), famílias |
| `colina-suave` | 2 a 3 domos baixos e largos, flanco sombreado à direita, só a crista é contornada; **estudo de glifo, sem localização canônica** | larguras, alturas, deslocamento do topo |
| `junco` | 5 a 9 hastes curvas, algumas com espiga | hastes, inclinações, alturas, espigas |
| `rasteira` | 3 a 5 moitas baixas e algumas lâminas de capim | posição, tamanho |

**Colorido:** volume discreto em **quatro tons em degraus** (sombra, meio, luz, brilho; copa `#244E2D` da paleta A como âncora), luz **da esquerda** como em Terrasen, contorno lobulado de folha (não esferas), manchas de brilho e de sombra pequenas, sombra no solo. **Sépia:** a **mesma geometria**, em tons de papel e sépia, mais **hachuras controladas** (4 a 5 traços curtos no flanco de sombra de cada copa; nas colinas, hachuras no crescente de sombra). Os dois modos representam a mesma estrutura botânica.

## Como foram feitos (restrições técnicas)

- Só operações do gravador SVG: `save/restore/translate/rotate`, `beginPath/moveTo/lineTo/quadraticCurveTo/closePath`, `fill/stroke`, cores e espessuras. **Sem** `arc`, `ellipse`, `scale`, `clip` ou gradiente (o gravador lança erro nelas). Os testes gravam todos os tipos nos dois modos.
- Mesmo código para o raster e para a camada vetorial: **as folhas de zoom usam o SVG gerado pelo próprio gravador**, rasterizado depois, de modo que "compatível com o gravador" foi exercitado de verdade.
- Determinístico (hash por seno a partir de `g.v`), sem o gerador aleatório compartilhado.
- Testes ([glifos-adarlan.test.ts](../../../../src/lib/biomas/adarlan/glifos-adarlan.test.ts), 10): gravável nos dois modos; determinismo; **toda a geometria do colorido existe no sépia** e o sépia só **acrescenta traços** (mesmo número de massas); o `v` varia a silhueta; as três silhuetas são distintas; bosque sem centros empilhados, sem simetria especular, em ordem de fundo para frente; colina baixa e larga; juncos 5 a 9; registrar não altera os glifos de Terrasen.

## Folhas (todas em [`p2/`](.))

Chão: o aprovado no P1 (colorido **A + M2**, `?adarlan=A2s`; sépia **S3**, `?adarlan=A3`), semente 11, Terrasen ligada (A cor, B sépia). Zoom máximo do mapa = 2^1,5 ≈ **2,83×**. Geradas por `node tests/adarlan/pranchas-p2.mjs`.

| # | Arquivo | Conteúdo |
|---|---|---|
| 1 | `1a-arvores-cor.png`, `1a-arvores-sepia.png` | as **três silhuetas de folhosa**, cada uma: **nativo 1×** (5 variações × 3 tamanhos), **zoom máximo 2,83×** (5 variações, SVG) e **estudo 6×** (3 variações, SVG) |
| 1 | `1b-bosque-colina-junco-cor.png`, `1b-...-sepia.png` | o mesmo para bosque, colina suave, juncos e vegetação rasteira |
| 3 | `3-sobre-chao-cor.png`, `3-sobre-chao-sepia.png` | glifos sobre o **chão aprovado**: nativo 1×, só o chão ampliado, zoom máximo na camada raster (suaviza) e na camada vetorial (nítida) |
| 4 | `4-comparacao-terrasen-cor.png`, `4-...-sepia.png` | **lado a lado com os glifos aprovados de Terrasen** (conífera A/B, colina de rocha), mesma escala, 1× e zoom máximo; grupo de coníferas × bosque |
| 5 | `5-bosques-cor.png`, `5-bosques-sepia.png` | **4 composições experimentais** (bosques de tamanhos diferentes; um dominante; colinas, juncos e bosque; folhosas esparsas), 1× e zoom máximo, sem inserção no mapa |
| 6 | `6-legibilidade-cor.png`, `6-legibilidade-sepia.png` | **legibilidade reduzida**: 1×, 0,75×, 0,5×, 0,35×, 0,25× (o mínimo do mapa, zoom −2), com ampliação 4× sem suavização para inspeção, ao lado de uma cena de coníferas de Terrasen |

(O número 2 da sua lista, "escala nativa e zoom máximo", está dentro da folha 1.)

## O que olhar (sem recomendação de escolha)

- **Silhuetas:** ampla (massa larga), alongada (vertical) e irregular (massas desiguais, tronco bifurcado) são claramente distintas entre si; no 1× a irregular lê como "touceira de massas" e a alongada como "ponto vertical".
- **Coerência com Terrasen:** mesma direção de luz, mesmo halo escuro de 2,6 px e contorno fino; as folhosas são mais claras e quentes (verdes) e mais **largas** do que as coníferas (que são triângulos). A colina suave é de outro idioma que a colina de rocha de Terrasen (domo sem aresta).
- **Legibilidade reduzida:** a 0,5× as folhosas e os bosques ainda se leem como manchas verdes; a 0,25× viram pontos, como as coníferas. Juncos e rasteiras somem abaixo de 0,5×.
- **Sépia:** a hachura aparece no zoom e se perde no 1×; vale decidir se o 1× precisa de mais contraste.

## Limitações e observações

- **R-3 pendente:** nenhum desenho está consolidado; a linguagem pode mudar com as suas referências.
- A **colina suave no sépia** tem preenchimento quase igual ao papel: no 1× lê-se só a crista. A rasteira é muito pequena no 1× (propositalmente).
- Nas folhas sobre o chão **no sépia**, os **símbolos padrão atuais do mapa** (árvores redondas e montanhas) aparecem por baixo e podem encostar nos glifos novos: eles não foram removidos (decisão 2) e as posições dos glifos nas folhas são à mão, só para leitura.
- O halo escuro (colorido) pode parecer pesado nas copas sobrepostas; é a mesma espessura do halo de Terrasen, para a comparação ser justa.
- **Não medido:** caminhos SVG por glifo, tamanho do SVG e desempenho (R10 e a revisão de desempenho vêm depois da distribuição).
- O bosque tem 2 a 6 árvores por construção (o sorteio de posições rejeita centros empilhados; em raros casos sobram 2).

## Regressão

Gate completo (`npm run publicar`, PowerShell) com o teste **R4 preservado** (`tests/navegador/adarlan-r4.pw.ts`); valores mestre inalterados (`mestre.json › atualizacoes` vazio). Logs em `.portao/logs/` (resumo na entrega).
