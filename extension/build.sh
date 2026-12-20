#!/usr/bin/env bash
# build.sh — empacota a extensão para Chromium e Firefox em extension/dist/.
# Roda o sync antes, para garantir o snapshot atualizado.
set -euo pipefail
cd "$(dirname "$0")"                      # extension/

./sync.sh

mkdir -p dist
rm -f dist/almayerwiki-chromium.zip dist/almayerwiki-firefox.zip

COMMON=(src app icons)

# ── Chromium: usa manifest.json ──────────────────────────────────────────────
zip -rq dist/almayerwiki-chromium.zip manifest.json "${COMMON[@]}" \
  -x '*/.*' 'app/VERSION.bak'
echo "  → dist/almayerwiki-chromium.zip"

# ── Firefox: manifest.firefox.json entra como manifest.json ──────────────────
TMP="$(mktemp -d)"
cp -r manifest.firefox.json src app icons "$TMP/"
mv "$TMP/manifest.firefox.json" "$TMP/manifest.json"
( cd "$TMP" && zip -rq "$OLDPWD/dist/almayerwiki-firefox.zip" manifest.json src app icons -x '*/.*' )
rm -rf "$TMP"
echo "  → dist/almayerwiki-firefox.zip"

echo "build OK."
