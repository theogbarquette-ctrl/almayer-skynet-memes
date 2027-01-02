/* launcher — preflight local + carrega o snapshot; aviso de atualização OPCIONAL. */
'use strict';
(function () {
  var api = (typeof globalThis !== 'undefined' && globalThis.browser) || (typeof browser !== 'undefined' && browser) || chrome;
  var url = function (p) { return api.runtime.getURL(p); };

  var frame = document.getElementById('ext-frame');
  var screen = document.getElementById('ext-screen');
  var card = document.getElementById('ext-screen-card');
  var verEl = document.getElementById('ext-ver');
  var updBtn = document.getElementById('ext-update');
  var reloadBtn = document.getElementById('ext-reload');

  reloadBtn.addEventListener('click', function () { location.reload(); });

  function block(title, bodyHtml) {
    frame.style.display = 'none';
    card.innerHTML = '<h1>' + title + '</h1>' + bodyHtml;
    screen.style.display = 'flex';
  }

  // Marcadores que provam que o snapshot está completo (preflight offline).
  var MARKERS = ['id="page-msf"', 'flab-fab', 'function sqlmapRun', 'window.__SNAPSHOT_VERSION__'];
  var MIN_BYTES = 500000;

  async function preflight() {
    var html;
    try {
      var res = await fetch(url('app/index.html'), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      html = await res.text();
    } catch (e) {
      block('Instalação incompleta', '<p>O app embutido (<code>app/index.html</code>) não foi encontrado.</p>' +
        '<p>Rode <code>extension/sync.sh</code> e recarregue a extensão (reinstale), ou baixe o pacote completo.</p>' +
        '<p style="color:#5b9bd5">Detalhe: ' + (e && e.message ? e.message : 'erro') + '</p>');
      return false;
    }
    var missing = MARKERS.filter(function (m) { return html.indexOf(m) === -1; });
    if (html.length < MIN_BYTES || missing.length) {
      block('Instalação incompleta', '<p>O app embutido está presente mas parece corrompido/parcial' +
        ' (' + html.length + ' bytes' + (missing.length ? ', faltando: <code>' + missing.join('</code>, <code>') + '</code>' : '') + ').</p>' +
        '<p>Rode <code>extension/sync.sh</code> novamente e recarregue a extensão.</p>');
      return false;
    }
    return true;
  }

  async function readVersion() {
    try { var r = await fetch(url('app/VERSION'), { cache: 'no-store' }); if (r.ok) return (await r.text()).trim(); } catch (e) {}
    return null;
  }

  function loadApp() {
    screen.style.display = 'none';
    frame.src = url('app/index.html');     // Chromium: página sandbox · Firefox: origem da extensão
    frame.style.display = 'block';
  }

  // Aviso de atualização: OPCIONAL e NÃO forçado. Compara o SHA embutido com o
  // último commit público do repo. Falha de rede/offline = ignora em silêncio.
  var REPO = 'theogbarquette-ctrl/almayer-skynet-memes';
  async function checkUpdateOptional(localVer) {
    if (!localVer) return;
    try {
      var ctl = new AbortController();
      var t = setTimeout(function () { ctl.abort(); }, 4000);
      var r = await fetch('https://api.github.com/repos/' + REPO + '/commits/main',
        { headers: { 'Accept': 'application/vnd.github.sha' }, signal: ctl.signal, cache: 'no-store' });
      clearTimeout(t);
      if (!r.ok) return;
      var remote = (await r.text()).trim().slice(0, localVer.length);
      if (remote && remote !== localVer) {
        updBtn.classList.add('show');
        updBtn.title = 'Nova versão do site (' + remote + '). Atualização é opcional.';
        updBtn.addEventListener('click', function () {
          api.tabs.create({ url: 'https://github.com/' + REPO + '/releases/latest' });
        });
      }
    } catch (e) { /* offline / sem CORS / rate limit → sem aviso, segue normal */ }
  }

  // Painel Nonplayer e consulta ao Tinab do app embutido: mesmo repasse que src/np-relay.js faz no site.
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.source !== frame.contentWindow || !d) return;
    // '*' porque a página sandbox tem origem opaca; só vai o resultado, nunca a chave
    var reply = function (m) { frame.contentWindow.postMessage(m, '*'); };
    if (d.np === 'hello') return reply({ np: 'here' });
    if (d.np === 'tinab-hello') return reply({ np: 'tinab-here', id: d.id });
    if (d.np === 'tinab') {
      var back = function (r) { reply(Object.assign({ np: 'tinab-res', id: d.id }, r || { error: 'extensão sem resposta' })); };
      api.runtime.sendMessage({ np: 'tinab', ids: d.ids, body: d.body }).then(back, function (err) { back({ error: String((err && err.message) || err) }); });
      return;
    }
    if (d.np !== 'req') return;
    api.runtime.sendMessage({ np: 'mcp', body: d.body, token: d.token }).then(function (r) {
      reply(Object.assign({ np: 'res', id: d.id }, r || { error: 'extensão sem resposta' }));
    }, function (err) { reply({ np: 'res', id: d.id, error: String((err && err.message) || err) }); });
  });

  (async function main() {
    var ver = await readVersion();
    verEl.textContent = ver ? 'v' + ver : '';
    var ok = await preflight();
    if (!ok) return;                 // só bloqueia quando falta algo essencial
    loadApp();                       // está pronto → libera o uso
    checkUpdateOptional(ver);        // aviso opcional, nunca bloqueia
  })();
})();
