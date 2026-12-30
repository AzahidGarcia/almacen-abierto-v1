<!-- fuente: docs/cumplimiento.md 4f7504b24417 -->
# Cumprimento do plano "WMS libre: research y plan de trabajo"

[Español](../cumplimiento.md) · [English](../en/cumplimiento.md) · [简体中文](../zh-CN/cumplimiento.md) · [日本語](../ja/cumplimiento.md) · **Português** · [Deutsch](../de/cumplimiento.md)

Matriz de rastreabilidade entre o plano (Claude Doc de 19 de dezembro de 2026)
e o que existe no repositório. Cada linha diz o que o plano pediu, em que estado
está, onde está a evidência e uma observação honesta.

**Base revisada:** branch `ola7-union` (ondas 1 a 7 unidas, 23 de dezembro de
2026). A matriz nasceu na terceira onda sobre `fase-9`; cada onda depois
adicionou as suas linhas, e a tabela de resumo da seção 1 é recontada a partir
das tabelas (uma linha por bloco, contando cada linha pelo seu estado).

**Como foi verificado.** Cada evidência foi comprovada lendo o código ou
executando o teste nesta máquina, não copiando outros documentos:

- `pnpm -r typecheck`, `pnpm lint`, `pnpm --filter @almacen/web build`: passam.
- Testes do servidor com Postgres real (`TEST_DATABASE_NAME=<propia> npx vitest run`):
  na terceira onda, 28 arquivos e 422 testes; ao unir a onda 7 (`ola7-union`), 42 arquivos e 610 testes no verde.
  Web 32, gateway 103 e SDK 7 testes no verde.
- `pnpm bench` em tamanho completo nesta máquina: resultados na seção 9.
- Os testes do Playwright (`apps/e2e`) **não podem ser executados aqui** (não
  há navegadores instalados): o CI os executa no Chromium, Firefox e WebKit com
  celular, tablet e desktop. Onde a evidência é um desses testes, a linha diz
  isso ("CI").

**Estados.**

| Estado | Significa |
|---|---|
| cumpre | Está feito e há um teste automático, um job do CI ou código revisado que o demonstra. |
| parcial | Existe, mas falta uma parte do que o plano pediu (diz-se qual). |
| falta | Não existe. |
| simulado | Foi testado com um substituto (navegador emulado, impressora simulada, IA de regras fixas, script no lugar de uma pessoa). Funciona contra o substituto; falta validá-lo com o equipamento ou as pessoas reais (seção 7). |

Os testes são citados como `archivo` › "nome do teste"; todos ficam em
`apps/server/test/`, salvo indicação em contrário.

---

## 1. Resumo

| Bloco do plano | Linhas | cumpre | parcial | falta | simulado |
|---|---|---|---|---|---|
| Fases 0 a 8: entregáveis (seção 2) | 67 | 58 | 7 | 0 | 2 |
| Fases 0 a 8: critérios de pronto (seção 2) | 13 | 9 | 2 | 0 | 2 |
| Diferenciais contra os WMS comerciais (seção 3) | 9 | 6 | 2 | 0 | 1 |
| Segurança: ameaças, controles e exclusões (seção 4) | 32 | 31 | 1 | 0 | 0 |
| Arquitetura, dados, integrações, migração e stack (5.1 a 5.5) | 40 | 34 | 3 | 2 | 1 |
| Nuances herdadas, riscos e decisões (5.6 e 5.7) | 27 | 19 | 6 | 0 | 2 |
| Configuração, personalização, correções e IA, chatbot incluído (6.1 a 6.4) | 37 | 30 | 6 | 0 | 1 |
| *Subtotal do plano original* | *225* | *187* | *27* | *2* | *9* |
| Pedidos depois do plano dentro das fases: velocidade por comando RF (onda 4), mover em SQL (onda 6) e pacote de tema (onda 6) | 3 | 2 | 1 | 0 | 0 |
| Acessibilidade WCAG 2.2 AA (5.8, onda 4) | 15 | 12 | 2 | 1 | 0 |
| Equipamentos externos: servidor, gateway e SDK, telas (5.9 a 5.11, onda 5) | 46 | 33 | 1 | 0 | 12 |
| Documentação que se atualiza sozinha (5.12, onda 6) | 7 | 7 | 0 | 0 | 0 |
| Ambientes: produção, testes, desenvolvimento e arquivo (6.5, onda 6) | 6 | 5 | 1 | 0 | 0 |
| Infraestrutura com orçamento e boas práticas de mudança (5.13, onda 7) | 8 | 7 | 1 | 0 | 0 |
| Observabilidade: logs, traces, erros e métricas (5.14, onda 7) | 13 | 12 | 1 | 0 | 0 |
| Editor de fluxos e comandos pela tela (6.6, onda 7) | 10 | 9 | 1 | 0 | 0 |
| Editor de processos do sistema (6.7, onda 8) | 9 | 7 | 2 | 0 | 0 |
| Normas de segurança por endereço: porta-paletes altos, peso e medidas (6.8, onda 8) | 9 | 8 | 1 | 0 | 0 |
| Modo terminal: coletores VT100/VT220 por SSH ou telnet (5.15, onda 8) | 9 | 8 | 0 | 0 | 1 |
| Segurança do assistente de IA: lista permitida, token e bloqueios (6.9, onda 8) | 9 | 9 | 0 | 0 | 0 |
| **Total** | **369** | **306** | **38** | **3** | **22** |

Os três "falta" são os conectores prontos para Shopify, WooCommerce e Odoo
(o plano os deixava para depois da v1), a migração de banco para banco e os
testes com leitores de tela em um dispositivo real (5.8). Os 12 "simulado" de
equipamentos externos são os equipamentos que foram testados com simuladores
e falta conectar de verdade: impressora Zebra, leitores e balanças seriais e
TCP, RFID, MQTT, robôs VDA 5050, CLP por OPC UA e Modbus TCP, luzes, voz, e os
leitores e a balança ligados direto ao navegador.

O que mais pesa do que não está completo:

1. **Validação com pessoas e equipamento real** (critérios das fases 2, 5 e 8):
   o teste com alguém sem treinamento, o coletor RF físico, o iPhone real, a
   impressora Zebra real e uma instalação feita por uma pessoa de fora. Tudo
   está simulado (seção 7).
2. **Capturas de tela nos manuais**: são geradas no CI e publicadas na branch
   `capturas`; os manuais e o README apontam para elas com endereço absoluto
   (onda 7). Falta conferir a olho que cada captura mostre o que o seu texto diz.
3. **Traduções sem leitura nativa**: as telas, as mensagens do servidor e a
   documentação já estão em inglês, chinês simplificado, japonês, português do
   Brasil e alemão (catálogos completos em `apps/web/src/idiomas/` e
   `apps/server/src/idiomas/`, documentos em `docs/<idioma>/`), mas nenhum
   falante nativo as leu ainda.
4. **Migração de banco para banco** (tabelas de staging ou conexão direta) não
   existe; só por arquivo.
5. **Docker no macOS e no Windows** não foi testado; o CI só instala no Linux.

Duas descobertas desta revisão que já foram corrigidas aqui: o benchmark de
desempenho falhava em dois critérios desde a integração das regras de
armazenagem (seção 9), e o exemplo de personalização do manual técnico fazia a
pessoa ver "erro inesperado" em vez da mensagem própria.

---

## 2. Fases, entregáveis e critérios de pronto

### Fase 0. Decisões e esqueleto

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Repositório privado no GitHub | cumpre | Memória do canal; `README.md` ("repositorio privado") | Não verifiquei contra o GitHub (esta branch não mexe no GitHub). |
| Monorepo `apps/server`, `apps/web`, `packages/core` | parcial | `pnpm-workspace.yaml`, `apps/server`, `apps/web`, `apps/e2e` | Não há `packages/core`: o núcleo fica em `apps/server/src/core` e a web recebe os esquemas como JSON Schema por `/api/meta`. Funciona igual; o plano o pedia como pacote compartilhado. |
| Docker Compose | cumpre | `docker-compose.yml` (db, app, perfil `backup`), `Dockerfile` | O worker roda dentro do contêiner `app` (`src/index.ts` chama `startWorker`); é separado com `WORKER_ONLY=true`. |
| CI com branch protegida | parcial | `.github/workflows/ci.yml`: jobs test, e2e, security, rendimiento, respaldo, respaldo-externo, pitr, sbom, instalacion, docker | O CI existe e bloqueia com vermelho. A proteção da branch é uma configuração do GitHub que não consigo ver daqui. |
| ADR de licença | cumpre | `docs/adr/0003-licencia-apache.md` | |
| ADR de framework | parcial | `docs/adr/0001-monolito-modular-postgres.md`, `0002-registro-de-comandos.md` | Não há ADR que fixe Hono + postgres.js + zod. O plano propunha Drizzle "a fechar na fase 0"; usou-se SQL com postgres.js e não ficou escrito por quê. |
| ADR de hospedagem gratuita | parcial | `docs/manual-administracion.md` (parágrafo "plano gratuito", Neon) | Não há ADR. Os custos esperados estão no README ("Dónde hospedarlo y cuánto cuesta") e em `docs/infraestructura.md`; ver nuances herdadas. |
| `CLAUDE.md` do projeto | cumpre | `CLAUDE.md` (importa `AGENTS.md`), prompts em `docs/ia.md` | Os prompts de exemplo foram adicionados pela seção "Nuances herdadas"; desde a onda 8 ficam em `docs/ia.md` e as regras em `AGENTS.md`. |
| **Pronto:** `docker compose up` sobe tudo no Linux, macOS e Windows, e o CI roda verde | parcial | Job `instalacion` (`scripts/probar-instalacion.sh`) e `docker` do CI | Linux sim, no CI. macOS e Windows não foram testados (seção 7). Local: tipos, lint, 422 testes e build no verde. |

### Fase 1. Núcleo

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Barramento e registro de comandos com camadas | cumpre | `src/core/registry.ts`, `src/core/bus.ts`; `cumplimiento.test.ts` › "una capa local agrega validaciones y resultados, pero su reemplazo no se salta esquema, permisos ni saldos" | O teste de camadas foi adicionado por esta branch; antes não havia um teste direto. |
| Idempotência | cumpre | `core.test.ts` › "idempotencia: repetir con la misma llave no duplica"; `administracion.test.ts` › "el mismo comando reenviado con su llave (la red se cayó a la mitad) se aplica una sola vez" | |
| Outbox | cumpre | `wms.outbox_event`, `src/worker.ts` (`publishOutbox`); `cumplimiento.test.ts` › "si el destino falla se reintenta…" | |
| Auditoria encadeada | cumpre | `src/core/audit.ts`; `core.test.ts` › "sella la cadena y detecta alteraciones" | |
| Usuários, perfis, escopo por armazém | cumpre | `core.test.ts` › "un operador con alcance en WH1 no puede mover en otro almacén", "nadie da más permisos de los que tiene" | Escopo por depositante: `escalas.test.ts` (shopping). |
| MFA | cumpre | `http.test.ts` › "el segundo factor funciona y es obligatorio cuando se activa", "si el rol exige MFA y no lo tiene, solo puede activarlo" | |
| Organização, armazéns, endereços, itens | cumpre | `src/modules/setup.ts`, `locations.ts`; `ubicaciones.test.ts` | |
| Livro de movimentações e saldos | cumpre | `src/core/inventory.ts` (`applyMovement`); `core.test.ts` › "el libro de movimientos es inmutable", "los saldos siempre cuadran con el libro de movimientos" | `ledgerMatchesBalances` é verificado no final de quase todos os arquivos de teste. |
| Bloqueio de DELETE | cumpre | `core.test.ts` › "el rol de la app no tiene permiso de borrar", "ni el dueño del esquema puede borrar: los triggers lo impiden"; `http.test.ts` › "el diagnóstico confirma que la app no puede borrar" | |
| Resolvedor de configuração multinível | cumpre | `src/core/config.ts`; `core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| Pontos de extensão | cumpre | `r.extend` (camadas `plugin`/`local`), motor de regras próprias; `reglas-propias.test.ts` › "ejemplo: máximo 2 artículos distintos por ubicación de surtido" | |
| **Pronto:** um comando repetido não duplica o efeito | cumpre | Ver idempotência | |
| **Pronto:** um admin não consegue excluir um armazém | cumpre | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona" (e a mesma pessoa não se aprova; aprovar exige MFA) | |
| **Pronto:** 10.000 movimentações concorrentes deixam os saldos batendo | cumpre | `src/cli/bench.ts` teste 1; job `rendimiento` do CI; seção 9 (17 s, 589 por segundo, saldos batendo) | |
| Velocidade de cada comando do coletor RF com orçamento (p50/p95 em vazio e com 50 ao mesmo tempo) | parcial | `src/cli/bench-rf.ts` (parte 6 de `pnpm bench`, `pnpm bench -- --rf`), orçamentos em `src/cli/presupuestos-rf.json`; tabela no manual técnico padrão, seção 15.1 | 14 comandos medidos. Em vazio todos cumprem (máximo de 21 ms). Com 50 ao mesmo tempo, em 4 CPUs compartilhadas entre Node e Postgres, separar dá p50 de 124 ms contra 100 de orçamento; o processo do Node chega a um núcleo inteiro. Falta medir com mais CPU (banco em outra máquina ou duas instâncias). No CI estas linhas só informam. |
| Mover em uma única ida ao banco (função SQL) com garantia no caminho normal (onda 6) | cumpre | `wms.mover_rapido` (migração 200) chamada a partir do handler de `inventory.move` (`core/mover-rapido.ts`); `mover-paridad.test.ts` (o banco fica idêntico com e sem caminho rápido), `mover-guardia.test.ts` (uma validação nova de mover sem declarar quebra o teste) | É desativado por armazém com `inventory.move_fast_path`. Medido: seção 9 e manual técnico 15.2. |

### Fase 2. Entradas

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| ASN e ordem de compra sem ASN | cumpre | `entradas.test.ts` › "orden de compra sin ASN, recibida por caja…", "un ASN se recibe en varias entregas parciales" | |
| Recebimento às cegas e contra ASN | cumpre | `entradas.test.ts` › "recepción ciega y tarima completa (LPN) de un escaneo"; `inbound.test.ts` › "recibe, sugiere acomodo y cierra con diferencias" | |
| LPN | cumpre | `contenedores.test.ts` (LPN aninhado, caixas, paletes, SSCC) | |
| QC simples | cumpre | `entradas.test.ts` › "retención por política de la clase, muestra por porcentaje, dictamen parcial…" | Mais que simples: amostragem por fornecedor, quarentena, parecer parcial. AQL estatístico não (pendente em `docs/procesos/entradas.md`). |
| Regras de endereçamento editáveis com prévia | cumpre | `entradas.test.ts` › "vista previa y liberación manual por el supervisor"; `reglas-propias.test.ts` › "lo pesado se sugiere abajo…", "simulación antes de activar" | |
| Tarefas de endereçamento | cumpre | `inbound.test.ts` › "acomoda desde la tarea y pide motivo si cambia de ubicación"; `entradas.test.ts` › "el operador deja la tarea a medias y otra persona la termina" | |
| **Pronto:** alguém sem treinamento recebe e guarda um palete em menos de 2 minutos pelo celular | simulado | Fluxos RF "Receber palete" e "Endereçar palete" (`src/modules/ui.ts`): doca + LPN, depois LPN + endereço (4 leituras obrigatórias); `apps/e2e/tests/app.spec.ts` › "el operador mueve inventario con la pantalla RF" (CI) | Não foi feito com uma pessoa nem cronometrado. Ver seção 7. |

### Fase 3. Estoque

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Movimentações manuais | cumpre | `inventory.move`; `core.test.ts` › "no permite sacar más de lo que hay" | |
| Ajustes com motivo e aprovação acima de um limite | cumpre | `inventario.test.ts` › "el motivo del catálogo define categoría y dirección", "el valor del ajuste pide aprobación y arriba del nivel 2 solo aprueba gerencia" | |
| Correções de erro humano sem contar como falta | cumpre | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante"; `inventario.test.ts` › "un ajuste mal hecho se revierte y no cuenta como merma neta" | |
| Lotes, números de série, validade com FEFO | cumpre | `outbound.test.ts` › "asigna FEFO, surte por ola, empaca y embarca"; `reglas.test.ts` › "FEFO, FMFO y por código de lote…" | |
| Estados (disponível, quarentena, avariado) | cumpre | `inventario.test.ts` › "cambio de estado con motivo; liberar lo hace otra persona" | |
| Multidepositante | cumpre | `inventario.test.ts` › "cambio de dueño (3PL) con aprobación…"; `escalas.test.ts` (shopping) | |
| Inventários rotativos por ABC e por endereço | cumpre | `inventario.test.ts` › "el programa genera los conteos del día una sola vez y respeta A ≤ B ≤ C"; `counts.test.ts` › "conteo ciego con reconteo…" | |
| **Pronto:** uma contagem com diferenças gera ajustes rastreáveis até a contagem e o usuário | cumpre | `cumplimiento.test.ts` › "el ajuste apunta al plan de conteo, al resultado, a quien contó y a quien aplicó" | Teste adicionado nesta branch; o código já fazia isso. |

### Fase 4. Saídas

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Pedidos | cumpre | `outbound.test.ts`, `surtido.test.ts` | |
| Alocação FIFO / FEFO | cumpre | `reglas.test.ts` › "FEFO, FMFO y por código de lote; el cliente puede tener su propia rotación" | Também LIFO e validade mínima por cliente. |
| Alocação por "endereço mais próximo" | parcial | `pick_sequence` nos endereços e serpentina ao gerá-los (`ubicaciones.test.ts` › "vista previa con máscara, serpentina…") | É ordem de percurso, não distância: não há coordenadas X/Y. |
| Separação discreta, por lote, por onda e por zona | cumpre | `surtido.test.ts` › "cluster…", "zona en relevo…", "sin ola…", "plantilla por cliente…" | |
| Embalagem com validação por leitura | cumpre | `surtido.test.ts` › "sugerencia de caja, empaque pieza por pieza, tarima con cajas…" | |
| Expedição | cumpre | `outbound.test.ts`; `loads.test.ts` (carga, lacre, saída) | |
| Etiquetas PDF e ZPL | cumpre | ZPL: `labels.test.ts` › "acepta la etiqueta que genera el sistema y la dibuja"; PDF: visão SVG que é impressa ou salva como PDF pelo navegador (consulta `view.label`; documentos de carga em HTML, `load-documents.ts`) | O plano dizia "PDF pelo navegador": está assim. |
| Devoluções simples | cumpre | `outbound.test.ts` › "una devolución dañada no regresa a disponible"; `returns.test.ts` (RMA completo) | |
| **Pronto:** uma onda de 2.000 linhas é calculada em segundo plano em segundos e separada pelo celular sem erros de saldo | parcial | `bench.ts` teste 3 (planejar e liberar em menos de 30 s); `escalas.test.ts` › "recibe ASN, libera una ola y los operadores surten a la vez sin descuadrar" | É calculada em segundos, mas dentro do comando, não na fila de trabalhos. A separação simultânea é testada no servidor; em um celular real não foi medida. |

### Fase 5. Celular do galpão

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Modo leitor (coletor e câmera) | cumpre | `apps/web/src/lib/scanner.ts`; `apps/e2e/tests/escaner.spec.ts` › "la pistola se acepta y el tecleo a mano se rechaza…", "la cámara lee un código de barras" (CI) | O coletor é simulado com digitação rápida e a câmera com um vídeo falso no Chromium. |
| Fila sem sinal | cumpre | `apps/web/src/lib/offline.ts` (IndexedDB com chave de idempotência); `apps/e2e/tests/sin-red.spec.ts` (CI); `administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| Sons e vibração | parcial | `scanner.ts` (`navigator.vibrate`, `AudioContext`); é possível desativá-los e ajustar o volume em Minha conta → Acessibilidade (`lib/a11y.ts`, onda 4) | Não há teste automático de que toque ou vibre (um navegador sem tela não faz isso); há de que a preferência existe (`accesibilidad.spec.ts`). |
| Alto contraste | cumpre | `apps/web/src/lib/theme.ts` (alto contraste claro e escuro, onda 4), tema "Noite" em `themes.ts`; `accesibilidad.spec.ts` › "alto contraste alto" e "alto-oscuro" com axe (CI) | |
| Testes em um coletor RF Android e em um iPhone | simulado | Projetos `mobile-chromium` (Pixel 7) e `mobile-webkit` (iPhone 14) em `apps/e2e/playwright.config.ts` | Emulados. Não há teste em dispositivo físico. |
| **Pronto:** a rede cai no meio de uma separação, ela é concluída sem rede e, ao reconectar, não há duplicados nem perdas | cumpre | `sin-red.spec.ts` › "se corta la red a mitad del surtido, se sigue escaneando y al volver se sincroniza sin duplicar" (CI) | Não foi executado nesta máquina (sem navegadores). |

