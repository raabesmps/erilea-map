# Adarlan: revisão artística e canônica (antes de implementar)

**Status:** revisão do [PLANO-ADARLAN.md](PLANO-ADARLAN.md) depois da consolidação técnica (etapas 0a a 0d, [CONSOLIDACAO-TECNICA.md](../CONSOLIDACAO-TECNICA.md)). **Aprovada em 2026-11-27 com ajustes** (seção 0) e com a **conferência canônica** da responsável pelo projeto incorporada (seção 2.2). **P1 autorizado** (identidade do chão); nada além dele. Geografia, hidrografia, lugares, rotas, valores mestre e demo não mudam; sem merge.

## 0. Decisões da revisão de 2026-11-27

| # | Decisão | Onde |
|---|---|---|
| 1 | **R4 antecipada para o P1**: toda alteração de paleta, lavagem ou textura tem o alcance de pixels verificado desde o primeiro protótipo | seções 8 e 9 |
| 2 | **O6 (zero montanhas) removido.** A distribuição do relevo será definida **depois da leitura do mapa impresso**. **Não** remover as montanhas padrão do sépia nesta fase; **não** introduzir montanhas novas até a validação geográfica | seções 1, 2, 8, 9 |
| 3 | T1 × T2 decidido **no P3**, por comparação visual | seção 7 |
| 4 | `bordaSul` **preservada e sem uso** | seção 7 |
| 5 | **Preservar o plano de Terrasen ≠ preservar os pixels do interior de Terrasen.** R1/R2 provam o primeiro; **só R4** prova o segundo | seções 7 e 9 |
| 6 | **Predominância agrícola abandonada** como premissa (C8 errado). Mosaicos de parcelas **não** são a identidade do bioma; explorar **áreas abertas naturais, bosques, variações de vegetação e textura do terreno**. Folhosas continuam como direção preliminar | seções 3, 6, 8 |
| 7 | **Perranth pertence a Terrasen** (C2 certo) | seções 2, 5, 7 |
| 8 | Portão: a ocorrência do Git Bash foi registrada; o **PowerShell** é o procedimento validado; o portão não foi alterado | consolidação 10.8 |

Legenda (mais estrita que a do plano):

| Marca | Significado | Pode orientar a arte? |
|---|---|---|
| **[MAPA]** | visto no mapa impresso, nos recortes que já existem em `referencia-local/` | sim |
| **[MAPA?]** | precisa do recorte do impresso que **ainda não tenho** | só depois da leitura |
| **[CÂNONE?]** | vem da **minha memória** dos livros; precisa da sua conferência | não, até ser conferido |
| **[INFERÊNCIA]** | deduzido de outros fatos (mapa, cânone, dados do projeto) | com cautela, declarado |
| **[ARTE]** | decisão puramente artística, sem pretensão de fato | sim, por aprovação visual |
| **[TÉCNICO]** | consequência da arquitetura construída | sim |

---

## 1. O que a consolidação muda no plano (itens 1 e 2)

A arquitetura entregue nas etapas 0a–0d torna várias propostas do plano **mais simples, mais estritas ou desatualizadas**:

