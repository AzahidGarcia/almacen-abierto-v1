<!-- fuente: docs/procesos/reglas-propias.md dbd20e097089 -->
# 独自ルール：調査、ギャップ、現状

[Español](../../procesos/reglas-propias.md) · [English](../../en/procesos/reglas-propias.md) · [简体中文](../../zh-CN/procesos/reglas-propias.md) · **日本語** · [Português](../../pt-BR/procesos/reglas-propias.md) · [Deutsch](../../de/procesos/reglas-propias.md)

ブロック：独自ルールのエンジン。プロジェクトのオーナーは、あらかじめ用意されたルールに加えて、システムが「独自ルールに合わせられる柔軟なものであること」を、マニュアルでの説明つきで求めました。もともとの商用WMSへの不満は、画面やコマンドのカスタマイズがフローを壊すことでした。そのため設計は、**強力でありながらシステムを壊せない**ルールを目指しています。閉じたカタログの宣言的な言語、ライフサイクルで必須にしたシミュレーション、1ステップで戻せるバージョン、ルールでは無効にできない保護です。

ブランチ：`ola2-motor`。テスト：`apps/server/test/reglas-propias.test.ts`（28件）。エンジン：`apps/server/src/core/custom-rules.ts`。言語とカタログ：`core/custom-rules-schema.ts`。テンプレート：`core/custom-rule-templates.ts`。コマンド：`modules/rules.ts`。画面：`apps/web/src/pages/Reglas.tsx`。マニュアル：`docs/manual-reglas-propias.md`。

このドキュメントは、ロケーション、入荷、ピッキングの調査を繰り返さず、それを土台にしています（`location-rules.ts`のコアのルール、`putaway.ts`/`putaway-rules.ts`の棚入れ、`outbound-core.ts`の引当）。

---

## 1. プロセス一覧

### 1.1 独自ルールを定義する

**内容。** システムに用意されていない倉庫のポリシーで、次のデータを組み合わせるもの：商品（クラスとその親、ファミリー、グループ、独自属性、温度、危険物、規制品、重量）、ロット（期限、残り日数）、ロケーション（ゾーン、用途、物理的な種類、通路、段、中身、同じラックの上と下にあるもの）、荷主、顧客、オーダー、数量、時刻と曜日、実行する人。

**担当。** 倉庫長や品質管理の責任者が依頼し、システム管理者（または導入担当）が設定し、監督者が参照します。

**現場で見られるバリエーション**（フローのどこで効かせるべきかでまとめています。場所を間違えたルールは、守られないか、邪魔になるからです）：
- *保管時の隔離と適合*：化学品は食品の上にも隣にも決して置かない（有害物質の保管に関する衛生規制）。湿ったものと乾いたものを分ける。アレルゲンを分ける。壊れ物は床に置かない。区画を共有しない荷主。ピッキング面ごとの異なるSKUの最大数。
- *システム指示の棚入れ*：重いものは下に（人間工学）、速く動くものはバースの近くに、特定の品目は上の段を除外、ある荷主にはあるゾーンを優先。
- *ローテーションと引当*：特定の顧客には納品時の最低残存期限つきのFEFO（チェーン店との契約上の要件：ロットはN日以上残して届けること）、保管在庫よりピッキングロケーションを優先、あるゾーンを除外。
- *プロセスの検証*：冷蔵品の入庫時に温度を必須に、規制品のピッキング時に二重確認、大きな在庫調整や時間外の在庫調整には承認、ある顧客には梱包時に必須のデータ。
- *作業の割り当て*：急ぎの顧客の優先度を上げる、規制品の作業はあるロールだけ、作業を作業ゾーンに送る。

**設定するもの。** フックポイント、条件（すべて／いずれか／否定、入れ子可能）、フックポイントごとの閉じたカタログからのアクション、適用範囲（組織、倉庫、荷主、ゾーン）、優先度、ルールが失敗したときの動作（無視または停止）。

**例外。**
- 存在しない項目、つづりの誤った項目、そのフックポイントにない項目。型に合わない演算子。形の違う値（日付、リスト、数値）。別のフックポイントのアクション。存在しない項目を含むメッセージ：保存時に、問題の一覧をスペイン語で示して拒否します。
- （誤りや悪用による）巨大なルールや深い入れ子：上限は16 KB、6階層、条件60個、アクション10個。
- コードや正規表現（`regex`、関数）を入れようとする：言語にそれらはなく、厳格なスキーマが拒否します。
- 自分の範囲を超える適用範囲（1つの倉庫だけを担当する人が組織全体のルールを作ろうとする）：拒否します。