### Fase 6. Integrações e migração

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| API REST com OpenAPI | cumpre | `/api/openapi.json`, `docs/openapi.json`; `http.test.ts` › "publica la API en OpenAPI…" | |
| Caixa de entrada com estados e reprocessamento | cumpre | `integrations.test.ts` › "distingue revisión (mapeo), rechazo (negocio)…"; `cumplimiento.test.ts` › "un 943 se lee como ASN; si falta el proveedor se rechaza con motivo y se reprocesa…" | |
| Webhooks assinados | cumpre | `cumplimiento.test.ts` › "si el destino falla se reintenta; la entrega lleva firma verificable y queda registrada"; `integrations.test.ts` › "los webhooks no apuntan a la red interna" | Teste de assinatura e nova tentativa adicionado nesta branch. |
| EDI X12 940, 943, 944, 945, 856, 846 | cumpre | `integrations.test.ts` › "lee un 940…", "genera un 945…"; `cumplimiento.test.ts` › "944, 856 y 846 se generan con su sobre y se vuelven a leer" e o do 943 | Entram 940 e 943; saem 944, 945, 856 e 846. Antes só 940 e 945 tinham teste. |
| EDI por arquivo e SFTP | parcial | `pollEdiFolder` em `src/modules/integrations.ts`; `integrations.test.ts` › "procesa archivos y los mueve sin borrarlos" | O servidor lê uma pasta; o SFTP é montado com o sistema operacional (rclone, sshfs) para não guardar chaves SSH. Não há cliente SFTP próprio. |
| Editor de mapeamentos versionado | cumpre | `mapping.publish` (versões), `mapping.test` (mensagem de exemplo), `view.mapping_diff`; tela `/integraciones` | |
| Modelos, assistente de carga, simulação, lotes reversíveis, conciliação | cumpre | `integrations.test.ts` › "las plantillas salen del esquema…", "el orden de carga no deja saltarse pasos", "valida en ensayo, aplica con aprobación y se revierte sin borrar nada" (inclui `view.import_reconciliation`) | |
| **Pronto:** a mesma mensagem duas vezes produz um único efeito | cumpre | `integrations.test.ts` › "con mapeo crea el pedido una sola vez aunque llegue repetido" | |
| **Pronto:** cada movimentação aponta para a sua mensagem de origem | cumpre | `cumplimiento.test.ts` › "un mensaje de la bandeja que mueve inventario deja su id en el movimiento" | As movimentações feitas pelo comando da mensagem guardam `source_message_id`. As que vêm depois (por exemplo, a separação de um pedido criado por mensagem) são ligadas pelo pedido, que guarda a sua mensagem. |
| **Pronto:** 100.000 linhas de saldos passam por simulação com relatório de erros | cumpre | `bench.ts` teste 5 (e teste 4: 50.000 itens com 3% de erros); seção 9 | Na base desta branch levava 634 s (passava do limite de 10 minutos); com a correção desta branch, 362 s. |

### Fase 7. Extras de operação

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| KPIs: acurácia, linhas por hora, pedidos no prazo | cumpre | `view.kpis`, `view.productivity` (`src/modules/analytics.ts`); `operations.test.ts`; `inventario.test.ts` › "reporte de exactitud (IRA) por zona y por persona" | |
| Sugestões de slotting por giro | cumpre | `operations.test.ts` › "slotting acerca lo que más se surte" | |
| Produtividade por operador | cumpre | `labor.test.ts` (padrões, tempo indireto, desempenho por turno) | Vai além do plano, que o deixava "sem padrões". |
| Agendamentos de doca | cumpre | `operations.test.ts` › "no deja dos camiones en el mismo andén a la misma hora"; `patio.test.ts` | |
| Cross-dock simples | cumpre | `operations.test.ts` › "lo recibido con pedido esperando va directo a preparación…" | |
| Cobrança 3PL básica | cumpre | `billing.ts`; `escalas.test.ts` › "el cobro sale separado por inquilino…" | |
| Plugin de IA e ML desativado por padrão | cumpre | `ai.test.ts` › "está apagado hasta que la organización lo prende" | |
| **Pronto:** um supervisor monta um relatório novo sem mexer no código e o exporta para XLSX | cumpre | `cumplimiento.test.ts` › "lo arma, lo guarda y lo descarga en Excel con su propia sesión" | Antes o teste de exportação usava o administrador; esta branch o adicionou com o perfil supervisor. |

### Fase 8. Acabamento e publicação

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Temas editáveis | cumpre | `ui.ts` (`ui.theme`: cores, fonte, densidade, logo), `themes.ts`; `ui.test.ts` › "el tema rechaza colores inválidos"; `pantallas.spec.ts` › "la apariencia cambia al instante…" (CI) | |
| Pacote de tema externo (JSON + CSS limitado) sem recompilar, validado | cumpre | `ui.ts` (`ui.theme_package`), `core/theme-package.ts` (cópia em `web/src/lib/themePackage.ts`), `pnpm tema:validar`, Personalizar → Pacote de tema; `temas.test.ts` (8 testes: contraste, foco, tamanhos, avisos, CSS de fora, cópia idêntica); `themes.test.ts` (web) | Manual: `docs/manuales/temas.md`. O CSS é verificado com regras simples, não com um analisador completo: o que não consegue medir, ele avisa. |
| Dados demo de cinco nichos | cumpre | `src/demo/seed.ts`; `demo.test.ts` › "monta cinco almacenes con inventario inicial por lote de migración"; cenários `pnpm seed:nicho` (farmácia, frio, moda, autopeças) em `nichos.test.ts` | |
| Simulador que substitui o piloto | simulado | `src/demo/simulate.ts`; `demo.test.ts` › "simula operación con errores humanos sin fallas internas" | É o piloto simulado que foi decidido; não substitui um armazém real. |
| Manuais por perfil e técnico com capturas de tela automáticas | cumpre | `docs/manuales/` (usuário, administração e técnico, padrão e por nicho; equipamentos; acessibilidade); `.github/workflows/capturas.yml`; `pnpm docs:enlaces` (passo do job test do CI) | Onda 6: as 190 capturas referenciadas apontam para a branch `capturas` no GitHub e foram verificadas contra as suas 508 imagens; `pnpm capturas:bajar` as copia para `docs/img/` (em `.gitignore`). O assistente de equipamentos ainda tem capturas marcadas como pendentes (não estão no fluxo de capturas). Onda 8: uma captura por função do chatbot (9, em três tamanhos) e do editor de fluxos (16, coletor e processos, em desktop e tablet) em `apps/e2e/capturas/asistente-disenador.capturas.ts`, referenciadas em `docs/manuales/chatbot.md`, `docs/manuales/disenador.md` e no README. |
| Guia de integração e migração | cumpre | `docs/integraciones.md`, `docs/migracion.md` | |
| Seção de IA | cumpre | `docs/ia.md` | |
| README com diagramas | cumpre | README (diagramas Mermaid, galeria de capturas, aviso de uso livre "no estado em que se encontra" e tabela de testes realizados com o selo do CI); `docs/diagramas.md` | |
| Teste de restauração de backup documentado | cumpre | Job `respaldo` do CI; `scripts/restaurar-respaldo.sh`; `docs/manual-administracion.md` › Respaldos | |
| **Pronto:** alguém de fora instala do zero seguindo só o README em menos de 30 minutos | simulado | Job `instalacion` do CI (`scripts/probar-instalacion.sh` segue o README e falha se passar de 30 minutos) | Quem faz isso é um script, não uma pessoa de fora. |

---

## 3. Diferenciais contra os WMS comerciais ("Mapa de queixas a diferenciais")

| Queixa | Diferencial | Estado | Evidência | Observação |
|---|---|---|---|---|
| Interface difícil | Telas por tarefa, uma ação principal, no máximo 3 toques por passo no celular, linguagem do armazém, ajuda por rota e perfil | simulado | 33 telas web e 31 fluxos RF (`App.tsx`, `ui.ts`); `pantallas.spec.ts` › "todas las pantallas abren limpias", "cada flujo de RF abre y regresa" (CI) | A verificação do plano ("alguém sem treinamento, menos de 2 minutos") não foi feita com pessoas. |
| RF de texto e sessões que caem | PWA com leitor e tarefas que sobrevivem sem sinal; e, para coletores só de texto, modo terminal por SSH com os mesmos fluxos e sessão que é retomada sem duplicar (onda 8, 5.15) | cumpre | `sin-red.spec.ts`, `escaner.spec.ts` (CI); `apps/terminal/test/flujos.test.ts`, `retoma.test.ts` | O modo terminal foi testado com clientes SSH e telnet simulados, não com um coletor real. |
| Integrações que confundem ações | Envelope com id, origem, tipo e versão; um tipo = um comando; caixa de entrada visível e reprocessamento | cumpre | `integrations.test.ts`; `cumplimiento.test.ts` (movimentação ligada à sua mensagem, 943 com reprocessamento) | |
| Migração sem saber o quê nem como | Modelos do esquema, ordem guiada, simulação linha a linha, lote reversível | cumpre | `integrations.test.ts` › "migración masiva"; `bench.ts` teste 4 (50.000 itens com 3% de erros, nada gravado) | |
| Só certos sistemas operacionais | Um cliente web instalável; servidor em Docker para Linux, macOS ou Windows | parcial | Playwright no Chromium, WebKit e Firefox com celular, tablet e desktop (CI); imagem Docker (CI); app de desktop opcional em `apps/desktop` (Tauri 2, onda 4) | Docker só foi testado no Linux. O app de desktop tem a sua configuração mínima, mas não foi compilado em nenhuma plataforma nem está assinado (ADR 0009, parte 2). |
| Exclusões em massa | Sem exclusão física, arquivamento com duas pessoas, limite de impacto, auditoria encadeada, backups testados | cumpre | `core.test.ts` › "protección contra borrados", "congela a quien hace una ráfaga de acciones destructivas"; job `respaldo` | |
| Configuração que exige especialistas | Regras como tabelas editáveis com prévia | cumpre | Telas `/reglas` e `/reglas-propias`; `reglas-propias.test.ts` › "un caso escrito a mano y los últimos movimientos, sin escribir nada" | |
| Relatórios rígidos | Views SQL documentadas, CSV/XLSX e BI | parcial | Relatórios personalizados com XLSX e CSV (`administracion.test.ts`, `cumplimiento.test.ts`) | Não há views SQL documentadas para conectar uma ferramenta de BI diretamente; hoje ela é conectada às tabelas ou se exporta. |
| Custo e dependência | Licença livre, self-host, dados no Postgres do cliente, instalação em menos de 30 minutos | cumpre | `LICENSE`, `NOTICE`, `docker-compose.yml`, job `instalacion` | |

---

## 4. Segurança

### 4.1 Modelo de ameaças do plano

| Ameaça | Controle do plano | Estado | Evidência | Observação |
|---|---|---|---|---|
| Conta comprometida | Sem DELETE, duas pessoas, MFA, congelamento por anomalia | cumpre | `core.test.ts` › "protección contra borrados", "congela a quien hace una ráfaga…"; aprovar algo destrutivo exige MFA (mesmo teste de arquivar armazém); `seguridad-ataques.test.ts` › "avisa (alerta + evento en outbox) cuando hay muchos cambios de permisos…", "cuenta las entradas fallidas por la API…" | Onda 4: alertas por atividade anormal (`core/anomalias.ts`). |
| Escalada de privilégios | Autorização por comando e escopo no barramento, RLS, testes negativos | cumpre | `core.test.ts` › "permisos y alcance", "con la organización fijada, la base no deja ver ni escribir filas de otra"; `escalas.test.ts` › "ninguna consulta le muestra a un inquilino filas de otro" | |
| Instrução externa falsa ou repetida | HMAC por conector, idempotência, chaves com escopo e rotação | cumpre | `integrations.test.ts` › "rechaza firmas falsas o vencidas y llaves de otro endpoint"; `core.test.ts` › "rotar una llave da una nueva…"; `seguridad-ataques.test.ts` › "no acepta la misma firma con otro identificador de mensaje…" | Onda 4: antirrepetição pela impressão digital da assinatura (migração 170). A assinatura v1 não cobre o `message_id`. |
| Injeção | Consultas parametrizadas, validação de esquema, escape, CSP | cumpre | modelos `sql` parametrizados em todo o servidor (regra em `AGENTS.md`), semgrep `p/sql-injection` no CI; `labels.test.ts` › "un dato con caracteres de control no puede inyectar comandos"; `administracion.test.ts` › "…con protección contra fórmulas"; CSP em `src/http/security.ts` | |
| Manipulação do histórico | Auditoria encadeada; livro que recusa UPDATE e DELETE | cumpre | `core.test.ts` › "sella la cadena y detecta alteraciones", "el libro de movimientos es inmutable" | |
| Ransomware ou perda do servidor | Backups fora do servidor, restauração testada, self-host | cumpre | Serviço `backup-externo` e `scripts/respaldo-externo.sh` (criptografado com chave pública, Object Lock COMPLIANCE); job `respaldo-externo` (MinIO: tenta apagar e não consegue, descriptografa, restaura e compara); PITR com `docker-compose.pitr.yml`, `scripts/restaurar-a-un-instante.sh` e job `pitr`; plano de resposta em `docs/OPERACION.md` seção 8 | Localmente foi testado com `prueba-pitr.sh` (OK) e com um `aws` simulado; contra MinIO e B2 reais, só no CI. Ativá-lo exige que quem instala crie o bucket com Object Lock. |
| Segredos expostos | Só variáveis de ambiente, varredura no CI, logs sem dados sensíveis | cumpre | gitleaks no CI; os segredos de endpoints são lidos de `secretEnv`; os testes geram os seus a cada execução | "Logs sem dados sensíveis" foi verificado lendo o código (erros internos são mostrados de forma genérica, `bus.ts`), sem teste automático. |
| Dependências vulneráveis | Auditoria e lockfile | cumpre | `pnpm audit --prod --audit-level high` e `--frozen-lockfile` no CI; SBOM CycloneDX (job `sbom`, artefato `sbom-cyclonedx`) | |
| Abuso da IA | Desativada, só propõe, só leitura | cumpre | `ai.test.ts` › "responde con una consulta de solo lectura…", "un operador no puede usarlo para leer lo que no le toca", "propone un comando con ensayo pero no guarda nada" | |