| # | Proposta do plano | Situação após 0a–0d | Atualização |
|---|---|---|---|
| 1 | "Planejador genérico com Terrasen como cliente" | existe: `BiomaRefinado`, registro de ordem fixa, aceitador, ocupação compartilhada, amostragem (`h2`, `criarPeso`, candidatos) | Adarlan é **um segundo `BiomaRefinado`** registrado **depois** de Terrasen; nenhuma refatoração nova |
| 2 | Bosques com "a mesma maquinaria de Terrasen (núcleos, clareiras, massas)" | essas peças **ficaram em `proto/terrasen.ts` de propósito** (seção 10.3 da consolidação) | os bosques de Adarlan começam **próprios** do bioma; só se extrai algo comum quando o protótipo mostrar que o comportamento é de fato o mesmo |
| 3 | Símbolos "precisam usar só o subconjunto do canvas aceito pelo gravador SVG" | o registro de glifos e o `GravadorSvg` existem; o teste que percorre os glifos existe para Terrasen | cada glifo novo é registrado em `biomas/glifos.ts` e entra no mesmo teste de **operações congeladas** (como `glifos.test.ts`) assim que for aprovado |
| 4 | "Sépia desenha 25 montanhas em Adarlan; o sépia precisa consultar o peso de Adarlan" | `substituidoEm` / `filtrarSubstituidos` já fazem isso **para qualquer bioma ativo** pelo `pesoSubstituicao` | **suspenso (decisão 2):** as montanhas padrão do sépia **ficam** nesta fase; o relevo de Adarlan será decidido depois da leitura do impresso. No P1, Adarlan **não substitui** símbolos padrão no sépia |
| 5 | "Um SVG por modo, `data-bioma`, ordem global por y" | **pronto** (0d.1); intercalação testada com o sintético | Adarlan entra no mesmo SVG; R8 é **repetida com o bioma real** |
| 6 | "Novos parâmetros `?biomas=terrasen,adarlan`, `?adarlan=AB`, `store.biomas`" | a 0d **não** mudou store nem URL; o contrato tem `parametroUrl` + `configDaUrl` | Adarlan declara `parametroUrl: 'adarlan'`; `?biomas=` **não** é necessário. A store ganha **um** campo (`adarlan`) quando o protótipo existir, como `terrasen` |
| 7 | "Densidade ≥ 6 na faixa de transição", "Clark-Evans ≤ 1,10", "variância/média > 1,6", "CV > 0,2", "vazios ≤ 70/160 px" | essas metas foram **herdadas das métricas de Terrasen** | **revisadas** na seção 9: viram métricas **auxiliares**, sem limites fixados antes do primeiro protótipo |
| 8 | Transição: "a probabilidade de conífera cai de 1 para 0" na faixa | Terrasen é a **primeira** no registro e **não enxerga** Adarlan; o plano de Terrasen é protegido por R1/R2 | Adarlan **não pode tirar nem mover** coníferas de Terrasen; o ecótono só **acrescenta** símbolos de Adarlan nos espaços livres (seção 7) |
| 9 | "Mudar a cor de Adarlan altera pixels até 1,6 do raio das zonas" | R4 ainda não existe | R4 é **a primeira camada de teste** criada com Adarlan, **já no P1** (alcance de pixels + 0 pixels no interior de Terrasen) |
| 9b | Paleta aplicada como sobreposição de zona (`paleta` do contrato, como em Terrasen) | **[TÉCNICO, medido no código]** o campo de cor mistura as zonas até `d < 1,25`; a elipse de `r05-adarlan` chega a `y ≈ 0,19`, dentro do interior de `r03-terrasen` (`d ≤ 1` até `y ≈ 0,23`). Trocar a cor do **chão** de Adarlan por sobreposição de zona mudaria pixels **dentro de Terrasen** | o **chão** de Adarlan é repintado num passo próprio (`desenharFundo`), com uma **máscara de proteção** que zera qualquer alteração no interior de Terrasen; só a cor da **copa** dos símbolos padrão usa a sobreposição de zona |
| 10 | Desempenho estimado (110 a 140 símbolos, ≈ 1.900 caminhos) | 0d.4: o SVG atual tem 2.020 caminhos (≈ 7% do orçamento provisório); os picos de zoom frio estão associados ao SVG visível, **sem causa confirmada** | estimativa continua válida; a **revisão obrigatória de desempenho** (consolidação 11.7) é condição para a aprovação final |
| 11 | Vinheta | os símbolos **vetoriais coloridos não recebem vinheta** (decisão da 0b) | Adarlan fica mais perto da borda leste: diferença raster × vetor de **≈ 7%** em `x ≈ 0,86` (contra ≈ 5,6% em Orynth). É uma questão **visual**: avaliar no protótipo, em zoom máximo, se os símbolos da costa ficam "claros demais"; mudar isso afetaria Terrasen e exige proposta própria |
| 12 | "Chão em raster (mosaico de campos)" | os pintores raster aceitam `desenharFundos` por bioma (hoje: lavagens de Terrasen) | a **textura natural** do chão (não mais um mosaico agrícola, C8) entra como **fundo do bioma** no raster, usando `h2`/ruído próprio, **nunca** o `rnd` compartilhado (senão desloca o mapa inteiro) |
| 13 | O planejador padrão do colorido usa uma grade de 22 px com sorteio | **[TÉCNICO]** ele consome o `rnd` compartilhado; `filtrarSubstituidos` remove os símbolos padrão **depois** de planejar | a sequência aleatória do resto do mapa **não muda** quando Adarlan liga (mesma propriedade que protegeu o mapa com Terrasen) |

O que **não** muda no plano: a direção preliminar de 2026-11-25 (pegada atual, folhosas, bosques concentrados com campos abertos, colinas suaves condicionadas ao relevo, Rifthold só como marcador, salto de linguagem com o Carvalhal aceito temporariamente, A em cor e B em sépia, paleta A provisória).

---

## 2. Afirmações que dependem do mapa impresso ou dos livros (item 3)

### 2.1 Do mapa impresso

O que já foi lido existe só em três recortes (`referencia-local/referencia-impresso-vs-nosso.png`: lago ao norte de Eyllwe, Lago de Perranth, rio de Orynth). **Nenhum recorte cobre o interior de Adarlan.**

