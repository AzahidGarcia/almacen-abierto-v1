<!-- fuente: docs/manuales/disenador.md 2f3eae2d3eef -->
# 流程与流程模板设计器

[Español](../../manuales/disenador.md) · [English](../../en/manuales/disenador.md) · **简体中文** · [日本語](../../ja/manuales/disenador.md) · [Português](../../pt-BR/manuales/disenador.md) · [Deutsch](../../de/manuales/disenador.md)

> 本手册的截图显示的是西班牙语界面。如果哪里读起来别扭，欢迎提 issue 告诉我们怎么改。

## 一屏速览

- **这是什么：** 设计器（`/disenador`）的手册：不写代码就能修改 RF 扫码枪的流程和系统的流程模板，检查、保存为草稿、发布、回退到某个版本，每项功能配一张截图。
- **直接跳到：** [1. 谁能做什么](#1-谁能做什么) · [2. 扫码枪（RF）](#2-扫码枪rf逐项功能) · [3. 组合命令和文字](#3-组合命令和文字) · [4. 系统流程](#4-系统流程) · [7. 写给技术人员](#7-写给技术人员)

**设计器**（菜单 **流程设计器**，路由 `/disenador`）让你不写代码就能查看和修改系统的工作方式：

- **扫码枪（RF）**：操作员终端上的每个流程（收货、拣货、移库、关闭托盘……）都画成图，外加**组合命令**（宏）和**命令文字**。
- **系统流程**：仓库的完整流程（收货、上架、循环盘点、拣货与发运、补货、退货、调拨、集成与事件）及其各个环节。

每项修改都会**在保存前检查**：如果某处会破坏流程，检查会在对应步骤上标出并说明原因，且不允许保存。保存下来的是**草稿**，在**发布**之前什么都不会改变；每个已发布的版本都可以**回退**。页面上从不执行代码：保存的是数据，由服务器对照已有的命令来校验。

本手册逐项功能讲解，每项配一张截图。每条规则具体检查什么，见[管理手册，12.5](administracion/estandar.md#125-流程设计器查看和修改扫码枪的流程)；不影响作业地上线变更的习惯，见[最佳实践](buenas-practicas.md)。

> 截图来自标准演示（ALI 仓库，数据为虚构），桌面版；平板也有截图（把图片地址中的 `escritorio` 换成 `tableta`）。截图由 CI 在每次变更时生成（`apps/e2e/capturas/asistente-disenador.capturas.ts`）。

**目录：** [1. 谁能做什么](#1-谁能做什么) · [2. 扫码枪（RF），逐项功能](#2-扫码枪rf逐项功能) · [3. 组合命令和文字](#3-组合命令和文字) · [4. 系统流程](#4-系统流程) · [5. 配合助手](#5-配合助手) · [6. 最佳实践](#6-最佳实践) · [7. 写给技术人员](#7-写给技术人员)

---

## 1. 谁能做什么

权限按角色分配（**角色与权限** 页面）。出厂角色的情况：

| 角色 | 能做 | 不能做 |
|---|---|---|
| **管理员**（`*`） | 查看、检查、保存草稿、发布和回退流程及流程模板；创建宏和命令文字 | 发布有错误的东西；不写原因就去掉一次实物扫码（会记入审计）；把删除、归档、调整或需要审批的命令放进宏；写代码 |
| **主管** 和 **审计**（`view.*`） | 查看每个流程的图、版本和文档 | 检查、保存、发布或回退：页面对这些角色**只读**，并提示该申请哪项权限 |
| **现场作业**、**场院**、**技术支持** | 在设计器里什么都不能做（菜单里看不到） | 在扫码枪上使用已发布的流程 |

扫码枪的权限：`view.flows`（查看）、`flow.validate`（检查）、`flow.edit`（保存草稿）、`flow.publish`（发布和回退）。宏：`macro.edit`、`macro.publish`、`macro.run`。文字：`command_text.publish`。系统流程使用自己的 `process.*` 命令，规则与扫码枪的相同（完整列表见[权限参考](../../referencia/permisos.md)）。

如果有多人做设计，请开启设置 `flows.publish_requires_approval`：发布和回退会变成申请，由另一个人在 **审批** 里批准。

## 2. 扫码枪（RF），逐项功能

```mermaid
flowchart TD
  A(["设计器 → 扫码枪（RF）"]) --> B["从列表中选一个流程"]
  B --> C["流程图：开始、各个页面、<br/>命令和绿色提示"]
  C --> D["添加、移动、设置或移除步骤"]
  D --> E["自动检查<br/>（flow.validate）"]
  E --> F{"有错误吗？"}
  F -->|有| G["在步骤上标出<br/>且不允许保存"]
  G --> D
  F -->|没有| H["保存草稿<br/>（扫码枪不变）"]
  H --> I["发布<br/>（扫码枪开始使用）"]
  I --> J["版本"]
  J -.->|出了问题| K(["恢复到此版本<br/>或恢复为出厂版"])
```

### 2.1 流程列表

打开设计器后，**扫码枪（RF）** 标签页左侧显示 **流程** 列表：每个流程带有图标、来源（**出厂版**、**组织版** 或 **仓库版**），以及已发布的版本或草稿。在上方选择这项修改是针对 **整个组织**，还是 **仅当前所选仓库**（仓库版优先于组织版，组织版优先于出厂版）。

![扫码枪的流程列表](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-flujos.png?raw=true)

### 2.2 流程图

点一个流程（截图中是 **移库**）查看它的图：从上到下依次是开始、每个页面及其要求的内容（扫码、数字、文字、日期或选择）、最后发送的命令，以及绿色提示。每个页面下方会注明它能否跳过、是否只在某个条件下出现，或是否放在 **更多信息** 后面。图的上方显示 **没有问题：流程搭建正确**，或者列出需要修正的地方。这张图由运行扫码枪的同一个引擎生成：你看到的就是现场实际发生的。

![移库流程图](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-diagrama.png?raw=true)

### 2.3 添加步骤

两个步骤之间有一个 **+ 添加步骤** 按钮。新步骤出现时，它的 **设置步骤** 表单是打开的：选择 **命令字段**（列表会标明哪些是必填的）、**显示给操作人员的文字**、类型、能否跳过、建议值、什么时候询问，以及在扫码枪上的校验。只要这个字段在命令里不存在，检查就会把它标为错误。

![新步骤及其表单](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-agregar-paso.png?raw=true)

### 2.4 移动步骤

**↑ 上移** 和 **↓ 下移** 改变顺序（也可以拖动步骤）。用键盘：按 Tab 到按钮，再按 Enter；焦点会留在该步骤上，屏幕阅读器会播报它的新位置。截图中，“扫描来源库位”被下移到了第 2 步。

![用下移移动后的步骤](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-mover-pasos.png?raw=true)

### 2.5 检查会标出冲突

你编辑时，每项修改都会由服务器自动检查。截图中，从移库流程里去掉了 **扫描目标库位**：检查提示 `inventory.move` 需要 `toLocationCode`，但没有任何步骤录入它，而且那次扫码原本是实物校验；同时 **保存草稿** 不可用。每个问题都带有 **前往步骤**。**放弃更改** 会让一切恢复原样。

![带冲突的检查结果](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true)

它检查的内容及示例（必填字段、类型、无法到达的步骤、实物扫码、步骤数、自定义规则，以及与其他版本或与个性化设置的冲突），见[管理手册，12.5](administracion/estandar.md#125-流程设计器查看和修改扫码枪的流程)中的表格。

### 2.6 保存草稿

检查通过后，**保存草稿** 会保存一个新版本，**扫码枪不会改变**。截图中只改了 **关闭托盘** 第一步的文字；提示显示 **已完成。**，列表标出草稿，**发布草稿 v…** 变为可用。如果你编辑期间有人保存了另一个版本，检查会标出来，以免互相覆盖。

![已保存的草稿](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-borrador.png?raw=true)

### 2.7 发布

**发布草稿 v…** 让扫码枪使用这个版本，并重新生成它的文档（**文档** 标签页）。如果检查留下了警告，要先勾选 **我已看过这些警告并同意**。标题会显示 **版本 … 已发布**，流程变为 **组织版**（或仓库版）。

![已发布的流程](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-publicar.png?raw=true)

### 2.8 版本与回退

**版本** 标签页列出每个版本的状态、备注、警告和日期；什么都不会删除。填写 **恢复旧版本的原因**（会记入审计），然后在某个旧版本上点 **恢复到此版本**，或点 **恢复为出厂版（或组织的版本）** 撤下已发布的版本。

![已填写原因的版本列表](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-versiones.png?raw=true)

回退后，已发布的版本会被撤下，扫码枪重新使用出厂版：

![恢复为出厂版的流程](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-regresar.png?raw=true)

流程的其他标签页：**试运行**（填写操作人员会录入的内容，查看会出现哪些页面、服务器会怎样回应，什么都不保存）和 **文档**（当前运行的流程页面，附 Mermaid 图，可以复制到你们自己的手册里）。不懂技术的人可以用 **分步向导**（哪个流程、想做什么、细节和检查）。

## 3. 组合命令和文字

```mermaid
flowchart LR
  A(["设计器 → 扫码枪（RF）"]) --> B{"你想做什么？"}
  B -->|"把命令串起来"| C["组合命令"]
  C --> D["编码、名称、要求填写的数据<br/>以及各步骤和字段"]
  D --> E["检查（macro.validate）"]
  E --> F["保存草稿 → 发布 → 运行<br/>（可试运行）"]
  B -->|"修改命令的名称"| G["命令文字"]
  G --> H["显示名称、描述和帮助"]
  H --> I["发布文字"]
  I -.->|"不满意时"| J(["恢复为出厂文字"])
```

### 3.1 组合命令（宏）

宏把已有的命令按顺序串成一次操作：任何一步失败，都不会留下做了一半的东西。每一步的每个字段，取值来自一个**固定值**、一个**运行时要求填写的数据**，或**之前某一步返回的结果**。**检查** 会说明缺什么，以及运行它的人需要哪些权限。截图中是 `cerrar_tarima_medida`：一个 `lpn.close` 步骤，仓库为固定值、托盘为要填写的数据；检查结果为 **没有问题。**，并提示运行它的人需要 `lpn.close`。

![已检查的宏](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-macros.png?raw=true)

它不接受删除、归档、调整或需要审批的命令，也不接受管理类命令。新逻辑（计算、条件、循环）需要编程：见[技术手册](tecnico/estandar.md)。

### 3.2 命令文字

修改一条命令在应用里的名称和说明（**显示名称**、**描述** 和 **帮助**；只有纯文字，不能有 HTML 或链接）。命令本身做什么不变。**发布文字** 让修改生效，**恢复为出厂文字** 撤掉修改。

![已发布的命令文字](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-textos.png?raw=true)

## 4. 系统流程

> [!NOTE]
> **第 8 轮新增。** 这部分按页面契约（列表名称、区域和按钮）描述 **系统流程** 标签页。每个流程具体检查哪些规则，见命令 `process.validate`、`process.save_draft`、`process.publish` 和 `process.rollback` 以及查询 `view.processes` 和 `view.process_versions` 的生成参考（[参考](../../referencia/README.md)）。页面改动时，本节及其截图会一起更新。

**系统流程** 标签页（或地址 `/disenador?vista=procesos`）画出仓库的完整流程，而不只是扫码枪上发生的事。它的用法与扫码枪相同：检查、保存为草稿、发布、回退，规则和版本历史都一样。

```mermaid
flowchart TD
  A(["设计器 → 系统流程"]) --> B["流程列表：<br/>收货、上架、循环盘点、<br/>拣货与发运、补货、退货、<br/>调拨、集成与事件"]
  B --> C["流程图"]
  C --> D["流程步骤：<br/>添加步骤、上移、下移、移除"]
  D --> E["检查"]
  E --> F{"检查结果有问题吗？"}
  F -->|有| D
  F -->|没有| G["保存草稿"]
  G --> H["发布"]
  H -.->|出了问题| I(["恢复到某个版本"])
```

### 4.1 流程列表

左侧是 **流程** 列表。选一个查看它的图。

![系统流程列表](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-lista.png?raw=true)

### 4.2 流程图

**流程图** 区域按顺序画出各个环节。截图中是 **收货管理**。

![收货流程图](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true)

### 4.3 添加环节

在 **流程步骤** 面板中，**添加步骤** 会加入一个新环节；**↑ 上移** 和 **↓ 下移** 调整位置，**移除** 把它从草稿中删掉。

![流程中的新环节](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-agregar.png?raw=true)

### 4.4 检查

**检查** 把流程发给服务器，问题显示在 **检查** 区域。截图中加了一个没填完的环节，然后点了 **检查**：需要修正的地方就显示在那里。只要还有错误，就不能发布。

![有问题的流程检查结果](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-revision.png?raw=true)

### 4.5 保存、发布和回退

**保存草稿** 保存一个新版本，不改变任何作业；**发布** 让它开始运行；**恢复到某个版本** 回到之前的版本。截图中把 **退货** 按原样发布了。

![已发布的流程](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-publicar.png?raw=true)

## 5. 配合助手

[助手（聊天机器人）](chatbot.md) 也能设计扫码枪的流程：在 **设计流程** 模式下告诉它你要的修改（“把 move 流程改成……”），它会用同一个 `flow.validate` 检查，没有错误时用一个按钮建议你**把它保存为草稿**。**它从不发布也从不回退**：这些要在这里的版本中做。用 **测试场景** 模式，可以在测试或开发环境里，在发布前验证新流程或新规则的表现是否符合预期（[配截图的指南](chatbot.md#配截图的指南每项功能一步一步来)）。

## 6. 最佳实践

- **先在测试环境。** 在测试环境里设计、试运行和发布；已发布的设计会随配置包带到生产环境（[环境](ambientes.md)）。
- **一次只改一项**，附一条说明原因的备注。
- **从一个仓库开始**，在现场跑通一个班次后，再为整个组织发布。
- **不要去掉实物扫码**，除非你有别的办法确认操作正确。
- **控制步骤数**：每多一个页面，每个任务都要为它付出时间。
- **命名**：新流程用 `x_` 加功能（`x_mover_a_cuarentena`），宏用动词加对象（`cerrar_tarima_medida`），文字以动词开头（“关闭托盘”）。
- 发布扫码枪上看得到的修改之前，**先通知现场**。

完整路径（开发 → 测试 → 生产、谁来审批、变更窗口和检查清单）见[不影响作业的变更最佳实践](buenas-practicas.md)。

## 7. 写给技术人员

- 页面：`apps/web/src/pages/Disenador.tsx`（宏和文字在 `DisenadorComandos.tsx`）。
- 服务器：`apps/server/src/modules/flow-design.ts`（检查）、`flows.ts`（命令 `flow.validate`、`flow.save_draft`、`flow.publish`、`flow.rollback`、`flow.rehearse`；查询 `view.flows`、`view.flow_versions`、`view.flow_doc`、`view.flow_catalog`）、`command-designs.ts`（宏和文字）。系统流程使用 `process.*`、`view.processes` 和 `view.process_versions`。
- 版本：表 `wms.design_version`（迁移 260），每个版本一行；`kind` 说明它是什么：`flow`、`macro` 或 `command_text`，从第 8 轮起还有用于系统流程的 `process`。一个版本的定义永远不变（只有状态会变）；发布会撤下之前的版本。
- 扫码枪用绘制流程图的同一个纯引擎（`rf-engine.ts`）运行已发布的内容。
- 本手册的截图：`apps/e2e/capturas/asistente-disenador.capturas.ts`（名称列表在 `recorrido.ts` 的 `CAPTURAS_DISENADOR` 中）。每种尺寸发布一个不同的流程，结束时再恢复为出厂版。
