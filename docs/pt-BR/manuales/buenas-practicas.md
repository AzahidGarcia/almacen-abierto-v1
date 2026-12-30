<!-- fuente: docs/manuales/buenas-practicas.md f0c74d0c4e71 -->
# Boas práticas para fazer mudanças sem quebrar a operação

[Español](../../manuales/buenas-practicas.md) · [English](../../en/manuales/buenas-practicas.md) · [简体中文](../../zh-CN/manuales/buenas-practicas.md) · [日本語](../../ja/manuales/buenas-practicas.md) · **Português** · [Deutsch](../../de/manuales/buenas-practicas.md)

## Em uma tela

- **O que é:** como fazer uma mudança (configuração, regra, fluxo, comando) sem quebrar a operação: caminho desenvolvimento → testes → produção, simulação, versões e reversão, quem aprova, janelas de mudança e como nomear comandos, configurações e códigos.
- **Vá direto para:** [1. A regra de ouro](#1-a-regra-de-ouro) · [2. O caminho de uma mudança](#2-o-caminho-de-uma-mudança-desenvolvimento--testes--produção) · [5. Versão e reversão](#5-versão-e-reversão) · [9. Resumo](#9-resumo) · [15. Lista de verificação](#15-lista-de-verificação-antes-de-subir-uma-mudança)

O almacen-abierto foi feito para se adaptar: configurações por armazém, regras
próprias, telas RF com variantes, campos personalizados, comandos próprios
na camada local. Tudo isso é poder, e o poder mal usado para um armazém no
meio da manhã. Este manual diz como fazer uma mudança de forma que, se der errado,
isso apareça em testes e não no galpão, e como nomear as coisas para que daqui a
um ano outra pessoa entenda o que cada uma faz.

- **Parte 1, para todos:** o caminho de uma mudança, simulação, reversão,
  quem aprova, quando se muda e como se avisa o galpão.
- **Parte 2, convenções de nomes:** as que o código de fato segue
  (comandos, consultas, configurações, eventos, regras, fluxos, códigos de
  endereços e itens, campos personalizados).
- **Parte 3, o que não fazer** e a **lista de verificação** antes de subir uma
  mudança.

Relacionados: [ambientes](ambientes.md) (como levar a configuração de um
ambiente para outro), [aparência e temas](temas.md), o
[manual de administração](administracion/estandar.md) e as
[receitas do manual técnico](tecnico/estandar.md#17-receitas-como-adicionar-coisas).

---

# Parte 1 · Para todos

## 1. A regra de ouro

> **Nada é mudado pela primeira vez na produção.** Toda mudança é testada em
> outro ambiente, simulada com dados parecidos com os reais, tem uma
> forma conhecida de voltar atrás e alguém diferente de quem a fez a revisa.

Uma mudança que parece pequena (uma configuração de tolerância, um passo oculto no
coletor) se multiplica por cada operador e cada escaneamento do dia. Por isso o
sistema já traz travas: cada mudança de configuração é um comando auditado,
com histórico e reversão; as regras próprias são simuladas antes de serem ativadas; as
variantes de tela são validadas antes de serem salvas. Este manual explica como
usá-las em ordem.

## 2. O caminho de uma mudança: desenvolvimento → testes → produção

A ordem é a do [manual de ambientes](ambientes.md#3-o-fluxo-típico):
**desenvolvimento** (onde se programa ou se monta a mudança com dados de demonstração),
**testes** (onde a supervisão a revisa com uma cópia anonimizada da
produção) e **produção** (operação real). Uma mudança só de
configuração (uma configuração, uma regra, uma variante de tela) pode nascer
direto em testes; uma de código sempre começa em desenvolvimento.

```mermaid
flowchart LR
    I(["Ideia ou problema<br/>no galpão"]) --> D["Desenvolvimento<br/>a mudança é montada"]
    D --> E["Simulação (dryRun)<br/>e testes automáticos"]
    E --> P["Testes<br/>a supervisão a usa com<br/>dados parecidos com os reais"]
    P --> R{"Alguém diferente<br/>a aprovou?"}
    R -- "não" --> D
    R -- "sim" --> V["Janela de mudança<br/>e aviso ao galpão"]
    V --> X["Produção<br/>comparar → aplicar"]
    X --> O{"Primeiro turno<br/>sem problemas?"}
    O -- "sim" --> F(["Fechar a mudança"])
    O -- "não" --> B["Reverter<br/>(seção 5)"]
    B --> D
```

Em palavras:

1. **Escreva o que você quer alcançar e como vai saber que funcionou.** "Que ninguém
   enderece químicos acima de alimentos; dá para ver porque o coletor
   bloqueia com uma mensagem clara."
2. **Monte em desenvolvimento ou em testes**, nunca na produção.
3. **Simule e teste** (seção 4).
4. **Peça revisão** a alguém diferente (seção 6).
5. **Leve à produção** na janela combinada (seção 7) com o pacote
   de configuração: comparar, revisar o relatório, aplicar
   ([ambientes, 3.1](ambientes.md#31-como-uma-mudança-é-levada-de-testes-para-a-produção)).
6. **Avise o galpão** antes e acompanhe o primeiro turno (seção 8).
7. **Se algo falhar, reverta** primeiro e investigue depois (seção 5).

## 3. Mudanças pequenas, uma de cada vez

- **Uma mudança, um propósito.** Não misture "aumentar a tolerância de
  recebimento a mais" com "ocultar o passo de lote": se algo der errado, você não saberá
  qual foi.
- **Do nível menor para o maior.** A configuração é multinível
  (organização, armazém, zona, tipo de endereço, endereço; classe, família,
  item). Teste a mudança em um armazém ou uma zona antes de aplicá-la para
  toda a organização.
- **Regra própria nova: primeiro em "só avisar".** Uma regra que avisa
  (`warn`) não detém ninguém; quando você vir no log dela que ela avisa o que
  deve e nada mais, mude-a para bloquear (`block`).
- **Poucas coisas por pacote.** Um pacote de configuração com três mudanças é
  revisado em minutos; um com trezentas ninguém revisa de verdade.

## 4. Sempre com simulação e com teste

**Simulação (`dryRun`).** Qualquer comando pode ser rodado "a seco": faz tudo
(valida, aplica regras, movimenta estoque dentro da transação) e no final
desfaz. O que você vê é exatamente o que aconteceria, sem deixar nada gravado
([manual técnico, 4.3](tecnico/estandar.md#43-simulação-dryrun)). Use assim:

| O que você muda | Como simular |
|---|---|
| Uma configuração | Rode em simulação os comandos que a usam (por exemplo, um recebimento com recebimento a mais) em testes |
| Uma regra própria | **Simular** na tela Regras próprias (`rule.simulate`) contra um caso montado ou contra as últimas movimentações ([administração, 9.4](administracion/estandar.md#94-simular)) |
| Uma variante de tela RF | **Validar** antes de **Salvar** ([administração, 12.2](administracion/estandar.md#122-telas-rf-sem-quebrar-o-fluxo)) e percorrer o fluxo em testes com um coletor ou um celular |
| Um pacote de configuração | `pnpm entorno:comparar`: simula cada mudança contra o destino e o que falharia sai como conflito ([ambientes, 9](ambientes.md#9-comandos)) |
| Uma carga em massa | A importação valida linha por linha em simulação antes de aplicar ([migração](../migracion.md)) |
| Código (comando, extensão, regra em código) | Testes automáticos do servidor e CI em verde ([manual técnico, 14](tecnico/estandar.md#14-testes)) |
| Aparência (tema) | `pnpm tema:validar` e revisar em testes ([temas](temas.md)) |

**Teste com casos reais, incluindo as exceções.** Não basta o
caminho feliz: teste a falta, o endereço cheio, o lote errado, a
quantidade parcial, o usuário sem permissão. Se a mudança mexe no coletor, faça
o teste com o coletor real do armazém, não só no computador.

## 5. Versão e reversão

Antes de mudar algo, tenha claro como se volta atrás. O sistema já guarda a
história de quase tudo; esta é a forma de reverter cada coisa:

| O que você mudou | Como reverter | Onde está explicado |
|---|---|---|
| Uma configuração | `setting.revert` com o número da mudança (volta o valor anterior ou volta a herdar) | [administração, 7.4](administracion/estandar.md#74-histórico-e-volta-a-um-valor-anterior) |
| Uma regra própria | Pausá-la (`rule.set_status`) ou voltá-la à versão anterior (`rule.revert`) | [administração, 9.6](administracion/estandar.md#96-ativar-mudar-voltar-pausar) |
| Uma variante de tela RF | É a configuração `ui.rf_variants`: é revertida com `setting.revert` como qualquer configuração | [administração, 12.2](administracion/estandar.md#122-telas-rf-sem-quebrar-o-fluxo) |
| Uma carga em massa | `import.revert` do lote | [migração](../migracion.md) |
| Uma movimentação registrada errada | `movement.correct` (correção ligada à original, não conta como perda) | [manual técnico, 6.4](tecnico/estandar.md#64-movimentações-imutáveis-e-saldo) |
| Um pacote de configuração | Aplicar o pacote anterior (guarde-os com data ou no git) | [ambientes, 16](ambientes.md#16-cicd-sugerido) |
| Uma visão salva de tabela | Arquivá-la (`view_pref.archive`) | [manual técnico, 13.2.1](tecnico/estandar.md#1321-visões-personalizadas-das-tabelas) |
| Código ou versão do sistema | Voltar à imagem ou ao commit anterior e reiniciar; as migrações nunca são editadas, então uma versão antiga não "desmigra": por isso cada migração deve ser compatível com versões anteriores | [manual técnico, 17.5](tecnico/estandar.md#175-uma-migração) e [OPERACION.md, 4](../OPERACION.md#4-atualizar) |

Se a sua versão traz o **editor de fluxos**, cada fluxo publicado tem suas
versões (`view.flow_versions`) e é revertido com `flow.rollback`; antes de
publicar, `flow.validate` diz se a mudança entra em conflito ou deixa o fluxo incompleto.

```mermaid
flowchart TD
    A(["Algo deu errado<br/>depois de uma mudança"]) --> B["1. Conter o dano:<br/>pausar a regra ou reverter a configuração"]
    B --> C["2. Avisar o galpão e quem aprovou"]
    C --> D["3. Revisar auditoria e log<br/>(o que aconteceu, desde quando, com quem)"]
    D --> E{"Houve movimentações<br/>erradas?"}
    E -- "sim" --> F["Corrigir com movement.correct<br/>(nunca apagar)"]
    E -- "não" --> G["4. Reproduzir em testes"]
    F --> G
    G --> H(["5. Corrigir e recomeçar<br/>o caminho"])
```

Primeiro se reverte e depois se investiga. Um armazém parado custa mais que
uma hora sem a mudança nova.

## 6. Quem aprova

Quem faz uma mudança não deve ser quem a aprova. O sistema já exige isso no
que é sensível (ninguém aprova o que pediu; a ativação de regras pode pedir
aprovação com `rules.activation_requires_approval`), e convém tornar isso
costume em todo o resto:

| Tipo de mudança | Quem propõe | Quem aprova | Quem aplica na produção |
|---|---|---|---|
| Configuração de um armazém ou uma zona | Supervisão do armazém | Chefia do armazém | Administração |
| Configuração de toda a organização | Administração | Chefia de operações | Administração |
| Regra própria nova ou que bloqueia | Supervisão ou administração | Chefia de operações (e qualidade, se mexer com lotes, validade ou controlados) | Administração |
| Variante de tela RF | Supervisão | Chefia do armazém, depois de testá-la com operadores | Administração |
| Perfis, permissões, MFA | Administração | Outra pessoa da administração ou diretoria | Administração |
| Código, extensões, migrações | Quem programa | Outra pessoa que programe (revisão da mudança) e operações para o efeito no galpão | Equipe técnica, com o CI em verde |

Os nomes dos cargos são exemplos: o importante é que sempre haja
duas pessoas e que fique escrito quem aprovou.

## 7. Janelas de mudança

- **Mude quando o armazém estiver tranquilo:** fora do turno ou na hora de
  menos carga. Nunca no pico (saída de expedições, fechamento do mês, inventário
  geral, alta temporada).
- **Congele mudanças** na alta temporada e durante um inventário geral; só
  entram correções urgentes, com a mesma revisão.
- **Deixe tempo para reverter** dentro da janela: se a janela é de uma
  hora, a mudança deve estar aplicada e revisada em 30 minutos.
- **24/7:** se não houver hora morta, aplique por armazém ou por zona, um
  de cada vez, começando pelo de menor volume.
- **Backup logo antes.** Em mudanças grandes (uma versão nova, uma
  migração, um pacote grande), confirme que o último backup externo
  existe e pode ser lido ([OPERACION.md, 2.3](../OPERACION.md#23-verificar-o-backup-externo-todo-mês)).

## 8. Comunicar ao galpão

Uma mudança que o operador não esperava parece uma falha, mesmo que esteja
bem feita.

- **Antes:** um aviso curto, nas palavras do galpão: o que muda, a partir de quando,
  o que ele vai ver de diferente no coletor e o que fazer se algo estranho acontecer. "A partir
  de segunda, se você escanear um químico para endereçá-lo acima de alimentos, o
  coletor vai dizer que não e sugerir outro endereço."
- **No início do turno:** cinco minutos com a equipe, com o coletor na
  mão.
- **O primeiro turno:** alguém que conheça a mudança no galpão, atento a dúvidas.
- **Depois:** pergunte ao galpão como foi e revise o log da regra
  ou as mensagens de erro do dia.
- **Um canal para relatar:** que todos saibam a quem dizer "isto não me deixa
  trabalhar", e que essa pessoa possa reverter a mudança.

---

# Parte 2 · Convenções de nomes

Um bom nome evita conflitos com o que uma versão nova do sistema trouxer,
permite agrupar permissões e faz a auditoria se ler sozinha. Estas são as
convenções que **o código já segue** (revisadas em `core/registry.ts`,
`modules/` e suas validações); onde o sistema valida o formato, isso é dito.

## 9. Resumo

| O quê | Forma | Exemplos (do código, exceto os marcados) | O sistema valida? |
|---|---|---|---|
| Comando | `dominio.accion`, inglês, minúsculas, sublinhado | `inventory.move`, `receipt.receive_line`, `lpn.build`, `pick.confirm` | Nome único (o registro não deixa repetir); o formato é convenção |
| Comando da camada local ou de um plugin | `<prefijo>_<dominio>.<accion>` | `acme_camera.excursion_hold` (exemplo) | Convenção |
| Consulta | `view.<cosa>` | `view.items`, `view.load`, `view.setting_history` | Convenção |
| Configuração | `dominio.nombre` | `inbound.over_receipt_tolerance_pct`, `outbound.allocation_strategy`, `ui.rf_variants` | Chave única; o formato é convenção |
| Evento da outbox | `dominio.hecho` (particípio) | `inventory.moved`, `asn.created`, `approval.requested` | Convenção |
| Permissão | O nome do comando; curinga por domínio | `inventory.move`, `inventory.*` | Sim, pelo nome |
| Perfil | minúsculas, números, hífen e sublinhado | `operator`, `admin` | Sim: `^[a-z0-9_-]+$` |
| Regra própria | Código curto em maiúsculas com hífen | `ALIM-SEC`, `AJ-GRANDE` | Sim: 2 a 60 entre letras, números, ponto, hífen ou sublinhado |
| Fluxo RF | `snake_case` em inglês | `move`, `pick_cluster`, `receive_pallet` | Único; uma variante só pode apontar para um fluxo que existe |
| Campo personalizado | `snake_case` que começa com letra | `alta_cofepris`, `centro_costos`, `controlado_receta` | Sim: `^[a-z][a-z0-9_]{0,39}$` |
| Visão salva de tabela | Nome em espanhol; a chave da tabela é a tela que coloca | "Por caducar esta semana" (vencendo esta semana; exemplo) | Nome de 1 a 60 caracteres |
| Endereço | Partes de largura fixa separadas por hífen | `A-01-01-01` | Sim: letras, números, `. _ / -`, até 64 |
| Item (SKU) | Prefixo de família e nome curto | `REF-BALATA-D`, `REF-FILTRO-AC` | Sim: letras, números, `. _ / -`, até 64; único por depositante |
| Migração | `NNN_nombre.sql` com o número seguinte | `190_equipos.sql`, `200_mover_rapido.sql` | São aplicadas em ordem |

## 10. Comandos

```mermaid
flowchart LR
    A(["Preciso que o sistema<br/>faça algo novo"]) --> B{"Já existe um comando<br/>que quase faz isso?"}
    B -- "sim" --> C["Estenda-o na camada local:<br/>r.extend('inventory.adjust', …)<br/>(não copie o comando)"]
    B -- "não" --> D["Comando novo:<br/>dominio.accion"]
    D --> E{"Vai no núcleo<br/>ou é seu?"}
    E -- "núcleo (contribuição)" --> F["Domínio existente<br/>inventory, receipt, pick…"]
    E -- "seu" --> G["Prefixo próprio:<br/>acme_camera.excursion_hold"]
```

- **`dominio` é um substantivo no singular** do processo: `inventory`,
  `receipt`, `putaway`, `pick`, `pack`, `load`, `lpn`, `location`, `item`,
  `rule`, `setting`, `device`. Se forem duas palavras, com sublinhado:
  `item_family`, `storage_group`, `custom_field`.
- **`accion` é um verbo**, às vezes com complemento: `create`, `update`,
  `archive`, `move`, `confirm`, `close`, `reopen`, `cancel`, `release`,
  `receive_line`, `report_full`. Os verbos que se repetem no código e
  convém reutilizar:
  - `create`, `update`, `archive` (**nunca** `delete`: o sistema não apaga,
    arquiva).
  - `*_set` e `*_clear` para definir e remover uma configuração
    (`billing.rate_set`, `replenish.rule_set`, `setting.clear`).
  - `open` e `close` (e `reopen`) para o que tem um ciclo: recebimentos,
    caixas, cargas, LPN.
  - `confirm` para o passo do galpão que é concluído (`pick.confirm`,
    `putaway.confirm`).
  - `revert` para voltar uma versão (`setting.revert`, `rule.revert`,
    `import.revert`) e `correct` para corrigir registros (`movement.correct`).
- **Em inglês e em minúsculas**, como todos os existentes. Os textos que
  as pessoas veem (a `description`, as mensagens de erro, os títulos do
  coletor) vão em espanhol.
- **O domínio decide onde a permissão aparece.** A tela de perfis agrupa
  as permissões pela parte antes do ponto (`PROCESS_GROUPS` em
  `modules/admin.ts`): `inventory.*` cai em Estoque, `pick.*` em Saídas.
  Um domínio que não está nessa lista aparece como "Outros (domínio)". Se
  você contribuir com um domínio novo para o núcleo, adicione-o à lista.
- **Camada local ou plugin: com prefixo próprio.** Um comando seu usa como
  domínio `<prefijo>_<dominio>`, onde o prefixo é curto e é seu (o da sua
  empresa ou do seu plugin): `acme_camera.excursion_hold`,
  `acme_quality.release_lot`. Assim ele nunca entra em conflito com um comando que o núcleo
  adicionar depois (o registro se recusa a iniciar se dois comandos tiverem o mesmo
  nome) e na tela de perfis aparece como "Outros (acme_camera)", que diz
  de quem é. Um plugin que é um módulo completo pode usar seu próprio
  nome como domínio, como faz `ai.*`.
- **Não copie um comando para mudá-lo:** estenda-o com `before`, `after` ou
  `replace` em `src/local/index.ts`. As validações do núcleo (esquema,
  permissões, saldos, auditoria) continuam ativas e no log aparece que
  a sua camada rodou ([manual técnico, 3.3](tecnico/estandar.md#33-camadas-core-plugin-e-local)).
- **Toda descrição em linguagem clara.** `pnpm docs:check` falha se um
  comando, consulta ou configuração não tiver descrição, porque é dali que sai sua
  página de referência.

## 11. Consultas, configurações e eventos

**Consultas: `view.<cosa>`.** No plural quando devolve uma lista
(`view.items`, `view.loads`, `view.devices`) e no singular quando devolve um
(`view.load`, `view.lpn`, `view.asn`). Uma consulta nunca muda dados; se
você precisa mudar algo, é um comando. Suas consultas locais:
`view.acme_<cosa>`.

**Configurações: `dominio.nombre`.** O domínio é o processo (`inbound`,
`outbound`, `inventory`, `count`, `yard`, `load`, `devices`, `security`,
`ui`), e o nome diz o que controla. Padrões que o código já usa:

| Padrão | Para quê | Exemplos reais |
|---|---|---|
| Sufixo de unidade | Que o número diga em que unidade está | `_pct` (`inbound.over_receipt_tolerance_pct`), `_days`, `_hours`, `_minutes`, `_seconds`, `_kg`, `_cm`, `_units`, `_value` |
| `allow_`, `require_`, `enforce_` | Sim ou não | `outbound.allow_substitution`, `load.require_seal`, `location.enforce_storage_groups` |
| `_action` | O que fazer diante de uma exceção | `inbound.over_receipt_action`, `outbound.shortage_action` |
| `_strategy`, `_rule`, `_policy` | Como escolher | `outbound.allocation_strategy`, `load.capacity_rule`, `inbound.appointment_policy` |

Escolha com cuidado em quais níveis ela pode ser definida (`scopes`): depois que as
pessoas a definem em um nível, removê-lo depois obriga a mover seus valores. Suas
configurações locais: `acme_<dominio>.nombre`.

**Eventos da outbox: `dominio.hecho`**, com o verbo no particípio
(`inventory.moved`, `asn.created`, `count.triggered`). Um evento conta algo
que já aconteceu; os sistemas externos (webhooks) dependem do nome e dos
campos dele, então **não são renomeados**: se o significado mudar, cria-se um
novo e ele é anunciado ([eventos](../../referencia/eventos.md)).

## 12. Regras próprias, fluxos, variantes e campos

- **Regras próprias:** código curto em maiúsculas que diga o processo e a
  intenção (`ALIM-SEC` e `AJ-GRANDE` vêm dos testes; `REC-TEMP-FRIO`
  seria um para receber refrigerados); o nome longo e a
  descrição em espanhol dizem o porquê. O código não é reutilizado para outra
  regra: se a intenção muda, é outra regra.
- **Fluxos RF:** `id` em `snake_case` e em inglês, como os existentes
  (`move`, `pick_cluster`, `receive_pallet`); o título que o operador vê,
  em espanhol. Para adaptar um fluxo do seu armazém não crie outro: faça uma
  **variante** (`ui.rf_variants`) que aponte para o `id` do fluxo; o sistema
  recusa a que oculta um dado obrigatório sem valor ou inventa um campo.
  Coloque no título da variante o que a distingue ("Surtir (solo escaneo)", isto é, separar só com escaneamento).
- **Fluxos do editor de fluxos** (se a sua versão o traz): o `flowId` segue a mesma
  forma que os fluxos RF; salve rascunhos com um nome que diga a
  mudança e publique só o que passou em `flow.validate`.
- **Campos personalizados:** o código em `snake_case`, no idioma do
  armazém, começando com letra (`alta_cofepris`, `centro_costos`);
  o rótulo em espanhol natural. O código é o que a importação, a
  API e os relatórios usam: não o mude depois; se já não servir, arquive-o
  (`custom_field.archive`) e crie outro.
- **Visões salvas de tabelas:** o nome que as pessoas veem, em espanhol
  ("Por caducar esta semana"); a de perfil deve dizer isso ("Supervisión: por
  caducar").
- **Perfis:** código curto em minúsculas (por exemplo, `supervisor_frio`) e
  nome em espanhol.

## 13. Códigos de endereços e itens

Os códigos são o que se escaneia e o que fica na auditoria: são para
sempre.

**Endereços.**

- Partes de **largura fixa com zeros à esquerda**, do maior para o menor,
  separadas por hífen: zona ou corredor, porta-palete, nível, posição (`A-01-01-01`).
  Com largura fixa eles se ordenam bem e a serpentina da geração por faixas
  sai em ordem ([administração, 2.5](administracion/estandar.md#25-endereços-por-intervalos-máscara-e-serpentina)).
- Sem espaços nem acentos; o sistema aceita letras, números, ponto, sublinhado,
  barra e hífen, até 64 caracteres. Maiúsculas sempre, para que
  a etiqueta e o que é digitado à mão coincidam.
- O código não carrega significado que possa mudar (o depositante, o tipo de
  produto, a temperatura): isso são atributos do endereço, que são
  alterados sem mexer no código.
- Imprima a etiqueta com o mesmo código que está no sistema.

**Itens.**

- O SKU é único por depositante e não pode ser mudado depois de criado. Um
  prefixo curto de família ajuda a ler (`REF-BALATA-D`), mas não coloque no
  SKU dados que mudam (fornecedor, preço, endereço).
- Os códigos de barras do fornecedor não são o SKU: cadastre-os como
  códigos de barras do item (`item.barcode_add`), por unidade de medida.
- A **unidade base** (a menor que se conta, por exemplo `PZA`) é decidida
  ao criar o item e não muda; as caixas e paletes são unidades
  adicionais com seu fator ([administração, 3.3](administracion/estandar.md#33-embalagens-unidade-inner-caixa-e-palete-com-ti--hi)).

---

# Parte 3 · O que não fazer e lista de verificação

## 14. O que não fazer

| Não faça isto | Por quê | O que fazer no lugar |
|---|---|---|
| **Renomear um código com histórico** (endereço, SKU, regra, campo, evento) | Quebra a relação com etiquetas impressas, integrações, relatórios antigos e a auditoria. O sistema não deixa mudar o código de um endereço nem o SKU de um item | Crie o novo, mova o estoque com comandos (`inventory.move`), arquive o antigo |
| **Reutilizar um código** arquivado para outra coisa | A história do antigo e a do novo se misturam em relatórios e auditorias. O sistema impede isso: o código continua reservado mesmo arquivado | Use um código novo |
| **Mudar a unidade base com estoque** | Todos os saldos e movimentações estão nessa unidade; mudá-la mudaria o significado de cada número. O sistema não permite e a comparação de ambientes marca isso como conflito | Item novo com a unidade correta e transferência do estoque |
| **Mudar direto na produção** "porque é rápido" | Não há simulação, nem revisão, nem forma clara de reverter | O caminho da seção 2, mesmo que curto |
| **Editar uma migração já aplicada** | Os bancos que já a rodaram não a rodam de novo; ficam diferentes | Uma migração nova |
| **Escrever direto no banco** (`UPDATE`, `DELETE`) | Pula permissões, regras, saldos e auditoria; o usuário do app nem sequer tem `DELETE` | Um comando (ou um novo na camada local) |
| **Copiar um comando do núcleo** para mudar uma linha | Ao atualizar, sua cópia fica velha e deixa de receber correções | `r.extend` na camada local |
| **Usar `replace` quando `before` ou `after` bastam** | Uma substituição carrega toda a lógica do original | Valide em `before`, reaja em `after` |
| **Ligar as saídas em testes** para "ver o que acontece" | Um pedido de teste pode chegar ao ERP real ou a uma impressora da planta | Simuladores e webhooks de teste |
| **Ativar uma regra que bloqueia sem simulá-la** | Pode parar toda a separação em minutos | Simular, depois avisar (`warn`), depois bloquear |
| **Colocar muitas mudanças juntas** | Se algo falhar, não se sabe qual foi | Uma de cada vez |
| **Segredos no repositório ou em um pacote de configuração** | Ficam para sempre no histórico | Variáveis de ambiente; o pacote já os exclui |

## 15. Lista de verificação antes de subir uma mudança

Copie-a na solicitação de mudança e marque cada item.

**Para todos:**

- [ ] Está escrito o que muda, por que e como saberemos que funcionou.
- [ ] É uma única mudança (ou poucas, relacionadas).
- [ ] Foi montada em desenvolvimento ou em testes, não na produção.
- [ ] Foi simulada (simular, validar ou `dryRun`) e testada com casos de
      exceção, com o coletor real se mexer no galpão.
- [ ] Sei exatamente como reverter (seção 5) e testei isso em testes.
- [ ] Alguém diferente de quem a fez a revisou e aprovou.
- [ ] Há janela de mudança combinada, fora do pico, com tempo para reverter.
- [ ] O galpão sabe o que vai ver de diferente e a quem avisar.
- [ ] Os nomes novos seguem a Parte 2 e não reutilizam códigos antigos.
- [ ] Olhei a cor da barra antes de aplicar: é o ambiente certo.

**Além disso, se for código:**

- [ ] Comando novo com nome `dominio.accion` (com prefixo próprio se for da
      camada local), descrição em espanhol, permissão e teste negativo de
      permissões.
- [ ] Se movimenta estoque, passa por `applyMovement`; se lê uma regra
      ajustável, por `resolveSetting`.
- [ ] Migração nova (não editada), compatível com a versão anterior do
      código.
- [ ] `pnpm -r typecheck`, `pnpm lint` e os testes do servidor em verde.
- [ ] `pnpm docs:generate` rodado se mudou um comando, uma consulta ou uma
      configuração; `pnpm docs:check` e `pnpm docs:enlaces` em verde.
- [ ] O manual correspondente (usuário, administração ou técnico) traz o
      que é novo, na mesma mudança.
- [ ] CI em verde antes de juntar em `main`.

```mermaid
flowchart TD
    A(["Mudança pronta"]) --> B{"Lista para todos<br/>completa?"}
    B -- "não" --> X(["Ainda não sobe"])
    B -- "sim" --> C{"Inclui código?"}
    C -- "não" --> E["Pacote de configuração:<br/>comparar → revisar → aplicar"]
    C -- "sim" --> D{"Lista de código<br/>completa e CI verde?"}
    D -- "não" --> X
    D -- "sim" --> F["Juntar em main e implantar<br/>na janela"]
    E --> G(["Primeiro turno acompanhado"])
    F --> G
```