| # | Afirmação | Estado |
|---|---|---|
| M1 | Há uma **linha tracejada** logo ao sul do Lago de Perranth | **[MAPA]** visível no recorte; que ela seja a **fronteira política** Terrasen/Adarlan é **[INFERÊNCIA]** |
| M2 | O terreno a leste de Perranth e ao sul do rio de Orynth é **pergaminho quase vazio** | **[MAPA]** só nas bordas dos recortes; o resto da pegada é **[MAPA?]** |
| M3 | A Floresta Carvalhal é uma grande mancha de **pontos** (convenção de floresta) a oeste | **[MAPA]** (borda esquerda dos recortes); o limite leste dela é **[MAPA?]** |
| M4 | Adarlan (a planície central) **não tem montanhas** | **[MAPA?]**: não lido; a direção preliminar a trata como **não validada** |
| M5 | Existem **bosques** isolados dentro da planície | **[MAPA?]**: não lido |
| M6 | Há **elevações suaves** (colinas) no centro-oeste | **[MAPA?]**; hoje só o relevo **gerado** sugere isso |
| M7 | O Avery corre do cruzamento a leste do Carvalhal até a costa em Rifthold | **[MAPA]** (já é geografia aprovada, `rios.json`) |
| M8 | Costa leste com areia e junco | a costa é **[MAPA]**; areia e junco são **[ARTE]** |
| M9 | Outras linhas tracejadas (fronteiras com Melisande, Eyllwe, Carvalhal) | **[MAPA?]** |
| M10 | Sinais de campos, pomares, plantações | **[MAPA?]**: não vistos; sem leitura, campos são **[ARTE]** |

### 2.2 Dos livros: conferência canônica

**Origem:** as afirmações C1–C10 vieram da **minha memória**; a **conferência foi realizada pela responsável pelo projeto em 2026-11-27**. "Certo" e "errado" abaixo são o resultado dessa conferência, não meus.

| # | Afirmação (como estava formulada) | Conferência (responsável, 2026-11-27) | Consequência |
|---|---|---|---|
| C1 | Rifthold é a capital de Adarlan, à beira do Avery, com o castelo de vidro | **Certo** | nenhuma mudança (o marcador já existe) |
| C2 | **Perranth é uma cidade de Terrasen**, não de Adarlan | **Certo** | o plano é corrigido: Perranth **pertence a Terrasen**; fica do lado Terrasen do ecótono |
| C3 | **Anielle** é uma cidade de Adarlan, perto do Canino Branco e de um lago | **Certo** | a Adarlan **política** inclui terra fora da pegada artística, a oeste |
| C4 | **Morath** fica em Adarlan, no oeste montanhoso | **Errado** | a afirmação é descartada. **Não se deduz** a localização correta de Morath a partir dessa rejeição; o marcador existente não muda |
| C5 | **Endovier** fica em território controlado por Adarlan, perto do Carvalhal | **Certo** | nenhuma na pegada (Endovier continua na zona do Carvalhal); importa só para a Adarlan política |
| C6 | **Meah** é uma cidade costeira de Adarlan | **Certo** | nenhuma na pegada (Meah continua onde está) |
| C7 | A Floresta Carvalhal (Oakwald) é de **carvalhos**/folhosas | **Certo** | sustenta as **folhosas** como direção preliminar |
| C8 | O centro de Adarlan é **terra agrícola** com cidades e estradas | **Errado** | **predominância agrícola abandonada**; nada de mosaico de parcelas como identidade (decisão 6) |
| C9 | Estradas imperiais ligam Rifthold às províncias | **Errado** | a afirmação é descartada. **Não se deduz** a configuração das estradas a partir dessa rejeição; estradas continuam **não desenhadas** (rotas são geografia aprovada) |
| C10 | A planície central é baixa, sem cordilheiras | **Errado** | a afirmação é descartada. **Não se deduz** a distribuição das cordilheiras a partir dessa rejeição; o relevo de Adarlan fica **em aberto até a leitura do mapa impresso**; O6 removido; nenhuma montanha nova e nenhuma remoção de montanha padrão nesta fase |

**Consequência principal:** a premissa "planície agrícola sem relevo" caiu (C8, C10). A pegada artística continua a mesma, mas a sua **identidade** passa a ser buscada em **áreas abertas naturais, bosques, variação de vegetação e textura do terreno**, e o **relevo** espera o impresso.

---

## 3. Canônico × inferência × decisão artística (item 4)

