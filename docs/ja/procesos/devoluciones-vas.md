<!-- fuente: docs/procesos/devoluciones-vas.md d00f342acdf8 -->
# 返品、流通加工（VAS）、キット、3PL請求

[Español](../../procesos/devoluciones-vas.md) · [English](../../en/procesos/devoluciones-vas.md) · [简体中文](../../zh-CN/procesos/devoluciones-vas.md) · **日本語** · [Português](../../pt-BR/procesos/devoluciones-vas.md) · [Deutsch](../../de/procesos/devoluciones-vas.md)

almacen-abiertoの「vas」ブロックです。このドキュメントでは、現場で実際に行われるとおりにプロセスを、
その例外、誰が行うか、何を設定するかとともに説明します。そのあとで、
この作業の前にシステムに何があったか、今何があるか、何が足りないかを示します。

導入の経験と、最後に挙げた公開情報をもとにゼロから書きました。
どのベンダーの文章、画面、コードもコピーしていません。

---

## 1. プロセスの一覧

### 1.1 顧客からの返品（RMA）

返品には3つの段階があり、ほとんどの場合、別々の日に別々の人が行います。
誰かが**承認し**、誰かが**受け取り**、誰かが**検品して判断します**。
3つを1回の入力にまとめるWMS（以前はそうでした）では、箱を開けた人が
その品の会計上の行き先を決めることになり、何を承認して何が届いたかの
記録も残りません。

| 手順 | ロール | 何が起きるか | コマンド |
|---|---|---|---|
| 承認 | カスタマーサービスまたは監督者 | 元のオーダー、品目、数量、理由、有効期限でRMAを作成します。出荷した数（ほかのRMAですでに承認した分を引いたもの）より多くは承認しません。承認するシリアルは、そのオーダーで出荷されたものでなければなりません。 | `rma.create` |
| 延長 | 監督者 | 顧客が遅れる場合、理由を付けて有効期限を延長します（監査ログに残ります）。 | `rma.extend` |
| 受け取り | 返品担当の作業者（RF） | 返品台とRMAをスキャンし、それから1点ずつ：品目、数量、ロット、期限、シリアル、届いたときの状態（良好、開封済み、破損）。検品まで隔離在庫に入ります。 | `rma.receive_open`、`rma.receive_line`、`rma.receive_close` |
| 検品と判断 | 品質検査担当（RFまたはデスクトップ） | 1点ごと、または数量ごとに：再棚入れして利用可に、手直し（流通加工の作業を作成）、仕入先へ返品、廃棄、隔離のまま。 | `rma.inspect` |
| 完了 | 自動または監督者 | 承認したものがすべて届いて検品されると自動で完了します。顧客が全部を送らなかった場合は手動で。未検品の品があるうちは完了しません。品目ごとの結果つきで `rma.closed` を発行します。 | `rma.close`、`rma.cancel` |
| 返金 | WMSの外 | 営業部門またはERPが、`rma.closed` イベントをもとに返金、交換、拒否を行います。WMSは顧客のお金を扱いません。 | イベント |

**バリエーション**

- *検品あり*（薬局、電子機器、3PL）：すべて隔離在庫に入ります。
- *検品なし*（コンビニエンスストア、ベーシックな衣料品）：良好な状態で届いたものは
  直接利用可に戻り、棚入れが作成されます。破損、期限切れ、
  不明なシリアルのものは、その店舗が検品しなくても検品に回ります。
- *RMAなし*（書類なしで届く宅配便）：拒否するか、倉庫が
  許可していれば、自動では完了せず監督者が確認する「ブラインド」RMAを作成します。
- *元のオーダーなし*（店頭での返品、委託販売）：設定で
  許可されている場合のみ。

**現場での例外とシステムの動作**

