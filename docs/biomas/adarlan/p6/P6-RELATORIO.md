# ERILEA — Relatório final da P6 (relevo)

17/12/2026 · Branch `p6-relevo` · Para homologação da Carminha e da Raabe. Sem push, sem merge, sem deploy. P6.4 não foi executada.

## Resultado em uma tabela

| Critério autorizado | Resultado | Situação |
|---|---|---|
| Listas de relevo idênticas nas 4 sementes, em Chrome | idênticas bit a bit (11, 184, 21, 37) | **atendido** |
| Raster e SVG idênticos nos 14 cenários | 14/14, SHA-256 completo | **atendido** |
| Uma geração de terreno por carga | 1 nos 14 cenários (eram 3 com Adarlan) | **atendido** |
| Zero chamadas aninhadas a `renderTerrain` | 0 nos 14 cenários (eram 2 com Adarlan) | **atendido** |
| Redução ≥ 35 %, dois biomas, colorido | −49,4 % na mediana | **atendido**, com a ressalva de dispersão abaixo |
| Redução ≥ 35 %, dois biomas, sépia | −52,2 % na mediana | **atendido** |
| Regressão ≤ 5 % sem biomas | +5,1 % na mediana, dentro do ruído | **inconclusivo** |
| Nenhuma estrutura adicional retida | heap e buffers após GC iguais | **atendido** |
| Portão completo | aprovado em `70f2618` | **atendido** |

A bateria de tempo terminou, mas **ficou marcada como não confiável pelo critério de dispersão fixado antes de rodar** (detalhes na seção 6). Ela não foi repetida nem ampliada.

## 1. Resumo da implementação

Adarlan precisa saber onde estão as montanhas e colinas padrão dos dois modos. Antes, o código descobria isso iniciando mais duas renderizações completas do mapa e abortando cada uma no meio. Agora ele planeja esses símbolos diretamente sobre o terreno do render em curso, com as mesmas funções que os pintores usam, sem pintar nada.

## 2. Arquitetura antes e depois

```text
ANTES
renderTerrain
├── gera o terreno
└── Adarlan pede o relevo
    ├── renderTerrain('colorido')  → gera o terreno de novo, pinta, planeja símbolos, throw
    └── renderTerrain('classico')  → gera o terreno de novo, pinta, planeja símbolos, throw

DEPOIS
renderTerrain
├── gerarTerreno  (uma vez: elevação, ruído, gerador após a geografia)
└── Adarlan pede o relevo, sobre esse mesmo terreno
    ├── colorido: cópia do gerador → reservarGrao → planejarOndas → planejarGlifos
    └── sépia:    cópia do gerador → reservarGrao → planejarGlifosClassico
```

Como as condições da Carminha foram atendidas:

- **Ordem e estado do gerador.** Cada modo lê uma cópia do gerador, a partir do ponto logo após a geografia, e faz os sorteios na ordem do pintor.
- **Regras de avanço centralizadas.** "Um sorteio por pixel" existe só em `reservarGrao`, usado pelos dois pintores e pelo relevo. Os sorteios das ondas existem só em `planejarOndas`, e os dos símbolos só nos dois planejadores. O passo do mulberry32 é uma constante nomeada, compartilhada entre sortear e pular.
- **Nenhum cache de terreno.** O terreno morre com o render. A memoização da lista de símbolos, que já existia, continua igual.
- **Refatoração mínima.** Fora o descrito, a única extração foi `hidrografiaDoTerreno`, que o relevo precisava e que estava duplicada nos dois pintores.

## 3. Arquivos alterados

| Arquivo | Alteração |
|---|---|
| `src/lib/terreno.ts` | `gerarTerreno`; separação dos símbolos sépia; relevo sobre o terreno em curso |
| `src/lib/colorir.ts` | `reservarGrao`, `hidrografiaDoTerreno`; ondas separadas em planejar e desenhar |
| `src/lib/geografia.ts` | `mulberry32` ganha `clonar()` e `pular(n)` |
| `src/lib/biomas/bioma.ts` | só um comentário, que descrevia o comportamento antigo |
| `src/lib/geografia.test.ts` | testes de `clonar` e `pular` |
| `tests/navegador/relevo-p6.pw.ts` | novo: igualdade nas 4 sementes e geração única (entra no portão) |
| `tests/fixtures/relevo-p6.json` | novo: impressões do relevo, gravadas com o código anterior |
| `tests/desempenho/p6/*.mjs` | novos: build, identidade, comparação e bateria (fora do portão) |

