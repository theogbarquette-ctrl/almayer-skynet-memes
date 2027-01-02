'use strict';
// Navegador dos testes de ponta a ponta. Usa o Chromium do Playwright e, se ele não foi
// baixado, o Google Chrome instalado na máquina. Sem nenhum dos dois, o teste falha.
let pw;
try { pw = require('playwright'); }
catch (e) { console.error('✗ playwright não instalado: rode npm ci'); process.exit(2); }

async function launch(options) {
  try { return await pw.chromium.launch(options); }
  catch (first) {
    if (!/Executable doesn't exist/.test(first.message)) throw first;
    try {
      const browser = await pw.chromium.launch({ ...options, channel: 'chrome' });
      console.log('  (Chromium do Playwright ausente: usando o Google Chrome ' + browser.version() + ')');
      return browser;
    } catch (e) {
      throw new Error('nenhum navegador para os testes: rode npx playwright install chromium\n' + e.message);
    }
  }
}
module.exports = { chromium: { launch } };
