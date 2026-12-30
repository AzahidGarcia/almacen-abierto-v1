<!-- fuente: docs/procesos/entradas.md 11d0ae567a04 -->
# 入荷：入庫、品質、棚入れ

[Español](../../procesos/entradas.md) · [English](../../en/procesos/entradas.md) · [简体中文](../../zh-CN/procesos/entradas.md) · **日本語** · [Português](../../pt-BR/procesos/entradas.md) · [Deutsch](../../de/procesos/entradas.md)

almacen-abiertoの入荷ブロックのプロセス文書です。導入コンサルタントが現場でプロセスを調べたあとに残す形で書いています。実際のバースで何が起きるか、何がうまくいかないか、誰が解決するか、何を設定するか。最後に、コードとのギャップ分析表と未対応の事項があります。

設計はすべて独自のものです。6章の公開資料は、プロセスと例外の一覧を照らし合わせるためだけに使いました。

---

## 1. 役割

| 役割 | 入荷で何をするか | almacen-abiertoでの主な権限 |
|---|---|---|
| 入庫担当／バース作業者 | 入庫を開始し、スキャンし、ロット、期限、シリアル、温度、破損を入力する。バースで受け取りを拒否する。未登録品を受け取る | `receipt.receive_line`、`receipt.open`、`receipt.close`（ロール`operator`） |
| フォークリフト担当／棚入れ担当 | 入庫したものをロケーションへ運ぶ。満杯なら知らせる。途中で中断する | `putaway.confirm`（ロール`operator`） |
| 入庫の監督者 | 不足のまま完了し、例外を承認し、差異と調査を解決し、棚入れを確認して指示する | `asn.*`、`receipt.*`、`approval.decide`（ロール`supervisor`） |
| 品質管理（QA） | 保留中のものを判定する：合格、不合格、一部合格。返品に回す | `receipt.inspection_decide`、`receipt.return_to_vendor`（いまは`receipt.*`の中。品質管理専用のロールに付与することも可能） |
| 購買／マスターデータ | 発注書と品目を作成する。不足と未登録の品目に対応する | `asn.create`、`item.create` |
| 外部システム（ERP、EDI） | ASN、発注書、在庫移管を送る | ロール`integration`（`asn.create`） |

ダブルチェックのルール：ポリシーを超えるもの（入庫超過、予定外の品目、残存期限不足、予約なしの荷降ろし、他人の入力の訂正）は、依頼した人とは別の人が承認します。

---

## 2. プロセスとバリエーションの一覧

### 2.1 予定の伝票

| プロセス | バリエーション | やり方 | コマンド |
|---|---|---|---|
| 入荷予定（ASN） | 仕入先から、EDI/API/インポートで。ロットと期限ごとの明細があり、パレットごとのラベル（LPN/SSCC）を含むこともある | 届く予定のものを登録する | `asn.create`（`docKind: asn`） |
| ASNのない発注書 | 予定を送らない仕入先（店舗、自動車部品、小規模な仕入先でよくある） | 発注書に対して入庫する | `asn.create`（`docKind: purchase_order`）と`poNumber`付きの`receipt.open` |
| 倉庫間の在庫移管 | 移動元の倉庫が出荷し、移動先が入庫する | 連携：在庫移管ブロックが`asn.expect_transfer`を呼び出し、完了時に差異付きで`transfer.received`を発行する | `asn.expect_transfer`、`transferNumber`付きの`receipt.open` |
| ブラインド入庫 | 伝票なし（コンビニ、直送、ルートからの返品） | 番号なしで入庫を開始する | 伝票なしの`receipt.open` |
| キャンセル | 伝票の荷物がもう届かない | 入庫を始めていない場合のみ | `asn.cancel` |

### 2.2 バースでの入庫

1. **トラックの到着。** 伝票の予約を探します。結果：時間どおり、遅着、早着、予約なし。予約は「到着」になります。ポリシーで求められていれば、予約なしの荷降ろしには承認が必要です。
2. バース（入庫タイプのロケーション）で**開始**。
3. **明細ごとの入力：** バラ、ケース（単位またはケースのバーコード）、またはパレットまるごと（LPNラベルを1回スキャンすると、ASNがそのパレットに予定しているすべての明細を入庫）。
4. 各明細の**自動チェック**（例外を参照）。
5. 変更できない在庫移動記録でバースの**在庫に入り**、提案ロケーションとその理由を持つ棚入れ作業が生まれます。
6. **入庫の完了。** すべて届いていれば伝票を締めます。足りなければ、伝票は別の納品（複数回に分けた分納）のため、または監督者が不足のまま完了するために「入庫中」のまま残ります。
7. **伝票の締め。** 不足と過剰はそれぞれ差異として記録し、イベント（`asn.discrepancies`）で購買、仕入先、移動元の倉庫に知らせます。

