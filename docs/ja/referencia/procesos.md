# システムのプロセス（自動生成のリファレンス）

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

これは標準のプロセスです。組織がデザイナー（「システムのプロセス」タブ）で別のバージョンを公開しない限り、これが有効です。各工程は既存のコマンドを使い、デザイナーでロジックをプログラミングすることはありません。

図の見方：箱は順番に並んだ工程です（点線は任意、灰色はオフ）。六角形は自動トリガー、平行四辺形はほかのシステムへ送るイベントです。

**効果**の列は、公開すると実際に変わるものと、記録だけのものを示します。現在、実際に反映されるもの：

- 入庫：工程「品質検査」（読み込み場所：`modules/inbound-core.ts, qaPolicyFor`）。
- 入庫：トリガー「入庫時に棚入れ準備完了」（読み込み場所：`modules/inbound-core.ts, createPutawayTask`）。
- 棚入れ：工程「中間ゾーンへ運ぶ（2段階）」（読み込み場所：`modules/inbound-core.ts, createPutawayTask`）。
- 循環棚卸：トリガー「ピッキング時に空」（読み込み場所：`modules/counts.ts, triggerCount`）。
- 循環棚卸：トリガー「在庫ゼロ」（読み込み場所：`modules/counts.ts, triggerCount`）。
- 循環棚卸：トリガー「ピッキングまたは補充時の差異」（読み込み場所：`modules/counts.ts, triggerCount`）。
- 循環棚卸：トリガー「最小在庫割れ」（読み込み場所：`modules/counts.ts, triggerCount`）。
- ピッキングと出荷：工程「積み込み完了時の封印」（読み込み場所：`modules/loads.ts, load.close`）。
- ピッキングと出荷：トリガー「箱を閉じるときのラベル」（読み込み場所：`modules/devices-core.ts, printOnPackClose`）。
- 返品：工程「検品」（読み込み場所：`modules/returns.ts, rma.receive_line`）。

[技術マニュアル](../manuales/tecnico/estandar.md)（デザイナーの節）と[コンプライアンス](../cumplimiento.md)を参照してください。

