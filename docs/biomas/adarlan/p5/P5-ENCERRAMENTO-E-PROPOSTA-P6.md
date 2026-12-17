# ERILEA — Encerramento do diagnóstico P5 e proposta da P6

17/12/2026 · Para avaliação da Carminha e aprovação da Raabe. **Nada havia sido implementado quando este relatório foi escrito.** Nenhum arquivo de produção, teste ou dado foi alterado para produzi-lo.

> **Desfecho (17/12/2026):** parecer favorável da Carminha à alternativa D; Raabe autorizou a execução de P6.0 a P6.3, sem P6.4, sem merge e sem deploy. O restante do documento está como foi avaliado.

**Resumo.** Com Adarlan ativo, cerca de metade do tempo de carga é gasta para descobrir onde ficam as montanhas e colinas padrão. Para isso o código renderiza o mapa mais duas vezes: recalcula um terreno idêntico, pinta milhões de pixels e joga tudo fora. Os mesmos 1.149 símbolos podem ser obtidos do terreno que já está em memória, sem pintar nada, e isso foi verificado bit a bit na semente 11. A recomendação é eliminar essas duas gerações (alternativa D), sem cache novo.

## 1. Estado do repositório

| Branch | Local | Remoto | Situação |
|---|---|---|---|
| `demo/adarlan` | `468307a` | `468307a` | Demo publicada. Sincronizada. **É a Production Branch: um push nela vai para o ar** |
| `demo/terrasen` | `a1fc322` | `a1fc322` | Versão anterior, referência de rollback. Sincronizada |
| `bioma-adarlan` | `3c5bd5a` | `4ac2061` | Desenvolvimento. **1 commit local não enviado**: o diagnóstico parcial da P5 |
| `v1.0.0` | `e34b710` | `81c78c9` | Base. **Local 1 commit atrás**: atualização do README feita no GitHub. Não foi tocada |

Sem alterações pendentes e sem stash no início desta sessão. O único arquivo novo é este relatório, não commitado, na `bioma-adarlan`.

Material da P5 recuperado, todo no commit `3c5bd5a`: relatório parcial, comparativos, cinco arquivos de dados brutos e os scripts em `tests/desempenho/p5/`.

## 2. Diagnóstico da P5

### O que está concluído

O gargalo de carregamento está identificado e explicado. A tabela abaixo **não exigiu medição nova**: é uma releitura dos intervalos já gravados em `p5-decomposicao-bruto.json` (Terrasen + Adarlan, colorido, vetorial, medianas de 5 rodadas, build instrumentado).

| Trecho | Tempo | Parte da carga | Necessário? |
|---|---:|---:|---|
| Geração do terreno do render real | 1,96 s | 22 % | sim |
| Sondagem colorida: **regerar o mesmo terreno** | 1,77 s | 20 % | **não** |
| Sondagem colorida: pintura e demais passos | 0,64 s | 7 % | **quase nada** |
| Sondagem sépia: **regerar o mesmo terreno** | 1,70 s | 19 % | **não** |
| Sondagem sépia: pintura e demais passos | 0,33 s | 4 % | **quase nada** |
| Todo o resto (campos de Adarlan, raster, JPEG, SVG, layout) | ~2,5 s | ~28 % | sim |
| **Total até o mapa visível** | **8,90 s** | 100 % | |

A observação do relevo soma 4,46 s. Dela, 3,47 s são terreno duplicado e 0,97 s são sobretudo pintura descartada. O padrão se repete nos oito cenários com Adarlan (observação entre 4,21 e 4,49 s).

Também está estabelecido que a **primeira troca de modo** (~2 s, depois ~0,1 s) é um problema separado: não depende de Adarlan, ocorre igual na referência `e34b710`, e cerca de 1,4 s dela é o terreno sendo gerado mais uma vez.

### Lacunas que permanecem

Nenhuma delas impede a P6, que trata do carregamento.

- Fluidez de zoom e pan, quadros longos, memória em uso: não medidos.
- Simulação com CPU limitada, rastros do Chrome, escalabilidade do SVG: não executados.
- Tempos em celular real: a demo abriu e funcionou no aparelho da Raabe, mas não foi cronometrada.
- Alternância decomposta: 2 rodadas de 5. Os 1,4 s acima são indicativos.
- O build instrumentado rodou 30–40 % mais lento que a matriz de carga, sem controle intercalado. Os valores acima valem como **proporções**; os tempos absolutos de referência são os da matriz de carga (6,1 a 8,4 s com os dois biomas, a frio).

## 3. Fluxo atual do relevo

```text
renderTerrain (render real)
├── gera o terreno                                    1,96 s   ← cálculo nº 1
└── pinta e planeja os biomas
    └── Adarlan.planejar
        └── relevoDeAmbosOsModos                      4,46 s
            ├── renderTerrain('colorido')
            │   ├── gera o terreno                    1,77 s   ← cálculo nº 2, idêntico
            │   ├── pinta 4 milhões de pixels         ┐
            │   ├── planeja Terrasen, desenha fundos  │ 0,64 s   descartado
            │   ├── desenha ondas, lagos, rios        ┘
            │   └── planeja os símbolos padrão → captura a lista → throw
            └── renderTerrain('classico')
                ├── gera o terreno                    1,70 s   ← cálculo nº 3, idêntico
                ├── pinta, planeja Terrasen, desenha  0,33 s   descartado
                └── planeja os símbolos padrão → captura a lista → throw
```

