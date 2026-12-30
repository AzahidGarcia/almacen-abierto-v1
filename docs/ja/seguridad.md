<!-- fuente: docs/seguridad.md 3ae11f3d552b -->
# almacen-abiertoのセキュリティ

[Español](../seguridad.md) · [English](../en/seguridad.md) · [简体中文](../zh-CN/seguridad.md) · **日本語** · [Português](../pt-BR/seguridad.md) · [Deutsch](../de/seguridad.md)

セキュリティはプロジェクトのフェーズではありません。各モジュールはそれぞれの対策で
守りを固め、CIは重大度が高い（high）または致命的（critical）な検出がある変更を`main`に統合させません。

## 脅威モデル

| 脅威 | 例 | 対策 | 実装箇所 |
| --- | --- | --- | --- |
| アカウントの乗っ取り | パスワードが漏れた管理者が倉庫を空にしようとする | アプリに`DELETE`なし、2人による承認、MFA、連続操作での凍結 | `001_core.sql`、`core/bus.ts`、`modules/security.ts` |
| 権限昇格 | 作業者が監督者のコマンドを直接呼ぶ | バスでのコマンドごとの権限と倉庫／荷主ごとの範囲。誰も自分が持つ以上の権限は与えられない | `core/authz.ts`、`core/bus.ts` |
| 偽の、または繰り返された外部からの指示 | 誰かがオーダーを再送したり、でっち上げたりする | コネクターごとのHMAC署名、`message_id`による冪等性、最小権限のキー | `integrations/`（フェーズ6） |
| インジェクション | インポートやEDIに紛れたSQLやスクリプト | 常にパラメーター化したクエリ、スキーマの検証、厳格なCSP | `postgres.js`、`zod`、`http/security.ts` |
| 履歴の改ざん | 在庫調整の痕跡を消す | 変更不可の在庫移動記録の台帳、チェーンで封印された監査ログ | `001_core.sql`、`core/audit.ts` |
| ランサムウェアやサーバーの喪失 | プロバイダーの障害、暗号化されたディスク | Object Lockつきのストレージに公開鍵で暗号化したバックアップ、PITR、検証済みの復元 | `scripts/respaldo-externo.sh`、`docker-compose.pitr.yml`、`docs/OPERACION.md`、CIのジョブ`respaldo`、`respaldo-externo`、`pitr` |
| シークレットの露出 | リポジトリやログに置かれたキー | 環境変数のみ、CIでgitleaksによるスキャン、パスワードは監査ログに一切入らない | `.env.example`、CI |
| 脆弱な依存関係 | 乗っ取られたnpmパッケージ | lockfileで固定した正確なバージョン、CIで`pnpm audit`、最小限の依存関係、CycloneDXのSBOM | `.npmrc`、CI（ジョブ`security`と`sbom`） |
| AIの悪用 | 書き込みをさせようとするプロンプト | AIは既定でオフ、コマンドは提案のみ、読み取りは読み取り専用 | `modules/ai.ts`（フェーズ7） |
| 総当たり攻撃 | パスワードの推測 | scrypt、5回の失敗でロック、IPごとの制限、汎用のメッセージ | `http/app.ts` |
| CSRF／クリックジャッキング | 外部のサイトがcookieを使って操作を起動する | cookie `SameSite=Strict` + ヘッダー`x-almacen-csrf`、`frame-ancestors 'none'` | `http/app.ts` |

## 攻撃者が侵入したら：アクセスのレベルごとに何が止めるか

オーナーからの問い：「多くの倉庫が人質に取られ、自社のサーバーで動かしていても
情報を消されたことさえある。このシステムはどう守るのか」。短い答え：層で守ります。
攻撃者がアクセスのレベルを1つ得るたびに別の防御にぶつかり、最後の防御（サーバーの外にある、
暗号化された削除できないバックアップ）は、攻撃者がrootでも持ちこたえます。

