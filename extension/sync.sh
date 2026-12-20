#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────────────────
# sync.sh — gera o snapshot offline do site para dentro da extensão.
#
#   extension/app/index.html  ← cópia de ../index.html, com:
#     • <link> de Google Fonts removidos (offline puro; fallback serif)
#     • registro do service worker neutralizado (sw.js não é embutido)
#     • app-shim.js injetado no topo (storage/indexedDB seguros no sandbox)
#     • window.__SNAPSHOT_VERSION__ definido (SHA do commit)
#   extension/app/VERSION     ← mesmo SHA, para o launcher ler sem parsear HTML
#
# A FONTE DA VERDADE é o index.html da raiz. Rode este script após mudar o site.
# ──────────────────────────────────────────────────────────────────────────────
set -euo pipefail
cd "$(dirname "$0")"                      # extension/
ROOT_HTML="../index.html"
SHIM="src/app-shim.js"
OUT="app/index.html"
VER_FILE="app/VERSION"

[ -f "$ROOT_HTML" ] || { echo "ERRO: $ROOT_HTML não encontrado"; exit 1; }
[ -f "$SHIM" ]      || { echo "ERRO: $SHIM não encontrado"; exit 1; }

VERSION="$(git -C .. rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M%S)"

python3 - "$ROOT_HTML" "$SHIM" "$OUT" "$VERSION" <<'PY'
import sys, re
root_html, shim_path, out_path, version = sys.argv[1:5]
html = open(root_html, encoding='utf-8').read()
shim = open(shim_path, encoding='utf-8').read()

# 1) remove Google Fonts (preconnect + stylesheet) → offline puro
html = re.sub(r'[ \t]*<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\s*\n?', '', html, flags=re.I)

# 2) neutraliza o service worker (sw.js não vai no bundle)
html = html.replace("'serviceWorker' in navigator", "false /* sw desativado na extensão */")

# 3) injeta o shim + versão logo após <head ...>
inject = ('<script data-almayer-shim>window.__SNAPSHOT_VERSION__=' + repr(version) +
          ';\n' + shim + '\n</script>')
m = re.search(r'<head[^>]*>', html, flags=re.I)
if not m:
    sys.exit('ERRO: <head> não encontrado no index.html')
html = html[:m.end()] + '\n' + inject + html[m.end():]

open(out_path, 'w', encoding='utf-8').write(html)
print('  snapshot:', out_path, '(%d bytes)' % len(html))
PY

echo "$VERSION" > "$VER_FILE"
echo "  versão:   $VERSION  → $VER_FILE"

# Checagem rápida: confirma que o snapshot está completo e sem fontes externas.
if grep -q 'fonts.googleapis.com' "$OUT"; then echo "AVISO: ainda há fonts.googleapis.com em $OUT"; fi
for marker in 'id="page-msf"' 'flab-fab' 'function sqlmapRun'; do
  grep -q "$marker" "$OUT" || { echo "ERRO: marcador ausente no snapshot: $marker"; exit 1; }
done
echo "sync OK."
