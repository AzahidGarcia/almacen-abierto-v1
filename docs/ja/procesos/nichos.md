<!-- fuente: docs/procesos/nichos.md 9f09d1496dd1 -->
# 業種：倉庫の種類ごとの運営と、almacen-abiertoが対応する範囲

[Español](../../procesos/nichos.md) · [English](../../en/procesos/nichos.md) · [简体中文](../../zh-CN/procesos/nichos.md) · **日本語** · [Português](../../pt-BR/procesos/nichos.md) · [Deutsch](../../de/procesos/nichos.md)

このドキュメントは、プロセスの調査（ロケーション、入荷、ピッキング、積み込み、ヤード、作業管理、在庫、返品／流通加工、規模）を、**業務の種類**ごとに倉庫を見ることで広げるものです。同じWMSでも、薬局と冷蔵・冷凍倉庫や家具店とでは、設定がまったく違います。ゾーン、単位、ローテーション、バースで拒否するもの、決して混ぜてはいけないものが変わります。ここでは業種ごとに、倉庫の運営、プロセスと例外、関係する規制、保管ルール、指標、そしていまalmacen-abiertoのどの部分が対応しているかを、根拠つきで示します。

法的な助言ではありません。規制は、業務が何を求め、システムが何を記録できなければならないかを理解するために引用しています。何が適用されるかは、各企業が衛生、安全、法務の責任者に確認してください。

対応状況の凡例：**対応済み**（コマンドかルールとテストがある）、**一部対応**（いまあるものでできるが、手作業が必要か、管理が完全ではない）、**未対応**（存在しない）。

確認したベース：ブランチ`fase-9`（コミット28560e6）と、このブランチ（`ola2-nichos`）が加えるもの。

---

## 1. すべての業種に共通すること

### 1.1 実際に使われる寸法

- **アメリカ型パレット（GMAまたは「ISO」）**：48 x 40 in = 121.9 x 101.6 cm。動荷重900〜1,270 kg、静荷重1,100〜2,100 kg（Mecalux）。アメリカとの取引があるため、メキシコで最も一般的です。
- **ユーロパレット**：120 x 80 cm（Mecalux）。メキシコでは、メーカーや卸の間で120 x 100 cmのものも流通しています（地元のパレット業者が注文に合わせて販売）。ラックの位置を設定する前に、顧客ごとに確認してください。
- デモは、箱とパレットのマスター（`carton.type_set`、コード`TAR-GMA`と`TAR-EUR`）に最初の2つを登録します。そこで入力する**最大積載高さ**（150 cm）と**最大重量**（900 kg）はデモのポリシーです。各倉庫は、自分のラックの空き高さで通るものと、自分のパレットが耐えられるものを入れます。
- **単位**：ほとんどの業種は少なくともバラ、ケース、パレットを扱います。もっと多い業種もあります（鉄筋は12 mの1本単位、メートル単位、トン単位で売られ、生の鶏肉はキロ単位、水はボトル単位と6本パック単位）。almacen-abiertoでは、階層は`item.uom_set` / `item.create`（段階、入数、寸法、段階ごとのコードを持つ`uoms`）にあり、数量は重量の単位なら小数を受け付けます。
- **バーコード**：実際の商品にはメーカーのGTINが付いています。デモはそれを自分のものとしては**使いません**。GS1の接頭辞**29**（社内用に予約）と正しいチェックデジットでEAN-13を生成します（`src/demo/nichos/productos.ts`の`codigoInterno`）。

### 1.2 ローテーションと混載のルール

| ルール | 使われる場所 | いまの設定方法 |
|---|---|---|
| FIFO（先入れ先出し） | 自動車部品、建材、期限の短くない食料品・日用品 | `outbound.allocation_strategy` = FIFO（倉庫、クラス、品目、荷主ごと） |
| FEFO（期限の早いものから出す） | 薬局、食品、化粧品、飲料、農業資材 | `outbound.allocation_strategy` = FEFO |
| 顧客向けの最低残存期限 | 食品、薬局 | クラスまたは顧客ごとの`outbound.min_remaining_shelf_life_days` |
| 入庫時の最低残存期限 | 薬局、食品 | `inbound.min_shelf_life_days`＋`inbound.short_shelf_life_action`（拒否、保留、承認） |
| 1区画に1品目 | 薬局（似た規格）、ファッション（サイズ）、小物部品 | ロケーションの属性`allowMixedItems: false` |
| 1位置に1ロット | 冷蔵・冷凍倉庫、大量に扱う薬局 | `allowMixedLots: false` |
| 1位置に1つの期限 | 食品 | `allowMixedExpiry: false` |
| 1ロケーションに1荷主 | 3PL、ショッピングセンター | `allowMixedOwners: false`と、ゾーンごとの`inventory.location_owner_codes` |
| 温度 | 冷蔵・冷凍、薬局、化粧品 | 品目とロケーションの`temperatureClass`＋`location.enforce_temperature_class` |
| 規制品 | 薬局、病院 | 品目とロケーションの`controlled` |
| 危険物 | 化学品、農業資材、自動車部品、電子機器 | `hazardClass`＋`hazmatApproved`＋表`hazard.incompatibility_set`（同じロケーションまたは同じゾーン） |
| 混ぜないファミリー（ウェットとドライ、食品と化学品） | 食料品・日用品、ペット、農業資材、混合店舗 | 一般的なルールとしては**未対応**：いまはクラスごとの棚入れゾーン（`inbound.putaway_zone_codes`）と危険物クラスでしかできません。同じウェーブの「ルール」ブロックが取り組んでいます |

### 1.3 各業種のページの読み方

各業種には、運営のしかた、固有のプロセス、典型的な例外（現場でうまくいかないこと）、規制、保管ルール、指標（KPI）、almacen-abiertoの対応状況、そしてこのウェーブの「lpn」「reglas」「motor」「admin」の各ブロックが統合されたときに設定するとよい設定やルールがあります。

---

## 2. 業種ごとの概要

| 業種 | 何が違うか | いまの対応 | シナリオ`seed:nicho` |
|---|---|---|---|
| 食料品・日用品と日用消費財 | 大量のケース、混載パレット、ゆるいFEFO、清掃用化学品の分離 | 一部対応 | なし（`seed:escala`の店舗を参照） |
| 冷蔵品と冷凍品 | 各工程での温度、バースでの受け取り拒否、FEFO、可変重量 | ほぼ対応 | **frio** |
| 飲料 | 重い、段とミックスパレット、リターナブル容器 | 一部対応 | なし |
| 薬局と医療機器 | 衛生責任者による解除つきの隔離在庫、コールドチェーン、規制医薬品、ロットの回収 | ほぼ対応 | **farmacia** |
| 病院 | フロアごとの定数（par）、預託在庫、単位用量 | 一部対応 | なし |
| 化学品と工業用品 | クラスによる隔離、SDS、漏えい | 一部対応 | なし |
| 自動車部品 | 小さなSKUが多い、タイヤ、バッテリー、下取り部品（コア）、互換品 | ほぼ対応 | **refacciones** |
| 電子機器と高額品 | 1点ごとのシリアル、ケージ、リチウム電池 | 一部対応 | なし |
| ファッションと靴 | スタイル・色・サイズのマトリクス、シーズン、多い返品 | ほぼ対応 | **moda** |
| バラ単位のEC | 1〜2点のオーダー、締め時刻、1点ずつの梱包 | ほぼ対応 | **moda** |
| 3PL（複数荷主） | 分離された荷主、イベントごとの請求、顧客ごとのルール | ほぼ対応 | なし（`seed:escala`のショッピングセンターを参照） |
| コンビニ | 小さなバックヤード、売場への補充、ロス | 対応済み（規模） | `seed:escala tienda` |
| テナントのあるショッピングセンター | 共用の荷さばき場、分離されたテナント、請求 | 対応済み（規模） | `seed:escala plaza` |
| 家具と大型品 | 1点＝複数の箱、床置き、2人作業 | 中心部分が未対応 | なし |
| 建材 | 屋外のヤード、重量、珍しい単位（トン、メートル） | 一部対応 | なし |
| 化粧品 | ロットと期限、引火性のエアゾール、サンプル | 一部対応 | なし |
| 書籍と文具 | 委託販売、出版社への返品、ISBN | 一部対応 | なし |
| 農業資材（肥料、種子、農薬） | 酸化性物質、隔離した農薬、シーズン | 一部対応 | なし |
| ペット | 重い袋、ペットフードと動物用医薬品 | 一部対応 | なし |

---

## 3. 業種ごとのページ

### 3.1 食料品・日用品と日用消費財（卸やチェーンの物流センター）

**運営のしかた。** メーカーからパレットまるごと（多くはASNとSSCCつき）で受け取り、セレクティブラックやダブルディープに保管し、店舗へケース単位で、小さな店舗にはバラ単位でピッキングします。店舗のオーダーは配送ルートごとのウェーブで届きます。混載パレット（重いものは下、壊れ物は上）を組み、配送先の逆順で積み込みます。

**固有のプロセス。** パレットまるごとの入庫。販促品のクロスドッキング。ケース単位と段単位のピッキング。ピッキング区画の補充。ルートごとの混載パレットの組み立て。店舗からの返品（期限切れ、破損）。メーカーとのリベートの照合。

**典型的な例外。** パレットの中の箱がへこんでいる、濡れている（箱を分け、パレットは拒否しない）。ASNと違うロットが届く。清掃用品が食品の隣にある。組み方の悪いパレットがトラックの中で崩れる。物流センターが残存期限の短い状態で出荷した商品を、店舗が期限切れとして返品する。

**規制。** NOM-251-SSA1-2009（衛生規範）：先入れ先出し（PEPS）を適用できるよう、性質ごとに識別して保管する（5.6.9）。床ではなくパレットや棚の上に（5.4.3）。洗剤と有害物質は区切られた別のエリアに（5.4.2）。農薬は隔離されアクセスが制限されたエリアに（5.10.10）。

**保管ルール。** 清掃用化学品は専用のゾーン。ばら売りの食品は包装済みのものと分ける。重いものは下。生鮮品はFEFO、そのほかはFIFO。重量によるラックの容量。

**KPI。** 明細とケースごとの充足率（fill rate）、在庫精度（IRA）、1時間あたりのピッキングケース数、期限切れによるロス、店舗からの返品。

**対応状況。**
- LPNつきのパレット単位の入庫：対応済み（`receipt.receive_lpn`、テスト「recepción ciega y tarima completa (LPN)」）。
- ケース単位またはバラ単位のピッキング：対応済み（`outbound.pick_by_uom`）。
- クラスごとのFEFO／FIFO：対応済み（`outbound.allocation_strategy`、テスト「asigna FEFO, surte por ola」）。
- 区画の補充：対応済み（`replenish.generate`、`seed:escala tienda`）。
- 重いものを下にするルールつきの、ルートごとの混載パレット：**一部対応**（`pack.nest`と配送先つきの積み込みはあるが、重量や壊れやすさによる順序のルールはない）。
- 化学品と食品の分離：**一部対応**（クラスごとの棚入れゾーン。危険物クラス以外では「両立しないファミリー」のルールがない）。
- 段単位のピッキング：**未対応**。

