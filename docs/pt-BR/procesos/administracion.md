<!-- fuente: docs/procesos/administracion.md 39981cfaa40c -->
# Administração sem programar: relatórios, perfis, campos próprios e operação sem rede

[Español](../../procesos/administracion.md) · [English](../../en/procesos/administracion.md) · [简体中文](../../zh-CN/procesos/administracion.md) · [日本語](../../ja/procesos/administracion.md) · **Português** · [Deutsch](../../de/procesos/administracion.md)

Bloco da segunda onda. Cobre o que um administrador ou supervisor precisa
configurar sem pedir nada a um programador, e o que acontece no galpão quando a
rede falha. Base: branch `fase-9` (commit 28560e6). Branch de trabalho: `ola2-admin`.

## 1. Por que importa (visto de uma implantação real)

Em uma implantação de WMS, as semanas que mais doem não são as de configurar
endereços, mas as de "falta um dado": o número de registro sanitário do
medicamento, a temporada do brinquedo, o número de peça do fabricante de uma
pastilha de freio, o centro de custo do pedido. Se cada dado novo exige uma
mudança de código, o sistema fica atrás da operação. O mesmo vale para
relatórios ("preciso do que vence em 30 dias por corredor, em Excel, toda
segunda-feira") e para perfis ("o supervisor da noite não deve aprovar ajustes").

Os WMS comerciais resolvem isso com campos genéricos (vários adicionam cinco
"campos livres" a LPN e palete, por exemplo), editores de relatórios e perfis
agrupados por processo. Aqui isso foi projetado do zero com a mesma intenção,
sem copiar telas nem textos de ninguém.

## 2. Catálogo de processos

### 2.1 Definir um campo personalizado
- **Quem**: administração (`custom_field.define`).
- **O que se configura**: entidade (item, endereço, depositante, parceiro,
  pedido, linha de pedido, ASN, recebimento, LPN), código estável, rótulo, tipo
  (texto com tamanho máximo, número com mínimo e máximo, data, lista de valores,
  sim/não), obrigatório, ajuda para quem digita, ordem.
- **Variantes**: campo obrigatório só para o que é novo; lista fechada de
  valores; campo que só é preenchido depois (por exemplo, a placa ao abrir o
  recebimento).
- **Exceções e o que o sistema faz**:
  - Quer-se mudar o tipo de um campo que já tem valores → é recusado, informando
    quantos valores existem; a saída é criar outro campo e arquivar o antigo.
  - Remove-se da lista um valor que já é usado por registros → é recusado e
    informa quantos.
  - Marca-se como obrigatório um campo novo com milhares de itens existentes →
    é aceito e avisa que passa a ser exigido a partir daquele momento (não
    bloqueia editar outras coisas dos registros antigos).
  - Lista com valores repetidos (por maiúsculas) → é recusada.
  - Arquiva-se um campo → deixa de ser pedido e exibido; os valores são
    mantidos e voltam se ele for definido de novo.

### 2.2 Informar valores
- **Quem**: quem faz o cadastro (supervisão, integrações, migração); correção
  avulsa pela supervisão (`custom_field.set_values`).
- **Onde**: no cadastro e na edição de cada entidade (`customFields`), no
  modelo de migração (`customFields.<codigo>`, `lines.customFields.<codigo>`),
  e avulso para o que não tem tela de edição (LPN, linha de pedido).
- **Exceções**:
  - Falta um obrigatório no cadastro → nada é criado (mesma transação).
  - Valor fora da lista ou da faixa, data impossível (30 de fevereiro), texto
    longo demais, "talvez" em um sim/não → mensagem com o valor e o que é
    permitido.
  - Código de campo escrito errado → é recusado com a lista de códigos válidos
    (evita dados que se perdem em silêncio).
  - Esvaziar um obrigatório na edição → é recusado.
  - Usuário de um depositante tenta mexer em um registro de outro depositante →
    fora do escopo.
  - Valor que chega do Excel como número de série de data ou "sí" → é
    convertido.

### 2.3 Montar, salvar, compartilhar e exportar um relatório
- **Quem**: a supervisão monta e compartilha (`report.save`); quem tiver
  `report.run` executa o que foi compartilhado com o seu perfil.
- **O que se configura**: fonte, colunas (incluindo campos personalizados),
  filtros, agrupamento e totais, ordem, nome, perfis com os quais é
  compartilhado; limites `report.max_rows` e `report.timeout_seconds`.
- **Exceções**:
  - Coluna, fonte ou operador que não está na lista permitida → é recusado ao
    simular e ao salvar (nunca chega ao banco).
  - Valor de filtro com aspas, `%` ou tentativas de injeção → vai como
    parâmetro e é buscado literalmente.
  - Somar ou tirar a média de uma coluna de texto → é recusado.
  - Ordenar por uma coluna que não está no relatório → isso é explicado.
  - Relatório enorme → é cortado no limite com o aviso "adicione filtros";
    consulta lenta → é cortada por tempo com o mesmo conselho.
  - Usuário limitado a um armazém ou a um depositante → o banco e o montador
    filtram; ele nunca vê linhas alheias, mesmo que o relatório compartilhado
    não tenha esse filtro.
  - Relatório não compartilhado com o meu perfil → não aparece nem executa.
  - Outro supervisor quer mudar o meu relatório → não pode; ele o salva como
    seu.
  - Texto que parece fórmula do Excel em um CSV → é antecedido por apóstrofo.

### 2.4 Manter perfis
- **Quem**: administração (e quem tiver `role.upsert`).
- **O que se configura**: código, nome, para que serve, permissões por processo
  ou uma a uma, curingas por processo (`pick.*`).
- **Exceções**:
  - O último administrador remove de si o perfil, retira-se `*` do perfil de
    administração ou ele é arquivado → toda a mudança é recusada.
  - Arquivar um perfil com usuários → é recusado com a lista de usuários.
  - Atribuir um perfil arquivado → é recusado.
  - Alguém que não é administrador tenta dar ou mudar o perfil de
    administração → é recusado.
  - Um comando novo de um plugin → aparece sozinho no catálogo com a sua
    descrição (ou em "Outros" se o seu prefixo não for de um processo
    conhecido).

### 2.5 Configurações por item-armazém
- **Caso**: o mesmo SKU é tratado de forma diferente conforme o armazém (FEFO
  no CD que abastece lojas, FIFO no depósito; validade mínima diferente por
  canal).
- **O que se configura**: qualquer configuração que já aceite item e armazém,
  no nível `item_warehouse`.
- **Exceções**: configuração que não aceita esse nível → é recusada; o armazém
  é tirado do endereço quando a regra só conhece o endereço; remover a
  configuração volta a herdar.
- **Item-depositante**: neste modelo, cada item pertence a um depositante
  (`item.owner_id`, único por depositante e SKU), então "item" já é
  "item-depositante". Não foi adicionado outro nível.

### 2.6 Separação sem rede
- **Caso real**: o sinal se perde em corredores de porta-palete metálico,
  câmaras frias ou no fundo do pátio.
- **Fluxo**: com rede, o coletor guarda os fluxos e a lista de tarefas; sem
  rede, continua mostrando-as (com aviso e hora da cópia), deixa pegar e
  confirmar, e enfileira cada comando com a sua chave de idempotência; quando a
  rede volta, envia a fila em ordem.
- **Exceções**:
  - A resposta do servidor se perde, mas o servidor aplicou → a fila reenvia
    com a mesma chave e o servidor devolve o resultado original (não duplica).
  - Outra pessoa pegou a tarefa enquanto não havia rede → `task_taken`; o
    coletor mostra "Conflito ao sincronizar" com o detalhe; o estoque não é
    movimentado.
  - Outra pessoa já concluiu a tarefa → `task_closed`, igual ao caso acima.
  - Uma tarefa com confirmação na fila → é ocultada da lista para não ser
    separada duas vezes.
  - O servidor recusa por outro motivo (saldo, endereço) → fica em Não enviados
    como erro, nunca se perde em silêncio.

## 3. Fontes públicas consultadas

Usadas só para entender práticas comuns; nada do seu texto, telas ou código
foi copiado.

1. Oracle WMS Cloud 25A, campos personalizados em LPN de entrada e saída e
   palete (cinco campos livres, uso em regras, API e exportação):
   https://docs.oracle.com/en/cloud/saas/readiness/logistics/25a/wms25a/25A-wms-wn-f36617.htm
2. NetSuite, permissões do Warehouse Management agrupadas por processo
   (entradas, estoque, saídas) com perfis de gerente e operador:
   https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_156520480478.html
3. Microsoft Dynamics 365, configuração de campos do app móvel de armazém
   (modo de captura, tipo de entrada):
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/configure-app-field-names-priorities-warehouse
4. Cleverence, recebimento sem rede: fila local, chave de idempotência por
   transação, regras determinísticas de conflito e pré-carga de dados:
   https://www.cleverence.com/articles/business-blogs/offline-warehouse-receiving-4837/
5. OWASP, injeção de fórmulas em CSV (caracteres que a disparam e mitigação):
   https://community.owasp.org/attacks/CSV_Injection
6. AWS Prescriptive Guidance, recomendações de segurança por linhas (RLS) em
   PostgreSQL multi-inquilino:
   https://docs.aws.amazon.com/prescriptive-guidance/latest/saas-multitenant-managed-postgresql/rls.html

## 4. Matriz de lacunas

Estado contra `fase-9` (antes) e contra esta branch (depois). Testes em
`apps/server/test/administracion.test.ts`, salvo indicação em contrário.

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Definir campos por entidade (9 entidades, 5 tipos) | falta | cumpre | `custom_field.define`; teste "define campos de cada tipo…" |
| Obrigatório no cadastro (não cria nada se faltar) | falta | cumpre | mesmo teste |
| Valor fora da lista / faixa / data / sim-não / código escrito errado | falta | cumpre | "rechaza valores fuera de la lista…" |
| Edição parcial, esvaziar opcional, não esvaziar obrigatório, auditoria | parcial (`attributes` livre, sem validar) | cumpre | "en edición solo cambia lo que viene…" |
| Campos em endereço, parceiro, pedido, linhas, ASN, recebimento | falta | cumpre | "ubicación, dueño, socio, pedido…" |
| Captura avulsa (LPN) e isolamento por depositante | falta | cumpre | "captura valores sueltos de un LPN…" (RLS `owner_isolation`) |
| Mudança de tipo / remover valor em uso / arquivar | falta | cumpre | "no deja romper datos guardados…" |
| Campos no modelo de migração e importação | falta | cumpre | "la plantilla de migración trae una columna por campo…"; `/api/import/template` |
| Campos nos formulários de cadastro e edição | falta | cumpre | `components/CustomFields.tsx` em `SchemaForm`; tela `/campos` |
| Acesso das regras aos campos | falta | cumpre | `wms.custom_values()`, `getCustomValues()`, `getCustomValuesMany()` |
| Relatórios: fontes, colunas, filtros, ordem | falta (só KPIs fixos) | cumpre | "arma un reporte de inventario…" |
| Relatórios: agrupar e totalizar | falta | cumpre | "agrupa y totaliza…" |
| Relatórios: lista permitida / injeção / `%` literal | falta | cumpre | "solo acepta columnas y operadores…" |
| Relatórios: escopo por depositante e armazém, limite de linhas | falta | cumpre | "respeta el alcance por dueño y por almacén…" |
| Relatórios: salvar, compartilhar com perfil, mudanças alheias, arquivar | falta | cumpre | "guarda, comparte con un rol…" |
| Exportar XLSX e CSV (com proteção de fórmulas) | parcial (CSV de tabelas no navegador) | cumpre | "exporta a XLSX y a CSV por HTTP…"; `/api/reports/export` |
| Limite de tempo do relatório | parcial (20 s geral) | cumpre | `report.timeout_seconds` (sem teste automático: ver pendências) |
| Perfis: catálogo por processo com descrição | falta | cumpre | "el catálogo agrupa los permisos…" (todo comando aparece) |
| Perfis: copiar, editar, usuários por perfil, arquivar | parcial (`role.upsert` por API) | cumpre | "copia un rol, lo edita…"; tela `/roles` |
| Não deixar a organização sem administrador | falta | cumpre | "nunca deja a la organización sin administrador" |
| Configurações item-armazém | falta | cumpre | "el mismo artículo usa FEFO en un almacén y FIFO en otro" |
| Configurações item-depositante | cumpre (o item é de um depositante) | cumpre | modelo de dados `item.owner_id` |
| Sem rede: fila com idempotência | cumpre (fila) / falta (tarefas sem rede) | cumpre | `lib/offline.ts`; "el mismo comando reenviado con su llave…" |
| Sem rede: cópia de tarefas e fluxos | falta | cumpre | `cachedQuery`, `useCachedQuery`; `apps/e2e/tests/sin-red.spec.ts` |
| Sem rede: conflito visível | parcial (falha genérica em Não enviados) | cumpre | `reason` task_taken/task_closed; banner no RF; "si otra persona tomó la tarea…" |
| Teste e2e cortando a rede | falta | escrito (não executado aqui) | `apps/e2e/tests/sin-red.spec.ts` |

## 5. Decisões de design

- **Valores em tabela própria** (`custom_field_value`) e não em `attributes`:
  só item e endereço têm `attributes`, e ali vivem chaves do núcleo
  (`abc_class`, `fixed_location`); não é preciso alterar nove tabelas que
  outros blocos também mudam; cada valor guarda quem e quando; é isolado por
  depositante no banco. Custo: uma leitura extra por registro (nos relatórios,
  um `LATERAL` por entidade usada).
- **Relatórios sem SQL do usuário**: cada fonte é um `FROM` fixo com colunas
  fixas; os campos personalizados entram com o seu código como parâmetro. A
  consulta é montada com `unsafe` só com texto da lista permitida e valores `$n`.
- **Montar na hora exige `report.save`**: quem só executa relatórios não pode
  explorar fontes completas, só o que foi compartilhado com ele.
- **O último administrador** é verificado depois da mudança, dentro da mesma
  transação: se ficar em zero, tudo é revertido.

## 6. Pendente (dito com honestidade)

- **O teste e2e sem rede não foi executado aqui**: esta máquina não tem
  navegadores. Ele foi escrito para o CI (Chromium, Firefox, WebKit, celular e
  tablet) e foi validado que o Playwright o lista; a lógica de servidor que o
  sustenta está testada.
- **LPN obrigatório no cadastro**: os LPN são criados implicitamente ao receber
  ou transferir; um campo obrigatório de LPN não é exigido ali (só é informado
  com `custom_field.set_values`). Quando o bloco "lpn" adicionar o seu comando
  de cadastro, basta `customFields: customFieldsInput('lpn')` e
  `saveCustomFields(...)`.
- **Itens criados na hora no recebimento às cegas** não exigem campos
  obrigatórios.
- **Campos no coletor RF**: não foi adicionado um passo para informar campos
  personalizados nos fluxos do galpão (por exemplo, a placa ao abrir o
  recebimento).
- **Relatórios agendados** (enviar o Excel toda segunda-feira por e-mail): não
  foi feito; exige o canal de e-mail e a fila de trabalhos.
- **O limite de tempo do relatório** não tem teste automático (forçar uma
  consulta lenta no CI é frágil).
- **Sem rede, a cópia de tarefas** é a última vista com rede; uma tarefa nova
  liberada enquanto não há sinal não aparece até reconectar.
- **Falta sem rede** (`pick.short`) continua precisando de rede: pede uma
  contagem e busca outro endereço no servidor.