列：**今止めているもの**（それを証明するファイルつき）、**足りないもの**
（飾らずに書きます）、**ウェーブ4**（今回追加したもの）。

| 攻撃者 | 今止めているもの | 足りないもの | ウェーブ4 |
| --- | --- | --- | --- |
| **ユーザーの認証情報を持つ**（盗まれた作業者や監督者） | コマンドごとの権限と、倉庫と荷主ごとの範囲（`core/authz.ts`、`core/bus.ts`）。破壊的な操作には別の人の承認が必要。破壊的な操作を連続で行うと凍結（`core/bus.ts` › `checkDestructiveRate`）。パスワードを5回間違えるとロック、IPごとの制限（`http/app.ts`、`http/security.ts`）。何も削除されない（トリガー`no_delete`/`no_truncate`、`001_core.sql`） | 盗まれたセッションは、期限切れになるか取り消されるまで有効なまま。「新しい端末」の確認はない | 異常な操作の検出：短時間に多くの在庫調整、アーカイブ、権限の変更、エクスポート、ログインの失敗があると、アラートとイベント`security.anomaly`を残す（`core/anomalias.ts`、`170_seguridad_ataques.sql`）。ログインの失敗とエクスポートは、すべて`wms.security_event`に残る |
| **アプリの管理者のアクセスを持つ** | `admin`にはMFAが必須（`http/app.ts` › `enforceMfa`）。誰も自分の依頼を承認できない。破壊的な操作の承認にはMFAでのログインが必要（`modules/security.ts` › `approval.decide`）。組織から管理者がいなくなることはない。ハッシュでチェーン化された監査ログ（`core/audit.ts`） | 管理者は2つ目のユーザーを作って、それで自分の依頼を承認できる。これは防げないが、**検出**する（権限変更のアラート） | `security.mfa_required_roles`は`"*"`を受け付ける。これは、`admin`という名前でなくても、すべての権限を持つ任意のロールを意味する（既定でこうなっている）。すでに動いているMFAを変えるには現在のコードが必要なので、盗まれたセッションでは置き換えられない。権限変更のアラート |
| **アプリの接続でデータベースにアクセスできる**（盗まれた`DATABASE_URL`やSQLインジェクション） | ロール`wms_app`には`DELETE`も`TRUNCATE`もなく、何のオーナーでもない。`DROP`も`ALTER`もできず、トリガーも無効にできない。組織ごとのRLS（`007_rls.sql`）。在庫移動記録と失敗の記録は変更不可。監査ログは封印を一度しか受け付けない | アプリが変更する必要のあるテーブル（たとえば残高）には`UPDATE`できる。これは防げないが、`check.js`（在庫移動記録と残高の照合）と監査ログで**検出**する | さらに、スキーマに対する`TRIGGER`、`REFERENCES`、`CREATE`も外した（`db/migrate.ts`）。`check.js`と`/api/doctor`が、スーパーユーザー、テーブルのオーナー、`BYPASSRLS`、`CREATEROLE`/`CREATEDB`、`CREATE`を確認する（`core/privilegios-db.ts`）。そのすべてを試すテスト（`test/seguridad-ataques.test.ts`） |
| **データベースのオーナーのユーザーを持つ**（`MIGRATION_DATABASE_URL`または`postgres`） | うっかりの`DELETE`はトリガーが止める。手で変更・削除された行は監査ログのチェーンが暴く（`verifyAudit`） | オーナーはトリガーを無効にしてすべてを書き換えられ、監査ログのチェーンの再計算さえできる（秘密鍵を使っていないため）。チェーンの先頭をサーバーの外に固定する仕組みが足りない | ポイントインタイムリカバリ（PITR）：ベースバックアップとアーカイブしたWALで、攻撃の1分前に戻れる（`scripts/restaurar-a-un-instante.sh`、ジョブ`pitr`） |
| **サーバーのrootを持つ** | サーバー内のものはrootには耐えられない。だから防御はサーバーの**外**にある | — | ageの**公開**鍵で暗号化したバックアップ（サーバーは復号できない）を、COMPLIANCEモードのObject LockつきのS3にアップロード。アカウントのキーを使っても期限前には削除できない（`scripts/respaldo-externo.sh`、サービス`backup-externo`、削除を試みてできないことを確かめるジョブ`respaldo-externo`） |
| **ディスクを暗号化するランサムウェア** | rootと同じ | 暗号化そのものの検出はアプリの役目ではない（ウイルス対策ソフトやサーバーの監視が行う） | `docs/OPERACION.md`の第8章に、手順を追った対応計画：隔離し、変更不可のバックアップから（またはPITRである時点に）クリーンなサーバーへ復元し、監査ログのチェーンと残高を検証する |
| **削除や改ざんをする内部の従業員** | 削除は存在せず、アーカイブになる。誤りはひもづけた逆向きの在庫移動記録で訂正する。大きな在庫調整には承認が必要。すべて、誰がいつ行ったかとともに監査ログに残る | 権限があれば、承認のしきい値を下回る小さな在庫調整をたくさん行える | 検出機能は、1件ごとの大きさに関係なく、組織全体の在庫調整とアーカイブを数えて通知する。大量のエクスポートも同様 |
| **偽の外部連携**（誰かがERPを装って出荷オーダーを送る） | コネクターごとのAPIキーは最小権限で、そのエンドポイントにひもづく。HMAC署名を定数時間で比較（`security/crypto.ts` › `safeEqual`）、5分の時間枠。`message_id`による冪等性。マッピングは破壊的なコマンドを指せない（`modules/integrations.ts`） | 署名（v1）はメッセージのIDを含まない。署名のバージョン2で含めるべき | リプレイ対策：一度使った署名は、別のIDでは受け付けない（一意インデックスつきの列`signature_sha256`） |
| **乗っ取られた依存関係** | 正確なバージョンを固定したlockfile、CIで`pnpm audit`、semgrep、gitleaks | Dockerイメージの署名と来歴 | CIの毎回の実行でCycloneDXのSBOM（アーティファクト`sbom-cyclonedx`）。これがあれば「乗っ取られたバージョンが入っているか」に数分で答えられる |

