#!/usr/bin/env python3
import os, re, sys, subprocess

os.chdir(r'C:\Users\Theo\Desktop\almayer-skynet-memes\extension')
res = subprocess.run(['git', '-C', '..', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True)
version = res.stdout.strip() or '20261222'
root_html = '../index.html'
shim_path = 'src/app-shim.js'
out_path = 'app/index.html'
version_file = 'app/VERSION'

html = open(root_html, encoding='utf-8').read()
shim = open(shim_path, encoding='utf-8').read()

html = re.sub(r'[ \t]*<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\s*\n?', '', html, flags=re.I)
html = html.replace("'serviceWorker' in navigator", 'false /* sw desativado na extensao */')

inject = '<script data-almayer-shim>window.__SNAPSHOT_VERSION__=' + repr(version) + ';\n' + shim + '\n</script>'
m = re.search(r'<head[^>]*>', html, flags=re.I)
if not m:
    sys.exit('ERRO: <head> nao encontrado')
html = html[:m.end()] + '\n' + inject + html[m.end():]

open(out_path, 'w', encoding='utf-8').write(html)
open(version_file, 'w', encoding='utf-8').write(version + '\n')
print('snapshot OK:', out_path, len(html), 'bytes, version:', version)