**ほかのブロックが統合されたら。** 「reglas」で：ゾーン単位の隔離を持つファミリー「食品」「清掃用品」「ばら売り」。「lpn」で：ケースごとの中身を持つ混載パレット（サブLPN）。「motor」で：独自ルール「残存日数N日未満のケースは店舗Xに出さない」。

### 3.2 冷蔵・冷凍食品（コールドチェーン）

**運営のしかた。** 冷蔵室（乳製品と食肉は0〜4 °C）と冷凍室（-18 °C以下）、シールとトンネルのあるバース。各明細はその温度とともに入庫し、コールドチェーンを切らないよう素早く棚入れします。顧客ごとの最低残存期限つきの厳格なFEFO。可変重量の商品が多くあります。

**固有のプロセス。** 入庫時の温度測定。冷凍品の検査（氷の結晶＝解凍のしるし）。優先的な棚入れ。寒さのために人を交代させながらの庫内ピッキング。ケースごとの実重量（鶏肉、チーズ、食肉）。期限切れによるロス。ロットの回収。

**典型的な例外。** トラックが温まった状態で着く。冷凍品に解凍のしるしがある。フォークリフト担当が冷凍品を「近かったから」冷蔵室に置く。顧客にとって残存期限の短いロット。許容差を外れた重量のケース。冷却装置の故障（その庫室の在庫がすべて疑わしくなる）。

**規制。** NOM-251-SSA1-2009：冷蔵は最高7 °C（5.5.2）、冷凍は商品を凍った状態に保つこと（5.5.3）。見える温度計か記録計（5.2.5）。日付、時刻、機器つきの温度の記録（6.6.1）。入庫時の拒否基準：4 °Cを超える冷蔵品と、解凍のしるしがある冷凍品（5.6.7と表1）。拒否したものは表示して分ける（7.4.3）。

**保管ルール。** 冷凍品を冷蔵に置かない、その逆も。FEFOを正確にするため1位置に1ロット。生ものと加熱済みのものを分ける（5.5.5）。床には何も置かない。

**KPI。** 温度逸脱、バースから庫室までの時間、期限切れによるロス、重量の精度、顧客ごとの最低残存期限の遵守。

**対応状況。**
- 入庫時の温度入力の必須化、クラスごとの範囲と対応（拒否または保留）：対応済み（`inbound.require_temperature`、`inbound.temperature_range_c`、`inbound.temperature_out_of_range_action`。シナリオ**frio**、テスト「un día: temperatura al recibir, congelado tibio retenido y rechazado...」）。
- ロケーションと品目の温度クラスと、それによるブロック：対応済み（シナリオ**frio**、例外「VEGETALES es congelado y la ubicación F2-01-01-01 es refrigerado」）。
- 保留品の品質判定：対応済み（`receipt.inspection_decide`）。
- ファミリーごとの最低残存期限つきのFEFO：対応済み（3日で期限切れになる牛乳のロットは引き当てない。ファミリーは5日を求める）。
- 可変重量：対応済み（`catchWeight`＋`actualWeightKg`、`ubicaciones.test.ts`のテスト）。デモでは、生の鶏肉をキロ単位で扱います（小数の数量）。
- 理由付きの期限切れによるロス：対応済み（カテゴリーshrinkageの`inventory.adjust`）。
- 庫室の温度の連続記録（センサー）とアラート：**未対応**。
- バースから庫室までの、冷気の外にいられる最大時間：**未対応**。
- GS1-128（ケースのコードに入ったロット、期限、重量）の読み取り：**一部対応**（ハンディスキャナーの`parseGs1`が、1回のスキャンで品目、ロット、期限、シリアル番号、数量、SSCCを入力する。重量（AI 310n）はまだ読めない）。
- 庫室の故障：ゾーンの在庫を一度にすべて保留：**一部対応**（ロケーションごとの`inventory.hold_place`。ゾーン単位で1ステップではできない）。

**ほかのブロックが統合されたら。** 「reglas」：生もの／加熱済みの隔離を持つファミリー「乳製品」「食肉」「冷凍品」。「motor」：ルール「トラックの温度がY分以上Xを超えたら、すべて隔離へ」。「admin」：入庫ごとの温度のレポート。

### 3.3 飲料

**運営のしかた。** 重くて回転の速い商品（清涼飲料、水、ビール、ジュース）。工場からパレットまるごとで受け取り、段単位またはケース単位でピッキングします。配送ルートが店舗に届け、空のリターナブル容器を回収します。

**固有のプロセス。** 段単位のピッキング。混載パレット。満杯で出て空で戻る資産としてのリターナブル容器の管理。容器の検査と仕分け。賞味期限によるFEFO。

**典型的な例外。** パレットの崩れ（ガラスの破損）。汚れたり欠けたりした容器が戻る。顧客が持っていった数より少ない容器を返す。チェーンが受け付けない、日付の短いロット。

**規制。** 衛生についてはNOM-251-SSA1-2009。アルコール飲料には販売制限があります（倉庫ではなく、顧客や店舗のルールです）。

**保管ルール。** ガラスはPETと同じようには積まない。位置ごとの最大重量（水のパレット1枚は約1トン）。空の容器は専用のゾーン（販売できる在庫ではない）。

**KPI。** 1時間あたりのケース数、破損、容器の回収率、配送時間枠の遵守。

**対応状況。**
- FEFO、パレットまるごと、配送先ごとの積み込み：対応済み。
- ロケーションの重量による容量：対応済み（テスト「mover a ubicación llena por peso se rechaza」）。
- 顧客ごとの資産としてのリターナブル容器（顧客ごとの残高つきの貸し出しと返却）：**未対応**。品目「空容器」と返品で近いことはできますが、顧客ごとの残高はありません。
- 段単位のピッキング：**未対応**。

### 3.4 薬局と医療機器（卸またはチェーンの物流センター）

**運営のしかた。** 衛生責任者が書類と証明書を確認して解除するまで、すべて隔離在庫に入ります。入庫、隔離、合格、不合格、返品、規制医薬品のエリアを分けます。インスリンとワクチンには2〜8 °Cのコールドチェーン。厳格なFEFO。顧客までのロットのトレーサビリティ。数時間以内のロットの回収。

**固有のプロセス。** 別の人による衛生上の解除。コールドチェーン品の温度つきの入庫。アクセスを制限したケージでの規制医薬品（麻薬と向精神薬）の保管。顧客ごとの最低残存期限つきのFEFOピッキング。ロットの回収（衛生上の警告、偽造、盗難による）。検品つきの薬局からの返品。証拠つきの廃棄。

**典型的な例外。** 範囲外の温度で届くインスリン。残存期限の短いロット。警告の出ているロットの商品。ケージの外に棚入れされた規制医薬品。規制医薬品の棚卸の差異（調査するもので、そのまま調整はしない）。実例：コロンビアのInvimaによる警告368-2024で、12,000点が盗まれたElectrolitのロットM24J477について、卸は流通を控えなければならないとしたもの。

**規制。** メキシコの一般保健法、保健用品規則、薬局方（FEUM）の施設向け補遺、NOM-059とNOM-241（COFEPRIS（メキシコの衛生当局）の2022年の卸向け衛生指令が引用しており、さらに各取引でロットと期限を記録すること、記録を3年保存すること、返品の手順、疑わしい商品の分離、回収のためのトレーサビリティを求めています）。COFEPRISの流通倉庫向け検査様式は、制限エリア、隔離、不合格品の分離、温度管理を確認します。インスリンのHumulin Nは2〜8 °Cで保管し、凍結させません（添付文書）。

**保管ルール。** 冷蔵品には冷蔵の隔離、規制医薬品には管理された隔離（隔離も保管ロケーションの1つです）。規格の取り違えを防ぐため1区画に1商品。FEFO。不合格品と返品は分ける。

**KPI。** ロットごとの精度、隔離の解除にかかる時間、温度逸脱、回収への対応時間、完全・定時の納品、期限切れによるロス。

**対応状況。**
- 隔離への入庫と、判定つきの別の人による解除：対応済み（`inbound.receive_to_quarantine`、`receipt.inspection_decide`。シナリオ**farmacia**：11明細中11明細が隔離に入り、品質責任者が解除）。
- バースでの温度と残存期限不足による受け取り拒否を差異として記録：対応済み（シナリオ**farmacia**）。
- 規制医薬品は規制品用ロケーションのみ：対応済み（例外「FAR-RIVOTRIL-2-30 es un artículo controlado: solo se guarda en ubicaciones controladas...」）。
- 引き当てられなくなるロットの保留：対応済み（`lot.hold`。テストは、保留中のロットがどのオーダーにも引き当てられなかったことを確認）。
- 最低残存期限つきのFEFO：対応済み。
- 証拠と承認つきの廃棄：対応済み（`disposal.create`）。
- 規制医薬品の管理台帳（処方箋や請求書ごとの入出庫と在庫）のレポート：**一部対応**（在庫移動記録はあるが、様式に沿ったレポートがない）。
- ロットの前方トレーサビリティ（どの顧客に出たか）を1つの照会で：**未対応**。いまは`view.movements`とオーダーから組み立てます。
- 規制医薬品を販売するための顧客の処方箋や許可の確認：**未対応**。
- 庫室の温度の監視：**未対応**。

**ほかのブロックが統合されたら。** 「reglas」：ファミリー「医薬品」「コールドチェーン」「規制医薬品」「医療機器」（デモではすでに親クラスを持つクラス）。「admin」：解除と保留の権限を持つロール「衛生責任者」、規制医薬品の台帳のレポート、品目の項目「衛生登録番号」。「motor」：ルール「規制医薬品は有効な許可を持つ顧客にだけピッキングする」。

### 3.5 病院

**運営のしかた。** 中央倉庫と各フロアのサブ倉庫。各部門は定数（par、ロケーションごとの目標数量）で請求します。院内薬局での単位用量。インプラントと骨接合材は仕入先の預託在庫（使ったときに支払う）。

**固有のプロセス。** 定数または2ビンによる補充。カートによる部門へのピッキング。仕入先への消費報告つきの預託在庫。2人の署名つきの規制医薬品。滅菌材料の期限。

**典型的な例外。** 材料を抱え込む部門（過剰在庫）。別のフロアにはあるものの欠品。引き出しに隠れた期限切れの材料。報告されなかった使用済みのインプラント。

**規制。** 医薬品と規制医薬品については薬局と同じ。預託在庫は病院の内部ルール。

**役に立つ公開データ。** Canon BPOの定数に関する記事は、管理の悪いロケーションでは最大30%の商品が6か月分の消費量を超えており（期限切れのリスク）、数える、ピッキングする、届ける手間が20〜30%多いと報告しています。

**KPI。** 部門ごとの欠品、在庫日数、期限切れ、照合済みの預託在庫の消費。