### 異常な操作の検出

ワーカーで毎分実行します。組織ごとに、時間枠
`security.anomaly_window_minutes`（既定は15分）の中で次を数えます。

| 設定（しきい値） | 既定値 | 数えるもの |
| --- | --- | --- |
| `security.anomaly_max_adjustments` | 40 | `inventory.adjust*`、`movement.correct`、`count.apply_variances` |
| `security.anomaly_max_archives` | 20 | `*.archive`または`*_archive`のすべてのコマンド |
| `security.anomaly_max_permission_changes` | 10 | ユーザー、ロール、範囲、APIキー、`setting.*` |
| `security.anomaly_max_exports` | 15 | レポートのエクスポート（Excel/CSV） |
| `security.anomaly_max_failed_logins` | 20 | ログインの失敗（パスワード、存在しないユーザー、ロック中、MFAの誤り） |

しきい値を超えると、**セキュリティ**にアラート（その操作を最も多く行った人つき）を作り、
outboxにイベント`security.anomaly`を出します。このイベントにWebhookを購読して、
通知がサーバーの外（メール、チャット、SIEM）に出るようにしてください。そうすれば、
攻撃者がアプリを握っていても通知は届きます。同じ種類のアラートが開いているあいだは、
繰り返しません。`0`にするとその確認をオフにします。クエリ
`view.security_activity`は、現在の件数をしきい値と並べて表示します。

### 攻撃者が削除できないバックアップ

`docs/OPERACION.md`の1.4（外部バックアップ）と2.2（PITR）を参照してください。3-2-1ルール：
コピーは3つ、2種類の媒体に、1つは別の場所に。ここでは、外にあるコピーはさらに
変更不可で、サーバーが持っていない鍵で暗号化されています。

## 層ごとの対策