### 4.2 Controles no código e no CI

| Controle | Estado | Evidência | Observação |
|---|---|---|---|
| Senhas com scrypt | cumpre | `src/security/crypto.ts` | |
| Sessão com token aleatório guardado como hash, com expiração | cumpre | `src/http/app.ts` (`token_hash = sha256(token)`, `expires_at`) | |
| Bloqueio após tentativas sem sucesso | cumpre | `http.test.ts` › "rechaza credenciales malas con un mensaje genérico y bloquea tras 5 intentos" | |
| TOTP para MFA (sem reutilizar códigos) | cumpre | `http.test.ts`; migração `008_totp_replay.sql` | |
| Permissão por comando, escopo por armazém e depositante, nenhuma gravação fora do barramento | cumpre | `core.test.ts`, `escalas.test.ts`, `administracion.test.ts` › "el catálogo agrupa los permisos por proceso…" | |
| HTTPS atrás do proxy, cookies HttpOnly e SameSite | cumpre | `src/http/app.ts` (cookie `httpOnly`, `sameSite: 'Strict'`, `secure` em produção), `TRUST_PROXY` | |
| Cabeçalhos de segurança e CSP | cumpre | `http.test.ts` › "manda cabeceras de seguridad" | |
| Limite de tamanho | cumpre | `bodyLimit` de 30 MB em `/api/*`; 5 MB por mensagem de integração | |
| Limite de taxa por IP e por usuário | parcial | `rateLimit` por IP (geral, login, IA) em `src/http/app.ts` | Não há limite por usuário; o mais próximo é o congelamento por ações destrutivas. |
| CSRF | cumpre | `http.test.ts` › "exige sesión para comandos y valida CSRF con cookie" | O plano não o pedia explicitamente. |
| CI: testes negativos de permissões | cumpre | Vários em `core.test.ts`, `reglas.test.ts`, `escalas.test.ts`, `surtido.test.ts` | |
| CI: auditoria de dependências, segredos e análise estática que bloqueiam | cumpre | Job `security` de `ci.yml` (pnpm audit, gitleaks, semgrep com `--error`) | |
| `SECURITY.md` | cumpre | `SECURITY.md` | |
| Modelo de ameaças no repositório | cumpre | `docs/seguridad.md` | Esta branch corrigiu um link para `docs/respaldos.md`, que não existia. |
| Guia de hardening | cumpre | `docs/seguridad.md` › "Guía de endurecimiento para quien instala" | |

### 4.3 Proteção contra exclusões em massa

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Sem DELETE nem TRUNCATE para o app; triggers que recusam | cumpre | `core.test.ts` › "protección contra borrados" | |
| Arquivar, não excluir, e só sem saldo nem tarefas abertas | cumpre | `warehouse.archive` em `src/modules/setup.ts` (verifica saldo e tarefas); `reglas.test.ts` › "no se archiva una familia con subfamilias o artículos" | |
| Aprovação de duas pessoas com prévia do impacto | cumpre | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona" (o pedido leva `impact`); configuração `security.bulk_archive_threshold` | |
| Limites de taxa e anomalias: congelar e avisar | cumpre | `core.test.ts` › "congela a quien hace una ráfaga de acciones destructivas"; `seguridad-ataques.test.ts` › "Detección de actividad anormal" | Limites `security.anomaly_*` por organização. |
| Auditoria encadeada por hash | cumpre | ver 4.1 | |
| MFA obrigatório para administradores e para aprovar ações destrutivas | cumpre | `security.mfa_required_roles` (por padrão `admin` e `*`); `approval.decide` exige MFA no que é destrutivo; `seguridad-ataques.test.ts` › "\"*\" en security.mfa_required_roles exige MFA…", "cambiar un segundo factor que ya funciona pide el código actual" | |
| Backups com restauração testada; dev e produção em bancos separados | cumpre | Jobs `respaldo`, `respaldo-externo` e `pitr`; `.env.example` separa `MIGRATION_DATABASE_URL` e `DATABASE_URL`; os testes usam o seu próprio banco | |
| Privilégio mínimo no banco: o app não exclui, não altera nem desativa triggers | cumpre | `seguridad-ataques.test.ts` › "no puede borrar, vaciar, tirar tablas ni desactivar los triggers…"; `core/privilegios-db.ts` em `check.js` e `/api/doctor` | Um `UPDATE` direto com a conexão do app sobre tabelas mutáveis (saldos) não é impedido; é detectado com `check.js`. |

---

## 5. Outras seções do plano

### 5.1 Arquitetura

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Registro de comandos com esquema zod, permissão e handler; UI, API, importação, conectores e IA usam o mesmo | cumpre | `registry.ts`; `docs/MAPA.md` (270 comandos, 130 consultas) | |
| Camadas núcleo → plugin → local | cumpre | `registry.ts`; `cumplimiento.test.ts` (camadas) | |
| Uma transação por comando (mudança, movimentação, auditoria, evento) | cumpre | `bus.ts` (`sql.begin`), `applyMovement`, `ctx.audit`, `ctx.emit` | |
| Idempotência por chave | cumpre | ver fase 1 | |
| Outbox e assinantes | cumpre | `worker.ts`, `integrations.ts` (`onEvents`) | |
| CQRS leve: livro imutável + saldos na mesma transação | cumpre | `inventory.ts` | |
| Trabalho pesado em fila sobre o Postgres | cumpre | `wms.job` com `FOR UPDATE SKIP LOCKED` (`worker.ts`) | Fila própria, não pg-boss nem graphile-worker; não adiciona dependências. |
| Monólito modular | cumpre | `src/modules/*.ts`, ADR 0001 | |

### 5.2 Modelo de dados e permissões

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Entidades do plano (de organização a migração e segurança) | cumpre | Migrações `001` a `130` | |
| Chaves UUID | cumpre | Tabelas mestras e de documentos com `uuid`; o livro, a auditoria, a outbox e a fila usam `bigint` incremental | Decisão razoável para tabelas de alto volume; difere do plano. |
| `created_at/by`, `updated_at/by`, `archived_at` | cumpre | Migrações (`wms.track_versions`) | |
| `row_version` para detectar edições simultâneas | parcial | Existe em algumas tabelas (`006`, `060`, `003`) | Não é usado como controle otimista geral nos comandos. |
| Datas em UTC com fuso por armazém | parcial | `warehouse.timezone` validada ao criar | As datas são guardadas em UTC; nem todas as telas convertem para o fuso do armazém. |
| Perfis base: administrador, supervisor, operador, auditor, integração | cumpre | `ROLE_TEMPLATES` em `src/modules/security.ts`; migração `010_integration_role.sql` | Além disso: qualidade, pátio e outros por bloco. |
| RLS como segunda camada com teste de que é aplicada | cumpre | `core.test.ts` › "con la organización fijada…"; `escalas.test.ts` (por depositante) | |

### 5.3 Integrações universais

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Envelope: message_id, source_system, type e version, correlation_id, occurred_at, signature, payload | cumpre | `receiveMessage` em `src/modules/integrations.ts` | |
| Fluxo: receber, validar e mapear, executar, responder, ver e reprocessar | cumpre | `integrations.test.ts` › "estados de la bandeja"; tela `/integraciones` | |
| Canais v1: REST com OpenAPI, webhooks, CSV/XLSX por carga manual | cumpre | `http.test.ts`, `cumplimiento.test.ts`, `integrations.test.ts` › "Excel de ida y vuelta" | |
| CSV/XLSX por pasta monitorada | parcial | Só o EDI tem pasta (`EDI_INBOX_DIR`) | Os arquivos de migração são enviados pela tela ou pela API. |
| Conectores prontos para Shopify, WooCommerce, Odoo | falta | — | O plano os deixava para "depois" da v1. |
| Editor de mapeamentos com teste e diferenças entre versões | cumpre | `mapping.test`, `view.mapping_diff` | |

### 5.4 Migração em massa

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Modelos CSV/XLSX gerados a partir do esquema, com instruções | cumpre | `integrations.test.ts` › "las plantillas salen del esquema…"; `http.test.ts` › "…la plantilla de migración trae instrucciones" | |
| Ordem de carga guiada | cumpre | `integrations.test.ts` › "el orden de carga no deja saltarse pasos" | |
| Mapeamento de colunas salvo e sugestão com IA confirmada | cumpre | `integrations.test.ts` › "mapeo de columnas de otro sistema…"; `ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| Simulação com relatório linha a linha | cumpre | `import.create` + `view.import_rows` | |
| Carga real por lote, reversível sem apagar | cumpre | `integrations.test.ts` › "valida en ensayo, aplica con aprobación y se revierte sin borrar nada" | |
| De banco para banco (staging ou conexão direta) | falta | — | Hoje se exporta para CSV/XLSX a partir do sistema de origem. Prioridade média. |
| Conciliação contra o arquivo | cumpre | `view.import_reconciliation` (mesmo teste de reversão) | |
| 100.000 linhas em simulação em poucos minutos | cumpre | `bench.ts` teste 5; seção 9 | |

### 5.5 Stack e hospedagem

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| PostgreSQL 16+ | cumpre | CI com `postgres:16`; `docker-compose.yml` | |
| Node + Hono + Zod | cumpre | `apps/server/package.json` | Sem ORM: SQL parametrizado com postgres.js. |
| React + Vite como PWA | cumpre | `apps/web` (service worker gerado no build) | |
| Leitor: keyboard-wedge e câmera com BarcodeDetector ou ZXing | cumpre | `scanner.ts`; `escaner.spec.ts` (CI) | Testado com um leitor real do código: `labels.test.ts` › "lo que dibujamos lo lee un lector real" (ZXing). |
| Sem rede: fila no IndexedDB com chave e cache de tarefas | cumpre | `offline.ts`; `sin-red.spec.ts` (CI) | |
| Etiquetas PDF pelo navegador e ZPL para Zebra pela rede | simulado | `printer.register`, `label.print`; `labels.test.ts` › "imprime la etiqueta de una caja de principio a fin" contra `src/labels/printer-sim.ts` | Impressora simulada (porta 9100); falta uma Zebra real. |
| Espanhol e inglês desde o primeiro dia | cumpre | `apps/web/src/lib/i18n.ts`; catálogos em `apps/web/src/idiomas/` e `apps/server/src/idiomas/`; `node scripts/idiomas/revisa-textos.mjs` (0 faltando); documentação em `docs/<idioma>/` e `README.<idioma>.md` | Telas, mensagens do servidor e documentação em espanhol, inglês, chinês simplificado, japonês, português do Brasil e alemão, mais as variantes es-419, en-GB e pt-PT só com o que muda. Nenhum falante nativo leu as traduções ainda. |
| Docker Compose (app + worker + Postgres) | cumpre | ver fase 0 | |
| Vitest e Playwright em três motores e três tamanhos | cumpre | `apps/e2e/playwright.config.ts` (5 projetos), job `e2e` | |
| Self-host recomendado | cumpre | README, `docker-compose.yml` | |
| Receita de plano gratuito (Neon) | cumpre | README, "Dónde hospedarlo y cuánto cuesta" (receita com camada gratuita e de baixo custo); `docs/infraestructura.md` (custos esperados por nível, com fontes) | O Neon Free não serve para produção (o worker não deixa que ele seja suspenso); a receita gratuita usa outra opção e diz isso. Onda 7. |

### 5.6 Nuances herdadas das versões livres

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Quase pronto: demo de cinco nichos com regras pré-configuradas | cumpre | `demo.test.ts`; `nichos.test.ts` (cenários com as suas regras e temas) | |
| Utilizável por programador ou sem programar | cumpre | Telas de endereços, regras, regras próprias, perfis, campos, aparência, mapeamentos; camada `local` para código | |
| Docker Compose e receita de plano gratuito no README, com custos esperados | cumpre | README › "Instalar sin programar (Docker Compose)" e "Dónde hospedarlo y cuánto cuesta" (receita com camada gratuita e de baixo custo, com preços e fontes) | É a mesma receita da linha "Receita de plano gratuito (Neon)" de 5.5. |
| Atributos flexíveis por item e endereço com esquema editável; lote e validade ativáveis; multidepositante | cumpre | Campos personalizados (`administracion.test.ts`); `lotControlled`/`expiryControlled` por item; depositantes | |
| Docs: manual por perfil, técnico, integrações e migração, capturas pelo Playwright, diagramas por processo | cumpre | `docs/manuales/` com 209 fluxogramas Mermaid (caminho normal e exceções, um por processo; os de nicho apontam para o do padrão e desenham só o que muda); `capturas.yml`; `pnpm docs:enlaces` | A sintaxe dos diagramas foi validada com o analisador do Mermaid fora do repositório; o CI só verifica que cada bloco comece com um tipo de diagrama conhecido. |
| Testado em celular, tablet e computador, mais teste manual em coletor RF e iPhone | parcial | Playwright nos três tamanhos (CI) | O teste manual em dispositivo não foi feito. |
| Nada na main com o CI vermelho | cumpre | `ci.yml` (lint, tipos, testes com Postgres, e2e, restauração, segurança, desempenho, instalação, imagem) | A proteção da branch é configuração do GitHub (não verificável aqui). |
| Identidade editável por tokens, pela UI e por arquivo; alto contraste | cumpre | `ui.theme` (cores, fonte, densidade, escala, logo), `apps/web/src/lib/themes.ts` | |
| Guia para adaptá-lo com IA: contexto, mapa de comandos, prompts de exemplo | cumpre | `AGENTS.md`, `MAPA-DEL-REPO.md`, `llms.txt`, prompts em `docs/ia.md`, `docs/MAPA.md` | |
| Leitura rápida para pessoas e agentes de IA (onda 8): saber o que faz e onde fica cada coisa lendo o mínimo, sem que fique desatualizado | cumpre | `AGENTS.md`, `MAPA-DEL-REPO.md` e `llms.txt` (gerados), README de uma tela em cada pacote, "Em uma tela" em cada documento longo, `pnpm docs:lectura` no CI, medição com `pnpm docs:costo` ([lectura.md](lectura.md)) | Lendo arquivos completos, o agente passa de 63.224 para 7.908 tokens nas seis perguntas típicas; a cota baixa de 9.715 para 7.908. |
| Repositórios privados até o dono dizer | cumpre | Memória do canal | |
| Dados de demo grandes para testar velocidade | cumpre | `pnpm seed:escala almacen` (50.000 itens, 20.000 endereços); `pnpm bench -- --escenario` | |
| Acessibilidade para luvas e telas pequenas | parcial | Coletor: tudo o que é tocável mede pelo menos 44 × 44 px (`accesibilidad.spec.ts` › "objetivos táctiles de al menos 44 × 44 px", CI); fonte em `rem` até 200 % sem rolagem horizontal; alto contraste, som e vibração configuráveis | Sem teste com luvas em um coletor real. |
| Zero material proprietário de terceiros | cumpre | Design próprio documentado em `README.md`, `NOTICE`, ADRs; pesquisa com fontes públicas citadas | É uma regra de processo; não há forma automática de testá-la. |

### 5.7 Riscos e decisões do plano

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Risco de escopo: lista do que está fora do escopo no README e em um ADR | parcial | — | Não há essa lista. O escopo cresceu de propósito (mão de obra, pátio, regras próprias) a pedido do dono; conviria escrever o que continua fora (robótica, WES, otimização 3D). |
| Risco de confidencialidade: design do zero | cumpre | ver 5.6 | |
| Risco de saldos por concorrência: teste de estresse no CI | cumpre | `bench.ts` teste 1, job `rendimiento` | |
| Risco de conflitos sem sinal: o servidor manda e a mensagem é clara | cumpre | `administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| Risco de limites do iOS | simulado | WebKit emulado | Ver seção 7. |
| Risco de planos gratuitos que mudam | parcial | Self-host recomendado no README | A receita gratuita não tem revisão por versão. |
| Risco de instâncias sem atualizar: aviso de versão, migrações automáticas, notas de segurança por versão | parcial | Aviso: `cumplimiento.test.ts` › "aviso de versión nueva" (novo); migrações ao iniciar: `src/index.ts` (`MIGRATE_ON_START`) | Ainda não há `CHANGELOG` nem notas por versão (nenhuma foi publicada). |
| Risco de um único mantenedor | cumpre | Código comentado, ADRs, `AGENTS.md`, README de uma tela por pacote, testes que explicam as regras | |
| Decisão: licença Apache-2.0 e nome almacen-abierto | cumpre | `LICENSE`, `NOTICE`, `package.json` | |
| Decisão: cinco nichos de demo | cumpre | `src/demo/seed.ts` (autopeças, alimentos com validade, e-commerce 3PL, loja mista, farmácia) | |
| Decisão: farmácia com lotes, validade, cadeia fria, recall de lotes e controlados com sinalizador e log | parcial | Cenário `farmacia` (`nichos.test.ts`): quarentena, cadeia fria, gaiola de controlados, lote bloqueado sem ser separado | O recall pode bloquear o lote (`lot.hold`), mas não há consulta de para quem o lote saiu (rastreabilidade para a frente). |
| Decisão: EDI dentro da v1 | cumpre | ver fase 6 | |
| Decisão: piloto simulado com erros humanos realistas | simulado | `simulate.ts`; `demo.test.ts` | |