| 例外 | 動作 | テスト |
|---|---|---|
| RMAなしで届く | わかりやすいメッセージで拒否します。`returns.allow_without_rma` があれば、`SIN_RMA` の明細でブラインドRMAを作成します。 | `returns.test.ts` › sin RMA se rechaza… |
| RMAにない品目 | 拒否：「分けておき、RMAを訂正してもらってください」。 | › recibe lo autorizado… |
| 承認より多い数量 | あといくつ受け取れるかを示して拒否します。 | › recibe lo autorizado… |
| 出荷した数より多い承認、またはオーダーになかった品目 | RMAの作成時に拒否します。 | › se autoriza contra el pedido original… |
| 出荷されていないオーダー | 返品を承認しません。 | › no autoriza devolver un pedido que no se ha embarcado |
| 返品期限外 | RMAは別の人の承認を求めます（拒否はしません。保証や重要顧客はビジネス上の判断です）。 | › fuera de plazo necesita la aprobación… |
| 期限切れのRMA（商品が遅れて届いた） | 受け取りを拒否します。監督者が `rma.extend` で延長します。 | › una RMA cerrada o vencida no recibe más |
| 完了またはキャンセル済みのRMA | 受け取りを拒否します。 | › una RMA cerrada o vencida… |
| この倉庫から出荷されていない、別のオーダーで出荷された、すでに返品済みのシリアル | 拒否します。`returns.unknown_serial_action = quarantine` なら印を付けて受け入れ、利用可には戻せません。 | › una serie que no salió de este almacén… |
| 期限切れのロット | `expired` の印を付けて入ります。再棚入れはできず、仕入先へ返品するか廃棄します。 | › un lote vencido entra marcado… |
| 保留中のロット（リコール） | 印を付けて入ります。保留が続く間は再棚入れできません。 | （`rma.inspect` のルール） |
| 破損品 | `damaged` として入ります。再棚入れはせず、手直し、返品、廃棄のいずれかにします。 | › reacomodar regresa a disponible… una pieza dañada no |
| 開封済みの包装 | `returns.restock_opened` に従って再棚入れするかどうかを決めます（薬局と食品では無効に）。 | （`rma.inspect` のルール） |
| 未検品の数より多く検品する | 拒否します。 | › reacomodar… Solo quedan 1 |
| 未検品の品があるのに完了する | 拒否します。 | › no se cierra una RMA con piezas sin inspeccionar… |
| 商品を受け取ったRMAをキャンセルする | 拒否します：キャンセルではなく完了にします。 | › una RMA con mercancía recibida no se cancela |
| 受け取りまたは検品での入力ミス | `movement.correct`（逆の移動、カテゴリーは人為的ミス）で訂正します。何も削除しません。 | （既存のコマンド） |

### 1.2 廃棄（scrap）

廃棄で在庫を出すことは会計上の損失であり、薬局や食品では
規制された行為です。そのため、**必ず**別の人の承認を求め、
**必ず**証拠（方法、立会人、記録番号、写真または廃棄業者の証明書）を求め、
「利用可」からは決して廃棄しません（まず破損にして、なぜ出たのかを台帳が説明できるようにします）。

| 手順 | ロール | コマンド |
|---|---|---|
| 返品された品を廃棄する | 検査担当が申請し、監督者が承認 | `disposition: destroy` を付けた `rma.inspect` |
| 由来を問わず、破損・隔離・保留中の在庫を廃棄する | 監督者が申請し、別の人が承認 | `disposal.create` |
| 照会 | 監査 | `view.disposals` |

テスト済みの例外：承認されても証拠がなければ実行しない、申請した人は
承認しない、利用可からは拒否する、作業者には権限がない、証拠の行は
変更できない（`returns.test.ts` › destruir…）。

### 1.3 仕入先への返品（RTV）