### 2.3 品質

- **検査のための保留（QA hold）：** 入庫したものは隔離の状態で入り、検査（`INS-000001`）が生まれます。ポリシーは品目、クラス、荷主、倉庫、組織ごと、そして仕入先ごとに設定します。
- **サンプリング：** 割合（切り上げ、最低1）または固定数量。
- **判定：** 合格（すべて利用可にして棚入れへ）、不合格（すべて破損、または返品用の保留へ）、一部合格（一部ずつ）。
- **仕入先への返品：** 不合格品を、理由`return_to_vendor`の出庫の在庫移動記録で倉庫から出します。
- **例外による保留：** 範囲外の温度や残存期限不足でも、倉庫がそう設定していれば、理由付きの検査を作ります。

### 2.4 システム指示の棚入れ

ロケーションを探す順序：

1. **状態別：** 破損や保留は返品または隔離へ、隔離は隔離へ。保管には決して行きません。
2. **同じパレットはまとめて：** 同じLPNで届いたものは同じ行き先へ。
3. **ABCの回転速度：** A、B、Cのクラスごとのゾーン（属性`abc_class`または90日間のピッキング数量）。
4. **通常の戦略**（以前からある）：品目の固定ロケーション、同じ品目／ロットとの集約、動線順で最初の空き（いちばん近いもの）、容量のあるどれか。品目またはクラスごとの優先ゾーンつき。
5. **オーバーフロー：** 場所がなければ倉庫のオーバーフロー用ロケーションへ行き、通知します。オーバーフローもなければ、作業は行き先なしのまま通知します。

バリエーション：1段階の棚入れ、2段階の棚入れ（中間ゾーンから最終へ）、1回のスキャンでパレットまるごとの棚入れ、即時または手動の指示（監督者がプレビューを確認し、行き先を変えて指示する）。

### 2.5 入庫時のクロスドッキング

未処理のオーダーが待っている利用可の品物を入庫すると、応答に候補のオーダー（`crossdock`）が含まれます。監督者または作業者が`crossdock.direct`（ヤードのブロック）で出荷準備へ直接送ります。レベルごとにオフにできます。

---

## 3. 例外（現場でうまくいかないこと）とその対応

