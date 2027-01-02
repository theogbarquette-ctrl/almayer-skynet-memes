# Testes — AlmayerWiki

Roda inteira no CI a cada push. `npm test` roda os testes sem navegador e `npm run test:smoke`, os com navegador
(`npm ci` antes). `tests/run.mjs` acha os arquivos `*.test.js` sozinho; teste com navegador usa `./browser.js`, que
cai no Google Chrome da máquina se o Chromium do Playwright faltar, e falha se não houver nenhum.

## Rodar localmente

```bash
node tests/site-tools.test.mjs   # catálogo: schema, slugs, fases, menu e índice em dia com data/tools.json
node tests/catalog-page.test.js # catalog.html: busca, filtros, links diretos e cache (Playwright)
node tests/bancada.test.js     # tools/bancada.html: resultados contra vetores e contra o Node, e a tela (Playwright)
node tests/check-scripts.js   # sintaxe de cada bloco <script> inline do index.html
node tests/invariants.test.js # botões mortos, IDs duplicados, integridade da suíte/FLAB
node tests/solver.test.js     # solver de desafios Moltbook (casos reais + corpus)
node tests/nonplayer.test.js  # rotas da ponte Nonplayer (queda, pausa, repetição)
node tests/codigos.test.mjs   # mural de códigos: leitura do feed, validade e falhas
node tests/update.test.js     # service worker: quem já visitou recebe a versão nova (Playwright)
node tests/offline.test.js    # cache offline: publicação nova chega sem mexer no sw.js (Playwright)
node tests/tinab.test.js      # consulta da ROSA ao Tinab: prévia, envio único, leitura e ponte
node tests/rosa-tools.test.js # a ROSA usando as ferramentas pelo chat (precisa do Playwright; --lista mostra o que ela sabe)
```

## O que cobre

- **`check-scripts.js`** — compila (sem executar) cada bloco `<script>` inline do
  `index.html` via `vm.Script`. Pega erro de sintaxe antes do deploy.
- **`invariants.test.js`** — checa invariantes estáticos do `index.html`: nenhum
  `onclick` chama função inexistente (botão morto), sem IDs de elemento duplicados,
  e a suíte continua íntegra (≥40 páginas, ≥250 ferramentas, FLAB e ferramentas-chave
  presentes). Pega regressões que a sintaxe não vê.
- **`smoke.test.js`** — abre cada página, dispara o clique de todos os botões de ferramenta e falha se algum não
  receber o clique ou lançar erro.
- **`solver.test.js`** — extrai `_solveChallenge` do `index.html` vivo
  (`extract-solver.js`, sem cópia manual que possa divergir) e valida:
  1. **18 desafios reais** capturados do log do modo autônomo — todos devem
     acertar na **1ª resposta** (o servidor queima o código após um erro).
  2. **Corpus sintético** ofuscado e determinístico (RNG semeado) — limiar de
     regressão de 90% na 1ª resposta.
  3. **Telemetria** (`lastParse`) — operador explícito ⇒ confiança `high`.

## Ensinar uma ferramenta nova à ROSA

A lista vem do menu (`window.SITE_TOOLS`), então a ferramenta nova já aparece para ela como
"ainda não conhece". Em `ROSA_TOOLS`, no `index.html`, acrescente uma entrada em `RUN` (com uma frase
de exemplo, e o resultado esperado em `rosa-tools.test.js`) ou uma explicação em `GUIDE`.

## Telemetria de falhas no runtime

Erros de verificação em produção ficam num ring buffer no `localStorage`
(`mb_fail_log`, cap 80). Inspecione no console MSF do site:

```
challenge <texto do desafio>   # sandbox: nums/ops/pista/confiança/candidatos
mbfails                        # últimas falhas registradas
mbfails clear                  # limpa o log
```