| 手順 | ロール | 何が起きるか | コマンド |
|---|---|---|---|
| 作成 | 購買部門または監督者 | 仕入先、仕入先の承認番号、理由、明細。今の時点で隔離・破損・保留が足りなければ警告します（ブロックはしません）。 | `rtv.create` |
| ピッキング | 作業者 | 隔離・破損・保留のロケーションから出荷台へ。**ステータスを保ったまま**：利用可に変わることも、販売できるものと混ざることもありません。 | `rtv.pick` |
| ピッキングの訂正 | 監督者 | ピッキングしたものを、同じステータスのロケーションに戻します。 | `rtv.unpick` |
| 出荷 | 出荷担当 | 倉庫から出し（移動 `rtv`）、購買部門がクレジットノートを請求できるよう `rtv.shipped` を発行します。 | `rtv.ship` |
| キャンセル | 監督者 | すでにピッキングしていれば、どこに戻すかの指定が必要です。 | `rtv.cancel` |

テスト済みの例外（`returns.test.ts` › devolución a proveedor）：利用可からの
ピッキングは拒否、何もピッキングしていない状態での出荷、承認なしの一部出荷、
ピッキングの訂正、出荷済みのRTVをもう一度出荷する、途中でのキャンセルは
同じステータスで戻す。

### 1.4 キット：組み立てと分解

| 手順 | ロール | 何が起きるか | コマンド |
|---|---|---|---|
| 部品表 | 製品技術部門または3PL | 部材とキット1つあたりの数量。変更のたびに新しいバージョンができ、すでに作成した指示書は元のバージョンのままです。キットが自分自身を含むこと、重複した部材、循環を拒否します。 | `kit.bom_set` |
| 組み立てまたは分解の指示書 | 監督者 | キット、数量、作業ステーション。組み立てでは在庫の有無を確認し（保留中のロットは数えない）、不足を一覧にします。 | `kit.order_create` |
| 部材の運搬 | 作業者（RF） | ロケーションから作業ステーションへ。そこで**保留**され、どのオーダーにも取られません。保留中のロット、関係のない部材、多すぎる数は拒否します。 | `kit.stage` |
| 訂正 | 作業者 | 作業ステーションの部材を利用可に戻します。 | `kit.unstage` |
| 組み立て | 作業者（RF） | まずすべてが足りることを確認し（途中まで消費することはありません）、それから部材/ロットごとに `kit_consume` の移動を1つ、キットの `kit_produce` を1つ記録します。 | `kit.build` |
| 分解 | 作業者 | キットを消費して部材を作ります（ロット管理している部材にはロットを求めます）。 | `kit.unbuild` |
| 途中でのキャンセル | 監督者 | 組み立てたものはそのまま。作業ステーションに残ったものは利用可に戻ります。 | `kit.order_cancel` |

テスト済みの例外（`vas.test.ts` › armado de kits）：作成時の不足（一覧つき）、
運搬時の保留中ロット、関係のない部材、多すぎる数、組み立て時の作業ステーションでの不足
（何も消費しない）、作業ステーションに運んだあとで保留になったロット、
途中でのキャンセル、完了した指示書にはそれ以上追加できない、ロットなしの分解。

### 1.5 オーダーへの流通加工

ラベル貼り、ラベル貼り替え、ギフト包装、簡単な組み立て。**ピッキングと梱包の間**に
行います。よくあるリスクは、顧客がお金を払ったサービスを行わないまま
オーダーが梱包されて出てしまうことです。

| 手順 | ロール | コマンド |
|---|---|---|
| オーダーまたは明細に指示を追加する | カスタマーサービス / 監督者 | `vas.instruction_add` |
| 顧客が常に依頼するサービス | 荷主ごとの設定（`vas.order_defaults`） | `vas.apply_defaults`（箱を閉じるときにも自動で） |
| 作業を行う | 流通加工の作業者 | `vas.task_start`、`vas.task_complete` |
| キャンセル（顧客が取り消した） | 監督者 | `vas.task_cancel` |
| 返品の手直し | 流通加工の作業者。再棚入れ（良品）か廃棄（不良）かを判断 | `outcome` を付けた `vas.task_complete` |