Referências: `src/lib/terreno.ts:40` (a observação), `src/lib/terreno.ts:68` (o terreno), `src/lib/terreno.ts:164` (símbolos do sépia), `src/lib/colorir.ts:514` (símbolos do colorido).

### O que é extraído

Só uma lista de `{ x, y, tipo, tam }` das montanhas e colinas padrão que não encostam em água, do colorido e depois do sépia, concatenadas. Na semente 11 são 1.149 itens. Ela tem um único consumidor: Adarlan, para não plantar árvores sobre o relevo preservado.

### De que ela depende

| Depende de | Por quê |
|---|---|
| Semente, largura, altura, `geo` | definem a elevação e o ruído |
| Nível de hidrografia, `hidrografia.json`, rios de `biomas.json` | símbolos que encostam em água ficam de fora |
| Zonas de `biomas.json` (geometria, `peso`, `glifos`) | decidem o tipo de símbolo no colorido |
| Posição do gerador aleatório | avança 1 sorteio por pixel (grão do papel) e, no colorido, mais os sorteios das ondas do mar |
| O código dos dois planejadores de símbolos padrão | passos de grade, limiares, ordem dos sorteios |

**Não depende de:** biomas ativos (Terrasen inclusive: a lista é capturada antes da substituição), paletas, texturas, modo que está na tela, `vetor`, `papel`, zoom ou idioma.

### O que pode ser compartilhado entre colorido e sépia

- **Igual nos dois:** elevação, ruído, lagos, rios, obstáculos de água.
- **Diferente nos dois:** a grade de símbolos (passo 22 no colorido, 26 no sépia), as regras de escolha e o estado do gerador aleatório. São duas listas legítimas; o que não se justifica é refazer o terreno e a pintura para obtê-las.

### O que invalidaria um resultado guardado

Mudança em qualquer linha da tabela de dependências. O item traiçoeiro é o gerador aleatório: **acrescentar um único sorteio antes dos símbolos, em qualquer pintor, muda a lista inteira.** Qualquer solução precisa de um teste que acuse isso.

### Verificação da hipótese central

Como a recomendação depende inteiramente dela, fiz uma verificação delimitada, fora do repositório, de poucos segundos: gerei o terreno uma vez, não criei canvas, não pintei, não ativei nenhum bioma, avancei o gerador aleatório e chamei os planejadores. Comparação com `tests/fixtures/relevo-padrao-semente11.json`:

- **1.149 de 1.149 símbolos idênticos bit a bit**, na mesma ordem, diferença máxima 0.

Alcance da prova: semente 11, `geo` v3, hidrografia `alta`, 2400×1680, em Node. A equivalência nas demais sementes e dentro do Chrome é critério de homologação da P6.

## 4. Alternativas

| | Ganho esperado na carga com Adarlan | Complexidade | Memória | Risco de regressão | Determinismo e invalidação | Próximos biomas | Testes e rollback |
|---|---|---|---|---|---|---|---|
| **A. Reaproveitar em memória** (guardar a grade de elevação) | ~3,5 s. Mantém a pintura descartada. Guardar só o *resultado* não ajuda: esse cache já existe (`SONDAGENS`) e não age na primeira carga | Baixa | +15,4 MiB retidos por grade | Baixo | Chave: semente, dimensões, `geo`. Chave incompleta serve terreno errado em silêncio | Ajuda, mas cada sondagem continua pintando | Igualdade de pixels. Rollback: reverter 1 commit |
| **B. Pré-processar o relevo** (JSON gerado no build) | ~4,3 s | Média: passo de build e verificação de validade | Desprezível; aumenta o download | **Médio-alto**: arquivo pode ficar velho sem ninguém notar; ponto flutuante gerado em Node pode divergir do calculado em outro navegador | Invalida com qualquer mudança de código ou dado da tabela de dependências. Uma versão por combinação de `geo` e hidrografia | Fraca: cada dado novo vira mais um artefato a manter | Teste de frescor obrigatório. Rollback: voltar à sondagem |
| **C. Separar geometria, observação e representação** (refatoração completa dos dois pintores) | ~4,2 s | **Alta**: mexe no coração de `terreno.ts` e `colorir.ts` | Neutra | **Alto**: muito código aprovado em movimento | Excelente no fim: dependências ficam explícitas | **A melhor** no longo prazo | Suíte de pixels completa. Rollback mais difícil: diff grande |
| **D. Derivar do fluxo existente** (passar ao cálculo do relevo o terreno já gerado; sem pintura) | **~4,0 a 4,3 s** (cerca de 45 % da carga) | Baixa a média: extrair o planejamento de símbolos do sépia do desenho e expor a contagem de sorteios | **Nenhuma adicional**; deixa de alocar dois canvas de 2400×1680 | Baixo a médio: o acoplamento com o gerador aleatório, coberto por teste de igualdade | Função pura do que já existe. **Nada para invalidar** | Boa: o custo deixa de crescer com os biomas. Hoje a chave da sondagem inclui os outros biomas ativos, então um terceiro bioma que peça o relevo pagaria mais duas renderizações (pela leitura do código; não medido) | Igualdade bit a bit com a função atual. Rollback: reverter 1 commit |
| **E. D, e depois A só para a troca de modo** | O de D, mais ~1,4 s na primeira troca de modo | Média, em dois passos independentes | +15,4 MiB, só no segundo passo | Baixo a médio | O de D; o cache do segundo passo tem chave de três campos | Boa | Cada passo com seu commit, homologado e reversível em separado |

