<!-- fuente: docs/manuales/tecnico/moda.md bd580013d10a -->
# 行业版技术手册 · 时尚与电商

[Español](../../../manuales/tecnico/moda.md) · [English](../../../en/manuales/tecnico/moda.md) · **简体中文** · [日本語](../../../ja/manuales/tecnico/moda.md) · [Português](../../../pt-BR/manuales/tecnico/moda.md) · [Deutsch](../../../de/manuales/tecnico/moda.md)

本手册说明 almacen-abierto 怎样适配一个服装鞋履电商中心：
哪些不写代码就配置好了，哪些需要编程（尤其是把尺码作为一个款式的变体），
以及怎样灌入并测试这个场景。请先读[标准技术手册](estandar.md)。
流程及其资料来源见
[docs/procesos/nichos.md，第 3.9 和 3.10 节](../../../procesos/nichos.md#39-moda-y-calzado)。

**Paso Firme** 这个品牌、客户、运单号和数量都是虚构的；商品是真实的
（Flexi 鞋和 Levi's 501 裤子，来源见
`src/demo/nichos/productos.ts`）。

| 一两件的订单 | 逐件包装 |
|---|---|
| ![网上订单](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | ![时尚行业的包装](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true) |

## 1. 这个行业要求什么，系统怎样满足

| 需求 | 怎样满足 | 类型 |
|---|---|---|
| 每个款式 + 颜色 + 尺码一个 SKU | 款式 415306 棕色共 11 个 SKU（25 到 30 码，含半码），带 `attributes: { estilo, color, talla, temporada }` | 数据 |
| 一格一个 SKU，避免尺码拿错 | 库区 `PICK` 设 `allowMixedItems: false` | 数据 |
| 货位之间的路线要短 | 生成库位时设 `pickPath: 'serpentine'` | 数据 |
| 整箱（master 箱）存储 | 库区 `RES`（`kind: case`）和 `inbound.putaway_zone_codes = ["RES"]` | 设置 |
| 大量一两件的订单 | 按订单建波次，扫码拣货 | 核心 |
| 必须包装，逐件扫码 | `outbound.require_packing = true`、`outbound.pack_scan_each = true` | 设置 |
| 目录里的发货箱 | `carton.type_set` ECO-ZAP（36×24×14 cm，5 kg）和 ECO-MED（40×30×25 cm，10 kg） | 数据 |
| 拣货时库位是空的 | `pick.location_empty`：要求盘点，并从别的库位重新分配 | 核心 |
| 包装时尺码拿错 | `pack.add` 拒绝不属于该订单的商品 | 核心 |
| 退货率高 | RMA（`rma.create`、`rma.receive_*`、带 `restock` 的 `rma.inspect`）和 `returns.window_days = 30` | 核心 + 设置 |
| 款式作为尺码矩阵的父级（整码段建档、按款式看库存） | 用品类部分实现；还缺命令和查询（见 3.1） | 待开发 |
| 按订单选箱型 | 代码规则（见 3.2） | 待开发（示例已就绪） |
| 挂装服装、播种墙 | 尚缺（见 3.3） | 待开发 |

## 2. 配置了什么（不写代码）

来源：`apps/server/src/demo/nichos/moda.ts`，只用命令。

### 2.1 库区和库位

| 库区 | 编码 | 库位 | 属性 |
|---|---|---|---|
| 逐件拣货区 | `PICK` | P1、P2 两条通道，4 层，每层 3 个货位 | `kind: shelf`，角色 `pick`，一格一个 SKU，蛇形路线 |
| 存储区（master 箱） | `RES` | 通道 R1，3 层，每层 2 个货位 | `kind: case`，角色 `storage` |

### 2.2 类别和设置

类别 `MOD-CALZADO` 和 `MOD-ROPA`。

| 设置 | 层级 | 值 | 效果 |
|---|---|---|---|
| `outbound.require_packing` | 仓库 MOD | `true` | 没有关好的箱子就不能发运 |
| `outbound.pack_scan_each` | 仓库 MOD | `true` | 每扫一次就是一件；不能手输数量 |
| `inbound.putaway_zone_codes` | 仓库 MOD | `["RES"]` | 收到的货进存储区 |
| `returns.window_days` | 仓库 MOD | 30 | 超过期限的 RMA 需要审批 |
| `ui.theme` | 仓库 MOD | 预设 `pasarela` | Paso Firme 的梅紫色 |

初始库存（每个 SKU 放在它的货位里）像真实的数据迁移那样导入：
用 `inventory.load` 从 CSV 导入，带试运行和审批。

### 2.3 用现有功能实现款式

不写代码，就可以用品类层级（部门 → 品类 → 子品类）按款式分组：

```text
item_family.create { code: "CALZ", name: "Calzado", level: "department" }
item_family.create { code: "SNEAKER", name: "Sneaker casual", level: "family", parentCode: "CALZ" }
item_family.create { code: "EST-415306", name: "Estilo 415306 café", level: "subfamily", parentCode: "SNEAKER" }
item.family_assign { familyCode: "EST-415306", skus: ["MOD-FX-415306-CAF-25", "MOD-FX-415306-CAF-25.5", "..."] }
```

这样，一项设置或一条规则只要在款式上设一次，它的各个尺码都会继承；
属性 `estilo` 可以用在规则（`item.attr.estilo`）和报表里。
`item.family_assign` 一次调用最多接受 5,000 个 SKU。

### 2.4 时尚行业里有用的自定义规则

- 用 `rule.create_from_template { template: "cliente_urgente", … }` 提高加急订单的优先级
  （`task.assign`）。
- 在 `ship.validate` 上禁止发运没有运单号的订单：

```json
{
  "code": "MOD-SIN-GUIA", "name": "No embarcar sin guía", "hook": "ship.validate", "onError": "block",
  "definition": {
    "when": { "field": "input.trackingNumber", "op": "empty" },
    "then": [{ "action": "block", "message": "Captura la guía de la paquetería antes de embarcar." }]
  }
}
```

## 3. 需要开发的部分

### 3.1 尺码作为款式的变体

方案（尚未开发）：

```mermaid
flowchart LR
  A(["style.create_matrix：<br/>款式、尺码、颜色"]) -.-> B{"有哪个尺码已经存在吗？"}
  B -.->|有| X(["整体失败：不会只建一半 SKU"])
  B -.->|没有| C["在一个事务里<br/>每个尺码一条 item.create"]
  C -.-> D(["view.style_stock：尺码 × 颜色"])
```

现场需要的是：一步建好一个款式的整个码段，在一张尺码 × 颜色的表里看按款式的库存，
按“码段”拣货或盘点。不需要迁移、用现有部件的方案：

1. 在一个新模块里（如果只给你自己的安装用，就放在 `src/local/` 里）写一条命令
   `style.create_matrix`，接收款式、颜色和尺码，用 `ctx.call` 为每种组合调用
   `item.create`，全部在一个事务里（某个尺码失败时，不会留下半个码段）：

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

   （文档里的示例：使用前先在 `GET /api/meta` 里核对 `item.create` 和
   `item.family_assign` 的字段。）因为每次建档都经过 `item.create`，
   它的校验、必填的自定义字段和审计都照样生效。

2. 一个查询 `view.style_stock { warehouseCode, style }`，按
   `item.attributes->>'color'` 和 `->>'talla'` 对 `inventory_balance` 分组，
   再在“库存”页面上加一张尺码 × 颜色的表。
3. 如果数量增长（几千个款式），就用一个迁移把款式变成单独的列或表，以便建索引。

### 3.2 按订单选箱型

文档里的示例（`pack.validate` 上的代码规则，默认不启用）：

```mermaid
flowchart LR
  A(["pack.validate"]) --> B{"是一件的订单吗？"}
  B -->|否| Z(["继续"])
  B -->|是| C{"箱型是 ECO-ZAP 吗？"}
  C -->|是| Z
  C -->|否| D(["起初用 warn；<br/>大家习惯后改成 block"])
```

`pack.validate` 上的代码规则（文档里的示例）：如果订单只有一件，
箱型必须是 `ECO-ZAP`。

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

先用 `warn`；等团队习惯了，再改成 `block`。中期最理想的做法，
是用每双鞋的尺寸，配合系统里已有的按体积和重量的自动装箱计算
（见 [docs/procesos/surtido.md](../../../procesos/surtido.md)）。

### 3.3 这个行业还缺什么

- **挂装服装**（挂在轨道上的衣架）：一种专门的库位类型和容器类型，
  容量按衣架数而不是件数计算。
- 多件订单用的**播种墙（put-wall）**：现在按订单拣货或用拣货车拣货；
  还缺按订单分格的播种墙及其 RF 流程。
- **退货分级**（A、B、C）和目录化的退货原因：现在原因是自由文本，
  处置方式是重新上架、破损、销毁或退供应商
  （见 [docs/procesos/devoluciones-vas.md](../../../procesos/devoluciones-vas.md)）。

## 4. 灌入场景

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["新一季的货进存储区"]
  B --> C["一两件的网上订单"]
  C --> D["拣货、逐件包装、<br/>带运单号发运"]
  D --> E["换码退货<br/>和码段盘点"]
  E --> F(["步骤和异常的汇总"])
  D -.->|空货位、不属于订单<br/>的 30 码| X["异常"]
```

```bash
pnpm seed:nicho moda                 # 组织 NICHO-MODA
pnpm seed:nicho moda -- --completo   # 10 个货架，200 张订单，每个尺码 120 双
```

用户：`admin_moda`、`mod_supervisor`、`mod_operador` 和 `mod_calidad`；
密码只打印一次，登录时会要求修改。

| 当天的步骤 | 发生了什么 | 系统拦下或处理的异常 |
|---|---|---|
| 新一季到货 | 新款短靴，以及 26、27、28 码的补货，进存储区 | — |
| 网上订单 | 每张一两件，各自发给终端客户 | — |
| 拣货 | 按订单建波次 | 27 码的货位是空的：`pick.location_empty` 要求盘点，并重新分配到存储区 |
| 包装 | 用 ECO-ZAP 或 ECO-MED 箱，每双逐一扫码 | 不属于订单的 30 码：被拒绝 |
| 发运 | 每张订单一次发运，带运单号 | — |
| 退货 | RMA“换码”，鞋子完好到货，放回原货位 | — |
| 盘点 | 最畅销款式的 25、25.5 和 26 码 | — |

## 5. 测试

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t moda"]) --> B["搭建场景并跑一天"]
  B --> C{"空库位已处理、错误扫码被拒、<br/>没有未关的箱子，<br/>余额与账本一致？"}
  C -->|是| D(["绿"])
  C -->|否| E(["红，并指出失败的步骤"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_moda npx vitest run test/nichos.test.ts -t "moda"
```

“moda y e-commerce > se monta”检查款式 415306 的 11 个 SKU；“un día”
检查一个空库位已处理、一次错误扫码被拒、所有订单都已发运、退货已重新上架、
没有留下未关的箱子，以及余额与账本一致。

如果你加了 `style.create_matrix`，它的测试应覆盖：在一个事务里建好整个码段，
一个重复的尺码会让整体失败、不留下半个码段的 SKU，以及权限的反向测试
（没有 `item.create` 就不能执行）。

## 6. 这个行业的截图

它们来自 `pnpm seed:nicho moda`，使用秀场主题，放在
`capturas` 分支（`moda/<escritorio|tableta|celular>/<pantalla>.png`）；`pnpm capturas:bajar` 把它们复制到 `docs/img/`。

| 手机：拣货 | 手机：任务 | 电脑：退货 |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="200" alt="手机上拣货，时尚"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/tareas.png?raw=true" width="200" alt="手机上的任务，时尚"> | ![时尚行业的退货](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true) |