テスト済みの例外（`vas.test.ts` › VAS en pedidos）：ピッキングしていないものへの流通加工は
拒否、流通加工が残っていると箱は閉じられない（どれが残っていて、どこまで進んだかを示す）、
顧客の初期設定の流通加工は自動で追加されてブロックする、キャンセルには監督者の
権限が必要、梱包済みまたは出荷済みのオーダーには流通加工を追加しない、手直しは
キャンセルしない（品が保留のまま残らないよう、結果を付けて完了する）。

### 1.6 イベントごとの3PL請求

すでにあったもの（入庫した単位、棚入れした単位、ピッキングした単位、出荷したオーダー、
梱包した箱、保管の単位×日数、返品された単位）に加えて：

| 項目 | 数え方 |
|---|---|
| `receive_pallet` | 入庫したパレット（LPN）1枚ごと。 |
| `receive_case` | 入庫した単位数 ÷ 品目の一番小さいケースの入数（切り上げ）。品目にケースがなければ適用しません。 |
| `pick_line` | 出荷済みオーダーの、ピッキングしたオーダー明細1行ごと。 |
| `vas_task` / `vas_unit` | 完了した流通加工の作業1件ごと / 処理した1点ごと。 |
| `kit_unit` | 組み立てたキット1つごと（分解は組み立てとして数えません）。 |
| `rma_received` | 商品を受け取ったRMA1件ごと（返品の取り扱い）。 |
| `rtv_order` | 出荷した仕入先への返品1件ごと。 |
| `disposal_unit` | 廃棄した1点ごと。 |

料金は荷主ごとに有効期間つきで設定します（`billing.rate_set`）。同じ作業を
二重に請求することはありません。テスト：`vas.test.ts` › cobro 3PL por evento。

---

## 2. 設定（多階層）

| 設定 | 初期値 | レベル | 用途 |
|---|---|---|---|
| `returns.allow_without_rma` | いいえ | 組織、倉庫、荷主 | 承認なしでブラインドRMAとして受け取る。 |
| `returns.require_original_order` | はい | 組織、倉庫、荷主 | RMAに出荷済みのオーダーを必須にする。 |
| `returns.window_days` | 30（0＝制限なし） | 組織、倉庫、荷主 | 期限外は承認を求める。 |
| `returns.rma_valid_days` | 30 | 組織、倉庫、荷主 | 商品が届くまでのRMAの有効期限。 |
| `returns.unknown_serial_action` | reject | 組織 … 品目 | 他所のシリアル：拒否するか、印を付けて隔離する。 |
| `returns.inspection_required` | はい | 組織 … 品目 | 検品しない店舗。 |
| `returns.restock_opened` | はい | 組織 … 品目 | 薬局/食品：開封済みは再棚入れしない。 |
| `kit.allow_create_with_shortage` | いいえ | 組織、倉庫、荷主 | 不足があっても組み立ての指示書を作成する（警告する）。 |
| `vas.order_defaults` | 空 | 組織、倉庫、荷主 | 顧客がすべてのオーダーで依頼する流通加工。 |

新しい権限：監督者は `rma.*`、`rtv.*`、`kit.*`、`vas.*`、
`disposal.*` を持ちます。現場作業者は、返品の受け取りと検品、RTVのピッキング、
部材の運搬/返却、組み立てと分解、流通加工の作業ができます。
廃棄、RMA/RTV/指示書の作成、キャンセルは監督者の担当です。

## 3. 参照した公開情報