| # | 例外 | システムがすること | 誰が解決するか | 設定 |
|---|---|---|---|---|
| E1 | 入庫超過 | 許容範囲内なら入庫し、完了時に「過剰」として残る。許容範囲を超えると承認を求めるか拒否する | 監督者が承認 | `inbound.over_receipt_tolerance_pct`、`inbound.over_receipt_action` |
| E2 | 入庫不足 | 伝票は入庫中のまま残る。監督者が不足のまま完了する。不足はそれぞれ記録され、`asn.discrepancies`を発行する | 監督者、購買 | — |
| E3 | 伝票にない品目 | 拒否する（既定）、承認を求める、または未解決の差異として受け付ける | 監督者 | `inbound.unexpected_item_action` |
| E4 | 未登録の品目（マスターにない） | `receipt.receive_unknown`：汎用品目`DESCONOCIDO`として未処理品用のロケーションに保留し、調査を開始する。特定する（実際の品目に分類し直して棚入れを作る）か返品して閉じる | 監督者、マスターデータ | `inbound.unknown_item_location` |
| E5 | 読み取れないバーコード | SKUを手入力する（`keyed`）。ラベル貼り替えやクレームのための未解決の差異が残る。品目ごとに禁止できる。RFではSKUをスキャンしなかった場合だけ印が付く | 入庫担当、監督者 | `inbound.allow_keyed_entry` |
| E6 | ロットや期限がない | 入力するまで入庫しない | 入庫担当 | 品目の管理設定 |
| E7 | 期限切れの商品 | 入庫しない。バースでの受け取り拒否として記録する | 入庫担当 | — |
| E8 | 最低値より短い残存期限 | 拒否する、品質管理のために保留する、または承認を求める | 監督者／品質管理 | `inbound.min_shelf_life_days`、`inbound.short_shelf_life_action` |
| E9 | 予定と違うロット | 入庫し、仕入先と確認するための未解決の差異が残る | 監督者 | — |
| E10 | 重複したシリアル、シリアルなし、1つのシリアルに複数の品物 | 入庫しない。重複したシリアルがどこにあるかをメッセージで示す | 入庫担当 | 品目のシリアル管理 |
| E11 | 破損した商品 | 破損した数量を理由付きで分け、破損の状態で入り、返品へ行き、伝票で数える（入庫と破損） | 入庫担当、監督者 | — |
| E12 | 温度がない、または範囲外 | 温度がなければ入庫しない。範囲外なら拒否するか、品質管理のために保留する | 入庫担当、品質管理 | `inbound.require_temperature`、`inbound.temperature_range_c`、`inbound.temperature_out_of_range_action` |
| E13 | バースでの受け取り拒否 | `receipt.refuse`：在庫には入らず、理由付きの差異が残り、伝票で拒否として数える | 入庫担当 | — |
| E14 | 遅着、早着、予約なし | 記録して`receipt.arrival_exception`を発行する。予約なしは承認を求めることがある | 監督者 | `inbound.appointment_policy`、`inbound.arrival_tolerance_minutes` |
| E15 | 誤って入庫した明細（数量、品目、ロット、期限、シリアル） | `receipt.correct_line`：人為的ミスの在庫移動記録で取り消し、明細は理由付きで無効になり、正しい明細を入庫する。伝票も調整される。時間枠の外や他人の入力なら承認を求める。棚入れ済みのものはここでは訂正しない | 入庫担当／監督者 | `inventory.correction_window_hours`、`inventory.adjust_approval_threshold_units` |
| E16 | 入庫全体を誤って入力した | `receipt.void`（以前からある）を承認つきで。いまは検査もキャンセルし、調査も閉じる | 監督者 | — |
| E17 | ラベルが重複したパレット | 別の場所に在庫があるLPNは再利用できない | 入庫担当 | — |
| E18 | 提案ロケーションが満杯または使用中 | `putaway.report_full`が別の場所を提案して記録する。作業者が理由付きで別の場所をスキャンすることもでき、システムはロケーションの種類がその状態に合うかを検証する | 棚入れ担当 | — |
| E19 | 使えるロケーションがない | オーバーフローへ行き、通知する（`putaway.overflow`）。オーバーフローがなければ行き先なしの作業と通知（`putaway.no_location`） | 監督者 | `inbound.putaway_overflow_location` |
| E20 | 作業者が作業を途中で中断する | 理由付きの`putaway.pause`：終わった分は残り、残りは別の人が引き継げる | 棚入れ担当 | — |
| E21 | 保留中のものを2か所に分けて棚入れする | 阻止する：品質管理が見つけられるよう、保留中のものはまとめて1つのロケーションへ行く | 棚入れ担当 | — |
| E22 | 棚入れが途中のままの判定 | 棚入れが終わるまで阻止する | 品質管理 | — |

---

## 4. 設定（多階層）

すべて`setting.set`で該当するレベル（品目、クラス、荷主、倉庫、組織）に設定し、設定画面で確認できます。

| 設定 | 初期値 | 用途 |
|---|---|---|
| `inbound.over_receipt_tolerance_pct` | 0 | 入庫超過の許容範囲 |
| `inbound.over_receipt_action` | approve | 許容範囲を超えたとき：承認または拒否 |
| `inbound.unexpected_item_action` | reject | 伝票にない品目 |
| `inbound.min_shelf_life_days` | 0 | 入庫に必要な最低残存期限 |
| `inbound.short_shelf_life_action` | reject | 拒否、保留、承認 |
| `inbound.require_temperature` | false | 温度を求める |
| `inbound.temperature_range_c` | （空） | 許容する範囲 |
| `inbound.temperature_out_of_range_action` | reject | 拒否または保留 |
| `inbound.allow_keyed_entry` | true | 読み取れないときの手入力を許可 |
| `inbound.appointment_policy` | warn | 予約なしの到着 |
| `inbound.arrival_tolerance_minutes` | 30 | 「時間どおり」の時間枠 |
| `inbound.receive_to_quarantine` | false | すべて保留で入る（以前からある。いまは検査を作る） |
| `inbound.qa_inspection` | 不要 | 品目、クラス、荷主、倉庫ごとの検査 |
| `inbound.qa_inspection_by_supplier` | [] | 仕入先ごとの検査とサンプル |
| `inbound.unknown_item_location` | （バース） | 未登録品を置く場所 |
| `inbound.crossdock_mode` | suggest | クロスドッキングを提案する |
| `inbound.putaway_strategy`、`inbound.putaway_zone_codes` | — | 通常の戦略（以前からある） |
| `inbound.putaway_abc_zones` | {} | 回転速度ごとのゾーン |
| `inbound.putaway_overflow_location` | （空） | オーバーフロー |
| `inbound.putaway_two_step`、`inbound.putaway_staging_location` | false | 2段階の棚入れ |
| `inbound.putaway_release` | immediate | 監督者による手動の指示 |