**対応状況。**
- ロケーションごとの定数：最小と最大として対応済み（`replenish.rule_set`、`location.slot_set`）。
- 在庫移管を使う、倉庫またはゾーンとしてのサブ倉庫：対応済み（`inventory.transfer_*`）。
- 預託在庫（荷主＝仕入先、消費時に請求）：**一部対応**（在庫ごとの荷主と、承認つきの`inventory.owner_change`。仕入先への消費報告がない）。
- 単位用量（箱をロットつきのバラに分解）：**一部対応**（キットと分解、`kit.unbuild`）。

### 3.6 化学品と工業用品

**運営のしかた。** ドラム缶、ペール缶、ポリタンク、IBC。物質ごとにSDS（安全データシート）。危険物クラスによる隔離。換気と漏えいの封じ込めのあるエリア。エリアごとの最大数量。

**固有のプロセス。** ラベルとSDSを確認しての入庫。隔離表に沿った棚入れ。容器まるごとまたは小分け（詰め替え）でのピッキング。漏えいの管理。

**典型的な例外。** へこんだり漏れたりしている容器。読めないラベル。同じ位置に2つの非両立クラス。リスク評価の最大値を超えるエリアの数量。

**規制。** NOM-005-STPS-1998（メキシコの労働安全規格）：危険物質を保管する特定のゾーン（9.6）、識別された容器（9.7）と閉じた容器（9.8）、最大充填率90%（9.2）、漏えいの封じ込め（5.10）、リスク評価によるエリアごとの最大数量（8 c）、保管するすべてのもののSDS（8 a）。NOM-018-STPS-2015：GHS（化学品の分類および表示に関する世界調和システム）による危険の識別と伝達。

**保管ルール。** クラスごとの隔離表（たとえば、酸化性物質は可燃物から離す、腐食性物質は可燃物から離す）。危険物は対応ロケーションのみ。腐食性の液体なら目の高さより上に危険物を置かない（一般的な実務）。

**KPI。** 事故と漏えい、監査での隔離の遵守、許容最大値に対する在庫。

**対応状況。**
- 危険物クラス、対応ロケーション、ロケーションまたはゾーンごとの非両立表：対応済み（テスト「peligrosos incompatibles juntos se rechazan...」と「peligrosos solo en ubicaciones aptas」）。
- 新しく登録した非両立にすでに反しているものの表示：対応済み（`hazard.incompatibility_set`が現在の衝突を返す）。
- ゾーンまたはエリアごとの（クラスごとの）最大数量：**未対応**。
- 品目と入庫にひも付いたSDS：**一部対応**（属性として保存できるが、必須にはしない）。
- 入庫時に漏れている容器：破損として対応済み（`damagedQty`）。

### 3.7 自動車部品

**運営のしかた。** 数万のSKUがあり、ほとんどは小さく回転が遅いものです。タイヤは専用のラック、バッテリーは腐食性物質用のゾーン。少量を急いで求めるカウンターと整備工場。部品番号間の互換品。クレジットのために戻ってくる下取り部品（コア）。

**固有のプロセス。** 大きさによる棚入れ（引き出し、軽量棚、マフラー用のカンチレバーラック、タイヤラック）。回転率によるスロッティング（Aは腰から肩までの「ゴールデンゾーン」）。整備用キット（ブレーキ）。互換品と代替品。メーカーへの下取り部品の返却。Aは毎週、Bは毎月、Cは四半期ごとの棚卸（Cleverence）。

**典型的な例外。** 区画にない（棚入れの間違い）。部品番号が別の番号に置き換えられた。整備工場が合わなかった部品を返す。古くて放電したバッテリー。製造から何年も経ったタイヤ。

**規制。** 鉛蓄電池：寿命を終えると有害廃棄物になります（コアはメーカーか認可されたリサイクル業者に返却）。輸送では、該当する試験に合格した「非漏えい型」バッテリーは除外されることがあります。メーカーの資料で確認してください。

**保管ルール。** バッテリーは下段の、腐食性物質に対応した補強棚に。オイルとエアゾールはキャビネットに。重いものは下。ファミリーはまとめる（ブレーキパッド、ディスク、金具は同じゾーン）。

**KPI。** 1回目での在庫あり（カウンターの充足率）、区画ごとの精度、回転率、整備工場からの返品。

**対応状況。**
- 危険物は対応ロケーションのみ：対応済み（シナリオ**refacciones**、例外「REF-LTH-24F-710 es material peligroso (clase 8) y la ubicación A-01-01-01 no está marcada como apta」）。
- 製造日（ロット）によるFIFO：対応済み。
- ピッキング時の欠品、区画の棚卸、一部出荷：対応済み（`pick.short`、シナリオ**refacciones**）。
- 下取り部品：ブラインド入庫、専用ゾーン、メーカーへの返却：対応済み（シナリオの`rtv.create`/`rtv.pick`/`rtv.ship`）。
- 代替品：対応済み（`order.substitute_set`、`pick.substitute`）。
- 整備用キット：対応済み（`kit.*`）。
- 回転率によるスロッティング：**一部対応**（`view.slotting`が提案するが、自動では動かさない）。
- 部品番号の互換（スーパーセッション：古い番号が新しい番号に置き換わる）：マスターの関係としては**未対応**。いまは代替品としてだけ。
- 車両による適合（年式、メーカー、モデル）：**未対応**（WMSではなく販売システムの範囲だが、要望はある）。

### 3.8 電子機器と高額品

**運営のしかた。** 1点ごとのシリアル（電話ならIMEI）、アクセスを制限した高額品用のケージ、頻繁な棚卸、封印と重量つきの梱包、リチウム電池。

**固有のプロセス。** 入庫、ピッキング、梱包時のシリアルの入力。ケージ。箱の重量確認。シリアルを検証する返品。機器に組み込まれたリチウムイオン電池（UN 3481、クラス9）。

**典型的な例外。** 重複したシリアル、またはこの倉庫から出ていないシリアル（不正な返品）。予定より軽い箱。ケージの中の破損品。

**規制。** リチウム電池の輸送：UN 3480（単体）、3481（機器に組み込まれた、または同梱）、3090と3091（リチウム金属）、いずれもクラス9（DSV）。

**KPI。** シリアルごとの精度、ロス（盗難）、ケージ内の時間、無効なシリアルでの返品。

**対応状況。**
- 1点ごとのシリアル、入庫時の重複なし：対応済み（テスト「serie duplicada o faltante」）。
- 不明なシリアルでの返品：対応済み（テスト「una serie que no salió de este almacén se rechaza...」）。
- 箱の重量確認：対応済み（`outbound.pack_weight_check`）。
- 人ごとにアクセスを制限したロケーションとしてのケージ：**一部対応**（規制品用ロケーションとブロック。ロケーションごとの権限はない）。
- 隔離でのリチウムのクラス9：危険物クラスとして対応済み。

### 3.9 ファッションと靴

**運営のしかた。** スタイル、色、サイズごとに1つのSKU（マトリクス）。入れ替わるシーズン。たたんだ衣類とハンガー掛けの衣類。多い返品（NetSuiteによればオンラインの衣類で24.4%）。ラベル貼りと値付けのサービス。

**固有のプロセス。** サイズ展開の登録。マスターカートンによるシーズン品の入庫。1区画に1SKUの棚入れ。バラ単位のピッキング。1点ずつスキャンする梱包。検品つきの返品（新品、開封、破損）。シーズン末の処分。ラベル貼りの流通加工。

**典型的な例外。** 区画に違うサイズ。顧客が別のサイズや使用済みのものを返す。予定と違うサイズ展開のマスターカートン。ピッキング時にロケーションが空。

**規制。** 繊維製品と靴の商業表示（仕入先が行い、倉庫は付いていることを確認する）。

**KPI。** サイズごとの精度、返品の処理時間、再棚入れの割合、定時のオーダー。

**対応状況。**
- 属性（スタイル、色、サイズ、シーズン）を持つSKUとしてのサイズのマトリクス：対応済み（シナリオ**moda**：スタイル415306の11 SKU）。
- 1区画に1SKU、1点ずつの梱包、間違ったスキャンの拒否：対応済み（シナリオ**moda**）。
- 棚卸と再引当つきの、ピッキング時の空のロケーション：対応済み（`pick.location_empty`）。
- RMAつきの返品と再棚入れ：対応済み（シナリオ**moda**）。
- 箱の締めをブロックするラベル貼りの流通加工：対応済み（テスト「bloquea el cierre de la caja hasta terminar el VAS」）。
- 親エンティティとしてのスタイル（サイズ展開を一度に登録し、スタイルごとに在庫を見る）：**未対応**（いまはSKUを属性つきで1つずつ作成）。
- ハンガー掛けの衣類（ハンガー用のロケーションと、ハンガー／たたみの変換）：**未対応**。
- シーズンごとの処分（シーズンのものすべてに印を付けて移動）：**一部対応**（属性と手動の移動による）。

### 3.10 バラ単位のEC

**運営のしかた。** 1〜2点のオーダーが1日に何千件もあり、運送会社ごとの締め時刻があります。オーダーのバッチまたはウェーブでのピッキング。提案された箱での梱包。送り状。返品。

**固有のプロセス。** 締め時刻。運送会社ごとのウェーブ。カートを使うバッチピッキング。容積による箱の提案つきの梱包。送り状の印刷。返品。

**典型的な例外。** ピッキング後にキャンセルされたオーダー。無効な住所。提案された箱に入りきらない。マスターに寸法のない商品。

**KPI。** 締め前に出荷したオーダー、1時間あたりのオーダー数、梱包の精度、オーダーあたりの箱のコスト。

**対応状況。**
- テンプレートと条件（運送会社、締め時刻）を持つウェーブ：対応済み（`wave.template_set`）。
- 容積と重量による箱の提案：対応済み（`pack.suggest`）。
- ピッキング済みの分の再棚入れつきのキャンセル：対応済み（`order.cancel`）。
- 出荷時の送り状番号：対応済み（`trackingNumber`付きの`shipment.ship`）。
- 運送会社との送り状の発行（外部連携）：**未対応**。

### 3.11 3PL（複数荷主）

**運営のしかた。** 1つの倉庫に複数の荷主。各顧客には独自のルール（FEFOかFIFO、最低残存期限、流通加工）、品目マスター、請求（パレットや位置ごとの保管料、入庫、オーダーや明細ごとの出荷、流通加工、月額の最低料金）があります。

**固有のプロセス。** 顧客の登録。荷主ごとのルール。顧客ごとの範囲を持つスタッフ。イベントごとと期間ごとの請求。顧客ごとのレポート。

**典型的な例外。** ある顧客の在庫が別の顧客のロケーションにある。ユーザーが別の顧客のものを見る。請求が重複する。月の途中で料金が変わる。

**公開データ。** Extensivは、取引ごと（パレット、オーダー、単位ごと）、月額固定、最低料金つきのハイブリッド（例：保管料と最初の200オーダーをまかなう2,000ドル）、付帯料金（キッティング、返品、特別梱包）のモデルを説明しています。