Nenhum golden foi regenerado. `mestre.json` não foi tocado. Nenhum dado artístico ou cartográfico foi alterado.

## 4. Commits por etapa

| Etapa | Commit | Conteúdo |
|---|---|---|
| Preparação | `eb33f84` | encerramento da P5 versionado (em `bioma-adarlan`, sobre o diagnóstico parcial `3c5bd5a`) |
| P6.0 | `a8e2adb` | caracterização e linha de base, sem mudança de produção |
| P6.1 | `f99d298` | separação entre planejamento e pintura; a sondagem antiga ainda rodava |
| P6.2 | `70f2618` | troca da fonte do relevo; fim das duas renderizações |
| P6.3 | commit deste relatório | scripts, resultados e relatório; nenhuma mudança em `src/` |

## 5. Evidências de equivalência

- **Relevo.** `relevo-p6.pw.ts` compara, em Chrome, a saída de `relevoDeAmbosOsModos` com os símbolos que os dois pintores realmente planejam (lista inteira, na ordem) e com o SHA-256 gravado antes da P6. Símbolos: 1.149, 1.133, 1.178 e 1.170 nas sementes 11, 184, 21 e 37. O teste fica no portão: um sorteio deslocado num pintor, no futuro, faz o portão falhar.
- **Imagem.** `p6-identidade-antes.json` (`eb33f84`) contra `p6-identidade-depois.json` (`70f2618`), builds de produção, Chrome 159.0.8154.59: raster e SVG idênticos nos 14 cenários.
- **P6.1 isolada.** A mesma comparação foi feita antes de fechar a P6.1: 14/14 idênticos, ainda com 3 gerações de terreno.
- **Valores congelados.** D3r `7f407158` e Terrasen `8a7cb845` continuam verificados pelos testes existentes, que passaram sem edição.

## 6. Performance

### Condições

60 cargas a frio (um processo novo do Chrome por carga), 10 pares por cenário, os dois lados de cada par em sequência e com a ordem alternada. Builds de produção gerados pelo mesmo script a partir de `eb33f84` e `70f2618`. Intel i5-1335U, 7,7 GB de RAM (931 a 1.766 MB livres durante a bateria), notebook na tomada, Windows 11, Chrome 159 headless, 1280×760, variante vetorial, semente 11. 15:51 às 16:00, horário de Brasília.

### Tempo até o mapa visível

| Cenário | Antes (mediana) | Depois (mediana) | Diferença | Variação |
|---|---:|---:|---:|---:|
| Terrasen + Adarlan, colorido | 11,43 s | 5,78 s | −5,65 s | **−49,4 %** |
| Terrasen + Adarlan, sépia | 11,47 s | 5,48 s | −5,98 s | **−52,2 %** |
| Sem biomas, colorido | 3,90 s | 4,10 s | +0,20 s | **+5,1 %** |

O tempo até ficar interativo foi igual ao tempo até ficar visível em todas as medianas.

### Resultados individuais (ms, pares 1 a 10)

| Cenário | Lado | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| T+A colorido | antes | 12454 | 13640 | 13529 | 9602 | 9308 | 9056 | 9326 | 11891 | 11694 | 11163 |
| | depois | 7304 | 9689 | 8450 | 4641 | 4697 | 4925 | 4916 | 5702 | 5862 | 5932 |
| T+A sépia | antes | 11613 | 12587 | 14773 | 9275 | 9759 | 8863 | 18204 | 11763 | 11322 | 11126 |
| | depois | 5703 | 5848 | 8807 | 6048 | 4278 | 4488 | 4495 | 5368 | 5420 | 5549 |
| Sem biomas | antes | 3985 | 9205 | 6222 | 3189 | 3360 | 3360 | 6960 | 3973 | 3818 | 3801 |
| | depois | 4221 | 6914 | 5245 | 3420 | 3684 | 3189 | 4277 | 4075 | 4116 | 3921 |

### Dispersão

| Cenário | Antes: q1–q3 | DAM / mediana | Depois: q1–q3 | DAM / mediana |
|---|---|---:|---|---:|
| T+A colorido | 9,40–12,31 s | **18,4 %** | 4,92–6,96 s | **18,8 %** |
| T+A sépia | 10,10–12,38 s | 14,9 % | 4,71–5,81 s | 10,3 % |
| Sem biomas | 3,47–5,66 s | 13,7 % | 3,74–4,26 s | 10,1 % |

DAM = desvio absoluto mediano. O limite fixado antes de rodar era 15 %.