### 業務の種類ごとの設定例

- **コンビニ／ショッピングセンター（店舗での受け取り）：** ほとんどがASNなしで届きます。ブラインド入庫または発注書。`appointment_policy: none`、`putaway_release: immediate`、固定ロケーションの軽量棚へ直接棚入れ、乳製品と冷凍品に温度範囲、クラスごとの最低残存期限。
- **物流倉庫：** パレットごとのLPNを持つEDIのASN。`appointment_policy: warn`または`approve`で予約、クラスごとの許容範囲、ABCによる棚入れ、大きな建屋では2段階、オーバーフローを設定。
- **3PL：** 上記のすべてを荷主（顧客）ごとに。仕入先ごとの検査、慎重な扱いが必要な顧客では棚入れを手動で指示。
- **薬局／食品：** クラスごとに必須の検査と割合でのサンプル、保留つきの最低残存期限、品質管理のための保留つきの温度範囲、仕入先への返品。

これらのシナリオが動くことを示すテスト：`apps/server/test/entradas.test.ts`（29件）と、5つの業種のデモシミュレーター（`test/demo.test.ts`）。

---

## 5. 発行するイベント

`asn.created`、`receipt.arrival_exception`、`receipt.discrepancy`（記録ごと）、`receipt.refused`、`receipt.unknown_item`、`receipt.line_corrected`、`receipt.closed`（いまは`documentStatus`付き）、`asn.discrepancies`、`transfer.received`、`inspection.created`、`inspection.decided`、`inbound.returned_to_vendor`、`putaway.overflow`、`putaway.no_location`、`putaway.released`。

---

## 6. 参照した公開資料

一覧を照らし合わせるためだけに使い、文章も画面もコピーしていません。

1. Hopstack、*Warehouse Receiving Process: Steps, Best Practices & Optimization Guide* — 入庫の種類とバースでの例外（OS&D、コード、シリアル、温度）。 https://www.hopstack.io/blog/improve-the-warehouse-receiving-process
2. SPS Commerce、*HEAR Framework: How Warehouse Receiving Actually Works* — ASNへの依存と伝票のミス。 https://www.spscommerce.com/community/articles/hear-framework-how-warehouse-receiving-actually-works
3. Racklify、*Warehouse Putaway: Choose Locations, Confirm Moves and Handle Exceptions* — システム指示、固定、フリーの棚入れ。満杯のロケーション、オーバーフロー、読み取れないラベル。 https://racklify.com/encyclopedia/warehouse-putaway-choose-locations-confirm-moves-and-handle-exceptions/
4. Extensiv、*Understanding Directed Putaway Logic* — ルールの順序、品目／ロットの混載、ロケーションがないときの動き。 https://help.extensiv.com/en_US/3pl-warehouse-manager-inventory-management/understanding-directed-putaway-logic
5. Microsoft Learn、*Quality acceptance sampling* — 数量または割合によるサンプル、品質オーダー。 https://learn.microsoft.com/en-us/dynamics365/supply-chain/inventory/quality-acceptance-sampling
6. iFactory、*Incoming Inspection Process with AI Sampling and Skip Lots* — サンプリング計画、仕入先ごとのルール、判定と返品。 https://ifactoryapp.com/quality-control-management/incoming-inspection-process-ai-sampling-skip-lots
7. Racklify、*How to Check Minimum Remaining Shelf Life at Retail Delivery* — 入庫時の最低残存期限。 https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
8. オーストラリア・ビクトリア州政府、*Receiving food deliveries* — 入庫時の温度と安全でない納品の受け取り拒否。 https://dofoodsafely.health.vic.gov.au/index.php/en/component/topics/section/receiving-food-deliveries

