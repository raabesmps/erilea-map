# Adarlan · P3.1 · planejamento da distribuição procedural (para aprovação)

**Status:** planejamento e mapas de densidade das três propostas (D1, D2, D3), **sem nenhum símbolo posicionado no mapa**. Nada do aplicativo mudou: os arquivos novos são o gerador dos mapas (`tests/adarlan/planejamento-p31*.{ts,mjs}`) e este documento. Adarlan continua desligado por padrão; Terrasen, geografia, hidrografia, lugares, rotas, `bordaSul` e os valores mestre não foram tocados. As composições experimentais só serão produzidas **depois da aprovação deste planejamento**.

## 1. Encerramento do P2 e pendências registradas

**Escolhas artísticas consolidadas** (aprovação visual da direção artística, sujeita à confirmação final da usuária; refinamento individual dos glifos **encerrado**, sem P2.5):

| Item | Escolha | Controles históricos preservados |
|---|---|---|
| Folhosas ampla, alongada, irregular | **C2** nos dois modos | A, B, C (P2, P2.1) |
| Bosques | **C2**, sem halo interno no sépia | A, B, C |
| Colinas suaves, juncos, vegetação rasteira | versões **refinadas** (estilo `R`) | controle P2 |
| Geometria | **compartilhada** entre colorido e sépia | — |
| Terreno | colorido **A + M2**, sépia **S3**, inalterados | — |

**R-3 (referências externas de estilo das folhosas) continua pendente e fica registrada como pendência aberta.** A aprovação artística interna não a substitui. Consequência prática, para não haver ambiguidade: o P2 está **fechado para novos refinamentos**, mas **não está formalmente encerrado** até a validação das referências; esta pendência **não bloqueia** o planejamento nem as composições experimentais do P3.1, e **bloqueia** apenas a declaração de "arte final" das folhosas. Se as referências mostrarem uma divergência, o ajuste entra como correção pontual, não como P2.5.

**R-1 (recorte do mapa impresso cobrindo Adarlan inteira) também não foi recebida.** Ela é, desde 2026-11-27, **bloqueante para a distribuição espacial fiel ao impresso e para as colinas**. O P3.1 segue porque o escopo pedido é experimental e usa só o que já está aprovado (chão, hidrografia, lugares, rotas, zonas). Por isso: **nenhuma das três propostas afirma representar o mapa impresso**, e as colinas ficam fora (seção 6).

## 2. O que a infraestrutura já oferece (e o que falta)

| Necessidade | Já existe | Lacuna |
|---|---|---|
| Plano determinístico sem o fluxo aleatório do mapa | `h2` e `candidatosPorPrioridade` (`amostragem.ts`) | — |
| Ocupação compartilhada, Terrasen primeiro | `criarOcupacao`, `planejarBiomas` em ordem de registro (`registro.ts`) | — |
| Aceitação comum (mapa, terra, peso, ícones, água, rotas, espaçamento) | `criarAceitador` (`aceitador.ts`) | só devolve verdadeiro/falso, **sem o motivo da recusa** (T-2) |
| Camada vetorial com ordem global por `y` | `construirSvgBiomas`, `ordenarParaPintura` | — |
| Tipos e estilos de Adarlan | `registrarGlifosAdarlan` (folhosas e bosque `C2`, complementares `R`) | o bioma tem **um estilo por modo**, mas as árvores usam `C2` e os complementares `R` (T-3) |
| Substituição dos símbolos padrão | `filtrarSubstituidos` / `substituidoEm` | remove **tudo** na pegada, **inclusive montanhas** (T-1) |
| `planejar` de Adarlan | devolve `glifos: []` | é aqui que a distribuição entra |

## 3. Decisões técnicas a aprovar

