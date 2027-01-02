#!/usr/bin/env bash
# Abre as doações da Jamal Revenge 4,0 num passo só, no seu computador.
# Gera (ou reaproveita) o segredo, criptografa o .rar, salva o JR_SECRET no GitHub
# (sua conta já conectada pelo gh) e publica o arquivo. O segredo NUNCA aparece na tela.
#
# Uso (no Git Bash do Windows, macOS ou Linux), a partir da raiz do repositório:
#   bash tools/jr/abrir-doacoes.sh "CAMINHO/PARA/jamal revenge 4,0.rar"
#   bash tools/jr/abrir-doacoes.sh --rotate "CAMINHO/..."   # troca o segredo de propósito
#
# Rodar de novo com o MESMO segredo (o normal) republica o arquivo sem tirar o
# acesso de quem já doou. Trocar o segredo (--rotate) invalida o acesso antigo.
set -euo pipefail

ROTATE=0; RAR=""
for a in "$@"; do
  if [ "$a" = "--rotate" ]; then ROTATE=1; else RAR="$a"; fi
done

# ── Confere tudo que falta de uma vez, com aviso claro ──
MISS=""
for c in node git gh openssl; do command -v "$c" >/dev/null 2>&1 || MISS="$MISS $c"; done
if [ -n "$MISS" ]; then
  echo "Erro: faltam estes programas:$MISS" >&2
  echo "  - No Windows, 'git', 'openssl' e o Git Bash vêm no Git for Windows (git-scm.com)." >&2
  echo "  - 'node' em nodejs.org; 'gh' em cli.github.com (depois rode: gh auth login)." >&2
  exit 1
fi
[ -n "$RAR" ] && [ -f "$RAR" ] || { echo 'Erro: informe o caminho do .rar da 4,0. Ex.:' >&2; echo '  bash tools/jr/abrir-doacoes.sh "~/Desktop/jamal revenge 4,0.rar"' >&2; exit 1; }
[ -f tools/jr/encrypt.mjs ] || { echo "Erro: rode a partir da raiz do repositório (a pasta com tools/jr/)." >&2; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Erro: entre na sua conta do GitHub primeiro: gh auth login" >&2; exit 1; }

REPO="$(gh repo view --json nameWithOwner -q .nameWithOwner)"
echo "Repositório: $REPO"
HAS_REMOTE_SECRET=0; gh secret list --repo "$REPO" 2>/dev/null | grep -q '^JR_SECRET' && HAS_REMOTE_SECRET=1

# ── Decide o segredo: reaproveitar mantém o acesso de quem já doou ──
umask 077
if [ "$ROTATE" = "1" ]; then
  SECRET="$(openssl rand -hex 32)"; printf '%s\n' "$SECRET" > jr-secret.txt
  echo "ATENÇÃO: --rotate gerou um segredo NOVO. Quem já doou perde o acesso e precisa doar de novo."
elif [ -f jr-secret.txt ] && grep -Eq '^[0-9a-f]{64}$' jr-secret.txt; then
  SECRET="$(tr -d '\r\n' < jr-secret.txt)"
  echo "Reaproveitando o segredo guardado em jr-secret.txt (o acesso de quem já doou é mantido)."
elif [ "$HAS_REMOTE_SECRET" = "1" ]; then
  echo "Erro: o JR_SECRET já existe no GitHub, mas o backup local jr-secret.txt sumiu." >&2
  echo "O GitHub não deixa ler um segredo de volta, e gerar um novo tiraria o acesso de quem já doou." >&2
  echo "Restaure o jr-secret.txt do seu backup e rode de novo. Para trocar o segredo de propósito: --rotate" >&2
  exit 1
else
  SECRET="$(openssl rand -hex 32)"; printf '%s\n' "$SECRET" > jr-secret.txt
  echo "Segredo gerado e guardado em jr-secret.txt (já está no .gitignore; faça um backup seguro)."
fi

# ── Criptografa, salva no GitHub pela stdin, publica e dispara a conferência ──
JR_SECRET="$SECRET" node tools/jr/encrypt.mjs "$RAR"
printf '%s' "$SECRET" | gh secret set JR_SECRET --repo "$REPO"
echo "JR_SECRET salvo nos secrets do GitHub."
unset SECRET

git add -f downloads/jamal-revenge-4.0.enc downloads/jamal-revenge-4.0.json
if git diff --cached --quiet; then
  echo "O arquivo criptografado já estava igual no repositório, sem mudança para publicar."
else
  git commit -q -m "Publica a Jamal Revenge 4,0 criptografada"
  git push origin HEAD:main
  echo "Arquivo criptografado publicado na main."
fi
gh workflow run jr-donations.yml --repo "$REPO" --ref main >/dev/null 2>&1 && echo "Conferência disparada." || echo "Aviso: não consegui disparar o workflow agora; ele roda sozinho em alguns minutos."

echo
echo "Pronto. Em 1 a 3 minutos a página deve mostrar as doações abertas."
echo "Guarde o jr-secret.txt num lugar seguro: é ele que decifra o arquivo e mantém o acesso de quem doa."
echo "Depois faça uma doação de teste de 2 dólares pelo QR da página para confirmar a liberação."