---

## 7. ギャップ分析表

**変更前**＝ベースのブランチ（元の`inbound.ts`）。**変更後**＝このブランチ。根拠：`apps/server/test/entradas.test.ts`のテスト（別に記したものを除く）、コマンド、画面。

| プロセス／例外 | 変更前 | 変更後 | 根拠 |
|---|---|---|---|
| ASNに対する入庫 | 対応済み | 対応済み | `inbound.test.ts`「recibe, sugiere acomodo...」 |
| ASNのない発注書に対する入庫 | 未対応 | 対応済み | 「orden de compra sin ASN, recibida por caja」 |
| ブラインド入庫 | 対応済み | 対応済み | 「recepción ciega y tarima completa」 |
| 在庫移管の入庫（連携） | 未対応 | 対応済み（連携） | 「traspaso entre almacenes」、`asn.expect_transfer`、イベント`transfer.received` |
| バラ／ケース（明示した単位） | 一部対応（ケースのコードのみ） | 対応済み | 「orden de compra sin ASN...」（単位CAJAとケースのコード。存在しない単位は拒否） |
| 1回のスキャンでLPN付きパレットまるごと | 未対応 | 対応済み | `receipt.receive_lpn`、「recepción ciega y tarima completa」 |
| 複数回に分けた分納 | 未対応（最初の入庫を完了するとASNが締まっていた） | 対応済み | 「un ASN se recibe en varias entregas parciales」 |
| E1 許容範囲と承認つきの入庫超過 | 対応済み（承認のみ） | 対応済み（承認または拒否。過剰を記録） | 「sobre-recepción...」 |
| E2 入庫不足と不足のままの完了＋通知 | 一部対応（イベントに差異はあるが、記録も管理された完了もない） | 対応済み | 「cierre con faltante...」、`asn.close_short` |
| E3 ASNにない品目 | 一部対応（拒否のみ） | 対応済み | 「artículo que no viene en el ASN...」 |
| E4 未登録の品目＋調査 | 未対応 | 対応済み | 「artículo desconocido...」、`receipt.receive_unknown`、`receipt.resolve_unknown` |
| E5 読み取れないコード | 未対応 | 対応済み | 「código que no lee...」、RFが手入力に印を付ける |
| E6 ロットや期限がない | 対応済み | 対応済み | 「lote o caducidad faltante...」 |
| E7 期限切れ | 未対応 | 対応済み | 同上 |
| E8 最低値より短い残存期限 | 未対応 | 対応済み（拒否、保留、承認） | 同上 |
| E9 予定と違うロット | 未対応 | 対応済み | 「lote distinto al que anuncia el ASN」 |
| E10 重複したシリアル | 一部対応（移動後の汎用エラー） | 対応済み | 「serie duplicada o faltante」 |
| E11 理由付きの破損 | 未対応 | 対応済み | 「mercancía dañada...」 |
| E12 範囲外の温度 | 一部対応（入力を求めるだけ） | 対応済み | 「temperatura fuera de rango...」 |
| E13 バースでの受け取り拒否 | 未対応 | 対応済み | 「rechazo en andén...」、`receipt.refuse` |
| E14 遅着または予約なし | 未対応 | 対応済み | 「llegada tarde, sin cita...」 |
| E15 監査つきの取り消しによる明細の訂正 | 一部対応（全体の無効化か、伝票も明細も調整しない`movement.correct`のみ） | 対応済み | 「corregir una línea mal recibida...」 |
| E16 入庫の無効化 | 対応済み | 対応済み（検査と調査の後始末を追加） | `inbound.test.ts`「anular una recepción...」 |
| E17 重複したLPN | 未対応 | 対応済み | 「recepción ciega y tarima completa」 |
| 検査のための保留（QA hold） | 一部対応（検査の記録がない隔離） | 対応済み | 「retención por política de la clase...」 |
| 品目またはクラスごとのサンプリング（割合） | 未対応 | 対応済み | 同上 |
| 仕入先ごとのサンプリング（固定数量） | 未対応 | 対応済み | 「muestreo por proveedor...」 |
| 合格／不合格／一部合格の判定 | 未対応（手動での状態変更） | 対応済み | 同上 |
| 解除、破損への移行、仕入先への返品 | 一部対応（手動の`inventory.change_status`） | 対応済み | 同上、`receipt.return_to_vendor` |
| レベルごとに編集できる棚入れルール | 一部対応（固定、集約、空き、ゾーン） | 対応済み | `core/putaway-rules.ts` |
| クラスごとの優先ゾーン | 対応済み | 対応済み | `inbound.putaway_zone_codes`（既存） |
| いちばん近い空きロケーション | 一部対応（動線順） | 一部対応（同じ：動線順、座標なし） | `core/putaway.ts` |
| ABCの回転速度別 | 未対応 | 対応済み | 「velocidad ABC...」 |
| 状態別（破損は返品へ） | 未対応 | 対応済み | 「mercancía dañada...」（DEV-01を提案し、保管は拒否） |
| 指示前のプレビュー | 一部対応（品目ごとの提案） | 対応済み | 「vista previa y liberación manual...」、入庫画面 |
| 2段階の棚入れ | 未対応 | 対応済み | 「acomodo en dos pasos...」 |
| LPNまるごとの棚入れ | 未対応 | 対応済み | `putaway.confirm_lpn`、「recepción ciega y tarima completa」 |
| E18 提案ロケーションが満杯／検証つきの別ロケーション | 一部対応（自由記述の理由、種類の検証なし） | 対応済み | 「ubicación sugerida llena...」 |
| E19 ロケーションなし：オーバーフローと通知 | 一部対応（行き先なしの作業、通知なし） | 対応済み | 「sin ubicación disponible...」 |
| E20 途中の作業 | 一部対応（理由なしの`task.release`） | 対応済み | 「el operador deja la tarea a medias...」 |
| 入庫時に提案されるクロスドッキング | 一部対応（別の照会のみ） | 対応済み | 「al recibir algo que un pedido espera...」 |
| 監督者の画面 | 未対応 | 対応済み | `apps/web/src/pages/Recepcion.tsx`、ルート`/recepcion`、「el tablero del supervisor...」 |
| RFのフロー（入庫、パレット、受け取り拒否、未登録、パレットの棚入れ、検査） | 一部対応（入庫と棚入れ） | 対応済み | `modules/ui.ts`、「cada paso de cada flujo RF es un campo real...」 |

