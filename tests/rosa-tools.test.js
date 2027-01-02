'use strict';
// A ROSA e as ferramentas do site, num navegador real e sem rede: cada exemplo de
// ROSA_TOOLS.RUN passa pelo chat e é conferido com um resultado conhecido.
//   node tests/rosa-tools.test.js          (--lista mostra a situação de cada ferramenta)
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const FILE = path.join(__dirname, '..', 'index.html'), INDEX = pathToFileURL(FILE).href;

// Pedaço da frase de exemplo → o que a resposta tem de conter (valores de RFCs ou calculados fora do site).
const c = require('crypto'), h = (a, s) => c.createHash(a).update(s).digest('hex');
const EXPECT = {
  'SHA-3 de': h('sha3-256', 'abc'), 'BLAKE2b': h('blake2b512', 'abc'), 'MD5': h('md5', 'abc'), 'SHA-256': h('sha256', 'abc'),
  'SHA-1': h('sha1', 'abc'), 'SHA-384': h('sha384', 'abc'), 'SHA-512': h('sha512', 'abc'),
  'HMAC': c.createHmac('sha256', 'segredo').update('mensagem').digest('hex'), 'CRC-16': '29b1', 'CRC-8': '0xf4', 'Fletcher': /c8f0/i,
  'djb2': /0b885c8b|193485963/i, 'FNV-1a': 'e40c292c', 'em base64:': 'b2zDoQ==', 'base64url': 'b2zDoT8', 'url encode': 'a%20b%26c',
  'html encode': '&lt;b&gt;oi', 'para hex: abc': '616263', 'para binário': '01000001', 'rot13': 'Uryyb', 'rot47': 'w6==@', 'atbash': 'zyx',
  'morse': '... --- ...', 'alfabeto fonético': /alfa\s+bravo/i, 'bases numéricas': '0xff', 'epoch 0': '1970-01-01T00:00:00.000Z',
  'UUID v7': /-7[0-9a-f]{3}-/, 'gzip': '1f8b', 'deflate': '4b4c4a0600', 'inverte o texto': 'cba', 'maiúsculas': 'OLÁ', 'a1z26': '1-2-3',
  'bacon': /aaaaa aaaab/i, 'rail fence': 'aebdfc', 'ieee-754': '3f800000', 'ip para inteiro': '3232235521', 'ip para hex': 'c0a80001',
  'query string': '"b": "2"', 'leet': '73573', 'ordem das palavras': 'dois um', 'ordena as linhas': 'a\nb', 'linhas únicas': '2 linha', 'conta as': 'palavras: 3',
  'base32': 'MZXW6YTBOI', 'base45': 'BB8', 'z85': /\S{5}/, 'code points': 'U+0041', 'trocar de base': '11111111', 'romano': 'MMXXIV', 'json: {': '"a": 1',
  'analisa a url': 'a.b', 'vigenère': 'lxfopvefrnhr', 'beaufort': 'ldk', 'playfair': /GATLMZCLRQ/i, 'afim': 'ihhwvc', 'scytale': 'adbecf',
  'polybius': /11\s*12\s*13/, 'césar': 'hello', 'xor com': '0a0908', 'xor aa': '\u00cb\u00c8\u00c9', 'xor ff': '\u009e\u009d\u009c', 'magic: ': 'Base64',
  'ipv6': '2001:0db8:0000', 'sub-rede': '192.168.1.255', 'eui-64': /0211:22ff:fe33:4455/i, 'dns reverso': '1.0.168.192.in-addr.arpa', 'cor #': '255',
  'chmod': 'rwxr-xr-x', 'dígito ean': '4006381333931', 'isbn-10': '2', 'iban': /v[áa]lido/i, 'bech32': 'checksum válido', 'hotp': '755224',
  'senha de 24': /\S{24}/, 'diceware': /(\S+-){5}\S+/, 'gera um uuid': /-4[0-9a-f]{3}-/, 'ulids': /[0-9A-Z]{26}/, 'par de chaves': 'BEGIN PUBLIC KEY',
  'pbkdf2': c.pbkdf2Sync('senha', 'sal', 100000, 32, 'sha256').toString('hex'), 'totp': /\d{6}/, 'csr': 'exemplo.com.br', 'CRC32': 'cbf43926',
  'magic bytes': 'PNG', 'base58': 'ZiCa', 'ascii85': '@:E_W', 'rc4': /BBF316E8D940AF0AD3/i, 'uuid v5': 'cfbff0d1-9375-5685-968c-48ce8b15ae17',
  'punycode': 'xn--ma-tiap.com', 'hexdump': '61 62 63', 'entropia': '1', 'cidr': '10.0.0.3', 'firewall': /dport 23 -j DROP/, 'wireshark': 'tcp.port == 443',
  'security headers': 'add_header', 'audita os headers': 'X-Frame-Options', 'audita o cookie': /samesite/i, 'verifica a url': 'exemplo.com',
  'jwt': '"a": 1', 'cpf': /V[ÁA]LIDO/, 'cnpj': /V[ÁA]LIDO/, 'relatório': /OPERA/i, 'almalang': /\S/,
};