| プロセス | ID | 工程 | トリガー | イベント |
|---|---|---|---|---|
| [入庫](#proceso-recepcion) | `recepcion` | 8 | 2 | 7 |
| [棚入れ](#proceso-acomodo) | `acomodo` | 4 | 1 | 3 |
| [循環棚卸](#proceso-conteo-ciclico) | `conteo_ciclico` | 5 | 4 | 2 |
| [ピッキングと出荷](#proceso-surtido-embarque) | `surtido_embarque` | 9 | 2 | 7 |
| [補充](#proceso-reabasto) | `reabasto` | 5 | 1 | 2 |
| [返品](#proceso-devoluciones) | `devoluciones` | 5 | 0 | 6 |
| [在庫移管](#proceso-traspasos) | `traspasos` | 4 | 1 | 3 |
| [外部連携とイベント](#proceso-integraciones) | `integraciones` | 5 | 1 | 4 |

<a id="proceso-recepcion"></a>

## 入庫 (`recepcion`)

トラックの予約から入庫完了まで（modules/inbound.ts、inbound-core.ts、inbound-quality.ts）。 バージョン：標準。

| # | 工程 | コマンド | 種類 | 状態 | ロール | 条件 | 影響 |
|---|---|---|---|---|---|---|---|
| 1 | バース予約 | `dock.schedule` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 2 | 入荷予定（ASNまたは発注書） | `asn.create` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 3 | バースで入庫を開始 | `receipt.open` | 必須 | 有効 | operator |  | 常に発生します：システムの一部です。 |
| 4 | 明細を入庫 | `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse` | 必須 | 有効 | operator |  | 常に発生します：システムの一部です。 |
| 5 | パレットにラベルを貼る（LPN） | `lpn.create`, `lpn.print` | 任意 | 有効 | operator |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 6 | 品質検査 | `receipt.inspection_decide`, `receipt.return_to_vendor` | 任意 | 有効 | supervisor |  | 実際に反映：有効。詳細は設定inbound.qa_inspectionで決まります。 |
| 7 | 受け取りを完了 | `receipt.close` | 必須 | 有効 | operator |  | 常に発生します：システムの一部です。 |
| 8 | 差異を解決 | `receipt.resolve_discrepancy`, `asn.close_short` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |

| トリガー | 工程 | 作成するもの | 状態 | 影響 |
|---|---|---|---|---|
| 入庫時に棚入れ準備完了 | 明細を入庫 | 入庫と同時に着手できる棚入れ作業 | オン | 実際に反映：オン。詳細は設定inbound.putaway_releaseで決まります。 |
| クロスドッキングを提案 | 明細を入庫 | 入庫したものを出荷オーダーが待っていれば、出荷準備へ直送することを提案します | オン | 記録のみ。設定 inbound.crossdock_mode で決まります。 |

| イベント | 工程 | 読み取るもの |
|---|---|---|
| `asn.created` | 入荷予定（ASNまたは発注書） | 登録済みのWebhook（あれば） |
| `receipt.arrival_exception` | バースで入庫を開始 | 登録済みのWebhook（あれば） |
| `receipt.discrepancy` | 明細を入庫 | 登録済みのWebhook（あれば） |
| `inspection.created` | 明細を入庫 | 登録済みのWebhook（あれば） |
| `inspection.decided` | 品質検査 | 登録済みのWebhook（あれば） |
| `receipt.closed` | 受け取りを完了 | 登録済みのWebhook（あれば） |
| `asn.discrepancies` | 受け取りを完了 | 登録済みのWebhook（あれば） |

```mermaid
flowchart TD
  inicio(["開始：入庫"])
  e0["1. バース予約<br/>dock.schedule<br/>任意, ロール：supervisor"]
  e1["2. 入荷予定（ASNまたは発注書）<br/>asn.create<br/>任意, ロール：supervisor"]
  e2["3. バースで入庫を開始<br/>receipt.open<br/>必須, ロール：operator"]
  e3["4. 明細を入庫<br/>receipt.receive_line, receipt.receive_lpn, receipt.receive_unknown, receipt.refuse<br/>必須, ロール：operator"]
  e4["5. パレットにラベルを貼る（LPN）<br/>lpn.create, lpn.print<br/>任意, ロール：operator"]
  e5["6. 品質検査<br/>receipt.inspection_decide, receipt.return_to_vendor<br/>任意, ロール：supervisor"]
  e6["7. 受け取りを完了<br/>receipt.close<br/>必須, ロール：operator"]
  e7["8. 差異を解決<br/>receipt.resolve_discrepancy, asn.close_short<br/>任意, ロール：supervisor"]
  fin(["終了"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> fin
  d0{{"入庫時に棚入れ準備完了<br/>入庫と同時に着手できる棚入れ作業"}}
  e3 -.->|起動| d0
  d1{{"クロスドッキングを提案<br/>入庫したものを出荷オーダーが待っていれば、出荷準備へ直送することを提案します"}}
  e3 -.->|起動| d1
  v0[/"asn.created"/]
  e1 -.->|イベント| v0
  v1[/"receipt.arrival_exception"/]
  e2 -.->|イベント| v1
  v2[/"receipt.discrepancy"/]
  e3 -.->|イベント| v2
  v3[/"inspection.created"/]
  e3 -.->|イベント| v3
  v4[/"inspection.decided"/]
  e5 -.->|イベント| v4
  v5[/"receipt.closed"/]
  e6 -.->|イベント| v5
  v6[/"asn.discrepancies"/]
  e6 -.->|イベント| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4,e5,e7 opcional
```

<a id="proceso-acomodo"></a>

## 棚入れ (`acomodo`)

入庫ゾーンから保管ロケーションまで（modules/inbound-putaway.ts と core/putaway-rules.ts）。 バージョン：標準。

| # | 工程 | コマンド | 種類 | 状態 | ロール | 条件 | 影響 |
|---|---|---|---|---|---|---|---|
| 1 | プレビューとリリース | `receipt.release_putaway` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 2 | 中間ゾーンへ運ぶ（2段階） | `putaway.confirm` | 任意 | 有効 | operator |  | 実際に反映：有効。詳細は設定inbound.putaway_two_stepで決まります。 |
| 3 | ロケーションで確定 | `putaway.confirm`, `putaway.confirm_lpn` | 必須 | 有効 | operator |  | 常に発生します：システムの一部です。 |
| 4 | ロケーション満杯または中断 | `putaway.report_full`, `putaway.pause` | 任意 | 有効 | operator |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |

| トリガー | 工程 | 作成するもの | 状態 | 影響 |
|---|---|---|---|---|
| 最終行き先への作業 | 中間ゾーンへ運ぶ（2段階） | 中間ゾーンに置くと、最終ロケーションへの作業が作成されます | オン | 記録のみ。2段階の棚入れの一部です。その工程と一緒にオフになります。 |

| イベント | 工程 | 読み取るもの |
|---|---|---|
| `putaway.released` | プレビューとリリース | 登録済みのWebhook（あれば） |
| `putaway.overflow` | ロケーションで確定 | 登録済みのWebhook（あれば） |
| `putaway.no_location` | ロケーション満杯または中断 | 登録済みのWebhook（あれば） |

```mermaid
flowchart TD
  inicio(["開始：棚入れ"])
  e0["1. プレビューとリリース<br/>receipt.release_putaway<br/>任意, ロール：supervisor"]
  e1["2. 中間ゾーンへ運ぶ（2段階）<br/>putaway.confirm<br/>任意, ロール：operator"]
  e2["3. ロケーションで確定<br/>putaway.confirm, putaway.confirm_lpn<br/>必須, ロール：operator"]
  e3["4. ロケーション満杯または中断<br/>putaway.report_full, putaway.pause<br/>任意, ロール：operator"]
  fin(["終了"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"最終行き先への作業<br/>中間ゾーンに置くと、最終ロケーションへの作業が作成されます"}}
  e1 -.->|起動| d0
  v0[/"putaway.released"/]
  e0 -.->|イベント| v0
  v1[/"putaway.overflow"/]
  e2 -.->|イベント| v1
  v2[/"putaway.no_location"/]
  e3 -.->|イベント| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e3 opcional
```

<a id="proceso-conteo-ciclico"></a>

## 循環棚卸 (`conteo_ciclico`)

計画棚卸（ABC、ゾーン別、品目別）とイベントで起動する棚卸、差異の確認（modules/counts.ts）。 バージョン：標準。

| # | 工程 | コマンド | 種類 | 状態 | ロール | 条件 | 影響 |
|---|---|---|---|---|---|---|---|
| 1 | 棚卸を計画 | `count.program_set`, `count.program_generate`, `count.plan_create` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 2 | イベント別の棚卸 | `count.trigger`, `count.scan_triggers` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 3 | 棚卸 | `count.submit` | 必須 | 有効 | operator |  | 常に発生します：システムの一部です。 |
| 4 | 差異を確認して適用 | `count.apply_variances`, `count.reject_variances` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |
| 5 | 計画を締める | `count.plan_close` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |

| トリガー | 工程 | 作成するもの | 状態 | 影響 |
|---|---|---|---|---|
| ピッキング時に空 | イベント別の棚卸 | Conteo de la ubicación (empty_on_pick) | オン | 実際に反映：オン。詳細は設定count.event_triggersで決まります。 |
| 在庫ゼロ | イベント別の棚卸 | Conteo de la ubicación (zero_balance) | オン | 実際に反映：オン。詳細は設定count.event_triggersで決まります。 |
| ピッキングまたは補充時の差異 | イベント別の棚卸 | Conteo de la ubicación (pick_variance) | オン | 実際に反映：オン。詳細は設定count.event_triggersで決まります。 |
| 最小在庫割れ | イベント別の棚卸 | Conteo de la ubicación (below_min) | オン | 実際に反映：オン。詳細は設定count.event_triggersで決まります。 |

| イベント | 工程 | 読み取るもの |
|---|---|---|
| `count.triggered` | イベント別の棚卸 | 登録済みのWebhook（あれば） |
| `inventory.moved` | 差異を確認して適用 | 登録済みのWebhook（あれば） |

```mermaid
flowchart TD
  inicio(["開始：循環棚卸"])
  e0["1. 棚卸を計画<br/>count.program_set, count.program_generate, count.plan_create<br/>任意, ロール：supervisor"]
  e1["2. イベント別の棚卸<br/>count.trigger, count.scan_triggers<br/>任意, ロール：supervisor"]
  e2["3. 棚卸<br/>count.submit<br/>必須, ロール：operator"]
  e3["4. 差異を確認して適用<br/>count.apply_variances, count.reject_variances<br/>必須, ロール：supervisor"]
  e4["5. 計画を締める<br/>count.plan_close<br/>任意, ロール：supervisor"]
  fin(["終了"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"ピッキング時に空<br/>Conteo de la ubicación (empty_on_pick)"}}
  e1 -.->|起動| d0
  d1{{"在庫ゼロ<br/>Conteo de la ubicación (zero_balance)"}}
  e1 -.->|起動| d1
  d2{{"ピッキングまたは補充時の差異<br/>Conteo de la ubicación (pick_variance)"}}
  e1 -.->|起動| d2
  d3{{"最小在庫割れ<br/>Conteo de la ubicación (below_min)"}}
  e1 -.->|起動| d3
  v0[/"count.triggered"/]
  e1 -.->|イベント| v0
  v1[/"inventory.moved"/]
  e3 -.->|イベント| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4 opcional
```

<a id="proceso-surtido-embarque"></a>

## ピッキングと出荷 (`surtido_embarque`)

オーダーからトラックまで：引当、ウェーブ、ピッキング、梱包、積み込み、出荷（modules/outbound*.ts、picking.ts、packing.ts、loads.ts）。 バージョン：標準。

| # | 工程 | コマンド | 種類 | 状態 | ロール | 条件 | 影響 |
|---|---|---|---|---|---|---|---|
| 1 | 出荷オーダーを受け付ける | `order.create` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |
| 2 | 在庫を引き当てる | `order.allocate` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |
| 3 | 積み込みを計画 | `load.create`, `load.assign` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 4 | リリース（ウェーブ別またはオーダー別） | `wave.plan`, `wave.release`, `order.release` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |
| 5 | ピッキング | `pick.confirm`, `pick.short`, `pick.location_empty`, `pick.substitute` | 必須 | 有効 | operator |  | 常に発生します：システムの一部です。 |
| 6 | 梱包 | `pack.open`, `pack.add`, `pack.close`, `pack.finish` | 任意 | 有効 | operator |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 7 | トラックに積み込む | `load.start`, `load.scan` | 任意 | 有効 | operator |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 8 | 積み込み完了時の封印 | `load.close` | 任意 | 有効 | supervisor |  | 実際に反映：有効。詳細は設定load.require_sealで決まります。 |
| 9 | 出荷 | `shipment.ship`, `load.ship` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |

| トリガー | 工程 | 作成するもの | 状態 | 影響 |
|---|---|---|---|---|
| 箱を閉じるときのラベル | 梱包 | 箱のラベルを設定済みのプリンターに送る | オン | 実際に反映：オン。詳細は設定devices.print_on_pack_closeで決まります。 |
| ピッキング前の補充 | リリース（ウェーブ別またはオーダー別） | ウェーブに必要な分の補充作業 | オン | 記録のみ。ウェーブのテンプレート（「先に補充」のオプション）で決まります。 |

| イベント | 工程 | 読み取るもの |
|---|---|---|
| `order.created` | 出荷オーダーを受け付ける | 登録済みのWebhook（あれば） |
| `wave.released` | リリース（ウェーブ別またはオーダー別） | 登録済みのWebhook（あれば） |
| `pick.short` | ピッキング | 登録済みのWebhook（あれば） |
| `order.line_short` | ピッキング | 登録済みのWebhook（あれば） |
| `load.closed` | 積み込み完了時の封印 | 登録済みのWebhook（あれば） |
| `load.shipped` | 出荷 | 登録済みのWebhook（あれば） |
| `order.shipped` | 出荷 | 登録済みのWebhook（あれば） |

```mermaid
flowchart TD
  inicio(["開始：ピッキングと出荷"])
  e0["1. 出荷オーダーを受け付ける<br/>order.create<br/>必須, ロール：supervisor"]
  e1["2. 在庫を引き当てる<br/>order.allocate<br/>必須, ロール：supervisor"]
  e2["3. 積み込みを計画<br/>load.create, load.assign<br/>任意, ロール：supervisor"]
  e3["4. リリース（ウェーブ別またはオーダー別）<br/>wave.plan, wave.release, order.release<br/>必須, ロール：supervisor"]
  e4["5. ピッキング<br/>pick.confirm, pick.short, pick.location_empty, pick.substitute<br/>必須, ロール：operator"]
  e5["6. 梱包<br/>pack.open, pack.add, pack.close, pack.finish<br/>任意, ロール：operator"]
  e6["7. トラックに積み込む<br/>load.start, load.scan<br/>任意, ロール：operator"]
  e7["8. 積み込み完了時の封印<br/>load.close<br/>任意, ロール：supervisor"]
  e8["9. 出荷<br/>shipment.ship, load.ship<br/>必須, ロール：supervisor"]
  fin(["終了"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> e8
  e8 --> fin
  d0{{"箱を閉じるときのラベル<br/>箱のラベルを設定済みのプリンターに送る"}}
  e5 -.->|起動| d0
  d1{{"ピッキング前の補充<br/>ウェーブに必要な分の補充作業"}}
  e3 -.->|起動| d1
  v0[/"order.created"/]
  e0 -.->|イベント| v0
  v1[/"wave.released"/]
  e3 -.->|イベント| v1
  v2[/"pick.short"/]
  e4 -.->|イベント| v2
  v3[/"order.line_short"/]
  e4 -.->|イベント| v3
  v4[/"load.closed"/]
  e7 -.->|イベント| v4
  v5[/"load.shipped"/]
  e8 -.->|イベント| v5
  v6[/"order.shipped"/]
  e8 -.->|イベント| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e5,e6,e7 opcional
```

<a id="proceso-reabasto"></a>

## 補充 (`reabasto`)

保管ロケーションからピッキングロケーションを補充します：最小と最大、緊急、移動元の欠品（modules/replenish.ts）。 バージョン：標準。

| # | 工程 | コマンド | 種類 | 状態 | ロール | 条件 | 影響 |
|---|---|---|---|---|---|---|---|
| 1 | 最小・最大ルール | `replenish.rule_set` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |
| 2 | 作業を作成する | `replenish.generate` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |
| 3 | 緊急補充 | `replenish.urgent` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 4 | 補充を確定 | `replenish.confirm` | 必須 | 有効 | operator |  | 常に発生します：システムの一部です。 |
| 5 | 移動元での欠品 | `replenish.short` | 任意 | 有効 | operator |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |

| トリガー | 工程 | 作成するもの | 状態 | 影響 |
|---|---|---|---|---|
| 移動元の棚卸 | 移動元での欠品 | 移動元ロケーションの棚卸 | オン | 記録のみ。循環棚卸プロセスのトリガー「ピッキングまたは補充時の差異」で制御します。 |

| イベント | 工程 | 読み取るもの |
|---|---|---|
| `replenish.no_source` | 作業を作成する | 登録済みのWebhook（あれば） |
| `count.triggered` | 移動元での欠品 | 登録済みのWebhook（あれば） |

```mermaid
flowchart TD
  inicio(["開始：補充"])
  e0["1. 最小・最大ルール<br/>replenish.rule_set<br/>必須, ロール：supervisor"]
  e1["2. 作業を作成する<br/>replenish.generate<br/>必須, ロール：supervisor"]
  e2["3. 緊急補充<br/>replenish.urgent<br/>任意, ロール：supervisor"]
  e3["4. 補充を確定<br/>replenish.confirm<br/>必須, ロール：operator"]
  e4["5. 移動元での欠品<br/>replenish.short<br/>任意, ロール：operator"]
  fin(["終了"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"移動元の棚卸<br/>移動元ロケーションの棚卸"}}
  e4 -.->|起動| d0
  v0[/"replenish.no_source"/]
  e1 -.->|イベント| v0
  v1[/"count.triggered"/]
  e4 -.->|イベント| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e4 opcional
```

<a id="proceso-devoluciones"></a>

## 返品 (`devoluciones`)

顧客返品（RMA）、1点ずつの検品、廃棄、仕入先への返品（modules/returns.ts）。 バージョン：標準。

| # | 工程 | コマンド | 種類 | 状態 | ロール | 条件 | 影響 |
|---|---|---|---|---|---|---|---|
| 1 | 返品（RMA）を承認する | `rma.create` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 2 | 返品台で受け取る | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` | 必須 | 有効 | operator |  | 常に発生します：システムの一部です。 |
| 3 | 検品 | `rma.inspect` | 任意 | 有効 | operator |  | 実際に反映：有効。詳細は設定returns.inspection_requiredで決まります。 |
| 4 | 廃棄または仕入先へ返品 | `disposal.create`, `rtv.create`, `rtv.pick`, `rtv.ship` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 5 | 返品を完了する | `rma.close` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |

| イベント | 工程 | 読み取るもの |
|---|---|---|
| `rma.created` | 返品（RMA）を承認する | 登録済みのWebhook（あれば） |
| `rma.line_received` | 返品台で受け取る | 登録済みのWebhook（あれば） |
| `rma.inspected` | 検品 | 登録済みのWebhook（あれば） |
| `inventory.disposed` | 廃棄または仕入先へ返品 | 登録済みのWebhook（あれば） |
| `rtv.shipped` | 廃棄または仕入先へ返品 | 登録済みのWebhook（あれば） |
| `rma.closed` | 返品を完了する | 登録済みのWebhook（あれば） |

```mermaid
flowchart TD
  inicio(["開始：返品"])
  e0["1. 返品（RMA）を承認する<br/>rma.create<br/>任意, ロール：supervisor"]
  e1["2. 返品台で受け取る<br/>rma.receive_open, rma.receive_line, rma.receive_close<br/>必須, ロール：operator"]
  e2["3. 検品<br/>rma.inspect<br/>任意, ロール：operator"]
  e3["4. 廃棄または仕入先へ返品<br/>disposal.create, rtv.create, rtv.pick, rtv.ship<br/>任意, ロール：supervisor"]
  e4["5. 返品を完了する<br/>rma.close<br/>必須, ロール：supervisor"]
  fin(["終了"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  v0[/"rma.created"/]
  e0 -.->|イベント| v0
  v1[/"rma.line_received"/]
  e1 -.->|イベント| v1
  v2[/"rma.inspected"/]
  e2 -.->|イベント| v2
  v3[/"inventory.disposed"/]
  e3 -.->|イベント| v3
  v4[/"rtv.shipped"/]
  e3 -.->|イベント| v4
  v5[/"rma.closed"/]
  e4 -.->|イベント| v5
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e2,e3 opcional
```

<a id="proceso-traspasos"></a>

## 在庫移管 (`traspasos`)

同じ組織の倉庫間で、輸送中の在庫を見える形で移管します（modules/transfers.ts）。 バージョン：標準。

| # | 工程 | コマンド | 種類 | 状態 | ロール | 条件 | 影響 |
|---|---|---|---|---|---|---|---|
| 1 | 在庫移管を作成する | `inventory.transfer_create` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |
| 2 | 送信 | `inventory.transfer_ship` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |
| 3 | 行き先で入庫 | `inventory.transfer_receipt_start`, `inventory.transfer_receive` | 必須 | 有効 | operator |  | 常に発生します：システムの一部です。 |
| 4 | 完了して差異を説明する | `inventory.transfer_close` | 必須 | 有効 | supervisor |  | 常に発生します：システムの一部です。 |

| トリガー | 工程 | 作成するもの | 状態 | 影響 |
|---|---|---|---|---|
| 過剰による棚卸 | 行き先で入庫 | 過剰に届いたときの移動元ロケーションの棚卸 | オン | 記録のみ。常に求めます：過剰はほとんどの場合、送り元での入力ミスです。 |

| イベント | 工程 | 読み取るもの |
|---|---|---|
| `transfer.shipped` | 送信 | 登録済みのWebhook（あれば） |
| `transfer.received` | 行き先で入庫 | 登録済みのWebhook（あれば） |
| `transfer.closed` | 完了して差異を説明する | 登録済みのWebhook（あれば） |

```mermaid
flowchart TD
  inicio(["開始：在庫移管"])
  e0["1. 在庫移管を作成する<br/>inventory.transfer_create<br/>必須, ロール：supervisor"]
  e1["2. 送信<br/>inventory.transfer_ship<br/>必須, ロール：supervisor"]
  e2["3. 行き先で入庫<br/>inventory.transfer_receipt_start, inventory.transfer_receive<br/>必須, ロール：operator"]
  e3["4. 完了して差異を説明する<br/>inventory.transfer_close<br/>必須, ロール：supervisor"]
  fin(["終了"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"過剰による棚卸<br/>過剰に届いたときの移動元ロケーションの棚卸"}}
  e2 -.->|起動| d0
  v0[/"transfer.shipped"/]
  e1 -.->|イベント| v0
  v1[/"transfer.received"/]
  e2 -.->|イベント| v1
  v2[/"transfer.closed"/]
  e3 -.->|イベント| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
```

<a id="proceso-integraciones"></a>

## 外部連携とイベント (`integraciones`)

受信トレイから入るもの（各メッセージはマッピングによってコマンドになります）と、outbox から webhook で出るもの（modules/integrations.ts）。 バージョン：標準。

| # | 工程 | コマンド | 種類 | 状態 | ロール | 条件 | 影響 |
|---|---|---|---|---|---|---|---|
| 1 | メッセージのマッピングを公開 | `mapping.publish` | 必須 | 有効 | admin |  | 常に発生します：システムの一部です。 |
| 2 | メッセージを受信トレイで受け取る | `order.create`, `asn.create`, `item.create` | 必須 | 有効 | integration |  | 常に発生します：システムの一部です。 |
| 3 | エラーのものを再処理 | `integration.reprocess` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 4 | Webhookを登録 | `webhook.subscribe` | 任意 | 有効 | admin |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |
| 5 | 在庫スナップショットを公開 | `inventory.publish_snapshot` | 任意 | 有効 | supervisor |  | 記録のみ：オフにしたり、ロールや条件を変えたりしても、システムの動作は変わりません。 |

| トリガー | 工程 | 作成するもの | 状態 | 影響 |
|---|---|---|---|---|
| webhook への配信 | Webhookを登録 | outbox の各イベントを、購読している webhook へ再試行付きで送ります | オン | 記録のみ。常に有効：サブスクリプション（webhook.subscribe と webhook.deactivate）で制御します。 |

| イベント | 工程 | 読み取るもの |
|---|---|---|
| `order.created` | メッセージを受信トレイで受け取る | 登録済みのWebhook（あれば） |
| `asn.created` | メッセージを受信トレイで受け取る | 登録済みのWebhook（あれば） |
| `item.created` | メッセージを受信トレイで受け取る | 登録済みのWebhook（あれば） |
| `inventory.snapshot` | 在庫スナップショットを公開 | 登録済みのWebhook（あれば） |

```mermaid
flowchart TD
  inicio(["開始：外部連携とイベント"])
  e0["1. メッセージのマッピングを公開<br/>mapping.publish<br/>必須, ロール：admin"]
  e1["2. メッセージを受信トレイで受け取る<br/>order.create, asn.create, item.create<br/>必須, ロール：integration"]
  e2["3. エラーのものを再処理<br/>integration.reprocess<br/>任意, ロール：supervisor"]
  e3["4. Webhookを登録<br/>webhook.subscribe<br/>任意, ロール：admin"]
  e4["5. 在庫スナップショットを公開<br/>inventory.publish_snapshot<br/>任意, ロール：supervisor"]
  fin(["終了"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"webhook への配信<br/>outbox の各イベントを、購読している webhook へ再試行付きで送ります"}}
  e3 -.->|起動| d0
  v0[/"order.created"/]
  e1 -.->|イベント| v0
  v1[/"asn.created"/]
  e1 -.->|イベント| v1
  v2[/"item.created"/]
  e1 -.->|イベント| v2
  v3[/"inventory.snapshot"/]
  e4 -.->|イベント| v3
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e3,e4 opcional
```