1. Microsoft Learn、顧客からの返品のプロセス（承認、理由、処分、到着、隔離）：https://learn.microsoft.com/en-us/training/modules/configure-manage-order-cash-dyn365-supply-chain-mgmt/7-customer-returns
2. Infios、WMSでの返品処理の用語集：https://www.infios.com/en/knowledge-center/glossary/wms-returns-processing
3. Infios、流通加工サービスの用語集：https://www.infios.com/en/knowledge-center/glossary/wms-value-added-services
4. Red Stag Fulfillment、仕入先への返品（RTV）のプロセス：https://redstagfulfillment.com/return-to-vendor/
5. Oracle WMS Cloud、キッティングのプロセスの設定（組み立てステーション、作業指示書）：https://docs.oracle.com/en/cloud/saas/warehouse-management/25d/owmol/configure-kitting-process.html
6. Racklify、3PL請求の考え方（パレット/ケース単位の入庫、明細単位のピッキング、キッティング、保管）：https://racklify.com/encyclopedia/what-is-3pl-pricing-fee-types-how-theyre-calculated-and-common-line-items/

プロセスと例外の一覧を照らし合わせるためだけに使いました。設計、
名前、文章は独自のものです。

## 4. ギャップマトリクス

「前」の状態はベースブランチ（`4703d90`）に対して、「後」はこのブランチに対して。

| プロセス / 例外 | 前 | 後 | 根拠 |
|---|---|---|---|
| 返品の承認（RMA） | 未対応 | 対応済み | `rma.create`、テスト "se autoriza contra el pedido original" |
| 元のオーダーと出荷数量に対する検証 | 未対応（オーダー番号は任意で、検証もしていなかった） | 対応済み | 同上 |
| 期限外の返品 | 未対応 | 対応済み（承認） | テスト "fuera de plazo…" |
| RMAに対する受け取り | 一部対応（RMAなしの `return.receive`、1コマンドで1明細） | 対応済み | `rma.receive_open/line/close`、RFフロー「返品の受け取り」 |
| RMAなしの返品（許可/拒否） | 未対応（常に受け付けていた） | 対応済み | テスト "sin RMA se rechaza…" |
| 一致しない品目または数量 | 未対応 | 対応済み | テスト "recibe lo autorizado…" |
| この倉庫から出荷されていないシリアル | 未対応 | 対応済み（拒否または隔離） | テスト "una serie que no salió…" |
| 期限切れのロット | 未対応 | 対応済み | テスト "un lote vencido…" |
| 破損品 | 一部対応（破損ステータス） | 対応済み（再棚入れしない） | テスト "reacomodar… una pieza dañada no" |
| 完了 / 期限切れのRMA | 未対応 | 対応済み | テスト "una RMA cerrada o vencida…" |
| 1点ごとの処分を決める検品 | 未対応（受け取り時に決めていた） | 対応済み | `rma.inspect`、返品の画面、RFフロー「返品の検品」 |
| 再棚入れ | 一部対応 | 対応済み | テスト "reacomodar regresa a disponible…" |
| 手直し（流通加工を作成） | 未対応 | 対応済み | テスト "reacondicionar retiene la pieza…" |
| 承認と証拠による廃棄 | 未対応 | 対応済み | `disposal.create`、`rma.inspect`、廃棄のテスト |
| 隔離 | 一部対応 | 対応済み | `rma.inspect` |
| 返金のための結果イベント | 一部対応（1点ごとの `return.received`） | 対応済み（品目と処分ごとの `rma.closed`） | テスト "un lote vencido…" と "no se cierra una RMA…" |
| 仕入先への返品（RTV） | 未対応 | 対応済み | `rtv.*`、RTVのテスト |
| 利用可と混ぜないRTVのピッキング | 未対応 | 対応済み | テスト "surte desde retenido o dañado…" |
| RTVのピッキングの訂正 / 途中でのキャンセル | 未対応 | 対応済み | RTVのテスト |
| バージョンつきの部品表 | 未対応 | 対応済み | `kit.bom_set`、テスト "lista de materiales" |
| 不足のある組み立て指示書 | 未対応 | 対応済み | テスト "lista los componentes faltantes…" |
| 変更できない消費と生産 | 未対応 | 対応済み | テスト "arma: consume componentes…" |
| 保留中ロットの部材 | 未対応 | 対応済み | テスト "lleva componentes…" と "un lote que se retiene después…" |
| 部材を戻して途中でキャンセル | 未対応 | 対応済み | テスト "cancelar a medias…" |
| 分解（dekit） | 未対応 | 対応済み | テスト "desarma un kit…" |
| オーダーへの流通加工の指示 | 未対応 | 対応済み | `vas.instruction_add`、流通加工（VAS）の画面 |
| 流通加工が梱包をブロックする | 未対応 | フックをつなげば対応済み（§5を参照） | テスト "bloquea el cierre de la caja…" |
| 顧客の初期設定の流通加工 | 未対応 | 対応済み | テスト "el VAS que el cliente pide siempre…" |
| パレット、ケース、明細、流通加工、キット、RMA、RTV、廃棄ごとの請求 | 未対応 | 対応済み | テスト "cobra tarimas y cajas recibidas…" |
| 返品単位、保管の請求 | 対応済み | 対応済み | （既存） |
| 監督者の画面 | 未対応 | 対応済み | `/devoluciones`、`/trabajo-vas`（`pantallas.spec.ts` に追加） |
| RFフロー | 未対応 | 対応済み | `return_receive`、`return_inspect`、`kit_stage`、`kit_build`、テスト "cada paso de los flujos nuevos existe…" |

