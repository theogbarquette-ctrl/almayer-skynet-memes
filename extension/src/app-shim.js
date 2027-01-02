/* ──────────────────────────────────────────────────────────────────────────
 * app-shim — injetado no TOPO do snapshot (app/index.html) pelo sync.
 * Roda ANTES de qualquer código do site. Objetivo: deixar o AlmayerWiki rodar
 * dentro da extensão (aba sandbox no Chromium, origem de extensão no Firefox)
 * sem quebrar, e 100% offline.
 *
 * - Em página sandbox (origem opaca, ex. Chrome) localStorage/indexedDB lançam
 *   SecurityError. Aqui detectamos isso e instalamos substitutos em memória,
 *   para nada quebrar no load (persistência fica por sessão). No Firefox, onde
 *   roda na origem da extensão, o storage real funciona e o shim fica inerte.
 * - As ferramentas (simulações) são o foco e funcionam de qualquer forma.
 * ────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  // ── localStorage ──────────────────────────────────────────────────────────
  var lsOk = false;
  try { window.localStorage.getItem('__shim_probe__'); lsOk = true; } catch (e) { lsOk = false; }
  if (!lsOk) {
    window.__ALMAYER_MEM_STORAGE__ = true;   // some ao fechar a aba; o painel avisa
    var _mem = Object.create(null);
    var memLS = {
      getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(_mem, k) ? _mem[k] : null; },
      setItem: function (k, v) { _mem[String(k)] = String(v); },
      removeItem: function (k) { delete _mem[String(k)]; },
      clear: function () { _mem = Object.create(null); },
      key: function (i) { return Object.keys(_mem)[i] != null ? Object.keys(_mem)[i] : null; }
    };
    Object.defineProperty(memLS, 'length', { get: function () { return Object.keys(_mem).length; } });
    try { Object.defineProperty(window, 'localStorage', { value: memLS, configurable: true }); }
    catch (e2) { try { window.localStorage = memLS; } catch (e3) {} }

    // ── indexedDB (só quando o contexto já bloqueia o localStorage) ──────────
    // Stub silencioso: IDB_SESSIONS.init() roda no load; aqui ele não lança.
    var fakeReq = function () {
      var r = { onupgradeneeded: null, onsuccess: null, onerror: null, result: null };
      // dispara onerror de forma assíncrona para o site tratar sem travar
      setTimeout(function () { if (typeof r.onerror === 'function') { try { r.onerror({ target: r }); } catch (e) {} } }, 0);
      return r;
    };
    try {
      Object.defineProperty(window, 'indexedDB', {
        value: { open: fakeReq, deleteDatabase: fakeReq, cmp: function () { return 0; } },
        configurable: true
      });
    } catch (e4) {}
  }

  // Marca para o launcher/diagnóstico saber que o shim rodou.
  try { window.__ALMAYER_EXT__ = true; } catch (e) {}
})();
