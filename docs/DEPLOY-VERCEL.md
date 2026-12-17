# Publicar a demonstração na Vercel

## Estado atual

| | |
|---|---|
| Endereço público | https://demo-erilea.aquifunciona.dev.br/ |
| Projeto na Vercel | `erilea-map` |
| **Production Branch** | **`demo/adarlan`** |
| Versão publicada em 17/12/2026 | `9c4c433` (P6 homologada), deployment `dpl_AV3LM6MKpELLWwp2UfovXayUCpqi` |
| Branches preservadas | `demo/terrasen` (demo anterior, só Terrasen) e `v1.0.0` (base) |

**Atenção: um push em `demo/adarlan` é um deploy de produção.** Um push em qualquer outra branch gera um deployment de preview. Para versionar algo sem provocar deploy, mantenha o commit local.

A demo é experimental: Terrasen e Adarlan ligados, R-1 e R-3 abertas. A performance da carga foi homologada na P6 (`docs/biomas/adarlan/p6/`), com as ressalvas registradas em `P6-ENCERRAMENTO.md`.

## O que a demo faz de diferente

| | Build normal (`npm run build`, `npm run dev`) | Build de demonstração (`npm run build:demo`, `npm run dev:demo`) |
|---|---|---|
| Terrasen | desligada, só com `?terrasen=A\|B\|C\|AB` | **ligada por padrão**: estilo A em cor e B no sépia, com `papel=1` (versão B aprovada) |
| Adarlan | desligada, só com `?adarlan=` | **ligada por padrão**: composição D3r, com a textura aprovada de cada modo (`A2d3r` no colorido, `A3d3r` no sépia) |
| Rodapé | igual ao da `v1.0.0` | uma linha a mais (PT/EN): "Demonstração experimental: Terrasen e Adarlan.", ou "Versão de demonstração: só Terrasen está refinada." com Adarlan desligada |
| Resto do mapa | idêntico | idêntico (geografia, hidrografia, lugares, rotas, interface) |

O comportamento da demo vem de uma variável de build, `VITE_DEMO=1`, lida do arquivo `.env.demo` quando o Vite roda com `--mode demo`. **Nenhum parâmetro de URL é necessário.**

Parâmetros de comparação (valem também na demo): `?terrasen=off`, `?adarlan=off`, `?terrasen=A|B|C|AB`, `&vetor=0` (símbolos no raster), `&papel=0|1|2`, `&estilo=classico`, `&geo=`, `&hidro=`. A URL só carrega `terrasen` ou `adarlan` quando o valor difere do padrão do build.

## Configuração

O `vercel.json` define tudo: `framework: vite`, `installCommand: npm ci`, `buildCommand: npm run build:demo`, `outputDirectory: dist`, fallback de SPA (todas as rotas servem `/index.html`; o estado fica na query) e cache imutável para `/assets/*`. Não há variáveis de ambiente a cadastrar: `VITE_DEMO` vem do `.env.demo` versionado, que não contém segredo.

## Publicar uma versão nova

1. Integre o trabalho aprovado numa branch local criada a partir de `origin/demo/adarlan`.
2. Rode `npm run portao` sobre o commit candidato. O hook de pre-push só aceita o commit que o portão selou.
3. Confira o build de demonstração (`npm run build:demo` e `npm run preview:demo`, em http://localhost:4173). O portão roda sobre o build normal e não cobre os padrões da demo.
4. Com a autorização de publicação, confirme que `origin/demo/adarlan` continua onde você partiu e envie o commit selado, em fast-forward:

```powershell
git push origin <commit-selado>:refs/heads/demo/adarlan
```

5. Espere o deployment de produção ficar **Ready**, confirme que o domínio aponta para ele e confira o site.

`npm run publicar` envia a branch atual. Só atualiza a produção se a branch atual for `demo/adarlan`; a partir de outra branch, cria um preview.

## Rollback

- **Imediato:** Vercel → Deployments → o deployment de produção anterior → *Instant Rollback*. Depois disso, a Vercel deixa de promover automaticamente os pushes seguintes até o rollback ser desfeito no painel.
- **Definitivo:** reverta o commit em `demo/adarlan` (para um merge, `git revert -m 1 <merge>`), rode o portão e publique.

## O que vai para o público (auditoria)

- `dist/` tem **3 arquivos**: `index.html`, um `.css` e um `.js`. Não há imagens, fontes locais nem dados do livro.
- O terreno é **gerado por código** no navegador; a costa não é decalque do mapa impresso. O mapa impresso e as folhas de comparação ficam em `referencia-local/`, que está no `.gitignore` e fora do build.
- Fontes: Cinzel e IM Fell English vêm do **Google Fonts** (licença SIL OFL). A página faz requisição a `fonts.googleapis.com` e `fonts.gstatic.com`; se isso for um problema de privacidade/LGPD, o caminho é hospedar as fontes localmente.
- Dependências: Leaflet (BSD-2), Vue, Pinia, vue-router, vue-i18n, simplex-noise (MIT). Ícones e textos são do projeto.
- Direitos: *Throne of Glass* e Erilea pertencem a Sarah J. Maas e aos seus editores. O aviso de projeto de fã está no rodapé e no README; textos das notas são originais, sem trechos dos livros. Nomes e posições seguem a edição brasileira como leitura pessoal.
- Indexação: nada impede os buscadores. Se não quiser que a demo apareça em buscas, acrescente `<meta name="robots" content="noindex">` (ou o cabeçalho `X-Robots-Tag`) antes de divulgar.

## Pendências técnicas

1. A fórmula do envelhecimento está duplicada (ver `docs/biomas/terrasen/PLANO-TERRASEN.md` §21).
2. `mask-image` não foi testado em Safari e Firefox reais (degrada para símbolos sem grão).
3. A primeira troca cor ↔ sépia de cada visita ainda pinta o outro modo na hora, o que leva alguns segundos. É o objeto da investigação da P6.4.
