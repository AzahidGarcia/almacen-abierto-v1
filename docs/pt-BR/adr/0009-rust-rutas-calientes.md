<!-- fuente: docs/adr/0009-rust-rutas-calientes.md 6de321e18f2e -->
# ADR 0009: Rust nas rotas quentes e app desktop

[Español](../../adr/0009-rust-rutas-calientes.md) · [English](../../en/adr/0009-rust-rutas-calientes.md) · [简体中文](../../zh-CN/adr/0009-rust-rutas-calientes.md) · [日本語](../../ja/adr/0009-rust-rutas-calientes.md) · **Português** · [Deutsch](../../de/adr/0009-rust-rutas-calientes.md)

## Em uma tela

- **O que é:** decisão de não portar para Rust o núcleo de "mover" nem a alocação da separação (foi medido; o caminho rápido em SQL de mover já está conectado) e de oferecer um app desktop opcional com Tauri 2.
- **Vá direto para:** [Parte 1: Rust](#parte-1-portar-para-rust-mover-e-a-alocação-da-separação) · [Atualização: função SQL de mover](#atualização-onda-6-a-função-sql-de-mover-foi-conectada) · [Parte 2: Tauri](#parte-2-app-desktop-com-tauri-2)

Data: 2026-12-23 · Status: aceita (parte 1: não portar para Rust; o caminho rápido em SQL de mover já está conectado, ver [Atualização](#atualização-onda-6-a-função-sql-de-mover-foi-conectada); parte 2: Tauri como invólucro opcional)

Protótipo, testes e scripts de medição: [native/](../../../native/README.md).
App desktop: [apps/desktop/](../../../apps/desktop/README.pt-BR.md).

## Parte 1: portar para Rust "mover" e a alocação da separação?

### Contexto

Nos armazéns, o mais valioso é que cada leitura do coletor responda na
hora. `inventory.move` é o comando mais usado no galpão e já foi otimizado de
28 para 12 idas e voltas ao banco (migração 140). Com 50 operadores ao mesmo tempo,
o Node chega perto de 100% de CPU e boa parte disso é escrever no socket; o Postgres
gasta uns 3,4 ms de CPU por movimento e o Node uns 1,7 ms. A pergunta do
dono: convém usar algo mais moderno e rápido, como Rust, onde render, sem
reescrever tudo (há 426 testes passando)?

Opções medidas, todas com os mesmos dados e movimentos que o bench do
servidor (1.000 endereços, 200 itens, movimentos de 1 unidade):

- **bus**: o comando atual em TypeScript.
- **cliente TS, 2 viagens**: a lógica do caso comum em TypeScript, mas
  pedindo tudo em uma viagem (leituras e bloqueio do saldo) e gravando em
  outra. É o controle: separa "menos viagens" de "outra linguagem".
- **cliente Rust, 2 viagens**: exatamente o mesmo, em Rust com tokio-postgres
  (um binário à parte, `native/rust`).
- **função PL/pgSQL**: o comando completo em uma única chamada ao banco
  (`wms_proto.mover`), chamada a partir do Node e do Rust.

As variantes rápidas só atendem o caso comum; se o movimento tiver
lote, número de série, bloqueio, regras próprias, limites físicos, misturas proibidas,
saldo insuficiente etc., ele é desfeito e roda o barramento de sempre. O teste de
paridade (`native/bench/paridad.ts`) roda 309 casos (300 comuns e 9 que devem
ir para o caminho normal) e confirma que as quatro variantes deixam o banco
**idêntico** ao do barramento: saldos, livro de movimentos, log, eventos, falhas e
auditoria, além dos mesmos resultados e mensagens de erro. O teste se
verifica a si mesmo: uma cópia com uma unidade de diferença sai "diferente".

### Números

Máquina: 4 CPU, 15 GB, Postgres 16 na mesma máquina, compartilhada com outros
quatro agentes que rodavam testes ao mesmo tempo (por isso são dadas faixas).
5.000 movimentos medidos por execução, 3 execuções intercaladas, mediana. CPU em
milissegundos por movimento; "cliente" é o processo do Node ou do Rust.

**50 operadores ao mesmo tempo** (a meta do plano é mediana menor que 100 ms):

| Variante | Viagens | Movimentos/s (faixa) | Mediana ms (faixa) | p95 ms | CPU cliente | CPU Postgres | CPU total |
|---|---|---|---|---|---|---|---|
| bus (atual) | 12 | 532 (478 a 540) | 90 (89 a 102) | 136 | 1,41 | 3,02 | 4,43 |
| cliente TS, 2 viagens | 2* | 914 (808 a 991) | 52 (49 a 56) | 94 | 0,60 | 2,38 | 2,98 |
| função PL/pgSQL a partir do Node | 1 | 1.554 (1.161 a 1.724) | 26 (26 a 34) | 67 | 0,10 | 1,88 | 1,98 |
| cliente Rust, 2 viagens | 2 | 1.457 (1.334 a 1.820) | 31 (25 a 34) | 65 | 0,10 | 2,10 | 2,20 |
| função PL/pgSQL a partir do Rust | 1 | 1.705 (1.523 a 1.997) | 24 (22 a 25) | 68 | 0,04 | 1,79 | 1,82 |

**Um único operador** (latência sem concorrência):

| Variante | Mediana ms | p95 ms | CPU cliente | CPU Postgres |
|---|---|---|---|---|
| bus (atual) | 3,2 | 6,3 | 2,12 | 1,95 |
| cliente TS, 2 viagens | 2,3 | 5,4 | 0,93 | 1,54 |
| função PL/pgSQL a partir do Node | 1,8 | 3,1 | 0,25 | 1,37 |
| cliente Rust, 2 viagens | 1,9 | 3,2 | 0,24 | 1,58 |
| função PL/pgSQL a partir do Rust | 1,5 | 2,3 | 0,08 | 1,21 |

\* O contador de viagens marca 3 para o cliente TS: o postgres.js envia o que
passa de 1 KB imediatamente e o resto um instante depois, sem esperar
resposta. Ele espera 2 vezes, igual ao de Rust.

**Alocação da separação** (`allocateOrder`, não portada; `wave.release` de 400
pedidos de 5 linhas, uma única conexão):

| Medida | Total | Por linha |
|---|---|---|
| Tempo | 7,7 s | 3,8 ms |
| Viagens ao banco | 45.653 | 22,8 |
| CPU do Node | 3,6 s | 1,80 ms |
| CPU do Postgres | 4,3 s | 2,17 ms |

### O que os números dizem

1. **O que pesa são as viagens, não a linguagem.** Baixar de 12 viagens para 1
   triplica os movimentos por segundo e baixa a mediana de 90 para 26 ms com 50
   ao mesmo tempo, a partir do Node, sem Rust. Também baixa a CPU do Postgres de 3,0 para
   1,9 ms por movimento: cada viagem é uma consulta a mais que o Postgres precisa
   receber, planejar e responder.
2. **O Rust só ganha quando a lógica fica no cliente.** Com a mesma
   lógica e 2 viagens, o Rust dá 1,6 vez mais movimentos por segundo que o
   TypeScript (1.457 contra 914) porque gasta 0,10 ms de CPU em vez de 0,60.
   Mas se o trabalho é feito no banco, o cliente quase não gasta (0,10 ms no
   Node, 0,04 no Rust) e a diferença fica dentro do ruído (1.554 contra
   1.705, com faixas que se sobrepõem).
3. **Com uma única viagem, o limite é o Postgres.** A 1,8 a 1,9 ms de CPU por
   movimento, 4 CPU dão como teto uns 2.000 movimentos por segundo, que é
   o que foi medido. Nenhum cliente, em nenhuma linguagem, passa desse teto.
4. **A alocação é limitada por idas e voltas.** 22,8 viagens por linha:
   cada linha resolve 4 configurações multinível (estratégia, validade mínima,
   separar da armazenagem, separar por unidade) e cada uma faz 4 consultas em sequência
   (`buildCandidates` em `core/config.ts`: item-armazém, classes, famílias e
   a configuração). O Node e o Postgres se revezam (CPU total ≈ tempo). O Rust reduziria a
   metade do Node, no máximo o dobro da velocidade; resolver essas configurações uma vez
   por item dentro do comando tiraria umas 14 das 22,8 viagens e a
   maior parte da CPU dos dois lados, em TypeScript (estimado, não medido).

O que o protótipo de Rust não inclui, e que teria de fazer em produção:
HTTP, sessão, validação de entrada (aqui feita pelo Node com zod), permissões,
camadas locais e regras em código. Um serviço de Rust real gastaria mais do que o
medido e adicionaria um salto de rede entre o Node e o Rust. Um complemento dentro do
Node (napi-rs) não evita isso: ele não pode usar a transação do postgres.js, então
teria de levar o barramento completo (log, idempotência, auditoria,
eventos) para que o comando continue sendo uma única transação.

### Decisão

- **Não portar para Rust** `inventory.move` nem `allocateOrder`. O ganho do
  Rust sobre o TypeScript desaparece quando se tiram as viagens ao banco, e o
  custo é alto: uma segunda linguagem e a sua cadeia de compilação no CI e na
  imagem Docker, as regras de negócio duplicadas em duas linguagens, e um
  projeto que o dono pediu para manter simples e comentado para que outros o
  mantenham.
- **Para mover, o próximo passo é um caminho rápido em uma única chamada ao
  banco**, decidido pelo dono e feito em um branch próprio (não neste,
  para não colidir com o trabalho de otimização em TypeScript que corre em
  paralelo). Feito na onda 6, ver a atualização abaixo:
  1. Passar `native/sql/mover_rapido.sql` para uma migração (`wms.mover_rapido`).
  2. Que o handler de `inventory.move` o chame primeiro e, se ele responder
     "caminho normal", continue com `applyMovement` como hoje.
  3. Passar o teste de paridade para `apps/server/test` para que rode no CI.
  4. Adicionar um teste que falhe se `core/inventory.ts`,
     `core/location-rules.ts`, `core/custom-rules.ts` ou `core/owner-scope.ts` mudarem
     sem revisar a lista de casos de `wms_proto.motivo_camino_normal`. É o
     risco principal: uma regra nova em TypeScript que o caminho rápido não
     conheça seria pulada em silêncio.
  Ganho esperado com 50 ao mesmo tempo: de uns 530 para uns 1.500 movimentos por
  segundo, mediana de 90 para uns 26 ms e um terço a menos de CPU no Postgres.
- **Se preferir não ter regras em SQL**, o cliente TS de 2 viagens dá quase
  o dobro de hoje (914/s, 52 ms) sem sair do TypeScript; é a opção de
  menor risco.
- **Para a alocação**, resolver as configurações multinível uma vez por item
  e comando (memo dentro da transação, como `core/lookup-memo.ts`), em
  TypeScript. Medir depois com `native/bench/medir.ts` (parte 3).
- **Quando revisar esta decisão:** se com uma única viagem por movimento a CPU
  do Node voltar a ser o limite (por exemplo, por HTTP e JSON com centenas de
  coletores), ou se aparecer um cálculo pesado em memória (otimização de rotas
  de separação, endereçamento com muitas restrições, cubagem 3D). Aí o Rust, sim,
  rende, como função pura sem banco de dados, com napi-rs.

### Consequências

- O protótipo fica em `native/` como evidência e como base do próximo
  passo. Não é compilado no CI nem entra na imagem.
- A toolchain do Rust já estava instalada na máquina de trabalho (cargo
  1.97); não foi preciso instalá-la. Crates usados no protótipo, do crates.io:
  tokio, tokio-postgres, serde, serde_json e uuid.
- Os números são de uma máquina compartilhada e com Postgres local. Com o banco
  em outro equipamento, cada viagem custa mais (de 0,2 a 1 ms na mesma rede), então
  baixar de 12 viagens para 1 pesa ainda mais do que aqui, e a linguagem do cliente
  ainda menos.

### Atualização (onda 6): a função SQL de mover foi conectada

Data: 2026-12-23. O dono aprovou conectar a função, com uma condição:
que um teste compare TypeScript e SQL em cada regra, para que nenhuma regra
nova fique sem revisão no SQL. Ficou assim:

- **Migração 200** (`apps/server/src/db/migrations/200_mover_rapido.sql`),
  esquema `wms`, comentada em espanhol:
  - `wms.mover_rapido_hechos()`: uma consulta com tudo o que é preciso verificar
    (item por SKU, origem, destino, bloqueios, conteúdo do destino,
    compartimentos, slots, regras da organização).
  - `wms.mover_rapido_motivo()`: `NULL` se for o caso comum ou o motivo para
    ir ao caminho normal (lote, número de série, perigoso, bloqueio, temperatura,
    capacidade física, misturas, regras próprias, grupos, depositantes por endereço…).
  - `wms.mover_rapido()`: se o caso é comum, grava saldos, movimento e
    evento; se não, devolve `{"normal": motivo}` **sem ter gravado nada**.
- **Onde é chamada:** dentro do handler de `inventory.move`
  (`modules/inventory.ts` → `core/mover-rapido.ts`), na transação do
  barramento. O barramento continua fazendo o de sempre (validar com zod, permissões,
  armazém, usuário congelado, idempotência, log, regras no final,
  eventos depois do commit). Se a função disser "caminho normal", o
  handler continua com `applyMovement` na mesma transação e dá o resultado
  ou a mensagem de erro de sempre. Antes de chamá-la, o TypeScript verifica sem
  outra viagem o que a função não vê: simulação, lote/número de série/depositante escaneado,
  regras de destino registradas em código e regras próprias do ponto
  `location.validate` (do banco, em código ou de uma simulação).
- **Interruptor** `inventory.move_fast_path` (configuração multinível,
  organização e armazém, ativado por padrão). É resolvido com
  `core/config.ts` com as configurações que o barramento já leu, então desativado custa
  o mesmo que antes (26 consultas, 12 idas e voltas).
- **Paridade como teste do repo** (`apps/server/test/mover-paridad.test.ts`):
  duas cópias idênticas do banco, uma com o caminho rápido desativado e outra
  ativado; os mesmos 360 passos: 310 movimentos comuns e 50 casos (um ou
  mais por cada motivo do caminho normal, simulação, idempotência, estado avariado,
  observação, alcance por depositante, regras em código, interruptor por armazém e regras
  de toda a organização). Exige o mesmo resultado ou erro em cada passo, o mesmo caminho
  esperado e o banco idêntico no final (saldos, livro, log, eventos,
  falhas e auditoria). Foi testado à mão que ele falha se uma verificação do
  SQL for removida.
- **Guarda de regras** (`apps/server/test/mover-guardia.test.ts`, sem banco):
  `core/mover-rapido-reglas.ts` lista cada validação de mover e como o
  caminho rápido a atende (`sql`, `camino_normal`, `bus`, `base` ou
  `no_aplica`, com o seu motivo ou o seu porquê) e guarda uma impressão digital do código de
  cada função que valida ao mover (`applyMovement`, `location-rules`,
  `owner-scope`, `custom-rules`, `storage-groups`, buscas do handler…).
  O teste falha, com instruções em espanhol, se uma dessas
  funções mudar, se aparecer uma chamada nova com nome de validação, se houver um
  código de regra (`rule: '...'`) não declarado, ou se os motivos da lista
  não forem exatamente os que o SQL devolve.
- **Um achado ao medir:** escrita como função `LANGUAGE sql`, o Postgres 16
  voltava a planejar a consulta de fatos em cada chamada (uns 3 ms de plano
  contra 0,5 ms de execução). Como PL/pgSQL com `plan_cache_mode =
  force_generic_plan`, o plano é guardado por conexão desde a primeira chamada
  (a função completa cai para 1,2 ms).

**Números**, mesma máquina (4 CPU, compartilhada com outros agentes), `pnpm bench`
completo duas vezes seguidas: com `BENCH_CAMINO_RAPIDO=0` (desativado, igual a
antes) e ativado.

| Medida | Desativado (antes) | Ativado | Mudança |
|---|---|---|---|
| 10.000 movimentos com 50 ao mesmo tempo | 615 por segundo | 925 por segundo | +50% |
| Mediana / p95 de `inventory.move` com 50 ao mesmo tempo | 78 / 111 ms | 51 / 77 ms | −35% |
| bench-rf `inventory.move`: consultas / idas e voltas | 26 / 12 | 10 / 6 | |
| bench-rf com 50 ao mesmo tempo p50 / p95 | 85 / 109 ms | 55 / 73 ms | −35% |
| bench-rf CPU do Node com 50 ao mesmo tempo | 121% | 73% | |
| bench-rf ocioso p50 / p95 | 7 / 10 ms | 9 / 12 ms | ver nota |

Nota sobre "ocioso": o pool de 60 conexões do postgres.js as usa em
rodízio, então as 45 amostras ociosas caem cada uma em uma conexão em que
a função ainda não tinha rodado, e pagam uma única vez para compilá-la e
planejá-la (uns 5 a 9 ms). Já aquecido, um atrás do outro, mover leva de 3,5 a 4 ms
contra 6 a 8 ms do caminho normal (medido à parte, intercalando desativado e
ativado). Em produção isso acontece uma vez por conexão ao iniciar.

Por que não os 26 ms do protótipo? O protótipo fazia também o trabalho do
barramento dentro da função (1 viagem). Aqui o barramento continua igual, para não duplicar
permissões, idempotência, log nem regras: ficam 6 idas e voltas (BEGIN;
organização, usuário, log e regras; armazém do alcance; a função;
fechamento do log; COMMIT). Se fosse preciso mais, o próximo passo seria juntar
a busca do armazém com a primeira ida e volta do barramento e enviar o
fechamento do log junto com o COMMIT; nenhuma das duas coisas foi medida.

O que continua igual: o protótipo de `native/` fica como evidência e não é
usado pelo servidor; o Rust continua descartado para mover e para a alocação.

## Parte 2: app desktop com Tauri 2

### Contexto

O PWA já se instala pelo navegador no Windows, macOS, Linux, Android e
iOS. A pergunta é se vale a pena um app desktop nativo para os
computadores do escritório e da doca.

### Vantagens em relação ao PWA instalado

- **Impressoras locais:** as impressoras de rede (ZPL, porta 9100) já são
  gerenciadas pelo servidor (`printer.register`). O que o PWA em geral não consegue
  é enviar ZPL bruto para uma impressora USB conectada a esse computador (depende
  do navegador e do driver); o app nativo consegue, com um comando próprio.
- **Leitores por porta serial:** os leitores em modo teclado já funcionam no
  PWA. Os de porta serial (ou balanças) só são lidos no Chrome e no Edge com
  Web Serial (não no Firefox nem no Safari) e a pessoa precisa dar permissão à
  porta; no app nativo são lidos com o crate `serialport` nas três
  plataformas.
- **Inicialização com o sistema:** o app abre sozinho ao iniciar a sessão (já está
  na configuração mínima, plugin autostart). Com o PWA é possível no Chrome
  e no Edge, configurando à mão em cada equipamento ou por política do
  administrador; não no Safari nem no Firefox.
- **Uma única janela**, ícone próprio na barra e sem a barra do navegador.
- Tamanho pequeno: o Tauri usa o navegador do sistema (WebView2, WKWebView,
  WebKitGTK), então o instalador pesa poucos MB; o Electron empacota o seu próprio
  Chromium e pesa dezenas de vezes mais.

### Custos

- **Assinatura de código.** Sem assinatura, o Windows mostra o SmartScreen e o macOS bloqueia
  o app. Apple Developer Program: 99 USD por ano (assinatura e notarização).
  Windows: certificado de assinatura de código de uma autoridade (centenas de USD por
  ano) ou o serviço de assinatura da Microsoft no Azure (mensalidade baixa;
  conferir o preço e os requisitos vigentes). O Linux não exige.
  As chaves vão como segredos do CI, nunca no repositório.
- **Atualizações.** A interface se atualiza sozinha porque vem do servidor.
  Só a casca nativa precisa ser atualizada, e quase nunca; se o
  atualizador do Tauri for adicionado, ele exige a sua própria chave de assinatura e um lugar onde
  publicar as versões (encaixa com `UPDATE_CHECK_URL`).
- **Compilação por plataforma.** Cada instalador é montado no seu sistema (três
  máquinas de CI); o macOS não pode ser compilado a partir do Linux.
- **Diferenças de navegador.** WebKitGTK no Linux e WKWebView no macOS não são
  Chrome: é preciso testar o PWA neles (o Playwright já testa WebKit).
- **Segurança.** Uma página do servidor com acesso a funções nativas amplia
  o que um XSS pode fazer. Por isso a configuração mínima não dá nenhuma
  permissão nativa às páginas do servidor; as pontes (impressora USB,
  porta serial) seriam adicionadas como comandos próprios, um por função, com
  permissão só para o endereço do servidor configurado e com uma lista de
  impressoras e portas escolhida no próprio computador, nunca pela página.

### Decisão

- Oferecer o app desktop como **opcional**, para postos fixos (escritório,
  doca, embalagem). O PWA continua sendo o caminho principal e o único em
  celulares e coletores.
- O invólucro carrega o PWA a partir do servidor de cada instalação (não é
  empacotada uma cópia), para que a interface e o servidor sempre tenham a mesma
  versão e a sessão (cookie `SameSite=Strict`) funcione sem mudanças.
- Configuração mínima em `apps/desktop` (sem `package.json`, para não mexer no
  lockfile do pnpm). Não foi compilado aqui: a máquina não tem GTK nem WebKitGTK;
  `cargo check` para em `gdk-sys` procurando `gdk-3.0`. Os passos para
  compilá-lo estão em `apps/desktop/README.md`.
- Antes de distribuí-lo: trocar o identificador provisório por um de
  domínio próprio, obter a assinatura do Windows e do macOS, e adicionar um job
  de CI por plataforma.
- As pontes de impressora USB e porta serial ficam como próximo passo, quando
  um piloto real as pedir.
