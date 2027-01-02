/* background — abre/foca a aba do launcher quando o ícone da barra é clicado.
 * Compatível com Chromium (service_worker) e Firefox (background.scripts). */
'use strict';
var api = (typeof globalThis !== 'undefined' && globalThis.browser) || (typeof browser !== 'undefined' && browser) || chrome;

var LAUNCHER = 'app/launcher.html';

function openOrFocus() {
  var url = api.runtime.getURL(LAUNCHER);
  api.tabs.query({}, function (tabs) {
    var existing = (tabs || []).filter(function (t) {
      return t.url && (t.url === url || t.url.indexOf(api.runtime.getURL('app/')) === 0);
    })[0];
    if (existing) {
      api.tabs.update(existing.id, { active: true });
      if (existing.windowId != null && api.windows && api.windows.update) {
        api.windows.update(existing.windowId, { focused: true });
      }
    } else {
      api.tabs.create({ url: url });
    }
  });
}

if (api.action && api.action.onClicked) {
  api.action.onClicked.addListener(openOrFocus);           // Chromium MV3
} else if (api.browserAction && api.browserAction.onClicked) {
  api.browserAction.onClicked.addListener(openOrFocus);    // fallback
}

// Repasse ao servidor MCP do Nonplayer (pedido por src/np-relay.js ou pelo
// launcher). O destino é fixo: nenhuma página escolhe para onde a chamada vai.
var NP_MCP_URL = 'https://mcp.nonplayer.bot/mcp';
api.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || msg.np !== 'mcp' || sender.id !== api.runtime.id) return;
  var headers = { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream' };
  if (msg.token) headers['Authorization'] = 'Bearer ' + msg.token;
  fetch(NP_MCP_URL, { method: 'POST', headers: headers, body: String(msg.body), cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(28000) })
    .then(function (r) { return r.text().then(function (t) { sendResponse({ status: r.status, text: t }); }); })
    .catch(function (e) { sendResponse({ error: e && e.name === 'TimeoutError' ? 'timeout' : String((e && e.message) || e) }); });
  return true;   // resposta assíncrona
});