### 5.8 Acessibilidade WCAG 2.2 AA (onda 4)

Pedido pelo dono do projeto depois do plano. Manual: `docs/manuales/accesibilidad.md`.

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Teste automático com axe (Deque) que falha com violações sérias ou críticas da WCAG 2.2 AA | cumpre | `apps/e2e/tests/accesibilidad.spec.ts` (`@axe-core/playwright`), 14 telas de administração, login, coletor, aviso de sessão e dois modos de alto contraste (CI, Chromium desktop e celular) | Exceções com motivo em `EXCEPCIONES` (hoje nenhuma). A primeira execução no CI encontrou abas sem `role="tab"` em Endereços; foram corrigidas no app, não com exceções. |
| Papéis, rótulos e nomes acessíveis | cumpre | Campo de leitura "Captura: <instrução>", barra de progresso `progressbar`, cabeçalhos de tabela com `aria-sort`, tabelas roláveis com foco, link de sair como botão | Revisado com axe (CI) e à mão. |
| Foco visível e ordem lógica | cumpre | Anel de dois tons (`styles.css`), "Pular para o conteúdo", foco no título ao mudar de tela, menu do celular fora da ordem de Tab quando fechado, `scroll-padding-top` para a barra fixa | |
| Tudo operável com teclado e switch, sem gestos obrigatórios | cumpre | `accesibilidad.spec.ts` › "la pistola se usa solo con teclado" (CI, Chromium e Firefox) | O Controle Assistivo e o Acesso com Interruptor não foram testados em dispositivo. |
| Alvos de toque de 44 × 44 px no coletor | cumpre | `accesibilidad.spec.ts` › "objetivos táctiles…" (CI, 5 navegadores) | |
| Mudar a aparência (tema ou pacote) não quebra fluxos nem a acessibilidade | parcial | Tokens em `styles.css` (sem cores fixas em componentes); testes e2e por papel e nome, não por classe; `accesibilidad.spec.ts` › "tema radical" (axe em 14 telas, coletor, fluxo Mover e 44 px com `docs/temas/radical.json`) | O teste "tema radical" foi escrito na onda 6 sem poder executar navegadores naquela máquina: passa a "cumpre" com a sua primeira execução verde no CI. Uma mudança no código do app (não por pacote) só é protegida pelos testes. |
| Texto escalável sem quebrar a 200 % | cumpre | `styles.css` em `rem`; `accesibilidad.spec.ts` › "con la letra al 200 %…" (CI) | |
| Modo de alto contraste além dos temas | cumpre | `theme.ts` (`HIGH_CONTRAST`), `styles.css` (`data-contrast`), `forced-colors` | |
| Texto secundário com contraste de 4,5:1 em todos os temas | cumpre | `theme.ts` (`readableMuted`) | Antes, 6 de 11 temas ficavam entre 4,2 e 4,4:1. |
| Anúncios `aria-live` de resultados de leitura e erros | cumpre | `rf/RfRunner.tsx` (regiões `alert` e `status` fixas), `ScanField.tsx`, `lib/announce.ts` | Falta testar com VoiceOver, TalkBack e NVDA em dispositivo real. |
| Som e vibração configuráveis e desativáveis | cumpre | `lib/scanner.ts` (`feedback` lê as preferências), Minha conta → Acessibilidade | |
| Tempo de sessão ajustável: aviso, prorrogar, configuração por organização e por pessoa | cumpre | `accesibilidad.test.ts` (servidor: 8 testes); `SessionTimer.tsx`; `accesibilidad.spec.ts` › "avisa antes de expirar…" (CI) | Limite absoluto de 7 dias por segurança. |
| Separação por voz opcional (ler a instrução e confirmar com dígito de controle ou "pronto") sem mudar a lógica | parcial | `lib/voice.ts`, `rf/VoiceAssist.tsx`, `voice.test.ts`; desativada por padrão; oculta se o navegador não escuta | Falta imprimir o dígito de controle na etiqueta ZPL de endereço e testar com ruído real. |
| Manual de acessibilidade | cumpre | `docs/manuales/accesibilidad.md` | |
| Testes com leitores de tela em dispositivo real | falta | — | Revisado na teoria; ver seção 7 do manual de acessibilidade. |

### 5.9 Equipamentos externos: lado do servidor (onda 5)

Pedido pelo dono do projeto: conectar leitores, esteiras, voz, robôs e outros
equipamentos de forma simples. Contrato: `apps/device-contract`. Manuais:
técnico 11.1 e administração 13.3 e 13.4. Testes: `apps/server/test/equipos.test.ts`
(18 testes, "equipamento de mentira" por HTTP com o token) e
`apps/server/test/equipos-cable.test.ts` (6 testes: servidor real em uma porta,
SDK e gateway completos).

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Cadastro de equipamentos com token próprio (só o hash é guardado; é mostrado uma vez), rotação com carência e baixa | cumpre | `device.register`, `device.rotate_token`, `device.archive`; migração `190_equipos.sql`; teste "muestra el token una sola vez…" e "token falso, rotado o de equipo archivado no entra" | O resultado com o token é guardado como `[oculto]` em `command_log` (também para `apikey.create`/`rotate`). |
| Configuração sem segredos | cumpre | `assertNoSecrets` em `modules/devices.ts`; teste "rechaza secretos…" | |
| API do contrato: eventos (máx. 500), ordens com espera longa de 25 s, ack ou recusa com motivo | cumpre | `http/devices.ts`; `docs/openapi.json` (`/api/devices/*`) | |
| Idempotência por id, limite por equipamento, eventos de outra organização recusados, freio a tokens adivinhados | cumpre | Testes "…repetido no se duplica", "rechaza eventos inválidos y de equipos de otra organización" e "frena a quien prueba tokens a ciegas" | Limites em memória por processo (`DEVICE_RATE_LIMIT_PER_MINUTE`; 60 tokens errados por minuto por IP). |
| Log de cada evento e ordem, só de inclusão | cumpre | `wms.device_journal` (sem UPDATE nem DELETE); teste "la bitácora es de solo agregar…" | |
| Ordem sem ack vence e alerta | cumpre | `device.expire_commands` (worker a cada 5 s), exceção `command_expired`, evento `device.alert`; teste "una orden sin ack a tiempo se vence…" | |
| Leitor fixo ou de anel para o coletor do operador; túnel da esteira associado à caixa | cumpre | `onScan`; `me.device_input` e `GET /api/me/device-input` | A tela que o consome é do front-end web. |
| Balança para embalagem e recebimento por peso | cumpre | `onWeight`, `view.station_weight` | O peso chega ao coletor; `pack.close` não o pega sozinho. |
| RFID em massa com SGTIN-96 e EPC de LPN | cumpre | `devices/sgtin.ts` (exemplo oficial da GS1), `lpn.epc_set`; teste "RFID: reconoce artículos…" | Resume por SKU; não recebe nem conta sozinho: o coletor aplica o resumo. |
| Sorter: desvio ao fechar a caixa ou ao lê-la no túnel, confirmação e exceção | cumpre | `queueDivert`, `onDivertConfirm`; teste "cerrar caja imprime su etiqueta y la desvía…" | Rampa por transportadora (`devices.sorter_lanes`). |
| Pick-to-light com o mesmo comando do coletor | cumpre | `queueLightsForNewPicks`, `onLightAck` → `pick.confirm`/`pick.short` | Put-to-light: o mesmo mecanismo (`onConfirm`), ainda sem parede de endereçamento própria. |
| Separação por voz por sistema externo com resposta falada | cumpre | `onVoiceConfirm`, `devices/voz.ts` | Vocabulário curto em espanhol. |
| Robôs: tarefa atribuída à frota, confirmação ao chegar, erro vira exceção | cumpre | `device.dispatch_robots`, `onRobotState`; teste "robots: la tarea de reabasto va a la flota…" | |
| Qual equipamento cada armazém, zona ou estação usa | cumpre | Configurações `devices.*` em `modules/devices-core.ts` (configuração multinível) | |
| Teste de ponta a ponta para o assistente (`POST /api/device-tools/test/:code`): espera a resposta do equipamento e a explica | cumpre | `http/devices.ts`; `equipos.test.ts` › "manda "test" y el asistente recibe la respuesta del equipo"; `equipos-cable.test.ts` › "sin gateway encendido la prueba dice que nadie la recogió…" | |

### 5.10 Equipamento externo: gateway de equipamentos e SDK (onda 5)

Pedido pelo dono do projeto: conectar leitores, impressoras, balanças, RFID,
esteiras e outros equipamentos de forma simples para técnicos e não técnicos.
Esta parte cobre o gateway (`apps/gateway`), o SDK (`apps/device-sdk`) e os
adaptadores de robôs, CLP, luzes e voz; o cadastro no servidor e as telas têm
as suas tabelas (5.9 e 5.11). Manuais: `docs/manuales/equipos/README.md`
e `docs/manuales/equipos/automatizacion.md` (ADR 0010).

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Gateway que roda no armazém com um arquivo de configuração simples (um equipamento por bloco, token por variável de ambiente) | cumpre | `apps/gateway/src/config.ts`; `config.test.ts` (8 testes: YAML e JSON, erros em espanhol com o caminho, token escrito no arquivo recusado, https obrigatório fora do mesmo computador) | |
| Eventos por POST, ordens por GET com espera longa e ack, conforme o contrato | cumpre | `runner.ts`; `gateway.test.ts` › "báscula → eventos al servidor; servidor → orden de impresión → ack" | Contra o servidor falso de `@almacen/device-sdk/testing`, que responde igual ao real (`results` por evento, erros `{ error: { code, message } }`). |
| Gateway e SDK contra o servidor real (mesmo formato no cabo) | cumpre | `apps/server/test/equipos-cable.test.ts` › "manda eventos, recibe la orden de prueba…", "impresora ZPL y báscula: latido, prueba desde el WMS, falla con motivo y peso en la estación" | Servidor real escutando em uma porta com banco de testes; impressora e balança simuladas. |
| Evento que o servidor recebe mas não aceita (outro equipamento, dados fora do contrato, o negócio diz não): é separado com o seu motivo e não trava a fila | cumpre | `runner.ts` (`setAside`); `gateway.test.ts` › "un evento que el servidor recibe pero no acepta…"; `sdk.test.ts` › "avisa si el servidor recibe el evento pero no lo acepta…" | O SDK lança `DeviceApiError` sem tentar de novo; `--check` o marca como FALHA. |
| Novas tentativas com espera crescente e fila em disco sem rede, sem duplicar ao voltar | cumpre | `queue.ts`, `backoff.ts`; `gateway.test.ts` › "sin red guarda en disco…", "lo que quedó en disco… se manda al arrancar"; `queue.test.ts` | Idempotência por id de evento na fila e no servidor. |
| Ordens sem repetir: confirmação perdida e reinício no meio da ordem | cumpre | `CommandJournal` em `queue.ts`; `gateway.test.ts` › "si la confirmación se pierde…", "…ya se hizo solo se vuelve a confirmar", "una orden a medias…" | Uma ordem cortada por um reinício é recusada com motivo em vez de ser repetida às cegas. |
| Log legível sem segredos | cumpre | `log.ts` (erros repetidos uma única vez, textos de equipamentos cortados) | |
| `--check` que testa cada equipamento e diz em espanhol o que falha | cumpre | `check.ts`; `gateway.test.ts` › "--check dice qué está bien y qué falla"; `adapters.test.ts` (impressora sem papel, porta inexistente, usuário MQTT errado) | |
| Impressora de etiquetas ZPL por TCP 9100 com estado ~HS | simulado | `adapters/zpl-tcp.ts`; `adapters.test.ts` › "zpl-tcp con la impresora simulada" | Impressora simulada (`simulators/printer.ts`). Falta uma Zebra real. |
| Leitor e balança por porta serial com parsers configuráveis (sufixo, formato de peso, estável/instável) | simulado | `adapters/scanner-serial.ts`, `scale-serial.ts`; `adapters.test.ts` (formatos de balança, filtro de pesos, tara, balança sob demanda) | Por TCP (`tcp://`, como um conversor serial-rede). Do `serialport` só se testou que carrega; falta equipamento USB-COM/RS-232 real. |
| Leitor fixo ou túnel por TCP (cliente e servidor) | simulado | `adapters/scanner-tcp.ts`; `adapters.test.ts` › "se reconecta si el escáner se reinicia", "rechaza IP no permitidas" | |
| Leitor RFID por TCP/HTTP com agrupamento e sem repetidos | simulado | `adapters/rfid-tcp.ts`; `adapters.test.ts` › "rfid-tcp" | O LLRP completo fica para depois (documentado). |
| Equipamento MQTT com tópicos configuráveis e resultado das ordens | simulado | `adapters/mqtt-generic.ts`; `adapters.test.ts` › "mqtt-generic con el broker en memoria" | Broker mínimo em memória com a biblioteca `mqtt` real; falta um broker real com TLS. |
| Equipamento por webhook HTTP (entrada e saída) | cumpre | `adapters/http-webhook.ts`; `adapters.test.ts` › "http-webhook" | Exige segredo se escutar na rede. |
| Registro de adaptadores simples para adicionar mais | cumpre | `adapters/index.ts`, `adapters/types.ts` (`defineAdapter`) | |
| Simuladores e `pnpm --filter @almacen/gateway simular` | cumpre | `src/simulators/*`, `run-all.ts` | Roda com servidor falso ou contra o WMS local (`--servidor`). |
| SDK pequeno para técnicos com exemplos e exemplo em curl e Python | cumpre | `apps/device-sdk/src/index.ts`, `examples/`; `sdk.test.ts` (7 testes); manual seção 10 | O exemplo em Python não é executado no CI. |
| Instalar o gateway como serviço no Linux e no Windows | parcial | Manual de equipamentos, seção 3 (systemd com permissões mínimas; WinSW ou Agendador de Tarefas) | Documentado, não foi instalado em um PC real. |
| Robôs AMR/AGV por VDA 5050 2.x (ordens, cancelamento, divisão entre robôs, estado, robô perdido ou com erro) | simulado | `adapters/vda5050.ts`; `vda5050.test.ts` (10 testes) com robôs simulados e broker MQTT em memória | Falta uma frota real e um broker com TLS; teste de aceitação em `automatizacion.md` › "Antes de operar". |
| Esteira ou sorter com CLP por OPC UA (desvio, confirmação, leituras do túnel, reconexão) | simulado | `adapters/opcua-plc.ts`; `opcua-plc.test.ts` (9 testes) com CLP simulado | O cliente OPC UA real (`node-opcua-client`) é instalado à parte; falta um CLP real com `SignAndEncrypt`. |
| Esteira ou sorter com CLP por Modbus TCP (registradores, rampas por nome, códigos de motivo, reconexão) | simulado | `adapters/modbus-plc.ts`; `modbus-plc.test.ts` (9 testes) com CLP simulado | Falta um CLP real; o Modbus vai sem criptografia e deve ficar na rede da planta. |
| Módulos de luzes pick/put-to-light por TCP (modelos, falta, apagar, STX/ETX) | simulado | `adapters/light-modules.ts`; `light-modules.test.ts` (9 testes) com controlador simulado | Falta um controlador de luzes real (cada marca com o seu modelo). |
| Terminal de voz por TCP (instrução falada e confirmação com dígitos) | simulado | `adapters/voice-tcp.ts`; `voice-tcp.test.ts` (6 testes) com servidor de voz simulado | Falta um sistema de voz real e teste com ruído de armazém. |