## 5. 次の回に残すもの（正直に）

1. **`pack.close` に梱包のブロックをつなぐ。** `outbound.ts` は別の
   ブロックのものです。現在、ブロックは `vasPackCloseGuard` をレイヤーとして登録すると
   動きます（テストではそうしています）。固定するには、`pack.close` の
   ハンドラーの先頭で `await assertVasDoneForContainer(ctx, i.containerId)` を呼ぶか、
   `modules/index.ts` で `vas` を登録したあとに `r.extend('pack.close', vasPackCloseGuard)` を書きます。
   使うのはどちらか一方だけにしてください。
2. **初期設定の流通加工が適用されるのが遅い。** `vas.apply_defaults` を実行したときか、
   箱を閉じようとしたときに追加されます。理想はオーダーの作成時かウェーブのリリース時です
   （`order.create`/`wave.release` のフック。別のブロックの担当）。
3. **流通加工の作業は専用のテーブル**（`wms.vas_task`）にあり、全体の作業キュー
   `wms.task` にはありません。動作し、ブロックもしますが、「作業一覧」にも
   担当者ごとの生産性の指標にも表示されません。統合するには `task.kind` と
   `view.tasks` を広げる必要があります（別のブロックの担当）。
4. **キット：** 指示書の作成時に部材を引き当てません（在庫の有無を確認するだけ）。
   作業ステーションへのピッキング作業は作られません（`kit.stage` で運びます）。
   同じ作業ステーションの2つの指示書が、部材の保留在庫を共有します。
   シリアル管理のキットには対応していません。キットのロットと期限は手入力です
   （本来は部材の一番近い期限を引き継ぐべきです）。部材→キットのロット系譜はありません。
5. **返品：** 理由の一覧（自由入力のテキスト）、A/B/Cのグレード分け、
   「顧客に返す」処分（保証の却下）、交換オーダーの作成（イベントでERPに任せる）は
   ありません。廃棄はRFからは申請できません（証拠が必要なため）。
   「rtv」として検品したもので自動的にRTVが組み立てられることはなく、`rtv.create` で作成します。
   以前のコマンド `return.receive` は残っています（別のブロックのもの）。
   RMAのフローで置き換えるか、「簡易返品」としてだけ残すのがよいでしょう。
6. **請求：** `receive_case` は近似値です（どの荷姿でスキャンしたかを保存していません）。
   月額最低料金、流通加工の種類別の料金、手動の請求項目はありません。
7. **E2E：** Playwrightはローカルで実行していません（同時に動くほかのブロックと
   共有する固定のポートとデータベースを使うため）。新しいルートはすでに
   `pantallas.spec.ts` に入っています。