### 1.2 有効にする前のテストとシミュレーション

**内容。** ルールが現場で効く前に、誰に影響するかを知ること。

**担当。** 設定する人と承認する人。

**バリエーション。** 手で書いたケース（項目の値）。フックポイントに応じた実データのサンプル：ロケーションへの最近の在庫移動記録、そのプロセスの最近のコマンド、最近の入庫（ルールありとなしの棚入れの提案）、未処理のオーダー（ルールありとなしの引当）、未完了の作業（付けることになる優先度、ロール、ゾーン）。さらに*テスト中*の状態：ルールは実際の業務で動きますが、何をしたかを警告するだけで、それをルールの記録に残します。

**例外。**
- 引当が在庫を確保しても、シミュレーションは何も書き込んではいけません。すべて、元に戻す*セーブポイント*の中で動きます（`wave.preview`と同じ）。前後の引当とイベントの数を数えてテストしています。
- サンプルデータはロケーションの*現在の*中身を使います（履歴ではありません）。結果のメモにそう書きます。
- ブロックするはずのテスト中のルールは作業を止めません。警告するだけです。

### 1.3 有効化、一時停止、アーカイブ

**内容。** ライフサイクル：下書き → テスト中 → 有効 → 一時停止中 → アーカイブ済み（アーカイブ済みから下書きへも）。

**担当。** 管理者。ブロック、承認の要求、データの要求をするルールの有効化は、別の人が承認します（`rules.activation_requires_approval`で調整可能）。

**例外。**
- 無効な遷移（アーカイブ済み → 有効）：メッセージを示して拒否します。
- 有効にする人は、自分の申請を承認できません。
- 緊急時：`rules.enabled = false`で、1つずつ触れずに組織の独自ルールをすべてオフにします。

### 1.4 現場でルールとともに作業する

**内容。** ルールが適用されたときに作業者が目にするもの。

**バリエーションと例外。**
- *ブロック*：ルールのコードつきのわかりやすいメッセージ（「…（regla SEG-QUIM）」）。外部連携向けの安定したエラーコード`rule_blocked`。
- *警告*：作業は続きます。コマンドの結果に`ruleWarnings`が含まれ、画面は警告として表示します。
- *データの要求*（`rule_needs_data`）：RFターミナルがデータを求めて再送します。APIでは`ruleData`を付けて再送します。データが一致しない（2回目のスキャンの間違い）：再スキャンを求めてブロックします。
- *承認の要求*（`rule_needs_approval`）：承認画面にコマンド全体の申請が作られます。承認されると、依頼どおりに（追加データつきで）実行されます。試し実行（*dry run*）では申請は作られず、警告します。
- *棚卸、訂正、無効化*：どの独自ルールもこれらをブロックしません（現実を記録することと人為的ミスを取り消すことは、常にできなければなりません）。
- ルールがすべてを除外したために*場所のない棚入れの提案*：ルールに反するロケーションは提案しません。コアのオーバーフローが適用されます。

### 1.5 ルールを変更し、バージョンに戻す

**内容。** 変更のたびに、メモと作成者つきの変更できない新しいバージョンを保存します。「このバージョンに戻す」は、選んだものと同じ新しいバージョンを作ります。

**例外。** ブロックする有効なルールを編集するには、有効化と同じ承認が必要です。バージョンは編集も削除もできません（データベースが阻止します）。

### 1.6 失敗するルール

**内容。** 評価時のエラー（エラーのあるコードのルール、時間切れ、コードが返した無効なアクション）。

**例外。** 理由とともにルールの記録に残ります。設定に応じて無視する（作業は続く）か、「評価できませんでした…確認を依頼してください」で停止します。フックポイントごとの最大時間：`rules.eval_budget_ms`。

### 1.7 コードによるルール（プログラマー向け）

**内容。** 言語では足りないもの（数える、合計する、項目どうしを比べる）のためのものです。ローカル層で`registerCodeRule`により登録し、同じフックポイント、アクション、保護を使います。実例：ピッキングロケーションごとに異なるSKUは最大2つ（`src/local/ejemplo-regla.ts`）。

---

## 2. 参照した公開資料

プロセスとリスクを理解するためだけに使い、何もコピーしていません。

