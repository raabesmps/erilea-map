# P3.4 — Consolidação e encerramento do P3 (Adarlan)

Escrito para: a direção artística e a usuária, que vão aprovar o encerramento. Semente de referência 11. **A composição visual aprovada não foi alterada**: esta etapa só registra, congela e mede. Adarlan segue desligado por padrão. R-1 e R-3 seguem **formalmente abertas**; zero colinas novas; nenhuma alegação de fidelidade ao mapa impresso.

## 1. Decisões registradas

**Artísticas** (direção artística, após a avaliação visual do P3.3; sujeitas à aprovação da usuária):

1. **D3r é a distribuição final de Adarlan.** Motivos: menor alongamento das cadeias ripárias, agrupamentos menos lineares, melhor equilíbrio visual.
2. As metas atuais ficam: 26 árvores isoladas, 6 bosques, 14 rasteiras, 10 juncos.
3. As clareiras da D3r ficam (até 6 por plano, 4 na semente 11).
4. Não aumentar a densidade nem preencher artificialmente os espaços abertos. Não criar novas candidatas.
5. A escolha é artística: não é prova de fidelidade ao mapa impresso nem de correção ecológica.

**Técnicas:**

1. **Política estrita de colisão com o relevo:** casco inteiro do glifo, folga de 2 px e **união** do relevo padrão dos dois modos. Ela garante um plano único (mesmas posições, tamanhos, famílias, variantes e geometria nos dois modos) sem nenhuma colisão efetiva em nenhum dos modos.
2. Controles históricos preservados: D1, D2, D3o, D3 e D3a (a D3a é o controle comparativo da D3r).
3. O relevo padrão não é alterado, removido nem redesenhado; geografia, hidrografia e Terrasen não são tocados.

## 2. Impressão digital congelada

Função de posição, tamanho e variante de cada glifo (`tipo:x,y,tam,v` com 4 casas, FNV-1a), semente 11, relevo observado dos dois modos (1.149 símbolos: 485 só no colorido, 664 só no sépia):

| Plano | Impressão | Glifos | Onde está travada |
|---|---|---|---|
| **D3r** (final) | `7f407158` | 56 | `distribuicao-p33.test.ts`; conferida no navegador nos dois modos |
| D3a (controle comparativo) | `6e84da74` | 56 | idem |
| D1 | `73af7635` | 57 | `distribuicao.test.ts` / `distribuicao-p33.test.ts` |
| D2 | `4a46fd0e` | 88 | idem |
| D3 | `aed5c6cd` | 56 | idem |
| D3o | `66b1a1a5` | 56 | idem |

O teste também prova que o plano da D3r é o mesmo no colorido e no sépia (`A2d3r` e `A3d3r`) e que pedir duas vezes dá a mesma impressão. Impressões das sementes de estresse (plano, sem render): 3 `24bd72ed`, 7 `73267db0`, 29 `7c431135`, 77 `bb1d7bbb`; ficam registradas aqui e em `fechamento.json` (não são travadas por teste de unidade porque exigem o navegador para observar o relevo).

## 3. Solo livre: três medidas separadas

Footprint de Adarlan (sem a pegada de Terrasen e sem água): 165.708 px². Medida **por tinta** = células de 6 px sem tinta de glifo novo nem de relevo padrão **do modo** (alfa > 90), com o que cada modo realmente desenha.

| Proposta | (a) Indisponível para vegetação (regras + relevo) | (b) Aberta natural segundo o planejador | (c) Visualmente aberta, colorido | (c) Visualmente aberta, sépia |
|---|---|---|---|---|
| D3 (controle) | 22,1% (regras 22,1%, relevo 0%) | 43,6% | 80,8% | 73,7% |
| D3a (controle) | 62,6% (regras 22,0%, só relevo 41,1%) | 12,3% | 80,2% | 72,6% |
| **D3r (final)** | 62,6% (regras 22,0%, só relevo 41,1%) | 13,2% | **80,3%** | **72,7%** |