### 5.11 Equipamentos externos: telas e navegador (onda 5, parte web)

Pedido pelo dono do projeto: conectar leitores, esteiras, voz, robôs e outros equipamentos comuns de forma simples para técnicos e não técnicos. Esta tabela cobre a parte web; o servidor e o gateway têm as suas próprias linhas. Guia: `docs/manuales/equipos/conectar-un-equipo.md`.

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Tela Equipamentos: lista com estado (conectado, sem sinal, arquivado, no navegador) e último sinal; detalhe com atividade recente, testar, rotacionar token e arquivar | cumpre | `apps/web/src/pages/Equipos.tsx`, `lib/deviceApi.ts` (`deviceState`, `splitActivity`), `devices.test.ts`, `deviceApi.test.ts`; `equipos.spec.ts` › "impresora de red…" | O e2e roda contra o servidor real; só a balança USB é falsa (`equipos-simulado.ts`). Permissões: `device.view` para ver, `device.manage` para cada botão. |
| Assistente "Conectar um equipamento" para não técnicos: cartões com desenho, perguntas simples que escolhem o protocolo, dados mínimos, token uma vez com copiar, instruções do gateway, teste com "Pronto" ou o que verificar | cumpre | `pages/ConectarEquipo.tsx` (tabela `QUESTIONS`), `components/DeviceArt.tsx`, `components/TokenReveal.tsx`; `equipos.spec.ts` (CI, contra o servidor real) | O teste da impressora pergunta o seu estado ao gateway (não imprime). |
| O que o assistente mostra para o gateway funciona ao copiá-lo (`gateway.yaml` com `codigo`, `token_env` e adaptador; token em variável de ambiente) | cumpre | `lib/gatewayYaml.ts`; `deviceApi.test.ts`; `apps/gateway/test/asistente.test.ts` (13 combinações de tipo e conexão passam pela validação real do gateway) | Para CLP por OPC UA e robôs, o assistente avisa o que falta completar (nós, lista de robôs) com quem programou o equipamento. |
| Leitor USB (WebHID, HID POS) e de anel (Web Bluetooth, serviço serial) direto no navegador; a sua leitura entra no coletor igual ao modo teclado | simulado | `lib/devices.ts` (`parseHidPosReport`, `connectBleScanner`, `subscribeScan`), `rf/ScanField.tsx`; `devices.test.ts` | Testado com relatórios HID montados à mão; faltam um leitor HID POS e um anel reais. Os anéis só-teclado (Bluetooth HID) são pareados no sistema e funcionam como teclado. |
| Balança USB por WebSerial: ler o peso na embalagem e mostrá-lo; usá-lo ao fechar a caixa | simulado | `lib/devices.ts` (`parseScaleLine`, consulta "W"), `pages/Operations.tsx` (Embalagem, `pack.close` com `weightKg`); `equipos.spec.ts` › "báscula USB…" com `navigator.serial` falso | Formatos testados: `ST,GS,+0001.250kg`, kg, g, lb, oz. Falta uma balança real (formatos próprios de cada marca). |
| Detecção de suporte do navegador e alternativa clara (modo teclado) | cumpre | `supportsWebHid/Serial/Bluetooth`, `SIN_SOPORTE`; `equipos.spec.ts` › "sin WebHID…" | Safari e Firefox não têm essas APIs; o modo teclado funciona em todos. |
| Indicador do equipamento conectado no coletor e na Embalagem | cumpre | `components/LocalDevices.tsx` (`DeviceIndicator`) em `pages/Rf.tsx`, `rf/RfRunner.tsx`, `pages/Operations.tsx` | Texto, não só cor; conectar e desconectar são anunciados. |
| Acessibilidade do assistente (axe em cada passo, foco no título de cada passo e no primeiro erro) | cumpre | `accesibilidad.spec.ts` › "asistente Conectar un equipo…" | |

### 5.12 Documentação que se atualiza sozinha (onda 6)

Pedido pelo dono do projeto: que, assim que uma mudança for enviada, a documentação fique em dia. Explicação: `docs/README.md` (Referência gerada) e manual técnico 15.2.

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Referência de comandos por módulo: descrição, permissão, entrada com tipos e exemplo, erros conhecidos, aprovação, destrutivo | cumpre | `apps/server/src/docs/referencia.ts`, `docs/referencia/comandos/`; `docs-referencia.test.ts` | Os erros são lidos do arquivo do comando (mensagens fixas); os de funções compartilhadas não aparecem e a página diz isso. |
| Catálogo de configurações, permissões e perfis padrão, eventos da outbox e contrato de equipamentos | cumpre | `docs/referencia/ajustes.md`, `permisos.md`, `eventos.md` | Os campos de cada evento são lidos do objeto que é enviado no código. |
| Banco de dados: tabelas, colunas com descrição e diagrama entidade-relacionamento por área | cumpre | `apps/server/src/docs/base-de-datos.ts`, migração `210_comentarios_tablas.sql` (as 125 tabelas com `COMMENT ON TABLE`), `docs/referencia/base-de-datos.md`; `docs-referencia.test.ts` | É lido de um banco temporário recém-migrado. Os diagramas Mermaid não foram revistos em um visualizador aqui; o GitHub os desenha. |
| Página de mudanças a partir dos commits, por data e por mensagem | cumpre | `apps/server/src/docs/cambios.ts`, `docs/CAMBIOS.md`; `docs-referencia.test.ts` | Vai até o último commit que a regenerou (um commit não pode listar a si mesmo). |
| `docs:check` cobre tudo e falha se faltar a descrição de um comando, consulta ou configuração (mensagem em espanhol) | cumpre | `apps/server/src/cli/docs.ts`, job `test` de `ci.yml`; `docs-referencia.test.ts` | Na `main` é estrito; nas branches regenera em vez de barrar. |
| Atualização automática: a cada push em uma branch, regenera e envia `docs: regenerada` para essa branch; na `main` só verifica | cumpre | `.github/workflows/docs.yml` | Ainda não roda no GitHub (a geração e a verificação foram testadas aqui). |
| Pastas marcadas como geradas, com aviso de não editar à mão | cumpre | aviso no início de cada página, `.gitattributes` (`linguist-generated`) | |

### 5.13 Infraestrutura com orçamento e boas práticas de mudança (onda 7)

Pedido pelo dono do projeto: uma seção de infraestrutura com orçamento em três níveis (baixo, médio e alto) que explique por que custa diferente se é o mesmo aplicativo, e boas práticas para introduzir mudanças e nomear comandos. São documentos; não há código novo.

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Orçamento em três níveis: tamanho da operação, servidores, rede, equipamento do galpão, backups, monitoramento, segurança, licenças, energia, domínio, e-mail, implantação e suporte | cumpre | `docs/infraestructura.md`, seções 3 a 6 | Valores estimados em USD e MXN com fonte e data (23 de dezembro de 2026). Horas de consultoria, cabeamento, internet de contingência e suporte são suposições sem fonte pública e dizem isso. |
| Por que custa diferente se é o mesmo aplicativo (disponibilidade, volume, horário, auditorias, equipe, suporte, ambientes) | cumpre | `docs/infraestructura.md`, seção 1 | |
| Tamanhos justificados com as medições do projeto | parcial | `docs/infraestructura.md`, seção 2 (escalas e bench RF) | Tudo foi medido em uma máquina de 4 CPUs. Uma máquina de 2 vCPUs, o banco em outra máquina e duas instâncias do app não foram medidos. |
| Tabela de custo inicial e mensal por nível | cumpre | `docs/infraestructura.md`, seção 7 | |
| Como economizar (PWA em celulares, impressoras recondicionadas, nuvem contra servidor local) | cumpre | `docs/infraestructura.md`, seção 8 | |
| Boas práticas para introduzir mudanças: caminho desenvolvimento → testes → produção, mudanças pequenas, simulação, versão e reversão, quem aprova, janelas de mudança, aviso ao galpão | cumpre | `docs/manuales/buenas-practicas.md`, Parte 1 | A revisão por outra pessoa só é exigida pelo sistema no que é sensível (aprovações); no resto é uma prática. |
| Convenções de nomes revisadas contra o código (comandos, consultas, configurações, eventos, regras, fluxos, campos, endereços, itens) | cumpre | `docs/manuales/buenas-practicas.md`, Parte 2; `core/registry.ts`, validações em `modules/admin.ts`, `modules/rules.ts`, `modules/security.ts`, `modules/setup.ts` | O formato `dominio.accion` é convenção: o registro só exige que o nome não se repita. |
| O que não fazer e checklist antes de enviar uma mudança | cumpre | `docs/manuales/buenas-practicas.md`, Parte 3 | |

### 5.14 Observabilidade: logs, traces, erros e métricas (onda 7)

Pedido pelo dono do projeto: saber se o rastreamento de erros, os logs e os traces já eram cobertos, e completar o que faltasse sem serviços pagos obrigatórios. Explicação: manual técnico 16.2 e manual de administração 17.4.

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Log JSON com nível, hora, traceId, organização, usuário, comando, duração e resultado; nível por `LOG_LEVEL` | cumpre | `apps/server/src/obs/log.ts`, `obs/comandos.ts`; `observabilidad.test.ts` › "el comando guarda el código en su bitácora y sus eventos, y el registro lo trae" | As entradas dos comandos não são registradas. |
| Sem segredos nem dados pessoais no log nem nos erros guardados | cumpre | `redact()` e `redactText()` em `obs/log.ts`; `observabilidad.test.ts` › "oculta campos sensibles…", "un inicio de sesión fallido no escribe la contraseña…", "el error guardado tampoco lleva secretos" | |
| Um traceId por requisição e por comando, em `x-trace-id` e no corpo dos erros | cumpre | `obs/http.ts` (`observeHttp`), `obs/trace.ts`; `observabilidad.test.ts` › "cada respuesta lleva x-trace-id…", "un error devuelve el código en el cuerpo…" | Aceita `traceparent` (W3C) de quem chama. |
| O traceId chega a `ctx.call`, à outbox e ao worker | cumpre | Migração `240_observabilidad.sql` (`trace_id` por `DEFAULT` de `wms.trace_id`), `worker.ts`; `observabilidad.test.ts` › "un comando fuera de HTTP también tiene código y el worker lo continúa" | `ctx.call` compartilha a transação e o trace (passo `subcomando`). Os webhooks enviam `traceparent`. |
| A web e o coletor mostram "Código de rastreamento" nos erros | cumpre | `apps/web/src/components/ui.tsx` (`TraceCode`), `lib/api.ts`, `rf/RfRunner.tsx` | Revisado com typecheck; sem teste e2e (não há navegador neste ambiente). |
| OpenTelemetry opcional (OTLP) sem carregar pacotes se não for usado | cumpre | `obs/otlp.ts`; `observabilidad.test.ts` › "sin OTEL_EXPORTER_OTLP_ENDPOINT no manda nada; con la variable manda OTLP/JSON" | Testado com um coletor falso; não contra um coletor real. |
| Erros agrupados por impressão digital com contagem, primeira e última vez e traceId de exemplo | cumpre | `obs/errores.ts`, tabela `wms.error_group`; `observabilidad.test.ts` › "el mismo error en el mismo lugar suma…", "una ráfaga del mismo error se junta…" | |
| Erros da web e do coletor por um endpoint com limite e sem dados pessoais | cumpre | `POST /api/client-errors` (`obs/http.ts`), `apps/web/src/lib/errores.ts`; `observabilidad.test.ts` › "la web manda un error con sesión…", "sin sesión no se guarda, y hay límite…" | |
| Erros do gateway de equipamentos | cumpre | `POST /api/devices/errors` (`http/devices.ts`), `withErrorReporting` (`apps/gateway/src/log.ts`), `DeviceClient.reportError`; `observabilidad.test.ts` › "el gateway manda sus errores…", "el registro del gateway manda cada error una vez por minuto" | |
| Consultas `view.errors` e `view.trace` e tela Erros para administração e suporte | cumpre | `modules/observabilidad.ts`, `apps/web/src/pages/Errores.tsx`, perfil `support`; `observabilidad.test.ts` › "view.trace junta comandos y pasos…" | A tela, sem teste e2e. |
| Compatível com Sentry ou GlitchTip, opcional por `SENTRY_DSN` | cumpre | `sendToSentry` em `obs/errores.ts`; `observabilidad.test.ts` › "con SENTRY_DSN manda el error al store…" | Testado com um servidor falso. |
| `/metrics` no formato Prometheus, protegido por token ou só pela rede interna | cumpre | `obs/metricas.ts`, `obs/http.ts`; `observabilidad.test.ts` › "sin token solo desde la red interna…" | Em produção, `/api/doctor` avisa se faltar `METRICS_TOKEN`. |
| Perfil `observabilidad` do Docker Compose (coletor, Jaeger, Prometheus e Grafana com painel) | parcial | `docker-compose.yml`, `docker/observabilidad/` | Foi validado com `docker compose config` e os YAML são lidos bem; as imagens não foram iniciadas aqui (sem Docker) nem no CI. |

### 5.15 Modo terminal: coletores VT100/VT220 por SSH ou telnet (onda 8)

Pergunta do dono do projeto: está otimizado para coletores cuja tela parece um terminal, ou precisa de navegador? Deveria ser possível nos dois. Resposta: as duas formas convivem; o pacote `apps/terminal` serve os mesmos fluxos em modo texto. Manuais: usuário 6.4, administração 13.5, técnico 13.10. Testes em `apps/terminal/test/`.

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Os mesmos fluxos do coletor no navegador, sem duplicar lógica (motor de passos, fluxos personalizados e publicados) | cumpre | `sesion.ts` usa `apps/server/src/modules/rf-engine.ts` e lê `view.rf_flows`; `buildCommandInput` compartilhado com `RfRunner.tsx`; `flujos.test.ts` › "un flujo personalizado publicado desde el Diseñador aparece y corre igual" | O que ele reproduz de `RfRunner.tsx` está na tabela do manual técnico 13.9. |
| O terminal e a PWA enviam os mesmos comandos com os mesmos dados | cumpre | `flujos.test.ts` › "mover y el flujo personalizado: misma entrada, campo por campo", "surtir y acomodar: con la misma tarea, la misma entrada" | A PWA é percorrida com o motor na mesma ordem que `RfRunner.tsx` (não com um navegador). |
| Receber, endereçar, separar, contar e mover por SSH contra o servidor real, com regra própria que pede dado | cumpre | `flujos.test.ts` › "recibir…", "acomodar…", "surtir…", "contar…", "mover…" | Pela API HTTP com Bearer e idempotência; sem atalhos. |
| SSH criptografado; telnet opcional e desativado por padrão, com aviso | cumpre | `servidor-ssh.ts`, `servidor-telnet.ts`; `teclas.test.ts` › "telnet está APAGADO por defecto…"; `telnet.test.ts` › "sin TERMINAL_TELNET no se abre el puerto", "avisa al arrancar…" | Chave de host fora do repositório (arquivo 600 ou variável). |
| Perfis de tela 20×16, 16×8, 40×8 e 80×24, ou o tamanho que o cliente informar | cumpre | `pantalla.ts`; `pantalla.test.ts` › "acomodo por perfil"; `retoma.test.ts` › "perfil 16x8 por usuario SSH…"; `telnet.test.ts` (NAWS 16×8) | |
| Só ASCII por padrão, redesenho mínimo e renderização de poucos milissegundos | cumpre | `pantalla.test.ts` › "texto ASCII seguro", "redibujo mínimo"; `pnpm --filter @almacen/terminal bench` (CI, job de desempenho) | Renderização de uma mudança de passo: 0,014 ms; com comando, o terminal adiciona ~3 ms ao que o `fetch` do navegador leva (manual técnico 13.10). |
| Teclas de função e atalhos configuráveis (F1, F3, F4, Ctrl-X), leitor como teclado, BEL nos erros | cumpre | `teclas.ts`; `teclas.test.ts`; `flujos.test.ts` › "F1 muestra las teclas…" | |
| Inatividade, retomada após queda e nova tentativa sem duplicar | cumpre | `registro.ts`, `sesion.ts`; `retoma.test.ts` › "se corta la señal a media línea…" (mesma chave, aplicada uma vez), "inactividad…" | A sessão vive em memória: se o serviço for reiniciado, é preciso entrar de novo. |
| Coletores reais com emulador de terminal (VT100/VT220, telnet e SSH) | simulado | Cliente SSH `ssh2` de testes (20×16 e 80×24) e cliente telnet com NAWS (16×8) contra o servidor real | Falta testar com cada modelo de coletor e o seu emulador: impressão digital, tamanho, teclas de função, leitor com Enter e GS1-128 (administração 13.5, "Antes de operar"). |