1. Oracle Warehouse Management、*Rules Engine*（公開の導入ガイド）：ルールの種類（棚入れ、ピッキング、作業の種類、ラベル）、制約、並び順の基準、戦略、重みまたは優先度、実際の量でテストするという推奨。 https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210921.htm
2. Washington Administrative Code 246-215-07200（食品規則）：有害物質は食品から分け、食品の**上には保管しない**。テンプレート「食品の上の化学品」の根拠。 https://lawfilesext.leg.wa.gov/law/WAC/WAC%20246%20%20TITLE/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-07200.htm
3. Racklify、*How to check minimum remaining shelf life at retail delivery*：買い手の要件としての納品時の最低残存期限（例「入庫時に90日」）と、余裕のあるロットの選択。「FEFOと最低日数つきの顧客」の根拠。 https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
4. Minnesota Board of Pharmacy、医薬品のピッキングと補充時のバーコードスキャンに関するガイド（2か所以上でのスキャン、高リスク品の独立した二重確認）。「規制医薬品は2回スキャン」の根拠。 https://mn.gov/boards/assets/Guidance%20Concerning%20the%20Use%20of%20Medication%20Bar%20Code%20Scanning%20During%20Stocking%20of%20Automated%20Drug%20Distribution%20Systems%20in%20Hospitals_tcm21-308316.pdf
5. *A JSON DSL doesn't make your rules no-code*（DEV Community）：JSONのルール言語には、スキーマ、カタログに対する項目の検証、閉じた演算子の評価器（決して`eval`ではない）、バージョン、権限、テスト済みの戻し方が必要。保存時の検証の指針にしました。 https://dev.to/snehasishkonger/a-json-dsl-doesnt-make-your-rules-no-code-it-just-moves-the-code-into-json-1fb5
6. json-logic-engine（GitHub）：閉じた演算子を持つJSONの論理ルールの参考。形式ではなく考え方を取り入れました。 https://github.com/json-logic/json-logic-engine
7. SCMR、*Can AI help simplify put-away rule configuration in WMS?*：棚入れルールの設定は導入で最もコストのかかる部分の1つ。 https://www.scmr.com/article/can-ai-help-simplify-put-away-rule-configuration-in-wms/Artificial_Intelligence

---

## 3. ギャップ分析表

「変更前」はベースのブランチ（`fase-9`、28560e6）。根拠：別に記したものを除き`test/reglas-propias.test.ts`のテスト。

