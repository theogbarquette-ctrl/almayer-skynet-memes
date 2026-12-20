# AlmayerWiki — Base de Dados Classificada (CM-SS13)

Uma **wiki interativa de ficção** no universo *Aliens / Colonial Marines* (CM-SS13),
combinada com uma **suíte educacional de simulação de pentesting** que roda inteiramente
no navegador, IAs de personagem (MOTHER, ARES, ROSA) e gamificação.

> ⚠️ **Aviso de segurança & ética:** plataforma de **simulação educacional e ficção
> interativa**. **Todas as "ferramentas de pentesting" são simuladas** e rodam localmente
> no navegador, para fins de estudo e conscientização em segurança defensiva. Não executam
> ataques reais, não acessam alvos externos e não enviam dados para lugar nenhum.

🔗 **No ar:** https://theogbarquette-ctrl.github.io/almayer-skynet-memes/ ·
🪞 https://almayer-skynet-memes.netlify.app

---

## O que é

O AlmayerWiki é um **site de página única (SPA) em um único `index.html`**, sem build e sem
dependências externas — funciona **100% offline** (PWA instalável). Ele reúne, no mesmo lugar:

- **Lore** da nave USS Almayer, xenomorfos, marines, a IA MOTHER e o incidente "Skynet".
- Uma **suíte de ~300 ferramentas de pentesting simuladas**, organizadas em ~45 páginas.
- **Personagens de IA** que conversam e reagem (MOTHER, ARES, ROSA).
- Um **launcher flutuante** (⚡) para achar e executar qualquer ferramenta rapidamente.
- Uma **extensão de browser** opcional para usar as ferramentas sem abrir o site.

---

## Funções principais

### 🧰 Suíte de ferramentas (simuladas, educacionais)
Cada ferramenta tem entrada, saída em "console" e comportamento realista — **sem rede real**:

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

> Todas simuladas, offline e educacionais. Também acessíveis pelo launcher ⚡ (`Ctrl+K`).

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
sw.js                      Service worker (cache offline)
netlify.toml               Config de deploy (headers de segurança)
tests/                     Testes Node (CI): sintaxe dos scripts + solver de desafios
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
Suíte em Node puro, sem navegador, executada no CI a cada push:
```bash
node tests/check-scripts.js   # valida a sintaxe de cada <script> inline do index.html
node tests/solver.test.js     # testa o solver de desafios (casos reais + corpus semeado)
```
Detalhes em [`tests/README.md`](tests/README.md).

## Notas técnicas
- **Arquivo único, sem build**: todo o CSS/JS é inline em `index.html`.
- **Offline-first**: único recurso externo é a fonte do Google (com fallback); o resto é local.
- **Repositório em formato SHA-256** — o CI usa `GIT_DEFAULT_HASH=sha256` + `fetch-depth: 0` no
  checkout para funcionar com esse formato.
- **Deploy**: GitHub Pages e Netlify (publicam a partir da `main`).

## Licença / uso
Projeto educacional e de ficção. As ferramentas são **simulações** para estudo de segurança
defensiva — use de forma responsável.
