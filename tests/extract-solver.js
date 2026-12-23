'use strict';
// Extrai a função _solveChallenge diretamente do index.html vivo e a carrega
// num sandbox Node, para que os testes sempre reflitam o código em produção
// (sem cópia manual que possa divergir). Fornece stubs de _log e _lastParse,
// as duas únicas dependências externas da função.
const fs = require('fs');
const path = require('path');

function loadSolver(htmlPath) {
  htmlPath = htmlPath || path.join(__dirname, '..', 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  const START = 'function _solveChallenge(text, returnAll) {';
  const END = '  // Fallback de segurança: se o gerador falhar';
  const s = html.indexOf(START);
  if (s < 0) throw new Error('extract: marcador inicial de _solveChallenge não encontrado em ' + htmlPath);
  const e = html.indexOf(END, s);
  if (e < 0) throw new Error('extract: marcador final (ROSA-style post templates) não encontrado em ' + htmlPath);

  // slice termina logo após o "}" de fechamento da função + espaços.
  const fnSource = html.slice(s, e);

  const sandbox = [
    '"use strict";',
    'var _log = function(){};',      // silencia logs do solver
    'var _lastParse = {};',          // o solver atribui a esta var externa
    fnSource,
    'module.exports = {',
    '  solve: _solveChallenge,',
    '  lastParse: function(){ return _lastParse; }',
    '};'
  ].join('\n');

  const Module = require('module');
  const m = new Module('solver-sandbox');
  m._compile(sandbox, 'solver-sandbox.js');
  return m.exports;
}

module.exports = { loadSolver };