**対応状況。**
- 荷主、荷主ごとの範囲、分離：対応済み（`seed:escala plaza`、テスト「el encargado de un inquilino no ve ni aprueba solicitudes de otro」）。
- 荷主ごとの設定（戦略、最低残存期限、既定の流通加工）：対応済み（設定のレベル`owner`）。
- 重複しないイベントごとの請求と期間ごとの請求：対応済み（テスト「cobra tarimas y cajas recibidas, líneas surtidas, VAS y kits, sin repetir」）。
- 月額の最低料金と段階料金：**未対応**。
- 顧客ポータル（顧客が自分のものを見る）：**一部対応**（荷主の範囲を持つユーザーと閲覧専用のロール）。

### 3.12 コンビニ

すでに`docs/procesos/escalas.md`（2.1節）と`pnpm seed:escala tienda`で調査・テストしています。バックヤード、固定のフェイスを持つ売場、物流センターからのASNつきの入庫と仕入先直送のブラインド入庫、売場への補充、レジからの出庫としての販売、循環棚卸、期限切れによるロス、ミスの訂正。対応状況：1〜2人での運営については**対応済み**。この業種固有の未対応事項：POSレジとの連携と、物流センターへの推奨発注（`view.forecast`はあるが、発注は作らない）。

### 3.13 テナントのあるショッピングセンター

`docs/procesos/escalas.md`（2.2節）で調査し、`pnpm seed:escala plaza`でテストしています。共用の荷さばき場、店舗を持つ荷主としての各テナント、テナントごとの範囲を持つスタッフ、入庫と保管による請求。対応状況：**対応済み**。未対応：ショッピングセンターの時間帯にもとづくテナントごとの荷さばき場の予約（バースの予約はあるが、テナントごとの時間帯のルールがない）。

### 3.14 家具と大型品

**運営のしかた。** 販売する1点が複数の箱で届きます（IKEAの200 x 28 x 237 cmの本棚BILLYは6梱包、147 x 147 cmのKALLAXは17.5 kgと19.36 kgの2梱包）。床置きか長尺物用のラックに保管し、2人か機器で扱い、専用便で届け、組み立てることもあります。

**固有のプロセス。** 1点のすべての箱を入庫して棚入れする。セット全体を確保してピッキングする。すべての箱が出るかを確認する。予約つきの配送。サービスとしての組み立て。

**典型的な例外。** 6箱のうち1箱だけが届く。1箱のへこみで商品全体が使えなくなる。顧客が1箱だけを返品する。商品が顧客の家のドアを通らない。

**公開データ。** UPSとFedExは、150ポンド、長さ9フィートまでの荷物を受け付けます。それを超えるものは混載貨物になります（Flexport）。

**KPI。** 出荷時のセットの完全性、破損、定時の配送、1点あたりの平方メートル。

**対応状況。**
- 荷姿の段階としての梱包ごとの寸法と重量：**一部対応**（荷姿の階層は数量のためのもので、「1点の別々の部品」のためのものではない）。
- 箱のセットとしてのキット：**一部対応**（キットは箱を部材として持てるが、棚入れとピッキングで一緒に出ることを強制しない）。
- 平方メートルやパレット数による床置きのロケーション：対応済み（`capacityUom`、`maxVolumeM3`）。
- セットとして入庫、保管、ピッキング、出荷する「複数の箱からなる1点」：**未対応**。この業種の中心です。

### 3.15 建材

**運営のしかた。** 25 kgと50 kgの袋（セメント、モルタル、砂利）、トン単位の鉄筋、ボード、19 Lのペール缶。屋外のヤードが広く、珍しい単位（トン、メートル、m²）で販売し、自社便で運びます。

**固有のプロセス。** 単位の換算（長さ12 mの3/8"鉄筋は0.560 kg/m、1本6.72 kgで、Home Depot Méxicoによれば約149本のトン単位で売られる）。台貫による出荷。セメントはFIFO（湿気で固まる）。駐車枠のあるヤード。

**典型的な例外。** 破れたり湿ったりした袋。台貫での重量差。1トンが予定の本数にならない（ばらつく）。凍った防水材。

**KPI。** 重量の精度、湿気によるロス、1時間あたりの出荷数。

**対応状況。**
- 入数を持つ単位と小数の数量：対応済み。
- ロケーションごとの重量：対応済み。
- 変動する入数（1トンが常に149本とは限らない）：**一部対応**（単位ごとの可変重量はあるが、単位間の変動する入数はない）。
- 倉庫のロケーションとしてのヤード：対応済み（床置きのロケーション。トラックのヤードは別のモジュール）。
- 台貫による出荷（トラックの総重量と風袋）：**未対応**。

### 3.16 化粧品

**運営のしかた。** ロットと期限が見える。医薬品に似ているが独自の規制がある商品。引火性のエアゾール。サンプルとテスター。流通加工が多い（ギフトキット、シーズン）。

**規制。** NOM-141-SSA1/SCFI-2012（化粧品の表示）、NOM-259-SSA1-2022（化粧品の製造の適正規範）。化粧品の販売と流通に関するプエブラ州の検査ガイドは、商品ファミリー間の物理的な分離、包装に見えるロット、ロットと届け先ごとの出庫の記録を求めています。

**ルール。** エアゾール（クラス2.1）は酸化性物質と熱から離す。FEFO。テスターは販売可能な在庫の外に。

**対応状況。** ロット、期限、FEFO、キット、流通加工：対応済み。隔離でのエアゾール：危険物クラスとして対応済み。ロットと届け先ごとの出庫の記録：**一部対応**（在庫移動記録はあるが、薬局と同じく前方トレーサビリティの照会がない）。

### 3.17 書籍と文具

**運営のしかた。** コードとしてのISBN。書店への委託販売。多い返品（Publishers Weeklyによれば業界標準で30%）は刊行の約6か月後に始まり、1年以上続くこともあります。破損品（"hurts"）は再販しません。

**対応状況。** 品目ごとのバーコード：対応済み。検品と行き先つきの返品：対応済み。顧客先での委託在庫（出荷済みだがまだ売れていない在庫）：**未対応**（WMSは何が出たかは知っているが、顧客が何を売ったかは知らない）。新学期シーズンの文具：ファッションと同じ。

### 3.18 農業資材（肥料、種子、農薬）

**運営のしかた。** シーズンがはっきりしている。25〜50 kgの袋。酸化性の肥料（硝酸アンモニウムはクラス5.1）。隔離したエリアの農薬。ロット、発芽率、処理つきの種子。

**規制。** NOM-232-SSA1-2009（農薬の容器、梱包、表示）。農薬と植物用栄養剤を販売する施設向けのプエブラ州の衛生ガイドは、分けられ識別されたエリア、保護具、商品を元の容器のままにすること、衛生登録番号、期限、ロットのある表示を求めています。NOM-251は、隔離されアクセスが制限されたエリアでの農薬の保管を求めています（5.10.10）。

**ルール。** 酸化性物質は可燃物と燃料から離す。農薬は食品と種子から離す。農薬はFEFO。

**対応状況。** 危険物クラス、隔離、ロットと期限：対応済み。発芽率と分析日つきの種子：**一部対応**（ロットの属性はなく、品目の属性だけ）。農薬の空容器（三回洗浄と回収）：**未対応**。

### 3.19 ペット

**運営のしかた。** 重いペットフードの袋（20 kg以上）、定期購入型ECでの高い回転、処方が必要な動物用医薬品、サイズの多いアクセサリー。

**ルール。** ペットフードはノミ取り剤や化学品から分ける。動物用医薬品は薬局と同じ（ロット、期限、ときにコールドチェーン）。重いものは下。

**対応状況。** 食料品・日用品と薬局と同じ。定期購入による定期的なオーダー：**未対応**（販売システムの範囲で、WMSはオーダーを受け取るだけ）。

---

## 4. 業種ごとの実在の商品

全カタログは`apps/server/src/demo/nichos/productos.ts`にあり、各データの出典がついています。2026年12月に確認しました。ルール：出典が寸法や重量を公開していなければ、セルは空のままにし、注記でそう書きます。寸法は1つも作っていません。出典が正味内容量（400 g）を示している場合は重量として使い、正味であることを明記します。2つのケースでは公開されたデータから計算し、注記で説明しています（タイヤの直径は呼びサイズから、フィルターはインチからセンチメートルへ）。

正直な状況：自動車部品、薬局、冷蔵・冷凍、ファッション、建材、家具、飲料は10品以上あります。**電子機器は6品**です（メーカーの公開資料は箱ではなく機器の寸法を示しており、アクセサリーとテレビが足りません）。メキシコのネットショップは、箱の寸法も1箱あたりの入数もほとんど公開しません。実際の導入では、そのデータは入庫時に（はかりと計測器で）取得し、`item.uom_set`で登録します。

### 4.1 自動車部品（10）

