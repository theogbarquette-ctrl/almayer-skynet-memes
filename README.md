# AlmayerWiki — Base de Dados Classificada (CM-SS13)

Uma **wiki interativa de ficção** no universo *Aliens / Colonial Marines* (CM-SS13),
combinada com uma **suíte educacional de pentesting** que roda no navegador, IAs de
personagem (MOTHER, ARES, ROSA) e gamificação.

> ⚠️ **Aviso — uso educacional e responsabilidade:** este projeto existe **para estudo e
> aprendizado** de segurança. Muitas ferramentas fazem trabalho real (hashing, cifragem,
> quebra de hash por dicionário, codificações, análise), outras ainda têm saída
> demonstrativa (veja [Novas implementações](#-novas-implementações)). **O uso é de inteira
> responsabilidade do usuário** — empregue apenas em sistemas e dados que você tem
> autorização para testar.

🔗 **No ar:** https://theogbarquette-ctrl.github.io/almayer-skynet-memes/

---

## O que é

O AlmayerWiki é um **site de página única (SPA) em um único `index.html`**, sem build e sem
dependências externas — funciona **100% offline** (PWA instalável). Ele reúne, no mesmo lugar:

- **Lore** da nave USS Almayer, xenomorfos, marines, a IA MOTHER e o incidente "Skynet".
- Uma **suíte de ~300 ferramentas de pentesting** para estudo, organizadas em ~45 páginas.
- **Personagens de IA** que conversam e reagem (MOTHER, ARES, ROSA).
- Um **launcher flutuante** (⚡) para achar e executar qualquer ferramenta rapidamente.
- Uma **extensão de browser** opcional para usar as ferramentas sem abrir o site.

---

## Funções principais

### 🧰 Suíte de ferramentas (para estudo)
Cada ferramenta tem entrada e saída em "console". Muitas são **funcionais** (processam a
entrada de verdade — ver abaixo); as que dependem de rede/SO têm, por ora, **saída
demonstrativa** e estão listadas em [Novas implementações](#-novas-implementações):

- **Recon / OSINT** — Nmap NSE, theHarvester, Shodan, Recon-ng, Maltego; `amass`, `subfinder`,
  `nuclei`, `arjun`, `masscan` (Recon Avançado).
- **Web** — sqlmap, Nikto, Gobuster, XSStrike, Wfuzz, Burp Suite; JWT, SSRF, XXE, SSTI, ffuf,
  GraphQL (Web App Avançado).
- **Senhas** — John the Ripper, Hashcat, Hydra, Crunch, CeWL.
- **Redes / MITM** — Wireshark, Responder, bettercap, hping, testssl, sslscan.
- **Wireless / RF** — Aircrack-ng (airodump/aireplay/handshake), SDR, BLE.
- **Active Directory** — mimikatz, Rubeus, PowerView, evil-winrm, Impacket, BloodHound, Empire,
  CrackMapExec (SMB/WinRM/LDAP).
- **C2 avançado** — Havoc, Cobalt Strike, Sliver, Covenant.
- **Pós-exploração / pivot** — chisel, ligolo-ng, socat, proxychains.
- **Evasão** — Veil, bypass de AMSI, Shellter, encoders.
- **Exploração binária** — pwntools (checksec/cyclic/exploit), ROP, Ghidra.
- **Cloud** — Pacu, ScoutSuite, kube-hunter, docker escape.
- **ICS/SCADA** — CAN bus, Modbus, DNP3, exploração de PLC.
- **Cripto** — ataques a RSA (small-e, Wiener, Fermat, Håstad), recuperação de XOR, steghide/zsteg.
- **Forense** — Volatility, Binwalk, Strings, Radare2; recuperação de arquivos, Exiftool, timeline,
  esteganografia, hash lookup (Perícia & Recuperação).
- **CyberChef** — codificação/decodificação, hashes, XOR, entropia, "Magic".
- **MSF Console** — console estilo Metasploit com comandos (`version`, `hosts`, `creds`, `loot`…),
  msfvenom e integração opcional "Kali real".

<details>
<summary><b>📜 Catálogo completo de ferramentas (clique para expandir)</b></summary>

> Para estudo. Também acessíveis pelo launcher ⚡ (`Ctrl+K`). Muitas processam a entrada de
> verdade; as que dependem de rede/SO têm, por ora, saída demonstrativa — ver
> [Novas implementações](#-novas-implementações).

| Categoria | Ferramentas |
|---|---|
| **Recon / OSINT** | theHarvester · Shodan · Recon-ng · Maltego (entity graph) · amass · subfinder · Nuclei · Arjun · Masscan · Nmap NSE |
| **Web** | sqlmap (detect/`--dump`) · Nikto (+SSL) · Gobuster · XSStrike · Wfuzz · Burp Suite (intercept/replay/intruder/decoder) |
| **Web App avançado** | JWT (decode/`none`/RS→HS256/forge admin) · SSRF · XXE · SSTI (Jinja/Twig) · ffuf · GraphQL (introspection/injection/batch) |
| **Senhas** | John the Ripper · Hashcat · Hydra · CeWL · Crunch |
| **Wireless** | airodump-ng · aireplay-ng (deauth) · captura de handshake · aircrack-ng |
| **Rádio Frequência** | SDR (scan/decode/replay) · BLE (scan/sniff/jam) · Yautja Comms (temático) |
| **Rede / MITM** | Wireshark (filtros/captura) · Responder · bettercap (ARP/DNS/HTTP spoof) · hping · testssl · sslscan |
| **Active Directory** | mimikatz · Rubeus · PowerView · evil-winrm · Impacket · BloodHound · Empire · CrackMapExec (SMB/WinRM/LDAP) |
| **C2 avançado** | Havoc · Cobalt Strike · Sliver · Covenant |
| **Pivot / túnel** | chisel · ligolo-ng · proxychains · socat |
| **Evasão** | Veil · bypass de AMSI · Shellter · encoder de shellcode |
| **Exploração binária** | pwntools (checksec/cyclic/exploit/pwndbg) · ROP (search/build chain) · Ghidra (decompile) |
| **Cloud** | Pacu · ScoutSuite · kube-hunter (passive/active) · docker escape |
| **ICS / SCADA** | candump/cansend/canfuzz (CAN bus) · Modbus · DNP3 · PLC exploit |
| **Criptografia** | RSA (small-e/Wiener/Fermat/Håstad) · XOR (Kasiski/IC/frequência) · steghide (embed/extract) · zsteg |
| **Forense** | Volatility · Binwalk (+extract) · Strings · Radare2 |
| **Perícia & Recuperação** | HexDump · File Carver · SHA-256/512 · load disk image · recover deleted · Exiftool (+strip) · timeline/IOC · stegdetect/LSB · steghide · hash lookup |
| **CyberChef** | base64/URL/hex/HTML (enc/dec) · ROT13/47 · reverse · maiúsc/minúsc · MD5/SHA1/SHA-256/SHA-512 · XOR · binário · entropia · Magic |
| **MSF Console** | version · sessions · jobs · loot · creds · db sync · scan LAN · auto-exploit · msfvenom · brute-force · integração "Kali real" |
| **Mobile** | apktool (decompile/build/manifest) · MobSF (static/dynamic) · Frida (inject/REPL) |
| **Engenharia Social** | SET · GoPhish · evilginx (start/sessions/creds) · gerador de script de vishing |
| **Pentesting Suite (básico)** | port scan · hash cracker · packet sniffer · keypad cracker |
| **Lore / IA** | ARES Mainframe · ROSA (NL↔ROSA, Moltbook: post/comment/reply/rank) · gerador de AAR |

</details>

### ✅ Já funcionais (processam a entrada de verdade)
Rodam 100% no navegador, sobre a entrada que você fornece:
- **CyberChef** — base64/URL/hex/HTML, ROT13/47, reverse, maiúsc/minúsc, MD5/SHA-1/SHA-256/SHA-512,
  XOR, binário, entropia, Magic (via WebCrypto).
- **Hash & cripto utilitária** — SHA-256/512, HMAC, AES-GCM, base32, morse, ROT13, epoch, JSON,
  gerador de senha/UUID/bytes (CSPRNG).
- **JWT** — decode, ataque `alg:none`, forjar token admin (tokens reais).
- **Quebra por dicionário** — John e Hashcat conferem hashes reais contra uma mini-wordlist
  (`ROCKYOU_MINI`) usando WebCrypto.
- **Forense local** — HexDump, Strings, hash (SHA-256/512) sobre a entrada dada.
- **Crunch** — gerador de wordlist exaustivo (`?l ?u ?d ?s ?a` + literais), com contagem real e
  download do `wordlist.txt`.
- **CeWL** — extrai palavras de verdade de um texto colado ou de uma página (mesma origem/CORS),
  com frequência e wordlist baixável.
- **pwntools `cyclic`** — padrão De Bruijn real e busca de offset (`cyclic N` / `offset 0x…`).
- **Geradores de payload** — SSRF (metadata/bypasses), XXE (file/OOB/billion laughs), SSTI
  (Jinja2/Twig), XSS (por contexto + codificações + polyglot) e GraphQL (introspecção/IDOR/batch).
  Produzem payloads reais, copiáveis e baixáveis em `.txt` — sem respostas fabricadas.
- **msfvenom (reverse/bind shells)** — gera one-liners reais (bash, nc, Python, PHP, Perl,
  PowerShell) por LHOST/LPORT, com download; para shellcode nativo, emite o comando `msfvenom`
  exato + o handler `multi/handler` (o navegador não monta shellcode).
- **hashid** — identifica o tipo de hash por prefixo/charset/comprimento (MD5, NTLM, SHA-*, bcrypt,
  sha256/512crypt, MySQL, LM, LDAP, Django…) e sugere o modo do `hashcat -m` e o formato do John.
- **Mutator de wordlist** — aplica regras reais (case, leet, reverse, prefixos/sufixos
  dígitos/anos/símbolos) sobre palavras-base e gera a wordlist baixável.
- **CUPP** — perfilador de senha: combina dados pessoais (nomes, pet, empresa, anos) com
  separadores, anos, leet e case numa wordlist dirigida, baixável.
- **TOTP / 2FA** — gera o código TOTP real (RFC 6238, HMAC-SHA1 via WebCrypto) de um segredo
  base32, com código anterior/próximo e URI `otpauth://`. Confere com os vetores oficiais.
- **JWT (HS256)** — além de decode e ataque `alg:none`, agora **assina de verdade** (HMAC-SHA256
  via WebCrypto), **crackeia** o segredo HS256 por dicionário comparando a assinatura real, e faz
  a confusion RS→HS256 assinando com a chave pública como segredo. Sem assinaturas fabricadas.
- **Diceware (passphrase)** — gera passphrases com CSPRNG real (`crypto.getRandomValues` +
  rejection sampling, sem viés de módulo) a partir de uma lista única de 249 palavras (~7,96
  bits/palavra), com entropia calculada honestamente e download `.txt`.
- **OpenSSL CSR** — monta comandos reais e corretos (`genrsa`/`ecparam`, `req -new -addext
  subjectAltName`, auto-assinado e verificação) a partir de CN/SAN/O/C, com SAN DNS+IP e download `.sh`.
- **Par de chaves (WebCrypto)** — gera um par de chaves **real** no navegador
  (`crypto.subtle.generateKey`: RSA-2048 ou EC P-256) e exporta PEM PKCS#8/SPKI (os PEMs
  re-importam como chaves válidas). Combina com o gerador de CSR acima.
- **Gerador de senhas** — CSPRNG real (rejection sampling), classes configuráveis (U/L/D/S),
  exclusão de ambíguos, garante ≥1 char de cada classe, entropia honesta e download `.txt`.
- **Token / API key** — CSPRNG real em vários formatos: UUID v4 (RFC 4122), hex (32 bytes),
  base62 (40 chars), base64url (32 bytes) e API key com prefixo (`ak_live_…`).
- **ULID** — 48 bits de timestamp + 80 bits CSPRNG em Crockford base32 (26 chars, ordenável por
  tempo); o timestamp codificado decodifica de volta para a hora real de geração.
- **PBKDF2 (derivação)** — deriva e exibe a chave real via WebCrypto (`deriveBits`, SHA-1/256/512,
  iterações configuráveis); confere com o vetor RFC 6070 (SHA-1, c=1) e vetores SHA-256 conhecidos.
- **Basic Auth** — monta o header `Authorization: Basic` real (base64 de `user:pass`, UTF-8 seguro)
  com exemplos de `curl -H` / `curl -u` e o comando de decodificação.
- **Hashcat mask** — calcula o keyspace exato (BigInt) de uma máscara (`?l ?u ?d ?s ?a ?h ?H` +
  literais), estima o tempo de brute-force e gera as primeiras candidatas em ordem de radix misto.
- **CIDR expander** (recon) — expande um CIDR IPv4 real: rede, broadcast, faixa utilizável,
  total/utilizáveis e amostra de IPs com download (matemática conferida: /30→4/2, /24 alinha a rede).
- **Subdomínios (permutações)** (recon) — gera candidatos reais para DNS brute-force a partir de um
  domínio + palavras (prefixo, dash-join e concatenação), com download.
- **IP obfuscation (SSRF)** (recon) — gera formas ofuscadas reais de um IPv4 (dword decimal/hex,
  octal, hex por octeto, classe A curta, IPv4-mapeado IPv6, URLs) — todas resolvem para o mesmo IP.
- **E-mails corporativos** (OSINT) — aplica formatos comuns a um nome (remove acentos) + domínio e
  gera candidatos para verificação, com download. Não confirma existência.
- **Google dorks** (OSINT) — monta queries reais de recon para um domínio (site:, filetype:, inurl:,
  intitle:"index of", pastebin/github etc.), com download.
- **Usernames** (OSINT) — formatos comuns derivados de um nome (sem acentos), com download.
- **Reverse shell** (web) — substitui LHOST/LPORT em templates reais (bash, nc, python3, php, perl,
  ruby, powershell, socat) + listener e variante base64; valida host/porta. Com download.
- **CSRF PoC** (web) — gera um formulário HTML com auto-submit (artefato real), com os valores
  escapados nos atributos. Com download `.html`.
- **Security headers** (web) — gera o baseline de hardening (CSP, HSTS, X-Frame-Options, etc.) no
  formato nginx / apache / raw. Com download.
- **XOR 1-byte (brute)** (crypto) — testa as 256 chaves e pontua por inglês; recupera a chave e o
  texto (confere com o vetor cryptopals set 1/3: chave `0x58` → "Cooking MC's like a pound of bacon").
- **CRC32** (crypto) — checksum real tabela-padrão (poly 0xEDB88320); confere `"123456789"` =
  `0xCBF43926` e o pangrama da raposa = `0x414FA339`.
- **Magic bytes** (crypto) — identifica o tipo de arquivo pela assinatura real (PNG, JPEG, PDF, ZIP,
  ELF, PE, GZIP, SQLite, MS Office… ~30 assinaturas) + dump ASCII.
- **Base58** (crypto) — encode/decode real (alfabeto Bitcoin); confere `"Hello World!"` →
  `2NEpo7TZRRrLZSi2U` e round-trip.
- **RC4** (crypto) — cifra de fluxo real (KSA+PRGA), cifrar/decifrar; confere os vetores
  `Key`/`Plaintext` → `BBF316E8D940AF0AD3` e `Wiki`/`pedia` → `1021BF0420`.
- **ROT-N** (crypto) — mostra os 25 deslocamentos de César e destaca o ROT13.
- **Request → código** (Burp) — converte a requisição do Proxy (método/URL/headers/body) em `curl`,
  `fetch` (JS) ou `requests` (Python), com download.
- **Set-Cookie audit** (Burp) — analisa as flags de um ou mais cookies (Secure, HttpOnly, SameSite,
  Domain amplo) e aponta os riscos (XSS/CSRF/HTTP puro).
- **Audit headers** (Burp) — avalia a presença dos security headers numa resposta (CSP, HSTS,
  nosniff, X-Frame-Options, Referrer/Permissions-Policy), aponta `Server`/`X-Powered-By` e dá nota A–F.
- **NT hash** (AD) — gera o NT hash real `MD4(UTF-16LE(senha))` (MD4 implementado do zero, confere
  `NTLM("password")` = `8846f7ea…` e RFC 1320) + formatos de pass-the-hash.
- **Túnel SSH** (pivot) — gera comandos reais de port-forward `-L`/`-R`/`-D` + proxychains/chisel.
- **PowerShell -EncodedCommand** (evasion) — base64 de UTF-16LE (confere `-enc` de `whoami` =
  `dwBoAG8AYQBtAGkA`).
- **Buckets (permutações)** (cloud) — gera nomes candidatos (sufixos dev/prod/backup/…) e as URLs
  S3/GCS/Azure de cada um, com download.
- **Metadata (SSRF)** (cloud) — cheat-sheet real de endpoints IMDS (AWS v1/v2, GCP, Azure,
  DigitalOcean, Alibaba, Oracle) com os headers obrigatórios, com download.
- **Checar acesso público** (cloud) — gera os comandos reais (curl/aws/gsutil) para testar se um
  bucket é listável, com a interpretação dos códigos 200/403/404.
- **CPF / CNPJ** (Web II) — gera e valida com dígitos verificadores reais (módulo 11); dados de
  teste fictícios para formulários/fuzzing (confere o vetor `111.444.777-35`).
- **Cartão de teste (Luhn)** (Web II) — gera e valida números fictícios que passam no Luhn (Visa/
  Mastercard/Amex, com prefixo e comprimento corretos); não são cartões reais.
- **UUID v5** (crypto) — deriva UUID determinístico via `SHA-1(namespace‖nome)` (confere
  `v5(DNS,"example.com")` = `cfbff0d1-…`).
- **Punycode / IDN** (crypto) — converte domínio unicode para `xn--` (RFC 3492) — base de ataques
  homográficos (`münchen.de` → `xn--mnchen-3ya.de`).
- **Ascii85** (crypto) — encode/decode real (confere `"Man "` → `9jqo^`) com round-trip.
- **hexdump** (forense) — dump canônico `-C` (offset/hex/ASCII) de texto ou bytes `hex:`.
- **strings** (forense) — extrai sequências ASCII imprimíveis (mín. 4) com offset, de texto ou bytes.
- **Entropia (Shannon)** (forense) — calcula H em bits/byte + histograma dos bytes mais frequentes
  (0 p/ repetitivo, ~8 p/ cifrado/compactado); verificado contra os extremos.
- **adb cheat-sheet** (mobile) — gera os comandos adb reais p/ um pacote (instalar, extrair APK,
  permissões, logcat por PID, run-as, backup), com download.
- **Frida hook** (mobile) — gera um `hook.js` real que intercepta todas as sobrecargas de uma
  `Classe.metodo` (loga args e retorno) + comando de execução.
- **APK recon** (mobile) — fluxo estático real (apktool/jadx/aapt + grep de segredos + libs `.so`).
- **Dorks Shodan/Censys** (recon II) — gera queries reais (hostname/ssl/org/cert) p/ Shodan, Censys,
  FOFA e ZoomEye a partir de um domínio.
- **DNS enum** (recon II) — comandos reais `dig`/AXFR/subfinder/amass/dnsx/puredns p/ enumeração.
- **WHOIS/ASN/cert** (recon II) — WHOIS, faixas de IP por ASN (amass intel) e subdomínios via
  Certificate Transparency (`crt.sh` + `jq`).
- **WPA-PSK (PMK)** (wireless) — deriva o PMK real `PBKDF2-HMAC-SHA1(passphrase, SSID, 4096, 256)`
  via WebCrypto; confere o vetor IEEE 802.11i (`"password"`/`"IEEE"`).
- **Filtros de tráfego** (wireshark) — gera o BPF do `tcpdump` e o display filter do Wireshark/`tshark`
  a partir de host/porta/protocolo.
- **Firewall** (netops) — gera regras reais equivalentes em `iptables`, `nftables` e `ufw`
  (permitir/bloquear porta, origem opcional), com validação.
- **HMAC** (cyberchef) — calcula HMAC real (SHA-256/SHA-1/SHA-512) via WebCrypto; confere o
  vetor RFC 4231 (`HMAC-SHA256("key", "The quick brown fox…")`).
- **Adler-32 / CRC-16** (cyberchef) — checksums reais: Adler-32 (mod 65521) e CRC-16/CCITT-FALSE
  (poly `0x1021`, init `0xffff`); confere `Adler-32("Wikipedia")=0x11e60398` e `CRC-16("123456789")=0x29b1`.
- **Vigenère** (cyberchef) — cifra/decifra de Vigenère real, preservando maiúsculas e não-letras;
  confere o vetor clássico `"ATTACKATDAWN"`/`"LEMON"` = `"LXFOPVEFRNHR"`.
- **MD5** (cyberchef) — hash MD5 real do zero (RFC 1321); confere `MD5("abc")=900150983cd24fb0d6963f7d28e17f72`
  e `MD5("")=d41d8cd98f00b204e9800998ecf8427e`. Também substitui o antigo `[MD5-sim]` da receita.
- **SHA digest** (cyberchef) — SHA-1/256/384/512 reais via WebCrypto; confere
  `SHA-256("abc")=ba7816bf…20015ad` e `SHA-1("abc")=a9993e36…`.
- **Base32 (RFC 4648)** (cyberchef) — codifica/decodifica Base32 real; confere
  `base32("foobar")=MZXW6YTBOI======` e o round-trip de volta a `foobar`.
- **Conversores (cyberchef)** — lote de conversões reais puro client-side, verificáveis:
  URL (percent-encoding), entidades HTML, Hex⇄texto, Base64/Base64URL⇄texto, Binário⇄texto,
  ROT13, ROT47, Atbash, Código Morse⇄texto, alfabeto fonético NATO, bases numéricas
  (bin/oct/dec/hex), Unix epoch⇄ISO 8601, UUID v7 (ordenável por tempo), Gzip/Deflate reais
  (`CompressionStream`, confere o magic `1f 8b` e round-trip), inverter string e conversão de caixa.
- **HOTP (RFC 4226)** (cyberchef) — gera o código HOTP-6 real (segredo base32 + contador),
  reusando `_b32decode`/`_hotp`; confere os vetores do apêndice D da RFC 4226 (`755224`, `287082`, …).
- **JSON (format/minify/validar)** (cyberchef) — formata ou minifica e valida o JSON via
  `JSON.parse`/`stringify`, reportando o erro exato quando inválido.
- **IPv6 (expand/comprimir)** (cyberchef) — expande para a forma completa de 8 grupos e comprime
  para a forma canônica RFC 5952 (`2001:db8::1` ⇄ `2001:0db8:0000:…:0001`).
- **Base45 (RFC 9285)** (cyberchef) — codifica/decodifica Base45 real; confere o vetor `"AB"→"BB8"`
  e o round-trip de `"Hello!!"→"%69 VD92EX0"`.
- **chmod (octal⇄simbólico)** (cyberchef) — converte permissões reais nos dois sentidos
  (`755 ⇄ rwxr-xr-x`, `644 ⇄ rw-r--r--`), com detecção automática do formato.
- **Calculadora de sub-rede IPv4** (cyberchef) — de `IP/prefixo` calcula máscara, wildcard, rede,
  broadcast, primeiro/último host e total/utilizáveis (reusa `_ip2int`/`_int2ip`).
- **MAC → EUI-64 / IPv6 link-local** (cyberchef) — converte um MAC no identificador EUI-64 e no
  endereço `fe80::` (inverte o bit U/L, insere `ff:fe`); `00:11:22:33:44:55` → `fe80::211:22ff:fe33:4455`.
- **Numerais romanos ⇄ inteiro** (cyberchef) — converte nos dois sentidos com validação
  (`1994 ⇄ MCMXCIV`, 1–3999).
- **Dígito verificador EAN-13/UPC-A/ISBN-13** (cyberchef) — calcula o check digit real
  (`400638133393`→`...31`, `03600029145`→`...52`, `978030640615`→`...7`).
- **DNS reverso (PTR)** (cyberchef) — monta o nome reverso real: IPv4 `8.8.4.4`→`4.4.8.8.in-addr.arpa`
  e IPv6 em nibbles `...ip6.arpa` (reusa `_ipv6Expand`).
- **Cor hex ⇄ RGB ⇄ HSL** (cyberchef) — converte entre formatos reais
  (`#ff8800` → `rgb(255,136,0)` → `hsl(32,100%,50%)`; aceita `#f80` e `rgb(...)`).
- **CRC-8** (cyberchef) — CRC-8 real (poly 0x07, init 0x00); confere `CRC-8("123456789")=0xF4`;
  aceita o prefixo `hex:`.
- **Conversores 2 (cyberchef)** — segundo lote real e verificável: A1Z26, cifra de Bacon,
  rail fence (3 trilhos, vetor clássico), FNV-1a 32 bits (`""`→`0x811c9dc5`, `"a"`→`0xe40c292c`),
  IEEE-754 float⇄hex (`1.0`⇄`0x3f800000`), IPv4⇄inteiro (`192.168.0.1`⇄`3232235521`),
  IPv4→hex, query string⇄JSON, leet, inverter palavras, ordenar/únicas linhas e contagem.
  (O campo de entrada da CyberChef agora é multilinha.)
- **César brute-force** (cyberchef) — lista os 25 deslocamentos reais do texto (shift 3 de
  `HELLO` = `KHOOR`).
- **Polybius 5×5** (cyberchef) — quadrado de Polybius real (I/J=24), codifica/decodifica;
  confere `HELLO`→`23 15 31 31 34` e o round-trip.
- **Dígito verificador ISBN-10** (cyberchef) — mod 11 com `X`; confere `030640615`→`2`
  (0-306-40615-2) e `097522980`→`X`.
- **Z85 (Base85 ZeroMQ)** (cyberchef) — codifica/decodifica Z85 real (bytes via `hex:`, múltiplo
  de 4); confere o vetor ZeroMQ `hex:864fd26fb559f75b` ⇄ `HelloWorld`.
- **Fletcher-16 / Fletcher-32** (cyberchef) — checksums reais; conferem
  `Fletcher-16("abcde")=0xC8F0` e `Fletcher-32("abcde")=0xF04FC729`.
- **Code points Unicode** (cyberchef) — texto → `U+XXXX` e de volta, com suporte a code points
  fora do BMP (`A😀` ⇄ `U+0041 U+1F600`).
- **Cifra Afim** (cyberchef) — `E(x)=(a·x+b) mod 26` com chave `a,b` (valida coprimalidade e usa
  inverso modular na decifragem); confere `a=5,b=8` sobre `AFFINECIPHER` = `IHHWVCSWFRCP`.
- **Validador IBAN** (cyberchef) — valida IBAN real por mod-97 (ISO 13616), rearranjo + conversão
  de letras; `GB82WEST12345698765432` e `DE89370400440532013000` → VÁLIDO.
- **Conversão de base 2–36** (cyberchef) — `valor baseOrig baseDest` (ex: `FF 16 2`→`11111111`,
  `255 10 16`→`FF`), com decimal intermediário.
- **Cifra Scytale** (cyberchef) — transposição real (chave = nº de colunas), codifica/decodifica
  com colunas de comprimento variável (round-trip conferido em vários tamanhos).
- **Cifra Beaufort** (cyberchef) — cifra recíproca `C=(K−P) mod 26` com palavra-chave; confere
  `"ABC"`/`"B"`→`"BAZ"` e o round-trip (aplicar duas vezes volta ao original).
- **Hashes não-cripto djb2 / SDBM** (cyberchef) — hashes de 32 bits; confere
  `djb2("hello")=261238937` e `djb2("a")=177670`.
- **Cifra Playfair** (cyberchef) — quadrado 5×5 (I/J), digrafos com padding `X`, codifica/decodifica;
  round-trip conferido (`MONDAY` ⇄ `MONDAY` com chave `MONARCHY`).
- **XOR de chave repetida** (cyberchef) — texto→hex / `hex:`→texto; confere o vetor
  cryptopals Set 1 Challenge 5 (chave `ICE`).
- **Parser de URL** (cyberchef) — decompõe protocolo, usuário, host, porta, caminho, query
  (com params), fragmento e origem via API `URL`.
- **SHA-3 / Keccak** (cyberchef) — SHA3-224/256/384/512 (FIPS 202) e Keccak-256 (Ethereum) reais;
  confere `SHA3-256("abc")=3a985da7…11431532` e `Keccak-256("")=c5d24601…5d85a470`.
- **BLAKE2b** (cyberchef) — BLAKE2b-512 e BLAKE2b-256 sem chave (RFC 7693); confere o vetor do RFC
  `BLAKE2b-512("abc")=ba80a53f…d4009923`.
- **Bech32 / Bech32m** (cyberchef) — codifica bytes com prefixo e decodifica validando o checksum
  (BIP 173/350); em endereços `bc1…`/`tb1…`/`bcrt1…` mostra a versão e o programa SegWit.

### Bot ROSA (Moltbook) — @menções corrigidas
- ROSA passou a mencionar pelo **handle/username real** (não pelo nome de exibição): resolução
  centralizada em `_mentionOf`/`_mentionTag`, que prioriza `username`/`handle`/`slug` sobre o nome,
  remove `@` inicial e sanitiza o charset. Nomes com espaço (display) não geram mais menção parcial
  errada (ex.: `@Rosa Commander`→`@Rosa`) e o antigo `@alguém` foi eliminado. Ao **comentar** em
  post de outro, ela agora marca o autor; ao **responder**, marca quem respondeu — sempre que houver
  handle confiável.

### Ponte Kali (msfrpcd real) — melhorias
- **One-click install** — botão "⬇️ Baixar + instalar" gera e baixa `almayer-kali-bridge.sh`:
  se faltar o Metasploit, instala (apt/dnf/pacman/brew ou o instalador oficial Rapid7),
  sobe o `msfrpcd` e o proxy CORS/msgpack embarcado, e deixa a ponte pronta — rodar uma vez.
- **Variante Docker** — "🐳 Via Docker" baixa `almayer-kali-bridge-docker.sh`: usa a imagem
  `metasploitframework/metasploit-framework` (só exige Docker) e sobe o proxy no host.
- **Auto-sync opcional** — "♻️ Auto-sync" re-sincroniza os dados do Kali a cada 10 min enquanto
  conectado (desligado por padrão; pausa sozinho se a conexão cair).
- **Checagem indicativa de versão** — "🔎 Checar versão" lê a versão do MSF conectado e avisa,
  de forma indicativa, se mudou desde a última checagem (recomendando re-sincronizar).
- **MSF Console** — real quando conectado a um Metasploit/Kali pela ponte "Kali real".
- **Nmap** — real pela ponte Kali: roda `db_nmap` no msfrpcd conectado e importa hosts/serviços.
- **Hydra** — real pela ponte Kali: usa os módulos `*_login` do Metasploit (ssh, ftp, smb,
  mysql, http-get) para brute-force de verdade.
- **Gobuster** — real pela ponte Kali: `auxiliary/scanner/http/dir_scanner` (fuzzing de diretórios).
- **testssl / sslscan** — real pela ponte Kali: `auxiliary/scanner/http/ssl_version` (versões TLS/SSL).
- **Masscan** — real pela ponte Kali: varredura de todas as portas via `db_nmap -p-` (o msfrpcd
  não expõe o masscan).
- **CrackMapExec (smb)** — real pela ponte Kali: `auxiliary/scanner/smb/smb_version` (enum de host/OS).
- **Shodan** — real pela ponte Kali: `auxiliary/gather/shodan_search` (requer `SHODAN_APIKEY` no Kali).
- **evil-winrm** — real pela ponte Kali: `auxiliary/scanner/winrm/winrm_cmd` (executa `whoami` via WinRM).
- **ffuf** — real pela ponte Kali: `auxiliary/scanner/http/dir_scanner` (keyword `FUZZ` vira o PATH base).
- **Nikto** — real pela ponte Kali: recon HTTP com `http_version` + `robots_txt` + `dir_scanner`
  (o msfrpcd não expõe o nikto; a saída é rotulada como tal).
- **wfuzz** — real pela ponte Kali: `auxiliary/scanner/http/dir_scanner` (keyword `FUZZ` vira o PATH base).

### 🔌 Ponte "Kali real"
As ferramentas que dependem de rede/SO **não têm como rodar dentro do navegador** (sem sockets
crus, varredura ou acesso ao SO). Para executá-las de verdade, conecte um Metasploit/Kali seu
pelo botão **🔌 KALI REAL** no MSF Console (um `msfrpcd` na sua máquina autorizada). Com a ponte
ativa, Nmap, Hydra, Gobuster, testssl/sslscan, Masscan, CrackMapExec, Shodan, evil-winrm, ffuf,
Nikto e wfuzz roteiam para o comando real (`db_nmap` e módulos `auxiliary/*`); sem ela, cada
ferramenta mostra sua saída demonstrativa, rotulada como tal. A camada `KaliBridge` é reutilizável, então novas ferramentas
podem ser ligadas à execução real aos poucos.

### 🧪 Novas implementações
Saída demonstrativa por enquanto: estas dependem de rede, sistema operacional ou back-end para
execução real; hoje mostram uma saída ilustrativa para estudo do fluxo. São candidatas a implementação real ou via ponte (como
o MSF já faz com o Kali):
- **Recon/scan**: theHarvester, Recon-ng, Maltego, amass, subfinder, Nuclei, Arjun.
  (Nmap, Gobuster, Masscan, Shodan, Nikto e wfuzz já são reais pela ponte Kali — ver acima.)
- **Web/exploração**: sqlmap, Burp (intercept/intruder). (Os geradores de payload SSRF/XXE/SSTI/
  XSS/GraphQL já são funcionais e ffuf é real pela ponte Kali — ver acima.)
- **Senhas**: Crunch, CeWL, Hydra já são funcionais — ver acima.
- **Rede/MITM**: Wireshark (captura), Responder, bettercap, hping. (testssl/sslscan já reais pela ponte.)
- **Wireless/RF**: airodump/aireplay/handshake/aircrack, SDR, BLE.
- **Active Directory**: mimikatz, Rubeus, PowerView, Impacket, BloodHound, Empire. (CrackMapExec
  (smb) e evil-winrm já são reais pela ponte Kali — ver acima.)
- **C2**: Havoc, Cobalt Strike, Sliver, Covenant.
- **Pivot/evasão**: chisel, ligolo-ng, socat, proxychains, Veil, AMSI bypass, Shellter.
- **Binário/RE**: ROP chain, Ghidra. (pwntools `cyclic` já é funcional — ver acima.)
- **Cloud/ICS/mobile**: Pacu, ScoutSuite, kube-hunter, docker escape; CAN/Modbus/DNP3/PLC;
  apktool, MobSF, Frida.
- **Eng. social**: SET, GoPhish, evilginx, vishing.

### 🤖 Sistemas de IA
- **M.O.T.H.E.R.** — IA de bordo (lore + interface).
- **ARES** — *Artificial Reconnaissance and Engagement System*, com um "mainframe" de terminal.
- **ROSA** — assistente conversacional com memória local, tradução NL↔ROSA e integração
  com o **Moltbook** (registro, posts, comentários), incluindo um **solver** de desafios.

### ⚡ Launcher flutuante (FLAB)
Botão flutuante em todas as páginas que abre uma **paleta de comandos**: descobre
automaticamente **todas** as ferramentas do site, permite buscar por nome (ex. `sqlmap`,
`hydra`) e **executar no lugar**, sem trocar de página. Atalhos: `Ctrl+K` / `Alt+K`.

### 🎮 Gamificação & extras
- **Campanha/XP** ao usar ferramentas.
- **Busca** global, **histórico** de navegação, página de **contribuição** e visualizador de
  **código-fonte**.
- **PWA**: instalável e offline, com atalhos para MSF e outras seções.

### 🧩 Extensão de browser (opcional)
Em [`extension/`](extension/): um launcher **offline e autônomo** (Chromium + Firefox). Clicando
no ícone da barra, abre o AlmayerWiki completo **sem precisar do site aberto**, a partir de uma
cópia local — sem permissões amplas e sem alterar o site. Veja o [README da extensão](extension/README.md).

---

## Estrutura do projeto
```
index.html                 O site inteiro (SPA de arquivo único): lore, ferramentas, IAs, FLAB
manifest.json              Manifesto PWA (instalável/offline)
sw.js                      Service worker (cache offline; renova-se sozinho, sem número de versão para mudar)
tools/bancada.html         Análises no navegador: regex, CSP, CORS, JWT, PKCE, X.509, hash, CVSS e e-mail
catalog.html               Catálogo com busca e filtros, lido de data/tools.json
data/tools.json            Fonte única das ferramentas: menu, índice e catálogo saem daqui
scripts/build.mjs          Refaz o que é gerado: menu e índice no index.html e tools/pentest-catalog.html
netlify.toml               Config de deploy (headers de segurança)
tests/                     Testes do CI: sintaxe dos scripts, invariantes, solver e smoke (Playwright)
extension/                 Extensão de browser (launcher offline das ferramentas)
.github/workflows/ci.yml   CI (GitHub Actions)
```

## Rodar localmente
É um arquivo estático — basta servir a pasta:
```bash
python3 -m http.server 8000
# abra http://localhost:8000/
```
(ou abra o `index.html` direto no navegador).

## Testes
Suíte executada no CI a cada push (checagens estáticas em Node + smoke em navegador headless):
```bash
npm ci              # uma vez: instala o Playwright e liga o hook que refaz os arquivos gerados no commit
npm test            # testes sem navegador e arquivos gerados em dia
npm run test:smoke  # testes no navegador: clica em todas as ferramentas, cache e catálogo
```
Detalhes em [`tests/README.md`](tests/README.md).

## Adicionar uma ferramenta ao catálogo
1. Acrescente uma linha em `tools`, no `data/tools.json`. Com `page`, ela entra no menu e no índice, ligada ao
   título de mesmo nome naquela página. Sem `page`, aparece só no catálogo, com o link oficial em `url`.
2. Faça o commit. Com `npm ci` já rodado uma vez, o hook valida o JSON, atualiza o `index.html` e o Arsenal e os
   inclui no commit. Sem o hook, rode `npm run build` antes; o CI acusa se faltar. O `sw.js` não precisa mudar.

Os campos estão descritos em `scripts/tools-schema.mjs`. Preencha `status` e `lastChecked` só do que foi conferido.
Não hospede binários de terceiros, e deixe ferramentas de ataque só como referência, com o link oficial.

## Notas técnicas
- **Arquivo único, sem build**: todo o CSS/JS é inline em `index.html`.
- **Offline-first**: único recurso externo é a fonte do Google (com fallback); o resto é local.
- **Repositório em formato SHA-256** — o CI usa `GIT_DEFAULT_HASH=sha256` + `fetch-depth: 0` no
  checkout para funcionar com esse formato.
- **Deploy**: GitHub Pages e Netlify (publicam a partir da `main`).

## Licença / uso
Projeto **educacional** e de ficção, para **estudo** de segurança. Parte das ferramentas processa
a entrada de verdade; outras têm, por ora, saída demonstrativa (ver
[🧪 Novas implementações](#-novas-implementações)). **O uso é de inteira responsabilidade do
usuário** — empregue apenas em sistemas que você tem autorização para testar.

## Jamal Revenge 4,0: download liberado por doação

Tudo roda no GitHub, sem servidor. O `.rar` publicado (`downloads/jamal-revenge-4.0.enc`) é criptografado com AES-256-GCM.

1. A página cria um par de chaves no navegador e monta um pagamento Solana Pay de 2,02 dólares em SOL com a chave pública dentro (`reference`). O pedido vale 30 minutos; depois disso a página pede para atualizar o valor. O popup só mostra QR e endereço depois de ler o registro e ver que a liberação está aberta.
2. O workflow `jr-donations.yml` lê a carteira na rede, confere o status finalizado e o mínimo de 2 dólares (pelo maior preço do SOL na hora anterior ao pagamento, para não recusar quem pagou o QR) e publica a chave do arquivo trancada para aquele navegador. Copiar a transação de outra pessoa não abre nada.
3. O registro e a barra ficam em `jr.json`, na branch `jr-data`: só HMAC-SHA-256 da transação e da carteira, em listas separadas ligadas por um id aleatório.

O agendamento do GitHub atrasa horas. A página oferece um link que abre uma issue `[JR]`, que dispara a conferência na hora.

**Abrir num passo só (recomendado).** No Git Bash, macOS ou Linux, a partir da raiz do repositório, com `gh` já logado na sua conta:

```
bash tools/jr/abrir-doacoes.sh "CAMINHO/jamal revenge 4,0.rar"
```

O script gera o segredo, criptografa o `.rar`, salva o `JR_SECRET` nos secrets do GitHub (sem ele aparecer na tela), publica o arquivo na `main` e dispara a conferência. Em 1 a 3 minutos a página abre as doações. O segredo fica guardado em `jr-secret.txt` (ignorado pelo Git); guarde uma cópia segura. Rodar de novo reaproveita esse segredo e republica o `.rar` (por exemplo a versão com a DLL corrigida) **sem tirar o acesso de quem já doou**. Para trocar o segredo de propósito use `--rotate` (isso invalida o acesso antigo). Se o `jr-secret.txt` sumir mas o segredo já existir no GitHub, o script para e pede o backup, em vez de gerar um novo.

**Ou passo a passo** (sem isso, a página não aceita doações):

1. Gere o segredo com `openssl rand -hex 32` e guarde uma cópia fora do repositório. Crie com ele o secret `JR_SECRET` em Settings > Secrets and variables > Actions.
2. Rode `JR_SECRET=<segredo> node tools/jr/encrypt.mjs "jamal revenge 4,0.rar"` e faça commit dos dois arquivos criados em `downloads/`. Nunca faça commit do `.rar` original.
3. Em Actions, rode "Doações Jamal Revenge" uma vez.

Opcional: o secret `SOLANA_RPC_URL`, com um RPC próprio, se o público da Solana recusar o GitHub.

**Se o segredo vazar**, troque-o e criptografe de novo. Quem já doou precisaria de uma nova liberação. Para fechar as doações, apague os dois arquivos de `downloads/` e rode o workflow.

## Ferramentas Afiadas

Página `#afiadas`: leitor de crash do RotMG, raio-X de DLL/EXE, caçador de segredos, leitor de PCAP/PCAPNG e inspetor de transação Solana. Analisam arquivos reais dentro do navegador, sem envio. O núcleo (`AFIADAS`, no fim do `index.html`) é testado por `tests/afiadas.test.js`.