| プロセス／例外 | 変更前 | 変更後 | 根拠 |
|---|---|---|---|
| プログラミングなしのルール（閉じたカタログのJSON） | 未対応 | 対応済み | `rule.create`、「rechaza campos que no existen…」 |
| スペイン語のメッセージによる保存時の検証 | 未対応 | 対応済み | 「el comando rule.create explica los problemas…」 |
| ユーザーのコードや正規表現なし。サイズと入れ子の上限 | 未対応 | 対応済み | 「rechaza código, expresiones y reglas demasiado grandes」 |
| フックポイント：ロケーションへの移動（ブロック／警告／承認／データ） | 未対応 | 対応済み | 「bloquea químico arriba de alimentos…」、「prioridad y conflictos」 |
| 条件としてのロケーションの中身と上下の段 | 未対応 | 対応済み | `location.contents.*`、`location.below/above.classes` |
| 親クラスも数える（ALIMの中のALIM-SEC） | 未対応 | 対応済み | 「húmedos y secos no comparten ubicación」 |
| フックポイント：棚入れの提案（優先／除外） | 未対応（ゾーンとABCの設定のみ） | 対応済み | 「lo pesado se sugiere abajo…」 |
| 棚入れは移動ルールがブロックするものを避ける | 未対応 | 対応済み | 同じテスト（NO-ESA） |
| ルールで場所がない：ルールに反するものは提案しない | 未対応 | 対応済み | 同じテスト（`toBeNull`） |
| フックポイント：顧客ごとの引当の順序（ローテーション、最低日数、優先／除外） | 一部対応（荷主／品目ごとの設定、顧客ごとではない） | 対応済み | 「cliente con FEFO y 60 días mínimos」 |
| フックポイント：入庫時の検証 | 未対応 | 対応済み | 「al recibir refrigerado exige la temperatura」 |
| フックポイント：在庫調整時の検証（承認） | 一部対応（コアの固定しきい値） | 対応済み | 「la regla propia pide aprobación aunque el núcleo no la pida」 |
| フックポイント：ピッキング（2回スキャン）、梱包（箱を閉じるときのデータ）、出荷（顧客によるブロック） | 未対応 | 対応済み | 「doble escaneo al surtir, dato al cerrar caja y bloqueo al embarcar」 |
| 追加データ／2回目のスキャンの要求。一致しないデータ | 未対応 | 対応済み | 「pide un dato extra (segundo escaneo)…」、「la API responde qué dato falta」 |
| ルールによる承認の要求と承認時の実行 | 未対応 | 対応済み | 「la regla propia pide aprobación…」 |
| フックポイント：作業の割り当て（優先度、ロール、ゾーン） | 未対応 | 対応済み | 「cambia la prioridad y reserva para un rol」 |
| task.next / task.claimが予約されたロールを守る | 未対応 | 対応済み | 同じテスト |
| 手で書いたケースでのシミュレーション | 未対応 | 対応済み | 「un caso escrito a mano y los últimos movimientos」 |
| 書き込みなしの実データ（在庫移動記録、コマンド、入庫、オーダー、作業）でのシミュレーション | 未対応 | 対応済み | 同じテストと「cliente con FEFO…」（引当を数える） |
| テスト中の状態（警告して記録するだけ） | 未対応 | 対応済み | 「en prueba solo advierte…」 |
| 変更できないバージョンと1ステップでの戻し | 未対応 | 対応済み | 「cada cambio es una versión…」 |
| ブロックするルールの有効化には承認が必要（調整可能） | 未対応 | 対応済み | 「activar una regla que bloquea pide aprobación…」 |
| 無効な遷移 | 未対応 | 対応済み | 「archivada no puede pasar a activa」 |
| 明示的な優先度、例外としての「許可」、最も厳しいものが勝つ | 未対応 | 対応済み | 「la de menor número va primero…」 |
| 失敗するルール：無視または停止 | 未対応 | 対応済み | 「una regla de código que falla…」 |
| 評価の最大時間 | 未対応 | 対応済み | 「respeta el tiempo máximo de evaluación」 |
| コードが返した無効なアクションは拒否 | 未対応 | 対応済み | 「lo que devuelve una regla de código pasa por el catálogo」 |
| 棚卸と訂正は決してブロックしない | 該当なし | 対応済み | 隔離のテストの`movement.correct` |
| 組織ごとの分離と作成者の範囲 | 一部対応（コア） | 対応済み | 「permisos, alcance y aislamiento por organización」 |
| 倉庫（と荷主、ゾーン）ごとの適用範囲 | 未対応 | 対応済み | 「una regla con alcance de almacén no toca otro almacén」 |
| 全体スイッチ | 未対応 | 対応済み | 「el interruptor general apaga todas las reglas」 |
| 何も削除しない（ルール、バージョン、記録） | 該当なし | 対応済み | `protect_table`＋トリガー、DELETE/UPDATEのテスト |
| ローカル層のTypeScriptのルール、例とテストつき | 一部対応（コマンドの`extend`のみ） | 対応済み | 「ejemplo: máximo 2 artículos distintos…」 |
| よく使うテンプレート | 未対応 | 対応済み（11） | 「todas las plantillas producen reglas válidas」 |
| 画面：一覧、ガイド付きエディター、詳細のJSON、シミュレーション、履歴、有効化／一時停止 | 未対応 | 対応済み | `apps/web/src/pages/Reglas.tsx`、ルート`/reglas` |
| RF：ルールのデータを求めて再送 | 未対応 | 対応済み（e2eテストなし） | `apps/web/src/rf/RfRunner.tsx` |
| 業種ごとの例つきのマニュアル | 未対応 | 対応済み（文章。スクリーンショットは未対応） | `docs/manual-reglas-propias.md` |

---

## 4. 設計の要点

- **言語。** `{ when?, then[] }`。葉は`{ field, op, value }`、グループは`all` / `any` / `not`。項目はカタログにあり、型と存在するフックポイントを持ちます。動的な項目は既知の接頭辞と単純な名前のものだけです（`item.attr.x`、`location.attr.x`、`input.x`、`data.x`）。演算子は閉じていて、評価は比較であり、決してコードではありません。
- **遅延評価の事実。** 各項目は、ルールが使う場合だけ、評価1回につき1度照会します。有効なルールはトランザクションごとに1度読みます。
- **組み合わせ。** 優先度の昇順。厳しさはブロック > 承認 > データ > 警告。`allow`は後続を打ち切ります。テスト中は警告だけです。
- **シミュレーション。** `AsyncLocalStorage`が候補のルールを呼び出しの中だけで追加または除外し（棚入れと引当用）、セーブポイントがすべてを元に戻します。シミュレーション中と読み取り専用のトランザクションでは記録を書きません。
- **承認。** 承認を求めるルールは`RuleApprovalNeeded`を投げます。バスが新しいトランザクションで申請を作り、`approval.decide`が`approvalId`（ルールはこれを通す）と`ruleData`を付けて実行します。

