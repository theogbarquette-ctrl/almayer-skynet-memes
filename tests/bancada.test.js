'use strict';
// tools/bancada.html num navegador real. Os resultados são comparados com vetores publicados
// e com o que o próprio Node (outra implementação) assina, lê e calcula.
//   node tests/bancada.test.js
const fs = require('fs'), os = require('os'), path = require('path'), C = require('crypto');
const { pathToFileURL } = require('url'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), URL_ = pathToFileURL(path.join(root, 'tools/bancada.html')).href;
let bad = 0;
const check = (name, ok, got) => { if (!ok) bad++; console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ': ' + JSON.stringify(got))); };
const b64u = (x) => Buffer.from(x).toString('base64url');
const sign = (alg, payload, key, head) => {
  const s = b64u(JSON.stringify({ alg, ...head })) + '.' + b64u(JSON.stringify(payload)), h = 'sha' + alg.slice(2);
  if (alg[0] === 'H') return s + '.' + C.createHmac(h, key).update(s).digest('base64url');
  const o = alg[0] === 'E' ? { key, dsaEncoding: 'ieee-p1363' } : alg[0] === 'P' ? { key, padding: C.constants.RSA_PKCS1_PSS_PADDING, saltLength: +alg.slice(2) / 8 } : key;
  return s + '.' + C.sign(h, Buffer.from(s), o).toString('base64url');
};
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage(), errors = [], out = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (!/^(file|blob):/.test(r.url())) out.push(r.url()); });
  await page.goto(URL_);
  const run = (fn, ...a) => page.evaluate(async ([f, x]) => { try { return await BANCADA[f](...x); } catch (e) { return { erro: e.message }; } }, [fn, a]);
  const has = (r, level, re) => !!r.findings && r.findings.some((x) => x[0] === level && re.test(x[1]));
  const row = (r, k) => ((r.rows || []).find((x) => x[0] === k) || [])[1];

  console.log('── CVSS, PKCE e hash ──');
  for (const [v, n] of Object.entries({ 'AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H': 9.8, 'AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H': 10, 'AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N': 6.1, 'AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H': 7.8,
    'AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:N/A:N': 5.9, 'AV:N/AC:L/PR:L/UI:N/S:C/C:H/I:H/A:H': 9.9, 'AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N': 0 })) { const r = await run('cvss', 'CVSS:3.1/' + v); check('CVSS ' + v + ' = ' + n, r.score === n, r); }
  check('CVSS incompleto é recusado', /Falta a métrica/.test((await run('cvss', 'CVSS:3.1/AV:N')).erro));
  // RFC 7636, apêndice B
  check('PKCE do RFC 7636', row(await run('pkce', 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'code_challenge') === 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  check('PKCE novo tem 43 caracteres', row(await run('pkce', ''), 'code_verifier').length === 43);

  console.log('\n── JWT ──');
  const now = 1.8e9, pay = { iss: 'a', aud: 'b', exp: now + 60 };
  const rsa = C.generateKeyPairSync('rsa', { modulusLength: 2048 }), pem = (k) => k.export({ type: 'spki', format: 'pem' });
  for (const a of ['RS256', 'PS384', 'RS512']) { const r = await run('jwt', sign(a, pay, rsa.privateKey), pem(rsa.publicKey), now); check(a + ' válido', has(r, 'ok', /Assinatura válida/), r); }
  for (const [a, c] of [['ES256', 'P-256'], ['ES384', 'P-384'], ['ES512', 'P-521']]) {
    const k = C.generateKeyPairSync('ec', { namedCurve: c }), jwk = { ...k.publicKey.export({ format: 'jwk' }), kid: 'k1' };
    const r = await run('jwt', sign(a, pay, k.privateKey, { kid: 'k1' }), JSON.stringify({ keys: [{ kty: 'RSA', kid: 'x' }, jwk] }), now); check(a + ' com JWKS', has(r, 'ok', /Assinatura válida/), r);
  }
  const hs = sign('HS256', pay, 'segredo'), cut = hs.split('.');
  check('HS256 válido', has(await run('jwt', hs, 'segredo', now), 'ok', /válida/));
  check('HS256 com JWK oct', has(await run('jwt', hs, JSON.stringify({ kty: 'oct', k: b64u('segredo') }), now), 'ok', /válida/));
  check('conteúdo trocado é recusado', has(await run('jwt', [cut[0], b64u('{"iss":"z"}'), cut[2]].join('.'), 'segredo', now), 'alto', /inválida/));
  check('troca de algoritmo é apontada', has(await run('jwt', sign('HS256', pay, pem(rsa.publicKey).trim()), pem(rsa.publicKey), now), 'alto', /troca de algoritmo/));
  check('alg none é apontado', has(await run('jwt', b64u('{"alg":"none"}') + '.' + b64u('{}') + '.', '', now), 'alto', /none/));
  check('expirado é apontado', has(await run('jwt', sign('HS256', { exp: now - 1 }, 'x'), 'x', now), 'medio', /Expirado/));

  console.log('\n── Certificado ──');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bancada-')), crt = path.join(dir, 'c.pem');
  try {
    for (const [name, alg] of [['RSA 2048 bits', ['rsa:2048']], ['EC P-256', ['ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1']]]) {
      execFileSync('openssl', ['req', '-x509', '-newkey', ...alg, '-nodes', '-keyout', path.join(dir, 'k'), '-out', crt, '-days', '90', '-subj', '/C=BR/O=Almayer/CN=Nave é',
        '-utf8', '-addext', 'subjectAltName=DNS:a.example,DNS:*.b.example,IP:10.0.0.1', '-addext', 'extendedKeyUsage=serverAuth'], { stdio: 'pipe' });
      const t = fs.readFileSync(crt, 'utf8'), x = new C.X509Certificate(t), r = await run('cert', t), flat = (s) => s.replace(/:/g, '').toLowerCase();
      check(name + ': chave, nomes e uso', row(r, 'Chave') === name && row(r, 'Nomes') === 'a.example\n*.b.example\nIP 10.0.0.1' && row(r, 'Uso') === 'servidor TLS', r);
      check(name + ': titular, validade, série e digital iguais aos do Node', row(r, 'Titular') === 'C=BR, O=Almayer, CN=Nave é' && Date.parse(row(r, 'Válido até').replace(' UTC', 'Z').replace(' ', 'T')) === Date.parse(x.validTo) &&
        BigInt('0x' + row(r, 'Número de série')) === BigInt('0x' + x.serialNumber) && row(r, 'SHA-256') === flat(x.fingerprint256), r);
    }
    const t = fs.readFileSync(crt, 'utf8');
    check('certificado cortado dá erro claro', /incompleto/.test((await run('cert', Buffer.from(t.split('\n').slice(1, -2).join(''), 'base64').subarray(0, 200).toString('base64'))).erro));
    check('chave colada no lugar do certificado', /não é um certificado/.test((await run('cert', pem(rsa.publicKey))).erro));

    console.log('\n── Tela ──');
    await page.goto(URL_ + '#hash');
    const sec = (id) => page.locator('#sec-' + id);
    await sec('hash').locator('input[type=file]').setInputFiles(crt);
    await sec('hash').locator('[name=e]').fill(C.createHash('sha256').update(t).digest('hex'));
    await sec('hash').locator('button[type=submit]').click();
    await sec('hash').locator('.ok').waitFor();
    const txt = await sec('hash').locator('.out').innerText();
    check('hash de arquivo confere e gera SRI', txt.includes('sha384-' + C.createHash('sha384').update(t).digest('base64')), txt);
    await page.goto(URL_ + '#certificado');
    await sec('certificado').locator('input[type=file]').setInputFiles(crt);
    await sec('certificado').locator('button[type=submit]').click();
    check('certificado por arquivo', await sec('certificado').locator('td', { hasText: 'CN=Nave é' }).first().waitFor().then(() => true, () => false));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const ids = await page.evaluate(() => [...document.querySelectorAll('#nav a')].map((a) => a.hash.slice(1)));
  for (const id of ids) {
    await page.goto(URL_ + '#' + id);
    const s = page.locator('#sec-' + id), ex = s.locator('button.alt');
    check('#' + id + ' abre só a própria ferramenta', await page.locator('main section:visible').count() === 1 && await s.isVisible());
    if (await ex.count()) { await ex.click(); check('#' + id + ' exemplo dá resultado', await s.locator('.out > *').first().waitFor({ timeout: 5000 }).then(() => true, () => false)); }
  }
  const data = JSON.parse(fs.readFileSync(path.join(root, 'data/tools.json'), 'utf8')).tools.filter((t) => t.page === 'bancada').map((t) => t.url.split('#')[1]);
  check('catálogo e página têm as mesmas ferramentas', data.sort().join() === ids.slice().sort().join(), data);

  console.log('\n── Regex ──');
  let r = await run('regex', '(?<a>\\d)(x)?', 'g', '1x 2', '[$1]');
  check('grupos, nomes e troca', r.count === 2 && row(r, 'Texto trocado') === '[1] [2]' && /grupo 1 \(a\): "1"/.test(row(r, 'Posição 0')) && /grupo 2: sem valor/.test(row(r, 'Posição 3')), r);
  check('ocorrência vazia não trava', (await run('regex', 'x*', 'gu', 'a😀b', '')).count === 4);
  check('expressão inválida dá erro', /Expressão inválida/.test((await run('regex', '(', '', 'a', '')).erro));
  check('ReDoS é interrompido', has(await run('regex', '^(a+)+$', '', 'a'.repeat(40) + '!', ''), 'alto', /ReDoS/));

  console.log('\n── CSP, CORS, e-mail, SPF e DMARC ──');
  r = await run('csp', "Content-Security-Policy: default-src 'self'; script-src 'unsafe-inline' https:; object-src 'none'");
  check('CSP fraca', has(r, 'alto', /unsafe-inline/) && has(r, 'alto', /^https:/), r);
  r = await run('csp', "script-src 'nonce-abc' 'strict-dynamic' 'unsafe-inline' https:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  check('CSP forte não gera alarme falso', has(r, 'ok', /Nenhum/) && !has(r, 'alto', /./) && !has(r, 'medio', /./), r);
  check('CSP com nonce e sem base-uri', has(await run('csp', "script-src 'nonce-a'; object-src 'none'"), 'medio', /base-uri/));
  check('CSP sem aspas', has(await run('csp', 'script-src self'), 'medio', /sem aspas/));
  check('CORS que repete a origem com cookies', has(await run('cors', 'Access-Control-Allow-Origin: https://x.example\nAccess-Control-Allow-Credentials: true', 'https://x.example'), 'alto', /repetindo/));
  check('CORS com * é só nota', !has(await run('cors', 'access-control-allow-origin: *'), 'alto', /./));
  r = await run('email', 'Received: from b.example by c.example; Sat, 2 Jan 2027 10:00:10 +0000\r\nReceived: from a.example\r\n by b.example; Sat, 2 Jan 2027 07:00:00 -0300\r\nAuthentication-Results: c.example; spf=pass; dkim=pass; dmarc=fail\r\nFrom: "x@banco.example" <y@z.example>\r\n\r\nFrom: corpo');
  check('e-mail: ordem dos saltos, DMARC e nome falso', /^de a\.example para b\.example/.test(row(r, 'Salto 1')) && /\+10 s/.test(row(r, 'Salto 2')) && has(r, 'alto', /DMARC/) && has(r, 'alto', /banco\.example/), r);
  check('SPF +all', has(await run('spfDmarc', 'v=spf1 include:a +all'), 'alto', /\+all/));
  check('SPF com 11 consultas', has(await run('spfDmarc', 'v=spf1 ' + 'include:a '.repeat(11) + '-all'), 'alto', /11 consultas/));
  check('DMARC reject sem alarme', !has(await run('spfDmarc', 'v=DMARC1; p=reject; rua=mailto:a@b.example'), 'medio', /./));
  check('DMARC sem política', has(await run('spfDmarc', 'v=DMARC1; pct=100'), 'alto', /ignorado/) && has(await run('spfDmarc', 'v=DMARC1; rua=mailto:a@b.example'), 'medio', /p=none/));

  console.log('\n── Sem alerta falso: configurações boas não passam de nota ──');
  const mail = (ar, from, extra = '') => 'Authentication-Results: ' + ar + '\n' + extra + 'From: ' + from + '\nSubject: x';
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'bancada-'));
  const good = [
    ['CSP só com self', 'csp', "default-src 'self'"],
    ['CSP de API', 'csp', "default-src 'none'; frame-ancestors 'none'"],
    ['CSP só contra iframe', 'csp', "frame-ancestors 'self'"],
    ['CSP só para forçar https', 'csp', 'upgrade-insecure-requests;'],
    ['CSP com CDN e estilo inline', 'csp', "default-src 'self'; script-src 'self' https://cdn.example.com; style-src 'self' 'unsafe-inline'; img-src * data:; object-src 'none'"],
    ['CSP estrita recomendada', 'csp', "script-src 'nonce-r4nd' 'strict-dynamic' https: 'unsafe-inline'; object-src 'none'; base-uri 'none'"],
    ['CSP em teste', 'csp', "Content-Security-Policy-Report-Only: default-src 'self'; report-uri /csp"],
    ['CORS de uma origem fixa', 'cors', 'Access-Control-Allow-Origin: https://app.example.com\nAccess-Control-Allow-Credentials: true', 'https://evil.example'],
    ['CORS de API pública', 'cors', 'Access-Control-Allow-Origin: *\nAccess-Control-Allow-Headers: *'],
    ['CORS de aplicativo e extensão', 'cors', 'Access-Control-Allow-Origin: chrome-extension://abcdef\nVary: Accept-Encoding, Origin'],
    ['CORS de desenvolvimento', 'cors', 'Access-Control-Allow-Origin: http://localhost:3000'],
    ['JWT sem aud nem iss', 'jwt', sign('HS256', { sub: '1', exp: now + 60 }, 'x'), 'x', now],
    ['JWT com x5c', 'jwt', sign('RS256', pay, rsa.privateKey, { x5c: ['a'] }), pem(rsa.publicKey), now],
    ['JWT de DPoP', 'jwt', sign('ES256', { htm: 'GET', htu: 'https://a.example', iat: now, jti: 'a' }, C.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey, { typ: 'dpop+jwt', jwk: {} }), '', now],
    ['SPF com ~all', 'spfDmarc', 'v=spf1 include:_spf.google.com ~all'],
    ['SPF com redirect', 'spfDmarc', 'v=spf1 redirect=_spf.example.com'],
    ['SPF de domínio sem e-mail', 'spfDmarc', 'v=spf1 -all'],
    ['DMARC mínimo', 'spfDmarc', 'v=DMARC1;p=reject'],
    ['DMARC com sp=quarantine', 'spfDmarc', 'v=DMARC1; p=reject; sp=quarantine; adkim=s; rua=mailto:a@b.example'],
    ['e-mail comum', 'email', mail('mx.example; dkim=pass header.i=@a.example; spf=pass (mx.example: domain of x@a.example designates 1.2.3.4) smtp.mailfrom=x@a.example; dmarc=pass', 'X <x@a.example>')],
    ['boletim por outro serviço', 'email', mail('mx.example; dkim=pass; spf=pass; dmarc=pass', 'Loja <oi@news.loja.com.br>', 'Return-Path: <b@envio.example>\nReply-To: sac@atendimento.example\n')],
    ['e-mail encaminhado', 'email', mail('mx.example; dkim=pass; spf=softfail; dmarc=pass', 'x@a.example')],
    ['duas assinaturas DKIM', 'email', mail('mx.example; dkim=fail; dkim=pass; spf=pass; dmarc=pass', 'x@a.example')],
    ['domínio sem DMARC', 'email', mail('mx.example; dkim=none; spf=pass; dmarc=none', 'x@a.example')],
    ['subdomínios da mesma empresa', 'email', mail('mx.example; spf=pass; dkim=pass; dmarc=pass', '"ana@mail.loja.com.br" <x@news.loja.com.br>')],
    ['lista de e-mail', 'email', mail('mx.example; spf=pass; dkim=pass; dmarc=pass', "\"'ana@a.example' via Grupo\" <grupo@b.example>")],
    ['resultados em duas linhas', 'email', 'Authentication-Results: mx.example; dmarc=pass\n' + mail('mx.example; spf=pass; dkim=pass', 'x@a.example')],
  ];
  const mk = (name, days, ...ext) => {
    const o = path.join(dir2, 'c.pem');
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir2, 'k'), '-out', o, '-days', days, '-subj', '/CN=x', ...ext], { stdio: 'pipe' });
    good.push([name, 'cert', fs.readFileSync(o, 'utf8')]);
  };
  try {
    mk('certificado de 6 dias', '6', '-addext', 'basicConstraints=critical,CA:FALSE', '-addext', 'subjectAltName=DNS:a.example', '-addext', 'extendedKeyUsage=serverAuth');
    mk('certificado de cliente sem SAN', '90', '-addext', 'basicConstraints=critical,CA:FALSE', '-addext', 'extendedKeyUsage=clientAuth');
    mk('raiz autoassinada com SHA-1', '3650', '-sha1');
  } finally { fs.rmSync(dir2, { recursive: true, force: true }); }
  for (const [name, fn, ...args] of good) {
    const g = await run(fn, ...args), loud = (g.findings || [['erro', g.erro]]).filter((x) => !['ok', 'info'].includes(x[0]));
    check(name, !loud.length, loud);
  }
  const sum = C.createHash('sha256').update('abc').digest('hex'), fh = (e) => page.evaluate((x) => BANCADA.fileHash(new TextEncoder().encode('abc').buffer, 'a', x), e);
  for (const e of [sum.toUpperCase(), 'sha256:' + sum, sum + ' *a.zip', 'SHA256 (a.zip) = ' + sum, 'sha256-' + Buffer.from(sum, 'hex').toString('base64')]) check('hash aceito: ' + e.slice(0, 24) + '…', has(await fh(e), 'ok', /confere com/));
  check('MD5 não vira "não confere"', has(await fh('900150983cd24fb0d6963f7d28e17f72'), 'info', /Não comparei/));
  check('hash errado continua alto', has(await fh('0'.repeat(64)), 'alto', /não confere/));

  check('nada saiu para a rede', !out.length, out);
  check('a página bloqueia envio à rede', await page.evaluate(() => fetch('https://example.com/').then(() => false, () => true)));
  check('sem erros de script', !errors.length, errors);
  await browser.close();
  console.log('\n' + (bad ? '✗ ' + bad + ' falha(s)' : '✓ bancada ok'));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
