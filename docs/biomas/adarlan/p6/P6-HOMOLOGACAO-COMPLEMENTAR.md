# ERILEA — P6.3: homologação complementar (cenário sem biomas)

17/12/2026 · Branch `p6-relevo` · Para deliberação final da Carminha e da Raabe.

## Resultado

**Critério atendido.** A variação entre medianas foi de **+0,42 %**, contra o teto de +5 %. A dispersão ficou em 8,9 % e 7,3 %, contra o limite de 15 %.

## Procedimento

- Uma única bateria: cenário sem biomas, modo colorido, 10 pares, 20 cargas a frio, ordem dos builds alternada. Nenhuma carga foi descartada, repetida ou acrescentada.
- Os mesmos builds da P6 (`eb33f84` e `70f2618`), sem recompilar. O script confere o SHA-256 de cada bundle antes de rodar.
- O script e a regra de decisão foram commitados em `6427fa0`, antes da primeira carga. A regra é a da homologação original: inconclusivo se houver interrupção ou se DAM / mediana passar de 15 % em qualquer lado; caso contrário, atendido se a variação entre medianas for de até +5 %.

## Medianas e dispersão

Tempo até o mapa visível, em ms.

| | Antes | Depois |
|---|---:|---:|
| **Mediana** | **3.001** | **3.013** |
| q1 – q3 | 2.805 – 3.209 | 2.806 – 3.202 |
| Mínimo – máximo | 2.658 – 4.228 | 2.689 – 3.595 |
| Desvio absoluto mediano (DAM) | 268 | 219 |
| **DAM / mediana** (limite 15 %) | **8,9 %** | **7,3 %** |

| Indicador | Valor |
|---|---:|
| Variação entre medianas | **+0,42 %** |
| Mediana das variações pareadas | **−2,00 %** |
| Intervalo de confiança de 95 % (bootstrap pareado, diferença entre medianas) | **−9,52 % a +14,04 %** |
| Pares em que o build otimizado foi mais lento | 5 de 10 |

## Resultados individuais

| Par | Rodou primeiro | Antes (ms) | Depois (ms) | Variação |
|--:|---|--:|--:|--:|
| 1 | antes | 4.228 | 3.232 | −23,56 % |
| 2 | depois | 2.802 | 3.595 | +28,30 % |
| 3 | antes | 3.031 | 2.756 | −9,07 % |
| 4 | depois | 3.018 | 3.183 | +5,47 % |
| 5 | antes | 3.370 | 3.049 | −9,53 % |
| 6 | depois | 2.658 | 2.977 | +12,00 % |
| 7 | antes | 2.983 | 2.707 | −9,25 % |
| 8 | depois | 2.709 | 3.208 | +18,42 % |
| 9 | antes | 3.268 | 2.689 | −17,72 % |
| 10 | depois | 2.812 | 2.957 | +5,16 % |

## Condições da máquina

| | |
|---|---|
| Horário | 16:18 às 16:20, horário de Brasília |
| Hardware | Intel i5-1335U (12 núcleos lógicos), 7,7 GB de RAM |
| Energia | na tomada, plano "Alto desempenho", igual no início e no fim |
| Software | Windows 11, Chrome 159.0.8154.59 headless, 1280×760, Node 26.15.0 |
| Memória disponível antes das cargas | mínimo 864 MB, mediana 1.334 MB, máximo 1.423 MB |
| Uso de CPU antes das cargas (amostras de 2 s) | mínimo 3 %, mediana 8,5 %, máximo 44,1 % |
| Outros programas abertos | VS Code, Chrome do sistema, Defender (lista no JSON, início e fim) |

Memória do processo de renderização (medianas): pico de 176,5 → 177 MB; heap JS após GC 3,7 → 3,7 MB; buffers após GC 1,5 → 1,5 MB.

## Comparação com a bateria anterior

Mesmo cenário, mesmos builds, mesma análise.

| | Bateria anterior | Bateria complementar |
|---|---:|---:|
| Mediana antes | 3.896 ms | 3.001 ms |
| Mediana depois | 4.096 ms | 3.013 ms |
| Variação entre medianas | +5,13 % | **+0,42 %** |
| Mediana das variações pareadas | +2,90 % | **−2,00 %** |
| IC 95 % | −31,26 % a +9,64 % | −9,52 % a +14,04 % |
| DAM / mediana, antes | 13,7 % | 8,9 % |
| DAM / mediana, depois | 10,0 % | 7,3 % |
| Pares em que o otimizado foi mais lento | 6 de 10 | 5 de 10 |

Na bateria anterior, este cenário isolado estava dentro do limite de dispersão e acima do teto por 0,13 ponto. Ela foi reportada como inconclusiva porque, como um todo, excedeu a dispersão (no cenário colorido com dois biomas). Esse resultado permanece registrado como estava; a bateria complementar não o substitui.

## Leitura

- Pelo critério de homologação, sem alteração, o resultado é **atendido**.
- As duas baterias são compatíveis com ausência de diferença: a mediana pareada mudou de sinal entre elas e o build otimizado foi mais lento em cerca de metade dos pares.
- O intervalo de confiança vai até +14 %. Com 10 pares nesta máquina, a bateria não exclui estatisticamente uma regressão maior que 5 %; o critério aprovado é sobre a variação entre medianas, e é essa que está em +0,42 %.
- Há um efeito de posição dentro do par (a segunda carga tende a ser mais rápida: −9,5 % ou +12,0 % conforme quem rodou primeiro). A alternância, com 5 pares em cada ordem, existe para equilibrá-lo.

## Escopo

Nenhuma alteração no código de produção, nenhum golden regenerado, P6.4 não executada, nenhum merge, push ou deploy. Os cenários com Adarlan não foram repetidos.

## Arquivos

- `p6-carga-complementar-bruto.json`: amostras e condições.
- `tests/desempenho/p6/carga-complementar.mjs`: a bateria (recusa-se a rodar de novo sobre o resultado existente).
- `tests/desempenho/p6/analise-complementar.mjs`: recalcula todos os números acima a partir do JSON, sem carregar páginas. Aceita também `p6-carga-bruto.json`.