| # | Decisão proposta | Por quê |
|---|---|---|
| **T-1** | Substituição **por tipo**: no raster padrão, só as **árvores** padrão dentro da pegada são trocadas; **montanhas e arcos de colina ficam** (o relevo de Adarlan está em aberto até R-1) | você pediu para não remover montanhas nesta etapa, e a função atual filtra só por posição (remove tudo na pegada). É uma extensão opcional de `filtrarSubstituidos` (um predicado de tipo), com padrão igual ao atual, para não mexer em Terrasen. Consequência a avaliar na composição: os 24 arcos de colina padrão do colorido convivem com as árvores novas |
| **T-2** | Diagnóstico de recusa por motivo como função **separada** (`motivoDeRecusa`), com teste de que concorda com `tentar` em todos os casos | contar colisões e rejeições por motivo sem alterar `criarAceitador`, que Terrasen usa |
| **T-3** | Estilo `'P3'` de Adarlan: o desenhista de cada tipo o traduz (`C2` nas folhosas e no bosque, `R` nos complementares), nos dois modos | um bioma só devolve um estilo por modo; os controles A, B, C, C2, R continuam intactos |
| **T-4** | Posicionamento por **chave ponderada com contagem-alvo** (`chave = u^(1/ρ)`, `u` do hash) em ordem decrescente, passando pelo aceitador até atingir o alvo da camada | a contagem vira parâmetro artístico explícito e o resultado é determinístico; a densidade regional emerge do campo, não de um sorteio por célula |
| **T-5** | Sementes de hash de Adarlan **≥ 500**, só `h2` (nunca o fluxo `mulberry32` do mapa); Terrasen usa as sementes 1 a 99. Ordem de colocação: **bosques → isoladas → rasteiras → juncos** | não consumir nada de Terrasen; bosques reservam espaço primeiro. Teste novo: o plano de Terrasen é idêntico com Adarlan ligado e desligado (a regressão R2 já cobre a ordem do registro) |
| **T-6** | Plano calculado **uma vez** e idêntico nos dois modos (teste: `planejar(cor)` e `planejar(sépia)` iguais campo a campo); símbolos desenhados pela camada vetorial, como Terrasen | mesma distribuição, posições, tamanhos e variantes nos dois modos |

Parâmetros comuns às três propostas (iguais aos de Terrasen onde há equivalente, para herdar o que já foi aprovado):

| Parâmetro | Valor | Origem |
|---|---|---|
| Peso mínimo de Adarlan | 0,12, com a densidade atenuada por `smoothstep(0,12 a 0,50)` | pegada aprovada; o chão já faz o mesmo ecótono |
| Peso máximo de Terrasen | < 0,12 (o limiar de aceitação do próprio Terrasen) | Adarlan nunca planta onde Terrasen poderia |
| Folga de ícone / rótulo | 30 px / retângulo sob o ícone | `AJUSTE_PADRAO` de Terrasen |
| Margem de água | 14 px + 0,8 · tamanho | idem |
| Margem de rota | 13 px + 0,3 · tamanho | idem |
| Tamanho da folhosa isolada | 9 · (0,68 + 0,72 · h) = 6,1 a 12,6 px (CV ≈ 0,20) | critério proposto no plano (CV > 0,2) |
| Mistura de famílias nas isoladas | ampla 45%, alongada 25%, irregular 30% | ampla é a silhueta de referência; a irregular dá o caráter |
| Raio de espaçamento | folhosa 2,3 · tam (≈ 21 px aos 9 px); bosque 3,3 · tam (≤ 35) | a grade de ocupação só enxerga raios abaixo de ≈ 40 px (`ocupacao.ts`) |
| Seguir a mancha de vegetação do chão | percentil da mesma função que o chão M2 usa para as manchas | os símbolos reforçam o chão aprovado em vez de contrariá-lo (árvore sobre solo aberto) |
| Sub-zona aberta aprovada (`r05-adarlan-campos`) | densidade reduzida em 70 a 85% | o chão já foi aprovado como terreno aberto natural ali |

## 4. Restrições reais sobre o terreno aprovado

![Restrições e chão](0-restricoes-e-chao.png)

À esquerda, o chão aprovado (colorido A + M2) com os símbolos padrão atuais. À direita, onde uma folhosa é **recusada**, na ordem do aceitador. Sobre a pegada plantável (**165.104 px²**, 16,5 unidades de 100 × 100 px):