---

## 8. 次の機会に残すこと（正直に）

- **可変重量（キャッチウェイト）**：実重量は入庫時にすでに入力でき（`receipt.receive_line`の`actualWeightKg`）、公称重量と許容差で検証します。GS1-128ラベル（AI 310n）からの読み取りはまだありません。
- **実重量での容量**：提案はすでに格納先の重量と容積を検証します（`core/location-rules.ts`、`core/putaway.ts`から呼び出し）が、マスターの重量と寸法を使います。可変重量の品目は、入力した実重量ではなく公称重量で数えます。
- 距離や座標による本当の**「いちばん近い」**：いまは動線順（`pick_sequence`）です。
- **統計的なサンプリング**（AQL表、検査水準、仕入先の履歴によるスキップロット）：いまは割合か固定数量です。
- 破損や未登録品の**写真と証拠**：添付ファイルはありません。
- **仕入先の指標**（ASNの遵守、不足、破損、仕入先への請求）：データはすでに`receipt_discrepancy`に残っています。レポートがありません。
- 入庫時のLPNの**ラベル貼り**（バースで作ったパレットのラベルを印刷）と**作業のインターリーブ**（同じ移動で棚入れとピッキング）。
- 確認なしの**自動クロスドッキング**と、パレットで届くもののクロスドッキング：`crossdock.direct`（yard.ts）はLPNなしで動かすため、いまはLPN付きで入庫した商品では失敗します。ヤードのブロックで調整する必要があります。
- **置き換えに承認が必要な明細の訂正**（たとえば許容範囲を超える場合）：いまはわかりやすいメッセージで拒否します。両方をまとめる1回の承認を求める必要があります。
- **ブラインド入庫での予約のポリシー：** いまは伝票がある場合だけ確認します。
- **デモのシミュレーター**は`inventory.change_status`で隔離を解除するため、デモに検査待ちが残ります。`receipt.inspection_decide`に変えるのが望ましいです（シミュレーターのファイルで、このブロックの範囲外）。
- **調査の作業：** ほかのブロックも使う作業の種類の`CHECK`に触れないよう、キュー`wms.task`ではなく`receipt_discrepancy`（状態と担当者つき）にあります。キューを統合するなら移行します。