| デモのSKU | ブランドと商品 | 規格 | 重量 kg | 長 x 幅 x 高 cm | ロット／期限／シリアル | 温度／危険物／規制 | 出典 |
|---|---|---|---|---|---|---|---|
| REF-LTH-24F-710 | LTH：バッテリー L-24F-710 AGM 12 V 70 Ah | 1個（BCIグループ24F） | 16.77 | 27.8 x 17.4 x 21.9 | ロット | クラス8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/24f-agm) |
| REF-LTH-47-660 | LTH：バッテリー L-47(LN2)-660 AGM 12 V 60 Ah | 1個（グループ47 / LN2） | 17.35 | 24.1 x 17.4 x 18.9 | ロット | クラス8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/47-agm) |
| REF-LTH-24R-530 | LTH：バッテリー L-24R-530 | 1個（BCIグループ24R） | 17.373 | 27.8 x 17.4 x 22 | ロット | クラス8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/baterias-lth/24r) |
| REF-NGK-BKR6E11 | NGK：スパークプラグ BKR6E-11 | 1個 | 0.046 |  |  |  | [partsouq.com](https://partsouq.com/es/shop/product/BKR6E11-ngk-spark-plug/12876439) |
| REF-NGK-IZFR6B | NGK：イリジウムスパークプラグ IZFR6B | 1個 | 0.049 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/IZFR6B-ngk-spark-plug/16588551) |
| REF-NGK-BPR6E02 | NGK：スパークプラグ BPR6E/02（在庫番号6464） | 掲載どおり |  |  |  |  | [partsouq.com](https://partsouq.com/shop/product/6464-ngk-spark-plug-bpr6e-02/17892876) |
| REF-NIS-410602581R | 日産（純正）：フロントブレーキパッド 410602581R | セット | 1.255 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/410602581R-nissan-padlined-fr-brake/16180107) |
| REF-NIS-41060ZC025 | 日産（純正）：ディスクブレーキパッドキット 41060ZC025 | セット | 2.224 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/41060ZC025-nissan-pad-kit-disc-brake/18226571) |
| REF-FRAM-PH3593A | FRAM：オイルフィルター Extra Guard PH3593A（ねじ 20 x 1.5 mm） | 1個 |  | 7.67 x 7.67 x 8.61 |  |  | [plumbersstock.com](https://www.plumbersstock.com/3rd_10887466_ph3593aframoilfilter.html) |
| REF-MICH-2055516-P4 | Michelin：タイヤ Primacy 4 205/55 R16 91W | 1本 |  | 63.2 x 63.2 x 20.5 |  |  | [muchoneumatico.com](https://www.muchoneumatico.com/neumaticos/58091-20555r16-91w-primacy-4.html) |

注記（出典にないもの、またはデータの求め方）：

- REF-LTH-24F-710：電解液込みの重量。デモの隔離ではクラス8（腐食性）。AGMの「非漏えい型」バッテリーは、該当する試験に合格すれば輸送で除外されることがあります。メーカーの資料で確認してください。ロットは製造日です（放電した状態で売らないためのFIFOローテーション）。
- REF-LTH-24R-530：出典はAhを公開していません。
- REF-NGK-BKR6E11：出典は包装の寸法を示していません。
- REF-NGK-IZFR6B：出典に寸法なし。
- REF-NGK-BPR6E02：掲載では2.083 kgですが、スパークプラグ1本の重量ではありません（おそらく複数入りの包装）。包装が確認できるまで使いません。
- REF-FRAM-PH3593A：出典は直径3.02 in、長さ3.39 inです。ここではcmにして、それを包む箱として扱っています。出典に重量なし。
- REF-MICH-2055516-P4：出典は幅205 mm、リム16"、荷重指数91（615 kg）です。外径（632 mm）はサイズから計算しています：リム406.4 mm＋2 x サイドウォール112.75 mm（205の55%）。出典に重量なし。DOTに製造の週と年が入っているので、ロットとして扱います。

### 4.2 薬局と医療機器（10）

| デモのSKU | ブランドと商品 | 規格 | 重量 kg | 長 x 幅 x 高 cm | ロット／期限／シリアル | 温度／危険物／規制 | 出典 |
|---|---|---|---|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra：パラセタモール 500 mg | 20錠入りの箱 |  |  | ロット、期限 |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/tempra-500mg-con-20-tabletas-paracetamol) |
| FAR-ASPIRINA-500-40 | Aspirina：アセチルサリチル酸 500 mg | 40錠入りの箱 |  |  | ロット、期限 |  | [wecarepharma.mx](https://wecarepharma.mx/products/aspirina-500mg-con-40-tabletas-acido-acetilsalicilico) |
| FAR-AMOXIL-500-12 | Amoxil：アモキシシリン 500 mg（抗生物質） | 12カプセル入りの箱 |  |  | ロット、期限 |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/amoxil-500mg-con-12-capsulas-amoxicilina) |
| FAR-OMEPRAZOL-20-14 | Avivia：オメプラゾール 20 mg | 14カプセル入りの箱 |  |  | ロット、期限 |  | [wecarepharma.mx](https://wecarepharma.mx/products/omeprazol-20mg-con-14-avivia-capsulas) |
| FAR-METFORMINA-850-30 | Alpharma：メトホルミン 850 mg | 30錠入りの箱 |  |  | ロット、期限 |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/metformina-850mg-con-30-alpharma-tabletas) |
| FAR-RIVOTRIL-2-30 | Rivotril（Roche）：クロナゼパム 2 mg | 30錠入りの箱 |  |  | ロット、期限 | 規制医薬品 | [wecarepharma.mx](https://wecarepharma.mx/collections/vendors/products/rivotril-clonazepam-tabletas-2mg-con-30) |
| FAR-HUMULIN-N-10ML | Humulin N（Lilly）：ヒトイソフェンインスリン 100 UI/ml | 10 mlバイアル（1,000 UI）、1本入りの箱 |  |  | ロット、期限 | 冷蔵 | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen（Lilly）：ヒトイソフェンインスリン 100 UI/ml、3 mlのプレフィルドペン | 5本入りの箱 |  |  | ロット、期限 | 冷蔵 | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-ELECTROLIT-MAR-625 | Electrolit（Pisa）：経口電解質飲料 パッションフルーツ味 | 625 mlボトル |  |  | ロット、期限 |  | [app.invima.gov.co](https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf) |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak：注射器 3 ml、針22G x 32 mm（医療機器） | 5本入りのパック |  |  | ロット、期限 |  | [wecarepharma.mx](https://wecarepharma.mx/products/jeringa-plastipak-3ml-22gx32mm-con-5) |

注記（出典にないもの、またはデータの求め方）：

- FAR-TEMPRA-500-20：出典に寸法も重量もなし。
- FAR-RIVOTRIL-2-30：出典には「特別な衛生管理の対象」で処方箋でのみ販売とあります。規制品用のケージに保管します。
- FAR-HUMULIN-N-10ML：2〜8 °Cで保管し、凍結させない（出典）。バースからコールドチェーンで扱います。
- FAR-ELECTROLIT-MAR-625：コロンビアのInvimaの警告368-2024が、ロットM24J477の12,000点の盗難を知らせています。デモはこれをロットの保留として使います。
- FAR-JER-PLASTIPAK-3ML：滅菌品：滅菌のロットと期限。

### 4.3 冷蔵・冷凍食品（10）

| デモのSKU | ブランドと商品 | 規格 | 重量 kg | 長 x 幅 x 高 cm | ロット／期限／シリアル | 温度／危険物／規制 | 出典 |
|---|---|---|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala：成分無調整の生乳 | 1 Lの紙パック |  |  | ロット、期限 | 冷蔵 | [chedraui.com.mx](https://www.chedraui.com.mx/leche-entera-lala-fresca-carton-1l-3012008/p) |
| FRI-YOPLAIT-NAT-1KG | Yoplait：プレーンの撹拌ヨーグルト | 1 kg | 1 |  | ロット、期限 | 冷蔵 | [chedraui.com.mx](https://www.chedraui.com.mx/Yoghurt-Yoplait-Batido-Natural-1Kg-3098934/p) |
| FRI-LALA-OAXACA-400 | Lala：オアハカチーズ | 400 g | 0.4 |  | ロット、期限 | 冷蔵 | [soriana.com](https://www.soriana.com/queso-lala-oaxaca--400-g/1108679.html) |
| FRI-LALA-OAXACA-L-400 | Lala：オアハカチーズ ライト | 400 g | 0.4 |  | ロット、期限 | 冷蔵 | [soriana.com](https://www.soriana.com/queso-lala-oaxaca-light--400-g/1421544.html) |
| FRI-FUD-OAXACA | Fud：オアハカチーズ | 出典に記載なし |  |  | ロット、期限 | 冷蔵 | [lacomer.com.mx](https://www.lacomer.com.mx/lacomer/?_ga=2.268532983.721467646.1681939181-350860328.1649281591#!/detarticulo/7501040083747/0/34/1///34) |
| FRI-LAHUERTA-COMB-500 | La Huerta：冷凍ミックスベジタブル | 500 gの袋 | 0.5 |  | ロット、期限 | 冷凍 | [chedraui.com.mx](https://www.chedraui.com.mx/Combinado-de-Vegetales-La-Huerta-500g-3101048/p) |
| FRI-BACHOCO-NUGGETS-500 | Bachoco：鶏むね肉のナゲット | 500 g | 0.5 |  | ロット、期限 | 冷凍 | [walmart.com.mx](https://www.walmart.com.mx/opiniones/productos/00750110154633) |
| FRI-BACHOCO-PECHUGA-KG | Bachoco：生の鶏むね肉 | キロ単位 |  |  | ロット、期限 | 冷蔵 | [soriana.com](https://www.soriana.com/pechuga-de-pollo-bachoco-kg/304869.html) |
| FRI-BACHOCO-FILETE-KG | Bachoco：鶏むね肉のフィレ | キロ単位 |  |  | ロット、期限 | 冷蔵 | [soriana.com](https://www.soriana.com/filete-de-pechuga-de-pollo-bachoco-kg/304871.html) |
| FRI-PECHUGA-CONG-KG | 出典にブランドなし：骨なし鶏むね肉 冷凍 | キロ単位 |  |  | ロット、期限 | 冷凍 | [chedraui.com.mx](https://www.chedraui.com.mx/pechuga-de-pollo-sin-hueso-congelado-por-kg-3109878/p) |

注記（出典にないもの、またはデータの求め方）：

- FRI-LALA-ENTERA-1L：出典は寸法、総重量、1箱あたりの入数を示していません。
- FRI-YOPLAIT-NAT-1KG：正味重量。
- FRI-FUD-OAXACA：出典には名前しかなく、規格がありません。
- FRI-BACHOCO-PECHUGA-KG：キロ単位で販売：基本単位はKGで、数量は小数になります。

### 4.4 ファッションと靴（19）

| デモのSKU | ブランドと商品 | 規格 | 重量 kg | 長 x 幅 x 高 cm | ロット／期限／シリアル | 温度／危険物／規制 | 出典 |
|---|---|---|---|---|---|---|---|
| MOD-FX-415306-CAF-25 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ25 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-25.5 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ25.5 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ26 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26.5 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ26.5 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ27 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27.5 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ27.5 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ28 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28.5 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ28.5 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ29 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29.5 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ29.5 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-30 | Flexi：メンズ カジュアルスニーカー スタイル415306 ブラウン サイズ30 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415307-CAF-27 | Flexi：カジュアルスニーカー スリッポン スタイル415307 ブラウン サイズ27 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421929711-sneaker-casual-slip-on-flexi-para-hombre-estilo-415307-cafe) |
| MOD-FX-419801-NEG-27 | Flexi：カジュアルスニーカー スタイル419801 ブラック サイズ27 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421866023-sneaker-casual-flexi-para-hombre-estilo-419801-negro) |
| MOD-FX-421503-NEG-27 | Flexi：セミフォーマルのレザースリッポン スタイル421503 ブラック サイズ27 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421954553-calzado-slip-on-semivestir-flexi-para-hombre-con-100%25-piel-estilo-421503-negro) |
| MOD-FX-419409-CAF-27 | Flexi：レザーのカジュアルショートブーツ スタイル419409 ブラウン サイズ27 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500277126142-botin-casual-de-piel-flexi-para-hombre-estilo-419409-cafe) |
| MOD-FX-420903-CAF-27 | Flexi：チャンキースニーカー スタイル420903 ブラウン サイズ27 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421979662-sneaker-chunky-casual-flexi-para-hombre-estilo-420903-cafe) |
| MOD-QUI-88701-NEG-27 | Quirelli：オフィス向けカジュアルシューズ スタイル88701 ブラック サイズ27 | 1足、個箱入り |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7506212670121-zapato-casual-para-oficina-quirelli-con-plantilla-hexafoam--para-hombre---estilo-88701-negro) |
| MOD-LEV-501-0193-3232 | Levi's：ジーンズ 501 Original 00501-0193 ブルー 32x32 | たたんだ1本 |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |
| MOD-LEV-501-0193-3832 | Levi's：ジーンズ 501 Original 00501-0193 ブルー 38x32 | たたんだ1本 |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |

注記（出典にないもの、またはデータの求め方）：

- MOD-FX-415306-CAF-25：出典によればサイズは25〜30で、ハーフサイズあり。箱の重量も寸法もなし。
- MOD-FX-415307-CAF-27：サイズ27はブランドの範囲内の例です。このスタイルのサイズ展開は確認していません。
- MOD-FX-419409-CAF-27：シーズンは例です（出典に記載なし）。
- MOD-LEV-501-0193-3232：出典は32x32（モデル着用）と38x32を表示しています。サイズ展開全体も重量も公開していません。

### 4.5 建材（10）

| デモのSKU | ブランドと商品 | 規格 | 重量 kg | 長 x 幅 x 高 cm | ロット／期限／シリアル | 温度／危険物／規制 | 出典 |
|---|---|---|---|---|---|---|---|
| CON-CEMEX-EXTRA-50 | Cemex：セメント Extra グレー CPC 30R RS | 50 kgの袋 | 50 |  | ロット |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-de-50-kg-cpc-30r-rs-754373) |
| CON-CEMEX-EXTRA-25 | Cemex：セメント Extra グレー CPC 30R RS | 25 kgの袋 | 25 |  | ロット |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-cemex-25-kg-cpc-30r-rs-457420) |
| CON-CEMEX-IMPERCEM-50 | Cemex：セメント Impercem グレー | 50 kgの袋 | 50 |  | ロット |  | [pro.homedepot.com.mx](https://pro.homedepot.com.mx/pro/materiales-de-construccion/basicos-de-construccion/cemento/impercem-50kg-257693) |
| CON-CEMEX-MORTERO-50 | Cemex：高付着の組積用モルタル | 50 kgの袋 | 50 |  | ロット |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-de-albanileria-de-alta-adherencia-50-kg-981862) |
| CON-CEMEX-OPTIMO-25 | Cemex：モルタル Óptimo | 25 kgの袋 | 25 |  | ロット |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-optimo-cemex-25kg-534833) |
| CON-GRAVA-VOLC-50 | 出典にブランドなし：火山砂利 グレー | 50 kgの袋 | 50 |  |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/grava-volcanica-gris-50-kg-380620-380620) |
| CON-VARILLA-38-12M | 出典にブランドなし：異形棒鋼（直棒）R-42 3/8"（9.5 mm）長さ12 m | トン単位で販売（約149本） | 6.72 | 1200 x 0.95 x 0.95 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/varilla-corrugada-recta-r-42-3-8-12-metros-1-tonelada-r42-177788) |
| CON-USG-DUROCK-1244 | USG Durock Forte：セメントボード DKNG13244 12.7 mm | 1.22 x 2.44 mのボード | 38.99 | 244 x 122 x 1.27 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/tablero-de-cemento-usg-durock-forte-122-x-244-m-dkng13244-400783) |
| CON-FESTER-IMPERF4-19 | Fester：防水材 Imperfácil Total 4年 ホワイト | 19 Lのペール缶 |  |  | ロット、期限 |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-impermeabilizante-imperfacil-total-4-anos-blanco-19-l-101110) |
| CON-FESTERBOND-19 | Fester：Festerbond（接着剤） | 19 Lのペール缶 |  |  | ロット、期限 |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-festerbond-cubeta-19-lts-festerbond-458756) |

