# ERILEA — Encerramento e homologação da P6

17/12/2026 · Registro da deliberação.

## Deliberação

A Carminha avaliou integralmente o relatório da P6 e o da homologação complementar e emitiu parecer técnico favorável à **homologação de P6.0, P6.1, P6.2 e P6.3, incluindo a medição complementar**. A P6.4 permanece adiada.

A publicação não faz parte desta deliberação: depende de autorização final da Raabe.

## O que está homologado

| Item | Resultado | Onde está a evidência |
|---|---|---|
| Listas de relevo, 4 sementes, em Chrome | idênticas bit a bit | `P6-RELATORIO.md` §5 |
| Raster e SVG, 14 cenários | idênticos byte a byte | `p6-identidade-antes.json`, `p6-identidade-depois.json` |
| Gerações de terreno por carga com Adarlan | 3 → 1; chamadas aninhadas 2 → 0 | os mesmos arquivos |
| Carga com os dois biomas, colorido | −49,4 % na mediana | `p6-carga-bruto.json` |
| Carga com os dois biomas, sépia | −52,2 % na mediana | `p6-carga-bruto.json` |
| Carga sem biomas | +0,42 % na mediana: **critério atendido** pela regra estabelecida antes da execução (`6427fa0`) | `P6-HOMOLOGACAO-COMPLEMENTAR.md`, `p6-carga-complementar-bruto.json` |
| Memória | pico −21 % com os dois biomas; nada adicional retido | `P6-RELATORIO.md` §6 |

## Ressalvas que acompanham a homologação

1. **Intervalo de confiança do cenário sem biomas.** Na bateria complementar, o IC de 95 % da diferença entre medianas vai de −9,52 % a +14,04 %. O critério aprovado é sobre a variação entre medianas e foi atendido; com 10 pares, a bateria **não exclui estatisticamente uma regressão maior que 5 %**.
2. **Dispersão da bateria original.** A bateria de 60 cargas foi marcada como não confiável pelo limite de 15 % fixado antes de rodar (DAM / mediana de 18,4 % e 18,8 % no cenário colorido com dois biomas). O ganho com Adarlan se sustenta porque os 20 pares melhoraram. Nessa bateria, o cenário sem biomas deu +5,13 %, 0,13 ponto acima do teto. Esse resultado permanece registrado; a bateria complementar não o substitui.
3. **Alcance das medições.** Um notebook, Chrome 159 desktop headless. Sem cronometragem em celular, Safari ou Firefox.

## Registros preservados

Os relatórios `P6-RELATORIO.md` e `P6-HOMOLOGACAO-COMPLEMENTAR.md`, os dados brutos das duas baterias e as duas capturas de identidade permanecem como foram entregues. Este documento não os altera.

## Pendências abertas

- **R-1** e **R-3** permanecem abertas. A P6 não as afeta nem as encerra.
- P6.4 adiada.
