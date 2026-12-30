# ハンディのフロー（生成されたリファレンス）

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

これは標準のフローです。フローデザイナーで別のデザインを公開しない限り、ハンディはこれで動きます。各図はハンディと同じエンジン（`apps/server/src/modules/rf-engine.ts`）から作られるので、図のとおりに動きます。

図の見方：箱は画面、ひし形は条件（満たすときだけその手順を表示）、二重の箱は送信するコマンド、点線は例外（一致しない、サーバーが拒否、「欠品を報告」などのボタン）または繰り返し（次の明細や作業）です。省略設定は標準のものです（設定 `ui.rf_speed`）。

組織が独自のデザインを公開すると、公開時にそのドキュメントが生成されます。`view.flow_doc` またはデザイナーの「ドキュメント」ボタンで確認してください。[管理マニュアル](../manuales/administracion/estandar.md)と[技術マニュアル](../manuales/tecnico/estandar.md)も参照してください。

| フロー | ID | コマンド | 画面 |
|---|---|---|---|
| 📥 [入庫](#flujo-receive) | `receive` | `receipt.receive_line` | 11 |
| 🧱 [パレット入庫](#flujo-receive-pallet) | `receive_pallet` | `receipt.receive_lpn` | 2 |
| ⛔ [バースで受け取り拒否](#flujo-refuse) | `refuse` | `receipt.refuse` | 4 |
| ❓ [未登録の品目](#flujo-receive-unknown) | `receive_unknown` | `receipt.receive_unknown` | 3 |
| 🏗️ [パレット棚入れ](#flujo-putaway-pallet) | `putaway_pallet` | `putaway.confirm_lpn` | 3 |
| 🔬 [検品](#flujo-inspect) | `inspect` | `receipt.inspection_decide` | 6 |
| 📦 [棚入れ](#flujo-putaway) | `putaway` | `putaway.confirm` | 3 |
| 🛒 [ピッキング](#flujo-pick) | `pick` | `pick.confirm` | 5 |
| 🛒 [カートピッキング](#flujo-pick-cluster) | `pick_cluster` | `pick.confirm` | 5 |
| ➕ [取りすぎた](#flujo-pick-over) | `pick_over` | `pick.confirm` | 5 |
| 🕳️ [ロケーションが空](#flujo-pick-empty) | `pick_empty` | `pick.location_empty` | 2 |
| 💥 [破損品](#flujo-pick-damaged) | `pick_damaged` | `pick.damaged` | 4 |
| ↪️ [別の場所からピッキング](#flujo-pick-alternate) | `pick_alternate` | `pick.from_alternate` | 4 |
| 🔄 [品目を代替](#flujo-pick-substitute) | `pick_substitute` | `pick.substitute` | 5 |
| ↩️ [ピッキングを取り消す](#flujo-pick-undo) | `pick_undo` | `pick.undo` | 2 |
| 🔁 [補充](#flujo-replenish) | `replenish` | `replenish.confirm` | 1 |
| 🔢 [棚卸](#flujo-count) | `count` | `count.submit` | 3 |
| 🚚 [移管品の入庫](#flujo-transfer-receive) | `transfer_receive` | `inventory.transfer_receive` | 5 |
| 🚚 [トラック積み込み](#flujo-load) | `load` | `load.scan` | 1 |
| 🧱 [パレット作成](#flujo-lpn-build) | `lpn_build` | `lpn.build` | 6 |
| 📦 [箱をパレットに載せる](#flujo-lpn-nest) | `lpn_nest` | `lpn.nest` | 2 |
| 🚜 [パレットごと移動](#flujo-lpn-move) | `lpn_move` | `lpn.move` | 2 |
| 🔒 [パレット確定](#flujo-lpn-close) | `lpn_close` | `lpn.close` | 3 |
| 🪓 [パレット解体](#flujo-lpn-dismantle) | `lpn_dismantle` | `lpn.dismantle` | 2 |
| ↔️ [移動](#flujo-move) | `move` | `inventory.move` | 5 |
| 🚛 [受付ゲート](#flujo-yard-check-in) | `yard_check_in` | `yard.check_in` | 8 |
| 🚚 [トレーラー移動](#flujo-yard-move) | `yard_move` | `yard.move_confirm` | 4 |
| ↩️ [返品の受け取り](#flujo-return-receive) | `return_receive` | `rma.receive_line` | 7 |
| 🔍 [返品の検品](#flujo-return-inspect) | `return_inspect` | `rma.inspect` | 8 |
| 🧩 [部材の運搬](#flujo-kit-stage) | `kit_stage` | `kit.stage` | 5 |
| 🎁 [キット組み立て](#flujo-kit-build) | `kit_build` | `kit.build` | 3 |

<a id="flujo-receive"></a>

## 📥 入庫 (`receive`)

最後に呼び出すコマンド：`receipt.receive_line` · 権限 `receipt.receive_line` · 終了せずに繰り返す.

事前の手順（1回だけ）：バースをスキャン → 入荷予定（ASN）、あれば → 発注書、ASNがない場合、そして `receipt.open` で開きます。

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 品目をスキャン | `sku` | スキャン | — |
| 2 | 数量 | `qty` | 数値を入力 | 品目のデータを提案; 提案：1 |
| 3 | 単位（PZA、CAJA…）、バラ以外の場合 | `uom` | 入力 | スキップ可; 「追加項目」の中 |
| 4 | ロット | `lotCode` | スキャン | 表示条件：品目がロット管理あり; スキップ可; 品目のデータを提案 |
| 5 | 期限 | `expiryDate` | 日付を入力 | 表示条件：品目が期限管理あり; スキップ可; 品目のデータを提案 |
| 6 | シリアル | `serial` | スキャン | 表示条件：品目がシリアル管理あり; スキップ可 |
| 7 | パレットのラベル（LPN） | `lpnCode` | スキャン | スキップ可; 「追加項目」の中 |
| 8 | 温度 °C | `temperatureC` | 数値を入力 | 表示条件：品目が温度入力あり; スキップ可 |
| 9 | 実重量（kg）、重量が変わる品目の場合 | `actualWeightKg` | 数値を入力 | 表示条件：品目が可変重量; スキップ可 |
| 10 | 破損している数 | `damagedQty` | 数値を入力 | スキップ可; 「追加項目」の中 |
| 11 | 破損の理由 | `damageReason` | 選択 | 表示条件：damagedQtyが0より大きい; スキップ可 |

完了時の表示：*{sku}を{qty}点入庫[（ロット {lotCode}）][、パレット {lpnCode}][（破損{damagedQty}点）]。*

```mermaid
flowchart TD
  inicio(["Recibirをタップ"])
  previo0["バースをスキャン"]
  previo1["入荷予定（ASN）、あれば （スキップ可）"]
  previo2["発注書、ASNがない場合 （スキップ可）"]
  previo_cmd[["receipt.openで開く（1回）"]]
  p0["スキャン: 品目をスキャン"]
  p1["数値を入力: 数量 · 品目のデータを提案 · 提案：1"]
  d2{"「追加項目」をタップしましたか？"}
  p2["入力: 単位（PZA、CAJA…）、バラ以外の場合 · スキップ可 · 「追加項目」の中"]
  d3{"¿品目がロット管理あり?"}
  p3["スキャン: ロット · スキップ可 · 品目のデータを提案"]
  d4{"¿品目が期限管理あり?"}
  p4["日付を入力: 期限 · スキップ可 · 品目のデータを提案"]
  d5{"¿品目がシリアル管理あり?"}
  p5["スキャン: シリアル · スキップ可"]
  d6{"「追加項目」をタップしましたか？"}
  p6["スキャン: パレットのラベル（LPN） · スキップ可 · 「追加項目」の中"]
  d7{"¿品目が温度入力あり?"}
  p7["数値を入力: 温度 °C · スキップ可"]
  d8{"¿品目が可変重量?"}
  p8["数値を入力: 実重量（kg）、重量が変わる品目の場合 · スキップ可"]
  d9{"「追加項目」をタップしましたか？"}
  p9["数値を入力: 破損している数 · スキップ可 · 「追加項目」の中"]
  d10{"¿damagedQtyが0より大きい?"}
  p10["選択: 破損の理由 · スキップ可"]
  comando[["receipt.receive_line を送る"]]
  fin(["緑のメッセージ：«sku»を«qty»点入庫（ロット «lotCode»）、パレット «lpnCode»（破損«damagedQty»点）。"])
  salida(["メニューに戻る"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"はい"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"はい"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"はい"| p5
  p5 --> d6
  d5 -->|"no"| d6
  d6 -->|"はい"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"はい"| p7
  p7 --> d8
  d7 -->|"no"| d8
  d8 -->|"はい"| p8
  p8 --> d9
  d8 -->|"no"| d9
  d9 -->|"はい"| p9
  p9 --> d10
  d9 -->|"no"| d10
  d10 -->|"はい"| p10
  p10 --> comando
  d10 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p10
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-receive-pallet"></a>

## 🧱 パレット入庫 (`receive_pallet`)

最後に呼び出すコマンド：`receipt.receive_lpn` · 権限 `receipt.receive_line` · 終了せずに繰り返す.

事前の手順（1回だけ）：バースをスキャン → 入荷予定（ASN）、あれば → 発注書、ASNがない場合、そして `receipt.open` で開きます。

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | パレットのラベル（LPN）をスキャン | `lpnCode` | スキャン | — |
| 2 | 温度 °C | `temperatureC` | 数値を入力 | スキップ可 |

完了時の表示：*パレット{lpnCode}を入庫しました。*

```mermaid
flowchart TD
  inicio(["Recibir tarimaをタップ"])
  previo0["バースをスキャン"]
  previo1["入荷予定（ASN）、あれば （スキップ可）"]
  previo2["発注書、ASNがない場合 （スキップ可）"]
  previo_cmd[["receipt.openで開く（1回）"]]
  p0["スキャン: パレットのラベル（LPN）をスキャン"]
  p1["数値を入力: 温度 °C · スキップ可"]
  comando[["receipt.receive_lpn を送る"]]
  fin(["緑のメッセージ：パレット«lpnCode»を入庫しました。"])
  salida(["メニューに戻る"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p1
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-refuse"></a>

## ⛔ バースで受け取り拒否 (`refuse`)

最後に呼び出すコマンド：`receipt.refuse` · 権限 `receipt.receive_line` · 終了せずに繰り返す.

事前の手順（1回だけ）：バースをスキャン → 入荷予定（ASN）、あれば → 発注書、ASNがない場合、そして `receipt.open` で開きます。

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 品目をスキャン | `sku` | スキャン | — |
| 2 | 拒否する数量 | `qty` | 数値を入力 | — |
| 3 | 理由 | `reason` | 選択 | — |
| 4 | メモ | `note` | 入力 | スキップ可; 「追加項目」の中 |

完了時の表示：*{sku}を{qty}点拒否（{reason}）。*

```mermaid
flowchart TD
  inicio(["Rechazar en andénをタップ"])
  previo0["バースをスキャン"]
  previo1["入荷予定（ASN）、あれば （スキップ可）"]
  previo2["発注書、ASNがない場合 （スキップ可）"]
  previo_cmd[["receipt.openで開く（1回）"]]
  p0["スキャン: 品目をスキャン"]
  p1["数値を入力: 拒否する数量"]
  p2["選択: 理由"]
  d3{"「追加項目」をタップしましたか？"}
  p3["入力: メモ · スキップ可 · 「追加項目」の中"]
  comando[["receipt.refuse を送る"]]
  fin(["緑のメッセージ：«sku»を«qty»点拒否（«reason»）。"])
  salida(["メニューに戻る"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"はい"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p3
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-receive-unknown"></a>

## ❓ 未登録の品目 (`receive_unknown`)

最後に呼び出すコマンド：`receipt.receive_unknown` · 権限 `receipt.receive_line` · 終了せずに繰り返す.

事前の手順（1回だけ）：バースをスキャン → 入荷予定（ASN）、あれば → 発注書、ASNがない場合、そして `receipt.open` で開きます。

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | ラベルの内容をスキャンまたは入力 | `scannedCode` | スキャン | — |
| 2 | 数量 | `qty` | 数値を入力 | — |
| 3 | 商品の特徴を入力（色、ブランド、荷姿） | `description` | 入力 | — |

完了時の表示：*「{scannedCode}」を未登録品として{qty}点記録しました。*

```mermaid
flowchart TD
  inicio(["Artículo desconocidoをタップ"])
  previo0["バースをスキャン"]
  previo1["入荷予定（ASN）、あれば （スキップ可）"]
  previo2["発注書、ASNがない場合 （スキップ可）"]
  previo_cmd[["receipt.openで開く（1回）"]]
  p0["スキャン: ラベルの内容をスキャンまたは入力"]
  p1["数値を入力: 数量"]
  p2["入力: 商品の特徴を入力（色、ブランド、荷姿）"]
  comando[["receipt.receive_unknown を送る"]]
  fin(["緑のメッセージ：「«scannedCode»」を未登録品として«qty»点記録しました。"])
  salida(["メニューに戻る"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p2
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-putaway-pallet"></a>

## 🏗️ パレット棚入れ (`putaway_pallet`)

最後に呼び出すコマンド：`putaway.confirm_lpn` · 権限 `putaway.confirm` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | パレット（LPN）をスキャン | `lpnCode` | スキャン | — |
| 2 | 行き先のロケーションをスキャン | `toLocationCode` | スキャン | — |
| 3 | 提案と違う場合の理由 | `overrideReason` | 入力 | スキップ可 |

完了時の表示：*パレット{lpnCode}を{toLocationCode}に棚入れしました。*

```mermaid
flowchart TD
  inicio(["Acomodar tarimaをタップ"])
  p0["スキャン: パレット（LPN）をスキャン"]
  p1["スキャン: 行き先のロケーションをスキャン"]
  p2["入力: 提案と違う場合の理由 · スキップ可"]
  comando[["putaway.confirm_lpn を送る"]]
  fin(["緑のメッセージ：パレット«lpnCode»を«toLocationCode»に棚入れしました。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p2
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-inspect"></a>

## 🔬 検品 (`inspect`)

最後に呼び出すコマンド：`receipt.inspection_decide` · 権限 `receipt.inspection_decide` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 検査（INS-…）をスキャン | `inspectionNumber` | スキャン | — |
| 2 | 判定 | `result` | 選択 | — |
| 3 | 合格数（一部合格の場合） | `acceptedQty` | 数値を入力 | 表示条件：result＝partial; スキップ可 |
| 4 | 不合格数（一部合格の場合） | `rejectedQty` | 数値を入力 | 表示条件：result＝partial; スキップ可 |
| 5 | 不合格分の行き先 | `disposition` | 選択 | 表示条件：result＝rejected または partial; スキップ可 |
| 6 | 理由 / メモ | `note` | 入力 | スキップ可; 「追加項目」の中 |

完了時の表示：*検査{inspectionNumber}：{result}。*

```mermaid
flowchart TD
  inicio(["Inspeccionarをタップ"])
  p0["スキャン: 検査（INS-…）をスキャン"]
  p1["選択: 判定"]
  d2{"¿result＝partial?"}
  p2["数値を入力: 合格数（一部合格の場合） · スキップ可"]
  d3{"¿result＝partial?"}
  p3["数値を入力: 不合格数（一部合格の場合） · スキップ可"]
  d4{"¿result＝rejected または partial?"}
  p4["選択: 不合格分の行き先 · スキップ可"]
  d5{"「追加項目」をタップしましたか？"}
  p5["入力: 理由 / メモ · スキップ可 · 「追加項目」の中"]
  comando[["receipt.inspection_decide を送る"]]
  fin(["緑のメッセージ：検査«inspectionNumber»：«result»。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"はい"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"はい"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"はい"| p5
  p5 --> comando
  d5 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p5
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-putaway"></a>

## 📦 棚入れ (`putaway`)

最後に呼び出すコマンド：`putaway.confirm` · 権限 `putaway.confirm` · putawayの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 行き先のロケーションをスキャン | `toLocationCode` | スキャン | — |
| 2 | 数量 | `qty` | 数値を入力 | スキップ可; 作業の値を確認なしで受け入れる |
| 3 | 提案と違う場合の理由 | `overrideReason` | 入力 | 表示条件：toLocationCodeが作業の指定と違う; スキップ可 |

完了時の表示：*{task.sku}を{qty|task.qty}点、{toLocationCode}に棚入れしました。*

```mermaid
flowchart TD
  inicio(["Acomodarをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: 行き先のロケーションをスキャン"]
  p1["数値を入力: 数量 · スキップ可 · 作業の値を確認なしで受け入れる"]
  d2{"¿toLocationCodeが作業の指定と違う?"}
  p2["入力: 提案と違う場合の理由 · スキップ可"]
  comando[["putaway.confirm を送る"]]
  fin(["緑のメッセージ：«task.sku»を«qty または task.qty»点、«toLocationCode»に棚入れしました。"])
  salida(["メニューに戻る"])
  x0>"ロケーション満杯 (putaway.report_full)"]
  x1>"途中で中断 (putaway.pause)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：警告して再スキャン"| p0
  p0 --> p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p2
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
  p0 -.->|"ボタン"| x1
  x1 -.-> salida
```

<a id="flujo-pick"></a>

## 🛒 ピッキング (`pick`)

最後に呼び出すコマンド：`pick.confirm` · 権限 `pick.confirm` · pickの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | ロケーションをスキャン | `locationCode` | スキャン | — |
| 2 | 品目をスキャン | `sku` | スキャン | — |
| 3 | ロット | `lotCode` | スキャン | 表示条件：作業にlot codeあり; スキップ可 |
| 4 | 数量 | `qty` | 数値を入力 | 作業の数量が1なら聞かない |
| 5 | 実重量（kg）、重量が変わる品目の場合 | `actualWeightKg` | 数値を入力 | 表示条件：作業にcatch weightあり; スキップ可 |

完了時の表示：*{locationCode}から{sku}を{qty}点ピッキング。*

```mermaid
flowchart TD
  inicio(["Surtirをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: ロケーションをスキャン"]
  p1["スキャン: 品目をスキャン"]
  d2{"¿作業にlot codeあり?"}
  p2["スキャン: ロット · スキップ可"]
  p3["数値を入力: 数量 · 作業の数量が1なら聞かない"]
  d4{"¿作業にcatch weightあり?"}
  p4["数値を入力: 実重量（kg）、重量が変わる品目の場合 · スキップ可"]
  comando[["pick.confirm を送る"]]
  fin(["緑のメッセージ：«locationCode»から«sku»を«qty»点ピッキング。"])
  salida(["メニューに戻る"])
  x0>"欠品を報告 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：警告して再スキャン"| p0
  p0 --> p1
  p1 -.->|"不一致：警告して再スキャン"| p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 -.->|"不一致：警告して再スキャン"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"はい"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p4
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
```

<a id="flujo-pick-cluster"></a>

## 🛒 カートピッキング (`pick_cluster`)

最後に呼び出すコマンド：`pick.confirm` · 権限 `pick.confirm` · pickの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | ロケーションをスキャン | `locationCode` | スキャン | — |
| 2 | 品目をスキャン | `sku` | スキャン | — |
| 3 | ロット | `lotCode` | スキャン | 表示条件：作業にlot codeあり; スキップ可 |
| 4 | 数量 | `qty` | 数値を入力 | 作業の数量が1なら聞かない |
| 5 | オーダーのコンテナをスキャン | `containerCode` | スキャン | — |

完了時の表示：*{locationCode}から{sku}を{qty}点、コンテナ{containerCode}にピッキング。*

```mermaid
flowchart TD
  inicio(["Surtir a carritoをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: ロケーションをスキャン"]
  p1["スキャン: 品目をスキャン"]
  d2{"¿作業にlot codeあり?"}
  p2["スキャン: ロット · スキップ可"]
  p3["数値を入力: 数量 · 作業の数量が1なら聞かない"]
  p4["スキャン: オーダーのコンテナをスキャン"]
  comando[["pick.confirm を送る"]]
  fin(["緑のメッセージ：«locationCode»から«sku»を«qty»点、コンテナ«containerCode»にピッキング。"])
  salida(["メニューに戻る"])
  x0>"欠品を報告 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：警告して再スキャン"| p0
  p0 --> p1
  p1 -.->|"不一致：警告して再スキャン"| p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 -.->|"不一致：警告して再スキャン"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 -.->|"不一致：警告して再スキャン"| p4
  p4 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p4
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
```

<a id="flujo-pick-over"></a>

## ➕ 取りすぎた (`pick_over`)

最後に呼び出すコマンド：`pick.confirm` · 権限 `pick.confirm` · pickの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | ロケーションをスキャン | `locationCode` | スキャン | — |
| 2 | 品目をスキャン | `sku` | スキャン | — |
| 3 | ロット | `lotCode` | スキャン | 表示条件：作業にlot codeあり; スキップ可 |
| 4 | 取った数量 | `qty` | 数値を入力 | 2回入力する |
| 5 | 多く取ったことに間違いありませんか？ | `confirmOverPick` | 選択 | — |

完了時の表示：*{locationCode}から{sku}を{qty}点ピッキング（取りすぎ、確認済み）。*

```mermaid
flowchart TD
  inicio(["Surtí de másをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: ロケーションをスキャン"]
  p1["スキャン: 品目をスキャン"]
  d2{"¿作業にlot codeあり?"}
  p2["スキャン: ロット · スキップ可"]
  p3["数値を入力: 取った数量 · 2回入力する"]
  p4["選択: 多く取ったことに間違いありませんか？"]
  comando[["pick.confirm を送る"]]
  fin(["緑のメッセージ：«locationCode»から«sku»を«qty»点ピッキング（取りすぎ、確認済み）。"])
  salida(["メニューに戻る"])
  x0>"欠品を報告 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：警告して再スキャン"| p0
  p0 --> p1
  p1 -.->|"不一致：警告して再スキャン"| p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 -.->|"不一致：警告して再スキャン"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p4
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
```

<a id="flujo-pick-empty"></a>

## 🕳️ ロケーションが空 (`pick_empty`)

最後に呼び出すコマンド：`pick.location_empty` · 権限 `pick.location_empty` · pickの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 空のロケーションをスキャン | `locationCode` | スキャン | — |
| 2 | コメント | `reason` | 入力 | スキップ可; 「追加項目」の中 |

完了時の表示：*ロケーション{locationCode}が空と報告しました。*

```mermaid
flowchart TD
  inicio(["Ubicación vacíaをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: 空のロケーションをスキャン"]
  d1{"「追加項目」をタップしましたか？"}
  p1["入力: コメント · スキップ可 · 「追加項目」の中"]
  comando[["pick.location_empty を送る"]]
  fin(["緑のメッセージ：ロケーション«locationCode»が空と報告しました。"])
  salida(["メニューに戻る"])
  x0>"欠品を報告 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：警告して再スキャン"| p0
  p0 --> d1
  d1 -->|"はい"| p1
  p1 --> comando
  d1 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p1
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
```

<a id="flujo-pick-damaged"></a>

## 💥 破損品 (`pick_damaged`)

最後に呼び出すコマンド：`pick.damaged` · 権限 `pick.damaged` · pickの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | ロケーションをスキャン | `locationCode` | スキャン | — |
| 2 | 破損した品目をスキャン | `sku` | スキャン | — |
| 3 | 破損している点数 | `damagedQty` | 数値を入力 | — |
| 4 | 破損の内容 | `reason` | 入力 | — |

完了時の表示：*{locationCode}で{sku}の破損を{damagedQty}点報告しました。*

```mermaid
flowchart TD
  inicio(["Artículo dañadoをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: ロケーションをスキャン"]
  p1["スキャン: 破損した品目をスキャン"]
  p2["数値を入力: 破損している点数"]
  p3["入力: 破損の内容"]
  comando[["pick.damaged を送る"]]
  fin(["緑のメッセージ：«locationCode»で«sku»の破損を«damagedQty»点報告しました。"])
  salida(["メニューに戻る"])
  x0>"欠品を報告 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：警告して再スキャン"| p0
  p0 --> p1
  p1 -.->|"不一致：警告して再スキャン"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p3
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
```

<a id="flujo-pick-alternate"></a>

## ↪️ 別の場所からピッキング (`pick_alternate`)

最後に呼び出すコマンド：`pick.from_alternate` · 権限 `pick.from_alternate` · pickの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 取る場所のロケーションをスキャン | `locationCode` | スキャン | — |
| 2 | 品目をスキャン | `sku` | スキャン | — |
| 3 | 数量 | `qty` | 数値を入力 | 作業の数量が1なら聞かない |
| 4 | 理由 | `reason` | 入力 | — |

完了時の表示：*{locationCode}（代替ロケーション）から{sku}を{qty}点ピッキング。*

```mermaid
flowchart TD
  inicio(["Surtir de otra ubicaciónをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: 取る場所のロケーションをスキャン"]
  p1["スキャン: 品目をスキャン"]
  p2["数値を入力: 数量 · 作業の数量が1なら聞かない"]
  p3["入力: 理由"]
  comando[["pick.from_alternate を送る"]]
  fin(["緑のメッセージ：«locationCode»（代替ロケーション）から«sku»を«qty»点ピッキング。"])
  salida(["メニューに戻る"])
  x0>"欠品を報告 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 -.->|"不一致：警告して再スキャン"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p3
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
```

<a id="flujo-pick-substitute"></a>

## 🔄 品目を代替 (`pick_substitute`)

最後に呼び出すコマンド：`pick.substitute` · 権限 `pick.substitute` · pickの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 代替品のロケーションをスキャン | `locationCode` | スキャン | — |
| 2 | 代替品をスキャン | `sku` | スキャン | — |
| 3 | ロット | `lotCode` | スキャン | 表示条件：品目がロット管理あり; スキップ可 |
| 4 | 代替品の数量 | `qty` | 数値を入力 | — |
| 5 | 理由 | `reason` | 入力 | — |

完了時の表示：*代替：{locationCode}から{sku}を{qty}点。*

```mermaid
flowchart TD
  inicio(["Sustituir artículoをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: 代替品のロケーションをスキャン"]
  p1["スキャン: 代替品をスキャン"]
  d2{"¿品目がロット管理あり?"}
  p2["スキャン: ロット · スキップ可"]
  p3["数値を入力: 代替品の数量"]
  p4["入力: 理由"]
  comando[["pick.substitute を送る"]]
  fin(["緑のメッセージ：代替：«locationCode»から«sku»を«qty»点。"])
  salida(["メニューに戻る"])
  x0>"欠品を報告 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p4
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
```

<a id="flujo-pick-undo"></a>

## ↩️ ピッキングを取り消す (`pick_undo`)

最後に呼び出すコマンド：`pick.undo` · 権限 `pick.undo` · pickの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | ロケーションに戻す数量 | `qty` | 数値を入力 | 2回入力する |
| 2 | 何があったか | `reason` | 入力 | — |

完了時の表示：*{task.sku}を{qty}点{task.from_location}に戻しました。*

```mermaid
flowchart TD
  inicio(["Deshacer surtidoをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["数値を入力: ロケーションに戻す数量 · 2回入力する"]
  p1["入力: 何があったか"]
  comando[["pick.undo を送る"]]
  fin(["緑のメッセージ：«task.sku»を«qty»点«task.from_location»に戻しました。"])
  salida(["メニューに戻る"])
  x0>"欠品を報告 (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p1
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
```

<a id="flujo-replenish"></a>

## 🔁 補充 (`replenish`)

最後に呼び出すコマンド：`replenish.confirm` · 権限 `replenish.confirm` · replenishの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | ピッキングロケーションをスキャン | `toLocationCode` | スキャン | — |

完了時の表示：*{toLocationCode}に{task.sku}を補充[：{result.qty|task.qty}点]。*

```mermaid
flowchart TD
  inicio(["Reabastecerをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: ピッキングロケーションをスキャン"]
  comando[["replenish.confirm を送る"]]
  fin(["緑のメッセージ：«toLocationCode»に«task.sku»を補充：«result.qty または task.qty»点。"])
  salida(["メニューに戻る"])
  x0>"補充元に在庫なし (replenish.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：警告して再スキャン"| p0
  p0 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p0
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
  p0 -.->|"ボタン"| x0
  x0 -.-> salida
```

<a id="flujo-count"></a>

## 🔢 棚卸 (`count`)

最後に呼び出すコマンド：`count.submit` · 権限 `count.submit` · countの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 品目をスキャン | `sku` | スキャン | — |
| 2 | ロット | `lotCode` | スキャン | 表示条件：品目がロット管理あり; スキップ可 |
| 3 | 数えた数量 | `qty` | 数値を入力 | — |

完了時の表示：*{task.from_location|task.to_location}の棚卸を送信しました：{lineCount}行。*

```mermaid
flowchart TD
  inicio(["Contarをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: 品目をスキャン"]
  d1{"¿品目がロット管理あり?"}
  p1["スキャン: ロット · スキップ可"]
  p2["数値を入力: 数えた数量"]
  comando[["終了：すべての明細でcount.submitを送る"]]
  fin(["緑のメッセージ：«task.from_location または task.to_location»の棚卸を送信しました：«lineCount»行。"])
  salida(["メニューに戻る"])
  inicio --> tarea
  tarea --> p0
  p0 --> d1
  d1 -->|"はい"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 -.->|"次の明細"| p0
  p2 -->|"終了"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p2
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
```

<a id="flujo-transfer-receive"></a>

## 🚚 移管品の入庫 (`transfer_receive`)

最後に呼び出すコマンド：`inventory.transfer_receive` · 権限 `inventory.transfer_receive` · 終了せずに繰り返す.

事前の手順（1回だけ）：在庫移管の番号をスキャン、そして `inventory.transfer_receipt_start` で開きます。

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 品目をスキャン | `sku` | スキャン | — |
| 2 | ロット | `lotCode` | スキャン | 表示条件：品目がロット管理あり; スキップ可 |
| 3 | 数量 | `qty` | 数値を入力 | 提案：1 |
| 4 | 置く場所をスキャン | `toLocationCode` | スキャン | — |
| 5 | 状態：bueno（良好）または dañado（破損）と入力 | `condition` | 入力 | スキップ可; 「追加項目」の中; 提案：bueno |

完了時の表示：*移管品の{sku}[（ロット {lotCode}）]を{toLocationCode}に{qty}点入庫。*

```mermaid
flowchart TD
  inicio(["Recibir traspasoをタップ"])
  previo0["在庫移管の番号をスキャン"]
  previo_cmd[["inventory.transfer_receipt_startで開く（1回）"]]
  p0["スキャン: 品目をスキャン"]
  d1{"¿品目がロット管理あり?"}
  p1["スキャン: ロット · スキップ可"]
  p2["数値を入力: 数量 · 提案：1"]
  p3["スキャン: 置く場所をスキャン"]
  d4{"「追加項目」をタップしましたか？"}
  p4["入力: 状態：bueno（良好）または dañado（破損）と入力 · スキップ可 · 「追加項目」の中 · 提案：bueno"]
  comando[["inventory.transfer_receive を送る"]]
  fin(["緑のメッセージ：移管品の«sku»（ロット «lotCode»）を«toLocationCode»に«qty»点入庫。"])
  salida(["メニューに戻る"])
  inicio --> previo0
  previo0 --> previo_cmd
  previo_cmd --> p0
  p0 --> d1
  d1 -->|"はい"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 --> p3
  p3 --> d4
  d4 -->|"はい"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p4
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-load"></a>

## 🚚 トラック積み込み (`load`)

最後に呼び出すコマンド：`load.scan` · 権限 `load.scan` · 終了せずに繰り返す.

事前の手順（1回だけ）：積み込みをスキャン → バースをスキャン、そして `load.start` で開きます。

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 積む箱またはパレットをスキャン | `containerCode` | スキャン | — |

完了時の表示：*{containerCode}を積み込みに載せました。*

```mermaid
flowchart TD
  inicio(["Cargar camiónをタップ"])
  previo0["積み込みをスキャン"]
  previo1["バースをスキャン"]
  previo_cmd[["load.startで開く（1回）"]]
  p0["スキャン: 積む箱またはパレットをスキャン"]
  comando[["load.scan を送る"]]
  fin(["緑のメッセージ：«containerCode»を積み込みに載せました。"])
  salida(["メニューに戻る"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p0
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-lpn-build"></a>

## 🧱 パレット作成 (`lpn_build`)

最後に呼び出すコマンド：`lpn.build` · 権限 `lpn.build` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 作成する場所のロケーションをスキャン | `locationCode` | スキャン | — |
| 2 | パレットのラベルをスキャン（空欄＝新規） | `lpnCode` | スキャン | スキップ可 |
| 3 | パレットの種類（GMA-48X40、EUR-1200X800…） | `typeCode` | 入力 | スキップ可; 「追加項目」の中 |
| 4 | 品目またはそのケースをスキャン | `sku` | スキャン | — |
| 5 | ロット | `lotCode` | スキャン | 表示条件：品目がロット管理あり; スキップ可 |
| 6 | 数量（スキャンした単位） | `qty` | 数値を入力 | 2回入力する |

完了時の表示：*{sku}を{qty}点、パレット{lpnCode|result.lpnCode|result.code}に追加しました。*

```mermaid
flowchart TD
  inicio(["Armar tarimaをタップ"])
  p0["スキャン: 作成する場所のロケーションをスキャン"]
  p1["スキャン: パレットのラベルをスキャン（空欄＝新規） · スキップ可"]
  d2{"「追加項目」をタップしましたか？"}
  p2["入力: パレットの種類（GMA-48X40、EUR-1200X800…） · スキップ可 · 「追加項目」の中"]
  p3["スキャン: 品目またはそのケースをスキャン"]
  d4{"¿品目がロット管理あり?"}
  p4["スキャン: ロット · スキップ可"]
  p5["数値を入力: 数量（スキャンした単位） · 2回入力する"]
  comando[["lpn.build を送る"]]
  fin(["緑のメッセージ：«sku»を«qty»点、パレット«lpnCode または result.lpnCode または result.code»に追加しました。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"はい"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p5
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-lpn-nest"></a>

## 📦 箱をパレットに載せる (`lpn_nest`)

最後に呼び出すコマンド：`lpn.nest` · 権限 `lpn.nest` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | パレットをスキャン | `parentLpnCode` | スキャン | — |
| 2 | 載せる箱をスキャン | `lpnCode` | スキャン | — |

完了時の表示：*箱{lpnCode}をパレット{parentLpnCode}に載せました。*

```mermaid
flowchart TD
  inicio(["Caja a tarimaをタップ"])
  p0["スキャン: パレットをスキャン"]
  p1["スキャン: 載せる箱をスキャン"]
  comando[["lpn.nest を送る"]]
  fin(["緑のメッセージ：箱«lpnCode»をパレット«parentLpnCode»に載せました。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p1
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-lpn-move"></a>

## 🚜 パレットごと移動 (`lpn_move`)

最後に呼び出すコマンド：`lpn.move` · 権限 `lpn.move` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | パレット（LPN）をスキャン | `lpnCode` | スキャン | — |
| 2 | 行き先のロケーションをスキャン | `toLocationCode` | スキャン | — |

完了時の表示：*パレット{lpnCode}を{toLocationCode}に移動しました。*

```mermaid
flowchart TD
  inicio(["Mover tarima completaをタップ"])
  p0["スキャン: パレット（LPN）をスキャン"]
  p1["スキャン: 行き先のロケーションをスキャン"]
  comando[["lpn.move を送る"]]
  fin(["緑のメッセージ：パレット«lpnCode»を«toLocationCode»に移動しました。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p1
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-lpn-close"></a>

## 🔒 パレット確定 (`lpn_close`)

最後に呼び出すコマンド：`lpn.close` · 権限 `lpn.close` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | パレットをスキャン | `lpnCode` | スキャン | — |
| 2 | 測った高さ（cm）、測った場合 | `heightCm` | 数値を入力 | スキップ可; 「追加項目」の中 |
| 3 | はかりの重量（kg）、量った場合 | `weightKg` | 数値を入力 | スキップ可; 「追加項目」の中 |

完了時の表示：*パレット{lpnCode}を確定しました。*

```mermaid
flowchart TD
  inicio(["Cerrar tarimaをタップ"])
  p0["スキャン: パレットをスキャン"]
  d1{"「追加項目」をタップしましたか？"}
  p1["数値を入力: 測った高さ（cm）、測った場合 · スキップ可 · 「追加項目」の中"]
  d2{"「追加項目」をタップしましたか？"}
  p2["数値を入力: はかりの重量（kg）、量った場合 · スキップ可 · 「追加項目」の中"]
  comando[["lpn.close を送る"]]
  fin(["緑のメッセージ：パレット«lpnCode»を確定しました。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> d1
  d1 -->|"はい"| p1
  p1 --> d2
  d1 -->|"no"| d2
  d2 -->|"はい"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p2
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-lpn-dismantle"></a>

## 🪓 パレット解体 (`lpn_dismantle`)

最後に呼び出すコマンド：`lpn.dismantle` · 権限 `lpn.dismantle` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 解体するパレットをスキャン | `lpnCode` | スキャン | — |
| 2 | 理由 | `reason` | 入力 | — |

完了時の表示：*パレット{lpnCode}を解体しました。*

```mermaid
flowchart TD
  inicio(["Desarmar tarimaをタップ"])
  p0["スキャン: 解体するパレットをスキャン"]
  p1["入力: 理由"]
  comando[["lpn.dismantle を送る"]]
  fin(["緑のメッセージ：パレット«lpnCode»を解体しました。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p1
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-move"></a>

## ↔️ 移動 (`move`)

最後に呼び出すコマンド：`inventory.move` · 権限 `inventory.move` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 移動元のロケーションをスキャン | `fromLocationCode` | スキャン | — |
| 2 | 品目をスキャン | `sku` | スキャン | — |
| 3 | ロット | `lotCode` | スキャン | 表示条件：品目がロット管理あり; スキップ可 |
| 4 | 数量 | `qty` | 数値を入力 | — |
| 5 | 行き先のロケーションをスキャン | `toLocationCode` | スキャン | — |

完了時の表示：*{sku}[（ロット {lotCode}）]を{fromLocationCode}から{toLocationCode}へ{result.qty|qty}点移動しました。*

```mermaid
flowchart TD
  inicio(["Moverをタップ"])
  p0["スキャン: 移動元のロケーションをスキャン"]
  p1["スキャン: 品目をスキャン"]
  d2{"¿品目がロット管理あり?"}
  p2["スキャン: ロット · スキップ可"]
  p3["数値を入力: 数量"]
  p4["スキャン: 行き先のロケーションをスキャン"]
  comando[["inventory.move を送る"]]
  fin(["緑のメッセージ：«sku»（ロット «lotCode»）を«fromLocationCode»から«toLocationCode»へ«result.qty または qty»点移動しました。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p4
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-yard-check-in"></a>

## 🚛 受付ゲート (`yard_check_in`)

最後に呼び出すコマンド：`yard.check_in` · 権限 `yard.check_in` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | トレーラー番号をスキャンまたは入力 | `number` | スキャン | — |
| 2 | 運送会社 | `carrierCode` | スキャン | スキップ可 |
| 3 | 積載ありですか、空車ですか？ | `loadState` | 選択 | — |
| 4 | 封印をスキャン | `sealNumber` | スキャン | スキップ可 |
| 5 | 予約の参照番号（ASNまたは出荷）、あれば | `appointmentReference` | スキャン | スキップ可 |
| 6 | ナンバープレート | `plate` | 入力 | スキップ可 |
| 7 | ドライバー名 | `driverName` | 入力 | スキップ可 |
| 8 | 車両の種類 | `kind` | 選択 | 提案：trailer |

完了時の表示：*入場を記録しました：{number}（{loadState}）。*

```mermaid
flowchart TD
  inicio(["Casetaをタップ"])
  p0["スキャン: トレーラー番号をスキャンまたは入力"]
  p1["スキャン: 運送会社 · スキップ可"]
  p2["選択: 積載ありですか、空車ですか？"]
  p3["スキャン: 封印をスキャン · スキップ可"]
  p4["スキャン: 予約の参照番号（ASNまたは出荷）、あれば · スキップ可"]
  p5["入力: ナンバープレート · スキップ可"]
  p6["入力: ドライバー名 · スキップ可"]
  p7["選択: 車両の種類 · 提案：trailer"]
  comando[["yard.check_in を送る"]]
  fin(["緑のメッセージ：入場を記録しました：«number»（«loadState»）。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> p3
  p3 --> p4
  p4 --> p5
  p5 --> p6
  p6 --> p7
  p7 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p7
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-yard-move"></a>

## 🚚 トレーラー移動 (`yard_move`)

最後に呼び出すコマンド：`yard.move_confirm` · 権限 `yard.move_confirm` · yard_moveの作業を扱う.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | トレーラーをスキャン | `number` | スキャン | — |
| 2 | 今ある場所をスキャン（駐車枠またはドア） | `fromCode` | スキャン | — |
| 3 | 停めた場所をスキャン | `toCode` | スキャン | — |
| 4 | 作業の移動先と違う場合の理由 | `overrideReason` | 入力 | 表示条件：toCodeが作業の指定と違う; スキップ可 |

完了時の表示：*トレーラー{number}を{toCode}に移動しました。*

```mermaid
flowchart TD
  inicio(["Mover remolqueをタップ"])
  tarea["一覧から作業を取る（または前の作業が終わると自動で届く）"]
  p0["スキャン: トレーラーをスキャン"]
  p1["スキャン: 今ある場所をスキャン（駐車枠またはドア）"]
  p2["スキャン: 停めた場所をスキャン"]
  d3{"¿toCodeが作業の指定と違う?"}
  p3["入力: 作業の移動先と違う場合の理由 · スキップ可"]
  comando[["yard.move_confirm を送る"]]
  fin(["緑のメッセージ：トレーラー«number»を«toCode»に移動しました。"])
  salida(["メニューに戻る"])
  inicio --> tarea
  tarea --> p0
  p0 -.->|"不一致：警告して再スキャン"| p0
  p0 --> p1
  p1 -.->|"不一致：警告して再スキャン"| p1
  p1 --> p2
  p2 -.->|"不一致：警告して再スキャン"| p2
  p2 --> d3
  d3 -->|"はい"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p3
  comando --> fin
  fin -.->|"次の作業"| tarea
  fin --> salida
```

<a id="flujo-return-receive"></a>

## ↩️ 返品の受け取り (`return_receive`)

最後に呼び出すコマンド：`rma.receive_line` · 権限 `rma.receive_line` · 終了せずに繰り返す.

事前の手順（1回だけ）：返品台をスキャン → RMAをスキャン、そして `rma.receive_open` で開きます。

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 品目をスキャン | `sku` | スキャン | — |
| 2 | 数量 | `qty` | 数値を入力 | 提案：1 |
| 3 | ロット | `lotCode` | スキャン | 表示条件：品目がロット管理あり; スキップ可 |
| 4 | 期限 | `expiryDate` | 日付を入力 | 表示条件：品目が期限管理あり; スキップ可 |
| 5 | シリアル | `serial` | スキャン | 表示条件：品目がシリアル管理あり; スキップ可 |
| 6 | 届いたときの状態は？ | `condition` | 選択 | 提案：good |
| 7 | メモ | `note` | 入力 | スキップ可; 「追加項目」の中 |

完了時の表示：*返品で{sku}を{qty}点受け取り（{condition}）。*

```mermaid
flowchart TD
  inicio(["Recibir devoluciónをタップ"])
  previo0["返品台をスキャン"]
  previo1["RMAをスキャン （スキップ可）"]
  previo_cmd[["rma.receive_openで開く（1回）"]]
  p0["スキャン: 品目をスキャン"]
  p1["数値を入力: 数量 · 提案：1"]
  d2{"¿品目がロット管理あり?"}
  p2["スキャン: ロット · スキップ可"]
  d3{"¿品目が期限管理あり?"}
  p3["日付を入力: 期限 · スキップ可"]
  d4{"¿品目がシリアル管理あり?"}
  p4["スキャン: シリアル · スキップ可"]
  p5["選択: 届いたときの状態は？ · 提案：good"]
  d6{"「追加項目」をタップしましたか？"}
  p6["入力: メモ · スキップ可 · 「追加項目」の中"]
  comando[["rma.receive_line を送る"]]
  fin(["緑のメッセージ：返品で«sku»を«qty»点受け取り（«condition»）。"])
  salida(["メニューに戻る"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"はい"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"はい"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> d6
  d6 -->|"はい"| p6
  p6 --> comando
  d6 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p6
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-return-inspect"></a>

## 🔍 返品の検品 (`return_inspect`)

最後に呼び出すコマンド：`rma.inspect` · 権限 `rma.inspect` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | RMAをスキャン | `rmaNumber` | スキャン | — |
| 2 | 品目をスキャン | `sku` | スキャン | — |
| 3 | ロット | `lotCode` | スキャン | 表示条件：品目がロット管理あり; スキップ可 |
| 4 | シリアル | `serial` | スキャン | 表示条件：品目がシリアル管理あり; スキップ可 |
| 5 | 数量 | `qty` | 数値を入力 | 提案：1 |
| 6 | 行き先 | `disposition` | 選択 | — |
| 7 | 行き先のロケーション（利用可に戻す場合） | `toLocationCode` | スキャン | 表示条件：disposition＝restock; スキップ可 |
| 8 | 理由 | `reason` | 入力 | スキップ可; 「追加項目」の中 |

完了時の表示：*返品{rmaNumber}：{sku}を{qty}、{disposition}へ。*

```mermaid
flowchart TD
  inicio(["Inspeccionar devoluciónをタップ"])
  p0["スキャン: RMAをスキャン"]
  p1["スキャン: 品目をスキャン"]
  d2{"¿品目がロット管理あり?"}
  p2["スキャン: ロット · スキップ可"]
  d3{"¿品目がシリアル管理あり?"}
  p3["スキャン: シリアル · スキップ可"]
  p4["数値を入力: 数量 · 提案：1"]
  p5["選択: 行き先"]
  d6{"¿disposition＝restock?"}
  p6["スキャン: 行き先のロケーション（利用可に戻す場合） · スキップ可"]
  d7{"「追加項目」をタップしましたか？"}
  p7["入力: 理由 · スキップ可 · 「追加項目」の中"]
  comando[["rma.inspect を送る"]]
  fin(["緑のメッセージ：返品«rmaNumber»：«sku»を«qty»、«disposition»へ。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"はい"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"はい"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> p5
  p5 --> d6
  d6 -->|"はい"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"はい"| p7
  p7 --> comando
  d7 -->|"no"| comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p7
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-kit-stage"></a>

## 🧩 部材の運搬 (`kit_stage`)

最後に呼び出すコマンド：`kit.stage` · 権限 `kit.stage` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 組み立て指示書をスキャン | `woNumber` | スキャン | — |
| 2 | 移動元のロケーションをスキャン | `fromLocationCode` | スキャン | — |
| 3 | 部材をスキャン | `sku` | スキャン | — |
| 4 | ロット | `lotCode` | スキャン | 表示条件：品目がロット管理あり; スキップ可 |
| 5 | 数量 | `qty` | 数値を入力 | — |

完了時の表示：*{sku}を{qty}、指示{woNumber}へ運びました。*

```mermaid
flowchart TD
  inicio(["Llevar componentesをタップ"])
  p0["スキャン: 組み立て指示書をスキャン"]
  p1["スキャン: 移動元のロケーションをスキャン"]
  p2["スキャン: 部材をスキャン"]
  d3{"¿品目がロット管理あり?"}
  p3["スキャン: ロット · スキップ可"]
  p4["数値を入力: 数量"]
  comando[["kit.stage を送る"]]
  fin(["緑のメッセージ：«sku»を«qty»、指示«woNumber»へ運びました。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"はい"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p4
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

<a id="flujo-kit-build"></a>

## 🎁 キット組み立て (`kit_build`)

最後に呼び出すコマンド：`kit.build` · 権限 `kit.build` · 終了せずに繰り返す.

| # | 画面 | 項目 | 種類 | メモ |
|---|---|---|---|---|
| 1 | 組み立て指示書をスキャン | `woNumber` | スキャン | — |
| 2 | 組み立てたキット数 | `qty` | 数値を入力 | 提案：1 |
| 3 | キットのロット | `kitLotCode` | スキャン | スキップ可 |

完了時の表示：*指示書{woNumber}のキットを{qty}個組み立てました。*

```mermaid
flowchart TD
  inicio(["Armar kitをタップ"])
  p0["スキャン: 組み立て指示書をスキャン"]
  p1["数値を入力: 組み立てたキット数 · 提案：1"]
  p2["スキャン: キットのロット · スキップ可"]
  comando[["kit.build を送る"]]
  fin(["緑のメッセージ：指示書«woNumber»のキットを«qty»個組み立てました。"])
  salida(["メニューに戻る"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"サーバーが拒否：赤い警告を出して修正"| p2
  comando --> fin
  fin -.->|"次へ"| p0
  fin --> salida
```