| Tema | Canônico (conferido em 2026-11-27) | Inferência | Decisão puramente artística |
|---|---|---|---|
| Capital e rio | Rifthold no Avery (C1) | — | Rifthold **só como marcador**, sem silhueta urbana |
| Vegetação dominante | Carvalhal de carvalhos (C7) | folhosas na planície vizinha | **folhosas** como espécie preliminar; forma do símbolo (A/B/C) |
| Composição | o centro **não** é terra agrícola (C8 errado) | áreas abertas (M2, parcial) | **áreas abertas naturais**, **bosques**, **variação de vegetação** e **textura do terreno**; corredores de árvores ao longo do Avery e do rio de Orynth |
| Campos agrícolas | C8 errado | — | **abandonados** como identidade; sem parcelas, sem sebes |
| Relevo | C10 errado (sem dedução) | — | **em aberto** até o impresso; nenhuma montanha nova, nenhuma remoção |
| Fronteira com Terrasen | **Perranth em Terrasen (C2)** | tracejado = fronteira (M1) | ecótono **artístico** na faixa; a fronteira política **não é desenhada** |
| Costa | costa aprovada (M8) | — | areia e junco como acabamento |
| Cor | — | — | **paleta A provisória** (B e C alternativas) |
| Montanhas no sépia | — | — | **mantidas** nesta fase (decisão 2) |
| Lugares fora da pegada (Endovier, Meah, Anielle) | C3, C5, C6 | — | **ficam fora** da zona artística (sem expandir). Morath: C4 errado, sem dedução de posição |

---

## 4. Referências que preciso receber de você (item 5)

| # | Referência | Para quê | Prioridade |
|---|---|---|---|
| R-1 | **Recorte do mapa impresso cobrindo Adarlan inteira**: de Perranth/Endovier (norte) até Rifthold e a costa sul, do limite leste do Carvalhal até o mar (no nosso mapa, ≈ `x 0,62–0,90`, `y 0,18–0,60`), na maior resolução possível, salvo em `referencia-local/` (não é publicado) | M2–M6, M9, M10: bosques, relevo, tracejados, campos | **bloqueante** para distribuição espacial (protótipo 3) e para as colinas |
| R-2 | ~~Conferência dos itens C1–C10~~ | **recebida em 2026-11-27** (seção 2.2) | concluída |
| R-3 | **Referências de estilo de folhosas** que você goste em mapas ilustrados (prints de mapas de fantasia, gravuras, o seu próprio traço), uma para a **cor (A)** e uma para a **gravura do sépia (B)** | desenhar os glifos novos sem copiar arte oficial | alta para o protótipo 2 |
| R-4 | **Referência de textura de terreno natural** (se tiver uma preferência) | textura do chão | média; sem ela, o P1 apresenta M1–M3 |
| R-5 | **Referência de junco/areia de costa** | acabamento da costa | baixa |
| R-6 | Confirmação do **nome PT** de lugares que vou citar nas imagens (Carvalhal, Forte da Fenda/Rifthold, Meah, Avery) | rótulos das folhas de comparação | baixa |

Regras para as referências: ficam em `referencia-local/` (ignorado pelo git) quando contêm arte oficial; servem para **ler** posições e convenções, nunca para decalcar.

---

## 5. Zonas artísticas × fronteiras políticas (item 6)

**Princípio:** as zonas de `biomas.json` são **limites artísticos de vegetação e cor** (elipses com borda deformada por ruído). **Não** representam fronteiras de reino e **não** são desenhadas como linhas. A fronteira política de Adarlan **não aparece** no mapa (nem hoje, nem na proposta).

| Camada | O que é | Onde está | Muda nesta fase? |
|---|---|---|---|
| **Pegada artística de Adarlan** | terra com peso de `r05-adarlan` > 0,5: faixa de ≈ 0,16 × 0,33 do mapa (`x 0,70–0,86`, `y 0,23–0,56`), entre o Carvalhal (oeste), Terrasen (norte), a costa (leste) e Melisande/Eyllwe (sul) | `r05-adarlan` | **não** (pegada mantida) |
| **Sub-zona "campos"** | `r05-adarlan-campos` (`0,80 · 0,45`, peso 0,6): em volta de Rifthold. O id é histórico; depois do C8 ela é lida como **área aberta natural**, não como terra agrícola | `biomas.json` | **não** a forma; só a cor (paleta) |
| **Faixa de transição norte** | ecótono Terrasen → Adarlan, `y ≈ 0,20–0,27` | a declarar em `adarlan-arte.json` | nova, **artística** (P3) |
| **Adarlan política** (cânone conferido) | inclui Anielle (C3), Endovier (C5) e Meah (C6); **não** inclui Perranth (C2, Terrasen). Morath: C4 errado, posição **não deduzida** | **não existe nos dados** | não |
| **Fronteira política Terrasen/Adarlan** | provável tracejado ao sul do Lago de Perranth (M1) | **não existe nos dados** | não |

Consequências:
- Lugares politicamente de Adarlan ficam **fora** da pegada artística (Anielle, Endovier no Carvalhal; Meah na costa baixa) e **continuam** com a arte das zonas em que caem hoje. Isso é deliberado (direção preliminar).
- O relevo da pegada artística **não está decidido** (C10 errado, sem dedução); o Canino Branco, a Ruhnn e as montanhas padrão do sépia seguem como estão.
- A faixa de transição **segue o desenho**, não a fronteira: mesmo que o tracejado do impresso confirme a fronteira em `y ≈ 0,22`, o ecótono pode ter outra largura.

