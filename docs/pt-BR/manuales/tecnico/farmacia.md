<!-- fuente: docs/manuales/tecnico/farmacia.md c6a83d58abfa -->
# Manual técnico por nicho · Farmácia (CD farmacêutico)

[Español](../../../manuales/tecnico/farmacia.md) · [English](../../../en/manuales/tecnico/farmacia.md) · [简体中文](../../../zh-CN/manuales/tecnico/farmacia.md) · [日本語](../../../ja/manuales/tecnico/farmacia.md) · **Português** · [Deutsch](../../../de/manuales/tecnico/farmacia.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

Como o almacen-abierto se adapta a um centro de distribuição de medicamentos:
o que foi configurado sem mexer no código, o que seria preciso programar e como carregar e
testar o cenário. Leia primeiro o [manual técnico padrão](estandar.md);
aqui vai só o que é próprio do nicho. O processo de negócio, a regulação e as
fontes estão em [docs/procesos/nichos.md, seção 3.4](../../../procesos/nichos.md#34-farmacia-y-dispositivos-médicos-distribuidor-o-cedis-de-cadena).

A marca **Botica Alameda** e todos os dados (clientes, lotes, quantidades)
são fictícios. Os produtos são reais (marca e apresentação públicas, com a
fonte em `src/demo/nichos/productos.ts`); os códigos de barras não são os
reais. Nada disto é assessoria regulatória.

| Recebimento com quarentena | Estoque na gaiola de controlados |
|---|---|
| ![Recebimento no CD farmacêutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | ![Estoque de farmácia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true) |

## 1. O que o nicho pede e como o sistema atende

| Necessidade | Como é atendida | Tipo |
|---|---|---|
| Tudo entra em quarentena até que o responsável técnico libere | `inbound.receive_to_quarantine = true` (armazém) e inspeção com `receipt.inspection_decide`; quem recebe não pode liberar | configuração + núcleo |
| A quarentena também é fria ou controlada, conforme o produto | Endereços `R-CUA` (refrigerado) e `K-CUA` (controlado) além de `CUA-01/02` | dados |
| Cadeia fria de 2 a 8 °C; fora da faixa não entra | `inbound.temperature_range_c = {min:2,max:8}` e `inbound.temperature_out_of_range_action = reject` na classe `FAR-REDFRIA` | configuração por classe |
| O que é frio só em endereços refrigerados | `temperatureClass: 'refrigerated'` no item e nos endereços; quem valida é `core/location-rules.ts` | núcleo |
| Controlados só na gaiola, incluindo sua quarentena | `controlled: true` no item e no endereço; quem valida é `applyMovement` | núcleo |
| Não receber lotes com menos de 180 dias de validade | `inbound.min_shelf_life_days = 180` (armazém) | configuração |
| FEFO e 90 dias mínimos ao separar para farmácias | `outbound.allocation_strategy = FEFO`, `outbound.min_remaining_shelf_life_days = 90` | configuração |
| Um produto por posição (apresentações parecidas) | `allowMixedItems: false` ao gerar endereços; lotes do mesmo produto podem se misturar | dados |
| Recall de lote (alerta sanitário, roubo) | `lot.hold` com motivo; o lote bloqueado deixa de ser alocado | núcleo |
| Livro de controle de controlados | Parcial: relatório personalizado de movimentações; falta o formato completo (veja 3.1) | a programar |
| Vender controlados só a clientes com licença vigente | Regra em código com um campo personalizado do cliente (veja 3.2) | a programar (exemplo pronto) |
| Rastreabilidade para a frente de um lote | Falta uma consulta própria (veja 3.3) | a programar |

## 2. O que foi configurado (sem programar)

Tudo sai de `apps/server/src/demo/nichos/farmacia.ts`, que monta o armazém
**só com comandos**, do mesmo jeito que uma pessoa faria pela tela
Comandos, pela migração ou pela API.

### 2.1 Zonas e endereços

| Zona | Código | Tipo | Endereços | Atributos |
|---|---|---|---|---|
| Quarentena ambiente | `CUA` | `quarantine` | `CUA-01`, `CUA-02` | papel `quarantine` |
| Armazém geral de 15 a 25 °C | `GEN` | `storage` | corredores A e B, 3 níveis, 2 posições | `kind: shelf`, `allowMixedItems: false`, `allowMixedLots: true` |
| Cadeia fria de 2 a 8 °C | `RED` | `cold` | corredor R + `R-CUA` (quarentena fria) | `temperatureClass: refrigerated` |
| Gaiola de controlados | `CTRL` | `controlled` | corredor K + `K-CUA` (quarentena controlada) | `controlled: true` |

### 2.2 Classes (famílias) e configurações

Classes: `FAR-MED` Medicamentos, com as filhas `FAR-REDFRIA` Cadeia fria e `FAR-CTRL`
Controlados (herdam as configurações da mãe, exceto as próprias), e `FAR-DISP`
Dispositivos médicos.

| Configuração | Nível | Valor | Efeito |
|---|---|---|---|
| `outbound.allocation_strategy` | armazém FAR | `FEFO` | Sai primeiro o que vence primeiro |
| `outbound.min_remaining_shelf_life_days` | armazém FAR | 90 | Não se separa um lote com menos de 90 dias |
| `inbound.receive_to_quarantine` | armazém FAR | `true` | Tudo entra bloqueado para inspeção |
| `inbound.min_shelf_life_days` | armazém FAR | 180 | Um lote com validade curta é recusado na doca |
| `inbound.putaway_zone_codes` | armazém FAR | `["GEN","CUA"]` | Zonas de endereçamento padrão |
| `inbound.putaway_zone_codes` | classe FAR-REDFRIA | `["RED"]` | O que é frio vai só para a cadeia fria |
| `inbound.putaway_zone_codes` | classe FAR-CTRL | `["CTRL"]` | O que é controlado vai só para a gaiola |
| `inbound.temperature_range_c` | classe FAR-REDFRIA | `{"min":2,"max":8}` | A temperatura é exigida e verificada |
| `inbound.temperature_out_of_range_action` | classe FAR-REDFRIA | `reject` | Fora da faixa não entra |
| `ui.theme` | armazém FAR | preset `botica` | Verde Botica Alameda em todas as telas |

Como a resolução vai do específico ao geral, a insulina pega a
faixa da classe `FAR-REDFRIA` e a estratégia FEFO do armazém. A tela
Configurações mostra de onde sai cada valor.

### 2.3 Regras próprias recomendadas (JSON, sem programar)

O cenário não as ativa, para que o teste meça só o núcleo; elas são criadas
a partir de modelos em **Regras próprias** ou pela API:

```text
rule.create_from_template { template: "controlado_doble_escaneo", code: "FAR-DOBLE" }
role.copy { fromCode: "supervisor", code: "responsable_sanitario", name: "Responsable sanitario" }
rule.create_from_template { template: "controlado_solo_rol", code: "FAR-ROL", params: { role: "responsable_sanitario" } }
rule.set_status { code: "FAR-DOBLE", status: "testing" }   # uma semana avisando, depois "active"
```

- `controlado_doble_escaneo` (`pick.validate`): a segunda leitura deve
  coincidir com o SKU ou com um código do controlado (`require_field` com
  `mustMatch: item.codes`).
- `controlado_solo_rol` (`task.assign`): as tarefas com controlados só são
  pegas pelo perfil indicado.
- Uma regra JSON própria para clientes autorizados por lista fixa:

```json
{
  "code": "FAR-CTRL-CLIENTES", "name": "Controlados solo a farmacias autorizadas", "hook": "pick.validate", "onError": "block",
  "definition": {
    "when": { "all": [
      { "field": "item.controlled", "op": "eq", "value": true },
      { "not": { "field": "order.customer", "op": "in", "value": ["FAR-FARMACIACENTRO"] } }
    ] },
    "then": [{ "action": "block", "message": "{order.customer} no está autorizado para recibir controlados." }]
  }
}
```

A lista fixa serve para começar; quando há dezenas de clientes com licenças
que vencem, convém a regra em código de 3.2.

## 3. O que seria preciso programar

### 3.1 Livro de controle de controlados

Proposta (não está programado; as caixas tracejadas são o que falta):

```mermaid
flowchart LR
  A(["Movimentações de um controlado"]) --> B["Relatório personalizado:<br/>primeira versão sem programar"]
  A -.-> C["view.controlled_ledger:<br/>formato completo"]
  C -.-> D["controlled_ledger.close<br/>com needsApproval"]
  D -.-> E(["Outra pessoa assina"])
```

Hoje os dados estão completos (cada entrada, saída e ajuste de um controlado
é uma movimentação imutável com lote, usuário e referência), mas não há um
relatório com o formato do livro.

Primeira versão sem programar, em **Relatórios personalizados** (`report.save`):

```json
{
  "source": "movements",
  "columns": ["created_at", "movement_type", "sku", "description", "lot", "from_location", "to_location", "qty", "user", "is_correction"],
  "filters": [{ "column": "item_class", "op": "eq", "value": "FAR-CTRL" },
              { "column": "day", "op": "between", "value": "2026-12-01", "value2": "2026-12-31" }],
  "sort": [{ "column": "created_at", "dir": "asc" }]
}
```

O que falta para o formato completo, como consulta própria
(`view.controlled_ledger` em um módulo novo ou em `modules/reports.ts`):
estoque inicial e final por produto e período, o número da nota fiscal ou
receita de cada saída (hoje guarda-se a referência ao pedido) e a assinatura do
responsável técnico ao fechar o período. Este último seria um comando
`controlled_ledger.close` com `needsApproval` para que outra pessoa assine.

### 3.2 Controlados só para clientes com licença vigente

Proposta (regra em código em `src/local/`, não vem ativada):

```mermaid
flowchart LR
  A(["pick.validate"]) --> B{"Item controlado?"}
  B -->|não| Z(["Segue"])
  B -->|sim| C{"O cliente tem licença<br/>vigente no campo personalizado?"}
  C -->|sim| Z
  C -->|não ou vencida| X(["block com mensagem"])
  A -.->|a regra falha| Y["onError decide"]
```

É montada com peças que já existem:

1. Um **campo personalizado** do cliente (sem programar):
   `custom_field.define { entity: "partner", code: "licencia_vence", label: "Licencia sanitaria vence", dataType: "date" }`
   e seu valor em cada farmácia com `custom_field.set_values`.
2. Uma **regra em código** em `src/local/` que o lê. Exemplo de
   documentação (não está no repositório):

```ts
// src/local/farmacia-licencia.ts
// Bloqueia a separação de um controlado para um cliente sem licença vigente.
import { registerCodeRule, unregisterCodeRule } from '../core/custom-rules.js';
import { getCustomValues } from '../core/custom-fields.js';
import type { ModuleRegistrar } from '../modules/index.js';

export const reglaLicenciaControlados: ModuleRegistrar = () => {
  unregisterCodeRule('local.far_licencia');
  registerCodeRule({
    code: 'local.far_licencia',
    name: 'Controlados solo a clientes con licencia vigente',
    hook: 'pick.validate',
    priority: 10,
    onError: 'block', // na dúvida, não se separa um controlado
    async evaluate({ get, db, orgId }) {
      if ((await get('item.controlled')) !== true) return null;
      const cliente = (await get('order.customer')) as string | null;
      if (!cliente) return [{ action: 'block', message: 'Un controlado solo se surte a un cliente identificado.' }];
      const [p] = await db<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${orgId} AND code = ${cliente}`;
      const vence = p ? (await getCustomValues(db, orgId, 'partner', p.id)).licencia_vence : null;
      const hoy = new Date().toISOString().slice(0, 10);
      if (typeof vence !== 'string' || vence < hoy) {
        return [{ action: 'block', message: `La licencia sanitaria de ${cliente} no está vigente: no se surten controlados.` }];
      }
      return null;
    },
  });
};
```

3. Adicioná-la a `loadLocalModules()` em `src/local/index.ts` e testá-la como em
   `test/reglas-propias.test.ts` ("regla en código"): um cliente sem o campo, um
   vencido e um vigente.

### 3.3 Rastreabilidade para a frente de um lote

Proposta (não está programado):

```mermaid
flowchart LR
  A(["view.lot_trace: SKU e lote"]) -.-> B["inventory_movement<br/>pick e ship"]
  B -.-> C["allocation e outbound_order"]
  C -.-> D(["Clientes, pedidos e<br/>expedições do lote"])