Mais para a D3r: tinta de glifo cobre 14,2% das células nos dois modos; tinta só de relevo, 5,4% (cor) e 13,1% (sépia); maior círculo visualmente aberto 108 px (cor) e 99 px (sépia). O chão que o planejador chama de indisponível é, em 82,9% (cor) e 70,7% (sépia), **visualmente aberto**: sem nenhuma tinta. As três medidas respondem a perguntas diferentes e não devem ser somadas ou confundidas.

## 4. Custo da política estrita (documentado, não corrigido)

Medido no P3.3, semente 11, D3r:

- O relevo dos dois modos bloqueia **41,1%** da pegada para vegetação; **48,3%** da densidade-alvo da D3 estava em células agora bloqueadas e migrou para as demais.
- Maior vazio causado só pelo relevo: 148 px de diâmetro. É uma região densa em arcos de colina dos dois modos: o chão ali tem relevo, só não recebe árvores.
- O aberto natural segundo o planejador cai de 43,6% (D3) para 13,2%, porque as células do relevo deixam de contar como aberto; a leitura **visual** quase não muda (80,8% → 80,3% no colorido, 73,7% → 72,7% no sépia).
- Sensibilidade (P3.3): afrouxar a política (casco a 85% ou 70%, folga 0) reduz o bloqueio para 30–38%, mas deixa 1 colisão efetiva em um dos modos. Não foi aplicado nada disto: a política estrita é a decisão.
- Nenhum ajuste de custo foi tentado nesta etapa.

## 5. Sementes: determinismo, déficit e colisões

D3r, plano calculado **duas vezes do zero** (cache do plano e cache do relevo limpos entre as execuções):

| Semente | Determinístico | Relevo observado igual | Déficit | Colisões efetivas (união dos dois modos) | Leves | Só-caixa |
|---|---|---|---|---|---|---|
| 11 (canônica) | sim | sim | 0 | **0** | 0 | 4 |
| 3 (estresse) | sim | sim | 0 | **0** | 0 | 9 |
| 7 (estresse) | sim | sim | 0 | **0** | 0 | 5 |
| 29 (estresse) | sim | sim | 0 | **0** | 0 | 4 |
| 77 (estresse) | sim | sim | 0 | **0** | 0 | 1 |

Na semente 11 as colisões também foram medidas contra o relevo de **cada modo separadamente** (tinta × tinta): 0 efetivas e 0 leves no colorido e no sépia. Nas sementes de estresse a medida é contra a **união** dos dois modos, que é um superconjunto do que cada modo desenha, então zero na união implica zero em cada modo.

**Ressalva preservada (semente 77):** a maior cadeia ripária da D3r tem 4 glifos (77 px) e a da D3 tem 3 (88 px): é a única semente em que a D3r não reduz a cadeia. Resultado do P3.3, mantido sem alteração; nas outras sementes a D3r reduz a maior cadeia (semente 3: 7 → nenhuma com 3 ou mais glifos; 7: 7 → 4; 29: 6 → 4; 11: 5 → 3). As demais conclusões do P3.3 (ecótono, mudanças por semente) ficam como estão em `p3-3/refinamento.json`.

## 6. Fluxo aleatório do render original, Terrasen e valores mestre