| Motivo (para uma folhosa de 9 px) | Área da pegada |
|---|---|
| Livre | **78,0%** |
| Ícone de lugar ou rótulo | 9,6% |
| Água (rios e lagos) | 5,5% |
| Rota (Anielle–Orynth atravessa a pegada na diagonal) | 6,8% |
| Ocupada por símbolo de Terrasen | 0,0% |

Terrasen planeja 151 símbolos e nenhum disco de espaçamento deles toca a área plantável; por isso a ocupação compartilhada **não** recusa nada em Adarlan hoje, mas continua sendo o mecanismo de proteção se a pegada mudar. **A recusa por espaçamento entre os próprios símbolos de Adarlan só pode ser medida na composição.**

Dado geográfico que condiciona o D3: dentro da pegada há **apenas dois cursos** (o rio que desce para a enseada, ao sul do centro, e o riacho no canto nordeste, mais a orla do lago de Perranth na borda norte). A faixa a até 90 px da água soma **55.408 px²** (33,6% da pegada); a faixa **baixa** onde cabem juncos fora da margem da árvore soma só **6.768 px²**.

## 5. As três propostas

Todos os mapas usam a mesma escala de cor (verde-azulado escuro = pouco, amarelo = máximo da camada) sobre o chão aprovado em tons dessaturados. Tracejado branco: rotas; círculos: lugares; pontos cinzentos: símbolos de Terrasen; hachura: recusa dura (água, ícone, rota). A densidade é **esperada por 100 × 100 px**; a integral de cada camada sobre a área plantável é igual ao alvo (calibrada por bisecção, saturando suavemente no teto de empacotamento: isoladas 9, bosques 1,6, rasteiras 6, juncos 16 por 100 × 100 px).

### D1 · Planícies abertas
![D1](D1-planicies-abertas.png)

**Ideia:** predominância de espaço livre; poucas manchas de copa, só onde o chão aprovado já indica vegetação; complementares discretos.
**Parâmetros e justificativa:**
- 36 folhosas isoladas, 4 bosques, 14 rasteiras, 3 juncos, 0 colinas. Contagem próxima da que o mapa padrão tem hoje na pegada (42 árvores no colorido e 45 no sépia, segundo o diagnóstico do P0), mas **agrupada** em vez de grade regular.
- Isoladas só acima do percentil 40 da mancha de vegetação do chão; bosques só acima do 62. Fora disso, o solo fica livre.
- Redução de 85% na sub-zona aberta aprovada, para que o símbolo não contradiga o chão.
- Juncos: 3, limitados pela faixa baixa de margem (a capacidade da faixa baixa de margem é ≈ 11 pelo teto: 0,68 unidade de área × 16).

### D2 · Mosaico temperado
![D2](D2-mosaico-temperado.png)

**Ideia:** alternância orgânica entre campo aberto, pequenos bosques e árvores isoladas, com variação regional e **clareiras naturais**, sem grade.
**Parâmetros e justificativa:**
- 50 isoladas, 10 bosques, 22 rasteiras, 6 juncos, 0 colinas.
- Regime regional de baixa frequência (escala 260 px, ruído com deformação de 120 px): três regimes (aberto, esparso, arborizado) que variam o fundo sem fronteira reta.
- **9 clareiras naturais** (raio 42 a 78 px, tracejado amarelo), sorteadas por dardos com o hash do projeto sobre terra plantável, afastadas entre si; reduzem a densidade a 6% dentro delas. O maior diâmetro (156 px) respeita o critério proposto de campo aberto ≤ 160 px.
- É a proposta com mais copas (95 árvores efetivas): serve de **limite superior de densidade** para avaliar se o mapa fica pesado ao lado de Terrasen.

### D3 · Corredores fluviais
![D3](D3-corredores-fluviais.png)

