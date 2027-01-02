# AlmayerWiki Launcher — extensão de browser

Launcher **offline** das ferramentas do AlmayerWiki. Clicar no ícone da extensão na
barra abre o app completo (com o botão flutuante e as ~300 ferramentas) **sem precisar
do site aberto** — a extensão carrega uma cópia local do site.

## Como funciona (resumo técnico)
- `app/index.html` é um **snapshot** do site, gerado por `sync.sh` a partir do
  `../index.html` (a fonte da verdade). O sync remove as fontes do Google (offline puro),
  neutraliza o service worker e injeta `src/app-shim.js` + a versão.
- O ícone da barra (`src/background.js`) abre `app/launcher.html`.
- `src/launcher.js` roda um **preflight** local: confere que o snapshot está completo
  (marcadores + tamanho). Se faltar algo, **bloqueia e avisa**; se estiver OK, carrega o app
  num iframe.
  - **Chromium**: o snapshot roda como *página sandbox* (`sandbox.pages` no manifest), que
    permite os scripts/`onclick` inline do site. Nesse contexto `localStorage`/`indexedDB`
    ficam isolados; o `app-shim` dá substitutos em memória (persistência por sessão).
  - **Firefox**: roda na origem da extensão (CSP com `'unsafe-inline'`), com storage real.
- **Atualização é opcional, não forçada**: o launcher compara a versão embutida com o último
  commit público do repo; se houver versão nova, mostra apenas um aviso "↑ atualização
  disponível". Offline/sem rede → nenhum aviso, uso normal. Para atualizar, rode `sync.sh`
  e recarregue a extensão.
- **Segurança**: sem `<all_urls>` e sem código remoto. A extensão fala com três servidores:
  api.github.com (teste opcional de atualização), mcp.nonplayer.bot (só quando você usa o painel
  Nonplayer) e tinab.tech (só quando você manda uma consulta pela ROSA). Com ela instalada, o painel do site também chega ao Nonplayer sem a ponte local:
  `src/np-relay.js` roda só na página do AlmayerWiki e repassa os pedidos a esse endereço fixo.
  A API key vem do painel em cada pedido e não é guardada pela extensão.

## Atualizar o snapshot (após mudar o site)
```bash
cd extension
./sync.sh
```
Depois recarregue a extensão no navegador.

## Instalar em modo desenvolvedor
**Chromium (Chrome/Edge/Brave/Opera/Vivaldi):**
1. Rode `./sync.sh` (gera `app/index.html`).
2. `chrome://extensions` → ative "Modo do desenvolvedor" → "Carregar sem compactação" → selecione a pasta `extension/`.

**Firefox:**
1. Rode `./sync.sh`.
2. `about:debugging#/runtime/this-firefox` → "Carregar extensão temporária" → selecione `extension/manifest.firefox.json`.
   (ou `web-ext run --source-dir extension` usando o manifesto do Firefox)

## Empacotar para publicação
```bash
cd extension
./build.sh          # gera dist/almayerwiki-chromium.zip e dist/almayerwiki-firefox.zip
```

## Arquivos
```
manifest.json            Chromium MV3 (sandbox.pages + CSP sandbox)
manifest.firefox.json    Firefox MV3 (CSP extension_pages com unsafe-inline)
src/background.js        abre a aba do launcher
src/launcher.js          preflight + carrega o app + aviso opcional de atualização
src/np-relay.js          repasse do painel Nonplayer do site
src/app-shim.js          injetado no snapshot: storage/indexedDB seguros no sandbox
app/launcher.html        casca do launcher (barra + iframe)
app/index.html           SNAPSHOT do site (gerado; NÃO editar à mão)
app/VERSION              versão do snapshot (gerado)
icons/                   ícones da extensão
sync.sh / build.sh       gerar snapshot / empacotar
```