---

## 6. Paleta (item 7)

Sem mudanças em relação ao plano:

| | Chão | Campos | Copa | Situação |
|---|---|---|---|---|
| **A** | `#95994A` | `#A5936B` | `#244E2D` | **provisória**; única que atende ΔE ≥ 12 contra todos os vizinhos no chão e nos campos |
| B | `#919951` | `#A8A06C` | `#244E2D` | alternativa (mais perto do guia; campos fracos contra o padrão: 7,2) |
| C | `#9D9C51` | `#B3A477` | `#244E2D` | alternativa (melhor contraste da copa; campos fracos contra Eyllwe-ouro: 7,8) |

O que a revisão acrescenta:
1. **A decisão é visual, no mapa renderizado**, com as três paletas lado a lado (protótipo 1); o ΔE é auxiliar.
2. **A textura muda a cor média percebida.** Os ΔE do plano foram calculados para chão **liso**; com textura, comparo a **cor média renderizada** e a sua dispersão, não só a cor-base. A "cor de campos" das paletas passa a ser a cor das **áreas abertas naturais**.
3. **No sépia não há paleta de zona**; a identidade do chão no sépia vem de **lavagem/textura** (como as clareiras e massas de Terrasen), a ser proposta no protótipo 1.
4. Mudar a cor de Adarlan altera pixels **fora da pegada** pela mistura natural de cor nas bordas (Carvalhal, Melisande, Eyllwe): é medido por **R4** e precisa da sua aprovação visual, mas **nunca** toca o interior de Terrasen.

---

## 7. Transição Terrasen–Adarlan, revista (item 8)

**Restrições:** os símbolos, as cores e o interior aprovado de Terrasen **não mudam**. São **duas garantias distintas**:
- **Plano de Terrasen** (quais símbolos, onde, com que tamanho): garantido pela ordem do registro (Terrasen é a primeira e não enxerga Adarlan) e provado por **R1/R2** (151 símbolos, hash `8a7cb845`).
- **Pixels do interior de Terrasen** (o chão, as lavagens, a cor dos símbolos): **R1/R2 não provam isso.** Uma paleta, lavagem ou textura de Adarlan pode alterar pixels de Terrasen **sem mexer em nenhum símbolo** (exemplo concreto: a mistura do campo de cor, item 9b da seção 1). Só **R4** prova que **0 pixels** mudam no interior protegido.

**Diagnóstico que continua válido:** faixa rala em `y ≈ 0,22` (4,9 símbolos por 10 mil px² com Terrasen refinada, contra 7 a 10 dos lados) e troca seca de espécie (conífera → árvore redonda).

**Estratégia revista:**

| Peça | Antes (plano) | Agora |
|---|---|---|
| Mecanismo | "probabilidade de conífera cai de 1 para 0" | Adarlan **só acrescenta**: nos espaços **livres** da faixa (ocupação compartilhada), coloca símbolos próprios; as coníferas de Terrasen ficam onde estão |
| Espécie no ecótono | mistura conífera/folhosa | **decisão no P3, por comparação visual** entre duas opções: **(T1)** só folhosas de Adarlan, mais esparsas perto de Terrasen; **(T2)** folhosas + algumas coníferas desenhadas **com o glifo de Terrasen sem alteração** (registrado como `conifera`), atribuídas a Adarlan (`data-bioma="adarlan"`). A T2 suaviza a troca de espécie, mas põe símbolos "de Terrasen" fora de Terrasen: **decisão sua** |
| Símbolos padrão na faixa | não tratado | onde nenhum bioma passa do `pesoSubstituicao`, as árvores redondas antigas **continuam**; o ecótono precisa declarar até onde Adarlan as substitui (senão sobra a mistura velho/novo) |
| Cor | `bordaSul` (`#66875F`) de Terrasen | `bordaSul` **continua preservada e sem uso**. Usá-la mudaria pixels de Terrasen, então fica fora. A cor da faixa vem da **paleta de Adarlan** misturada pelo campo de cor existente; o ΔE por faixa de 0,03 é medido (hoje 5 a 8) |
| Limite de alcance | "Terrasen não muda" | medido por **R4**: **0 pixels** diferentes onde o peso de Terrasen ≥ 1 (interior) |
| Densidade-alvo | ≥ 6 por 10 mil px² | **sem número fixo**: o objetivo é que a faixa **não se leia como um vão**; a densidade é reportada como métrica auxiliar (seção 9) |
| Perranth (C2) | "associada a Adarlan" | **Perranth pertence a Terrasen (conferido)**: Perranth e o lago ficam do **lado Terrasen** do ecótono; os símbolos de Adarlan rareiam ao se aproximar deles |

---

## 8. Sequência dos primeiros protótipos visuais (item 9)

