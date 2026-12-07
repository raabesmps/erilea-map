# P3.3 — Refinamento da D3 (Adarlan)

Escrito para: a direção artística e a usuária, que vão avaliar as pranchas. Semente de referência 11. Adarlan segue **desligado por padrão**. A D3 com a atenuação refinada é a direção preferida pela avaliação visual, **ainda provisória**. R-1 e R-3 seguem **formalmente abertas**, zero colinas novas, nenhuma alegação de fidelidade ao mapa impresso.

## 1. O que existe agora

| Id | Papel | O que é |
|---|---|---|
| D1, D2 | controle histórico | idênticos ao P3.2 |
| D3o | controle histórico | D3 com a atenuação original `sm(0,30; 0,65)` |
| D3 | controle histórico | D3 com a atenuação refinada (P3.2) |
| **D3a** | candidata | D3 + corredor ripário que **deriva** em relação à água + glifos **evitam o relevo padrão dos dois modos** |
| **D3r** | candidata | D3a + clareiras no estilo da D2 (sementes próprias 545–549) |

Os quatro controles geram **exatamente** o plano do P3.2: o teste compara a impressão digital das posições, tamanhos e variantes com a medida antes de qualquer alteração (73af7635, 4a46fd0e, aed5c6cd, 66b1a1a5) e confere que eles nem chegam a consultar o relevo. As metas dos refinamentos são as da D3 (26 isoladas, 6 bosques, 14 rasteiras, 10 juncos): a densidade geral não sobe. Parâmetro de URL: `?adarlan=A2d3a` ou `A2d3r` (e `A3…` no sépia).

Não é uma proposta completa nova: é a D3 com três ajustes pedidos, mais um estudo de sensibilidade.

## 2. Como o relevo é considerado (nos dois modos, plano único)

- **Observação:** o relevo padrão (montanhas e arcos de colina) é diferente em cada modo, porque o gerador aleatório do mapa está em estados distintos quando chega aos símbolos. `renderTerrain` passou a oferecer uma observação preguiçosa dos dois modos: cada modo roda com o seu próprio `mulberry32(semente)` e **para logo depois de planejar os símbolos padrão** (nada é desenhado, o fluxo aleatório do render real não é tocado). Só D3a e D3r pedem isso; é feita uma vez por terreno e fica em cache.
- **Conferência no navegador:** em ambos os modos, todo relevo realmente desenhado está na observação, e a observação é exatamente a união dos dois (485 símbolos só no colorido, 664 só no sépia, 1.149 no total; nenhuma coincidência).
- **Geometria real, não caixa:** montanha = triângulo cheio; arco de colina = a linha do arco (o chão sob o arco é vazio). O glifo novo é o **casco convexo do que ele de fato desenha** (curvas amostradas), igual nos dois modos. O primeiro modelo, círculos de raio proporcional ao tamanho, foi calibrado contra a tinta real e **rejeitado**: a tinta das folhosas chega a 2,65 vezes o parâmetro de tamanho (p99), muito além do círculo.
- **Aceitação:** o candidato que toca o relevo (folga de 2 px) é recusado e contado à parte (`recusasPorRelevo`), sem mexer nas regras do aceitador. A densidade-alvo é normalizada sobre as células que sobram, então a vegetação migra para os vizinhos em vez de falhar.
- Nada do relevo é removido, deslocado ou redesenhado.

## 3. Colisões: caixa conservadora × colisão visual efetiva

Medição pela **tinta** (alfa > 90, glifo rasterizado × relevo rasterizado, arco com 3 px de tolerância). Classes: **efetiva** (≥ 8 px² de tinta sobre tinta), **leve** (1–7 px²), **só-caixa** (as caixas se cruzam, a tinta não). Contra o relevo do próprio modo (o que se vê):

| | colorido: caixa / efetivas / leves / só-caixa | sépia: caixa / efetivas / leves / só-caixa |
|---|---|---|
| D3o | 18 / 10 / 3 / 5 | 21 / 9 / 0 / 12 |
| D3 | 19 / 10 / 3 / 6 | 21 / 10 / 0 / 11 |
| D3a | 1 / **0** / 0 / 1 | 3 / **0** / 0 / 3 |
| D3r | 1 / **0** / 0 / 1 | 3 / **0** / 0 / 3 |

Contra o relevo **do outro modo**, a D3 tem 10 efetivas no colorido e 11 no sépia, e D3a/D3r têm 0. Ou seja: as 19 e 21 interseções do P3.2 eram na maior parte **caixas conservadoras** (cerca de metade só-caixa ou leve), mas 10 em cada modo eram colisões visuais reais. Os pares só-caixa que restam em D3a/D3r (1 e 3) são caixas que se cruzam sem tinta sobre tinta. A caixa do glifo continua sendo gerada como diagnóstico; o planejamento usa o contorno.

## 4. O custo de evitar o relevo (ponto a decidir)

O relevo dos dois modos somados é denso, então evitá-lo por completo bloqueia muito chão:

| Política | Chão bloqueado só pelo relevo | Massa de densidade deslocada | Maior vazio por relevo (diâm.) | Efetivas (cor / sépia) | Aberto natural |
|---|---|---|---|---|---|
| **estrita (usada)**: folga 2 px, casco inteiro | 41,1% da pegada | 48,3% | 148 px | 0 / 0 | 13,2% |
| folga 2 px, casco a 85% | 37,9% | 44,6% | 136 px | 1 / 0 | 17,7% |
| folga 2 px, casco a 70% | 35,0% | 40,7% | 97 px | 1 / 0 | 19,3% |
| folga 0 px, casco a 70% | 29,9% | 34,0% | 70 px | 0 / 1 | 23,2% |

Leitura honesta: afrouxar a política não zera as colisões efetivas e só reduz parte do bloqueio. A política estrita foi mantida porque é a única com zero colisão efetiva nos dois modos. O "vazio" de 148 px é uma região densa em arcos de colina dos dois modos: nela o chão **não está nu**, tem relevo, mas as árvores saem dali. O aberto natural cai de 43,6% (D3) para 13,2% porque as células bloqueadas pelo relevo deixaram de contar como aberto; o maior espaço aberto natural cai de 101 para 48 px, mas se as células do relevo contarem como chão, o maior espaço contínuo passa a 152 px. Se a direção artística achar o preço alto, o caminho é a tolerância (acima) ou aceitar colisão leve com o relevo de um dos modos; não foi decidido nada disso.

## 5. Corredor ripário (itens 1 e 2)

A crista do corredor deixa de correr a uma distância fixa da água: ela oscila em ±16 px (semente 540), a faixa é um pouco mais larga e as interrupções são mais profundas (semente 541). A associação com a hidrografia é mantida (ainda é uma faixa em torno da água). Medido no plano inteiro:

| | Glifos ripários (≤ 70 px da água) | Alinhados (3 pontos quase em linha) | Maior cadeia (≤ 48 px) | CV do vizinho mais próximo |
|---|---|---|---|---|
| D3 | 15 | 7% | 5 glifos, 222 px, alongamento 14,5 | 0,43 |
| D3a | 11 | 0% | 4 glifos, 122 px, alongamento 5,1 | 0,47 |
| D3r | 11 | 0% | 3 glifos, 89 px, alongamento 3,3 | 0,45 |

A cadeia de 222 px da D3, longa e fina (alongamento 14,5), foi quebrada. Parte do ganho vem de haver menos glifos ripários (15 para 11), em parte pelo relevo. Nas quatro sementes de estresse a maior cadeia da D3r tem 0 a 4 glifos (a D3 chega a 7).

## 6. Clareiras da D2 na D3 (item 3)

D3r usa a lógica de clareiras da D2 (elipse com proporção, rotação e contorno ondulado), com menos e menores clareiras (até 6, raio 30–56 px, sementes 545–549), em trechos onde há corredor. Foram achadas 4 na semente 11. O efeito é **pequeno**: de D3a para D3r, 50 dos 56 glifos ficam iguais, 5 entram e 5 saem. A densidade geral não sobe (mesmas metas). Como o corredor já é esparso, a clareira só quebra agrupamentos locais; D3a, sem clareiras, já cumpre quase tudo. Prancha 8. Recomendação provisória: D3a basta, D3r é opcional.

## 7. Ecótono norte (atenuação refinada)

Densidade-alvo e densidade realizada medidas **à parte**, por faixa de peso de Adarlan (prancha 3; tabela completa em `refinamento.json`). As contagens por faixa são pequenas (poucas unidades por faixa), então as curvas realizadas oscilam ao redor das alvo; isso é amostragem, não erro de normalização.

Mudanças em relação à atenuação original, na semente 11 (pareando glifos da mesma camada a até 40 px):

| Comparação | Glifos antes → depois | Iguais | Deslocados | Adicionados | Deixaram de ser aceitos |
|---|---|---|---|---|---|
| D3o → D3, plano inteiro | 56 → 56 | 46 | 1 | 9 | 9 |
| D3o → D3, só ecótono (peso < 0,65) | 15 → 13 | 10 | 0 | 3 | 5 |
| D3o → D3r, só ecótono | 15 → 12 | 8 | 1 | 3 | 6 |
| D3 → D3a, plano inteiro | 56 → 56 | 25 | 8 | 23 | 23 |
| D3a → D3r, plano inteiro | 56 → 56 | 50 | 1 | 5 | 5 |

A refinada tira 2 glifos da borda e mexe pouco no resto; o grosso da mudança em D3a/D3r vem do relevo e da deriva do corredor, não do ecótono.

**Sementes** (prancha 9; só planejamento, terreno próprio de cada uma, relevo dos dois modos observado para cada semente). Canônica: 11. De estresse: 3, 7, 29, 77.

