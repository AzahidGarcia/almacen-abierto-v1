<!-- fuente: docs/manuales/tecnico/moda.md bd580013d10a -->
# Manual técnico por nicho · Moda e e-commerce

[Español](../../../manuales/tecnico/moda.md) · [English](../../../en/manuales/tecnico/moda.md) · [简体中文](../../../zh-CN/manuales/tecnico/moda.md) · [日本語](../../../ja/manuales/tecnico/moda.md) · **Português** · [Deutsch](../../../de/manuales/tecnico/moda.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

Como o almacen-abierto se adapta a um centro de e-commerce de roupas e calçados:
o que foi configurado sem programar, o que seria preciso programar (sobretudo tamanhos
como variantes de um estilo) e como carregar e testar o cenário. Leia primeiro
o [manual técnico padrão](estandar.md). O processo e suas fontes estão em
[docs/procesos/nichos.md, seções 3.9 e 3.10](../../../procesos/nichos.md#39-moda-y-calzado).

A marca **Paso Firme**, os clientes, os códigos de rastreio e as quantidades são fictícios; os
produtos são reais (calçado Flexi e calça Levi's 501, com sua fonte em
`src/demo/nichos/productos.ts`).

| Pedidos de uma ou duas peças | Embalagem peça por peça |
|---|---|
| ![Pedidos online](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | ![Embalagem na moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true) |

## 1. O que o nicho pede e como o sistema atende

| Necessidade | Como é atendida | Tipo |
|---|---|---|
| Um SKU por estilo + cor + tamanho | 11 SKUs do estilo 415306 café (tamanhos 25 a 30 com meios números), com `attributes: { estilo, color, talla, temporada }` | dados |
| Um SKU por posição para não confundir tamanhos | Zona `PICK` com `allowMixedItems: false` | dados |
| Percurso curto entre posições | `pickPath: 'serpentine'` ao gerar endereços | dados |
| Reserva em caixas master | Zona `RES` (`kind: case`) e `inbound.putaway_zone_codes = ["RES"]` | configuração |
| Muitos pedidos de uma ou duas peças | Onda por pedidos, separação por leitura | núcleo |
| Embalagem obrigatória, escaneando cada peça | `outbound.require_packing = true`, `outbound.pack_scan_each = true` | configuração |
| Caixa de envio do catálogo | `carton.type_set` ECO-ZAP (36×24×14 cm, 5 kg) e ECO-MED (40×30×25 cm, 10 kg) | dados |
| Endereço vazio ao separar | `pick.location_empty`: pede contagem e realoca de outro endereço | núcleo |
| Tamanho errado ao embalar | `pack.add` rejeita o que não é do pedido | núcleo |
| Muitas devoluções | RMA (`rma.create`, `rma.receive_*`, `rma.inspect` com `restock`) e `returns.window_days = 30` | núcleo + configuração |
| Estilo como pai da grade (cadastro da grade, estoque por estilo) | Parcial com famílias; faltam comando e consulta (veja 3.1) | a programar |
| Escolher a caixa conforme o pedido | Regra em código (veja 3.2) | a programar (exemplo pronto) |
| Peças penduradas, put-wall | Falta (veja 3.3) | a programar |

## 2. O que foi configurado (sem programar)

Fonte: `apps/server/src/demo/nichos/moda.ts`, só com comandos.

### 2.1 Zonas e endereços

| Zona | Código | Endereços | Atributos |
|---|---|---|---|
| Separação peça por peça | `PICK` | corredores P1 e P2, 4 níveis, 3 posições | `kind: shelf`, papel `pick`, um SKU por posição, percurso em serpentina |
| Reserva (caixas master) | `RES` | corredor R1, 3 níveis, 2 posições | `kind: case`, papel `storage` |

### 2.2 Classes e configurações

Classes `MOD-CALZADO` e `MOD-ROPA`.

| Configuração | Nível | Valor | Efeito |
|---|---|---|---|
| `outbound.require_packing` | armazém MOD | `true` | Não se expede sem caixa fechada |
| `outbound.pack_scan_each` | armazém MOD | `true` | Cada leitura é uma peça; não se digitam quantidades |
| `inbound.putaway_zone_codes` | armazém MOD | `["RES"]` | O que é recebido vai para a reserva |
| `returns.window_days` | armazém MOD | 30 | Fora do prazo, a RMA pede aprovação |
| `ui.theme` | armazém MOD | preset `pasarela` | Ameixa Paso Firme |

O estoque inicial (cada SKU na sua posição) é carregado como faria uma
migração real: `inventory.load` a partir de um CSV, com simulação e aprovação.

### 2.3 Estilo com o que já existe

Sem programar, é possível agrupar por estilo usando a hierarquia de famílias
(departamento → família → subfamília):

```text
item_family.create { code: "CALZ", name: "Calzado", level: "department" }
item_family.create { code: "SNEAKER", name: "Sneaker casual", level: "family", parentCode: "CALZ" }
item_family.create { code: "EST-415306", name: "Estilo 415306 café", level: "subfamily", parentCode: "SNEAKER" }
item.family_assign { familyCode: "EST-415306", skus: ["MOD-FX-415306-CAF-25", "MOD-FX-415306-CAF-25.5", "..."] }
```

Com isso, uma configuração ou uma regra é fixada uma vez para o estilo e seus
tamanhos a herdam, e o atributo `estilo` serve em regras (`item.attr.estilo`) e em
relatórios. `item.family_assign` aceita até 5.000 SKUs em uma chamada.

### 2.4 Regras próprias úteis na moda

- `rule.create_from_template { template: "cliente_urgente", … }` para subir a
  prioridade dos pedidos expressos (`task.assign`).
- Bloquear a expedição de pedidos sem código de rastreio, em `ship.validate`:

```json
{
  "code": "MOD-SIN-GUIA", "name": "No embarcar sin guía", "hook": "ship.validate", "onError": "block",
  "definition": {
    "when": { "field": "input.trackingNumber", "op": "empty" },
    "then": [{ "action": "block", "message": "Captura la guía de la paquetería antes de embarcar." }]
  }
}
```

## 3. O que seria preciso programar

### 3.1 Tamanhos como variantes de um estilo

Proposta (não está programado):

```mermaid
flowchart LR
  A(["style.create_matrix:<br/>estilo, tamanhos, cores"]) -.-> B{"Algum tamanho já existe?"}
  B -.->|sim| X(["Falha tudo: nenhum SKU pela metade"])
  B -.->|não| C["Um item.create por tamanho<br/>em uma transação"]
  C -.-> D(["view.style_stock: tamanho × cor"])
```

O que o galpão pede: cadastrar a grade completa de um estilo em um passo,
ver o estoque por estilo em uma tabela tamanho × cor e separar ou contar "a
grade". Proposta sem migração, com peças que existem:

1. Um comando `style.create_matrix` em um módulo novo (ou em `src/local/`, se
   for só para a sua instalação) que recebe o estilo, as cores e os tamanhos, e chama
   `item.create` para cada combinação com `ctx.call`, tudo em uma transação
   (se um tamanho falhar, a grade não fica pela metade):

```ts
r.command({
  name: 'style.create_matrix',
  description: 'Da de alta la corrida de un estilo: un SKU por color y talla, con atributos y familia.',
  permission: 'item.create',
  input: z.object({
    style: z.string().min(1).max(30), description: z.string().min(1).max(120), familyCode: code.optional(),
    colors: z.array(z.object({ code: z.string().max(6), name: z.string().max(30) })).min(1).max(30),
    sizes: z.array(z.string().max(8)).min(1).max(40), season: z.string().max(30).optional(),
  }),
  async handler(ctx, i) {
    const skus: string[] = [];
    for (const c of i.colors) {
      for (const t of i.sizes) {
        const sku = `${i.style}-${c.code}-${t}`;
        await ctx.call('item.create', {
          sku, description: `${i.description} ${c.name} talla ${t}`,
          attributes: { estilo: i.style, color: c.name, talla: t, temporada: i.season ?? null },
        });
        skus.push(sku);
      }
    }
    if (i.familyCode) await ctx.call('item.family_assign', { familyCode: i.familyCode, skus });
    await ctx.audit('style.create_matrix', 'item', null, null, { style: i.style, skus: skus.length });
    return { created: skus.length, skus };
  },
});
```

   (Exemplo de documentação: confira os campos de `item.create` e
   `item.family_assign` em `GET /api/meta` antes de usá-lo.) Como cada cadastro
   passa por `item.create`, valem suas validações, seus campos personalizados
   obrigatórios e sua auditoria.

2. Uma consulta `view.style_stock { warehouseCode, style }` que agrupe
   `inventory_balance` por `item.attributes->>'color'` e `->>'talla'`, e uma
   tabela tamanho × cor na tela Estoque.
3. Se o volume crescer (milhares de estilos), passar o estilo para uma coluna ou tabela
   própria com uma migração, para indexá-lo.

### 3.2 Caixa conforme o pedido

Exemplo de documentação (regra em código em `pack.validate`, não vem ativada):

```mermaid
flowchart LR
  A(["pack.validate"]) --> B{"Pedido de uma peça?"}
  B -->|não| Z(["Segue"])
  B -->|sim| C{"Caixa ECO-ZAP?"}
  C -->|sim| Z
  C -->|não| D(["warn no começo;<br/>block quando se acostumarem"])
```

Regra em código em `pack.validate` (exemplo de documentação): se o pedido for
de uma peça, a caixa deve ser `ECO-ZAP`.

```ts
registerCodeRule({
  code: 'local.mod_caja_una_pieza',
  name: 'Pedido de una pieza va en caja ECO-ZAP',
  hook: 'pack.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get, db, orgId }) {
    if ((await get('command.name')) !== 'pack.open') return null;
    const caja = await get('input.cartonTypeCode');
    const pedido = await get('order.number');
    if (!pedido || !caja) return null;
    const [o] = await db<{ piezas: number }[]>`
      SELECT coalesce(sum(l.qty), 0)::float AS piezas FROM wms.outbound_order o
      JOIN wms.order_line l ON l.order_id = o.id WHERE o.org_id = ${orgId} AND o.order_number = ${pedido}`;
    if (o && o.piezas === 1 && caja !== 'ECO-ZAP') {
      return [{ action: 'warn', message: `El pedido ${pedido} es de una pieza: usa la caja ECO-ZAP.` }];
    }
    return null;
  },
});
```

Comece com `warn`; quando a equipe se acostumar, mude para `block`. O ideal,
a médio prazo, é a cubagem automática que já existe por volume e
peso (veja [docs/procesos/surtido.md](../../../procesos/surtido.md)) usando as
medidas de cada par.

### 3.3 O que falta no nicho

- **Peças penduradas** (cabides em trilho): um tipo de endereço e de contêiner
  próprio, e capacidade por cabides em vez de unidades.
- **Put-wall** para pedidos de várias peças: hoje se separa por pedido ou no
  carrinho; falta o muro com posições por pedido e seu fluxo RF.
- **Classificação de devoluções** (A, B, C) e motivo de catálogo: hoje o motivo
  é texto livre e a destinação é voltar ao estoque, avariado, destruição ou
  devolução ao fornecedor (veja [docs/procesos/devoluciones-vas.md](../../../procesos/devoluciones-vas.md)).

## 4. Carregar o cenário

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["Temporada nova para a reserva"]
  B --> C["Pedidos web de 1 ou 2 peças"]
  C --> D["Separação, embalagem peça por peça,<br/>expedição com código de rastreio"]
  D --> E["Devolução por troca de tamanho<br/>e contagem da grade"]
  E --> F(["Resumo de passos e exceções"])
  D -.->|posição vazia, tamanho 30<br/>que não é do pedido| X["Exceções"]
```

```bash
pnpm seed:nicho moda                 # organização NICHO-MODA
pnpm seed:nicho moda -- --completo   # 10 porta-paletes, 200 pedidos, 120 pares por tamanho
```

Usuários: `admin_moda`, `mod_supervisor`, `mod_operador` e `mod_calidad`; as
senhas são impressas uma vez e é preciso trocá-las ao entrar.

| Passo do dia | O que acontece | Exceção que o sistema barra ou resolve |
|---|---|---|
| Chegada da temporada | Bota nova e reposição dos tamanhos 26, 27 e 28 para a reserva | — |
| Pedidos online | De uma ou duas peças, cada um para seu cliente final | — |
| Separação | Onda por pedidos | A posição do tamanho 27 está vazia: `pick.location_empty` pede contagem e realoca para a reserva |
| Embalagem | Caixa ECO-ZAP ou ECO-MED, escaneando cada par | Tamanho 30 que não é do pedido: rejeitado |
| Expedição | Uma expedição por pedido com seu código de rastreio | — |
| Devolução | RMA "troca de tamanho", o par chega bem e volta para sua posição | — |
| Contagem | Grade 25, 25,5 e 26 do estilo mais vendido | — |

## 5. Testar

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t moda"]) --> B["Montagem e um dia"]
  B --> C{"Endereço vazio resolvido, leitura<br/>errada rejeitada, sem caixas abertas<br/>e saldos contra o livro-razão?"}
  C -->|sim| D(["Verde"])
  C -->|não| E(["Vermelho com o passo que falhou"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_moda npx vitest run test/nichos.test.ts -t "moda"
```

"moda y e-commerce > se monta" verifica os 11 SKUs do estilo 415306; "un día"
verifica um endereço vazio resolvido, uma leitura errada rejeitada, todos os
pedidos expedidos, a devolução de volta ao estoque, que não ficaram caixas abertas e
que os saldos batem com o livro-razão.

Se você adicionar `style.create_matrix`, o teste dele deve cobrir: a grade completa
em uma transação, que um tamanho repetido faça tudo falhar sem deixar SKUs pela
metade, e o teste negativo de permissões (sem `item.create`, não é possível).

## 6. Capturas deste nicho

Saem de `pnpm seed:nicho moda` com o tema pasarela, na
branch `capturas` (`moda/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` as copia para `docs/img/`.

| Celular: separar | Celular: tarefas | Desktop: devoluções |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="200" alt="Separar no celular, moda"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/tareas.png?raw=true" width="200" alt="Tarefas no celular, moda"> | ![Devoluções na moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true) |