```

Para responder a um recall em horas: para quais clientes, pedidos e expedições saiu
um lote. Os dados existem (`wms.allocation` liga lote e linha de pedido; as
movimentações `ship` dizem quando saiu). Falta uma consulta
`view.lot_trace { sku, lotCode }` que junte `inventory_movement` (tipo `pick` e
`ship`), `allocation`, `outbound_order` e `partner`, e o botão dela na tela
Estoque. É prioridade 1 em [nichos.md, seção 7](../../../procesos/nichos.md#7-qué-falta-para-este-nicho-todos-los-nichos-priorizado).

### 3.4 Monitoramento de temperatura da cadeia fria

Igual à cadeia fria: leituras de sensores por integração e uma tabela de
leituras. A receita está no [manual de cadeia fria](frio.md#31-monitoramento-contínuo-das-câmaras).

## 4. Carregar o cenário

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["Montagem só com comandos"]
  B --> C["ASN → recebimento em quarentena →<br/>liberação → endereçamento"]
  C --> D["Recall de lote → pedidos FEFO →<br/>embalagem → contagem"]
  D --> E(["Imprime quantas vezes ocorreu cada passo<br/>e as mensagens de cada exceção"])
  C -.->|insulina a 11 °C, Amoxil com<br/>60 dias, Rivotril fora da gaiola| X["Exceções barradas"]
```