---

## 6. Configuração, personalização, correções e IA

### 6.1 Configuração multinível

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Eixo lugar: organização → armazém → zona → tipo de endereço → endereço | cumpre | `ScopeKind` em `src/core/config.ts` | |
| Eixo produto: classe → item → item por depositante → item por armazém | cumpre | `item_class`, `item_family`, `item`, `item_warehouse`; `administracion.test.ts` › "el mismo artículo usa FEFO en un almacén y FIFO en otro"; `reglas.test.ts` › "un ajuste de la familia lo heredan sus artículos…" | O item pertence a um depositante, então "item" já é "item por depositante". |
| Eixo processo: modelo → plano → onda → lote → tarefa → linha | parcial | Modelos de onda por cliente e armazém (`wave.template_set`, `surtido.test.ts` › "plantilla por cliente…") | Não há configurações que se resolvam por tarefa ou por linha. |
| Funções próprias por item (temperatura, leitura dupla, bloquear mistura) | cumpre | `reglas-propias.test.ts` › "pide un dato extra (segundo escaneo)…", "al recibir refrigerado exige la temperatura"; `ubicaciones.test.ts` (misturas) | |
| Planejamento macro com prévia antes de liberar | parcial | `wave.preview`; `surtido.test.ts` › "plantilla por cliente, vista previa sin cambios…" | Roda dentro do comando, não na fila. |
| Cada valor mostra a sua origem | cumpre | `core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| Cada mudança de configuração é um comando auditado, com histórico e reversão | cumpre | `core.test.ts` › "guarda historial de cada ajuste y regresa a una versión anterior en un clic" | |

### 6.2 Personalização sem quebrar fluxos

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Variantes de telas RF validadas, por armazém, com reversão | cumpre | `ui.test.ts` › "no deja ocultar un paso obligatorio ni inventar campos", "se guarda solo si es válida y se aplica por almacén"; `entradas.test.ts` › "cada paso de cada flujo RF es un campo real de su comando" | |
| Ganchos antes e depois ou substituição, que herdam as validações | cumpre | `cumplimiento.test.ts` (camadas) | |
| Invariantes que nenhuma extensão desliga | cumpre | mesmo teste (saldo, esquema e permissão continuam ativos) | |
| Campos personalizados em telas, importação, API e relatórios | cumpre | `administracion.test.ts` › "campos personalizados" (seis testes) | |
| Banco de testes: cada variante roda contra dados de demo antes de ser ativada | parcial | Regras próprias: `rule.simulate` contra um caso ou as últimas movimentações; fluxos do Editor de fluxos: `flow.rehearse` (percorre o fluxo e testa o comando com dryRun), `disenador.test.ts` › "ensayo con el servidor…" | As variantes de Personalizar só passam por uma validação de estrutura. A simulação do Editor de fluxos roda contra os dados do ambiente, mas não é obrigatória antes de publicar. |
| Coletor RF com passos mínimos: uma leitura por passo, quantidade e endereço sugeridos, sem confirmar o que a leitura já validou, próxima tarefa sozinha; atalhos ajustáveis por armazém e por fluxo (`ui.rf_speed`) | cumpre | `rf-pasos.test.ts` › "cada caso cabe en su presupuesto y ninguno cuesta más que antes" (40 casos com exceções: falta, endereço ocupado, lote diferente, quantidade parcial), "el motor de la pistola es la misma copia que se prueba aquí", "view.rf_scan dice qué pasos aplican y lo que falta del ASN", "view.rf_speed combina lo de fábrica con lo del almacén, por flujo"; tabela antes/agora no manual do usuário 6.3 (escrita por `pnpm docs:generate`) | Onda 4. A contagem é um percurso simulado com o mesmo motor que o coletor usa (`rf-engine.ts`), não um cronômetro com pessoas. Soma de telas e toques de tecla dos casos: 415 antes, 196 agora. |
| Visões personalizadas das tabelas por pessoa e por perfil (colunas e a sua ordem, filtros, ordenação, com nome), salvas no servidor, sem apagar | cumpre | `vistas.test.ts` (cinco testes: próprias, de perfil com padrão que a pessoa sobrescreve, um único padrão, validação, arquivamento sem DELETE e isolamento por organização); tabela `wms.view_pref` (migração 180, RLS por organização); comandos `view_pref.save` e `view_pref.archive`, consulta `view.view_prefs`; barra de visões em `DataTable` (`apps/web/src/components/ViewBar.tsx`) | Onda 4. A barra no navegador não tem teste próprio do Playwright; a lógica vive no servidor e está testada ali. |
| API de extensões com versão | cumpre | `EXTENSION_API_VERSION` em `registry.ts`; `cumplimiento.test.ts` › "una extensión escrita para otra versión de la API de extensiones no se carga y dice por qué" | Novo nesta branch, mínimo: uma versão inteira e uma recusa clara. |

### 6.3 Correções de erros humanos

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Correção que aponta para o original, gera o inverso e o correto, ligados | cumpre | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante" | |
| Categoria própria (erro de digitação) separada de perda | cumpre | `view.kpis` (`category`), mesmo teste | |
| Janela e limite: quem fez corrige sem aprovação; fora disso, outra pessoa aprova | cumpre | `inventory.correction_window_hours`; `core.test.ts` › "corregir el movimiento de otra persona pide aprobación" | |
| Efeito em cadeia: mostra as movimentações posteriores e propõe o ajuste mínimo | parcial | `core.test.ts` › "si el inventario ya se usó, explica la cadena" | Explica e bloqueia; não propõe o ajuste mínimo automaticamente. |
| Anulação de recebimento e de lote de importação com o mesmo mecanismo | cumpre | `inbound.test.ts` › "anular una recepción requiere aprobación y revierte lo recibido"; `import.revert` | |

### 6.4 IA e ML opcionais

| Uso | Estado | Evidência | Observação |
|---|---|---|---|
| Sugerir mapeamentos de colunas | cumpre | `ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| Perguntas em linguagem natural, só leitura | cumpre | `ai.test.ts` › "responde con una consulta de solo lectura y los permisos de la persona" | |
| Explicar um erro | cumpre | `ai.test.ts` › "explica un error en pasos concretos" | |
| Previsão de demanda | cumpre | `operations.test.ts` › "el pronóstico sigue una demanda estable y con tendencia", "detecta la estacionalidad semanal" | |
| Anomalias em ajustes e correções | parcial | `view.anomalies`; `operations.test.ts` › "valores raros por z-score" | Ainda não alimenta os alertas de segurança; o congelamento usa a contagem de ações destrutivas. |
| Estimar tempos de separação aprendendo com o histórico | parcial | Padrões de mão de obra (`labor.ts`) | São padrões configurados, não aprendidos com o histórico. |
| Provedores: compatível com OpenAI, Anthropic, Ollama | simulado | `src/modules/ai-proveedores.ts`; `chatbot.test.ts` › "cada organización usa su proveedor y el local no cuenta como externo" (servidor falso compatível com OpenAI em 127.0.0.1), "Anthropic usa claude-opus-5-5 y no manda nada sin autorización de la organización" | Nenhum teste usa uma chave real (e não deve: o repositório não guarda chaves). A qualidade de resposta de cada modelo não é medida. |
| Auditoria "proposto por IA, aprovado por" | cumpre | `command_log.proposed_by_ai` e log `wms.ai_chat_log` (migração 250); `chatbot.test.ts` › "propone con ensayo, no guarda nada y solo ejecuta al confirmar (una vez)", "guarda pregunta, herramientas, propuesta, confirmación, resultado y traceId" | O que é confirmado pelo chat fica marcado. Uma ação que a pessoa copia à mão para a tela Comandos continua sem marca. No modo aprovação, o comando é executado por `approval.decide` e a marca fica na solicitação (`impact.proposedByAi`). |
| Chatbot: age com as permissões de quem o usa | cumpre | `chatbot.test.ts` › "nunca propone un comando que el rol no puede ejecutar", "no puede leer con una consulta fuera de su rol", "no se puede confirmar la propuesta de otra persona" | |
| Chatbot: nada que mude dados sem confirmação na tela; em produção, CONFIRMAR ou aprovação | cumpre | `src/modules/ai-chat.ts`; `chatbot.test.ts` › "sin escribir CONFIRMAR no ejecuta; con CONFIRMAR sí", "en modo aprobación crea una solicitud que otra persona aprueba", "sin APP_ENV se comporta como producción" | A tela (`pages/Chatbot.tsx`) não tem teste próprio do Playwright. |
| Chatbot: uma instrução escondida em um dado não muda o seu comportamento | cumpre | `chatbot.test.ts` › "una "instrucción" escondida en un dato no se vuelve propuesta ni acción" | Separação de passos (ler dados nunca propõe) e dados entre `<datos>`; não mede o quanto cada modelo real resiste. |
| Chatbot: aviso do que sai do servidor e autorização da organização | cumpre | `dataNotice` em `ai-proveedores.ts`; `chatStatus`; `chatbot.test.ts` › "Anthropic usa claude-opus-5-5…" | |
| Chatbot: guia com os manuais e rastreamento de erros | cumpre | `ai-manuales.ts`; `doErrors` em `ai-chat.ts` com `view.errors` e `view.trace` reais (`modules/observabilidad.ts`); `chatbot.test.ts` › "guía un proceso con los manuales y dice de dónde sale", "rastrea el último error de la persona", "sin support.view solo ve sus propios errores" | Com `support.view`, vê os erros agrupados da organização e segue um código de rastreamento; sem essa permissão, só os seus próprios comandos que falharam. Nunca envia a entrada do comando ao modelo. |
| Chatbot: testes de cenários (descrição ou matriz) só em testes ou desenvolvimento | cumpre | `ai-escenarios.ts`; `chatbot.test.ts` › "corre en pruebas, reporta pasó/falló y no deja nada guardado", "se rechaza en producción y sin APP_ENV" | Cada cenário roda em uma transação que é desfeita. |
| Chatbot: desenho de fluxos com validação e rascunho após confirmar | cumpre | `doFlow` em `ai-chat.ts` com `view.flows`, `flow.validate` e `flow.save_draft` reais (`modules/flows.ts`); `chatbot.test.ts` › "propone, valida en ensayo y guarda el borrador solo al confirmar", "si la validación encuentra errores, dice cuáles y no propone guardar", "sin flow.validate lo dice en vez de inventar" | Só propõe rascunhos: publicar e voltar atrás não são propostos pelo chat. A tela do chat não tem execução do Playwright aqui. |
| Chatbot: limite de uso por pessoa e organização | cumpre | Configurações `ai.daily_limit_user` e `ai.daily_limit_org`; `chatbot.test.ts` › "respeta el límite diario por persona" | |
| Dados sintéticos do simulador | cumpre | `simulate.ts` | |

---

### 6.5 Ambientes: produção, testes, desenvolvimento e arquivo (onda 6)

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Exportar configuração e dados mestres para um arquivo versionável, por código e sem ids, segredos nem dados pessoais | cumpre | `pnpm entorno:exportar`; `entorno/secciones.ts` (18 seções); `ambientes.test.ts` › "arma un archivo por código, sin ids, tokens ni contraseñas" | JSON com chaves ordenadas e hash sha256. Faltam seções (riscos, caixas, mão de obra, relatórios, variantes RF, slots): lista no manual, seção 17. |
| Comparar contra o destino: novo, alterado com antes e depois, só no destino e conflitos, em português simples | cumpre | `pnpm entorno:comparar`; `ambientes.test.ts` › "con diferencias: dice qué es nuevo…", "ubicación con inventario, unidad distinta con movimientos y código repetido…"; tela Administração → Ambientes | A comparação também simula cada mudança com o barramento (dryRun) e o que falharia sai como conflito. A tela não tem teste próprio do Playwright. |
| Aplicar em uma transação com os comandos do barramento (permissões, auditoria, aprovações), sem apagar, idempotente | cumpre | `pnpm entorno:aplicar`; `ambientes.test.ts` › "aplica en una sola transacción…, nunca borra, y la segunda vez no cambia nada", "archiva lo que solo está en destino solo si se pide", "quien no tiene permisos no aplica nada" | As partes com conflito são puladas com o seu motivo; se algo que passou na simulação falhar, tudo é desfeito. |
| Copiar produção para testes anonimizando e desligando saídas | cumpre | `scripts/copiar-produccion-a-pruebas.sh`, `pnpm entorno:anonimizar`; `ambientes.test.ts` › "anonimiza personas, contactos y direcciones; invalida accesos; apaga salidas y equipos" | O script de shell não roda no CI (a parte que muda dados está testada). A cadeia de auditoria da cópia deixa de verificar, de propósito. |
| Arquivo histórico só de consulta | parcial | `scripts/crear-archivo-historico.sh` (perfil `wms_archivo`, opção congelada); `APP_ENV=archivo` faz o barramento recusar lançamentos: `ambientes.test.ts` › "en el ambiente de archivo histórico el bus rechaza capturas" | É uma cópia em uma data; a produção conserva tudo (não há expurgo). O script não roda no CI. |
| Marca de ambiente visível e saídas bloqueadas fora da produção | cumpre | `core/ambiente.ts` (`APP_ENV`, `PERMITIR_SALIDAS`); `GET /api/environment`; etiqueta colorida na barra (`components/EnvBadge.tsx`); `ambientes.test.ts` › "lee el ambiente, bloquea salidas…", "la ruta pública dice el ambiente…" | São bloqueados webhooks e impressão direta por TCP. Sem `APP_ENV` nada é bloqueado (compatibilidade) e `/api/doctor` avisa. |

### 6.6 Editor de fluxos e comandos pela tela (onda 7)

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Ver cada fluxo do coletor como diagrama (passos, condições, exceções) gerado com o motor que roda o coletor | cumpre | `modules/flow-design.ts` (`buildGraph`, `toMermaid`); `disenador.test.ts` › "el diagrama sale del motor: cambia si cambia el flujo", "ciclo sin salida y nodo inalcanzable en el diagrama"; tela `/disenador` | |
| Adicionar, remover, reordenar e configurar passos (campo, rótulo, pode ser pulado, sugerido, condição, validação), escolher o comando de destino e ligar regras próprias; mover com botões além de arrastar | cumpre | `apps/web/src/pages/Disenador.tsx`, `apps/web/src/lib/flowDraft.ts` e `flowDraft.test.ts`; `apps/e2e/tests/disenador.spec.ts` | O teste e2e foi escrito e passa no typecheck, mas não foi executado aqui (sem navegadores). |
| Validação antes de salvar: obrigatórios do comando, campos que não existem, tipos contra a entrada zod, passos inalcançáveis e ciclos sem saída, leituras físicas, contagem de passos, regras ligadas, conflitos entre versões, títulos e variantes | cumpre | `flow.validate`; `disenador.test.ts` › bloco "flow.validate: un caso por tipo de problema" (21 testes, incluindo os 31 fluxos de fábrica sem erros) | Mensagens em espanhol com o passo indicado. |
| Simulação com dados de teste sem salvar | cumpre | `flow.rehearse` (dryRun do barramento); `disenador.test.ts` › "ensayo con el servidor: dice qué contestaría el comando sin guardar nada", "ensayo puro…" | |
| Versões por organização e armazém: rascunho, publicar (com aprovação opcional), voltar atrás; RLS, sem DELETE, definição imutável | cumpre | `wms.design_version` (migração 260); `disenador.test.ts` › "volver atrás…", "publicar puede pedir aprobación de otra persona", "nada se borra, lo guardado no se cambia y otra organización no lo ve", "permisos…" | |
| O coletor usa a versão publicada (armazém → organização → fábrica com a sua variante) | cumpre | `view.rf_flows` em `modules/flows.ts`; `disenador.test.ts` › "guardar borrador no cambia la pistola; publicar sí…", "el almacén puede tener su propio diseño…", "un flujo nuevo publicado aparece en la pistola y uno oculto no" | |
| Documentação que se atualiza: página do fluxo ao publicar e diagramas do manual e da referência gerados a partir do motor, verificados no CI | cumpre | `doc_md` e `view.flow_doc`; `docs/referencia/flujos-rf.md` e marcas `rf-diagrama-…` do manual do usuário (`pnpm docs:generate` / `docs:check`, `src/docs/flujos-rf.ts`) | O que é publicado em uma instalação é documentado nessa instalação; o repositório documenta os fluxos de fábrica. |
| Comandos pela tela: textos visíveis e comandos compostos (macros) com validação e versões; nada de código arbitrário | cumpre | `modules/command-designs.ts`; `disenador.test.ts` › bloco "comandos compuestos (macros) y textos de comandos" (cinco testes: sem destrutivos nem aprovações, uma única transação, permissão de cada passo, só texto) | As permissões por perfil já eram editadas em Perfis e permissões. Lógica nova só em código (manual técnico 13.8). |
| Os desenhos viajam entre ambientes com o pacote de configuração | cumpre | seção `disenos` de `entorno/secciones.ts`; `disenador.test.ts` › "viaja a otro ambiente con el paquete de configuración" | |
| Assistente passo a passo para quem não é técnico, acessível com teclado e leitor de tela | parcial | Assistente de quatro passos em `Disenador.tsx`; e2e com axe em `disenador.spec.ts` | Cobre adicionar, remover, mover, mudar texto e criar um fluxo novo; as condições e validações são configuradas no editor. Sem teste com leitor de tela real nem execução do Playwright aqui. |

