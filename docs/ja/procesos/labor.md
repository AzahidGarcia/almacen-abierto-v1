<!-- fuente: docs/procesos/labor.md 4c12623ede83 -->
# 作業管理：標準時間、実績、間接作業時間

[Español](../../procesos/labor.md) · [English](../../en/procesos/labor.md) · [简体中文](../../zh-CN/procesos/labor.md) · **日本語** · [Português](../../pt-BR/procesos/labor.md) · [Deutsch](../../de/procesos/labor.md)

ブロック：ヤード、バース、作業管理 · ブランチ：`bloque-patio` · コード：`apps/server/src/modules/labor.ts` · テスト：`apps/server/test/labor.test.ts`

## なぜ重要か

物流センターでは、人件費がいちばん大きなコストになるのが普通です。「1時間あたりの作業数」を数えるだけ（`view.productivity`がすでにしていたこと）では、人と人を比べられません。1つのロケーションから40点をピッキングするのと、5つのロケーションから2点ずつピッキングするのとでは、重みが違うからです。作業管理のシステムは**標準時間**、つまりその作業ならどれだけの時間で終わるべきかと比べます。こうすると、どの作業が割り当てられたかに関係なく、100 %が「期待どおりのペースで働いた」を意味するようになり、監督者は印象ではなくデータで指導や人員の配置換えができます。

## 役割

| 役割 | 何をするか | almacen-abiertoでは |
|---|---|---|
| エンジニアリング／継続的改善 | 作業の種類ごとに標準時間を決め、見直す | `labor.standard_set`、`labor.standard_archive`（監督者） |
| シフトの監督者 | 担当者・シフトごとの実績を確認し、グループの間接作業時間（打ち合わせ）を記録し、誤った入力を無効にする | `view.labor_performance`、`labor.indirect_log`、`labor.indirect_void` |
| 作業者／構内ドライバー | 作業を取る（自分の時間が始まる）、自分の間接作業時間を記録する | `task.claim`、`yard.move_claim`、`labor.indirect_start` / `stop` |

## プロセス一覧

### 1. 作業の種類ごとの標準時間
- 標準時間＝作業1件あたりの固定秒数＋1単位あたりの秒数＋訪れたロケーション1か所あたりの秒数で、倉庫と作業の種類（`putaway`、`pick`、`count`、`replenish`、`move`、`yard_move`、およびほかのモジュールが追加するもの）ごとに決めます。
- 変更しても履歴は書き換えません。以前の標準時間はアーカイブされ、新しいものはその時点から有効になります。各作業は、終了した時点で有効だった標準時間で評価します。
- 実務にあって未対応のバリエーション：ゾーン別、機器の種類別（フォークリフトかハンドリフトか）、数量の範囲別の標準時間、距離による移動時間。
- 例外：標準時間のない作業の種類（作業は数えるが達成率には加えず、「標準時間なし」として報告）、存在しない標準時間の削除。

### 2. 作業の実時間
- 開始＝担当者が作業を取ったとき（`task.claim`、`yard.move_claim`）。終了＝作業を終えたとき。
- 例外：
  - 取らずに確定した作業（開始なし）：同じ人が同じシフトで行った直前の作業から、上限つき（`labor.max_gap_minutes`）で時間を推定します。「推定」として報告します。
  - 直前の作業がない場合：作業は「時間なし」となり、達成率を水増ししないよう達成率には入れません。
  - 進めずに手放した作業：あとで取った人に時間が付かないよう、開始を消します。

### 3. シフト
- 倉庫ごとに現地時間の開始・終了時刻でシフトを決めます（`labor.shifts`）。シフトは日付をまたいでもよく、始まった日に数えます。
- 例外：どのシフトにも入らない作業は「シフトなし」にまとめます。

### 4. 間接作業時間
- 給与の対象だが作業を生まない時間：打ち合わせ、清掃、待機、研修、保守、休憩、その他（調整できる一覧`labor.indirect_reasons`）。
- 本人が開始して終了します。監督者があとから開始と終了を付けて記録することもできます。
- 例外：存在しない理由、同時に2つ開いている、記録が重なる、終了が開始より前または未来、別の人への入力（理由付きで無効にし、削除はしません）。

### 5. 担当者・シフト別の実績（監督者のビュー）
- 担当者、シフトの日付、シフトごとに：作業数、単位数、ロケーション数、獲得した分、実際の分、理由別の間接作業の分、未記録の分（最初の記録から最後の記録までのうち、作業でも間接作業でもない時間）、そして標準時間と時間がある作業についての**実績 %＝獲得 ÷ 実際**。
- 作業の種類別の内訳と、それぞれの達成率。
- `Labor`（作業管理）画面（`/labor`）：期間の指標、担当者・シフト別の表、すばやく追加できる標準時間、無効化できる間接作業時間、自分の間接作業時間を記録するボタン。

## 既存の機能との関係

`view.productivity`（analytics.ts）は`finished_at - started_at`を使って、作業1件あたりの平均分数と1時間あたりの作業数を出します。見直したところ、ほとんどの作業で`started_at`が`finished_at`と同じ瞬間に保存されていた（確定時に記録されていた）ため、平均がゼロになっていました。いまは`task.claim`が開始を記録するので、そのレポートも直りました。`view.productivity`はそのままにし、`view.labor_performance`が標準時間と比べる新しいビューです。

## 設定