**Ideia:** vegetação concentrada junto aos cursos existentes; interior predominantemente aberto; juncos nas margens, nunca sobre a água.
**Parâmetros e justificativa:**
- 26 isoladas, 6 bosques, 14 rasteiras, 10 juncos, 0 colinas. Os alvos são **menores que os do D2 de propósito**: a água dentro da pegada é pouca, e alvos maiores obrigariam a espalhar a mancha pelo interior, contrariando a proposta.
- Pico do corredor a 26 px da água (logo depois da margem de 21 px da folhosa), largura σ = 34 px, com interrupções (ruído de 140 px, modulação de 45%) para não virar uma fita contínua.
- Piso do interior de 6% (isoladas) e 1,5% (bosques) do pico do corredor. Resultado: **60,2% da massa de copa a até 90 px da água, em 33,6% da área** (cerca de 2,9 vezes a densidade do interior).
- Juncos só na faixa baixa fora da margem da árvore (≥ 12 px da água, até 32 px).
- O corredor é atenuado fora do núcleo da pegada (peso de Adarlan de 0,3 a 0,65): a faixa da orla do lago de Perranth, na borda norte, é de Terrasen. **Mesmo assim sobra uma faixa forte ao longo da borda norte**, por causa do riacho do canto nordeste; marco isso como ponto de decisão (seção 8).

### Comparação
![Comparação](comparacao-d1-d2-d3.png)

Intensidade de copa (isoladas + 4,5 por bosque, que é a média de árvores internas), mesma escala nos três mapas.

## 6. Colinas suaves: só onde houver validação geográfica

O glifo foi aprovado; **a localização não**. A distribuição das colinas depende de R-1, e a conferência canônica (C10) invalidou "planície central sem cordilheiras" **sem** ensinar onde ficam as elevações. Proposta:

1. **Zero colinas em D1, D2 e D3.** Nenhuma colina em localização não validada, mesmo como ilustração.
2. O planejador terá uma entrada `colinas` (lista de polígonos validados, **vazia por padrão**). Quando R-1 chegar e as regiões forem lidas do impresso, elas entram por esse parâmetro, com o mesmo aceitador, sem mexer nas três propostas.
3. As colinas de Terrasen e as montanhas padrão continuam como estão.

## 7. Números esperados (a projeção; o medido virá com a composição)

**Unidades:** KiB = 1024 B e MiB = 1024 KiB. Os documentos P2.3 e P2.4 já calculavam em KiB e em 4 MiB (= 4 × 1024² B) mas rotulavam "KB" e "MB"; corrigi os rótulos nos dois documentos (os percentuais não mudam; as chaves `kb` dos JSON gerados significam KiB). O orçamento provisório do R10 é **30.000 caminhos e 4 MiB por modo**, e continua provisório.

**Como a projeção foi feita:** contagem-alvo × custo médio por glifo medido no P2.4 (folhosas C2, complementares R, tamanho 9), mais a camada **real** de Terrasen (colorido: 2.020 caminhos, 243,2 KiB; sépia: 1.738 caminhos, 242,2 KiB). Não inclui colisões, rejeições nem variação de tamanho: é uma estimativa, não uma medição. O custo de rasterizar um SVG como imagem **não** é limite superior comprovado do custo do DOM vivo, e nada aqui otimiza ou reduz qualidade para caber em número sintético; os cenários E1 a E5 seguem como referência, não como meta.

### Glifos por família (valores esperados)

As linhas de folhosa somam as **isoladas e as internas aos bosques** (um bosque tem em média 4,5 árvores: 2,17 amplas, 1,17 alongadas, 1,17 irregulares).

| Família | D1 | D2 | D3 |
|---|---|---|---|
| folhosa-ampla | 24,9 | 44,2 | 24,7 |
| folhosa-alongada | 13,7 | 24,2 | 13,5 |
| folhosa-irregular | 15,5 | 26,7 | 14,8 |
| bosque (glifos) | 4 | 10 | 6 |
| rasteira | 14 | 22 | 14 |
| junco | 3 | 6 | 10 |
| colina-suave | 0 | 0 | 0 |
| **Glifos planejados (isoladas + bosques + rasteiras + juncos)** | **57** | **88** | **56** |
| **Árvores efetivas (inclui as internas)** | **54** | **95** | **53** |

### Densidade regional e áreas livres