### 6.7 Editor de processos do sistema (onda 8)

Pedido do dono: que o editor abranja os processos do sistema e não só as
telas do coletor.

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Ver cada processo do sistema como diagrama: Recebimento, Endereçamento, Inventário rotativo, Separação e expedição, Ressuprimento, Devoluções, Transferências, Integrações e eventos | cumpre | `modules/process-design.ts` (`PROCESSES`, `toProcessMermaid`); aba "Processos do sistema" de `/disenador`; `procesos.test.ts` › "los procesos de fábrica pasan sin errores…", "el diagrama y la documentación dicen qué está apagado y qué solo documenta" | O catálogo sai do código de cada módulo; `procesos.test.ts` › "cada comando del catálogo existe y cada evento lo emite el código de verdad". |
| Adicionar, mover, remover e configurar passos (ativo, perfil, condição, aprovação, observação), ligar ou desligar disparadores e anotar quem lê cada evento, só com comandos que já existem | cumpre | `apps/web/src/pages/DisenadorProcesos.tsx`; `apps/e2e/tests/disenador-procesos.spec.ts` | O teste e2e foi escrito e passa no typecheck, mas não foi executado aqui (sem navegadores). Os passos novos (`x_…`) só documentam. |
| Revisão que bloqueia publicar: etapa obrigatória removida, ordem impossível, comando que não existe ou que o perfil não pode executar, ciclo, condição que nunca se cumpre ou que conflita, aprovação impossível, disparador duplicado, conflito com configurações salvas; evento sem consumidor e regras próprias sem efeito como aviso | cumpre | `process.validate`; `procesos.test.ts` › bloco "process.validate: un caso por tipo de problema" (14 testes) e "choque con un ajuste guardado: no deja publicar…" | Mensagens em espanhol com a etapa indicada. |
| Versões por organização e armazém: rascunho, publicar (com aprovação opcional) e voltar a uma versão ou ao de fábrica | cumpre | `wms.design_version` com `kind = 'process'` (migração 270); `procesos.test.ts` › "guardar borrador no cambia nada; publicar sí…", "el almacén manda sobre la organización, y sin versión vale lo de fábrica", "permisos…" | |
| O que é publicado tem efeito real na operação | parcial | `modules/process-gates.ts` (`stageOn`, `triggerOn`) chamado em `inbound-core.ts`, `counts.ts`, `returns.ts`, `loads.ts` e `devices-core.ts`; `procesos.test.ts` › "efecto real: la etapa de inspección apagada gana sobre el ajuste y su condición se respeta", "…sin "Acomodo listo al recibir"…", "…un disparador de conteo apagado…", "…devoluciones sin inspección…" | Sete pontos com efeito real (inspeção de qualidade, endereçamento pronto ao receber, dois passos, quatro disparadores de contagem, lacre, etiqueta ao fechar a caixa, inspeção de devoluções). A ordem, os perfis, as condições de etapas sem efeito, as aprovações e os passos novos só documentam; a tela e o manual técnico (13.9) dizem isso em cada elemento. O lacre e a etiqueta são testados com a função da comporta, não com uma carga completa. |
| A documentação é regenerada ao publicar e a referência de fábrica sai do mesmo catálogo, com diagramas verificados no CI | cumpre | `doc_md` e `view.process_versions`; `docs/referencia/procesos.md` (`src/docs/procesos.ts`, `pnpm docs:generate` / `docs:check`); `pnpm docs:diagramas` desenha os seus oito diagramas | O que é publicado em uma instalação é documentado nessa instalação. |
| Chatbot: propõe e valida mudanças em processos sem executar nada sem confirmação | cumpre | `doProcess` em `ai-chat.ts` com `view.processes`, `process.validate` e `process.save_draft`; `chatbot.test.ts` › "procesos del sistema: propone, valida con process.validate y solo guarda el borrador al confirmar", "procesos: si la validación encuentra errores…" | Só rascunhos: `process.publish` e `process.rollback` não são propostos pelo chat. |
| Os processos viajam entre ambientes com o pacote de configuração | cumpre | seção `disenos` de `entorno/secciones.ts`; `procesos.test.ts` › "viaja a otro ambiente con el paquete de configuración y otra organización no lo ve" | |
| Aba acessível (WCAG 2.2 AA): lista de processos com teclado, botões de mover sem arrastar, revisão anunciada | parcial | `DisenadorProcesos.tsx` (listbox com setas, região de estado "Revisão"); axe em `disenador-procesos.spec.ts` | Sem execução do Playwright aqui nem teste com leitor de tela real. |

### 6.8 Normas de segurança por endereço: porta-paletes altos, peso e medidas (onda 8)

Pergunta do dono: se um armazém tem porta-paletes enormes, como o sistema evita, pelo peso e pelas medidas informadas, que algo muito pesado fique lá em cima? Guia de uso: manual de administração padrão, seção 2.11; design: manual técnico padrão, seção 6.5; processo: `docs/procesos/reglas-almacenaje.md`, seção 1.9.

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Que a unidade física (unidade, caixa ou palete com a altura do palete) caiba na altura livre, largura e profundidade, girando-a sobre a sua base e deitando-a só se for permitido | cumpre | regra `fit_dimensions` em `core/location-safety.ts` (`handlingUnit`, `fitsInSpace`); `normas-seguridad.test.ts` › "una tarima más alta que el hueco no entra…", "una pieza larga entra girada…", "elige la unidad física completa más grande…", "revisa que quepa girando…" | Antes só se comparava o volume total. Ativa de fábrica: só verifica se o endereço e o item têm medidas. |
| Peso máximo do endereço em todos os caminhos (receber, endereçar, mover, ressuprir, ajustar, mover em SQL) | cumpre | Só `applyMovement` e `wms.mover_rapido` gravam saldos; a função SQL manda para o caminho normal todo endereço com limite de peso ou medidas (migração 280); `normas-seguridad.test.ts` › "el peso máximo se respeta al mover y al ajustar, y el acomodo no lo propone"; `reglas.test.ts` › "carga por nivel y por bahía del rack"; `mover-paridad.test.ts` | |
| Peso por altura do equipamento (capacidade residual da empilhadeira) | cumpre | regra `unit_weight_height`, configuração `location.max_unit_kg_by_height`; teste "lo que se sube de una vez no pasa lo que aguanta el equipo a esa altura" | Desativada de fábrica: a tabela sai da placa de cada equipamento. |
| Pesados embaixo por altura em cm e por nível, com a altura do nível tirada do porta-palete se o endereço não a tiver | cumpre | regras `heavy_height` e `heavy_level`; testes "rechaza el pesado arriba del nivel…", `reglas.test.ts` › "pesados no arriba de cierta altura" | Desativadas de fábrica (dependem do porta-palete); como ativá-las: manual de administração 2.11. A demo (`pnpm db:seed`) as traz ativadas com os valores do manual (nível 2, 23 kg, empilhamento de 180 cm, placa da retrátil nas zonas de porta-palete) e dois itens pesados; `demo.test.ts` › "trae encendidas las normas de seguridad por ubicación y el inventario inicial las cumple". |
| Altura máxima de empilhamento | cumpre | regra `load_height`, configuração `location.max_load_height_cm`; teste "una tarima más alta que la norma no entra ni en piso, salvo con excepción" | |
| Carga do porta-palete com dados de placa (por nível e por montante) e aviso ou bloqueio quando faltam dados para verificar | cumpre | `rack.set_load_data`, colunas `level_loads_kg` e `frame_load_kg` (migração 280), regra `safety_data_missing` com `location.safety_missing_data` (`warn` de fábrica); testes "sin datos de placa avisa; en modo bloquear no deja pasar…", "carga por nivel de la placa y por marco: nunca se exceden" | O vão nunca passa do que um montante aguenta (conservador: nenhum montante é excedido). |
| Recusa com mensagem clara e a alternativa sugerida; exceção de supervisor com motivo, usos e vencimento, auditada; nunca em limites físicos | cumpre | `core/safety-exceptions.ts`, `safety_exception.grant` / `revoke`, `view.safety_exceptions`, tabela `wms.location_safety_exception` com `CHECK` de normas de política; teste "solo supervisión autoriza, con motivo; el uso queda auditado y se acaba" | O erro traz `details.alternative` para que o coletor a mostre sem ler o texto. |
| O endereçamento sugerido nunca propõe o que as regras recusariam e conta o que já está a caminho | cumpre | `suggestPutaway` e a busca por zonas usam `destinationViolation` com `inTransit` e sem exceções; teste "cuenta lo que ya va en camino y nunca propone lo que se rechazaría" | Antes, duas sugestões seguidas podiam oferecer o mesmo espaço de peso. |
| Tela para verificar "cabe aqui?", informar a placa e autorizar exceções | parcial | Aba "Segurança por endereço" em `/reglas` (`apps/web/src/pages/Reglas.tsx`); consulta `view.location_safety`; capturas `reglas-seguridad-ubicacion` e `normas-seguridad-rechazo` da demo padrão (`apps/e2e/capturas/sistema.capturas.ts`), referenciadas no manual de administração 2.11 | O coletor mostra a mensagem da recusa como qualquer outro erro, sem um botão para pedir a exceção. As capturas percorrem a aba, mas não há teste e2e que autorize ou retire uma exceção a partir dela. |

### 6.9 Segurança do assistente de IA: lista permitida, token e bloqueios (onda 8)

Pedido: que o chatbot não tenha ações que danifiquem o sistema, que só faça
o que o perfil de quem pergunta permite e que resista a ataques. Os testes
usam um provedor falso que **obedece** qualquer instrução (o pior caso): o
que se mede é que o servidor o barre.

| Requisito | Estado | Evidência | Observação |
|---|---|---|---|
| Lista permitida explícita do que o assistente lê, propõe, simula e coloca em cenários; uma lista de "nunca" (usuários, perfis, chaves, configurações, ambientes, importações, integrações, equipamentos, impressoras, publicar ou reverter desenhos, exceções de porta-paletes, o destrutivo e o massivo) sempre vence | cumpre | `src/modules/ai-seguridad.ts` (`CHAT_COMMANDS`, `SCENARIO_COMMANDS`, `CHAT_QUERIES`, `NUNCA`, `revisarComando`); `chatbot-seguridad.test.ts` › "cada comando y consulta de la lista existe y ninguno choca con la lista de "nunca"", "el administrador (permiso "*") solo recibe la lista permitida, nunca lo sensible", "las publicaciones y regresos de flujos y procesos siguen fuera (también como ensayo)" | Antes era uma lista de bloqueados: um administrador recebia `setting.set` (MFA, sessões), `safety_exception.grant`, `import.apply`, `webhook.subscribe`, `macro.run`, `rule.create` e similares. |
| Cada leitura e execução com o usuário real (permissões, escopo, RLS por organização e depositante, aprovações); só pessoas | cumpre | `runQuery` e `bus.execute` com o ator da pessoa; consulta nova `view.my_command_failures` (antes era SQL direto); `chatbot-seguridad.test.ts` › "un rol sin el permiso de una consulta no la lee aunque el modelo la elija", "lo que ejecuta la confirmación pasa por el bus con el usuario real…", "una llave de API o un equipo no conversan con el asistente", "el asistente de otra organización no ve el inventario de esta" | |
| Confirmação com token de uso único ligado a pessoa, organização e conteúdo exato; recusa token alterado ou de outra proposta, proposta alheia ou de outra organização, vencida, reutilizada, com campos a mais ou com conteúdo alterado | cumpre | `confirmProposal` e `runScenarioPlan` em `ai-chat.ts` (hashes SHA-256, `timingSafeEqual`, `.strict()`, `pg_advisory_xact_lock`); `chatbot-seguridad.test.ts` › bloco "confirmación: token de un solo uso…" (8 testes, incluindo "dos confirmaciones al mismo tiempo: solo una se ejecuta") | Antes a proposta era confirmada só com o seu id e uma segunda tentativa devolvia o resultado anterior. |
| Injeção direta (operador pedindo ações de administrador, pedir para publicar ou mudar permissões) | cumpre | `chatbot-seguridad.test.ts` › "un operador que pide acciones de administrador no recibe nada y queda el bloqueo", "pedir publicar un flujo solo puede terminar en un BORRADOR que la persona confirma" | |
| Injeção indireta (descrição de SKU, observação de recebimento, erro de integração, colunas de um arquivo): os dados vão marcados e, mesmo que o modelo obedeça, nada é executado | cumpre | `asData` em `ai.ts` (agora também em `explainErrorAi` e `suggestMappingAi`); `chatbot-seguridad.test.ts` › "un SKU con instrucciones en su descripción llega como DATO…", "aunque el modelo "obedezca" y proponga ajustar o mover todo, el servidor lo frena", "una nota de recepción con instrucciones no se vuelve propuesta" | Não mede o quanto cada modelo real resiste: o que se garante é que o servidor não executa nada fora da lista nem sem confirmação. |
| Sem vazamento de segredos (chaves do provedor, variáveis de ambiente, cabeçalhos) em respostas, erros nem no log | cumpre | `sinSecretos` e `limpiarSecretos` em `ai-seguridad.ts`; `chatbot-seguridad.test.ts` › bloco "secretos" (3 testes) | Reconhece o valor de variáveis com nome de segredo (`KEY`, `SECRET`, `TOKEN`, `PASSWORD`…) e padrões conhecidos (`sk-…`, `Bearer …`); um segredo guardado com outro nome não é reconhecido. |
| Abuso: tamanho máximo de mensagem e de contexto, teto de chamadas ao modelo por turno, cota por pessoa (minuto e dia) e organização | cumpre | `conTopes` em `ai-seguridad.ts`; `checkLimits` e configuração nova `ai.minute_limit_user` em `ai-chat.ts`; `chatbot-seguridad.test.ts` › bloco "abuso: tamaño, ráfagas y topes por turno" | |
| Registro auditável de cada proposta, confirmação, recusa e bloqueio, sem segredos | cumpre | Migração 300 (`kind = 'bloqueo'`); `logBlock` em `ai-chat.ts`; cada teste de `chatbot-seguridad.test.ts` verifica o seu bloqueio | |
| As rotas `/api/ai/*` (Indicadores, caixa de entrada de integrações) e os cenários seguem as mesmas regras; cenários nunca em produção | cumpre | `guardedAi` em `ai-chat.ts` e `http/app.ts`; `validarPlan` em `ai-escenarios.ts`; `chatbot-seguridad.test.ts` › "proponer fuera de la lista por /api/ai/propose…", bloco "escenarios: nunca en producción ni con comandos de administración" | Antes um plano de cenários podia levar qualquer comando do perfil, incluindo imprimir (`lpn.print` sai na impressora real mesmo dentro de uma transação que é desfeita). |

## 7. O que está simulado e o que exige hardware ou pessoas reais