Você precisa do Postgres e das dependências instaladas (veja o README).

```bash
pnpm seed:nicho farmacia              # organização NICHO-FARMACIA, tamanho pequeno
pnpm seed:nicho farmacia -- --completo   # 6 porta-paletes por corredor, 20 pedidos, 10 caixas por linha
pnpm dev                              # entre com admin_farmacia e a senha que foi impressa
```

Ao terminar, imprime quantas vezes ocorreu cada passo do dia e a mensagem com que
o sistema barrou cada exceção:

| Passo do dia | O que acontece | Exceção que o sistema barra |
|---|---|---|
| ASN do laboratório | Cada produto com lote e validade; Electrolit em dois lotes | — |
| Recebimento | Tudo entra em quarentena (ambiente, fria ou controlada) | Insulina a 11 °C: "fora da faixa de 2 a 8 °C", registra-se a recusa na doca |
| | | Amoxil com 60 dias de validade: recusado (mínimo de 180) |
| Liberação | O usuário de qualidade libera as inspeções (não quem recebeu) | — |
| Endereçamento | Para o geral, a cadeia fria ou a gaiola, conforme a classe | Mover clonazepam da gaiola para `A-01-01-01`: bloqueado por ser controlado |
| Recall | `lot.hold` do lote M24J477 (alerta de lote roubado) | O lote bloqueado não é alocado a nenhum pedido |
| Pedidos | Duas farmácias, onda FEFO, embalagem e expedição | — |
| Contagem | Inventário rotativo de controlados e insulina, sem diferenças | — |

