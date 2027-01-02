'use strict';
// Testes das Ferramentas Afiadas: extrai o núcleo do index.html vivo.
//   node tests/afiadas.test.js
const assert = require('assert/strict'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const A = new Function(html.slice(html.indexOf('var AFIADAS = '), html.indexOf('// ═══ fim do núcleo AFIADAS')) + ';return AFIADAS')();
const flat = (b) => JSON.stringify(b);
const kv = (b, k) => b.flatMap((x) => x.kv || []).find((r) => r[0] === k)?.[1];
const table = (b, col) => b.find((x) => x.cols && x.cols.includes(col))?.rows;
const cat = (...x) => Uint8Array.from(x.flatMap((y) => (typeof y === 'string' ? [...Buffer.from(y, 'latin1')] : [...y])));
const be16 = (n) => [n >> 8, n & 255], le32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24], le16 = (n) => [n & 255, n >> 8];

// ── Pacotes de exemplo ──
const A4 = [10, 0, 0, 5], B4 = [8, 8, 8, 8];
function ip4(proto, body, from = A4, to = B4) { return cat([0x45, 0], be16(20 + body.length), [0, 0, 0, 0, 64, proto, 0, 0], from, to, body); }
const udp = (s, d, x) => cat(be16(s), be16(d), be16(8 + x.length), [0, 0], x);
const tcp = (s, d, x) => cat(be16(s), be16(d), [0, 0, 0, 0, 0, 0, 0, 0, 0x50, 0x18, 0, 0, 0, 0, 0, 0], x);
const eth = (x, vlan) => cat(Array(12).fill(1), vlan ? [0x81, 0, 0, 7] : [], [8, 0], x);
const q = cat([0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0], [4], 'wiki', [4], 'test', [0], [0, 1, 0, 1]);
const reply = cat([0, 1, 0x81, 0x80, 0, 1, 0, 1, 0, 0, 0, 0], q.slice(12), [0xc0, 12, 0, 1, 0, 1, 0, 0, 0, 60, 0, 4, 1, 2, 3, 4]);
const host = cat('site.test');
const ext = cat([0, 0], be16(host.length + 5), be16(host.length + 3), [0], be16(host.length), host);
const hello = cat([3, 3], Array(32).fill(7), [0], [0, 2, 0x13, 1], [1, 0], be16(ext.length), ext);
const tls = cat([22, 3, 1], be16(hello.length + 4), [1, 0], be16(hello.length), hello);
const frames = [eth(ip4(17, udp(5000, 53, q))), eth(ip4(17, udp(53, 5000, reply), B4, A4), true),
  eth(ip4(6, tcp(6000, 443, tls))), eth(ip4(6, tcp(6001, 80, cat('GET /a HTTP/1.1\r\nHost: claro.test\r\nCookie: x=1\r\n\r\n'))))];
const pcap = cat([0xd4, 0xc3, 0xb2, 0xa1, 2, 0, 4, 0], Array(8).fill(0), le32(65535), le32(1),
  ...frames.flatMap((f, i) => [le32(1.7e9 + i), le32(0), le32(f.length), le32(f.length), f]));
const block = (t, x) => { const pad = Array((4 - (x.length % 4)) % 4).fill(0), n = 12 + x.length + pad.length; return cat(le32(t), le32(n), x, pad, le32(n)); };
const us = BigInt(1.7e15);
const ng = cat(block(0x0a0d0d0a, cat(le32(0x1a2b3c4d), [1, 0, 0, 0], Array(8).fill(255))), block(1, cat(le16(1), [0, 0], le32(0))),
  ...frames.map((f) => block(6, cat(le32(0), le32(Number(us >> 32n)), le32(Number(us & 0xffffffffn)), le32(f.length), le32(f.length), f))));

