#!/usr/bin/env node
// Envia o .rar ao armazenamento privado do site no Netlify (nunca ao repositório).
//   node tools/jr-upload.mjs "jamal revenge 4,0.rar"   envia e ABRE as doações
//   node tools/jr-upload.mjs --close                   fecha as doações e os downloads
// Precisa de NETLIFY_AUTH_TOKEN e NETLIFY_SITE_ID no ambiente.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { getStore } from '@netlify/blobs';

const { NETLIFY_AUTH_TOKEN: token, NETLIFY_SITE_ID: siteID } = process.env;
const file = process.argv[2];
if (!token || !siteID || !file) {
  console.error('Uso: NETLIFY_AUTH_TOKEN=... NETLIFY_SITE_ID=... node tools/jr-upload.mjs <arquivo.rar | --close>');
  process.exit(1);
}
const store = getStore({ name: 'jr', siteID, token });
if (file === '--close') {
  await store.delete('manifest');
  console.log('Fechado.');
} else {
  const PART = 4 * 1024 * 1024;
  const data = await readFile(file);
  const sha256 = createHash('sha256').update(data).digest('hex');
  const parts = Math.ceil(data.length / PART);
  for (let i = 0; i < parts; i++) {
    await store.set('file/' + sha256 + '/' + i, new Blob([data.subarray(i * PART, (i + 1) * PART)]));
    console.log('parte ' + (i + 1) + '/' + parts);
  }
  // Por último: é o manifesto que abre as doações, então ele só existe com o arquivo completo.
  await store.setJSON('manifest', { name: 'jamal-revenge-4.0.rar', size: data.length, sha256, parts });
  console.log('Aberto. SHA-256: ' + sha256);
}
