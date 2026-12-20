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
