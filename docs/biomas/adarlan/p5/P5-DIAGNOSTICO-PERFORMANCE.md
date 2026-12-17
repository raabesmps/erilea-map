# P5 — Diagnóstico de performance de Adarlan (PARCIAL)

**Situação em 10/12/2026: P5 aberto.** A bateria foi interrompida para priorizar a publicação experimental de 11/12. Nenhuma otimização foi implementada, nenhum arquivo do aplicativo foi alterado e a homologação de performance fica para depois. R-1 e R-3 continuam abertas.

Tabelas completas: [P5-COMPARATIVOS.md](P5-COMPARATIVOS.md). Dados brutos: arquivos `p5-*-bruto.json` desta pasta.

## O que foi medido

| Medição | Amostras | Situação |
|---|---|---|
| Identidade visual entre build normal e instrumentado | 14 cenários | completa: saída idêntica nos 14 |
| Carga a frio e com cache aquecido, 20 cenários | 400 (10 por cenário e condição) | completa |
| Decomposição da carga | 70 (5 por cenário) | completa |
| Alternância colorido ↔ sépia | 100 (5 por cenário) | completa |
| Alternância decomposta | 28 (2 por cenário, de 5 previstas) | **parcial** |

## Resultados

### 1. Adarlan triplica o tempo de carga

Mediana até o mapa visível, carga a frio, variante vetorial:

| Biomas ativos | Colorido | Sépia |
|---|---|---|
| nenhum | 2,8 s | 1,7 s |
| Terrasen | 3,2 s | 2,1 s |
| Adarlan | 6,2 s | 5,8 s |
| Terrasen + Adarlan | 8,4 s | 6,1 s |

A dispersão é grande: com Adarlan os máximos chegam a 10–12 s. A carga é uma tarefa quase única na thread principal, então a página não responde até o mapa aparecer. Raster e vetorial têm tempos da mesma ordem.

### 2. Gargalo confirmado: a observação do relevo

Na decomposição (build instrumentado, medianas, colorido, vetorial):

| Etapa | Terrasen | Terrasen + Adarlan |
|---|---|---|
| Geração do terreno | 1,9 s | 2,0 s |
| **Observação do relevo (2 sondagens)** | — | **4,5 s** |
| Campos espaciais de Adarlan | — | 0,6 s |
| Planejamento e aceitação dos glifos | — | 0,1 s |
| Renderização raster | 0,6 s | 0,9 s |
| Construção e inserção do SVG | < 0,05 s | < 0,05 s |
| **Total até visível** | **3,2 s** | **8,9 s** |

Cerca de 4,5 dos 5,7 s de diferença vêm de `relevoDeAmbosOsModos`, que executa a geração do terreno mais duas vezes para observar o relevo. O SVG não é o problema da carga.

### 3. A primeira troca de modo leva cerca de 2 s em qualquer cenário

1,8 a 2,5 s na primeira troca e cerca de 0,1 s nas seguintes. Acontece também sem bioma nenhum e na referência `e34b710`, portanto **não é causado por Adarlan**. Na decomposição parcial (n = 2), cerca de 1,4 s são a nova geração do terreno.

### 4. Terrasen não piorou

Os tempos sem Adarlan são compatíveis com os da referência imutável `e34b710`, dentro da dispersão observada.

## Ambiente e limitações

- Samsung 750XGK, Intel i5-1335U, 8 GB de RAM, Intel Iris Xe (driver 31.0.101.4953), 1920×1080, Windows 11 Home 10.0.26300, plano "Alto desempenho", na tomada.
- Node 24.18.0, Vite 8.3.8, Chrome 158 headless com GPU real, viewport 1280×760, DPR 1, semente 11, `papel=1`.
- Builds de produção servidos localmente, sem compressão; Google Fonts bloqueado.
- **Memória livre baixa** (cerca de 0,7 a 1,6 GB). Com menos de 0,7 GB os tempos ficam 2 a 5 vezes maiores; uma rodada de decomposição nessa condição foi descartada e refeita.
- A carga e a decomposição foram medidas em horários diferentes, e a decomposição saiu cerca de 30–40 % mais lenta. Não foi verificado se é a instrumentação ou o estado da máquina: use a decomposição para **proporções**, e a matriz de carga para **tempos absolutos**.
- Só desktop e só Chrome. **Nenhum celular real**, Safari ou Firefox.

## Pendências

- Fluidez (zoom, pan, quadros longos, long tasks, memória).
- Simulação com CPU 4× mais lenta.
- Rastros do Chrome.
- Escalabilidade (caminhos, elementos, bytes por glifo, curva sintética).
- Alternância decomposta: completar as 5 rodadas.
- Controle intercalado entre build normal e instrumentado.
- Critérios de aceitação e propostas de otimização.

Os scripts de fluidez, CPU limitada, rastros e escala estão escritos em `tests/desempenho/p5/`, mas **nunca foram executados**.

## Como retomar

Pelo PowerShell, na raiz do projeto, com pelo menos 1,2 GB de memória livre:

```powershell
node tests/desempenho/p5/preparar.mjs                 # só se .portao/p5/ não existir
node tests/desempenho/p5/alternancia.mjs --decompor
node tests/desempenho/p5/fluidez.mjs --n 3
node tests/desempenho/p5/fluidez.mjs --cpu 4
node tests/desempenho/p5/rastros.mjs
node tests/desempenho/p5/escala.mjs
node tests/desempenho/p5/relatorio.mjs
```

Não é preciso repetir a carga, a decomposição nem a alternância simples.