- **A observação e o cache do relevo não interferem no render original.** Cada modo é observado com o seu próprio gerador `mulberry32(semente)`, parado logo após planejar os símbolos padrão. Verificado no navegador: a imagem de um render só com Terrasen tem o mesmo hash antes de observar, depois de observar e cachear, e depois de limpar o cache, nos dois modos (cor `d52b7e76`, sépia `bf7cc67c`). Os símbolos padrão e o plano de Terrasen de um render com D3r ligada são **idênticos** aos de um render com Adarlan desligado, nos dois modos. Se o fluxo aleatório tivesse sido consumido, os símbolos padrão mudariam.
- **Terrasen e mestre:** o teste do plano de Terrasen contra o hash mestre `8a7cb845` passa com D3a e D3r ligadas (e com qualquer ordem de bioma pedida); `mestre.json › atualizacoes` continua vazio; o portão (unitário, build e navegador) é o que confirma os valores mestre na publicação.
- **Controles:** D1, D2, D3o, D3 e D3a geram o plano do P3.2/P3.3 (impressões da seção 2).
- **Só D3a e D3r consultam o relevo;** os demais nem o pedem (teste).

## 7. Custo SVG (sem otimização)

D3r, colorido / sépia, orçamento provisório R10 (30.000 caminhos, 4 MiB por modo): Adarlan 2.572 / 2.994 caminhos (570,7 / 629,5 KiB); com Terrasen 4.592 / 4.732 caminhos (813,7 / 871,5 KiB), ou seja 15,3% / 15,8% dos caminhos e 19,9% / 21,3% dos bytes. O custo é de rasterização do SVG, não limite superior do DOM vivo.

## 8. Checklist de encerramento do P3

**Concluído**

- [x] P3.1 planejamento aprovado; P3.2 composições D1, D2, D3 entregues; P3.3 refinamento aprovado visualmente; D3r escolhida (sujeita à usuária).
- [x] Metas de distribuição mantidas; sem déficit na semente canônica nem nas quatro de estresse.
- [x] Plano compartilhado entre os modos (posições, tamanhos, famílias, variantes, geometria), sem replanejar na troca de modo.
- [x] Sementes independentes ≥ 500, documentadas; sem consumo do gerador aleatório do mapa; ordem de colocação bosques → isoladas → rasteiras → juncos; Terrasen primeiro.
- [x] Aceitador de diagnóstico equivalente ao real (regras compartilhadas, testado).
- [x] Relevo padrão preservado, considerado nos dois modos; zero colisões efetivas (cor e sépia); zero colinas novas.
- [x] Terrasen intacto (hash mestre 8a7cb845, plano idêntico com ou sem Adarlan); valores mestre preservados.
- [x] Impressão digital da D3r congelada; controles históricos congelados.
- [x] Determinismo verificado em 5 sementes, com cache limpo; fluxo aleatório original comprovadamente intacto.
- [x] Métricas de solo livre separadas em três (indisponível, aberto natural do planejador, visualmente aberto por tinta e por modo).
- [x] Custo da política estrita documentado; sementes de estresse e a ressalva da semente 77 preservadas.
- [x] Custo SVG medido por modo, dentro do orçamento provisório R10; unidades em KiB/MiB.
- [x] Adarlan desligado por padrão; demo não atualizada; sem merge; sem P4; sem otimização.

**Pendências formais (não bloqueiam o encerramento técnico do P3, bloqueiam o que está indicado)**

- [ ] **R-1:** referência do mapa impresso (não recebida). Bloqueia qualquer alegação de fidelidade ao impresso e a decisão sobre colinas suaves em Adarlan.
- [ ] **R-3:** referências externas para as folhosas. Bloqueia declarar a arte final das folhosas; a aprovação artística interna não a substitui.
- [ ] **Aprovação da usuária** da D3r como distribuição final.
- [ ] Decisão sobre ativar Adarlan por padrão, atualizar a demo e fazer merge: fora do P3, não iniciada.

## 9. O que mudou no código nesta etapa

Somente o necessário para travar e medir: testes de impressão digital, um gancho `limparSondagensDeRelevo` em `terreno.ts` para forçar nova observação (diagnóstico), exportação de funções de medida nas páginas geradoras e o gerador `tests/adarlan/fechamento-p34.mjs` (porta 5202). Nenhuma linha do planejamento, dos glifos ou do relevo foi alterada; os dados completos estão em `fechamento.json`.