| 設定 | 初期値 | レベル |
|---|---|---|
| `labor.shifts` | T1 06–14、T2 14–22、T3 22–06 | 組織、倉庫 |
| `labor.indirect_reasons` | junta、limpieza、espera、capacitacion、mantenimiento、descanso、otro | 組織、倉庫 |
| `labor.max_gap_minutes` | 30 | 組織、倉庫 |

## 参照した公開資料

1. Infios（用語集）、"Engineered labor standards"（時間研究による標準時間、動作への分解と余裕時間）： https://www.infios.com/en/knowledge-center/glossary/wms-engineered-labor-standards
2. Oracle E-Business Suite、Labor Management（取引時間・移動時間・手待ち時間を含む標準時間、標準時間のない取引はスコアから除外、実績と期待値の比較）： https://docs.oracle.com/cd/E26401_01/doc.122/e48830/T211976T457707.htm
3. Umbrex、"Labor Management and Productivity Optimization"（標準時間に対する実績、作業者の原因と構造的な原因の切り分け、シフトの開始・中間・終了時のルーティン）： https://umbrex.com/resources/warehouse-management-system-playbook/labor-management-and-productivity-optimization/
4. SAP Help、倉庫モニターのLabor Management（計画と実行の作業、直接作業と間接作業、間接作業のタスク、各自は自分のデータだけ、監督者は自分のグループのデータを見る）： https://help.sap.com/saphelp_ewm2007/helpdata/en/46/24f405795d4255e10000000a1553f6/content.htm
5. Oracle E-Business Suite、Yard Management（ヤードの移動も作業として測る）： https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm

これらはプロセスを理解するためだけに使いました。計算式と設計は独自のもので、コードの中で説明しています。

## ギャップ分析表

基準：コミット`4703d90`（ブランチ`bloque-patio`の出発点）。

| プロセス／例外 | 変更前 | 変更後 | 根拠 |
|---|---|---|---|
| 作業の種類と倉庫ごとの標準時間（固定＋単位＋ロケーション） | 未対応 | 対応済み | `labor.standard_set`、テスト「un cambio de estándar conserva el anterior…」 |
| 標準時間の履歴（各作業は終了時に有効だったもので評価） | 未対応 | 対応済み | 同じテスト＋ピッキングの標準時間2つでの計算 |
| 作業の種類と権限の検証 | 未対応 | 対応済み | テスト「valida el tipo de tarea y los permisos」 |
| 作業を取った時点での開始 | 一部対応（開始＝終了） | 対応済み | `task.claim`、テスト「tomar una tarea marca el inicio…」 |
| 進めずに手放すと開始を消す | 未対応 | 対応済み | 同じテスト |
| 開始のない作業：上限つきで推定 | 未対応 | 対応済み | テスト「calcula ganado contra real…」（推定2件） |
| 開始も直前の作業もない作業は水増ししない | 未対応 | 対応済み | テスト「una tarea sin inicio ni actividad anterior…」 |
| 標準時間のない作業は別に報告 | 未対応 | 対応済み | テスト「calcula ganado contra real…」 |
| 設定できるシフト、夜勤 | 未対応 | 対応済み | `shiftOf`のテストと「los turnos se configuran por almacén」 |
| 担当者・シフト別の実績（%） | 未対応（1時間あたりの作業数のみ） | 対応済み | `view.labor_performance`、時間をシミュレーションしたテスト |
| 作業の種類別の内訳 | 一部対応 | 対応済み | 同じテスト（`byKind`） |
| 未記録の時間 | 未対応 | 対応済み | 同じテスト（10分） |
| 理由付きの間接作業時間（開始／終了） | 未対応 | 対応済み | テスト「se abre y se cierra con motivo válido…」 |
| 無効な理由／同時に2つ開く | 未対応 | 対応済み | 同じテスト |
| 監督者による重ならない記録 | 未対応 | 対応済み | テスト「el supervisor registra tiempo pasado…」 |
| 誤った入力の無効化（削除しない） | 未対応 | 対応済み | 同じテスト |
| 構内ドライバーの移動も作業として数える | 未対応 | 対応済み | `view.labor_performance`の`yard_move`（コードでは対応済み。作業管理のテストは現場の作業を使う） |
| 作業者はほかの人の実績を見られない | 該当なし | 対応済み | テスト「el operador no ve el rendimiento…」 |
| 各自は自分の実績だけを見る | 未対応 | 対応済み | `view.my_labor`、テスト「el operador no ve el rendimiento de los demás, solo el suyo」 |
| 監督者用のビュー | 未対応 | 対応済み | `apps/web/src/pages/Labor.tsx`、ルート`/labor`、e2e `pantallas.spec.ts` |

## 未対応（正直に）

- **出退勤の記録（タイムレコーダー）**：「未記録の時間」はシフトの最初の記録から最後の記録までで測っており、給与の対象時間とは比べていません。出退勤があれば、実際の稼働率（直接作業時間 ÷ 給与の対象時間）を測れます。
- **より細かい標準時間**：ゾーン別、機器別、数量の範囲別、移動距離別（ロケーションの座標が必要）、明示的な余裕時間（PF&D）。
- **評価とインセンティブのボード**：レベル（優秀、標準、遅い）も成果報酬もありません。各企業が決めることで、労務上の影響もあります。
- **作業と重なる間接作業時間**：間接作業を開いたまま作業を確定すると、両方が数えられます。警告するか、自動で閉じる必要があります。
- **人員計画**（未処理の作業と標準時間から、明日は何人必要か）。
- 数か月分の履歴での計算の**性能テスト**：いまは期間ごとにメモリ上で計算しています。長い期間には日次の集計テーブルがあるとよいでしょう。