Usuários: `admin_farmacia`, `far_supervisor`, `far_operador` e `far_calidad` (quem
libera a quarentena). As senhas aparecem uma única vez e é preciso
trocá-las ao entrar. A demo
desliga o MFA obrigatório para testar rápido; em produção, deixe-o ligado.

## 5. Testar

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t farmacia"]) --> B["Um dia do cenário<br/>em um banco de teste"]
  B --> C{"Quarentena, liberação, bloqueios<br/>e saldos contra o livro-razão?"}
  C -->|sim| D(["Verde"])
  C -->|não| E(["Vermelho: diz qual passo falhou"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_far npx vitest run test/nichos.test.ts -t farmacia
```

O teste "farmacia > un día" verifica: tudo em quarentena e tudo liberado, uma
recusa por temperatura e uma por validade curta, o bloqueio do controlado, todos
os pedidos expedidos, que o lote bloqueado não foi alocado, que a insulina
nunca tocou um endereço de temperatura ambiente, que as recusas ficaram como
divergências `temperature` e `short_shelf_life`, e que os saldos batem com
o livro-razão de movimentações.

Se você adicionar a regra de 3.2, adicione o teste dela em um arquivo próprio
(`test/local-farmacia.test.ts`) com seu próprio `createTestEnv`.

## 6. Capturas deste nicho

Saem de `pnpm seed:nicho farmacia` com o tema botica, na
branch `capturas` (`farmacia/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` as copia para `docs/img/`.

| Celular: receber com temperatura | Celular: separar | Desktop: regras próprias |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="200" alt="Receber no celular, farmácia"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true" width="200" alt="Separar no celular, farmácia"> | ![Regras próprias na farmácia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true) |