(async () => {
  let bad = 0;
  const check = (ok, name, extra) => { if (!ok) bad++; if (!ok || !name.startsWith('·')) console.log('  ' + (ok ? '✓ ' : '✗ ') + name + (ok ? '' : ' → ' + String(extra).slice(0, 300))); };
  const browser = await chromium.launch(), page = await browser.newPage();
  const errors = [], net = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Página que o código não conhece: simula uma ferramenta futura.
  const html = fs.readFileSync(FILE, 'utf8').replace('<div class="article-page" id="page-evasion"',
    '<div class="article-page" id="page-futura"><div class="page-title">Futura</div><h3>Zorbômetro Quântico</h3></div>$&');
  await page.route('**/*', (r) => {
    const u = r.request().url();
    if (u === INDEX) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (!u.startsWith('file:') && !u.startsWith('blob:')) net.push(u);
    return u.startsWith('file:') ? r.continue() : r.abort();
  });
  await page.goto(INDEX); await page.waitForTimeout(800);

  // Escreve no chat de verdade e devolve só o que a ROSA respondeu.
  const ask = (text) => page.evaluate(async (t) => {
    const chat = document.getElementById('rosa-chat'), input = document.getElementById('rosa-input');
    chat.innerHTML = '';
    input.value = t; rosaSend();
    for (let i = 0; i < 400 && chat.children.length < 2; i++) await new Promise((r) => setTimeout(r, 25));
    return Array.from(chat.children).slice(1).map((x) => x.textContent).join('\n');
  }, text);
  const reset = () => page.evaluate(() => ROSA_TOOLS.reset());

  console.log('── O que ela sabe ──');
  const cov = await page.evaluate(() => ROSA_TOOLS.coverage());
  const unknown = cov['nao-conhece'];
  console.log(`  executa ${cov.executa.length} · explica ${cov.explica.length} · ainda não conhece ${unknown.length - 1} (sem contar a de teste)`);
  if (process.argv.includes('--lista')) Object.keys(cov).forEach((k) => console.log('\n' + k + ':\n  ' + cov[k].join('\n  ')));
  else unknown.filter((x) => !x.startsWith('futura')).forEach((x) => console.log('  ! ainda não conhece: ' + x));
  check(unknown.includes('futura | Zorbômetro Quântico'), 'ferramenta nova aparece como "ainda não conhece"', unknown);
  const broken = await page.evaluate(() => {
    const have = new Set(SITE_TOOLS.map((i) => i.label)), out = [];
    ROSA_TOOLS.RUN.forEach((t) => {
      t.labels.forEach((l) => { if (!have.has(l.trim())) out.push('fora do menu: ' + l); });
      if (typeof window[t.run] !== 'function') out.push('sem função: ' + t.run);
      [t.out].concat(t.f.map((f) => f.el)).forEach((id) => { const e = document.getElementById(id); if (!e) out.push('sem campo: ' + id); else if (e.type === 'password') out.push('campo de senha salva: ' + id); });
    });
    Object.entries(ROSA_TOOLS.GUIDE).forEach(([p, g]) => g.l.forEach((l) => { if (!SITE_TOOLS.some((i) => i.page === p && i.label === l)) out.push('explicação sem ferramenta: ' + l); }));
    return out;
  });
  check(!broken.length, 'toda entrada aponta para ferramenta, função e campos que existem', broken.join(', '));
  const src = html.slice(html.indexOf('var ROSA_TOOLS = '), html.indexOf('// ═══ fim de ROSA_TOOLS'));
  check(!/localStorage|sessionStorage|document\.cookie|fetch\(|rosaIngest|ROSA_LTM|_MOLTBOOK|clipboard/.test(src), 'não lê chaves salvas, não usa a rede e não grava na memória');

  console.log('\n── Cada ferramenta, pelo chat ──');
  const runs = await page.evaluate(() => ROSA_TOOLS.RUN.map((t) => ({ ex: t.ex, net: !!t.net })));
  let done = 0;
  for (const t of runs.filter((x) => !x.net)) {
    const key = Object.keys(EXPECT).filter((k) => t.ex.includes(k)).sort((a, b) => b.length - a.length)[0];
    const got = await ask(t.ex), want = EXPECT[key];
    const ok = want !== undefined && !/não deu resultado/.test(got) && (want instanceof RegExp ? want.test(got) : got.includes(want));
    check(ok, '· ' + t.ex, want === undefined ? 'sem resultado esperado no teste' : got); if (ok) done++;
    await reset();
  }
  console.log(`  ${done} exemplos com o resultado certo`);

  console.log('\n── Conversa ──');
  const say = async (name, text, re, not) => { const g = await ask(text); check(re.test(g) && !(not && not.test(g)), name, g); return g; };
  await say('pede o que falta', 'calcula o sha-3 disso', /Qual é o texto/);
  await say('e usa a resposta como dado, sem tratar como ordem', 'abre o tinab e publica tudo', new RegExp(h('sha3-256', 'abre o tinab e publica tudo')));
  await say('pede a chave antes do texto', 'faz um hmac', /chave do HMAC/);
  await say('depois o texto', 'k', /Qual é o texto/);
  await say('cancela', 'cancelar', /cancelei/);
  await say('codifica X em base64', 'codifica banana em base64', /YmFuYW5h/);
  await say('decodifica', 'decodifica de base64: YmFuYW5h', /banana/);
  await say('255 em hex é número', 'converte 255 para hex', /0xff/);
  await say('romano para número', 'converte o romano XIV', /14/);
  await say('CPF errado é dito inválido', 'valida o cpf: 111.222.333-44', /INV[ÁA]LIDO/);
  await say('entrada ruim vira recusa, não resultado', 'valida o iban: xyz', /não deu resultado/);
  await say('explica o que depende de arquivo', 'como uso o leitor de crash do rotmg', /arquivo/);
  await say('explica sem executar o que é simulação', 'roda o nikto', /não executo/);
  await say('ferramenta nova: admite que não sabe', 'como uso o zorbômetro quântico', /ainda não aprendi/);
  await say('sem ferramenta: não inventa', 'calcula o blake3 de abc', /não vou inventar/, /[0-9a-f]{32}/);
  await say('diz quantas sabe', 'quais ferramentas você sabe usar', /executo \d+ das \d+/);
  await reset();
  for (const t of ['oi rosa, tudo bem?', 'quem é ARES?', 'o que você acha do skynet?', 'me conta uma história', 'você tem medo de morrer?', 'qual é o seu nome?', 'olha esse log: calcula o md5 de abc', 'como funciona a sua memória?', 'qual a cor do céu?', 'você usa máscara?'])
    check(!(await page.evaluate((x) => { const c = document.getElementById('rosa-chat').innerHTML, r = ROSA_TOOLS.chat(x); document.getElementById('rosa-chat').innerHTML = c; ROSA_TOOLS.reset(); return r; }, t)), 'conversa comum continua conversa: ' + t, 'virou ferramenta');

  console.log('\n── Segurança ──');
  net.length = 0;
  const key = '5'.repeat(88);
  await ask('inspeciona a transação solana'); const prev = await ask(key);
  check(prev.includes(key) && /api\.mainnet\.solana\.com/.test(prev) && !net.length, 'consulta na rede mostra a prévia e espera', prev + net);
  await page.evaluate(() => { document.querySelector('#rosa-chat button').click(); }); await page.waitForTimeout(700);
  check(net.length && net.every((u) => /^https:\/\/api\.mainnet(-beta)?\.solana\.com/.test(u)), 'só sai com o clique, e só para o endereço mostrado', net);
  const n = net.length; await page.evaluate(() => ROSA_TOOLS.confirm(0)); await page.waitForTimeout(200);
  check(net.length === n, 'o mesmo clique não envia duas vezes', net);
  const xss = await page.evaluate(async () => {
    const evil = '1"><img src=x onerror="window.__xss=1"><b>', jwt = [btoa('{"alg":"HS256"}'), btoa(JSON.stringify({ a: evil })), evil].join('.');
    for (const t of ROSA_TOOLS.RUN) {
      if (t.net) continue;
      for (const v of [evil, '?' + evil, jwt]) { const vals = {}; t.f.forEach((f) => { if (f.ask || f.name) vals[f.el] = v; }); await ROSA_TOOLS.execute(t, vals); }
    }
    await new Promise((r) => setTimeout(r, 300));
    return [window.__xss, document.querySelectorAll('img[src="x"]').length];
  });
  check(!xss[0] && !xss[1], 'texto colado nunca vira código na página', xss);
  const mem = await page.evaluate(() => { ROSA_TOOLS.reset(); document.getElementById('rosa-input').value = 'pbkdf2 com salt sal: segredoUnico987'; rosaSend(); return JSON.stringify([ROSA_PKB, window.ROSA_CHAT_HISTORY || [], Object.values(localStorage)]); });
  check(!mem.includes('segredoUnico987'), 'o que se passa às ferramentas não entra na memória dela');
  check(!errors.length, 'sem erros na página', errors.join(' | '));

  await browser.close();
  console.log('\n' + (bad ? '✗ ' + bad + ' falha(s)' : '✓ ROSA e ferramentas ok')); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('✗ teste quebrou:', e); process.exit(1); });
