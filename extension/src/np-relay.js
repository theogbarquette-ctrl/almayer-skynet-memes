/* np-relay — deixa o painel Nonplayer do site falar com o Nonplayer pela extensão.
 * Roda só na página do AlmayerWiki (ver content_scripts no manifest). O servidor
 * não aceita chamadas de páginas (CORS); a extensão tem permissão só para ele.
 * A API key vem do painel em cada pedido e não é guardada aqui. */
'use strict';
(function () {
  var api = (typeof globalThis !== 'undefined' && globalThis.browser) || chrome;
  function reply(msg) { window.postMessage(msg, location.origin); }
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.source !== window || !d) return;
    if (d.np === 'hello') return reply({ np: 'here' });
    if (d.np !== 'req') return;
    var fail = function (err) { reply({ np: 'res', id: d.id, error: String((err && err.message) || err) }); };
    try {
      api.runtime.sendMessage({ np: 'mcp', body: d.body, token: d.token }).then(function (r) {
        reply(Object.assign({ np: 'res', id: d.id }, r || { error: 'extensão sem resposta' }));
      }, fail);
    } catch (err) { fail(err); }   // extensão atualizada/removida com a página aberta
  });
})();
