# コマンドとクエリのリファレンス

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（コマンドの登録、`apps/server/src/modules`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

モジュール（各コマンドを登録するファイル）ごとに1ページ。書き込みはすべて`POST /api/commands/{nombre}`のコマンド、読み取りはすべて`POST /api/queries/{nombre}`のクエリです。
すべてに共通のエラー：`400` 入力が無効（メッセージにどの項目かが出ます）、`401` セッションなし、`403` 権限なし、または範囲外、`409` 現在の状態と競合。`Idempotency-Key` を送ると再試行の重複を防げます。`dryRun: true` は保存せずに試し実行します。
表のサマリー：[MAPA.md](../../../MAPA.md)。API全体：[openapi.json](../../../openapi.json)。

| モジュール | ファイル | コマンド | 照会 |
|---|---|---|---|
| [アクセシビリティ](accessibility.md) | `modules/accessibility.ts` | 1 | 1 |
| [管理：項目、ロール、レポート](admin.md) | `modules/admin.ts` | 5 | 5 |
| [ai-registro](ai-registro.md) | `modules/ai-registro.ts` | 2 | 2 |
| [分析と指標](analytics.md) | `modules/analytics.ts` | 0 | 5 |
| [3PL請求](billing.md) | `modules/billing.ts` | 2 | 1 |
| [command-designs](command-designs.md) | `modules/command-designs.ts` | 7 | 3 |
| [コンテナ：LPN、箱、パレット](containers.md) | `modules/containers.ts` | 11 | 4 |
| [棚卸](counts.md) | `modules/counts.ts` | 11 | 7 |
| [外部機器](devices.md) | `modules/devices.ts` | 13 | 6 |
| [environment](environment.md) | `modules/environment.ts` | 0 | 2 |
| [flows](flows.md) | `modules/flows.ts` | 5 | 5 |
| [idioma](idioma.md) | `modules/idioma.ts` | 2 | 0 |
| [一括取り込み（ExcelとCSV）](imports.md) | `modules/imports.ts` | 5 | 5 |
| [入庫：入荷予定と受け入れ](inbound.md) | `modules/inbound.ts` | 14 | 7 |
| [棚入れ](inbound-putaway.md) | `modules/inbound-putaway.ts` | 5 | 1 |
| [入庫時の品質管理](inbound-quality.md) | `modules/inbound-quality.ts` | 2 | 1 |
| [外部連携、EDI、webhook](integrations.md) | `modules/integrations.ts` | 8 | 7 |
| [在庫](inventory.md) | `modules/inventory.ts` | 6 | 3 |
| [在庫管理：保留、調整、在庫移管](inventory-control.md) | `modules/inventory-control.ts` | 9 | 4 |
| [作業管理](labor.md) | `modules/labor.ts` | 6 | 4 |
| [トラック積み込み](loads.md) | `modules/loads.ts` | 15 | 3 |
| [location-safety](location-safety.md) | `modules/location-safety.ts` | 3 | 2 |
| [ロケーション](locations.md) | `modules/locations.ts` | 9 | 6 |
| [observabilidad](observabilidad.md) | `modules/observabilidad.ts` | 1 | 2 |
| [出荷：出荷オーダーとウェーブ](outbound.md) | `modules/outbound.ts` | 14 | 4 |
| [梱包と出荷](packing.md) | `modules/packing.ts` | 9 | 3 |
| [ヤード](patio.md) | `modules/patio.ts` | 20 | 6 |
| [ピッキング](picking.md) | `modules/picking.ts` | 12 | 3 |
| [processes](processes.md) | `modules/processes.ts` | 4 | 2 |
| [保管ルール](reglas.md) | `modules/reglas.ts` | 21 | 10 |
| [補充](replenish.md) | `modules/replenish.ts` | 5 | 1 |
| [保存したレポート](reports.md) | `modules/reports.ts` | 2 | 3 |
| [返品とRTV](returns.md) | `modules/returns.ts` | 14 | 5 |
| [独自ルール](rules.md) | `modules/rules.ts` | 6 | 4 |
| [セキュリティ：ユーザー、ロール、キー、承認](security.md) | `modules/security.ts` | 14 | 8 |
| [基本設定：倉庫、品目、設定](setup.md) | `modules/setup.ts` | 19 | 9 |
| [現場の作業](tasks.md) | `modules/tasks.ts` | 5 | 2 |
| [在庫移管](transfers.md) | `modules/transfers.ts` | 6 | 2 |
| [画面とRFハンディ](ui.md) | `modules/ui.ts` | 0 | 3 |
| [キットと流通加工](vas.md) | `modules/vas.ts` | 12 | 4 |
| [カスタムビュー](view-prefs.md) | `modules/view-prefs.ts` | 2 | 1 |
| [バースと予約](yard.md) | `modules/yard.ts` | 3 | 2 |
