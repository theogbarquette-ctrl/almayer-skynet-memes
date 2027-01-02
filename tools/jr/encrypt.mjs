// Criptografa o .rar para publicar: JR_SECRET=<64 hex> node tools/jr/encrypt.mjs "jamal revenge 4,0.rar"
// Gere o segredo uma vez (openssl rand -hex 32) e guarde o mesmo valor no GitHub.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { checkSecret, decryptFile, encryptFile } from './core.mjs';

const secret = checkSecret(process.env.JR_SECRET);
const data = readFileSync(process.argv[2]);
const enc = encryptFile(secret, data);
if (!decryptFile(secret, enc).equals(data)) throw new Error('Conferência falhou');
const dir = process.argv[3] || 'downloads';
const sha256 = createHash('sha256').update(data).digest('hex');
writeFileSync(dir + '/jamal-revenge-4.0.enc', enc);
writeFileSync(dir + '/jamal-revenge-4.0.json', JSON.stringify({ name: 'jamal-revenge-4.0.rar', size: data.length, sha256 }) + '\n');
console.log('Pronto. SHA-256 do .rar: ' + sha256);