Todos **desligados por padrão** (`?adarlan=`), na `bioma-adarlan`, com o portão a cada commit e uma parada para sua avaliação **entre os protótipos**. Imagens sempre em **cor e sépia**, **visão geral e zoom máximo**, **antes × depois**.

| # | Protótipo | O que entra | O que **não** entra | O que você avalia | Depende de |
|---|---|---|---|---|---|
| **P1** | **Identidade do chão** (autorizado em 2026-11-27) | paletas A, B e C no raster × texturas **M1** (lavagens naturais suaves, sem divisões agrícolas), **M2** (manchas orgânicas de vegetação e áreas abertas naturais), **M3** (variações naturais do terreno com textura e traços delicados, sem sugerir plantações) = **9 combinações**; propostas **equivalentes no sépia**; **R4 implementada** | nenhum glifo novo, nenhuma distribuição, nenhum ecótono; **nenhuma remoção de montanhas** (decisão 2); nenhuma otimização. Os símbolos padrão ficam visíveis numa variante e ocultos em outra (só no colorido), para julgar o chão sozinho | se Adarlan se distingue dos vizinhos; se a textura parece natural (nem parcelas modernas, nem grade de jogo de estratégia, nem polígonos); paleta | R-4 (opcional) |
| **P2** | **Novos glifos** | folhosa A/B/C, bosque (grupo), colina em ondulação, junco; folha de símbolos em 1× e zoom máximo, cor e sépia, sobre o chão aprovado no P1 | distribuição no mapa (os glifos aparecem em folha, não no mapa) | forma, legibilidade, coerência com a linguagem de Terrasen | P1 aprovado; R-3 |
| **P3** | **Distribuição espacial** | `adarlan-arte.json` (bosques, corredores do Avery e do rio de Orynth, campos abertos, colinas se confirmadas), ecótono T1/T2, borda com o Carvalhal | camada vetorial (tudo no raster primeiro, para comparar com o "antes") | composição, campos abertos intencionais, transição | P2 aprovado; **R-1 (bloqueante)**; R-2 |
| **P4** | **Integração colorido × sépia** | camada vetorial com Terrasen + Adarlan reais (`data-bioma`, ordem global), `papel=1`, R4 estendida aos símbolos, R8 repetida com o bioma real | otimizações de desempenho | coerência entre os modos, nitidez no zoom, vinheta na costa leste (item 11 da seção 1) | P3 aprovado |
| — | **Revisão de desempenho** | consolidação 11.7: aparelho real, Chrome/Safari/Firefox, carregamento inicial, primeira troca de modo, zoom frio/quente, tempo de renderização | — | condição para a aprovação final | P4 |

---

## 9. Critérios de aceitação de Adarlan (item 10)

As métricas de densidade de Terrasen **não** se aplicam automaticamente: Adarlan é uma planície com vazio **intencional**, e o defeito dela é o **oposto** do de Terrasen (regularidade de grade, não falta de massa).

### 9.1 Critérios obrigatórios (testes, sem exceção)

| # | Critério | Como |
|---|---|---|
| O1 | **Plano** de Terrasen não muda: símbolos, SVG de referência e valores mestre iguais | R1, R2 |
| O2 | Mapa padrão (sem `?adarlan`) igual à `v1.0.0` | R3 |
| O3 | **Pixels**: só mudam dentro do alcance declarado das zonas de Adarlan (e, no P3, da faixa de transição); **0 pixels** no interior protegido de Terrasen. **Distinto de O1**: R1/R2 não o substituem | R4 (nova, **desde o P1**) |
| O4 | Costa, hidrografia, lugares, rotas, outros biomas intactos | R5 |
| O5 | Símbolos em terra, na pegada (ou na faixa declarada), ≥ 14 px da água, ≥ 13 px das rotas, fora de ícones e rótulos, sem sobreposição com Terrasen, determinísticos, sem `rnd` compartilhado | R6 |
| ~~O6~~ | ~~0 montanhas dentro da pegada artística~~ **removido** (revisão de 2026-11-27): o relevo será definido depois da leitura do impresso | — |
| O7 | Mesmo plano de símbolos no colorido e no sépia (o que muda é o estilo) | teste de plano |
| O8 | Camada vetorial: 0 duplicações, alinhamento 0 px, troca de modo sem quadro incoerente | R8 |
| O9 | Glifos só com o subconjunto do canvas aceito pelo gravador; operações congeladas depois da aprovação | teste de glifos |
| O10 | Orçamento provisório de caminhos e tamanho do SVG por modo | R10 |
| O11 | **Revisão de desempenho** da consolidação 11.7 concluída antes da aprovação final | relatório |

### 9.2 Critério artístico (decisivo)

**Sua aprovação visual** nas folhas de comparação de cada protótipo (cor e sépia, visão geral e zoom máximo, antes × depois). Nenhuma métrica substitui isso.

### 9.3 Métricas auxiliares (reportadas, sem limites fixados agora)