### Como ler estes números

- **O ganho com Adarlan é confiável apesar da dispersão.** Os 20 pares com Adarlan melhoraram. A redução por par foi de 29,0 % a 52,0 % no colorido e de 34,8 % a 75,3 % no sépia. A dispersão é da máquina ao longo da sessão (os três primeiros pares foram lentos dos dois lados) e é muito menor que o efeito.
- **O cenário sem biomas não permite conclusão.** Os +5,1 % passam o teto por 0,1 ponto, mas a mediana das diferenças por par é +2,9 %, o intervalo de 95 % (bootstrap pareado) vai de −31 % a +10 %, e só a posição dentro do par move cerca de 5 %. Os dados não mostram uma regressão e também não a descartam no nível de 5 %. O resultado visual desse cenário é idêntico byte a byte e o número de sorteios e de gerações de terreno não mudou.
- **Os tempos absolutos não são comparáveis aos da P5**, medidos em outro dia e em outras condições. Só valem as comparações dentro desta bateria.

### Memória (medianas de 10 cargas)

| Cenário | Pico do processo de renderização | Heap JS após GC | Buffers após GC |
|---|---|---|---|
| T+A colorido | 290 → **230 MB** (−21 %) | 4,8 → 4,7 MB | 2,1 → 2,1 MB |
| T+A sépia | 292 → **231 MB** (−21 %) | 4,8 → 4,7 MB | 2,3 → 2,3 MB |
| Sem biomas | 178 → 177 MB | 3,7 → 3,7 MB | 1,5 → 1,5 MB |

### Gerações e chamadas

| Cenário | Gerações de terreno | Chamadas aninhadas a `renderTerrain` |
|---|---|---|
| Sem biomas, ou só Terrasen (6 cenários) | 1 → 1 | 0 → 0 |
| Com Adarlan, sozinha ou com Terrasen (8 cenários) | 3 → **1** | 2 → **0** |

Contadas pelas alocações de `Float32Array(2400 × 1680)`: cada `renderTerrain` faz exatamente uma.

## 7. Testes

Portão completo em `70f2618`, na primeira execução: testes unitários (37 s), typecheck e build (6 s), suíte de navegador em Chrome (519 s), todos com código 0. Depois desse commit só entraram scripts de medição, resultados e documentação.

## 8. Limitações remanescentes

- O critério de regressão sem biomas segue inconclusivo.
- Medido em um notebook, em Chrome desktop headless. Não houve cronometragem em celular, Safari ou Firefox.
- A primeira troca de modo continua gerando o terreno do outro modo (é o alvo da P6.4) e não foi medida aqui.
- A carga com os dois biomas ainda fica acima da carga sem biomas (planejamento de Adarlan, fundos e SVG). Não faz parte desta entrega.
- R-1 e R-3 permanecem abertas.

## 9. Recomendação sobre a P6.4

**Não executar agora.** O problema que motivava a série, a carga com Adarlan, está resolvido pela alternativa D. A P6.4 beneficiaria só a primeira troca de modo de cada visita, e o preço é manter cerca de 15 MiB retidos e introduzir o cache de terreno que esta entrega evitou. Eu só a reabriria se, com a P6 em uso, essa primeira troca incomodar.

## 10. Prontidão para publicação

**O código está pronto do ponto de vista técnico:** saída idêntica byte a byte, portão aprovado, carga com Adarlan pela metade e menor pico de memória.

Antes de publicar, há uma decisão e um passo:

1. **Decisão (Carminha e Raabe):** aceitar o critério sem biomas como inconclusivo, ou autorizar uma medição complementar só desse cenário, com a máquina ociosa.
2. **Passo:** `p6-relevo` sai de `bioma-adarlan`, e `demo/adarlan` tem commits próprios (indicador de carregamento, rodapé, padrão da demo). A publicação exige levar a P6 para a demo, rodar o portão no resultado e conferir a demo antes do push, que vai direto para produção.

## Como reproduzir

```powershell
node tests/desempenho/p6/preparar.mjs antes eb33f84
node tests/desempenho/p6/preparar.mjs depois 70f2618
node tests/desempenho/p6/identidade.mjs antes
node tests/desempenho/p6/identidade.mjs depois
node tests/desempenho/p6/comparar.mjs
node tests/desempenho/p6/carga.mjs
```

Dados brutos: `p6-carga-bruto.json`, `p6-identidade-antes.json`, `p6-identidade-depois.json`, nesta pasta.