| Semente | Metas D3 / D3r | Colisões efetivas D3 → D3r (relevo dos dois modos) | Maior cadeia ripária D3 → D3r | Mudanças no ecótono D3o → D3 |
|---|---|---|---|---|
| 11 (canônica) | todas atingidas | 20 → 0 | 5 → 3 glifos | 10 iguais de 15, 3 adicionados, 5 deixaram de ser aceitos |
| 3 | todas atingidas | 46 → 0 | 7 → 0 | 6 de 6 iguais |
| 7 | todas atingidas | 20 → 0 | 7 → 4 | 5 iguais, 2 deixaram de ser aceitos |
| 29 | todas atingidas | 13 → 0 | 6 → 4 | 5 iguais, 1 deslocado, 1 adicionado |
| 77 | todas atingidas | 8 → 0 | 3 → 4 | 6 iguais, 1 adicionado |

Na semente 77 a maior cadeia da D3r (4 glifos) é maior que a da D3 (3). Nenhuma semente deixou déficit; em todas, D3r tem zero colisão efetiva contra o relevo dos dois modos. A semente 3, a pior para a D3 (46 colisões efetivas), foi resolvida sem déficit.

## 8. Métricas comparativas (semente 11)

| | Glifos | Árvores efetivas | Copas/10⁴ px² NO / NE / SO / SE | Aberto natural | SVG Adarlan (cor) | SVG total (cor) | SVG total (sépia) |
|---|---|---|---|---|---|---|---|
| D3o | 56 | 48 | 5,14 / 2,42 / 3,34 / 0,86 | 42,6% | 2.704 caminhos, 600,9 KiB | 4.724 caminhos, 843,9 KiB (15,7% / 20,6%) | 4.868, 900,4 KiB (16,2% / 22,0%) |
| D3 | 56 | 48 | 5,59 / 1,93 / 3,34 / 1,29 | 43,6% | 2.690, 595,7 KiB | 4.710, 838,7 KiB (15,7% / 20,5%) | 4.849, 894,4 KiB (16,2% / 21,8%) |
| D3a | 56 | 49 | 3,80 / 3,86 / 3,55 / 2,16 | 12,3% | 2.666, 593,3 KiB | 4.686, 836,3 KiB (15,6% / 20,4%) | 4.822, 889,4 KiB (16,1% / 21,7%) |
| D3r | 56 | 47 | 3,35 / 3,86 / 3,34 / 2,59 | 13,2% | 2.572, 570,7 KiB | 4.592, 813,7 KiB (15,3% / 19,9%) | 4.732, 871,5 KiB (15,8% / 21,3%) |

Percentuais do orçamento provisório R10 (30.000 caminhos, 4 MiB por modo); Terrasen: colorido 2.020 caminhos, 243 KiB; sépia 1.738 caminhos, 242 KiB. O custo é de rasterização do SVG, não limite superior do DOM vivo. Nenhuma otimização foi feita. Duas mudanças de distribuição saltam à vista: a D3a/D3r espalha mais (NE de 1,9 para 3,9; NO de 5,6 para 3,4–3,8), e o "aberto natural" baixa por causa do relevo (seção 4).

## 9. Pranchas (colorido e sépia, mesma semente)

1. `1-d3-original-x-refinada-*`: D3o, D3, D3a, D3r, mesmo enquadramento (0,8×).
2. `2-escalas-d3-d3r-*`: 1×, 0,5×, 0,35×, 0,25×.
3. `3-transicao-norte-*`: recorte ampliado (1,25×) com o gráfico alvo × realizado.
4. `4-montanhas-ao-sul-*`: recorte ampliado (2×) com o relevo, o contorno real dos glifos e as colisões. O recorte (1380, 560, 440 × 340) é a janela com mais montanhas junto de glifos novos; a pegada de Adarlan em si tem 0 montanhas, as montanhas são a cadeia a oeste.
5. `5-colisoes-remanescentes-*`: D3, D3a, D3r, caixa × tinta.
6. `6-mapa-continental-d3r-*` e `6b-mapa-continental-d3-x-d3r-*`: mapa completo (0,58×), Adarlan desligado × D3r e D3 × D3r, para a identidade de Adarlan ao lado de Terrasen.
7. `7-vegetacao-riparia-*`: D3 × D3a × D3r junto do rio, com as cadeias de alinhamento.
8. `8-clareiras-d3r-*`: D3a × D3r × D3r com o contorno nominal das clareiras (sem a oscilação).
9. `9-sementes-canonica-e-estresse.jpg`: onde ficam os glifos nas 5 sementes (D3 cinza, D3r colorido, vermelho = bloqueado pelo relevo).

Dados completos, inclusive o relatório por camada e a sensibilidade: `refinamento.json`. Gerador: `tests/adarlan/refinamento-p33.mjs` (porta 5201). O relevo observado da semente 11 está em `tests/fixtures/relevo-padrao-semente11.json` (dado real, usado pelos testes sem navegador).

## 10. O que não foi feito

Nada de P4, a demo não foi atualizada, Adarlan não foi ligado por padrão, sem merge, valores mestre preservados (hash mestre de Terrasen verificado com D3a e D3r ligadas), sem otimização do SVG e sem decisão sobre a política de tolerância.