Calculadas **separadamente** por sub-área (bosques, campos abertos, corredores, ecótono), porque misturá-las dá números sem sentido numa planície:

| Métrica | O que observa em Adarlan | Leitura esperada (não é limite) |
|---|---|---|
| ΔE do chão e dos campos contra cada vizinho (cor média **renderizada**) | se Adarlan se distingue de Melisande, Eyllwe e do padrão | a paleta A dá ≥ 12 no chão liso; com mosaico, verificar |
| Contraste copa × chão | legibilidade das folhosas | ≈ 3 com a paleta A |
| Regularidade (Clark-Evans) **dos símbolos isolados** dos campos | o defeito da grade de 22 px | deve cair dos 1,32 atuais; nada de grade visível |
| Agrupamento (variância/média) **por bosque** | bosques que leem como massa | maior que o atual (1,16) |
| Variação de tamanho (CV) | monotonia | maior que a atual (0,15) |
| Densidade e cor média por faixa de 0,03 no ecótono | se a faixa ainda se lê como um vão | comparar com os lados, não com um número de Terrasen |
| Área e forma dos campos abertos | se o vazio parece intencional | sem limite de "maior vazio" para os campos |

**Regra:** os limites numéricos, se algum, só são fixados **depois** de você aprovar o P3, a partir do protótipo aprovado, e passam a valer como **regressão** (proteger o que foi aprovado), não como meta de desenho.

---

## 10. Situação das decisões