// ── DLL mínima: uma seção com import, PDB e caminho pessoal ──
function dll() {
  const b = new Uint8Array(0x400), v = new DataView(b.buffer), put = (o, s) => b.set(Buffer.from(s, 'latin1'), o), w = (o, n) => v.setUint32(o, n, true);
  const at = (o) => 0x1000 + o - 0x200;
  put(0, 'MZ'); w(60, 0x40); put(0x40, 'PE'); v.setUint16(0x44, 0x8664, true); v.setUint16(0x46, 1, true); w(0x48, 1.7e9);
  v.setUint16(0x54, 240, true); v.setUint16(0x56, 0x2022, true); v.setUint16(0x58, 0x20b, true); v.setUint16(0x58 + 70, 0x140, true);
  const dirs = 0x58 + 112; w(dirs - 4, 16); w(dirs + 8, at(0x200)); w(dirs + 12, 40); w(dirs + 48, at(0x2a0)); w(dirs + 52, 28);
  const s = 0x58 + 240; put(s, '.rdata'); w(s + 8, 0x200); w(s + 12, 0x1000); w(s + 16, 0x200); w(s + 20, 0x200); w(s + 36, 0xe0000000);
  w(0x200, at(0x240)); w(0x20c, at(0x260)); w(0x240, at(0x270)); put(0x260, 'KERNEL32.dll'); put(0x272, 'CreateRemoteThread');
  w(0x2a0 + 12, 2); w(0x2a0 + 24, 0x2c0); put(0x2c0, 'RSDS'); put(0x2d8, 'C:\\Users\\Fulano\\x\\mod.pdb');
  return b;
}

const line = (t, tid, m) => `[${t}] [tid=${tid}] ${m}\n`;
const trace = line('10:00:00.000', 1, '[Run] Entered. Log path: x') + line('10:00:00.001', 1, '[CrashProbe] installing handlers...') +
  line('10:00:00.002', 1, '[CrashProbe] build realm-engine base=00 size=0x1 timestamp=0x6b0c9f25') + line('10:00:01.000', 1, '[Run] Hook installation completed.') +
  // duas threads falhando ao mesmo tempo, com linhas misturadas
  line('10:05:00.000', 7, '[CrashProbe] first-chance code=0xc0000005 (ACCESS_VIOLATION) at Outro.dll+0x1 (base=00)') +
  line('10:05:00.000', 9, '[CrashProbe] UNHANDLED/terminal code=0xc0000005 (ACCESS_VIOLATION) at GameAssembly.dll+0x29c7715 (base=00)') +
  line('10:05:00.000', 7, '[CrashProbe]   phase=Errada') + line('10:05:00.000', 9, '[CrashProbe]   phase=FeatureRuntime/IpTeleport') +
  line('10:05:00.000', 9, '[CrashProbe]   AV READ of address 0000000000000000 (no module)') + line('10:05:00.001', 9, '[CrashProbe]   S00 rsp+0x0038 UnityPlayer.dll+0x10 (base=00)') +
  line('10:05:00.001', 9, '[CrashProbe] ---- end ----') + line('11:00:00.000', 1, '[CrashProbe] installing handlers...') + line('11:00:09.000', 1, '[Run] FATAL: sem jogo');

