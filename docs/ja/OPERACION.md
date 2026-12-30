<!-- fuente: docs/OPERACION.md 394c5566ff5a -->
# 本番環境での運用

[Español](../OPERACION.md) · [English](../en/OPERACION.md) · [简体中文](../zh-CN/OPERACION.md) · **日本語** · [Português](../pt-BR/OPERACION.md) · [Deutsch](../de/OPERACION.md)

## ひと目でわかる概要

- **内容：** 本番環境のインストールを保守するためのガイドです。バックアップ、復元とバックアップが使えることの確認、監視、アップデート、鍵のローテーション、復旧、インシデントへの対応を扱います。
- **対象：** サーバーを運用する人。月に1回と、インシデントのたびに見直してください。
- **直接読む：** [1.4 暗号化された削除できない外部バックアップ](#14-暗号化された削除できない外部バックアップ推奨) · [2. 復元](#2-復元とバックアップが使えることの確認) · [3. 監視](#3-監視) · [4. アップデート](#4-アップデート) · [8. サーバーが暗号化されたり乗っ取られたりしたら](#8-インシデント対応計画サーバーが暗号化されたり乗っ取られたりしたら)

almacen-abiertoのインストールを保守する人のためのガイドです：バックアップ、
アップデート、監視、鍵のローテーション、復旧。月に1回と、何かインシデントが
起きたあとに見直してください。[README](../../README.ja.md#プログラミング不要のインストールdocker-compose)にある
Docker Composeによる基準のインストールを前提にしています。
ほかのホスティングではコマンドは変わりますが、考え方は同じです。

短い定期作業：

| 頻度 | 内容 | セクション |
|---|---|---|
| 毎日 | 昨夜のバックアップがあり、サーバーの外に出ている（暗号化され、ロックされている） | 1 |
| 毎週 | 異常な操作のアラート（`security.anomaly`） | 3.2 |
| 毎週 | セキュリティのアラート、失敗したジョブ、失敗した外部連携メッセージ | 3 |
| 毎月 | 最新の外部バックアップを、サーバーとは「別の」マシンから復元する（`scripts/verificar-respaldo-externo.sh`） | 2 |
| 毎月 | 監査ログのチェーンを検証する | 3.3 |
| 新しいバージョンごと | 第4章に従ってアップデートする | 4 |
| 90日ごと、または誰かが辞めたとき | 鍵とパスワードのローテーション | 5 |

## 1. バックアップ

### 1.1 Docker Composeによる毎日のバックアップ

`docker-compose.yml`には、別のプロファイルにサービス`backup`があります。24時間ごとに
データベース全体の`pg_dump -Fc`を`./backups/almacen-AAAAMMDD-HHMM.dump`に出力し、
14日より古いファイルを消します。

```bash
docker compose --profile backup up -d     # 有効にする（動き続ける）
ls -lh backups/                            # 今日の分があるか確認する
```

`pg_dump`1回で、大事なものはすべてバックアップされます：データ、残高、在庫移動記録、
封印された監査ログ、ジョブキュー、未発行のイベント。データベースの外にある
ファイルはEDIフォルダー（`EDI_INBOX_DIR`）だけで、これはもともと取引先が
送ってきたもののコピーです。

### 1.2 サーバーの外に出す

同じディスクにあるバックアップは、サーバーの喪失からもランサムウェアからも
守ってくれません。おすすめは1.4の自動サービスです
（公開鍵で暗号化し、削除に対してロックします）。まだそれがないなら、
せめて毎日、暗号化して別の場所にコピーしてください。

```bash
gpg --symmetric --cipher-algo AES256 -o almacen-$(date +%F).dump.gpg backups/almacen-$(date +%Y%m%d)-*.dump
# 使い慣れたツール（rclone、rsync、scp）で外部のストレージにアップロードする
```

- 暗号化のパスワードはパスワードマネージャーに保存してください。それがないと
  バックアップは開けません。
- 少なくとも日次を7つ、週次を4つ、月次を3つ残してください。
- バックアップには顧客名、住所、ユーザーが含まれます。暗号化せずにリポジトリ、
  チャット、共有フォルダーに置くことは決してしないでください。

### 1.3 マネージドのPostgresによるホスティング

データベースがマネージド（Neon、利用中のクラウドのPostgres）なら、そのバックアップを使い、
さらにプロバイダーの外に自前の`pg_dump`も置いてください。無料プランには
スケジュールされたバックアップがないか、復旧の時間枠が数時間しかないことがよくあります。

### 1.4 暗号化された削除できない外部バックアップ（推奨）

1.1のバックアップは同じサーバーにあります。攻撃者がrootで侵入したり、
ランサムウェアがディスクを暗号化したりすると、一緒に失われます。サービス
`backup-externo`は、サーバーには開けられない2つの錠でこれを解決します。

1. **公開鍵による暗号化（age）。** サーバーが持つのは公開鍵だけです。
   暗号化はできても、復号はできません。秘密鍵はあなたがオフラインで保管します
   （パスワードマネージャー、金庫に入れたUSB、紙）。
2. **COMPLIANCEモードのObject Lock。** 各ファイルは保持期限つきでアップロードされます。
   その期限までは、アカウントのマスターキーを使っても、誰も削除も変更も
   できません。Backblaze B2、Wasabi、AWS S3、または別の建物にある
   MinIOで動きます。

最初に一度だけ準備します（サーバーからではなく、あなたのコンピューターから）。

```bash
age-keygen -o almacen-respaldos.key    # 「Public key: age1...」と表示される
# almacen-respaldos.key はサーバーの「外」に保管すること。これがないと何も復号できない。
```

ストレージのプロバイダーで：

- **Object Lockを有効にした**バケットを作ります（作成時にしか有効にできません）。
- サーバー用に、**アップロードしかできない**アクセスキーを作ります
  （B2では機能`writeFiles`と`writeFileRetentions`、`deleteFiles`はなし。
  AWSでは`s3:PutObject`と`s3:PutObjectRetention`、`s3:DeleteObject*`と
  `s3:PutBucketObjectLockConfiguration`はなし）。
- 検証用（第2章）に、**読み取り専用**の別のキーを作ります。これはサーバーには置きません。

サーバーの`.env`に（`.env.example`を参照）：`BACKUP_AGE_RECIPIENTS`（公開鍵
`age1...`）、`BACKUP_S3_BUCKET`、`BACKUP_S3_ENDPOINT`、`BACKUP_S3_REGION`、
`BACKUP_S3_ACCESS_KEY_ID`、`BACKUP_S3_SECRET_ACCESS_KEY`、
`BACKUP_RETENTION_DAYS`（既定は35）。そのあと：

```bash
docker compose --profile backup --profile backup-externo up -d
docker compose logs backup-externo     # 「subido ... bloqueado hasta ...」（アップロード済み……までロック）と出るはず
```

24時間ごとに、暗号化した`pg_dump`を`dumps/`にアップロードします。バケットにObject
Lockがなければ、アップロードはわざと失敗します。削除できるバックアップを持つより、
それに気づくほうがよいからです。正確な1分単位で戻すには、PITRを加えてください（2.2）。

**3-2-1ルール。** データのコピーは3つ（稼働中のデータベース、1.1のローカルの
バックアップ、外部のバックアップ）、2種類の媒体に（サーバーのディスクと
オブジェクトストレージ）、そのうち1つは別の場所に。ここでは外のコピーは
さらに変更不可で暗号化されており、それがランサムウェアに対して役立つ理由です。
サーバーを暗号化したり消したりする攻撃者も、そのコピーには届きません。

## 2. 復元（とバックアップが使えることの確認）

一度も復元したことのないバックアップは、確認済みとは言えません。CIは変更のたびに
確認します（ジョブ`respaldo`）。あなたは毎月、自分のデータで確認してください。

### 2.1 ダンプの復元

`scripts/restaurar-respaldo.sh`は**常に新しいデータベースに**復元し（既存のデータベースの
上には決して書きません）、最後に整合性の確認を実行します。

Docker Composeでは：

```bash
docker compose cp backups/almacen-20261219-0300.dump db:/tmp/r.dump
docker compose exec db createdb -U postgres almacen_restaurada
docker compose exec db pg_restore -U postgres -d almacen_restaurada --exit-on-error /tmp/r.dump
docker compose exec app sh -c 'DATABASE_URL=postgres://wms_app:$WMS_APP_PASSWORD@db:5432/almacen_restaurada node dist/cli/check.js'
```

確認（`check.js`）は、3行とも`OK`と表示する必要があります。

1. 監査ログのチェーンに欠けも改ざんされた行もない。
2. 在庫移動記録と残高の照合：差異0。
3. アプリのユーザーはテーブルの削除も空にすることもできない。

（インシデントのあとで）復元したデータベースを**本番に切り替える**には：アプリを止め、
`DATABASE_URL`と`MIGRATION_DATABASE_URL`を復元したデータベースに変え
（または名前を変え）、起動して、もう一度`check.js`を実行します。Postgresのツールは
サーバーと同じバージョン（16）でなければなりません。

### 2.2 ある時点への復旧（PITR）

日次のダンプで戻れるのは昨夜までです。攻撃が14:05なら、PITRを使えば
14:04に戻れ、失うのは1分だけです。

Docker Composeで有効にする（1.4に加えて）：

```bash
docker compose -f docker-compose.yml -f docker-compose.pitr.yml --profile backup-externo up -d
```

これでPostgresは、少なくとも5分ごとにWAL（各変更の記録）をボリューム
`wal-archive`にアーカイブし、`backup-externo`が各セグメントを暗号化して`wal/`へ、
毎日のベースバックアップを`base/`へアップロードします。どれもObject Lockつきです。
この変更より前にインストールした場合でも、ファイル`docker/postgres-pitr/pg_hba.conf`には
`pg_basebackup`が必要とするレプリケーションの行がすでに入っています。データベースに
手を入れる必要はありません。

ある時点への復元（クリーンなサーバーで。元のサーバーの上には決して行いません）：

```bash
# 1. その時点より「前」の最新のベースバックアップと、その日からのWALをバケットからダウンロードする。
# 2. 秘密鍵で復号する：
age -d -i almacen-respaldos.key -o base.tar base/almacen-20261223-030000.tar.age
mkdir wal && for f in wal-cifrado/*.age; do age -d -i almacen-respaldos.key -o "wal/$(basename "$f" .age)" "$f"; done
# 3. その時点のコピーを立ち上げる（Postgres 16をインストール済みで、ユーザーpostgresとして実行）：
scripts/restaurar-a-un-instante.sh base.tar wal '2026-12-23 14:04:00-06' /srv/restaurada 55433
# 4. 確認：psql -h /srv/restaurada -p 55433 -U postgres -d almacen
#    本番に切り替える前に、そのデータベースに対して check.js を実行する。
```

CIのジョブ`pitr`は、テスト用のデータベースを使って、変更のたびにこれをすべて行います：
データを作り、ベースバックアップを取り、攻撃を模擬し（`DROP TABLE`と残高の
`UPDATE`）、直前の時点に復元して件数を比べます
（`scripts/prueba-pitr.sh`）。あなたのテスト用サーバーでも同じように実行できます。

### 2.3 毎月の外部バックアップの検証

サーバーでは「ない」マシン（秘密鍵を持つ唯一のマシン）から：

```bash
BACKUP_AGE_IDENTITY=almacen-respaldos.key BACKUP_S3_BUCKET=... BACKUP_S3_ENDPOINT=... \
AWS_ACCESS_KEY_ID=<llave de solo lectura> AWS_SECRET_ACCESS_KEY=... \
PGHOST=localhost PGUSER=postgres PGPASSWORD=... \
scripts/verificar-respaldo-externo.sh
```

（llave de solo lectura の部分には、読み取り専用のキーを入れます。）

最新のバックアップがロックされたままであることを確認し、復号し、新しいデータベースに
復元して、`check.js`の3つの確認を実行します。CIのジョブ
`respaldo-externo`は、Object LockつきのMinIOに対して同じことを行い、
さらにサーバーの認証情報でバックアップの削除を試みて、
できないことを確かめます。

## 3. 監視

### 3.1 ヘルスチェック

- `GET /api/health`は、アプリとデータベースが応答すれば`{ "ok": true }`を返します。
  イメージにはこのルートを使う`HEALTHCHECK`がすでに入っています。外部の監視に
  つないでください（毎分リクエストを送り、失敗したら知らせてくれるサービスなら何でもかまいません）。
- `GET /api/doctor`（権限`view.security_alerts`が必要）は、アプリが削除できるユーザーや
  スーパーユーザーで接続している場合、または`SETUP_TOKEN`が設定されている場合に
  警告します。どのオブザーバビリティが有効かも表示し、本番では
  `/metrics`が`METRICS_TOKEN`を求めていない場合に警告します。
- `GET /metrics`（Prometheus形式、`METRICS_TOKEN`つき）：コマンドごとの
  レイテンシ、エラー、outboxとジョブのキュー、ワーカーの状態。
  `docker compose --profile observabilidad up -d`で、Prometheus、ダッシュボードつきの
  Grafana、トレース用のJaegerが手に入ります
  （[技術マニュアル、16.2](manuales/tecnico/estandar.md#162-オブザーバビリティ)）。

### 3.2 毎週確認すること

| 場所 | 探すもの | すること |
|---|---|---|
| **エラー**の画面（`support.view`） | 繰り返し起きている失敗（件数、最終発生日時）、Web、ハンディターミナル、機器のゲートウェイのエラー | 追跡コードで探す（[管理マニュアル、17.4](manuales/administracion/estandar.md#174-追跡コードでエラーを探す)）。直したら**対応済みにする** |
| **セキュリティ**の画面（`view.security_alerts`） | 破壊的な操作の連続で凍結されたユーザー、取り消されたキー、アラート`anomaly_*`（大量の在庫調整、アーカイブ、権限の変更、エクスポート、ログインの失敗） | 監査ログで何をしたか確認する。正当なものなら`user.unfreeze`か`security_alert.resolve`、そうでなければ第8章 |
| **外部連携**の画面（`view.inbox`） | 失敗したメッセージとその理由 | マッピングかデータを直して`integration.reprocess` |
| `view.webhooks` | 失敗している購読 | 送信先のURLと証明書を確認する |
| 各端末の**未送信**の画面 | オフラインのあいだに競合が起きたコマンド | 監督者に確認してもらう。黙って失われることは決してない |
| **承認**の画面 | 判断されないまま古くなった依頼 | 承認するか却下する |
| データベース、テーブル`wms.job` | `failed`のジョブ | `last_error`を見る。ほとんどは停止中の送信先へのWebhook |
| データベース、テーブル`wms.outbox_event` | 数分以上前の、`published_at`のないイベント | ワーカーが止まっているか、購読者が失敗している。ログを確認する |

役に立つクエリ（データベースのオーナーとして、読み取りのみ）：

```sql
SELECT kind, status, count(*) FROM wms.job GROUP BY 1, 2 ORDER BY 1, 2;
SELECT count(*) AS sin_publicar, min(created_at) AS desde FROM wms.outbox_event WHERE published_at IS NULL;
SELECT command_name, error_code, count(*) FROM wms.command_failure
  WHERE created_at > now() - interval '7 days' GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20;
```

最後のクエリは、どのコマンドが最も多く失敗しているか、その理由を示します。同じ`invalid`が
繰り返されているなら、たいていは画面か外部連携が誤ったデータを送っています。

### 3.3 監査ログ

**監査ログ**の画面か`POST /api/audit/verify`でチェーンを検証します。ある行がハッシュと
一致しないと出たら、誰かがアプリの外からデータベースを変更したということです。
セキュリティインシデントとして扱ってください（第8章）。

### 3.4 ログ

アプリは、出来事ごとにJSONを1行、標準出力に書きます
（`docker compose logs app`）：時刻、レベル、メッセージ、追跡コード
（`traceId`）、組織、ユーザー（内部ID）、コマンド、所要時間、
結果。予期しないエラーは、ログには詳細つきで出て、ユーザーには汎用の
メッセージとその**追跡コード**が表示されます。パスワード、トークン、メールアドレス、
入力された内容は決して書きません。

報告された操作に関するものをすべて見るには：

```bash
docker compose logs app | grep 4f3a9c1e      # 読み上げてもらったコード（または完全なコード）
docker compose logs app | grep '"level":"error"'
```

レベル`info`（通常）では、拒否、失敗、遅いコマンド
（`comando_lento`、500ミリ秒以上。`LOG_SLOW_COMMAND_MS`）が残ります。
`LOG_LEVEL=debug`は各コマンド、リクエスト、クエリを加えます（量が多く、
少し遅くなります。調査のときだけ使ってください）。`LOG_LEVEL=warn`は警告とエラーだけを残します。`LOG_FORMAT=texto`は
ターミナルで読みやすい形にします。

## 4. アップデート

1. 新しいバージョンのリリースノートを読みます（移行、新しい設定と
   その既定値は[DECISIONES.md](DECISIONES.md)にあります）。
2. 手動でバックアップを取ります：`docker compose exec db pg_dump -U postgres -d almacen -Fc -f /tmp/antes.dump`。
   そして`docker compose cp db:/tmp/antes.dump backups/`でコンテナの外にコピーします。
3. コードを取得して再ビルドします。

   ```bash
   git pull
   docker compose up -d --build
   ```

   起動時に、アプリは新しい移行を適用し（それぞれ専用の
   トランザクションで、2つのインスタンスが同時に移行しないようロックを取ります）、
   アプリのロールから削除の権限をあらためて外します。
4. 確認します：`curl -sf http://localhost:8080/api/health`、
   `docker compose exec app node dist/cli/check.js`、そしてRFハンディターミナルでの
   短い操作。
5. うまくいかなかったら：移行には「ダウン」がありません。コードを以前のバージョンに戻し、
   手順2のバックアップを新しいデータベースに復元してください
   （第2章）。

`apps/server/src/local/`でカスタマイズしている場合、それらのファイルはコアと
衝突しません。イメージをビルドする前に、自分のブランチで`pnpm test`を実行してください。

## 5. 鍵、パスワード、シークレット

すべて環境変数（`.env`またはホスティングのシークレット管理）に置きます。
リポジトリにも監査ログにも決して置きません。CIはgitleaksでシークレットを
探します。

### 5.1 外部連携のAPIキー

`apikey.rotate`は同じ権限で新しいキーを作り、古いキーは数時間だけ有効なまま残します。
サービスを止めずにERP側で差し替えるためです。キーが表示されるのは一度だけです。
漏れた疑いがあるなら：`apikey.revoke`（即時に有効）、続けて`apikey.create`。

### 5.2 エンドポイントの署名シークレット

各エンドポイントは、HMACのシークレットがどの変数にあるかを示しています（`secretEnv`、16文字
以上）。ローテーションするには：取引先と時刻を決め、変数を変え、
アプリを再起動し（`docker compose up -d`）、相手の次のメッセージが署名を通ることを
確認します。そのあいだ、署名で拒否されたメッセージは理由つきで受信箱に残り、
取引先はそれを再送できます（IDが重複を防ぎます）。

### 5.3 データベースのパスワード

```bash
docker compose exec db psql -U postgres -d almacen -c "ALTER ROLE wms_app PASSWORD 'nueva-contraseña-larga'"
# .env の WMS_APP_PASSWORD を変えてアプリを再起動する
docker compose up -d app
```

`POSTGRES_PASSWORD`も同じで、`ALTER ROLE postgres`を使います。`.env`のパスワードは
最初にデータベースを作るときにしか使われません。その後は、ロールに設定されている
パスワードが優先されます。

### 5.4 ユーザー

- 辞める人：`user.archive`（その人の記録は残り、ログインはできなくなります）。
- パスワードを忘れた：`user.reset_password`（ログイン時に変更を求めます）。
  パスワードを変えると、その人のセッションは取り消されます。
- MFAは既定でadminに必須です。`security.mfa_required_roles`で監督者にも
  広げてください。

## 6. 復旧

| 起きたこと | すること |
|---|---|
| 入力ミス（数量、ロケーション、ロット） | その在庫移動記録に対して`movement.correct`：ひもづいた逆向きの記録を作り、不足ではなく人為的なミスとして数える |
| データ移行のバッチがうまくいかなかった | `import.revert`（承認つき）：逆向きの在庫移動記録で在庫を戻し、作ったものをアーカイブする |
| 独自ルールが業務を止めている | 一時停止する（`rule.set_status`を`paused`に）。緊急時は`rules.enabled = false`ですべてオフ |
| ユーザーが凍結された | 監査ログで何をしたか確認する。正当なものなら`user.unfreeze` |
| 外部連携が誤ったデータを送った | マッピングを直して（新しいバージョン）再処理する。すでに適用されたものは、それぞれのコマンドで訂正する |
| 端末に競合したコマンドがある | 未送信の画面：サーバーが理由を示す。監督者が判断する |
| 監査ログが検証できない、または残高が合わない | インシデント：アクセスを止め（ネットワークを外すかアプリを止める）、データベースをそのままバックアップし、最後の正常なバックアップを新しいデータベースに復元して`check.js`で比べる |
| サーバーを失った | 新しいサーバー、同じバージョンのコード、シークレット管理から`.env`、最後のバックアップを復元（第2章）、`check.js` |
| サーバーが暗号化された（ランサムウェア）、または誰かがrootで侵入した | 第8章 |
| adminのパスワードを失った | ほかの管理者が`user.reset_password`を実行する。コンソールからの裏口はあえてない。だから管理者は常に2人いるほうがよい |

どんなインシデントのあとでも：何が起きたか、何をしたか、何を変えるかを書き残し、
設定やルールで防げたかどうかを見直してください。

## 7. ハードニング（インストール時に一度）

[docs/seguridad.md](seguridad.md)の要約：

1. `POSTGRES_PASSWORD`と`WMS_APP_PASSWORD`には、長くて互いに異なるパスワード。
2. アプリは`wms_app`として接続する。`/api/doctor`で確認できる。
3. 組織はコンソールで作成し、`SETUP_TOKEN`は空。
4. プロキシ（Caddy、Nginx、またはホスティングのプロキシ）でHTTPSにし、その場合だけ
   `TRUST_PROXY=true`。ポート5432をインターネットにさらさない。
5. Object Lockつきの暗号化された外部バックアップを有効にし（1.4）、できればPITRも（2.2）。
6. 監督の権限を持つスタッフ全員にMFA。
7. 管理者は最低2人。

## 8. インシデント対応計画：サーバーが暗号化されたり乗っ取られたりしたら

急いでいても従えるように書いています。外部バックアップが使えるかどうかを確かめる前に、
攻撃者と交渉しないでください（ほとんどの場合は使えます。そのためにあるのです）。

**1. 隔離する（数分）。**
- サーバーをネットワークから切り離します（ケーブル、クラウドのセキュリティグループ、
  またはインターフェースを落とす）。できれば、まだ電源は切らないでください。メモリーと
  プロセスは証拠になります。
- サーバーが使えたものを、「別の」マシンから取り消します：外部連携の
  APIキー（復元したコピーかERPで`apikey.revoke`）、
  バケットへのアップロードキー（プロバイダーの管理画面で）、`.env`にあった
  メールやVPNのパスワード。
- 現場に知らせます：紙か、オフラインのハンディターミナルで作業します。端末の
  コマンドはキューに残り、あとで送信されます（未送信の
  画面）。

**2. 証拠を保全する。**
- できれば、何かに触る前にディスクをそのままコピー（イメージ）します。気づいた
  時刻と見たもの（身代金を要求するメモ、`.encrypted`のファイル）を書き留めます。
- 乗っ取られたサーバーの上には復元しないでください。まだ感染している可能性があります。

**3. クリーンなサーバーに復元する。**
- 新しいサーバー、新しくインストールしたシステム、同じバージョンのコード
  （`git checkout <versión>`）、シークレット管理から`.env`。ただしパスワードは
  「新しい」ものにします（古いものは盗まれたとみなします）。
- 秘密鍵を持つ自分のマシンから、最後の正常なバックアップをバケットからダウンロードして
  復号します（2.3でその両方を行います）。
- ダンプ：新しいデータベースで`scripts/restaurar-respaldo.sh respaldo.dump almacen`。
  PITRなら：攻撃の最初の兆候の1分前の時点に`scripts/restaurar-a-un-instante.sh`
  （2.2）。

**4. 開ける前に検証する。**
- `node dist/cli/check.js`（または`pnpm --filter @almacen/server check`）は、
  3行ともOKになる必要があります。
  1. 監査ログのチェーン（`verifyAudit`）：欠けも改ざんされた行もない。
  2. 在庫移動記録と残高の照合：差異0。
  3. アプリのユーザーは最小限の権限しか持っていない。
- **監査ログ**の画面（または`POST /api/audit/verify`）で、切断の前の最後の
  操作を確認します。誰も心当たりのないユーザー、ロール、キーが作られていないか。
  あればアーカイブしてください。
- 攻撃より前のアラート`anomaly_*`と`destructive_burst`を確認します。どのユーザーで、
  いつから侵入していたかがわかります。

**5. 業務を再開する。**
- すべての管理者のパスワードを変え、監督の権限を持つ全員にMFAを求めます
  （`security.mfa_required_roles`）。
- 外部連携の署名シークレット（5.2）とAPIキー（5.1）をローテーションします。
  取引先には、復元した時刻以降に送ったものを再送してもらいます
  （メッセージのIDが重複を防ぎます）。
- 停止中に紙で行ったことをシステムに入力します。

**6. その後。**
- 何が起きたか、いつ検出したか、何を失ったか（復元した時点と攻撃の間の
  分数）、何を変えるかを書きます。
- どこから侵入されたか（使い回したパスワード、さらされたポート、パッチを当てていない
  システム）を確認し、サーバーを再び公開する前にふさぎます。

チェーン化された監査ログは、アプリの外で行われた変更を検出します。しかし、データベースの
オーナーのユーザーを持つ攻撃者は、チェーン全体を再計算できるかもしれません。
だから最終的な比較は変更不可のバックアップに対して行います。バケットから復元した
チェーンこそ、攻撃者が触れられなかった版です。