1. **R-2 recebida** (conferência canônica, 2026-11-27). **R-1** continua bloqueante para o P3 e para o relevo; **R-3** antes do P2.
2. Ecótono T1 × T2: **no P3**, por comparação visual.
3. Ordem **P1 → P2 → P3 → P4** com parada entre eles: aprovada.
4. **P1 autorizado** (2026-11-27), com texturas revisadas M1–M3; entregue e **aprovado em 2026-12-04**: colorido **A + M2**, sépia **S3**; B, C, M1, M3, S1 e S2 ficam como alternativas estudadas; **não retomar a predominância agrícola**; sem nova etapa de refinamento só do chão (intensidade reavaliada com os glifos). Rastreabilidade das métricas confirmada (18 imagens idênticas byte a byte em `e99271a`). Detalhes: [P1-IDENTIDADE-DO-CHAO.md](p1/P1-IDENTIDADE-DO-CHAO.md).
5. **P2 autorizado** (2026-12-04): folhas de símbolos para avaliação, **sem distribuição no mapa**; entregue para avaliação visual: [P2-NOVOS-GLIFOS.md](p2/P2-NOVOS-GLIFOS.md). Nenhuma proposta escolhida. **R-3 continua pendente** (os desenhos são propostas, não estão consolidados).
5b. **P2 tecnicamente aprovado; artisticamente pendente** (2026-12-04). **P2.1** autorizado: refinamento das três folhosas no colorido em três acabamentos (A controle, B moderado, C ilustração manual); entregue para avaliação: [P2-1-REFINAMENTO-FOLHOSAS.md](p2/p2-1/P2-1-REFINAMENTO-FOLHOSAS.md). Sépia e demais famílias pendentes; R-3 não consolidada.
5c. **P2.1 aprovado tecnicamente; C escolhido como direção das folhosas coloridas** (sujeito à aprovação visual da usuária); A e B ficam como controles históricos. **P2.2** (consolidação C2, bosque C2, revisão das demais famílias, contagem de caminhos) entregue para avaliação: [P2-2-CONSOLIDACAO-FOLHOSAS.md](p2/p2-2/P2-2-CONSOLIDACAO-FOLHOSAS.md). Sépia, colinas, juncos e rasteira não alterados; R-3 pendente.
5d. **P2.2 aprovado tecnicamente; aprovação artística recomendada para as folhosas C2 e os bosques C2; refinamento das folhosas coloridas encerrado (sem C3).** **P2.3** entregue para avaliação: uma proposta refinada por família complementar (estilo R) contra o controle P2, composições nos dois modos, custo SVG por glifo e cenários sintéticos contra o orçamento provisório do R10: [P2-3-COMPLEMENTARES-E-CENARIOS.md](p2/p2-3/P2-3-COMPLEMENTARES-E-CENARIOS.md). Sépia das folhosas e bosques **não alterado** (aguarda as seis pranchas originais); R-3 pendente.
5e. **P2.3 aceita tecnicamente; direção do sépia original aprovada como ponto de partida.** **P2.4** entregue para avaliação: sépia das folhosas e bosques na geometria C2 (acabamento em tinta, halo claro reduzido, realces suavizados), pranchas dos complementares em ambos os modos, comparação com Terrasen, legibilidade e diagnóstico E1–E5 sem otimização: [P2-4-SEPIA-E-COMPLEMENTARES.md](p2/p2-4/P2-4-SEPIA-E-COMPLEMENTARES.md). R-3 pendente.
5f. **P2.4 aprovada visualmente pela direção artística, sujeita à confirmação final da usuária; refinamento individual dos glifos encerrado (sem P2.5).** Escolhas consolidadas: folhosas e bosques C2 nos dois modos (bosque sem halo interno no sépia), colinas suaves, juncos e rasteira nas versões refinadas, geometria compartilhada, terreno A + M2 e S3 inalterados; controles históricos preservados. **R-3 permanece pendente e registrada como aberta:** a aprovação interna não substitui a validação das referências externas; ela não bloqueia o P3.1, e bloqueia só a declaração de arte final das folhosas. **R-1 continua não recebida** (bloqueante para fidelidade ao impresso e para as colinas).
5g. **P3.1 autorizado** (2026-12-06): planejamento da distribuição procedural, três propostas (D1 planícies abertas, D2 mosaico temperado, D3 corredores fluviais), **sem posicionar símbolos**; entregue para aprovação: [P3-1-PLANEJAMENTO.md](p3/p3-1/P3-1-PLANEJAMENTO.md). Colinas suaves: zero nas três até haver região validada. Unidades padronizadas em KiB/MiB (os rótulos KB/MB dos documentos P2.3 e P2.4 foram corrigidos; os cálculos já eram binários). Composições experimentais só depois da aprovação do planejamento.
5h. **P3.1 aprovado; P3.2 (composições experimentais) entregue para avaliação visual** (2026-12-06): D1, D2 e D3 compostas nos dois modos, alvos atingidos sem déficit, D3 com atenuação refinada na borda norte, aceitador de diagnóstico equivalente ao real por testes, plano compartilhado entre modos, Terrasen invariante. Nenhuma distribuição aprovada como definitiva; Adarlan segue desligado por padrão. R-1 e R-3 abertas, zero colinas novas: [P3-2-COMPOSICOES.md](p3/p3-2/P3-2-COMPOSICOES.md).
5i. **P3.2 avaliada: D3 com a atenuação refinada é a direção preferida (provisória); D1, D2 e D3 original ficam como controles históricos.** **P3.3** entregue para avaliação visual: refinamento da D3 (D3a: corredor ripário com deriva + relevo dos dois modos evitado; D3r: D3a + clareiras no estilo da D2), colisões medidas pela tinta (caixa conservadora × colisão efetiva), ecótono norte com densidade-alvo e realizada medidas à parte, cinco sementes (11 canônica, 3/7/29/77 de estresse) e a sensibilidade da política de evitar o relevo; nada de P4, demo, merge ou Adarlan ligado por padrão. R-1 e R-3 abertas, zero colinas novas: [P3-3-REFINAMENTO-D3.md](p3/p3-3/P3-3-REFINAMENTO-D3.md).
5j. **P3.3 aprovado visualmente; D3r escolhida como distribuição final de Adarlan (sujeita à usuária), política estrita mantida, metas e clareiras mantidas, D3a como controle comparativo.** **P3.4** entregue para aprovação: impressão digital da D3r congelada (`7f407158`), controles preservados, solo livre em três medidas, custo da política estrita documentado, determinismo e zero colisões efetivas nas 5 sementes, fluxo aleatório original comprovadamente intacto, checklist de encerramento do P3. **R-1 e R-3 seguem abertas.** Adarlan desligado por padrão; sem P4, demo ou merge: [P3-4-CONSOLIDACAO-E-ENCERRAMENTO.md](p3/p3-4/P3-4-CONSOLIDACAO-E-ENCERRAMENTO.md).
5k. **P3 encerrado (P3.4 aprovado tecnicamente); D3r consolidada como distribuição escolhida pela direção artística; R-1 e R-3 formalmente abertas.** **P4 (integração vetorial) entregue para avaliação** (2026-12-07): os glifos da D3r passam pela camada vetorial genérica já existente (sem arquitetura própria de Adarlan); equivalência raster × SVG, alinhamento de 0 px, ordem global com Terrasen, ausência de duplicação, alternância de modos, ativação independente e "Adarlan desligado = comportamento anterior" verificados; uma correção de URL (`vetor=0`/`papel` preservados com só Adarlan); caminhos, bytes e tempos medidos sem otimizar (4.592 / 4.732 caminhos e 845 / 951 KiB por modo, bem abaixo do orçamento); ponto de atenção: alguns quadros longos no zoom com os dois biomas. Distribuição, glifos, paleta, relevo e clareiras inalterados; Adarlan desligado por padrão; sem demo e sem merge: [P4-INTEGRACAO-VETORIAL.md](p4/P4-INTEGRACAO-VETORIAL.md).
6. O R4 é **evidência indireta** de que o gerador aleatório compartilhado não foi consumido, não prova isolada (ver o documento do P1). O teste R4 permanece no portão.