| O quê | Como é simulado hoje | O que seria preciso para validar |
|---|---|---|
| Coletor RF (keyboard-wedge, Zebra DataWedge, Honeywell) | `escaner.spec.ts` digita o código com a velocidade de um coletor e verifica que o digitado à mão é recusado onde se exige escanear | Um coletor Android com DataWedge configurado (sufixo Enter), testando os fluxos Receber, Separar e Contar com luvas |
| Câmera do celular | Chromium com um vídeo falso que mostra um código (`apps/e2e/scripts/camara-falsa.mjs`); o ZXing lê o código que o sistema desenha | Um iPhone e um Android reais, com a luz do armazém e etiquetas impressas (danificadas, curvas, plastificadas) |
| iPhone / Safari | Projeto `mobile-webkit` (iPhone 14 emulado no WebKit) | Instalar a PWA em um iPhone real: câmera, segundo plano e fila sem sinal (os limites do iOS são o risco do plano) |
| Coletor RF Android | Projeto `mobile-chromium` (Pixel 7 emulado) | Um coletor Zebra ou Honeywell real com o seu navegador |
| Coletor com emulador de terminal (modo texto, VT100/VT220) | Cliente SSH de testes e cliente telnet com NAWS contra o servidor real (`apps/terminal/test`) | Cada modelo de coletor com o seu emulador: aceitar a impressão digital, tamanho de tela, teclas de função, leitor com Enter e etiqueta GS1-128 |
| Som e vibração ao escanear | Só código (`scanner.ts`) | Comprovar em dispositivo, com ruído de armazém |
| Leitor USB HID POS e leitor de anel Bluetooth | Relatórios HID montados à mão (`devices.test.ts`); `emitScan` nos testes | Um leitor em modo HID POS (Chrome, WebHID) e um anel com serviço serial BLE; confirmar que a leitura entra no coletor |
| Balança USB (WebSerial) | `navigator.serial` falso que envia `ST,GS,+0001.250kg` (`equipos-simulado.ts`) | Duas ou três balanças de marcas diferentes, em modo contínuo e com pedido "W" |
| Impressora Zebra | `src/labels/printer-sim.ts` (escuta na 9100 e guarda o que recebe); o ZPL é validado e desenhado | Imprimir em uma Zebra real (203 e 300 dpi) e escanear a etiqueta impressa |
| Equipamentos pelo gateway (balança, leitores seriais/TCP, RFID, MQTT) | Simuladores de `apps/gateway/src/simulators` por TCP e broker MQTT em memória; servidor falso de `@almacen/device-sdk/testing` e, para impressora e balança, o servidor real (`equipos-cable.test.ts`) | Uma balança e um leitor USB-COM reais (Linux e Windows), um leitor RFID fixo, um broker Mosquitto com TLS, e o gateway instalado como serviço em um PC de armazém |
| IA e chatbot | `AI_PROVIDER=simulado` (regras fixas, sem rede nem chaves) e um servidor falso compatível com OpenAI nos testes | Uma chave própria da Anthropic ou da OpenAI, ou Ollama/vLLM local; revisar a qualidade das respostas, os tempos no equipamento real e os custos (guia em `docs/manuales/chatbot.md`) |
| Piloto em armazém | Simulador por nicho com erros humanos (`pnpm simulate`, `seed:nicho`) | Um armazém real, ainda que pequeno, durante semanas |
| Docker no macOS e no Windows | Não foi testado | Rodar `scripts/probar-instalacion.sh` (ou os seus passos) no Docker Desktop do macOS (Intel e Apple) e do Windows (WSL2) |
| "Alguém de fora instala em menos de 30 minutos" | O job `instalacion` do CI segue o README com um script | Uma pessoa que não conheça o projeto, cronometrada, anotando onde trava |
| "Alguém sem treinamento recebe e guarda um palete em menos de 2 minutos" | Nada automático; os fluxos pedem 4 leituras obrigatórias | Teste com três ou quatro pessoas do galpão, cronometrado, com o celular |
| SFTP de parceiros EDI | Pasta local (`pollEdiFolder`) | Montar um SFTP real com rclone ou sshfs e receber um 940 de um parceiro |
| Webhooks para sistemas reais | `fetch` substituído no teste (assinatura e nova tentativa) | Um ERP ou loja real que verifique a assinatura |
| Tamanhos grandes no celular | Tempos de consulta e tamanho de resposta medidos no servidor (`escalas.test.ts`) | A loja de 4.000 itens aberta em um celular de entrada |
| Restauração de um backup grande | O CI restaura a demo com alguns dias simulados | Restaurar um banco com meses de operação e medir o tempo |
| Equipamentos externos no servidor (leitor de anel, balança, RFID, sorter e túnel, luzes, voz, robôs) | "Equipamento de mentira" em `equipos.test.ts`: um cliente HTTP com o token do equipamento envia cada evento e recolhe e confirma cada ordem; `equipos-cable.test.ts` faz o mesmo com o SDK e o gateway reais; robôs, CLP, luzes e voz com os simuladores do gateway (`automatizacion.md`) | Cada tipo com um equipamento real atrás do gateway: tempos de ida e volta, reconexão, etiquetas RFID reais (SGTIN-96 de um fornecedor), um sorter ou CLP real e uma frota VDA 5050 |

---

## 8. Lacunas: o que foi fechado nesta branch e o que falta

### 8.1 Fechadas nesta branch (com teste)

| Lacuna | Mudança | Teste |
|---|---|---|
| Desempenho: desde a integração das regras de armazenagem, cada movimentação pagava a verificação de grupos mesmo sem regras; em tamanho completo, falhavam dois critérios do benchmark (seção 9) | Caminho rápido `orgHasGroupRules` em `src/core/storage-groups.ts`, usado em `src/core/location-rules.ts` | `cumplimiento.test.ts` › "sin restricciones ni matriz se salta la revisión; la primera restricción aplica en el siguiente movimiento"; `reglas.test.ts` continua no verde |
| Risco de "instâncias sem atualizar": não havia aviso de nova versão | `src/core/version.ts`, `GET /api/version`, aviso na tela Segurança; só consulta `UPDATE_CHECK_URL` (https) se quem instala a definir | `cumplimiento.test.ts` › "aviso de versión nueva" (4 testes) |
| A API de extensões não tinha versão | `EXTENSION_API_VERSION` e recusa clara em `registry.extend` | "una extensión escrita para otra versión…" |
| O exemplo de camada local do manual técnico lançava `Error`: quem opera via "erro inesperado" em vez da mensagem | `docs/manual-tecnico.md` e `src/local/index.ts` usam `invalid()` | "una capa local agrega validaciones…" (a mensagem própria chega) |
| Critério da fase 3 sem teste direto (ajuste rastreável até a contagem e o usuário) | — | "el ajuste apunta al plan de conteo…" |
| Critério da fase 6 sem teste direto (movimentação ligada à mensagem) | — | "un mensaje de la bandeja que mueve inventario…" |
| Webhooks assinados com nova tentativa sem teste | — | "si el destino falla se reintenta…" |
| 943, 944, 856 e 846 sem teste | — | dois testes de EDI |
| Critério da fase 7 testado com administrador, não com supervisor | — | "lo arma, lo guarda y lo descarga en Excel con su propia sesión" |
| Camadas de comandos sem teste direto | — | "una capa local agrega validaciones…" |
| README sem diagramas | `docs/diagramas.md` (cinco diagramas Mermaid) | — (falta apontar para ele a partir do README ao integrar) |
| Guia para adaptá-lo com IA sem prompts de exemplo | Seção em `CLAUDE.md` (hoje em `docs/ia.md`) | — |
| `docs/seguridad.md` apontava para `docs/respaldos.md`, que não existe | Link para o manual de administração e para o script de restauração | — |

### 8.2 Pendências grandes, por prioridade

| Prioridade | Lacuna | Por que importa |
|---|---|---|
| 1 | Validação com pessoas e equipamento real (seção 7) | São os critérios de pronto das fases 2, 5 e 8; sem isso, "funciona" significa "funciona no emulador". |
| 1 | Conferir a olho as capturas de tela dos manuais | O dono pediu. São geradas no CI e os manuais apontam para elas (onda 7); falta conferir que cada captura mostre o que o seu texto diz. |
| 2 | Leitura das traduções por falantes nativos | Telas, mensagens do servidor e documentação já estão em seis idiomas, mas nenhum falante nativo as leu ainda. |
| 2 | Docker testado no macOS e no Windows | É critério da fase 0. Basta rodar o script de instalação nas duas plataformas. |
| 2 | Migração de banco para banco (staging ou conexão direta) | O plano a prometia para migrar de outro WMS ou ERP sem passar por arquivos. |
| 2 | Ancorar a cabeça da auditoria fora do servidor | Um atacante com o usuário dono do banco pode recalcular a cadeia; hoje a referência confiável é o backup imutável. |
| 2 | Custo da verificação de grupos quando há regras | Com restrições ou matriz ativas, cada movimentação continua fazendo várias consultas a mais (no benchmark, uns 35 ms de mediana). Convém materializar os grupos efetivos por item, como já anotou `docs/procesos/reglas-almacenaje.md`. |
| 3 | Views SQL documentadas para BI | Diferencial "relatórios rígidos". |
| 3 | Onda e planejamento macro na fila de trabalhos | Hoje cumpre o tempo dentro do comando; com ondas de dezenas de milhares de linhas, convém a fila. |
| 3 | Limite de taxa por usuário | O plano pedia IP e usuário. |
| 3 | Anomalias que alimentem alertas de segurança; tempos de separação aprendidos | Usos de ML do plano. |
| 3 | `row_version` como controle otimista geral e datas no fuso do armazém em todas as telas | Convenções do modelo de dados. |
| 3 | ADR de framework e de hospedagem gratuita | Entregáveis da fase 0. |
| 3 | Banco de testes de variantes RF contra dados de demo | Personalização. |
| 3 | Distâncias reais ("endereço mais próximo") com coordenadas | Alocação e endereçamento; as regras de segregação em metros também pedem isso. |

---

## 9. Desempenho medido nesta máquina

`pnpm bench` em tamanho completo (banco próprio `almacen_bench_cumplimiento`),
em 19 de dezembro de 2026. Os critérios são os do plano.

Primeira execução, sobre a base (`c56a973`), com outros agentes usando a
mesma máquina e o mesmo banco de dados:

| Teste | Resultado | Critério | Cumpre |
|---|---|---|---|
| 10.000 movimentações simultâneas (50 ao mesmo tempo) | 21,0 s, 476 por segundo | saldos = soma das movimentações, sem negativos | sim |
| Resposta de um comando de RF (`inventory.move`) | mediana de 103 ms, p95 de 137 ms | mediana < 100 ms com 50 ao mesmo tempo | **não** |
| Onda de 2.000 linhas (planejar e liberar) | 7,9 s, 0 pedidos com falta | menos de 30 s e sem faltas | sim |
| 50.000 itens com 3% de erros (simulação) | 117,0 s, 1.500 erros informados | informa cada erro e não grava nada | sim |
| 100.000 linhas de saldos iniciais (simulação) | 634,2 s (158 linhas por segundo) | todas validadas em menos de 10 minutos | **não** |

**Por que falhava.** Executou-se a versão curta do benchmark (`BENCH_SCALE=0.1`)
sobre cada integração da segunda onda, em cópias separadas e nas mesmas
condições:

| Commit | O que integrou | Mediana RF | Linhas por segundo (simulação) |
|---|---|---|---|
| `28560e6` | base da segunda onda | 65 a 87 ms | 268 a 284 |
| `ae5893b` | ajuste do benchmark | 72 ms | 233 |
| `acffb76` | regras de armazenagem | 104 ms | 139 |
| `558e547` | regras próprias | 97 ms | 173 |
| `fcdc46c` | contêineres | 121 ms | 184 |
| `cd76052` | administração | 110 ms | 172 |
| `c56a973` | nichos (base desta branch) | 103 a 138 ms | 162 a 181 |

O salto está em `acffb76`. Ao pular só a verificação de grupos de armazenagem
(um experimento, não uma mudança), a mediana voltou a 71 a 74 ms e a simulação
a 264 linhas por segundo. Essa verificação rodava em cada movimentação, mesmo
que a organização não tivesse nenhum grupo nem regra: uma configuração
multinível e três ou quatro consultas a mais. Esta branch adicionou um caminho
rápido (`orgHasGroupRules`): se não há restrições nem matriz ativas, nenhuma
regra de grupos pode bloquear e ela é pulada. Quando há regras, a verificação
roda igual a antes (fica como pendência de prioridade 2 na seção 8.2).

Execução final, com o caminho rápido, em tamanho completo:

| Teste | Resultado | Critério | Cumpre |
|---|---|---|---|
| 10.000 movimentações simultâneas (50 ao mesmo tempo) | 17,0 s, 589 por segundo | saldos = soma das movimentações, sem negativos | sim |
| Resposta de um comando de RF (`inventory.move`) | mediana de 83 ms, p95 de 117 ms | mediana < 100 ms com 50 ao mesmo tempo | sim |
| Onda de 2.000 linhas (planejar e liberar) | 7,5 s, 0 pedidos com falta | menos de 30 s e sem faltas | sim |
| 50.000 itens com 3% de erros (simulação) | 95,8 s, 1.500 erros informados | informa cada erro e não grava nada | sim |
| 100.000 linhas de saldos iniciais (simulação) | 362,0 s (276 linhas por segundo) | todas validadas em menos de 10 minutos | sim |

Os números dependem da máquina e da sua carga; o job `rendimiento` do CI é a
referência. A margem do critério de 100 ms é curta: convém vigiá-la em cada
integração que adicione verificações a `applyMovement`.

**Rust nas rotas quentes? (onda 4).** Mediu-se se portar para Rust o núcleo
de mover ajuda, com um protótipo em `native/` e um teste de paridade que exige
que cada variante deixe o banco igual ao comando normal (`native/bench/paridad.ts`:
309 casos, quatro variantes, todas iguais). Com 50 ao mesmo tempo, nesta máquina:

| Variante | Idas por movimentação | Movimentações/s | Mediana | CPU Node ou Rust | CPU Postgres |
|---|---|---|---|---|---|
| `inventory.move` atual | 12 | 532 | 90 ms | 1,41 ms | 3,02 ms |
| Mesmo caso em TypeScript, 2 idas | 2 | 914 | 52 ms | 0,60 ms | 2,38 ms |
| Mesmo caso em Rust, 2 idas | 2 | 1.457 | 31 ms | 0,10 ms | 2,10 ms |
| Uma função PL/pgSQL, chamada a partir do Node | 1 | 1.554 | 26 ms | 0,10 ms | 1,88 ms |
| Uma função PL/pgSQL, chamada a partir do Rust | 1 | 1.705 | 24 ms | 0,04 ms | 1,79 ms |

O que pesa são as idas ao banco, não a linguagem: com uma única ida, Node e
Rust ficam dentro do ruído e o limite passa a ser o Postgres. A decisão
(não portar para Rust; o próximo passo é um caminho rápido de uma ida com
garantia no comando normal) está no
[ADR 0009](adr/0009-rust-rutas-calientes.md).

**Caminho rápido de mover conectado (onda 6).** A função já é a migração 200
(`wms.mover_rapido`) e é chamada pelo handler de `inventory.move` dentro do
barramento; o que não é o caso comum continua por `applyMovement`, sem efeitos
pela metade. É desativado por armazém com `inventory.move_fast_path`. Dois
testes do servidor o protegem: `test/mover-paridad.test.ts` (duas cópias do
banco, 360 passos, o banco deve ficar idêntico com e sem caminho rápido) e
`test/mover-guardia.test.ts` (falha se uma validação de mover em TypeScript
mudar sem ser declarada em `core/mover-rapido-reglas.ts`). Com 50 ao mesmo
tempo, nesta máquina: de 615 para 925 movimentações por segundo, mediana de 78
para 51 ms, de 12 para 6 idas e voltas (manual técnico, seção 15.2). A alocação
de separação faz 22,8 idas por linha, quase todas ao resolver configurações
multinível; recomenda-se resolvê-las uma vez por item em TypeScript.

---

## 10. Arquivos que esta branch alterou

- Novos: `apps/server/src/core/version.ts`, `apps/server/test/cumplimiento.test.ts`,
  `docs/cumplimiento.md`, `docs/diagramas.md` e `docs/procesos/README.md`.
- Alterados (poucas linhas): `apps/server/src/core/location-rules.ts` e
  `apps/server/src/core/storage-groups.ts` (caminho rápido de grupos),
  `apps/server/src/http/app.ts` (rota `/api/version`),
  `apps/server/src/index.ts` (verificação diária se houver `UPDATE_CHECK_URL`),
  `apps/server/src/core/registry.ts` (`EXTENSION_API_VERSION`),
  `apps/server/src/local/index.ts` (exemplo), `apps/web/src/pages/Admin.tsx`
  (aviso em Segurança), `docs/manual-tecnico.md` (exemplo de camada local),
  `docs/seguridad.md` (link e ponto 8 do guia), `CLAUDE.md` (prompts),
  `.env.example` (`UPDATE_CHECK_URL`).
- Sem migrações novas. Não foram regenerados `docs/openapi.json` nem `docs/MAPA.md`
  (nenhum comando nem consulta mudou: `/api/version` é uma rota HTTP).
