# 扫码枪流程（生成的参考）

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

这些是出厂流程：在用流程设计器发布其他设计之前，扫码枪运行的就是它们。每张图都出自扫码枪使用的同一个引擎（`apps/server/src/modules/rf-engine.ts`），所以画出来的就是实际运行的。

如何看图：方框是页面，菱形是条件（满足时才显示该步骤），双线框是发送的命令，虚线是异常（不一致、服务器拒绝、“上报缺货”等按钮）或重复（下一行或下一个任务）。快捷方式为出厂设置（设置 `ui.rf_speed`）。

组织发布自己的设计时，其文档会在发布时生成：请查看 `view.flow_doc` 或设计器里的“文档”按钮。参见[管理手册](../manuales/administracion/estandar.md)和[技术手册](../manuales/tecnico/estandar.md)。

| 流程 | ID | 命令 | 页面 |
|---|---|---|---|
| 📥 [收货](#flujo-receive) | `receive` | `receipt.receive_line` | 11 |
| 🧱 [整托收货](#flujo-receive-pallet) | `receive_pallet` | `receipt.receive_lpn` | 2 |
| ⛔ [月台拒收](#flujo-refuse) | `refuse` | `receipt.refuse` | 4 |
| ❓ [未知商品](#flujo-receive-unknown) | `receive_unknown` | `receipt.receive_unknown` | 3 |
| 🏗️ [整托上架](#flujo-putaway-pallet) | `putaway_pallet` | `putaway.confirm_lpn` | 3 |
| 🔬 [检验](#flujo-inspect) | `inspect` | `receipt.inspection_decide` | 6 |
| 📦 [上架](#flujo-putaway) | `putaway` | `putaway.confirm` | 3 |
| 🛒 [拣货](#flujo-pick) | `pick` | `pick.confirm` | 5 |
| 🛒 [拣货车拣货](#flujo-pick-cluster) | `pick_cluster` | `pick.confirm` | 5 |
| ➕ [多拣](#flujo-pick-over) | `pick_over` | `pick.confirm` | 5 |
| 🕳️ [库位为空](#flujo-pick-empty) | `pick_empty` | `pick.location_empty` | 2 |
| 💥 [商品破损](#flujo-pick-damaged) | `pick_damaged` | `pick.damaged` | 4 |
| ↪️ [从其他库位拣货](#flujo-pick-alternate) | `pick_alternate` | `pick.from_alternate` | 4 |
| 🔄 [替代商品](#flujo-pick-substitute) | `pick_substitute` | `pick.substitute` | 5 |
| ↩️ [撤销拣货](#flujo-pick-undo) | `pick_undo` | `pick.undo` | 2 |
| 🔁 [补货](#flujo-replenish) | `replenish` | `replenish.confirm` | 1 |
| 🔢 [盘点](#flujo-count) | `count` | `count.submit` | 3 |
| 🚚 [接收调拨](#flujo-transfer-receive) | `transfer_receive` | `inventory.transfer_receive` | 5 |
| 🚚 [扫码装车](#flujo-load) | `load` | `load.scan` | 1 |
| 🧱 [码盘](#flujo-lpn-build) | `lpn_build` | `lpn.build` | 6 |
| 📦 [箱子上托](#flujo-lpn-nest) | `lpn_nest` | `lpn.nest` | 2 |
| 🚜 [整托移库](#flujo-lpn-move) | `lpn_move` | `lpn.move` | 2 |
| 🔒 [关闭托盘](#flujo-lpn-close) | `lpn_close` | `lpn.close` | 3 |
| 🪓 [拆托盘](#flujo-lpn-dismantle) | `lpn_dismantle` | `lpn.dismantle` | 2 |
| ↔️ [移库](#flujo-move) | `move` | `inventory.move` | 5 |
| 🚛 [门岗](#flujo-yard-check-in) | `yard_check_in` | `yard.check_in` | 8 |
| 🚚 [挪车](#flujo-yard-move) | `yard_move` | `yard.move_confirm` | 4 |
| ↩️ [接收退货](#flujo-return-receive) | `return_receive` | `rma.receive_line` | 7 |
| 🔍 [退货检验](#flujo-return-inspect) | `return_inspect` | `rma.inspect` | 8 |
| 🧩 [组套备料](#flujo-kit-stage) | `kit_stage` | `kit.stage` | 5 |
| 🎁 [组装组套](#flujo-kit-build) | `kit_build` | `kit.build` | 3 |

<a id="flujo-receive"></a>

## 📥 收货 (`receive`)

最后调用的命令：`receipt.receive_line` · 权限 `receipt.receive_line` · 不退出，循环执行.

前置步骤（一次性）：扫描月台 → 到货通知（ASN），如有 → 采购订单，没有 ASN 时填，然后用 `receipt.open` 打开。

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描商品 | `sku` | 扫码 | — |
| 2 | 数量 | `qty` | 录入数字 | 建议使用商品的数据; 建议值：1 |
| 3 | 单位（PZA、CAJA……），不按件时填 | `uom` | 输入 | 可以跳过; 收在"更多信息"后面 |
| 4 | 批次 | `lotCode` | 扫码 | 仅当 商品管理批次 时; 可以跳过; 建议使用商品的数据 |
| 5 | 效期 | `expiryDate` | 录入日期 | 仅当 商品管理效期 时; 可以跳过; 建议使用商品的数据 |
| 6 | 序列号 | `serial` | 扫码 | 仅当 商品管理序列号 时; 可以跳过 |
| 7 | 托盘标签（LPN） | `lpnCode` | 扫码 | 可以跳过; 收在"更多信息"后面 |
| 8 | 温度 °C | `temperatureC` | 录入数字 | 仅当 商品要求温度 时; 可以跳过 |
| 9 | 实际重量（kg），称重商品填写 | `actualWeightKg` | 录入数字 | 仅当 商品为称重商品 时; 可以跳过 |
| 10 | 其中破损几件 | `damagedQty` | 录入数字 | 可以跳过; 收在"更多信息"后面 |
| 11 | 破损原因 | `damageReason` | 选择 | 仅当 damagedQty 大于零 时; 可以跳过 |

完成时显示：*已收到 {qty} 件 {sku}[ 批次 {lotCode}][ 在托盘 {lpnCode} 上][（{damagedQty} 件破损）]。*

```mermaid
flowchart TD
  inicio(["点按 Recibir"])
  previo0["扫描月台"]
  previo1["到货通知（ASN），如有 （可以跳过）"]
  previo2["采购订单，没有 ASN 时填 （可以跳过）"]
  previo_cmd[["用 receipt.open 打开（一次）"]]
  p0["扫码: 扫描商品"]
  p1["录入数字: 数量 · 建议使用商品的数据 · 建议值：1"]
  d2{"点了'更多信息'吗？"}
  p2["输入: 单位（PZA、CAJA……），不按件时填 · 可以跳过 · 收在'更多信息'后面"]
  d3{"¿商品管理批次?"}
  p3["扫码: 批次 · 可以跳过 · 建议使用商品的数据"]
  d4{"¿商品管理效期?"}
  p4["录入日期: 效期 · 可以跳过 · 建议使用商品的数据"]
  d5{"¿商品管理序列号?"}
  p5["扫码: 序列号 · 可以跳过"]
  d6{"点了'更多信息'吗？"}
  p6["扫码: 托盘标签（LPN） · 可以跳过 · 收在'更多信息'后面"]
  d7{"¿商品要求温度?"}
  p7["录入数字: 温度 °C · 可以跳过"]
  d8{"¿商品为称重商品?"}
  p8["录入数字: 实际重量（kg），称重商品填写 · 可以跳过"]
  d9{"点了'更多信息'吗？"}
  p9["录入数字: 其中破损几件 · 可以跳过 · 收在'更多信息'后面"]
  d10{"¿damagedQty 大于零?"}
  p10["选择: 破损原因 · 可以跳过"]
  comando[["发送 receipt.receive_line"]]
  fin(["绿色提示：已收到 «qty» 件 «sku» 批次 «lotCode» 在托盘 «lpnCode» 上（«damagedQty» 件破损）。"])
  salida(["退出到菜单"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"是"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"是"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"是"| p5
  p5 --> d6
  d5 -->|"no"| d6
  d6 -->|"是"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"是"| p7
  p7 --> d8
  d7 -->|"no"| d8
  d8 -->|"是"| p8
  p8 --> d9
  d8 -->|"no"| d9
  d9 -->|"是"| p9
  p9 --> d10
  d9 -->|"no"| d10
  d10 -->|"是"| p10
  p10 --> comando
  d10 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p10
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-receive-pallet"></a>

## 🧱 整托收货 (`receive_pallet`)

最后调用的命令：`receipt.receive_lpn` · 权限 `receipt.receive_line` · 不退出，循环执行.

前置步骤（一次性）：扫描月台 → 到货通知（ASN），如有 → 采购订单，没有 ASN 时填，然后用 `receipt.open` 打开。

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描托盘标签（LPN） | `lpnCode` | 扫码 | — |
| 2 | 温度 °C | `temperatureC` | 录入数字 | 可以跳过 |

完成时显示：*托盘 {lpnCode} 已收货。*

```mermaid
flowchart TD
  inicio(["点按 Recibir tarima"])
  previo0["扫描月台"]
  previo1["到货通知（ASN），如有 （可以跳过）"]
  previo2["采购订单，没有 ASN 时填 （可以跳过）"]
  previo_cmd[["用 receipt.open 打开（一次）"]]
  p0["扫码: 扫描托盘标签（LPN）"]
  p1["录入数字: 温度 °C · 可以跳过"]
  comando[["发送 receipt.receive_lpn"]]
  fin(["绿色提示：托盘 «lpnCode» 已收货。"])
  salida(["退出到菜单"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p1
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-refuse"></a>

## ⛔ 月台拒收 (`refuse`)

最后调用的命令：`receipt.refuse` · 权限 `receipt.receive_line` · 不退出，循环执行.

前置步骤（一次性）：扫描月台 → 到货通知（ASN），如有 → 采购订单，没有 ASN 时填，然后用 `receipt.open` 打开。

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描商品 | `sku` | 扫码 | — |
| 2 | 拒收数量 | `qty` | 录入数字 | — |
| 3 | 原因 | `reason` | 选择 | — |
| 4 | 备注 | `note` | 输入 | 可以跳过; 收在"更多信息"后面 |

完成时显示：*已拒收 {qty} 件 {sku}（{reason}）。*

```mermaid
flowchart TD
  inicio(["点按 Rechazar en andén"])
  previo0["扫描月台"]
  previo1["到货通知（ASN），如有 （可以跳过）"]
  previo2["采购订单，没有 ASN 时填 （可以跳过）"]
  previo_cmd[["用 receipt.open 打开（一次）"]]
  p0["扫码: 扫描商品"]
  p1["录入数字: 拒收数量"]
  p2["选择: 原因"]
  d3{"点了'更多信息'吗？"}
  p3["输入: 备注 · 可以跳过 · 收在'更多信息'后面"]
  comando[["发送 receipt.refuse"]]
  fin(["绿色提示：已拒收 «qty» 件 «sku»（«reason»）。"])
  salida(["退出到菜单"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"是"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p3
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-receive-unknown"></a>

## ❓ 未知商品 (`receive_unknown`)

最后调用的命令：`receipt.receive_unknown` · 权限 `receipt.receive_line` · 不退出，循环执行.

前置步骤（一次性）：扫描月台 → 到货通知（ASN），如有 → 采购订单，没有 ASN 时填，然后用 `receipt.open` 打开。

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描或输入标签上的内容 | `scannedCode` | 扫码 | — |
| 2 | 数量 | `qty` | 录入数字 | — |
| 3 | 描述货物（颜色、品牌、包装） | `description` | 输入 | — |

完成时显示：*已把 {qty} 件 "{scannedCode}" 登记为未知商品。*

```mermaid
flowchart TD
  inicio(["点按 Artículo desconocido"])
  previo0["扫描月台"]
  previo1["到货通知（ASN），如有 （可以跳过）"]
  previo2["采购订单，没有 ASN 时填 （可以跳过）"]
  previo_cmd[["用 receipt.open 打开（一次）"]]
  p0["扫码: 扫描或输入标签上的内容"]
  p1["录入数字: 数量"]
  p2["输入: 描述货物（颜色、品牌、包装）"]
  comando[["发送 receipt.receive_unknown"]]
  fin(["绿色提示：已把 «qty» 件 '«scannedCode»' 登记为未知商品。"])
  salida(["退出到菜单"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p2
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-putaway-pallet"></a>

## 🏗️ 整托上架 (`putaway_pallet`)

最后调用的命令：`putaway.confirm_lpn` · 权限 `putaway.confirm` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描托盘（LPN） | `lpnCode` | 扫码 | — |
| 2 | 扫描目标库位 | `toLocationCode` | 扫码 | — |
| 3 | 原因（没放到建议库位时） | `overrideReason` | 输入 | 可以跳过 |

完成时显示：*托盘 {lpnCode} 已上架到 {toLocationCode}。*

```mermaid
flowchart TD
  inicio(["点按 Acomodar tarima"])
  p0["扫码: 扫描托盘（LPN）"]
  p1["扫码: 扫描目标库位"]
  p2["输入: 原因（没放到建议库位时） · 可以跳过"]
  comando[["发送 putaway.confirm_lpn"]]
  fin(["绿色提示：托盘 «lpnCode» 已上架到 «toLocationCode»。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p2
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-inspect"></a>

## 🔬 检验 (`inspect`)

最后调用的命令：`receipt.inspection_decide` · 权限 `receipt.inspection_decide` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描检验单（INS-…） | `inspectionNumber` | 扫码 | — |
| 2 | 检验结论 | `result` | 选择 | — |
| 3 | 合格数量（部分合格时） | `acceptedQty` | 录入数字 | 仅当 result 是 partial 时; 可以跳过 |
| 4 | 不合格数量（部分合格时） | `rejectedQty` | 录入数字 | 仅当 result 是 partial 时; 可以跳过 |
| 5 | 不合格品去向 | `disposition` | 选择 | 仅当 result 是 rejected 或 partial 时; 可以跳过 |
| 6 | 原因/备注 | `note` | 输入 | 可以跳过; 收在"更多信息"后面 |

完成时显示：*检验单 {inspectionNumber}：{result}。*

```mermaid
flowchart TD
  inicio(["点按 Inspeccionar"])
  p0["扫码: 扫描检验单（INS-…）"]
  p1["选择: 检验结论"]
  d2{"¿result 是 partial?"}
  p2["录入数字: 合格数量（部分合格时） · 可以跳过"]
  d3{"¿result 是 partial?"}
  p3["录入数字: 不合格数量（部分合格时） · 可以跳过"]
  d4{"¿result 是 rejected 或 partial?"}
  p4["选择: 不合格品去向 · 可以跳过"]
  d5{"点了'更多信息'吗？"}
  p5["输入: 原因/备注 · 可以跳过 · 收在'更多信息'后面"]
  comando[["发送 receipt.inspection_decide"]]
  fin(["绿色提示：检验单 «inspectionNumber»：«result»。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"是"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"是"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"是"| p5
  p5 --> comando
  d5 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p5
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-putaway"></a>

## 📦 上架 (`putaway`)

最后调用的命令：`putaway.confirm` · 权限 `putaway.confirm` · 处理 putaway 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描目标库位 | `toLocationCode` | 扫码 | — |
| 2 | 数量 | `qty` | 录入数字 | 可以跳过; 直接采用任务中的值，不询问 |
| 3 | 原因（没放到建议库位时） | `overrideReason` | 输入 | 仅当 toLocationCode 与任务要求的不符 时; 可以跳过 |

完成时显示：*已上架 {qty|task.qty} 个 {task.sku} 到 {toLocationCode}。*

```mermaid
flowchart TD
  inicio(["点按 Acomodar"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描目标库位"]
  p1["录入数字: 数量 · 可以跳过 · 直接采用任务中的值，不询问"]
  d2{"¿toLocationCode 与任务要求的不符?"}
  p2["输入: 原因（没放到建议库位时） · 可以跳过"]
  comando[["发送 putaway.confirm"]]
  fin(["绿色提示：已上架 «qty 或 task.qty» 个 «task.sku» 到 «toLocationCode»。"])
  salida(["退出到菜单"])
  x0>"库位已满 (putaway.report_full)"]
  x1>"暂停作业 (putaway.pause)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：提示并重新扫描"| p0
  p0 --> p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p2
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
  p0 -.->|"按钮"| x1
  x1 -.-> salida
```

<a id="flujo-pick"></a>

## 🛒 拣货 (`pick`)

最后调用的命令：`pick.confirm` · 权限 `pick.confirm` · 处理 pick 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描库位 | `locationCode` | 扫码 | — |
| 2 | 扫描商品 | `sku` | 扫码 | — |
| 3 | 批次 | `lotCode` | 扫码 | 仅当 任务带有 lot code 时; 可以跳过 |
| 4 | 数量 | `qty` | 录入数字 | 任务要求数量为 1 时不询问 |
| 5 | 实际重量（kg），称重商品填写 | `actualWeightKg` | 录入数字 | 仅当 任务带有 catch weight 时; 可以跳过 |

完成时显示：*已从 {locationCode} 拣出 {qty} 件 {sku}。*

```mermaid
flowchart TD
  inicio(["点按 Surtir"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描库位"]
  p1["扫码: 扫描商品"]
  d2{"¿任务带有 lot code?"}
  p2["扫码: 批次 · 可以跳过"]
  p3["录入数字: 数量 · 任务要求数量为 1 时不询问"]
  d4{"¿任务带有 catch weight?"}
  p4["录入数字: 实际重量（kg），称重商品填写 · 可以跳过"]
  comando[["发送 pick.confirm"]]
  fin(["绿色提示：已从 «locationCode» 拣出 «qty» 件 «sku»。"])
  salida(["退出到菜单"])
  x0>"上报缺货 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：提示并重新扫描"| p0
  p0 --> p1
  p1 -.->|"不一致：提示并重新扫描"| p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 -.->|"不一致：提示并重新扫描"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"是"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p4
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
```

<a id="flujo-pick-cluster"></a>

## 🛒 拣货车拣货 (`pick_cluster`)

最后调用的命令：`pick.confirm` · 权限 `pick.confirm` · 处理 pick 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描库位 | `locationCode` | 扫码 | — |
| 2 | 扫描商品 | `sku` | 扫码 | — |
| 3 | 批次 | `lotCode` | 扫码 | 仅当 任务带有 lot code 时; 可以跳过 |
| 4 | 数量 | `qty` | 录入数字 | 任务要求数量为 1 时不询问 |
| 5 | 扫描订单容器 | `containerCode` | 扫码 | — |

完成时显示：*已从 {locationCode} 拣出 {qty} 件 {sku} 到容器 {containerCode}。*

```mermaid
flowchart TD
  inicio(["点按 Surtir a carrito"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描库位"]
  p1["扫码: 扫描商品"]
  d2{"¿任务带有 lot code?"}
  p2["扫码: 批次 · 可以跳过"]
  p3["录入数字: 数量 · 任务要求数量为 1 时不询问"]
  p4["扫码: 扫描订单容器"]
  comando[["发送 pick.confirm"]]
  fin(["绿色提示：已从 «locationCode» 拣出 «qty» 件 «sku» 到容器 «containerCode»。"])
  salida(["退出到菜单"])
  x0>"上报缺货 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：提示并重新扫描"| p0
  p0 --> p1
  p1 -.->|"不一致：提示并重新扫描"| p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 -.->|"不一致：提示并重新扫描"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 -.->|"不一致：提示并重新扫描"| p4
  p4 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p4
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
```

<a id="flujo-pick-over"></a>

## ➕ 多拣 (`pick_over`)

最后调用的命令：`pick.confirm` · 权限 `pick.confirm` · 处理 pick 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描库位 | `locationCode` | 扫码 | — |
| 2 | 扫描商品 | `sku` | 扫码 | — |
| 3 | 批次 | `lotCode` | 扫码 | 仅当 任务带有 lot code 时; 可以跳过 |
| 4 | 实际拿取数量 | `qty` | 录入数字 | 录入两次 |
| 5 | 确认多拿了吗？ | `confirmOverPick` | 选择 | — |

完成时显示：*已从 {locationCode} 拣出 {qty} 件 {sku}（多拣，已确认）。*

```mermaid
flowchart TD
  inicio(["点按 Surtí de más"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描库位"]
  p1["扫码: 扫描商品"]
  d2{"¿任务带有 lot code?"}
  p2["扫码: 批次 · 可以跳过"]
  p3["录入数字: 实际拿取数量 · 录入两次"]
  p4["选择: 确认多拿了吗？"]
  comando[["发送 pick.confirm"]]
  fin(["绿色提示：已从 «locationCode» 拣出 «qty» 件 «sku»（多拣，已确认）。"])
  salida(["退出到菜单"])
  x0>"上报缺货 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：提示并重新扫描"| p0
  p0 --> p1
  p1 -.->|"不一致：提示并重新扫描"| p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 -.->|"不一致：提示并重新扫描"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p4
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
```

<a id="flujo-pick-empty"></a>

## 🕳️ 库位为空 (`pick_empty`)

最后调用的命令：`pick.location_empty` · 权限 `pick.location_empty` · 处理 pick 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描空库位 | `locationCode` | 扫码 | — |
| 2 | 备注 | `reason` | 输入 | 可以跳过; 收在"更多信息"后面 |

完成时显示：*已上报库位 {locationCode} 为空。*

```mermaid
flowchart TD
  inicio(["点按 Ubicación vacía"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描空库位"]
  d1{"点了'更多信息'吗？"}
  p1["输入: 备注 · 可以跳过 · 收在'更多信息'后面"]
  comando[["发送 pick.location_empty"]]
  fin(["绿色提示：已上报库位 «locationCode» 为空。"])
  salida(["退出到菜单"])
  x0>"上报缺货 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：提示并重新扫描"| p0
  p0 --> d1
  d1 -->|"是"| p1
  p1 --> comando
  d1 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p1
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
```

<a id="flujo-pick-damaged"></a>

## 💥 商品破损 (`pick_damaged`)

最后调用的命令：`pick.damaged` · 权限 `pick.damaged` · 处理 pick 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描库位 | `locationCode` | 扫码 | — |
| 2 | 扫描破损的商品 | `sku` | 扫码 | — |
| 3 | 破损件数 | `damagedQty` | 录入数字 | — |
| 4 | 哪里破损 | `reason` | 输入 | — |

完成时显示：*已上报 {locationCode} 有 {damagedQty} 件 {sku} 破损。*

```mermaid
flowchart TD
  inicio(["点按 Artículo dañado"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描库位"]
  p1["扫码: 扫描破损的商品"]
  p2["录入数字: 破损件数"]
  p3["输入: 哪里破损"]
  comando[["发送 pick.damaged"]]
  fin(["绿色提示：已上报 «locationCode» 有 «damagedQty» 件 «sku» 破损。"])
  salida(["退出到菜单"])
  x0>"上报缺货 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：提示并重新扫描"| p0
  p0 --> p1
  p1 -.->|"不一致：提示并重新扫描"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p3
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
```

<a id="flujo-pick-alternate"></a>

## ↪️ 从其他库位拣货 (`pick_alternate`)

最后调用的命令：`pick.from_alternate` · 权限 `pick.from_alternate` · 处理 pick 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描取货库位 | `locationCode` | 扫码 | — |
| 2 | 扫描商品 | `sku` | 扫码 | — |
| 3 | 数量 | `qty` | 录入数字 | 任务要求数量为 1 时不询问 |
| 4 | 原因 | `reason` | 输入 | — |

完成时显示：*已从 {locationCode}（替代库位）拣出 {qty} 件 {sku}。*

```mermaid
flowchart TD
  inicio(["点按 Surtir de otra ubicación"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描取货库位"]
  p1["扫码: 扫描商品"]
  p2["录入数字: 数量 · 任务要求数量为 1 时不询问"]
  p3["输入: 原因"]
  comando[["发送 pick.from_alternate"]]
  fin(["绿色提示：已从 «locationCode»（替代库位）拣出 «qty» 件 «sku»。"])
  salida(["退出到菜单"])
  x0>"上报缺货 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 -.->|"不一致：提示并重新扫描"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p3
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
```

<a id="flujo-pick-substitute"></a>

## 🔄 替代商品 (`pick_substitute`)

最后调用的命令：`pick.substitute` · 权限 `pick.substitute` · 处理 pick 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描替代品所在库位 | `locationCode` | 扫码 | — |
| 2 | 扫描替代品 | `sku` | 扫码 | — |
| 3 | 批次 | `lotCode` | 扫码 | 仅当 商品管理批次 时; 可以跳过 |
| 4 | 替代品数量 | `qty` | 录入数字 | — |
| 5 | 原因 | `reason` | 输入 | — |

完成时显示：*已替代：从 {locationCode} 拣 {qty} 件 {sku}。*

```mermaid
flowchart TD
  inicio(["点按 Sustituir artículo"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描替代品所在库位"]
  p1["扫码: 扫描替代品"]
  d2{"¿商品管理批次?"}
  p2["扫码: 批次 · 可以跳过"]
  p3["录入数字: 替代品数量"]
  p4["输入: 原因"]
  comando[["发送 pick.substitute"]]
  fin(["绿色提示：已替代：从 «locationCode» 拣 «qty» 件 «sku»。"])
  salida(["退出到菜单"])
  x0>"上报缺货 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p4
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
```

<a id="flujo-pick-undo"></a>

## ↩️ 撤销拣货 (`pick_undo`)

最后调用的命令：`pick.undo` · 权限 `pick.undo` · 处理 pick 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 放回库位的数量 | `qty` | 录入数字 | 录入两次 |
| 2 | 发生了什么 | `reason` | 输入 | — |

完成时显示：*已把 {qty} 件 {task.sku} 放回 {task.from_location}。*

```mermaid
flowchart TD
  inicio(["点按 Deshacer surtido"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["录入数字: 放回库位的数量 · 录入两次"]
  p1["输入: 发生了什么"]
  comando[["发送 pick.undo"]]
  fin(["绿色提示：已把 «qty» 件 «task.sku» 放回 «task.from_location»。"])
  salida(["退出到菜单"])
  x0>"上报缺货 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p1
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
```

<a id="flujo-replenish"></a>

## 🔁 补货 (`replenish`)

最后调用的命令：`replenish.confirm` · 权限 `replenish.confirm` · 处理 replenish 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描拣货库位 | `toLocationCode` | 扫码 | — |

完成时显示：*已在 {toLocationCode} 补货 {task.sku}[：{result.qty|task.qty} 件]。*

```mermaid
flowchart TD
  inicio(["点按 Reabastecer"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描拣货库位"]
  comando[["发送 replenish.confirm"]]
  fin(["绿色提示：已在 «toLocationCode» 补货 «task.sku»：«result.qty 或 task.qty» 件。"])
  salida(["退出到菜单"])
  x0>"来源无库存 (replenish.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：提示并重新扫描"| p0
  p0 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p0
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
  p0 -.->|"按钮"| x0
  x0 -.-> salida
```

<a id="flujo-count"></a>

## 🔢 盘点 (`count`)

最后调用的命令：`count.submit` · 权限 `count.submit` · 处理 count 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描商品 | `sku` | 扫码 | — |
| 2 | 批次 | `lotCode` | 扫码 | 仅当 商品管理批次 时; 可以跳过 |
| 3 | 盘点数量 | `qty` | 录入数字 | — |

完成时显示：*{task.from_location|task.to_location} 的盘点已提交：{lineCount} 行。*

```mermaid
flowchart TD
  inicio(["点按 Contar"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描商品"]
  d1{"¿商品管理批次?"}
  p1["扫码: 批次 · 可以跳过"]
  p2["录入数字: 盘点数量"]
  comando[["完成：用所有行发送 count.submit"]]
  fin(["绿色提示：«task.from_location 或 task.to_location» 的盘点已提交：«lineCount» 行。"])
  salida(["退出到菜单"])
  inicio --> tarea
  tarea --> p0
  p0 --> d1
  d1 -->|"是"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 -.->|"另一行"| p0
  p2 -->|"完成"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p2
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
```

<a id="flujo-transfer-receive"></a>

## 🚚 接收调拨 (`transfer_receive`)

最后调用的命令：`inventory.transfer_receive` · 权限 `inventory.transfer_receive` · 不退出，循环执行.

前置步骤（一次性）：扫描调拨单号，然后用 `inventory.transfer_receipt_start` 打开。

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描商品 | `sku` | 扫码 | — |
| 2 | 批次 | `lotCode` | 扫码 | 仅当 商品管理批次 时; 可以跳过 |
| 3 | 数量 | `qty` | 录入数字 | 建议值：1 |
| 4 | 扫描放货的库位 | `toLocationCode` | 扫码 | — |
| 5 | 状态：填 bueno（完好）或 dañado（破损） | `condition` | 输入 | 可以跳过; 收在"更多信息"后面; 建议值：bueno |

完成时显示：*已在 {toLocationCode} 收到调拨的 {qty} 件 {sku}[ 批次 {lotCode}]。*

```mermaid
flowchart TD
  inicio(["点按 Recibir traspaso"])
  previo0["扫描调拨单号"]
  previo_cmd[["用 inventory.transfer_receipt_start 打开（一次）"]]
  p0["扫码: 扫描商品"]
  d1{"¿商品管理批次?"}
  p1["扫码: 批次 · 可以跳过"]
  p2["录入数字: 数量 · 建议值：1"]
  p3["扫码: 扫描放货的库位"]
  d4{"点了'更多信息'吗？"}
  p4["输入: 状态：填 bueno（完好）或 dañado（破损） · 可以跳过 · 收在'更多信息'后面 · 建议值：bueno"]
  comando[["发送 inventory.transfer_receive"]]
  fin(["绿色提示：已在 «toLocationCode» 收到调拨的 «qty» 件 «sku» 批次 «lotCode»。"])
  salida(["退出到菜单"])
  inicio --> previo0
  previo0 --> previo_cmd
  previo_cmd --> p0
  p0 --> d1
  d1 -->|"是"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 --> p3
  p3 --> d4
  d4 -->|"是"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p4
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-load"></a>

## 🚚 扫码装车 (`load`)

最后调用的命令：`load.scan` · 权限 `load.scan` · 不退出，循环执行.

前置步骤（一次性）：扫描装车单 → 扫描月台，然后用 `load.start` 打开。

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描要装车的箱子或托盘 | `containerCode` | 扫码 | — |

完成时显示：*已把 {containerCode} 装上车。*

```mermaid
flowchart TD
  inicio(["点按 Cargar camión"])
  previo0["扫描装车单"]
  previo1["扫描月台"]
  previo_cmd[["用 load.start 打开（一次）"]]
  p0["扫码: 扫描要装车的箱子或托盘"]
  comando[["发送 load.scan"]]
  fin(["绿色提示：已把 «containerCode» 装上车。"])
  salida(["退出到菜单"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p0
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-lpn-build"></a>

## 🧱 码盘 (`lpn_build`)

最后调用的命令：`lpn.build` · 权限 `lpn.build` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描码盘位置 | `locationCode` | 扫码 | — |
| 2 | 扫描托盘标签（留空 = 新托盘） | `lpnCode` | 扫码 | 可以跳过 |
| 3 | 托盘类型（GMA-48X40、EUR-1200X800……） | `typeCode` | 输入 | 可以跳过; 收在"更多信息"后面 |
| 4 | 扫描商品或箱码 | `sku` | 扫码 | — |
| 5 | 批次 | `lotCode` | 扫码 | 仅当 商品管理批次 时; 可以跳过 |
| 6 | 数量（按所扫条码的单位） | `qty` | 录入数字 | 录入两次 |

完成时显示：*已把 {qty} 个 {sku} 加到托盘 {lpnCode|result.lpnCode|result.code}。*

```mermaid
flowchart TD
  inicio(["点按 Armar tarima"])
  p0["扫码: 扫描码盘位置"]
  p1["扫码: 扫描托盘标签（留空 = 新托盘） · 可以跳过"]
  d2{"点了'更多信息'吗？"}
  p2["输入: 托盘类型（GMA-48X40、EUR-1200X800……） · 可以跳过 · 收在'更多信息'后面"]
  p3["扫码: 扫描商品或箱码"]
  d4{"¿商品管理批次?"}
  p4["扫码: 批次 · 可以跳过"]
  p5["录入数字: 数量（按所扫条码的单位） · 录入两次"]
  comando[["发送 lpn.build"]]
  fin(["绿色提示：已把 «qty» 个 «sku» 加到托盘 «lpnCode 或 result.lpnCode 或 result.code»。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"是"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p5
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-lpn-nest"></a>

## 📦 箱子上托 (`lpn_nest`)

最后调用的命令：`lpn.nest` · 权限 `lpn.nest` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描托盘 | `parentLpnCode` | 扫码 | — |
| 2 | 扫描要放上去的箱子 | `lpnCode` | 扫码 | — |

完成时显示：*箱子 {lpnCode} 已放上托盘 {parentLpnCode}。*

```mermaid
flowchart TD
  inicio(["点按 Caja a tarima"])
  p0["扫码: 扫描托盘"]
  p1["扫码: 扫描要放上去的箱子"]
  comando[["发送 lpn.nest"]]
  fin(["绿色提示：箱子 «lpnCode» 已放上托盘 «parentLpnCode»。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p1
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-lpn-move"></a>

## 🚜 整托移库 (`lpn_move`)

最后调用的命令：`lpn.move` · 权限 `lpn.move` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描托盘（LPN） | `lpnCode` | 扫码 | — |
| 2 | 扫描目标库位 | `toLocationCode` | 扫码 | — |

完成时显示：*托盘 {lpnCode} 已移到 {toLocationCode}。*

```mermaid
flowchart TD
  inicio(["点按 Mover tarima completa"])
  p0["扫码: 扫描托盘（LPN）"]
  p1["扫码: 扫描目标库位"]
  comando[["发送 lpn.move"]]
  fin(["绿色提示：托盘 «lpnCode» 已移到 «toLocationCode»。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p1
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-lpn-close"></a>

## 🔒 关闭托盘 (`lpn_close`)

最后调用的命令：`lpn.close` · 权限 `lpn.close` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描托盘 | `lpnCode` | 扫码 | — |
| 2 | 实测高度（cm），量过就填 | `heightCm` | 录入数字 | 可以跳过; 收在"更多信息"后面 |
| 3 | 过磅重量（kg），称过就填 | `weightKg` | 录入数字 | 可以跳过; 收在"更多信息"后面 |

完成时显示：*托盘 {lpnCode} 已关闭。*

```mermaid
flowchart TD
  inicio(["点按 Cerrar tarima"])
  p0["扫码: 扫描托盘"]
  d1{"点了'更多信息'吗？"}
  p1["录入数字: 实测高度（cm），量过就填 · 可以跳过 · 收在'更多信息'后面"]
  d2{"点了'更多信息'吗？"}
  p2["录入数字: 过磅重量（kg），称过就填 · 可以跳过 · 收在'更多信息'后面"]
  comando[["发送 lpn.close"]]
  fin(["绿色提示：托盘 «lpnCode» 已关闭。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> d1
  d1 -->|"是"| p1
  p1 --> d2
  d1 -->|"no"| d2
  d2 -->|"是"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p2
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-lpn-dismantle"></a>

## 🪓 拆托盘 (`lpn_dismantle`)

最后调用的命令：`lpn.dismantle` · 权限 `lpn.dismantle` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描要拆的托盘 | `lpnCode` | 扫码 | — |
| 2 | 原因 | `reason` | 输入 | — |

完成时显示：*托盘 {lpnCode} 已拆。*

```mermaid
flowchart TD
  inicio(["点按 Desarmar tarima"])
  p0["扫码: 扫描要拆的托盘"]
  p1["输入: 原因"]
  comando[["发送 lpn.dismantle"]]
  fin(["绿色提示：托盘 «lpnCode» 已拆。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p1
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-move"></a>

## ↔️ 移库 (`move`)

最后调用的命令：`inventory.move` · 权限 `inventory.move` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描来源库位 | `fromLocationCode` | 扫码 | — |
| 2 | 扫描商品 | `sku` | 扫码 | — |
| 3 | 批次 | `lotCode` | 扫码 | 仅当 商品管理批次 时; 可以跳过 |
| 4 | 数量 | `qty` | 录入数字 | — |
| 5 | 扫描目标库位 | `toLocationCode` | 扫码 | — |

完成时显示：*已把 {result.qty|qty} 件 {sku}[ 批次 {lotCode}] 从 {fromLocationCode} 移到 {toLocationCode}。*

```mermaid
flowchart TD
  inicio(["点按 Mover"])
  p0["扫码: 扫描来源库位"]
  p1["扫码: 扫描商品"]
  d2{"¿商品管理批次?"}
  p2["扫码: 批次 · 可以跳过"]
  p3["录入数字: 数量"]
  p4["扫码: 扫描目标库位"]
  comando[["发送 inventory.move"]]
  fin(["绿色提示：已把 «result.qty 或 qty» 件 «sku» 批次 «lotCode» 从 «fromLocationCode» 移到 «toLocationCode»。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p4
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-yard-check-in"></a>

## 🚛 门岗 (`yard_check_in`)

最后调用的命令：`yard.check_in` · 权限 `yard.check_in` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描或输入挂车号 | `number` | 扫码 | — |
| 2 | 承运商 | `carrierCode` | 扫码 | 可以跳过 |
| 3 | 重车还是空车？ | `loadState` | 选择 | — |
| 4 | 扫描封签 | `sealNumber` | 扫码 | 可以跳过 |
| 5 | 预约参考号（ASN 或发运单），如有 | `appointmentReference` | 扫码 | 可以跳过 |
| 6 | 车牌号 | `plate` | 输入 | 可以跳过 |
| 7 | 司机姓名 | `driverName` | 输入 | 可以跳过 |
| 8 | 设备类型 | `kind` | 选择 | 建议值：trailer |

完成时显示：*已登记入场：{number}（{loadState}）。*

```mermaid
flowchart TD
  inicio(["点按 Caseta"])
  p0["扫码: 扫描或输入挂车号"]
  p1["扫码: 承运商 · 可以跳过"]
  p2["选择: 重车还是空车？"]
  p3["扫码: 扫描封签 · 可以跳过"]
  p4["扫码: 预约参考号（ASN 或发运单），如有 · 可以跳过"]
  p5["输入: 车牌号 · 可以跳过"]
  p6["输入: 司机姓名 · 可以跳过"]
  p7["选择: 设备类型 · 建议值：trailer"]
  comando[["发送 yard.check_in"]]
  fin(["绿色提示：已登记入场：«number»（«loadState»）。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> p3
  p3 --> p4
  p4 --> p5
  p5 --> p6
  p6 --> p7
  p7 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p7
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-yard-move"></a>

## 🚚 挪车 (`yard_move`)

最后调用的命令：`yard.move_confirm` · 权限 `yard.move_confirm` · 处理 yard_move 类任务.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描挂车 | `number` | 扫码 | — |
| 2 | 扫描当前位置（停车位或月台门） | `fromCode` | 扫码 | — |
| 3 | 扫描停放位置 | `toCode` | 扫码 | — |
| 4 | 原因（与任务目的地不同时） | `overrideReason` | 输入 | 仅当 toCode 与任务要求的不符 时; 可以跳过 |

完成时显示：*挂车 {number} 已移到 {toCode}。*

```mermaid
flowchart TD
  inicio(["点按 Mover remolque"])
  tarea["从列表中领取任务（或完成上一个后自动分配）"]
  p0["扫码: 扫描挂车"]
  p1["扫码: 扫描当前位置（停车位或月台门）"]
  p2["扫码: 扫描停放位置"]
  d3{"¿toCode 与任务要求的不符?"}
  p3["输入: 原因（与任务目的地不同时） · 可以跳过"]
  comando[["发送 yard.move_confirm"]]
  fin(["绿色提示：挂车 «number» 已移到 «toCode»。"])
  salida(["退出到菜单"])
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：提示并重新扫描"| p0
  p0 --> p1
  p1 -.->|"不一致：提示并重新扫描"| p1
  p1 --> p2
  p2 -.->|"不一致：提示并重新扫描"| p2
  p2 --> d3
  d3 -->|"是"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p3
  comando --> fin
  fin -.->|"下一个任务"| tarea
  fin --> salida
```

<a id="flujo-return-receive"></a>

## ↩️ 接收退货 (`return_receive`)

最后调用的命令：`rma.receive_line` · 权限 `rma.receive_line` · 不退出，循环执行.

前置步骤（一次性）：扫描退货台 → 扫描 RMA，然后用 `rma.receive_open` 打开。

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描商品 | `sku` | 扫码 | — |
| 2 | 数量 | `qty` | 录入数字 | 建议值：1 |
| 3 | 批次 | `lotCode` | 扫码 | 仅当 商品管理批次 时; 可以跳过 |
| 4 | 效期 | `expiryDate` | 录入日期 | 仅当 商品管理效期 时; 可以跳过 |
| 5 | 序列号 | `serial` | 扫码 | 仅当 商品管理序列号 时; 可以跳过 |
| 6 | 到货时状况如何？ | `condition` | 选择 | 建议值：good |
| 7 | 备注 | `note` | 输入 | 可以跳过; 收在"更多信息"后面 |

完成时显示：*已在退货中收到 {qty} 件 {sku}（{condition}）。*

```mermaid
flowchart TD
  inicio(["点按 Recibir devolución"])
  previo0["扫描退货台"]
  previo1["扫描 RMA （可以跳过）"]
  previo_cmd[["用 rma.receive_open 打开（一次）"]]
  p0["扫码: 扫描商品"]
  p1["录入数字: 数量 · 建议值：1"]
  d2{"¿商品管理批次?"}
  p2["扫码: 批次 · 可以跳过"]
  d3{"¿商品管理效期?"}
  p3["录入日期: 效期 · 可以跳过"]
  d4{"¿商品管理序列号?"}
  p4["扫码: 序列号 · 可以跳过"]
  p5["选择: 到货时状况如何？ · 建议值：good"]
  d6{"点了'更多信息'吗？"}
  p6["输入: 备注 · 可以跳过 · 收在'更多信息'后面"]
  comando[["发送 rma.receive_line"]]
  fin(["绿色提示：已在退货中收到 «qty» 件 «sku»（«condition»）。"])
  salida(["退出到菜单"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"是"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"是"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> d6
  d6 -->|"是"| p6
  p6 --> comando
  d6 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p6
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-return-inspect"></a>

## 🔍 退货检验 (`return_inspect`)

最后调用的命令：`rma.inspect` · 权限 `rma.inspect` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描 RMA | `rmaNumber` | 扫码 | — |
| 2 | 扫描商品 | `sku` | 扫码 | — |
| 3 | 批次 | `lotCode` | 扫码 | 仅当 商品管理批次 时; 可以跳过 |
| 4 | 序列号 | `serial` | 扫码 | 仅当 商品管理序列号 时; 可以跳过 |
| 5 | 数量 | `qty` | 录入数字 | 建议值：1 |
| 6 | 去向 | `disposition` | 选择 | — |
| 7 | 目标库位（恢复为可用时） | `toLocationCode` | 扫码 | 仅当 disposition 是 restock 时; 可以跳过 |
| 8 | 原因 | `reason` | 输入 | 可以跳过; 收在"更多信息"后面 |

完成时显示：*退货 {rmaNumber}：{qty} 个 {sku} 去往 {disposition}。*

```mermaid
flowchart TD
  inicio(["点按 Inspeccionar devolución"])
  p0["扫码: 扫描 RMA"]
  p1["扫码: 扫描商品"]
  d2{"¿商品管理批次?"}
  p2["扫码: 批次 · 可以跳过"]
  d3{"¿商品管理序列号?"}
  p3["扫码: 序列号 · 可以跳过"]
  p4["录入数字: 数量 · 建议值：1"]
  p5["选择: 去向"]
  d6{"¿disposition 是 restock?"}
  p6["扫码: 目标库位（恢复为可用时） · 可以跳过"]
  d7{"点了'更多信息'吗？"}
  p7["输入: 原因 · 可以跳过 · 收在'更多信息'后面"]
  comando[["发送 rma.inspect"]]
  fin(["绿色提示：退货 «rmaNumber»：«qty» 个 «sku» 去往 «disposition»。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"是"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"是"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> p5
  p5 --> d6
  d6 -->|"是"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"是"| p7
  p7 --> comando
  d7 -->|"no"| comando
  comando -.->|"服务器拒绝：红色提示并更正"| p7
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-kit-stage"></a>

## 🧩 组套备料 (`kit_stage`)

最后调用的命令：`kit.stage` · 权限 `kit.stage` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描组套单 | `woNumber` | 扫码 | — |
| 2 | 扫描来源库位 | `fromLocationCode` | 扫码 | — |
| 3 | 扫描组件 | `sku` | 扫码 | — |
| 4 | 批次 | `lotCode` | 扫码 | 仅当 商品管理批次 时; 可以跳过 |
| 5 | 数量 | `qty` | 录入数字 | — |

完成时显示：*已把 {qty} 个 {sku} 送到组套单 {woNumber}。*

```mermaid
flowchart TD
  inicio(["点按 Llevar componentes"])
  p0["扫码: 扫描组套单"]
  p1["扫码: 扫描来源库位"]
  p2["扫码: 扫描组件"]
  d3{"¿商品管理批次?"}
  p3["扫码: 批次 · 可以跳过"]
  p4["录入数字: 数量"]
  comando[["发送 kit.stage"]]
  fin(["绿色提示：已把 «qty» 个 «sku» 送到组套单 «woNumber»。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"是"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p4
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

<a id="flujo-kit-build"></a>

## 🎁 组装组套 (`kit_build`)

最后调用的命令：`kit.build` · 权限 `kit.build` · 不退出，循环执行.

| # | 页面 | 字段 | 类型 | 备注 |
|---|---|---|---|---|
| 1 | 扫描组套单 | `woNumber` | 扫码 | — |
| 2 | 已组装套数 | `qty` | 录入数字 | 建议值：1 |
| 3 | 组套批次 | `kitLotCode` | 扫码 | 可以跳过 |

完成时显示：*组套单 {woNumber} 已组装 {qty} 套。*

```mermaid
flowchart TD
  inicio(["点按 Armar kit"])
  p0["扫码: 扫描组套单"]
  p1["录入数字: 已组装套数 · 建议值：1"]
  p2["扫码: 组套批次 · 可以跳过"]
  comando[["发送 kit.build"]]
  fin(["绿色提示：组套单 «woNumber» 已组装 «qty» 套。"])
  salida(["退出到菜单"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"服务器拒绝：红色提示并更正"| p2
  comando --> fin
  fin -.->|"下一个"| p0
  fin --> salida
```