### 共有ファイルに追加した行（統合用）

- `core/inventory.ts`（`applyMovement`）、`assertDestinationAllows`のあと：`await applyLocationRules(ctx, { type, itemId, ownerId, lotId, qty, toLocationId, fromLocationId, status, warehouseId });`＋そのimport。
- `core/putaway.ts`（`suggestPutaway`、`firstAllowed`の1行目）：`rows = await rankPutawayCandidates(db, orgId, { warehouseId, itemId, ownerId, lotId, qty, status }, rows);`＋import。
- `core/putaway-rules.ts`（`searchZones`）：`const list = [...rows];`を`const list = await rankPutawayCandidates(db, null, { warehouseId, itemId, lotId, qty }, [...rows]);`に変更＋import。
- `modules/outbound-core.ts`（`allocateOrder`）、`const portions = …`の前：`candidates.splice(0, candidates.length, ...(await applyAllocationRules(ctx, { orderId, warehouseId, ownerId, itemId, qty }, candidates)));`＋import。
- `core/bus.ts`：`ExecuteOptions.ruleData`、`ctx.ruleData`。`runLayers`のあとに`applyTaskAssignRules(ctx)`と結果の`ruleWarnings`。`execute`では`RuleApprovalNeeded` → `requestRuleApproval`（新しいprivateメソッド）。
- `core/types.ts`：`CommandContext.ruleData?`。
- `http/app.ts`：`/api/commands/:name`の本文が`ruleData`を受け付ける（`sanitizeRuleData`でクリーニング）。
- `modules/security.ts`（`approval.decide`）：`impact`を読み、承認されたものを実行するときに`ruleData`を渡す。
- `modules/tasks.ts`（`task.next`）：任意の入力`workZone`と、`payload.requiredRole` / `payload.workZone`による絞り込み。
- `modules/index.ts`：`coreModules`の最後に`registerRules`。
- Web：`App.tsx`（ルート`/reglas`とメニュー項目）、`lib/api.ts`（`ruleData`）、`components/ui.tsx`（警告としての`ruleWarnings`）、`rf/RfRunner.tsx`（求められたデータの画面）、e2e `pantallas.spec.ts`。
- 移行`120_reglas_propias.sql`（テーブル`custom_rule`、`custom_rule_version`、`custom_rule_event`、インデックス`task_created`）。

---

## 5. 次の機会に残すこと（正直に）

- **ファミリーとグループ。** このウェーブの「ルール」ブロックがモデル化しているところです。ここでは`item.family`と`item.groups`が品目の属性`family`/`groups`を読みます。統合するときは、そのブロックが作るテーブルを読むのが望ましいです（`Facts.get`の変更）。
- 業種ごとの**マニュアルのスクリーンショット**：文章とJSONはありますが、画像がありません（デモに例のルールが入ったら`apps/e2e`で作成）。ここではPlaywrightを実行していません（ブラウザーがインストールされておらず、e2eのデータベースとポートは共有されているため）。
- **シミュレーションでの履歴の事実**：在庫移動記録の日付時点ではなく、ロケーションの現在の中身を使います。
- **項目の追加**：ロケーションの空き寸法、段ごとの合計重量、バースの予約時間帯、入庫時の運送会社、LPNとコンテナの種類。カタログと`Facts.get`に追加します。
- **ガイド付きエディター**は1階層だけです（「すべて」か「いずれか」）。入れ子は詳細モードで書きます。
- **プロセスごとのフック**：梱包と出荷の検証は汎用のフック（コマンドの入力）を使います。コンテナ（閉じたときの重量、箱の種類）と積み込み（ナンバープレート、封印）の固有の項目を公開する必要があります。
- **割り当て時の作業のロール**：`task.assign`はロールを確認し、`task.next`は絞り込みます。作業一覧と作業管理の画面に予約を反映する必要があります。
- **記録**：ブロックされた操作のイベントは、その操作と一緒に元に戻ります（コマンドの失敗の記録は、メッセージとルールのコードつきで残ります）。ルールごとのブロック数を数えたい場合は、トランザクションの外で書く必要があります。