**データベース**
- ロールは2つ：スキーマのオーナー（移行だけを行う）と`wms_app`（アプリ）。後者には`DELETE`、`TRUNCATE`、`TRIGGER`、`REFERENCES`、`CREATE`がなく、何のオーナーでもありません（`DROP`も`ALTER`もできず、トリガーも無効にできません）。
- すべてのテーブルにトリガー`no_delete`と`no_truncate`：オーナーでさえ、意図的にそれを無効にしない限り削除できません。
- `inventory_movement`と`command_failure`は`UPDATE`を拒否し、`audit_log`は封印を一度しか受け付けません。
- 残高には`CHECK (qty >= 0)`と`allocated_qty <= qty`。

**アプリケーション**
- 認可はバスに集中しています。バスの外から書き込むエンドポイントはありません。
- 4つの目の原則：`approval_request`は、依頼した人が承認するのを防ぎます。
- ユーザーが`SECURITY_DESTRUCTIVE_WINDOW_MINUTES`の間に`SECURITY_DESTRUCTIVE_MAX`回を超える破壊的な操作を行うと、自動で凍結します。
- `security.mfa_required_roles`のロールにはMFA（TOTP）が必須です（既定は`admin`と`*`。後者はすべての権限を持つ任意のロール）。
- 連続操作での凍結に加えて、異常な操作のアラート（上記参照）。
- セッションはランダムなトークンをハッシュで保存します。期限があり、パスワードを変えると取り消されます。
  長さは組織が決め（`security.session_hours`、1〜24時間）、本人は事前の通知から自分のセッションを
  延長できます（アクセシビリティ、WCAG 2.2.1）。ただし、ログインから7日を超えて延ばすことは
  できません。延長はそれぞれ監査ログに残ります（`auth.session_extend`）。

**HTTP**
- 厳格なCSP、`X-Frame-Options: DENY`、`nosniff`、`Referrer-Policy: no-referrer`、本番ではHSTS。
- 本文のサイズとIPごとのリクエスト数に制限。ログインには特別な制限。

**CI**
- 権限の否定テスト（`apps/server/test`）。
- `pnpm audit --prod --audit-level high`。
- gitleaks（シークレット）とsemgrep（TypeScript、Node、SQLインジェクション、シークレット）。
- CycloneDXのSBOM（ジョブ`sbom`）、削除を試みるObject Lockつきの外部バックアップ（`respaldo-externo`）、ある時点への復元（`pitr`）。

## インストールする人のためのハードニングガイド

1. `.env`の`POSTGRES_PASSWORD`と`WMS_APP_PASSWORD`には、長くて互いに異なるパスワードを使ってください。
2. アプリは`wms_app`として接続する必要があります。**セキュリティ → インストール環境の診断**（`GET /api/doctor`）で、削除できないと表示されることを確認してください。
3. 組織はコンソールで作成し（`pnpm org:create`）、`SETUP_TOKEN`は空にしておいてください。
4. アプリはHTTPS（Caddy、Nginx、またはホスティングのプロキシ）の後ろに置き、その場合だけ`TRUST_PROXY=true`を有効にしてください。
5. Object Lockつきの暗号化された外部バックアップ（`--profile backup-externo`）を有効にし、できればPITR（`docker-compose.pitr.yml`）も有効にしてください。毎月、別のマシンから復元を確認してください（`scripts/verificar-respaldo-externo.sh`）。
6. 監督の権限を持つスタッフ全員にMFAを有効にしてください。
7. セキュリティのアラートを毎週確認し、サーバーの外で受け取れるよう、`security.anomaly`にWebhookを購読してください。
8. 新しいバージョン（セキュリティパッチを含む）をアプリに知らせてほしいなら、最新のバージョンを公開しているhttpsのアドレスを`UPDATE_CHECK_URL`に設定してください。通知は**セキュリティ**に表示されます。既定ではオフで、この変数がなければサーバーはインターネットに接続しません。