注記（出典にないもの、またはデータの求め方）：

- CON-CEMEX-EXTRA-50：出典に袋の寸法なし。ロット（充填日）はFIFOで回すために使います。セメントは湿気で固まります。
- CON-VARILLA-38-12M：同じ品目に3つの単位：12 mの1本（6.72 kg）、メートル（0.560 kg）、トン（約149本、ばらつく）。カンチレバーラックか、スペーサーを入れて床置きで保管します。
- CON-USG-DUROCK-1244：仕様には幅127 cmともあり、タイトルと合いません。タイトルの寸法（1.22 x 2.44 m）を使います。
- CON-FESTER-IMPERF4-19：出典にペール缶の重量も寸法もなし。凍結から守ります。

### 4.6 家具と大型品（10）

| デモのSKU | ブランドと商品 | 規格 | 重量 kg | 長 x 幅 x 高 cm | ロット／期限／シリアル | 温度／危険物／規制 | 出典 |
|---|---|---|---|---|---|---|---|
| MUE-IKEA-BILLY-59581515 | IKEA：BILLY 本棚 200 x 28 x 237 cm（595.815.15） | 6梱包 |  | 200 x 28 x 237 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/billy-librero-s59581515/) |
| | ↳ 梱包：2 x BILLY 本棚 205.220.46 | | 39.95 | 207 x 30 x 13 | | | |
| | ↳ 梱包：1 x BILLY 本棚 505.220.40 | | 25.28 | 206 x 39 x 7 | | | |
| | ↳ 梱包：1 x BILLY 高さ延長ユニット 405.252.75 | | 4.96 | 38 x 38 x 8 | | | |
| | ↳ 梱包：2 x BILLY 高さ延長ユニット 805.252.78 | | 7.65 | 78 x 38 x 6 | | | |
| MUE-IKEA-KALLAX-30275861 | IKEA：KALLAX シェルフユニット ホワイト 147 x 39 x 146.5 cm（302.758.61） | 2梱包 |  | 147 x 39 x 146.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/kallax-estante-blanco-30275861/) |
| | ↳ 梱包：1 x 梱包1 | | 17.5 | 151 x 41 x 17 | | | |
| | ↳ 梱包：1 x 梱包2 | | 19.36 | 144 x 40 x 11 | | | |
| MUE-IKEA-MALM-C2-80214549 | IKEA：MALM チェスト 引き出し2段 ホワイト（802.145.49） | 組み立て家具 |  | 40 x 48 x 55 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C3-90473151 | IKEA：MALM チェスト 引き出し3段 ホワイト（904.731.51） | 組み立て家具 |  | 80 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C4-30473154 | IKEA：MALM チェスト 引き出し4段 ホワイト（304.731.54） | 組み立て家具 |  | 80 x 48 x 100 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C6-60360476 | IKEA：MALM チェスト 引き出し6段 ホワイト（603.604.76） | 組み立て家具 |  | 80 x 48 x 123 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-D6-30360468 | IKEA：MALM ワイドチェスト 引き出し6段 ホワイト（303.604.68） | 組み立て家具 |  | 160 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-TOC-10203610 | IKEA：MALM ドレッシングテーブル ホワイト（102.036.10） | 組み立て家具 |  | 120 x 41 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-ESC-60214159 | IKEA：MALM デスク ホワイト（602.141.59） | 組み立て家具 |  | 140 x 65 x 72 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-CAJA-00252719 | IKEA：MALM ベッド下収納ボックス ホワイト（002.527.19） | 組み立て家具 |  | 95 x 62 x 20.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |

注記（出典にないもの、またはデータの求め方）：

- MUE-IKEA-BILLY-59581515：組み立てた家具の寸法です。一緒に保管して出荷するのは梱包です。
- MUE-IKEA-MALM-C2-80214549：組み立てた家具の寸法（幅 x 奥行き x 高さ）。ガイドは梱包も重量も公開していないので、入庫時に入力します。

### 4.7 飲料（10）

