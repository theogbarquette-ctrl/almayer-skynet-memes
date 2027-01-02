# Servidor do chat

Worker do Cloudflare que liga os visitantes do chat do site e repassa as consultas da ROSA ao Tinab.
Enquanto `CHAT_SERVER` estiver vazio no `index.html`, o chat continua local.

## Ligar (uma vez, tudo pelo navegador)
1. Crie a conta em https://dash.cloudflare.com/sign-up e abra **Workers & Pages** uma vez, para a conta ganhar o endereço `workers.dev`.
2. Em https://dash.cloudflare.com/profile/api-tokens crie um token com o modelo **Edit Cloudflare Workers**, só para essa conta.
3. No GitHub, em *Settings → Secrets and variables → Actions*, crie `CLOUDFLARE_API_TOKEN` com o token e `CHAT_ADMIN_KEY` com uma senha longa sua, para moderar.
4. Em *Actions → Servidor do chat*, clique **Run workflow**. O endereço aparece no fim do passo "Publicar no Cloudflare".
5. Ponha esse endereço em `CHAT_SERVER`, no `index.html`, sem barra no fim.

## Moderação
No chat, escreva `/admin` e a sua senha. Aparecem "apagar" e "bloquear" em cada mensagem. O bloqueio dura 7 dias e vale para a pessoa e para a rede dela.

## O que fica guardado
As 200 mensagens mais novas, por até 30 dias, os nomes em uso e os bloqueios. Do IP fica só um hash com sal. Excluir o perfil no chat apaga as mensagens da pessoa.

## Limites
500 caracteres por mensagem, 6 mensagens a cada 10 segundos, 200 conexões, 3 consultas ao Tinab por hora por rede e 40 por dia no total.

## Testes
`npm ci && npm test` nesta pasta (Node 22).
