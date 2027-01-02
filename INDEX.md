# Almayer-Skynet-Memes: Índice Geral e Catálogo de Inteligência Operacional

Este documento serve como o **Índice Mestre e Catálogo Definitivo** de todos os módulos, ferramentas instrumentais reais, scripts de automação e protocolos cognitivos do ecossistema **Almayer-Skynet-Memes**.

---

## 1. Arquitetura do Sistema e Core Modular (`backend/`)

O backend é construído em **FastAPI**, estruturado de forma desacoplada para suportar carregamento dinâmico de plugins e alta escalabilidade.

- **[backend/main.py](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/backend/main.py)**: Ponto de entrada central. Configura CORS, middlewares, carrega automaticamente todos os plugins e serve o dashboard unificado na rota raiz (`/`).
- **[backend/core/plugin_loader.py](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/backend/core/plugin_loader.py)**: Motor de reflexão e carregamento dinâmico que varre a pasta `backend/modules/` e registra rotas e dependências em tempo de execução.

---

## 2. Catálogo de Módulos Funcionais Reais (`backend/modules/`)

### A. Módulo de Pesquisa e Reconhecimento (`research`)
Localizado em `backend/modules/research/`. Fornece ferramentas ativas de inteligência de infraestrutura:
- **`service.py`**:
  - `port_scan(target)`: Varredura assíncrona de portas TCP em alvos autorizados.
  - `deep_web_fetch(url)`: Inspeção profunda de cabeçalhos HTTP, status codes e trechos de conteúdo.
  - `search_local_files(query)`: Busca forense baseada em Regex através dos arquivos do workspace.
- **`router.py`**: Expõe os endpoints `/api/research/port-scan`, `/api/research/web-inspect` e `/api/research/code-search`.

### B. Módulo de Auditoria e Testes de Carga (`audit`)
Localizado em `backend/modules/audit/`. Agrega as ferramentas de validação de resiliência e segurança:
- **[backend/load_tester.py](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/backend/load_tester.py)**: Motor assíncrono de testes de carga com suporte a concorrência, jitter e rotação de User-Agent.
- **[backend/suricata_rules.py](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/backend/suricata_rules.py)**: Emulador de assinaturas IDS/IPS para teste de detecção de payloads maliciosos.
- **[backend/wordlist_filter.py](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/backend/wordlist_filter.py)**: Filtro estatístico e análise de entropia/previsibilidade de senhas corporativas.
- **[backend/guard.py](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/backend/guard.py)**: Validador estrito de escopo de laboratório (`assert_lab_target`) para impedir disparos acidentais contra alvos externos.
- **[backend/jobs.py](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/backend/jobs.py)**: Gerenciador de tarefas assíncronas em segundo plano com relatórios de progresso em tempo real.
- **`router.py`**: Expõe os endpoints de auditoria em `/api/audit/...`.

### C. Módulo de Laboratório Letal (`lethal`)
Localizado em `backend/modules/lethal/`. Expõe vetores avançados de pesquisa ofensiva na porta `9090`:
- **[lethal_lab.py](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/lethal_lab.py)**: Alvo simulado com SQLi, SSRF, LFI e RCE.
- **`router.py`**: Expõe `/api/lethal/probe`, `/api/lethal/vector/sqli`, `/api/lethal/vector/ssrf`, `/api/lethal/vector/lfi`, `/api/lethal/vector/rce`.

---

## 3. Centro de Comando Unificado e Interface (`frontend/`)

- **[frontend/templates/index.html](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/frontend/templates/index.html)**: O **Centro de Comando** moderno estilizado em Tailwind CSS. Contém:
  - Navegação lateral fluida entre Visão Geral, Recon, Auditoria, WAF Lab, Lethal Lab e Plugins Ativos.
  - Terminal de eventos em tempo real integrado.
  - Painéis interativos para execução imediata de varreduras, inspeções web, busca em código, load tests, emulações Suricata e vetores letais.

---

## 4. Laboratório WAF Resilience e Ponte TinaB

- **[lab_target.py](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/lab_target.py)**: Alvo simulado local (WAF ingênuo baseado em regex) rodando na porta `8080`.
- **[run_lab.bat](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/run_lab.bat)** / **Ponte TinaB**: Script de inicialização automática de clique único que sobe o laboratório local e o backend FastAPI de forma síncrona.

---

## 5. Protocolo Cognitivo (Rosa & EGC Memory)

- **[rosa_tinab_guide.md](file:///c:/Users/Theo/Desktop/almayer-skynet-memes/rosa_tinab_guide.md)**: Manual operacional completo para a agente Rosa, integrando o protocolo de memória cognitiva EGC e o acionamento automatizado da ponte TinaB.