| デモのSKU | ブランドと商品 | 規格 | 重量 kg | 長 x 幅 x 高 cm | ロット／期限／シリアル | 温度／危険物／規制 | 出典 |
|---|---|---|---|---|---|---|---|
| BEB-COCA-600 | Coca-Cola：コカ・コーラ | 600 mlボトル |  |  | ロット、期限 |  | [walmart.com.mx](https://www.walmart.com.mx/ip/refresco-coca-cola-600-ml/00000007500761) |
| BEB-COCA-2500 | Coca-Cola：コカ・コーラ オリジナル | 2.5 Lボトル |  |  | ロット、期限 |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/refresco-coca-cola-original-2-5-l/00750105530524) |
| BEB-SPRITE-600 | Sprite：レモンライム炭酸飲料 | 600 mlボトル |  |  | ロット、期限 |  | [chedraui.com.mx](https://www.chedraui.com.mx/refresco-sprite-lima-limon-600ml-3101721/p) |
| BEB-CIEL-1L-6 | Ciel：精製水 | 1 Lボトル6本のパック |  |  | ロット、期限 |  | [chedraui.com.mx](https://www.chedraui.com.mx/Agua-Natural-Purificada-Ciel-6-Botellas-de-1L-cu-3277687/p?ta=1736854543) |
| BEB-CIEL-600 | Ciel：精製水 | 600 mlボトル |  |  | ロット、期限 |  | [chedraui.com.mx](https://www.chedraui.com.mx/agua-natural-purificada-ciel-600ml-3041390/p) |
| BEB-TOPOCHICO-355-4 | Topo Chico：ミネラルウォーター（ガラス瓶） | 355 mlの4本パック |  |  | ロット、期限 |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/agua-mineral-topo-chico-4-pack-de-355-ml-c-u/00002113602037) |
| BEB-CORONA-LATA-12 | Corona Extra：ラガービール | 355 ml缶12本 |  |  | ロット、期限 |  | [soriana.com](https://www.soriana.com/cerveza-corona-extra-12-pack-355-ml-lata/11060645.html) |
| BEB-CORONA-BOT-12 | Corona Extra：ラガービール ワンウェイ瓶 | 355 ml瓶12本 |  |  | ロット、期限 |  | [walmart.com.mx](https://www.walmart.com.mx/ip/cerveza-clara-corona-extra-no-retornable-12-pack-botellas-355-ml-c-u/00750106410132) |
| BEB-ENVASE-PET-RET | Coca-Cola：リターナブルPET容器（空） | 1本 |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |
| BEB-ENVASE-VID-RET | Coca-Cola：リターナブルガラス瓶（空） | 1本 |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |

注記（出典にないもの、またはデータの求め方）：

- BEB-CIEL-1L-6：バラ＝ボトル、パック＝6本。2つの単位です。
- BEB-TOPOCHICO-355-4：ガラス：壊れ物で、PETのようには積みません。
- BEB-CORONA-LATA-12：アルコール飲料：年齢と時間帯による販売制限（倉庫ではなく顧客のルール）。
- BEB-ENVASE-PET-RET：出典によれば20〜25回再利用されます。戻ってくる資産なので、数えて顧客と照合します。
- BEB-ENVASE-VID-RET：出典によれば35〜50回再利用されます。

### 4.8 電子機器と高額品（6）

| デモのSKU | ブランドと商品 | 規格 | 重量 kg | 長 x 幅 x 高 cm | ロット／期限／シリアル | 温度／危険物／規制 | 出典 |
|---|---|---|---|---|---|---|---|
| ELE-LEN-E14G6-INTEL | Lenovo：ThinkPad E14 Gen 6（Intel）21M7 | 箱入り1台 | 1.44 | 31.3 x 21.93 x 1.8 | シリアル | クラス9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_Intel/ThinkPad_E14_Gen_6_Intel_Spec.pdf) |
| ELE-LEN-E14G6-AMD | Lenovo：ThinkPad E14 Gen 6（AMD） | 箱入り1台 | 1.44 | 31.3 x 21.93 x 1.8 | シリアル | クラス9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_AMD/ThinkPad_E14_Gen_6_AMD_Spec.pdf) |
| ELE-LEN-SLIM3-15IAN8 | Lenovo：IdeaPad Slim 3 15IAN8 | 箱入り1台 | 1.55 | 35.93 x 23.5 x 1.79 | シリアル | クラス9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/IdeaPad/IdeaPad_Slim_3_15IAN8/IdeaPad_Slim_3_15IAN8_Spec.pdf) |
| ELE-SAM-A16-128-NEG | Samsung：Galaxy A16 SM-A165M 128 GB ブラック | 箱入り1台 | 0.2 | 16.44 x 7.79 x 0.79 | シリアル | クラス9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-VCL | Samsung：Galaxy A16 SM-A165M 128 GB ライトグリーン | 箱入り1台 | 0.2 | 16.44 x 7.79 x 0.79 | シリアル | クラス9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-GRI | Samsung：Galaxy A16 SM-A165M 128 GB グレー | 箱入り1台 | 0.2 | 16.44 x 7.79 x 0.79 | シリアル | クラス9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |

注記（出典にないもの、またはデータの求め方）：

- ELE-LEN-E14G6-INTEL：箱ではなく本体の寸法と重量です（PSREFは箱のデータを示していません）。本体に47 Whまたは57 Whのリチウムイオン電池：UN 3481、クラス9。
- ELE-LEN-SLIM3-15IAN8：47 Whの電池。
- ELE-SAM-A16-128-NEG：箱ではなく電話機の寸法。シリアルはIMEIです。

---

## 5. デモのシナリオ（`pnpm seed:nicho`）

```
pnpm seed:nicho farmacia | frio | moda | refacciones   # un nicho en su propia organización
pnpm seed:nicho todos                                  # los cuatro en una organización
pnpm seed:nicho moda -- --completo                     # tamaño grande (200 pedidos en moda)
```

各行のコメント：1行目は専用の組織で1つの業種、2行目は1つの組織で4つすべて、3行目は大きなサイズ（ファッションで200オーダー）です。

各シナリオは倉庫（ゾーン、属性を持つロケーション、ファミリー、業種の設定、テーマ、取引先）を作り、カタログの実在の商品を登録し、例外を含む1日の業務を**コマンドだけで**（現場の人がするのと同じように）実行します。終わると、各ステップが何回行われたかと、システムが各例外を止めたメッセージを表示します。コードは`apps/server/src/demo/nichos/`、テストは`apps/server/test/nichos.test.ts`（縮小サイズ）にあります。`--completo`を付けると、開発マシンで4つの業種が約12秒で読み込まれます。

| 業種 | 倉庫 | 構築 | 1日の業務 | システムが止める、または解決する例外 |
|---|---|---|---|---|
| farmacia | FAR | 常温、冷蔵、規制医薬品の隔離。1区画に1商品の一般保管。2-8 °Cのコールドチェーン。規制医薬品のケージ。親クラスを持つクラス。FEFO、入庫に180日、ピッキングに90日の最低残存期限 | ロットつきの製薬会社のASN、すべて隔離へ、衛生責任者による解除、棚入れ、2つの薬局のオーダー、FEFOのウェーブ、梱包、出荷、規制医薬品の棚卸 | 11 °Cのインスリンをバースで拒否。残存期限60日の抗生物質を拒否。ケージの外のクロナゼパムをブロック。警告のある（盗難）ロットを保留し、引き当てない |
| frio | CFR | 冷蔵室と冷凍室（1パレットに1ロット）、冷凍の隔離とロス。独自の範囲、対応、最低残存期限を持つファミリー「乳製品」「食肉」（「冷蔵品」の子）と「冷凍品」。期限間近の牛乳のロットをデータ移行で読み込み | 明細ごとの温度つきの入庫、棚入れ、品質判定、キロ単位の鶏肉を含むオーダー、FEFOのウェーブ、出荷、ロス、冷凍品の棚卸 | 9 °Cのヨーグルトを拒否。-12 °Cのナゲットを保留し、ロスと判定。冷凍品の冷蔵室への移動をブロック。残り3日の牛乳はピッキングせず（5日を求める）、ロスとして出す |
| moda | MOD | 1SKUのピッキング区画をつづら折りに配置、保管在庫。19 SKU（1スタイルで11サイズ）。1点ずつの梱包を必須に。カタログの配送用の箱。データ移行による初期在庫 | シーズン品の保管在庫への入荷、1〜2点のオンラインのオーダー、ウェーブ、1足ずつスキャンする梱包、送り状つきの出荷、RMAつきの返品と再棚入れ、サイズの棚卸 | ピッキング時にロケーションが空（棚卸と保管在庫への再引当）。梱包時にオーダーにないサイズを拒否 |
| refacciones | REF | 小物部品の軽量棚（1区画に1SKU）、タイヤラック（1位置に8本）、棚板1枚あたり300 kgのクラス8対応のバッテリー棚。隔離表8-3と8-2.1。製造日によるFIFO | 卸からの入庫、棚入れ、3つの整備工場のオーダー、ウェーブ、一部出荷、ブラインドで受け取りメーカーに返却する下取り部品、高額品の棚卸 | 通常の棚へのバッテリーをブロック。区画にないブレーキパッド（欠品、棚卸、一部出荷） |

シナリオが作り出して**いない**もの：商品の寸法と重量（出典つきのカタログから取る）。デモのものであり、コードにそう書いてあるもの：配送用の箱の内寸、パレットの高さと最大重量、棚板の容量、顧客と仕入先の名前、数量、ロット、日付。

### 5.1 シナリオで見つかったこと（そして修正したこと）

4つの日を実行すると、システム指示の棚入れに本当の穴が見つかりました。提案が、すでに向かっている棚入れを考慮していなかったのです。1品目だけのロケーション（薬局、ファッション、自動車部品、冷蔵・冷凍倉庫）では、続けて入庫した2つの明細が同じ空き区画を受け取り、2つ目が確定時にぶつかっていました（「La ubicación A-01-01-01 no admite mezclar artículos」）。`src/core/putaway.ts`で修正しました。混載を受け付けず、ある品目のパレットを待っている区画は、もう別の品目には提案しません。テスト：`test/nichos.test.ts`の「acomodo: un hueco que espera su tarima no se sugiere a otro artículo」。

---

## 6. 業種ごとのテーマ（マニュアル用）

業種別のマニュアルは、その倉庫の見た目で作られます。各シナリオが`setting.set`（倉庫レベルの`ui.theme`）でテーマを固定するので、ほかに何も触れずに、FARのスクリーンショットは緑、MODはプラム色になります。プリセットは`apps/web/src/lib/themes.ts`と`src/modules/ui.ts`のスキーマに追加しました。スキーマは、背景とカード、ボタン、メニューの上の文字について、WCAG AA（4.5:1）のコントラストを検証します。ブランドは架空の一般的なものです。デモの外で使う前に、商標登録（IMPI、メキシコ産業財産権庁）で調べるのが望ましいです。

| プリセット | 業種 | 架空のブランド | メイン／アクセント／メニュー | 背景 | フォント | ロゴの案（説明） |
|---|---|---|---|---|---|---|
| botica | 薬局 | Botica Alameda | #0f5c4d / #c2410c / #0b3d34 | #f3f7f6 | ヒューマニスト、角丸8 | 乳鉢の中のポプラの葉、一筆のシンプルな線 |
| glaciar | コールドチェーン | Cumbre Fría | #155e8a / #0e7490 / #0b2a40 | #eef5fa | ジオメトリック、角丸12 | 頂上に雪の結晶がある山の峰 |
| pasarela | ファッションとEC | Paso Firme | #6d2851 / #d9485f / #3f1430 | #faf6f3 | ジオメトリック、角丸14 | 「P」の形にデザインした靴の足跡 |
| taller | 自動車部品 | El Pistón | #334155 / #ca8a04 / #1f2937 | #f1f2f4 | コンデンス、コンパクト、角丸4 | 横から見たピストンとクロスしたレンチ |
| obra | 建材 | La Cimbra | #7c2d12 / #ea580c / #292524 | #f5f3f0 | コンデンス、角丸2 | 階段状に積んだ3つのブロック |
| mercado | 食料品・日用品と店舗 | La Milpa | #3f6212 / #b45309 / #26330f | #f7f7ef | ヒューマニスト、角丸10 | かごに入ったトウモロコシ |

テーマ`obra`と`mercado`にはまだシナリオがありません。建材と食料品・日用品／店舗のマニュアル用に準備してあります（`seed:escala`の店舗は`mercado`を使えます）。

---

## 7. この業種に足りないもの（全業種、優先度順）

優先度1は、業種の運営を妨げるか、必須の管理がないもの。2は、リスクを伴う手作業になるもの。3は改善です。

| 優先度 | 足りないもの | 業種 | なぜ重要か |
|---|---|---|---|
| 1 | **ロットの前方トレーサビリティ**（ロットがどの顧客、オーダー、出荷に出たか）を1つの照会で、エクスポート可能に | 薬局、病院、食品、化粧品、飲料、農業資材 | 回収には数時間で答える必要がある。いまは在庫移動記録とオーダーから組み立てている |
| 1 | **複数の箱からなる1点**（入庫、保管、ピッキング、出荷をセット全体で行う） | 家具、家電、大型の自動車部品 | これがないと不完全なセットが出荷される |
| 1 | 危険物クラス以外の**混ぜないファミリー**（ウェットとドライ、食品と化学品、生ものと加熱済み） | 食料品・日用品、冷蔵・冷凍、ペット、農業資材、混合店舗 | NOM-251が求める。いまは棚入れゾーンを分けることでしか実現できない（「reglas」ブロック） |
| 2 | **GS1-128ラベルの中の重量**（AI 310n。ロット、期限、シリアル番号、数量、SSCCはすでに読める） | 冷蔵・冷凍、食品、3PL | これがないと、可変重量のケースの実重量を手入力することになる |
| 2 | 規制医薬品の管理台帳（様式つきのレポート）と、規制医薬品を販売するための顧客の確認 | 薬局、病院 | 特別な衛生管理 |
| 2 | 庫室の温度の連続記録と、冷気の外にいた時間 | 冷蔵・冷凍、薬局 | いまは入庫時に測るだけ |
| 2 | 顧客ごとの残高つきのリターナブル容器 | 飲料、ガス、ドラム缶の化学品 | 失われるお金である |
| 2 | ゾーンと危険物クラスごとの最大数量 | 化学品、農業資材 | NOM-005-STPSがエリアごとの最大値を求める |
| 2 | サイズのマトリクスの親としてのスタイル（サイズ展開を一度に登録、スタイルごとの在庫）とハンガー掛けの衣類 | ファッション | 何千ものSKUの登録と照会 |
| 2 | 部品番号のスーパーセッション（古い番号が新しい番号になる） | 自動車部品 | いまはオーダーごとの代替品としてだけ |
| 2 | 台貫による出荷と単位間の変動する入数（トンから本数へ） | 建材、穀物 | 重量で販売する |
| 2 | 請求での月額の最低料金と段階料金 | 3PL | 実際の契約 |
| 3 | 段単位のピッキング | 飲料、食料品・日用品 | 生産性 |
| 3 | ロケーションごとの権限（高額品のケージ） | 電子機器、薬局 | いまはゾーンとブロックで |
| 3 | 顧客先での委託在庫（顧客が売ったもの） | 書籍、病院 | 販売システムの範囲。WMSは報告を受け取ることはできる |
| 3 | ロットの属性（発芽率、分析） | 農業資材、化学品 | いまは品目の属性しかない |
| 3 | 建材、家具、飲料、食料品・日用品、3PL、化学品の`seed:nicho`のシナリオ | すべて | 商品はすでにカタログにある。その1日を組み立てる作業が残っている |

---

## 8. このウェーブのほかのブロックが統合されたときの設定とルール

シナリオはベースのブランチにあるものだけを使っています。統合するときは：

- **「reglas」（ファミリー、グループ、隔離）。** デモのクラスを、隔離を持つファミリーに変えます。薬局（医薬品 > コールドチェーン、規制医薬品。医療機器）、冷蔵・冷凍（冷蔵品 > 乳製品、食肉。冷凍品。生ものと加熱済みを隔離）、自動車部品（小物部品、タイヤ、バッテリー、下取り部品。バッテリーは添加剤とエアゾールと非両立）、ファッション（靴、衣類）。食料品・日用品とペットには、食品／清掃用品／農薬の隔離を加えます。
- **「lpn」（コンテナと荷姿）。** 冷蔵・冷凍と薬局では、LPNとケースごとのサブLPNを持つパレットで入庫します。食料品・日用品と飲料では、ルートごとの混載パレット。家具では、1点の箱をセットのサブLPNとして扱います。そのブロックの商品例のカタログがこれらと重複しないか確認してください（ここのものは業種ごとで、SKUは業種の接頭辞で始まります）。
- **「motor」（独自ルール）。** マニュアル用の業種ごとのルール例：「規制医薬品は有効な許可を持つ顧客にだけピッキングする」（薬局）、「トラックが4 °Cを超えて着いたら、入庫全体を隔離へ」（冷蔵・冷凍）、「1点のオーダーは箱ECO-ZAPへ」（ファッション）、「製造から6か月を超えたバッテリーは充電せずに販売しない」（自動車部品）。
- **「admin」（レポート、ロール、項目）。** ロール「衛生責任者」（隔離の解除、ロットの保留と解除）。マスターの項目「衛生登録番号」「メーカーの部品番号」「スタイル」「シーズン」「国連番号」。ロットのトレーサビリティと規制医薬品のレポート。

---

## 9. このブロックのギャップ分析表（このブランチの前と後）

| プロセスまたは例外 | 変更前 | 変更後 | 根拠 |
|---|---|---|---|
| 業種ごとのナレッジベース（19業種） | 未対応 | 対応済み | このドキュメント |
| 出典つきの実在の商品（8業種、85品） | 未対応（デモは架空の商品を使っていた） | 対応済み | `src/demo/nichos/productos.ts`、テスト「cada producto cita su fuente...」 |
| 隔離、コールドチェーン、規制医薬品、回収を含む薬局のシナリオ | 一部対応（例外のないデモFAR） | 対応済み | `seed:nicho farmacia`、テスト「farmacia > un día...」 |
| 温度、判定、ファミリーごとの最低残存期限を含むコールドチェーンのシナリオ | 一部対応 | 対応済み | `seed:nicho frio`、テスト「cadena fría > un día...」 |
| サイズのマトリクス、1点ずつの梱包、RMAを含むファッション／ECのシナリオ | 一部対応 | 対応済み | `seed:nicho moda`、テスト「moda y e-commerce > un día...」 |
| 危険物、欠品、下取り部品を含む自動車部品のシナリオ | 一部対応 | 対応済み | `seed:nicho refacciones`、テスト「refacciones > un día...」 |
| 棚入れ：1品目だけの区画で2つの明細がぶつからない | 未対応（確定時に失敗していた） | 対応済み | `src/core/putaway.ts`、テスト「acomodo: un hueco que espera su tarima...」 |
| 箱のマスターに実際のパレット（GMAとユーロ） | 未対応 | 対応済み | `src/demo/nichos/comun.ts`の`catalogoTarimas` |
| 架空のブランドを持つ業種ごとのテーマ | 未対応 | 対応済み | プリセットbotica、glaciar、pasarela、taller、obra、mercado、コントラストのテスト |
| 建材、家具、飲料、食料品・日用品、3PL、化学品のシナリオ | 未対応 | 未対応 | 7章を参照 |

---

## 10. 未対応の事項（正直に）

- 電子機器は10品ではなく6品です。メーカーの資料（Lenovo PSREF、Samsung）は箱ではなく機器の寸法を示しており、限られた時間の中で、アクセサリーの包装寸法を載せた公開資料は見つかりませんでした。
- 食料品・日用品、薬局、ファッションの商品は、メキシコの公開資料に箱の寸法や総重量がほとんどありません。作り出す代わりに空欄にしました。シナリオが動くのは、それらのロケーションが容積で制限しないからです。寸法がそろったマニュアルのスクリーンショットには、家具（IKEAは梱包ごとに公開）、バッテリー、建材、電子機器が向いています。
- 規制は公式の公開資料と検査ガイドから要約しました。すべての規格を全文で確認したわけではありません（たとえばNOM-059、NOM-241、FEUMの補遺は全文が自由に閲覧できません）。どの記述も法的な助言ではありません。
- 病院、化学品、書籍、農業資材、ペット、化粧品のページは、シナリオのある4つの業種より少ない資料にもとづいています。対応状況にもそう表示しています（テストしていないところは「一部対応」）。
- シナリオは1日分です。数週間のシナリオ（シーズン、自然に来る期限、カレンダーによるABC棚卸）はまだありません。

## 11. プロジェクトのオーナーが判断すること

1. デモとマニュアルの商品に実在のブランドを残しますか（ブランドと規格は公開情報で、バーコードは実際のものではありません）？ 代案：同じ内容で一般的なブランドにする（「Acumulador 24F AGM 12 V 70 Ah」）。
2. テーマの架空のブランド（Botica Alameda、Cumbre Fría、Paso Firme、El Pistón、La Cimbra、La Milpa）はこのままにしますか？ 一般的なものですが、公開する前にIMPIで調べるのが望ましいです。
3. 次のシナリオの順序：提案は食料品・日用品／混合店舗（`mercado`を使う）、家具（「複数の箱からなる1点」ができたら）、建材。
4. 7章のギャップの優先度：提案は、ロットのトレーサビリティを先に（6つの業種に関わる）、次に複数の箱からなる1点。GS1-128の読み取りはすでにあり、足りないのは重量だけ。

---

## 12. 参照した公開資料

プロセスを理解し、商品のデータを取るためだけに使いました。設計と文章は独自のものです。

規制と公式ガイド
1. NOM-251-SSA1-2009、食品の加工工程における衛生規範（温度、先入れ先出し、入庫時の拒否、化学品の分離）： https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. COFEPRIS、保健用品の流通・販売施設向け衛生指令（2022）： https://www.gob.mx/cms/uploads/attachment/file/856687/Alta_Directiva_Sanitaria_para_establecimientos_dedicados_a_distribucion_y_comercializacion_de_insumos_para_salud.pdf
3. COFEPRIS、医薬品流通倉庫の検査様式： https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf
4. NOM-005-STPS-1998、危険化学物質の取り扱い、輸送、保管： https://www.gob.mx/cms/uploads/attachment/file/680152/NOM-005-STPS-1998.pdf
5. NOM-018-STPS-2015（規格カタログのページ）： https://platiica.economia.gob.mx/normalizacion/nom-018-stps-2015/
6. プエブラ州保健局、農薬、植物用栄養剤、有毒物質を販売する施設向けガイド： https://ss.puebla.gob.mx/images/areas/dpris/Guias/BSYP/002%20Establecimientos%20que%20Comercializan%20Plaguicidas%2C%20Nutrientes%20Vegetales%20y%20Sustancias%20T%C3%B3xicas.pdf
7. プエブラ州保健局、化粧品の販売・流通施設向けガイド： https://ss.puebla.gob.mx/images/areas/dpris/Guias/Bienesyservicios/012%20Para%20Establecimientos%20de%20Venta%20y%20Distribuci%C3%B3n%20de%20Cosm%C3%A9ticos.pdf
8. Invima、衛生警告368-2024、Electrolit パッションフルーツ味 ロットM24J477： https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf

業種ごとのプロセス
9. Mecalux、アメリカ型パレット（寸法と容量）とユーロパレット： https://www.mecalux.com/blog/american-pallet
10. Infios、WMSでのコールドチェーン管理： https://www.infios.com/en/knowledge-center/glossary/wms-cold-chain-management
11. NetSuite、衣類の保管（バリエーションのマトリクス、ハンガー掛けとたたみ、24.4%の返品）： https://www.netsuite.com/portal/resource/articles/inventory-management/apparel-warehousing.shtml
12. Cleverence、自動車部品の保管（引き出し、カンチレバー、下取り部品、A/B/Cの棚卸）： https://www.cleverence.com/articles/business-blogs/auto-parts-storage-3761/
13. Extensiv、3PLの請求（料金の種類とモデル）： https://www.extensiv.com/blog/warehouse-billing-complete-guide-to-3pl-invoicing-and-cost-management
14. DSV、クラス9のリチウム電池（UN 3480、3481、3090、3091）： https://www.dsv.com/en-gb/our-solutions/modes-of-transport/value-added-services/transporting-dangerous-goods/9-classes-of-dangerous-goods/class-9a-lithium-batteries
15. Flexport、家具とホームグッズの課題： https://www.flexport.com/blog/unique-fulfillment-challenges-for-home-goods-brands/
16. Swisslog、飲料の倉庫： https://www.swisslog.com/en-us/blog/2025/10/smart-technologies-beverage-warehousing
17. Coca-Cola México、リターナブルボトル（PETとガラスの再利用回数）： https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella
18. Publishers Weekly、書籍の返品のしくみ： https://www.publishersweekly.com/pw/by-topic/authors/pw-select/article/71886-returns-101-what-new-authors-need-to-know.html
19. Canon BPO、病院の定数管理： https://cbps.canon.com/blog/poor-par-level-management

商品のデータ：各商品の出典は4章のその行にあります（IKEA、Lenovo PSREF、Samsung、Flexiなどのメーカー、卸の資料、Home Depot México、Chedraui、Soriana、Walmart México、WeCare Pharmaなどのネットショップ、PLMの添付文書情報）。