| | D1 | D2 | D3 |
|---|---|---|---|
| Copas por 100 × 100 px, noroeste / nordeste | 4,3 / 3,8 | 6,8 / 3,0 | 3,6 / 4,4 |
| Copas por 100 × 100 px, sudoeste / sudeste | 3,0 / 2,4 | 6,3 / 5,3 | 4,3 / 1,9 |
| Pico da densidade de isoladas (por 100 × 100 px) | 6,8 | 9,0 | 8,7 |
| Solo livre (nenhuma copa em 30 px), % da área plantável | **57,1** | 28,4 | 33,6 |
| Massa de copa a até 90 px da água | 23,0% | 25,4% | **60,2%** |
| Clareiras naturais | — | 9 | — |

### Caminhos SVG e tamanho por modo, incluindo Terrasen

| Proposta · modo | Caminhos de Adarlan | Caminhos totais (% de 30.000) | Adarlan | Total (% de 4 MiB) |
|---|---|---|---|---|
| D1 · colorido | 3.076 | 5.096 (17,0%) | 599,1 KiB | 842,3 KiB = 0,82 MiB (20,6%) |
| D1 · sépia | 3.652 | 5.390 (18,0%) | 682,8 KiB | 925,0 KiB = 0,90 MiB (22,6%) |
| D2 · colorido | 5.349 | 7.369 (24,6%) | 1.048,5 KiB | 1.291,7 KiB = 1,26 MiB (31,5%) |
| D2 · sépia | 6.218 | 7.956 (26,5%) | 1.157,1 KiB | 1.399,4 KiB = 1,37 MiB (34,2%) |
| D3 · colorido | 3.190 | 5.210 (17,4%) | 618,7 KiB | 861,9 KiB = 0,84 MiB (21,0%) |
| D3 · sépia | 3.655 | 5.393 (18,0%) | 675,3 KiB | 917,5 KiB = 0,90 MiB (22,4%) |

As três cabem com folga no orçamento provisório; o maior consumo previsto (D2 sépia) é 26,5% dos caminhos e 34,2% dos bytes. Essa folga **não** é argumento para adensar: a densidade é decisão de composição.

### Colisões e rejeições por motivo

Esperado antes de qualquer espaçamento: a fração da massa de cada camada que cairia onde o aceitador recusa (e que é realocada para a área plantável pela normalização):

| Camada | D1 | D2 | D3 |
|---|---|---|---|
| isoladas | 17,4% | 26,8% | 26,0% |
| bosques | 12,9% | 26,4% | 32,7% |
| rasteiras | 19,3% | 19,7% | 24,9% |
| juncos | 10,9% | 10,9% | 11,7% |

Divisão por motivo (ícone, água, rota, ocupação de Terrasen, espaçamento entre símbolos de Adarlan): **medida na composição**, com o diagnóstico T-2, tentativa por tentativa.

## 8. Pontos que preciso que você decida

1. **Quais propostas levar às composições?** Recomendo as três: D1 e D3 são baratas e D2 é o limite superior de densidade.
2. **T-1 a T-6** (seção 3), em bloco ou item a item.
3. **D3, faixa ao longo da borda norte:** manter (o riacho do canto nordeste é água aprovada) ou cortar a faixa onde o peso de Adarlan é menor que 0,5, para a transição com Terrasen ficar limpa?
4. **Alvos de contagem:** os da seção 5 são pontos de partida defensáveis, não números sagrados. Se quiser D1 ainda mais vazio ou D2 menos denso, é só dizer.

## 9. Material das composições (depois da aprovação)

Para cada proposta aprovada, em colorido e sépia: mapa completo; recorte de Adarlan; transição Terrasen–Adarlan; regiões próximas aos rios; escalas reais de zoom (1×, 0,5×, 0,35×, 0,25× e o zoom máximo); comparação com Adarlan desligado. Registro medido: glifos por família, árvores efetivas, densidade regional, áreas livres e maior vazio, caminhos e KiB por modo incluindo Terrasen, consumo do orçamento provisório, colisões e rejeições por motivo, Clark–Evans, variância/média e CV de tamanho como **diagnóstico** (limites numéricos só depois da sua aprovação). A avaliação será no contexto do mapa, não em pranchas isoladas.

Executar: `node tests/adarlan/planejamento-p31.mjs` (a partir do PowerShell). Saída: esta pasta, mais `planejamento.json` com todos os números acima.
