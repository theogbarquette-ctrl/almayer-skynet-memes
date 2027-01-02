#!/usr/bin/env bash
# Abre as doações da Jamal Revenge 4,0 num passo só, no seu computador.
# Gera o segredo, criptografa o .rar, salva o JR_SECRET no GitHub (sua conta já
# conectada pelo gh) e publica o arquivo. O segredo NUNCA aparece na tela.
#
# Uso (no Git Bash, macOS ou Linux), a partir da raiz do repositório:
#   bash tools/jr/abrir-doacoes.sh "CAMINHO/PARA/jamal revenge 4,0.rar"
set -euo pipefail

RAR="${1:-}"
if [ -z "$RAR" ] || [ ! -f "$RAR" ]; then
  echo "Erro: informe o caminho do .rar da 4,0. Ex.:" >&2
  echo '  bash tools/jr/abrir-doacoes.sh "~/Desktop/jamal revenge 4,0.rar"' >&2
  exit 1
fi
for c in node git gh; do command -v "$c" >/dev/null || { echo "Erro: '$c' não encontrado. Instale antes de rodar." >&2; exit 1; }; done
[ -f tools/jr/encrypt.mjs ] || { echo "Erro: rode a partir da raiz do repositório (onde está tools/jr/)." >&2; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Erro: faça login no GitHub primeiro com: gh auth login" >&2; exit 1; }

REPO="$(gh repo view --json nameWithOwner -q .nameWithOwner)"
echo "Repositório: $REPO"

# 1) Gera o segredo (64 hex) só aqui. Guarda uma cópia local, fora do Git.
if command -v openssl >/dev/null; then SECRET="$(openssl rand -hex 32)"; else SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')"; fi
umask 077
printf '%s\n' "$SECRET" > jr-secret.txt
echo "Segredo gerado e guardado em jr-secret.txt (NÃO envie esse arquivo a ninguém; ele já está no .gitignore)."

# 2) Criptografa o .rar para downloads/ (confere o round-trip por dentro).
JR_SECRET="$SECRET" node tools/jr/encrypt.mjs "$RAR"

# 3) Salva o JR_SECRET no GitHub pela stdin (não passa pela linha de comando nem pelo histórico).
printf '%s' "$SECRET" | gh secret set JR_SECRET --repo "$REPO"
echo "JR_SECRET salvo nos secrets do GitHub."
unset SECRET

# 4) Publica o arquivo criptografado na main.
git add -f downloads/jamal-revenge-4.0.enc downloads/jamal-revenge-4.0.json
if git diff --cached --quiet; then
  echo "O arquivo criptografado já estava publicado, sem mudança."
else
  git commit -q -m "Publica a Jamal Revenge 4,0 criptografada"
  git push origin HEAD:main
  echo "Arquivo criptografado publicado na main."
fi

# 5) Dispara a conferência agora (o agendamento do GitHub às vezes demora horas).
gh workflow run jr-donations.yml --repo "$REPO" --ref main >/dev/null 2>&1 && echo "Conferência disparada." || echo "Aviso: não consegui disparar o workflow; ele roda sozinho em alguns minutos."

echo
echo "Pronto. Em 1 a 3 minutos a página deve mostrar as doações abertas."
echo "Guarde o jr-secret.txt num lugar seguro: é ele que decifra o arquivo para quem doa."
echo "Faça então uma doação de teste de 2 dólares pelo QR da página para confirmar a liberação."
