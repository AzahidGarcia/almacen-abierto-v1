<!-- fuente: docs/diagramas.md 27769bab9016 -->
# almacen-abierto 的图示

[Español](../diagramas.md) · [English](../en/diagramas.md) · **简体中文** · [日本語](../ja/diagramas.md) · [Português](../pt-BR/diagramas.md) · [Deutsch](../de/diagramas.md)

用 Mermaid 画的图（GitHub 会自动渲染）。它们描述的是系统现在的样子；
如果你改了流程，也要改图。

## 1. 只有一条写入路径

凡是改变数据的操作，不管来自哪里，都是一条有名称的命令，
在单个事务中执行。

```mermaid
flowchart LR
  P[Web 页面] --> BUS
  RF[RF 终端 / 手机<br/>无信号时有队列] --> BUS
  API[REST API + 密钥] --> BUS
  IMP[数据迁移<br/>模板 + 试运行] --> BUS
  INT[集成收件箱<br/>JSON 和 EDI X12] --> BUS
  IA[AI 助手<br/>只提建议并试运行] -.-> BUS
  BUS{{命令总线<br/>结构定义、权限、范围、<br/>幂等、审批}}
  BUS --> TX
  subgraph TX[一个 Postgres 事务]
    C[表中的变更]
    M[不可变的库存流水<br/>applyMovement]
    A[审计]
    O[outbox 中的事件]
  end
  TX --> W[Worker：封存审计、<br/>发布事件、处理队列]
  W --> WH[签名的 webhook<br/>带重试]
```

`plugin` 和 `local` 层挂在 handler 之前、之后或取而代之，
但结构定义、权限、审批和库存规则照样生效
（测试：`test/cumplimiento.test.ts`，“capas de
comandos”）。

## 2. 一条外部指令

```mermaid
flowchart TD
  E[带信封的消息：<br/>id、类型@版本、签名] --> F{签名有效<br/>且未过期？}
  F -- 否 --> R1[在入口处拒绝]
  F -- 是 --> D{这个 id 来过吗？}
  D -- 内容相同 --> R2[返回原来的结果]
  D -- 内容不同 --> R3[冲突：不处理]
  D -- 新的 --> G[原样保存：已接收]
  G --> MP{该类型有<br/>生效的映射吗？}
  MP -- 否 --> NR[需要人工检查]
  MP -- 是 --> V{对于它的命令<br/>输入有效吗？}
  V -- 否 --> NR
  V -- 是 --> X[只执行一条命令<br/>以 id 作为键]
  X -- 成功 --> EX[已执行：每条库存流水<br/>都保存消息 id]
  X -- 业务规则 --> RJ[被拒绝，原因清楚]
  X -- 需要审批 --> PA[待审批]
  NR --> RP[修正映射或主数据<br/>然后重新处理]
  RJ --> RP
  RP --> MP
```

## 3. 货物的流转

```mermaid
flowchart LR
  ASN[ASN / 采购订单<br/>或盲收] --> REC[月台收货<br/>批次、效期、序列号、<br/>温度、LPN]
  REC -->|质检| QC[检验 /<br/>隔离]
  QC --> PUT
  REC -->|有订单在等| XD[越库]
  REC --> PUT[系统指引上架<br/>规则和预览]
  PUT --> ALM[(存储区)]
  ALM --> REA[最小/最大补货<br/>或紧急补货]
  REA --> PICKLOC[(拣货库位)]
  ALM --> OLA
  PICKLOC --> OLA[波次 / 不用波次<br/>FIFO-FEFO 库存分配]
  OLA --> SUR[RF 拣货<br/>按单、批量、cluster、库区]
  SUR --> EMP[包装和装箱<br/>ZPL / GS1-128 标签]
  XD --> EMP
  EMP --> CAR[装车<br/>封签和场院]
  CAR --> EMB[发运<br/>945 / 856]
  ALM -.-> CON[循环盘点、<br/>ABC 和全盘]
  EMB -.-> DEV[RMA 退货、<br/>RTV 和销毁]
  DEV -.-> ALM
```

## 4. 调整与纠正人为错误

```mermaid
flowchart TD
  Q{差异在实物上<br/>真的存在吗？}
  Q -- 是：损耗、破损、被盗 --> AJ[inventory.adjust<br/>带目录中的原因]
  AJ --> AP1{超过数量或金额<br/>阈值吗？}
  AP1 -- 是 --> APR[由另一个人审批<br/>需两步验证]
  AP1 -- 否 --> OK1[已应用：计入准确率]
  Q -- 否：按错键、<br/>商品或库位弄错 --> CO[movement.correct<br/>指向原来的流水]
  CO --> AP2{是自己的、在时间窗内<br/>且低于阈值吗？}
  AP2 -- 是 --> OK2[反向流水 + 正确的流水，<br/>互相关联；计为录入错误]
  AP2 -- 否 --> APR
  CO --> CH[如果库存已被使用：<br/>显示流水链]
```

## 5. 一条自定义规则的生命周期

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: 测试（只警告）
  testing --> active: 启用（如果会拦截，需另一人审批）
  active --> paused
  paused --> active
  testing --> draft
  active --> testing
  draft --> archived
  testing --> archived
  active --> archived
  paused --> archived
  archived --> draft
  note right of testing
    rule.simulate 手动跑一个用例
    或最近的流水，不写入
  end note
```

每个流程的详细说明：[操作手册](manual-operacion.md)、
[管理手册](manual-administracion.md)、
[自定义规则](manual-reglas-propias.md)、[集成](integraciones.md)
以及[计划合规矩阵](cumplimiento.md)。
