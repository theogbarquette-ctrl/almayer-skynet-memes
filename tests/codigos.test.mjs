// Testes do mural de códigos. Os códigos daqui são inventados para o teste.
//   node tests/codigos.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { download, expiry, failed, parseFeed, update } from '../tools/codigos/leitor.mjs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const MURAL = new Function(html.slice(html.indexOf('var MURAL = '), html.indexOf('// ═══ fim do núcleo MURAL')) + ';return MURAL')();

const now = Date.parse('2027-01-02T12:00:00Z'), view = 'https://store.steampowered.com/news/app/200210/view/';
const item = (id, body, date = 'Fri, 01 Jan 2027 12:00:00 +0000', title = 'Post ' + id, url = view + id) =>
  `<item><title>${title}</title><description><![CDATA[${body}]]></description><link><![CDATA[${url}]]></link><pubDate>${date}</pubDate></item>`;
const feed = (...i) => '<?xml version="1.0"?><rss><channel><title>x</title>' + i.join('') + '</channel></rss>';
const run = (...i) => update(null, feed(...i), now);

const tests = {
  'lê código, recompensa e validade'() {
    const [c] = run(item(1, '<p>Redeem code: <b>TESTE-2027</b> for 2 Mystery Keys &amp; a Skin until January 10th!</p>')).codes;
    assert.deepEqual(c, { code: 'TESTE-2027', reward: '2 Mystery Keys & a Skin', expires: '2027-01-10', title: 'Post 1', url: view + 1, at: Date.parse('2027-01-01T12:00:00Z') });
  },
  'sem recompensa ou validade no texto, fica sem'() {
    const [c] = run(item(1, 'Use the promo code "TESTEABC" today.')).codes;
    assert.equal(c.code, 'TESTEABC'); assert.equal(c.reward, null); assert.equal(c.expires, null);
  },
  'não confunde outras frases com código'() {
    const r = run(item(1, '<p>Creator Code: FULANO10 gives a bonus</p><p>Free stuff! PROMO CODE: COMING SOON</p><p>REDEEM CODE RETURNS TODAY</p><p>redeem code: lowercase</p><p>Error code: ABC123 free</p><p>We rewrote the code ABCD1234</p>'));
    assert.deepEqual(r.codes, []); assert.equal(r.mentions.length, 1);
  },
  'ano da validade e datas inválidas'() {
    const dec = Date.parse('2026-12-28');
    assert.equal(expiry('valid until 5 January', dec), '2027-01-05');
    assert.equal(expiry('expires 2027-02-03', dec), '2027-02-03');
    assert.equal(expiry('until February 31', dec), null);
  },
  'descarta vencidos e antigos sem validade'() {
    assert.equal(run(item(1, 'Redeem code: VELHO-1 until December 20', 'Tue, 15 Dec 2026 12:00:00 +0000')).codes.length, 0);
    assert.equal(run(item(1, 'Redeem code: VELHO-2', 'Thu, 01 Oct 2026 12:00:00 +0000')).codes.length, 0);
  },
  'mantém código válido que saiu do feed, e tira o que a Deca apagou do anúncio'() {
    const old = run(item(1, 'Redeem code: FICA-1 until January 20'), item(2, 'Redeem code: SAI-22 until January 20'));
    assert.equal(old.codes.length, 2);
    assert.deepEqual(update(old, feed(item(2, 'nada')), now).codes.map((c) => c.code), ['FICA-1']);
  },
  'feed quebrado é falha e a última lista fica'() {
    assert.throws(() => parseFeed('<html>manutenção</html>'));
    assert.throws(() => parseFeed(feed(item(1, 'x', undefined, 't', 'https://mal.test/'))));
    const old = run(item(1, 'Redeem code: FICA-1')), f = failed(old, now + 1);
    assert.deepEqual(f.codes, old.codes);
    const v = MURAL.view(f, now + 2);
    assert.equal(v.stale, true); assert.equal(v.codes.length, 1);
  },
  async 'recusa erro HTTP e redirecionamento para fora'() {
    await assert.rejects(download(async () => ({ ok: false, status: 503 })));
    await assert.rejects(download(async () => ({ ok: true, url: 'https://mal.test/', text: async () => '' })));
  },
  'HTML da fonte nunca passa adiante'() {
    const r = run(item(1, '<script>alert("redeem code: RUIM-1")</script><img src=x onerror=alert(1)>Redeem code: BOM-11 for &lt;img src=x onerror=alert(1)&gt; Potions', undefined, '<b>Oi</b>'));
    assert.deepEqual(r.codes.map((c) => c.code), ['BOM-11']);
    // Texto que parece tag pode sobrar como texto; a página só usa textContent.
    const ui = html.slice(html.indexOf('// ═══ fim do núcleo MURAL'));
    assert.ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(ui));
  },
  'a página confere a lista de novo'() {
    const ok = run(item(1, 'Redeem code: BOM-11 until January 3'));
    assert.equal(MURAL.view(ok, now).stale, false);
    assert.equal(MURAL.view(ok, now + 25 * 3600e3).stale, true);
    assert.equal(MURAL.view(ok, now + 5 * 864e5).codes.length, 0);
    const bad = (x) => MURAL.view({ ...ok, codes: [{ ...ok.codes[0], ...x }] }, now).codes.length;
    assert.equal(bad({}), 1); assert.equal(bad({ url: 'javascript:alert(1)' }), 0); assert.equal(bad({ code: '<b>' }), 0); assert.equal(bad({ expires: 'x' }), 0);
    assert.throws(() => MURAL.view({ v: 2 }, now));
  },
};
let bad = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { await fn(); console.log('  ✓ ' + name); } catch (e) { bad++; console.log('  ✗ ' + name + '\n' + e.message); }
}
console.log(bad ? `✗ ${bad} falha(s)` : '✓ mural de códigos ok');
process.exit(bad ? 1 : 0);