Os ganhos em segundos são **estimativas** feitas subtraindo os trechos medidos no build instrumentado. Nenhuma alternativa foi implementada nem cronometrada no Chrome.

## 5. Recomendação

**D, com o mínimo de C necessário para ela. Depois, e só se o resultado justificar, o segundo passo de E.**

1. **D ataca a causa.** O problema não é faltar cache: é pedir uma renderização inteira quando se quer uma lista de coordenadas. A e B tornariam mais barato um trabalho que não precisa existir.
2. **É a que tem a melhor evidência.** É a única cujo resultado já foi reproduzido bit a bit antes de ser proposta.
3. **Não cria estado.** Sem artefato para envelhecer, sem chave de cache para errar.
4. **Não fecha a porta para C.** O planejamento de símbolos separado do desenho é o primeiro pedaço de C. O restante pode esperar o terceiro bioma mostrar de que precisa.

B eu descartaria por ora. C completa eu não faria agora: o ganho de carga é o mesmo de D, com muito mais código aprovado em risco.

## 6. Proposta de implementação da P6

Branch nova `p6-relevo`, a partir de `bioma-adarlan`. A `demo/adarlan` não participa; levar o resultado à demo é uma decisão posterior e separada.

| Etapa | O que faz | Sai quando |
|---|---|---|
| **P6.0** Caracterização | Nenhuma mudança de produção. Registra a saída da função atual nas sementes 11, 184, 21 e 37, no Chrome, e escreve o teste de igualdade | O teste passa contra o código atual |
| **P6.1** Planejar sem pintar | Separa, no sépia, a decisão dos símbolos do seu desenho; torna explícito o avanço do gerador (grão e ondas) em funções usadas tanto pelo pintor quanto pelo cálculo, para não haver duas cópias da regra | Pixels e SVG idênticos; a sondagem antiga ainda é a que roda |
| **P6.2** Trocar a fonte do relevo | `relevoDeAmbosOsModos` passa a receber terreno, ruído e obstáculos do render em curso. Remove as duas chamadas a `renderTerrain` | Critérios 1 a 4 abaixo |
| **P6.3** Homologação | Medição pareada curta (seção 7, critério 5), com autorização | Relatório para Carminha e Raabe. **Parada** |
| *P6.4 (opcional)* | Guardar a grade de elevação para a primeira troca de modo | Só com aprovação própria, depois de ver o resultado da P6.3 |

Um commit por etapa. Rollback de qualquer uma é um `git revert`.

Fora do escopo: workers, LOD, terceiro bioma, otimização de SVG, mudanças na demo.

## 7. Critérios de homologação

| | Critério | Aprovado se |
|---|---|---|
| 1 | Relevo | Lista idêntica bit a bit (itens, ordem, valores) à da função atual, nas sementes 11, 184, 21 e 37, no Chrome |
| 2 | Imagem | SHA-256 do raster e do SVG inalterados nos 14 cenários do build normal da P5. `mestre.json` intocado, sem regenerar golden |
| 3 | Composição | Impressão da D3r continua `7f407158`; mestre de Terrasen continua `8a7cb845`; suíte e portão completos passam |
| 4 | Estrutura (determinístico) | Uma carga com Adarlan gera o terreno **1 vez** (hoje 3) e faz **zero** chamadas aninhadas a `renderTerrain`. É este o teste que entra no portão, no lugar de qualquer limite de tempo |
| 5 | Tempo (homologação, fora do portão) | Antes e depois intercalados, mesma sessão, 10 pares, Terrasen + Adarlan em colorido e sépia: mediana até o mapa visível **cai pelo menos 35 %**, e o cenário sem biomas não piora mais de 5 %. São cerca de 60 cargas; **depende de autorização** |
| 6 | Memória | P6.0 a P6.3 sem estruturas novas retidas. P6.4, se aprovada: no máximo +16 MiB |

Se o critério 1, 2 ou 3 falhar em qualquer ponto, a etapa para e volta para diagnóstico. Não se ajusta golden para fazer passar.

R-1 e R-3 permanecem abertas. Esta proposta não as afeta.
