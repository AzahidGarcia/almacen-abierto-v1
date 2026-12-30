<!-- fuente: docs/diagramas.md 27769bab9016 -->
# almacen-abiertoの図

[Español](../diagramas.md) · [English](../en/diagramas.md) · [简体中文](../zh-CN/diagramas.md) · **日本語** · [Português](../pt-BR/diagramas.md) · [Deutsch](../de/diagramas.md)

Mermaidの図です（GitHubが自動で描画します）。システムの現在の作りを表しています。
フローを変えたら、図も変えてください。

## 1. 書き込みの経路は1つだけ

データを変えるものは、どこから来たものでもすべて、名前つきのコマンドであり、
1つのトランザクションの中で実行されます。

```mermaid
flowchart LR
  P[Web画面] --> BUS
  RF[RFハンディターミナル／スマホ<br/>電波なしでもキューに保存] --> BUS
  API[REST API＋APIキー] --> BUS
  IMP[データ移行<br/>テンプレート＋試し実行] --> BUS
  INT[外部連携の受信箱<br/>JSONとEDI X12] --> BUS
  IA[AIアシスタント<br/>試し実行つきの提案のみ] -.-> BUS
  BUS{{コマンドバス<br/>スキーマ、権限、範囲、<br/>冪等性、承認}}
  BUS --> TX
  subgraph TX[Postgresの1つのトランザクション]
    C[テーブルの変更]
    M[変更不可の在庫移動記録<br/>applyMovement]
    A[監査ログ]
    O[outboxのイベント]
  end
  TX --> W[ワーカー：監査ログを封印、<br/>イベントを発行、キューを処理]
  W --> WH[署名つきWebhook<br/>再試行あり]
```

`plugin`層と`local`層はハンドラーの前、後、または代わりにフックしますが、
スキーマ、権限、承認、在庫のルールは同じように適用されます
（テスト：`test/cumplimiento.test.ts`、「capas de comandos」）。

## 2. 外部からの指示

```mermaid
flowchart TD
  E[エンベロープつきのメッセージ：<br/>ID、種類@バージョン、署名] --> F{署名は有効で<br/>期限内？}
  F -- いいえ --> R1[入口で拒否]
  F -- はい --> D{そのIDはすでに届いた？}
  D -- 同じ内容 --> R2[元の結果を返す]
  D -- 別の内容 --> R3[競合：処理しない]
  D -- 新規 --> G[そのまま保存：受信済み]
  G --> MP{その種類に有効な<br/>マッピングがある？}
  MP -- いいえ --> NR[確認が必要]
  MP -- はい --> V{入力はそのコマンドに<br/>とって有効？}
  V -- いいえ --> NR
  V -- はい --> X[コマンドを1つだけ実行<br/>IDをキーにする]
  X -- ok --> EX[実行済み：各在庫移動記録に<br/>メッセージのIDを保存]
  X -- 業務ルール --> RJ[明確な理由つきで拒否]
  X -- 承認が必要 --> PA[承認待ち]
  NR --> RP[マッピングかマスターデータを直して<br/>再処理]
  RJ --> RP
  RP --> MP
```

## 3. モノの流れ

```mermaid
flowchart LR
  ASN[ASN／発注書<br/>またはブラインド入庫] --> REC[バースでの入庫<br/>ロット、期限、シリアル、<br/>温度、LPN]
  REC -->|品質管理| QC[検品／<br/>隔離在庫]
  QC --> PUT
  REC -->|出荷オーダーが待機中| XD[クロスドッキング]
  REC --> PUT[システム指示の棚入れ<br/>ルールとプレビュー]
  PUT --> ALM[(保管)]
  ALM --> REA[補充 最小／最大<br/>または緊急]
  REA --> PICKLOC[(ピッキングロケーション)]
  ALM --> OLA
  PICKLOC --> OLA[ウェーブ／ウェーブなし<br/>在庫引当 FIFO・FEFO]
  OLA --> SUR[RFピッキング<br/>シングル、バッチ、クラスター、ゾーン]
  SUR --> EMP[梱包と箱<br/>ラベル ZPL／GS1-128]
  XD --> EMP
  EMP --> CAR[トラック積み込み<br/>封印とヤード]
  CAR --> EMB[出荷<br/>945／856]
  ALM -.-> CON[循環棚卸、<br/>ABCと一斉棚卸]
  EMB -.-> DEV[返品 RMA、<br/>RTVと廃棄]
  DEV -.-> ALM
```

## 4. 在庫調整と人為的なミスの訂正の違い

```mermaid
flowchart TD
  Q{差異は物理的に<br/>存在する？}
  Q -- はい：ロス、破損、盗難 --> AJ[inventory.adjust<br/>カタログの理由つき]
  AJ --> AP1{数量または金額の<br/>しきい値を超える？}
  AP1 -- はい --> APR[2段階認証つきで<br/>別の人が承認]
  AP1 -- いいえ --> OK1[適用：精度の計算に入る]
  Q -- いいえ：押し間違い、<br/>品目やロケーションの誤り --> CO[movement.correct<br/>元の在庫移動記録を指す]
  CO --> AP2{本人のもので、期限内、<br/>しきい値未満？}
  AP2 -- はい --> OK2[逆仕訳＋正しい在庫移動記録、<br/>ひもづけて入力ミスとして計上]
  AP2 -- いいえ --> APR
  CO --> CH[在庫がすでに使われていたら：<br/>在庫移動記録のつながりを表示]
```

## 5. 独自ルールのライフサイクル

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: テストする（警告のみ）
  testing --> active: 有効にする（ブロックするなら別の人が承認）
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
    rule.simulate は手入力の1件か
    直近の在庫移動記録で、書き込まずに実行
  end note
```

各フローの詳細：[業務マニュアル](manual-operacion.md)、
[管理マニュアル](manual-administracion.md)、
[独自ルール](manual-reglas-propias.md)、[外部連携](integraciones.md)、
そして[計画の適合マトリクス](cumplimiento.md)。
