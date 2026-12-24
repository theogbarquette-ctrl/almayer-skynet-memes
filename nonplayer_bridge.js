/**
 * Nonplayer Bridge para ROSA / AlmayerWiki (Node.js nativo)
 * Roda um servidor HTTP em 0.0.0.0:8765, aceitando conexões de qualquer máquina/endereço
 * e suporte completo a CORS.
 */
const http = require('http');
const PORT = process.env.PORT || 8765;
const HOST = process.env.HOST || '0.0.0.0';

const server = http.createServer((req, res) => {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.url === '/' || req.url === '/health' || req.url === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'online',
      version: '1.0.0',
      bridge: 'Almayer-Nonplayer-Bridge-Node',
      host: HOST,
      port: PORT
    }));
    return;
  }

  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    let data = {};
    try { data = JSON.parse(body || '{}'); } catch(e) {}
    
    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      message: 'Processed by Nonplayer Bridge (Node.js)',
      received: data
    }));
  });
});

server.listen(PORT, HOST, () => {
  console.log('============================================================');
  console.log(`  ROSA Nonplayer Bridge rodando em http://${HOST}:${PORT}`);
  console.log('  Aceitando conexões de qualquer máquina / endereço.');
  console.log('  Pressione Ctrl+C para encerrar.');
  console.log('============================================================');
});