const tests = {
  'crash: separa sessões e threads misturadas'() {
    const b = A.crash([{ name: 't.log', text: trace }]);
    assert.equal(kv(b, 'Sessões'), 2);
    assert.equal(kv(b, 'Onde'), 'GameAssembly.dll+0x29c7715');
    assert.equal(kv(b, 'Última etapa do mod'), 'FeatureRuntime/IpTeleport');
    assert.equal(kv(b, 'Resultado'), 'A DLL parou no boot');
    assert.deepEqual(table(b, 'Início').map((r) => r.slice(1, 3)), [['11:00:00.000', '11:00:09.000'], ['10:00:00.000', '10:05:00.001']]);
    assert.match(flat(b), /ponteiro nulo/);
  },
  'crash: corrupção de heap conta como provável crash'() {
    const b = A.crash([{ name: 't.log', text: line('10:00:00.000', 1, '[Run] Entered. Log path: x') +
      line('10:00:05.000', 4, '[CrashProbe] first-chance code=0xc0000374 (HEAP_CORRUPTION) at ntdll.dll+0xff489 (base=00)') +
      line('10:00:05.000', 4, '[CrashProbe]   phase=present/frame-done') }]);
    assert.equal(kv(b, 'Terminaram em crash'), 0);
    assert.equal(kv(b, 'Provável crash, sem registro final'), 1);
    assert.equal(kv(b, 'Resultado'), 'Provável crash: HEAP_CORRUPTION');
    assert.match(flat(b), /onde ela foi percebida/);
    assert.doesNotMatch(flat(b), /O log acaba sem crash/);
  },
  'crash: panel.log, Player.log e log estranho'() {
    assert.match(flat(A.crash([{ name: 'p', text: 'x Jogo encerrado exitCode=0xC0000005 (access violation)' }])), /0xC0000005/);
    const u = A.crash([{ name: 'P', text: 'Initialize engine version: 2021\nNullReferenceException: a\nNullReferenceException: a\n' }]);
    assert.deepEqual(table(u, 'Exceção'), [[2, 'NullReferenceException: a']]);
    assert.match(flat(A.crash([{ name: 'z', text: 'oi' }])), /Não reconheci/);
  },
  'dllcmp: aponta mudanças entre duas versões'() {
    const a = dll(), b = dll();
    const v = new DataView(b.buffer); v.setUint32(0x48, 1.8e9, true); // muda a data de compilação
    const bigger = cat(Array.from(b), Array(4096).fill(0)); // cresce o arquivo
    const out = A.dllcmp([{ name: 'a.dll', bytes: a }, { name: 'b.dll', bytes: bigger }]);
    assert.match(kv(out, 'Data de compilação'), /→/);
    assert.match(kv(out, 'Tamanho'), /→/);
    assert.match(flat(out), /a\.dll.{0,6}×.{0,6}b\.dll/);
    assert.match(flat(A.dllcmp([{ name: 'x', bytes: dll() }])), /duas vers/);
  },

  'offsets: resolve o crash para a função pelo .map'() {
    const map = 'Preferred load address is 0000000180000000\n' +
      ' 0001:00000000   ?Init@Engine@@YAXXZ        0000000180001000     f   mod.obj\n' +
      ' 0001:00000700   ?Teleport@Engine@@YAXXZ    0000000180001700     f   mod.obj\n' +
      ' 0001:00000c00   ?Render@Engine@@YAXXZ      0000000180001c00     f   mod.obj\n';
    const trace = line('10:00:00.000', 1, '[Run] Entered. Log path: x') +
      line('10:00:05.000', 4, '[CrashProbe] UNHANDLED/terminal code=0xc0000005 (ACCESS_VIOLATION) at realm-engine.dll+0x1750 (base=00)') +
      line('10:00:05.000', 4, '[CrashProbe]   phase=FeatureRuntime/IpTeleport') +
      line('10:00:05.000', 4, '[CrashProbe]   S00 rsp+0x10 realm-engine.dll+0x1080 (base=00)');
    const out = A.offsets([{ name: 'm.map', text: map }, { name: 't.log', text: trace }]);
    assert.equal(kv(out, 'Símbolos lidos'), 3);
    assert.match(kv(out, 'Função'), /Teleport\s+\(\+0x50\)/);
    assert.match(flat(out), /Init \+0x80/);
    assert.match(flat(A.offsets([{ name: 't.log', text: trace }])), /Falta o arquivo \.map/);
    assert.match(flat(A.offsets([{ name: 'm.map', text: map }])), /não achei um crash/);
  },

  'timeline: atividade, pausa, pico e eventos antes do crash'() {
    const tl = line('10:00:00.000', 1, '[Run] Entered. Log path: x') +
      line('10:00:00.100', 1, '[AoeMap] scan') + line('10:00:00.200', 1, '[AoeMap] scan') +
      line('10:00:00.300', 1, '[KillAura] tick') +
      line('10:00:03.500', 1, '[AoeMap] scan') +
      line('10:00:03.600', 1, '[KillAura] ultimo antes do crash') +
      line('10:00:04.000', 1, '[CrashProbe] UNHANDLED/terminal code=0xc0000005 (ACCESS_VIOLATION) at realm-engine.dll+0x1 (base=00)');
    const b = A.timeline([{ name: 't.log', text: tl }]);
    assert.equal(table(b, 'Subsistema').find((r) => r[0] === 'AoeMap')[1], 3);
    assert.equal(table(b, 'Subsistema').find((r) => r[0] === 'KillAura')[1], 2);
    const gaps = table(b, 'Antes da pausa');
    assert.ok(gaps && gaps.length >= 1);
    assert.match(gaps[0][0], /3\.\d+ s/);
    assert.match(kv(b, 'Pico de atividade'), /4 linhas/);
    assert.equal(kv(b, 'Subsistema mais ativo'), 'AoeMap');
    assert.ok(table(b, 'Evento').some((r) => /ultimo antes do crash/.test(r[2])));
    assert.match(flat(A.timeline([{ name: 'z', text: 'oi' }])), /Não reconheci/);
  },

  'release: aponta pdb, caminho pessoal, log e segredo'() {
    const tok = 'ghp_' + 'a1B2'.repeat(9);
    const drop = [
      { name: 'mod.pdb', bytes: cat('simbolos') },
      { name: 'mod.dll', bytes: dll() },
      { name: 'Trace.log', bytes: cat('linha de log') },
      { name: 'config.json', bytes: cat('{"token":"' + tok + '"}') },
      { name: 'leia-me.txt', bytes: cat('tudo certo por aqui') }
    ];
    const b = A.release(drop);
    assert.equal(kv(b, 'Arquivos com problema'), 4);
    const rows = table(b, 'Problema');
    assert.ok(rows.some((r) => r[0] === 'mod.pdb' && /Símbolos/.test(r[1])));
    assert.ok(rows.some((r) => r[0] === 'mod.dll' && /PDB embutido/.test(r[1])));
    assert.ok(rows.some((r) => r[0] === 'mod.dll' && /Caminho pessoal/.test(r[1]) && /Fulano/.test(r[2])));
    assert.ok(rows.some((r) => r[0] === 'Trace.log' && /Log de depura/.test(r[1])));
    assert.ok(rows.some((r) => r[0] === 'config.json' && /Token do GitHub/.test(r[1])));
    assert.ok(!flat(b).includes(tok));
    assert.match(flat(A.release([{ name: 'leia-me.txt', bytes: cat('sem nada') }])), /Nada suspeito/);
  },

  'yara: monta regra com hash e strings do binário'() {
    const out = A.yara([{ name: 'mod.dll', bytes: dll(), sha256: 'ab'.repeat(32) }]);
    const pre = out.find((x) => x.pre).pre;
    assert.match(pre, /import "hash"/);
    assert.match(pre, /rule jamal_revenge_mod_dll/);
    assert.match(pre, /uint16\(0\) == 0x5a4d/);
    assert.match(pre, /CreateRemoteThread/);
    assert.match(pre, /hash\.sha256\(0, filesize\) == "(?:ab){32}"/);
    assert.match(pre, /of \(\$s\*\)/);
    assert.equal(kv(out, 'Regras geradas'), 1);
  },

  'wallet: resume sinais e saldo da carteira'() {
    const addr = '3D4U3ENnW81sQJJEuS7PQZm9h6xWdbNmMbzMDNCFCUaf';
    const now = Math.floor(Date.now() / 1000);
    const mkTx = (sig, d, err) => ({ blockTime: now, meta: { err: err || null, preBalances: [100e9, 0], postBalances: [100e9 + d * 1e9, 0] }, transaction: { message: { accountKeys: [addr, 'x'] }, signatures: [sig] } });
    const info = { address: addr, sigs: [{ signature: 'a', blockTime: now, err: null }, { signature: 'b', blockTime: now - 10, err: {} }], txs: [mkTx('aaaaaaaaaaaaaaaaaaaa', 2), mkTx('bbbbbbbbbbbbbbbbbbbb', -0.5)] };
    const b = A.wallet(info);
    assert.equal(kv(b, 'Assinaturas recentes'), 2);
    assert.equal(kv(b, 'Com erro'), 1);
    assert.equal(kv(b, 'Entrou (SOL)'), '2.0000');
    assert.equal(kv(b, 'Saiu (SOL)'), '0.5000');
    assert.equal(kv(b, 'Saldo líquido (SOL)'), '1.5000');
    assert.equal(kv(b, 'Ativa nos últimos 30 dias'), 'sim');
    assert.equal(table(b, 'Assinatura').length, 2);
    assert.match(flat(A.wallet({ address: addr, sigs: [], txs: [] })), /Sem transações/);
  },

  'pe: lê imports, PDB, seção e caminho pessoal'() {
    const b = A.pe(dll());
    assert.equal(kv(b, 'Tipo'), 'DLL x64');
    assert.equal(kv(b, 'Caminho do PDB'), 'C:\\Users\\Fulano\\x\\mod.pdb');
    assert.deepEqual(table(b, 'O que faz')[0].slice(0, 2), ['CreateRemoteThread', 'KERNEL32.dll']);
    assert.match(flat(b), /gravável e executável/);
    assert.throws(() => A.pe(cat('não é um programa'.repeat(9))), /Não é um EXE/);
  },
  'segredos: acha em ASCII e UTF-16, mascara e não inventa'() {
    const tok = 'ghp_' + 'a1B2'.repeat(9);
    const wide = [...'fulano@exemplo.com.br'].join('\0') + '\0';
    const b = A.secrets([{ name: 'f', bytes: cat('xx ', tok, ' ', tok, '\0\0', wide, '\0\0[', Array(64).fill('7').join(','), ']') }]);
    const rows = table(b, 'Achado');
    assert.deepEqual(rows.map((r) => r[1]), ['Token do GitHub', 'Chave de carteira Solana', 'E-mail']);
    assert.equal(rows[0][4], 2);
    assert.ok(!flat(b).includes(tok));
    assert.match(flat(A.secrets([{ name: 'n', bytes: cat('texto comum a@b 12:30 foo=bar') }])), /Nada encontrado/);
    assert.match(flat(A.secrets([{ name: 'r', bytes: cat('Rar!\x1a\x07') }])), /compactado/);
  },
  'pcap e pcapng: conversas, DNS, SNI e HTTP'() {
    for (const f of [pcap, ng]) {
      const b = A.pcap(f);
      assert.equal(kv(b, 'Pacotes'), 4);
      assert.equal(kv(b, 'Conversas'), 3);
      assert.match(kv(b, 'Período'), /^2023-11-14 22:13:20/);
      assert.deepEqual(table(b, 'Respostas'), [['wiki.test', 1, '1.2.3.4']]);
      assert.deepEqual(table(b, 'Nome (SNI)'), [['site.test', 1]]);
      assert.deepEqual(table(b, 'Alerta')[0].slice(2), ['GET claro.test/a', 'credencial ou cookie sem criptografia']);
    }
  },
  'solana: quem pagou, quanto e para quem'() {
    const tx = { slot: 1, blockTime: 1.7e9, meta: { err: null, fee: 5000, preBalances: [2e9, 0], postBalances: [989995000, 1010000000], innerInstructions: [] },
      transaction: { message: { accountKeys: [{ pubkey: 'AAA', signer: true }, { pubkey: 'BBB' }], instructions: [{ program: 'system', parsed: { type: 'transfer', info: { source: 'AAA', destination: 'BBB', lamports: 1010000000 } } }] } } };
    const b = A.solana(tx);
    assert.deepEqual(table(b, 'Quanto'), [['AAA', 'BBB', '1.01 SOL', 'SOL']]);
    assert.equal(table(b, 'Mudança')[1][1], '+1.01 SOL');
    assert.match(flat(A.solana({ ...tx, meta: { ...tx.meta, err: { x: 1 } } })), /nada abaixo foi transferido/);
    assert.match(flat(A.solana(null)), /não encontrada/);
  },
  'arquivos cortados ou corrompidos não travam'() {
    let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
    for (const [fn, src] of [[A.pe, dll()], [A.pcap, pcap], [A.pcap, ng]]) for (let i = 0; i < 1500; i++) {
      const b = src.slice(0, i % 3 ? src.length : rnd(src.length));
      for (let k = 0; k < 4 && b.length; k++) b[rnd(b.length)] = rnd(256);
      const t = Date.now();
      try { fn(b); } catch (e) { assert.ok(e instanceof RangeError || /Não é um/.test(e.message), e.stack); }
      assert.ok(Date.now() - t < 1000, 'lento demais');
    }
  },
};
for (const [name, fn] of Object.entries(tests)) { fn(); console.log('  ✓ ' + name); }
