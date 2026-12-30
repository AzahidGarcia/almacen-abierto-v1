<!-- fuente: docs/manuales/equipos/README.md 351ca530b14a -->
# 機器マニュアル：ゲートウェイとSDK

[Español](../../../manuales/equipos/README.md) · [English](../../../en/manuales/equipos/README.md) · [简体中文](../../../zh-CN/manuales/equipos/README.md) · **日本語** · [Português](../../../pt-BR/manuales/equipos/README.md) · [Deutsch](../../../de/manuales/equipos/README.md)

## ひと目でわかる概要

- **内容：** 機器に関する技術マニュアルです。ゲートウェイのしくみ、サービスとしてのインストール、設定ファイル、各アダプター、シミュレーター、SDK、通信の形式、アダプターの追加方法を扱います。
- **コード：** `apps/gateway`、`apps/device-sdk`、`apps/device-contract`（それぞれにREADMEがあります）。
- **すぐに見たい方へ：** [1. しくみ](#1-しくみ) · [2. 手順](#2-手順) · [5. アダプター](#5-アダプター) · [8. シミュレーター](#8-ハードウェアなしで試すシミュレーター) · [9. SDK](#9-sdk自分の機器を接続する) · [11. アダプターの追加](#11-アダプターを追加する) · [13. テスト済みとシミュレーション](#13-テスト済みのものシミュレーションのもの)

ラベルプリンター、スキャナー、はかり、RFIDリーダー、コンベヤーなどの機器をalmacen-abiertoに接続する技術者向けです。技術者でない方は、Webアプリの機器のガイドから始めてください。機器の登録を案内し、トークンを発行してくれます。このマニュアルは、倉庫のパソコンにゲートウェイをインストールする手順のためのものです。

目次：

1. [しくみ](#1-しくみ)
2. [手順](#2-手順)
3. [ゲートウェイをサービスとしてインストールする（LinuxとWindows）](#3-ゲートウェイをサービスとしてインストールする)
4. [設定ファイル](#4-設定ファイル)
5. [アダプター](#5-アダプター)
6. [--checkで確認する](#6---checkで確認する)
7. [登録、オフライン時のキュー、指示](#7-ログオフライン時のキュー指示)
8. [ハードウェアなしで試す：シミュレーター](#8-ハードウェアなしで試すシミュレーター)
9. [SDK：自分の機器を接続する](#9-sdk自分の機器を接続する)
10. [通信の形式（curl、Python、任意の言語）](#10-通信の形式)
11. [アダプターを追加する](#11-アダプターを追加する)
12. [セキュリティ](#12-セキュリティ)
13. [テスト済みのもの、シミュレーションのもの](#13-テスト済みのものシミュレーションのもの)

---

## 1. しくみ

WMSが各機器のプロトコルを直接話すことはありません。話すのは1つの**契約**（`apps/device-contract/src/index.ts`）だけです。機器は**イベント**（スキャン、重量、RFIDの読み取り…）を送り、**指示**（印刷、風袋引き、仕分け、ランプの点灯…）を受け取ります。**ゲートウェイ**は倉庫のパソコンで動く小さなプログラムで、この契約と各機器の間を翻訳します。

```mermaid
flowchart LR
  subgraph 倉庫
    IMP[Zebraプリンター<br/>TCP 9100]
    BAS[はかり<br/>シリアル/USB]
    ESC[固定スキャナー<br/>TCP]
    RFID[RFIDリーダー<br/>TCP/HTTP]
    MQ[MQTT機器]
    GW[ゲートウェイ<br/>apps/gateway]
    COLA[(ディスク上のキュー)]
  end
  WMS[WMSサーバー]
  IMP <--> GW
  BAS --> GW
  ESC --> GW
  RFID --> GW
  MQ <--> GW
  GW --- COLA
  GW -- "POST イベント" --> WMS
  WMS -- "GET 指示（ロングポーリング）" --> GW
  GW -- "ack ok / 理由" --> WMS
```

- 機器ごとに専用の**トークン**があります（WMSは登録時に一度だけ表示し、保存するのはフィンガープリントだけです）。ゲートウェイは機器ごとのトークンを使うので、各イベントと各指示がどの機器のものかを追跡できます。
- ゲートウェイには、**外部からの開いたポートは必要ありません**。サーバーを呼び出すのは常にゲートウェイ側です（指示は「ロングポーリング」で届きます。ゲートウェイが問い合わせると、サーバーは指示が来しだい、指示がなければ25秒で答えます）。
- ネットワークが落ちると、イベントはディスクに保存され、復旧したときに順番どおり、重複なしで送られます。

ゲートウェイとSDKのどちらを使う？

| ケース | 使うもの |
|---|---|
| 一般的な機器（プリンター、スキャナー、はかり、RFID、MQTT、Webhook） | **ゲートウェイ**。設定だけで使えます |
| ハンディターミナルやパソコンにキーボードとして入力するスキャナー | 何もいりません：Webアプリがそのまま読み取ります |
| 自作のプログラムや、独自のAPIを持つ機器 | **SDK**（Node）、またはHTTPを直接（curl、Python…） |
| ロボット、コンベヤーやソーターのPLC、ランプ、音声 | それらの機器用のゲートウェイのアダプター（同じアダプター登録の仕組み） |

## 2. 手順

```mermaid
flowchart TD
  A(["WMSに機器を登録"]) --> B["トークンをコピー：表示は一度だけ"]
  B --> C["機器が見えるパソコンに<br/>ゲートウェイをインストール"]
  C --> D["gateway.yaml：ガイドが出す<br/>ブロックか例をもとに"]
  D --> E["トークンは環境変数に"]
  E --> F["--check"]
  F --> G{"すべてOK？"}
  G -->|トークンがないか401| H["もう一度コピーするか、トークンを再発行"]
  G -->|機器が応答しない| I["IP、ポート、ケーブル、ポートの<br/>権限：6章の表"]
  H --> F
  I --> F
  G -->|はい| J["サービスを起動"]
  J --> K(["WMSからテストの指示"])
```

1. WMSで**機器を登録**します（データ → 機器、またはガイド）。**コード**（例：`BASC-RECIBO-1`）を控え、**トークン**をコピーします。
2. ネットワークで機器が見えるか、USB／シリアルのケーブルが接続されている倉庫のパソコンに、**ゲートウェイをインストール**します（[3章](#3-ゲートウェイをサービスとしてインストールする)）。
3. **設定を書きます**：Webのガイド（ステップ4）が、その機器用の `gateway.yaml` のブロックを、`codigo`、`token_env`、アダプターつきで出してくれます（[機器の接続](conectar-un-equipo.md#5-ステップ4登録してトークンを保存する)）。複数の機器や高度な使い方の場合は、`apps/gateway/examples/gateway.ejemplo.yaml` をコピーし、自分の機器だけを残して、IP、ポート、コードを変えてください（[4章](#4-設定ファイル)）。
4. **トークンは環境変数に**入れます（ファイルには決して書きません）。
5. **確認します**：`--check` が、機器ごとに何が正常で何が失敗しているかを示します（[6章](#6---checkで確認する)）。
6. **サービスを起動し**、WMSからテストの指示を送ります。

## 3. ゲートウェイをサービスとしてインストールする

```mermaid
flowchart LR
  A(["Node 22とpnpm"]) --> B["ゲートウェイだけをpnpm install"]
  B --> C["--adaptadoresと--checkを手動で"]
  C --> D{"LinuxかWindowsか？"}
  D -->|Linux| E["専用ユーザーとtokens.envを<br/>使うsystemdサービス"]
  D -->|Windows| F["WinSWまたはタスクスケジューラ"]
  E --> G(["自動で起動し、落ちたら再起動"])
  F --> G
  B -.->|serialportのバイナリがない| H["ほかのアダプターは動く。<br/>--checkがそれを伝える"]
```

要件：Node 22以降、pnpm 10（Nodeに付属：`corepack enable`）、リポジトリのコピー。ゲートウェイは `tsx` で動きます（コンパイルは不要です）。

```bash
# ゲートウェイと、それに必要なものだけをインストールする
cd /opt/almacen-abierto
pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."

# 手動で試す
cd apps/gateway
node --import tsx src/cli.ts --adaptadores
node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml --check
```

> `--import tsx` は現在のフォルダーから解決されます。必ず `apps/gateway` から実行してください（サービスでは、それが `WorkingDirectory` です）。

シリアルポートは `serialport` パッケージを使います。このパッケージには、Linux、Windows、macOS（x64とarm64）向けのコンパイル済みバイナリが入っています。お使いの機材向けのバイナリがない場合でも、ほかのアダプターは動き、`--check` がそのことを伝えます。

### Linux（systemd）

```bash
sudo useradd --system --home /var/lib/almacen-gateway --shell /usr/sbin/nologin almacen-gw
sudo usermod -aG dialout almacen-gw         # /dev/ttyUSB* と /dev/ttyACM* を読むため
sudo mkdir -p /etc/almacen-gateway
sudo cp apps/gateway/examples/gateway.ejemplo.yaml /etc/almacen-gateway/gateway.yaml
sudo nano /etc/almacen-gateway/gateway.yaml  # cola.carpeta: /var/lib/almacen-gateway/cola

# トークン：rootだけが読めるファイル（systemdがサービスに渡す）
sudo tee /etc/almacen-gateway/tokens.env > /dev/null <<'EOF'
ALMACEN_TOKEN_IMP_ANDEN_1=pega-aqui-el-token
ALMACEN_TOKEN_BASC_RECIBO_1=pega-aqui-el-token
EOF
sudo chmod 600 /etc/almacen-gateway/tokens.env
```

`/etc/systemd/system/almacen-gateway.service`:

```ini
[Unit]
Description=Gateway de equipos de almacen-abierto
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=almacen-gw
Group=almacen-gw
SupplementaryGroups=dialout
WorkingDirectory=/opt/almacen-abierto/apps/gateway
EnvironmentFile=/etc/almacen-gateway/tokens.env
ExecStart=/usr/bin/node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml
Restart=always
RestartSec=5
StateDirectory=almacen-gateway
# 強化：サービスが書き込めるのは自分の状態フォルダーだけ。
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/almacen-gateway

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now almacen-gateway
journalctl -u almacen-gateway -f            # ログをリアルタイムで見る
```

### Windows

1. Node 22（nodejs.orgの公式インストーラー）をインストールし、管理者としてターミナルを開いて `corepack enable` を実行します。
2. リポジトリを `C:\almacen-abierto` にコピーし、`pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."` を実行します。
3. `C:\almacen-gateway\gateway.yaml` を作り、`cola.carpeta` に `C:\almacen-gateway\cola` を設定します。トークンには `token_archivo`（`C:\almacen-gateway\tokens\` に機器ごとに1ファイル。サービスのアカウントだけが読める権限で）か、システムの環境変数を使います。
4. 試します：`cd C:\almacen-abierto\apps\gateway` と `node --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml --check`。

**WinSWでサービスにする**（任意の実行ファイルをWindowsサービスとして包む無料のプログラム）：GitHubの公式ページから `WinSW-x64.exe` をダウンロードし、`C:\almacen-gateway\` に `almacen-gateway.exe` という名前で置き、その隣に `almacen-gateway.xml` を作ります。

```xml
<service>
  <id>almacen-gateway</id>
  <name>Gateway de equipos de almacen-abierto</name>
  <description>Conecta impresoras, escáneres y básculas con el WMS.</description>
  <executable>C:\Program Files\nodejs\node.exe</executable>
  <arguments>--import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml</arguments>
  <workingdirectory>C:\almacen-abierto\apps\gateway</workingdirectory>
  <onfailure action="restart" delay="5 sec"/>
  <log mode="roll-by-size"/>
</service>
```

そのあと `almacen-gateway.exe install` と `almacen-gateway.exe start` を実行します。ログは `C:\almacen-gateway\almacen-gateway.out.log` に残ります。

**ほかに何もインストールしない場合**（タスクスケジューラ）：`C:\almacen-gateway\gateway.cmd` を作ります。

```bat
@echo off
cd /d C:\almacen-abierto\apps\gateway
"C:\Program Files\nodejs\node.exe" --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml >> C:\almacen-gateway\gateway.log 2>&1
```

そして、Windowsと一緒に起動するように登録します：
`schtasks /Create /TN "almacen-gateway" /SC ONSTART /RU SYSTEM /TR "C:\almacen-gateway\gateway.cmd"`。
（落ちても自動では再起動しません。WinSWなら再起動します。）

Windowsでは、シリアルポートは `COM3`、`COM4`…という名前です（デバイスマネージャー → ポート（COMとLPT））。

## 4. 設定ファイル

YAMLまたはJSONです。コメントつきの完全な例：[`apps/gateway/examples/gateway.ejemplo.yaml`](../../../../apps/gateway/examples/gateway.ejemplo.yaml)。

| キー | 用途 | 既定値 |
|---|---|---|
| `servidor.url` | WMSのアドレス。`localhost` か `permitir_http_sin_cifrar: true` の場合を除き、`https://` でなければならない | — |
| `servidor.espera_ordenes_s` | 指示を問い合わせるときのロングポーリングの待ち時間（1〜25秒） | 25 |
| `cola.carpeta` | オフライン時のイベントと指示のログを保存する場所 | `./cola-equipos`（ファイルからの相対パス） |
| `registro.nivel` | `debug`、`info`、`warn`、`error` | `info` |
| `registro.archivo` | 画面に加えて、ログをファイルにも書く | — |
| `latido_s` | 各機器が「動いている」と知らせる間隔 | 60 |
| `tiempo_orden_ms` | 機器が指示を実行するまでの最大時間 | 15000 |
| `equipos[]` | 機器ごとに1ブロック（下記） | — |

機器ごと：

| キー | 用途 |
|---|---|
| `codigo` | WMSに登録したときのコード |
| `nombre` | 任意。ログにだけ使う |
| `token_env` | トークンを入れた環境変数（おすすめ） |
| `token_archivo` | または、トークンだけが入ったファイル |
| `adaptador` | アダプターの名前（[5章](#5-アダプター)） |
| `opciones` | アダプターのオプション |
| `activo` | 削除せずにオフにするには `false` |

エラーは、正確なパスつきのスペイン語で説明されます。例：

```
La configuración tiene 2 problema(s):
  - equipos[1].opciones.host: Entrada inválida: se esperaba texto, recibido indefinido
  - equipos[2].codigo: "BASC-01" está repetido.
```

（意味：設定に問題が2件あります。equipos[1].opciones.host はテキストが必要なのに未定義、equipos[2].codigo の "BASC-01" が重複しています。）

ファイルの中に誰かが `token:` と書くと、ゲートウェイは**起動せず**、環境変数に移すよう求めます。

## 5. アダプター

`node --import tsx src/cli.ts --adaptadores` で一覧が表示されます。どのアダプターも指示 `test`（接続テスト）を受け付け、自分に当てはまらない指示（例：プリンターへの `tare`）は理由つきで拒否します。

### zpl-tcp：ネットワーク接続のラベルプリンター

ZebraとZPL互換のプリンター、ポート9100。ラベルごとに接続を開き、ZPLを送って閉じます。状態の確認には `~HS`（用紙、ヘッド、リボン、一時停止）を使います。

| オプション | 既定値 | 補足 |
|---|---|---|
| `host` | — | プリンターのIP（固定がおすすめ） |
| `puerto` | 9100 | |
| `tiempo_ms` | 5000 | |
| `estado_antes_de_imprimir` | false | `true` にすると、ラベルごとに印刷前に用紙とヘッドを確認する（数ミリ秒かかる） |

指示：`print` は `language: zpl`（そのまま）または `text`（簡単なラベルを組み立てる）。`pdf` は拒否します（PDFのラベルはブラウザーから印刷します）。`copies` で同じラベルを複数回送ります。問題があれば、`test` は「ラベルなし」「ヘッドが開いている」などと答えます。

### scanner-serial：シリアルポートまたはUSB-COMのスキャナー

RS-232またはUSB-COM（CDC）モードのスキャナー用です。接尾辞で終わる各コードを、イベント `scan` として送ります。

| オプション | 既定値 | 補足 |
|---|---|---|
| `ruta` | — | `/dev/ttyACM0`、`/dev/ttyUSB0`、`COM3`、またはシリアル・ネットワーク変換器なら `tcp://IP:PUERTO` |
| `baudios`、`bits_datos`、`paridad`、`bits_parada` | 9600、8、none、1 | スキャナーのマニュアルの値 |
| `sufijo` | `auto` | `auto`（CRまたはLF）、`CR`、`LF`、`CRLF`、`TAB`、`ETX`、`ninguno`（無入力の間で区切る）、または正確な文字列 |
| `quitar_prefijo` | — | スキャナーが前につける、取り除くべき文字列 |
| `longitud_minima` | 1 | これより短い読み取りは無視する |
| `prefijo_aim` | false | スキャナーが `]E0`、`]C1`…を送る場合、シンボル体系の判別に使う |

ケーブルが外れると、間隔を広げながら自動で再接続を試みます。

### scale-serial：シリアルポートのはかり

連続モード（はかりが1秒に何回も読み取り値を送る）または要求モード（ゲートウェイが `pedir_peso` を送る）。重量は常にグラムでWMSに届きます。

| オプション | 既定値 | 補足 |
|---|---|---|
| `ruta`、`baudios`… | | スキャナーと同じ |
| `formato` | `auto` | `auto` は `ST,GS,+  1.250kg`、`2,5 lb`、`W: 12.0`…を理解する |
| `expresion` | — | `formato: regex` のとき：グループ `(?<peso>…)`、任意で `(?<unidad>…)` と `(?<estado>…)` |
| `unidad_por_defecto` | `kg` | はかりが単位（`g`、`kg`、`lb`、`oz`）を送らない場合 |
| `marcas_estable` / `marcas_inestable` | `[ST]` / `[US, MO, M, ?]` | 安定を示す語 |
| `lecturas_iguales_para_estable` | 3 | はかりが安定を示さない場合：同じ値がN回続いたら安定とみなす |
| `cambio_minimo_g` | 5 | これより小さい変化は送らない |
| `intervalo_minimo_ms` | 500 | 不安定な重量を送る最小間隔 |
| `pedir_peso` / `pedir_cada_ms` | — / 500 | 要求モードのはかり用（例：`W` や `P`） |
| `comando_tara` | `T` | 指示 `tare` で送るもの |
| `fin_de_comando` | `CRLF` | コマンドの終端 |

WMSに負荷をかけすぎないよう、重量が十分に変わったときか、不安定から安定に変わったときだけイベントを送ります。マイナスの重量（風袋引きのあと）は送りません。

### scanner-tcp：TCPの固定スキャナーやトンネル

| オプション | 補足 |
|---|---|
| `modo: cliente` ＋ `host` ＋ `puerto` | ゲートウェイがスキャナーに接続する（カメラやトンネルでいちばん一般的） |
| `modo: servidor` ＋ `puerto`（＋ `host`、`ips_permitidas`） | スキャナーがゲートウェイに接続する |
| `sufijo`、`quitar_prefijo`、`longitud_minima`、`prefijo_aim` | scanner-serialと同じ |

サーバーモードでは、`ips_permitidas` にスキャナーのIPを入れてください。

### rfid-tcp：TCPまたはHTTPのRFIDリーダー

| オプション | 既定値 | 補足 |
|---|---|---|
| `modo` | — | `cliente`（ゲートウェイが接続）、`servidor`（リーダーが接続）、`http`（リーダーがPOSTする） |
| `formato` | `lineas` | `lineas`：`EPC`、`EPC,antena`、`EPC;antena;rssi`。`json`：`{ "epcs": [...], "antenna": 1 }`、`{ "epc" | "idHex", "antenna" }` のリスト、`{ "data": { "idHex", "antenna" } }` |
| `agrupar_ms` | 300 | 読み取りをまとめ、アンテナごとに1つのイベントを送る |
| `ignorar_repetidos_ms` | 2000 | この時間内は同じタグをくり返さない |
| `solo_hex` | true | 16進数でない読み取りを捨てる |
| `ruta`、`secreto_env` | `/rfid`、— | `http` モードのみ。シークレットがあれば、リーダーは `Authorization: Bearer <secreto>` を送る |

**LLRP**（リーダーの標準バイナリプロトコル、ポート5084）は今後の対応です。固定式リーダーのほとんどは、設定でLLRPを使わずにTCPやHTTPで送れます。リーダーがLLRPしか話さない場合は、LLRPのライブラリとSDKを使うか、HTTPで転送するメーカーのミドルウェアを使ってください。

### mqtt-generic：MQTTを話す機器

| オプション | 補足 |
|---|---|
| `url` | `mqtt://`、`mqtts://`、`ws://`、`wss://` |
| `usuario`、`contrasena_env`、`client_id`、`ca_archivo` | パスワードは環境変数に入れる |
| `escuchar[]` | `tema`（`+`、`#`、`{equipo}` が使える）、`tipo`（イベントの種類）、`formato`（`json` または `texto`）、`campos`（項目 → JSON内のパスの対応。例：`grams: lectura.peso_g`）、`unidad`（テキストの重量用） |
| `ordenes.tema` | 各指示を公開する場所（`{equipo}`、`{tipo}`）。メッセージは指示のJSON |
| `ordenes.qos` | 0、1、2（既定は1） |
| `ordenes.esperar_resultado` | `tema` と `tiempo_ms`：機器は `{ "id": "<id de la orden>", "ok": true }` または `{ "ok": false, "reason": "…" }` と答える。これがなければ、公開した時点で指示は完了とみなす |

テキスト形式で理解するのは、`scan`（テキストがコード）、`weight`（数値）、`rfid_read`（スペースかカンマで区切ったEPC）、`heartbeat` です。ほかの種類はJSONが必要です。

### http-webhook：HTTP APIを持つ機器

| オプション | 補足 |
|---|---|
| `escuchar.puerto`、`ruta`（`/evento`）、`host`（`0.0.0.0`） | 機器はイベント1件、リスト、または `{ "events": [...] }` をPOSTする。ID、時刻、コードは自動で入る |
| `escuchar.secreto_env` | ネットワークで待ち受けるなら必須。機器は `Authorization: Bearer <secreto>` を送る |
| `escuchar.ips_permitidas` | 任意 |
| `enviar.url` | 各指示をPOSTで送る（契約のJSON）。2xx＝完了、`{ "ok": false, "reason": "…" }`＝拒否 |
| `enviar.secreto_env`、`tiempo_ms` | 任意：`Authorization: Bearer` として送る |

バッチに不正なイベントが1つでもあると、バッチ全体を400と理由つきで拒否します。

## 6. --checkで確認する

```mermaid
flowchart TD
  A(["--check"]) --> B{"キューに書き込める？"}
  B -->|いいえ| X1["失敗：フォルダーの権限"]
  B -->|はい| C["機器ごとに"]
  C --> D{"トークンの変数はある？"}
  D -->|いいえ| X2["失敗：トークンを設定する"]
  D -->|はい| E{"サーバーはトークンを受け付ける？"}
  E -->|401、403、404| X3["失敗：トークン、アーカイブ<br/>された機器、URL"]
  E -->|はい| F{"機器は応答する？"}
  F -->|いいえ| X4["失敗：ネットワーク、ポート、<br/>機器が返した理由"]
  F -->|はい| G(["OK。指示の実行も印刷もしない"])
```

```bash
node --import tsx src/cli.ts --config gateway.yaml --check
# またはリポジトリのルートから：
pnpm --filter @almacen/gateway check -- --config /ruta/gateway.yaml
```

機器ごとに次を確認します：トークンがあること、サーバーがそれを受け付けること（テストの印をつけたハートビートを1つだけ送る）、機器が応答すること（プリンターは状態、はかりは重量、MQTTブローカーはユーザー…）。**指示の実行も印刷もしません。** すべて正常なら終了コード0、何か失敗すれば1で終わります。

```
[OK]    cola: se puede escribir en /var/lib/almacen-gateway/cola
[OK]    IMP-ANDEN-1 token: variable ALMACEN_TOKEN_IMP_ANDEN_1
[OK]    IMP-ANDEN-1 servidor: contesta y acepta el token
[FALLA] IMP-ANDEN-1 equipo: la impresora 192.168.1.50:9100 contesta, pero: La impresora está sin etiquetas, cabezal abierto.
[FALLA] BASC-RECIBO-1 equipo: Sin permiso para abrir el puerto /dev/ttyUSB0. En Linux agrega el usuario del gateway al grupo "dialout"...
```

（ゲートウェイの出力はスペイン語です。この例では、キュー、IMP-ANDEN-1のトークンとサーバーは正常で、プリンターはラベル切れとヘッドが開いている状態、はかりはポート /dev/ttyUSB0 を開く権限がない、と示しています。）

| メッセージ（ゲートウェイはスペイン語で表示） | 対処 |
|---|---|
| Falta la variable de entorno …（環境変数…がない） | その変数（またはサービスの `tokens.env`）にトークンを入れる |
| El servidor no reconoce el token (401)（トークンを認識しない） | トークンをもう一度コピーする。なくした場合はWMSで再発行する |
| El servidor rechazó al equipo (403)（機器を拒否した） | 機器が無効になっているか、コードがトークンのものと違う |
| El servidor no tiene esa ruta (404)（そのルートがない） | `servidor.url` と、WMSに機器のモジュールがあるかを確認する |
| …certificado… (NODE_EXTRA_CA_CERTS)（証明書） | 独自の証明書を使うサーバー：`NODE_EXTRA_CA_CERTS=/ruta/ca.pem` |
| …rechazó la conexión（接続を拒否した） | 機器の電源が切れているか、IPかポートが違う |
| …no contestó a tiempo（時間内に応答しない） | ネットワークが違う、ファイアウォール、ケーブル |
| No existe el puerto …（ポートがない） | USBケーブル、ポートの名前（`ls /dev/tty*`、デバイスマネージャー） |
| Sin permiso para abrir …（開く権限がない） | Linux：`dialout` グループに入れて、セッションかサービスを再起動する |
| …ocupado por otro programa（ほかのプログラムが使用中） | ほかのプログラム（別のゲートウェイ、メーカーのソフト）を閉じる |
| La báscula manda datos, pero no se entiende el peso（はかりのデータを重量として解釈できない） | `baudios`、`formato`、`expresion` を確認する |
| …rechazó el usuario o la contraseña（ユーザーまたはパスワードを拒否した） | MQTTブローカーのユーザーとパスワード |

## 7. ログ、オフライン時のキュー、指示

```mermaid
flowchart TD
  A(["機器のイベント"]) --> B[("ディスク上のキュー<br/>EQUIPO.jsonl")]
  B --> C{"WMSとの通信はある？"}
  C -->|いいえ| D["再試行：1秒、2秒、4秒…<br/>最大60秒"]
  D --> C
  C -->|はい| E["順番どおり、500件ずつ送る"]
  E --> F{"イベントごとの応答"}
  F -->|okかduplicate| G(["キューから外す"])
  F -->|400：不正なデータ| H(["rechazados.jsonlに分ける"])
  O(["WMSからの指示"]) --> P{"ordenes.jsonにもうある？"}
  P -->|実行済み| Q(["確認をもう一度送るだけ"])
  P -->|再起動で途中のまま| R(["拒否：くり返す前に<br/>機器を確認"])
  P -->|新しい| S["実行する"]
  S --> T(["ack okまたは理由"])
```

**ログ。** 1つの出来事につき1行で、現地時間、レベル、機器が書かれます。

```
2026-12-23 10:15:02 INFO  [BASC-RECIBO-1] Conectado con el puerto /dev/ttyUSB0.
2026-12-23 10:15:40 AVISO [IMP-ANDEN-1] No se pudo hablar con el servidor: el servidor rechazó la conexión. Los eventos se guardan en disco y se mandarán al volver la conexión.
2026-12-23 10:17:03 INFO  [IMP-ANDEN-1] Conexión con el servidor recuperada. Enviando 12 evento(s) guardados.
2026-12-23 10:17:04 INFO  [IMP-ANDEN-1] Orden print hecha (31 ms).
```

（ログもスペイン語です。ポートへの接続、サーバーとの通信が切れてイベントをディスクに保存したこと、通信が戻って保存した12件を送ったこと、print の指示が31ミリ秒で完了したことを示しています。）

同じエラーがくり返されても、毎秒ではなく1回だけ書きます。トークンやパスワードは決して書きません。`registro.nivel: debug` にすると、すべての読み取りが見えます。

**オフライン時のキュー。** 各イベントは、送る前に `cola.carpeta/<EQUIPO>.jsonl` に書き込まれます。通信がなければ、間隔を広げながら（1秒、2秒、4秒…最大60秒）再試行し、通信が戻りしだい、すべてを順番どおり、最大500件のバッチで送ります。重複はありません：各イベントには一意のIDがあり、サーバーは重複したIDを無視します。ゲートウェイが再起動した場合は、起動時に未送信の分を送ります。ハートビートは保存しません（大事なのは最新のものだけです）。

サーバーがデータを理由にイベントを拒否した場合（400）は、ほかのイベントを止めないように、理由つきで `<EQUIPO>.rechazados.jsonl` に分けます。

**指示。** 1つずつ実行し、必ず `ok` か理由（例：「La impresora está sin etiquetas.」＝プリンターのラベルがありません）で確認を返します。ログ `<EQUIPO>.ordenes.json` は、2つの問題を防ぎます。

- 確認がサーバーに届かなかった場合は、次の指示を問い合わせる前に再送します。サーバーが同じ指示をもう一度送ってきても、**再実行はせず**、確認をもう一度返すだけです。
- 指示の途中でゲートウェイが停止した場合、復帰したときに**やみくもにくり返すことはしません**（二重に印刷したり仕分けしたりしません）。「指示の実行中にゲートウェイが再起動しました。くり返す前に機器を確認してください」として拒否します。

## 8. ハードウェアなしで試す：シミュレーター

```mermaid
flowchart LR
  A(["pnpm simular"]) --> B["シミュレーションのプリンター、はかり、<br/>スキャナー、RFID、MQTT、Webhook"]
  B --> C{"どのサーバーに対して？"}
  C -->|オプションなし| D["メモリー上の偽のサーバー"]
  C -->|--servidor| E["7つの機器を登録した<br/>ローカルのWMS"]
  D --> F(["終わったらまとめを表示"])
  E --> F
```

```bash
pnpm --filter @almacen/gateway simular                  # メモリー上の偽のサーバーで
pnpm --filter @almacen/gateway simular -- --segundos 30 # 自動で終わる
pnpm --filter @almacen/gateway simular -- --servidor http://127.0.0.1:3000   # ローカルのWMSに対して
```

プリンター（`~HS` に答え、各ラベルを `etiquetas-simuladas/` に保存）、はかり、スキャナー2台、RFIDリーダー、メモリー上のMQTTブローカー、Webhook機器を起動し、さらに7つの機器（`SIM-IMP-01`、`SIM-BASC-01`、`SIM-ESC-01`、`SIM-ESC-02`、`SIM-RFID-01`、`SIM-MQTT-01`、`SIM-WEB-01`）を持つゲートウェイを起動します。2秒ごとに何かが起き（スキャン、重量、RFIDタグ、MQTTメッセージ）、偽のサーバーが印刷、風袋引き、仕分けの指示を送ります。最後にまとめを表示します。実際のWMSに対して使う場合は、その7つの機器を登録し、トークンを `ALMACEN_TOKEN_SIM_IMP_01` などに入れてください。

シミュレーターは `apps/gateway/src/simulators/` にあり、テストでも使われます。シミュレーションのはかりはTCPで公開されます。Linuxで本物のシリアルポートとして見せるには：

```bash
socat -d -d pty,raw,echo=0,link=/tmp/bascula tcp:127.0.0.1:<puerto de la báscula>
# 設定ファイルでは：ruta: /tmp/bascula
```

偽のサーバー（`@almacen/device-sdk/testing`）は、契約のルートをメモリー上に実装しています。WMSを起動せずに、自分の機器を試すのに使えます。

## 9. SDK：自分の機器を接続する

```mermaid
flowchart LR
  A(["URLとトークンでconnectDevice"]) --> B["send：契約に照らして検証"]
  B --> C{"応答"}
  C -->|ok| D(["完了"])
  C -->|通信なしか5xx| E["再試行"]
  E --> B
  C -->|rejectedかerror| F(["DeviceApiError、<br/>retryable: false"])
  A --> G["onCommand：ロングポーリング"]
  G --> H(["各指示にokか理由で<br/>確認を返す"])
```

`apps/device-sdk`（`@almacen/device-sdk`）は小さなTypeScriptのクライアントです。

```ts
import { connectDevice } from '@almacen/device-sdk';

const equipo = connectDevice({
  serverUrl: 'https://wms.mi-almacen.mx',
  deviceCode: 'BASC-01',
  token: process.env.ALMACEN_TOKEN!,   // コードには決して書かない
});

await equipo.send({ type: 'weight', grams: 1250, stable: true }); // ID、コード、時刻は自動で入る

equipo.onCommand(async (orden) => {
  if (orden.type === 'tare') { /* habla con tu equipo */ return { ok: true }; }
  return { ok: false, reason: `no sé hacer ${orden.type}` };
});
```

（「/* habla con tu equipo */」の部分に、自分の機器とやり取りする処理を書きます。）

- `send` は、送る前にイベントを契約に照らして検証し、通信がなければ再試行します（メモリー上で。ディスク上のキューが必要ならゲートウェイを使ってください）。
- `onCommand` はロングポーリングで待ち受け、関数が返す内容で各指示に確認を返します（エラーを投げた場合は、そのメッセージで拒否します）。
- `DeviceClient` は低レベル版（`postEvents`、`pollCommands`、`ack`）で、エラーはスペイン語です（`status` と `retryable` を持つ `DeviceApiError`）。

動く例：[`examples/enviar-lecturas.ts`](../../../../apps/device-sdk/examples/enviar-lecturas.ts)と[`examples/escuchar-ordenes.ts`](../../../../apps/device-sdk/examples/escuchar-ordenes.ts)：

```bash
ALMACEN_URL=https://wms.mi-almacen.mx ALMACEN_TOKEN=xxxx \
  pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
```

## 10. 通信の形式

```mermaid
sequenceDiagram
  participant E as 自分の機器
  participant W as WMS
  E->>W: Bearerトークンつきで POST /api/devices/events
  W-->>E: 200。イベントごとのresults：ok、duplicate、rejected、error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: commands、または25秒後に空のリスト
  E->>W: POST /api/devices/commands/ID/ack
  Note over E,W: 401や429は、codeとmessageつきのエラーとして届く
```

Nodeを使わない方向けです。すべて、JSONと機器のトークンを使うHTTPSです。

| 内容 | 呼び出し |
|---|---|
| 認証 | ヘッダー `Authorization: Bearer <token del equipo>` |
| イベントを送る | `POST /api/devices/events` に `{ "events": [ … hasta 500 … ] }` → `{ "results": [ { "id", "status", "result"?, "error"? } ] }`。イベントごとに1つ、同じ順番で |
| 指示を問い合わせる | `GET /api/devices/commands?wait=25` → `{ "commands": [ … ] }`（なければ最大25秒待つ） |
| 確認する | `POST /api/devices/commands/<id>/ack` に `{ "ok": true }` または `{ "ok": false, "reason": "…" }` |

各イベントには、`id`（新しいUUID。くり返しても重複しない）、`deviceCode`、`at`（タイムゾーンつきのISO 8601）、`type` とその項目が入ります。正確な種類と項目は `apps/device-contract/src/index.ts` にあります。

サーバーが受け付けないイベントがあっても、呼び出し自体は失敗**しません**（200のまま）。`status: "rejected"`（契約を満たしていない、またはそのトークンがその `deviceCode` を扱えない：`error.code = "unknown_device"`）か、`status: "error"`（業務上受け付けられなかった。例：作業者が割り当てられていないスキャナー）になり、`error.code` と `error.message` がつきます。再試行しても意味はありません。ゲートウェイはそれを `<carpeta de la cola>/<código>.rechazados.jsonl` に分けてログに記録し、SDKは `retryable: false` の `DeviceApiError` を投げます。`duplicate` は、その `id` がすでに届いていたという意味です。呼び出し全体のエラー（401、429…）は `{ "error": { "code", "message" } }` として届きます。サーバーが各イベントをどう処理するかは、[技術マニュアルの11.1](../tecnico/estandar.md#111-外部機器スキャナープリンターはかりrfidコンベヤー音声ライトロボット)にあります。

**curl：**

```bash
curl -sS -X POST "$ALMACEN_URL/api/devices/events" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" \
  -d '{"events":[{"id":"'"$(uuidgen)"'","deviceCode":"BASC-01","at":"'"$(date -u +%FT%TZ)"'","type":"weight","grams":1250,"stable":true}]}'

curl -sS "$ALMACEN_URL/api/devices/commands?wait=25" -H "Authorization: Bearer $ALMACEN_TOKEN"

curl -sS -X POST "$ALMACEN_URL/api/devices/commands/<id>/ack" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" -d '{"ok":true}'
```

**Python**（標準ライブラリのみ）：

```python
import datetime, json, os, time, urllib.request, uuid

URL = os.environ["ALMACEN_URL"]
TOKEN = os.environ["ALMACEN_TOKEN"]   # コードには決して書かない
EQUIPO = "LUZ-01"

def llamar(metodo, ruta, cuerpo=None, espera=15):
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(URL + ruta, data=datos, method=metodo, headers={
        "Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=espera) as r:
        texto = r.read().decode()
        return json.loads(texto) if texto else {}

def evento(tipo, **campos):
    return {"id": str(uuid.uuid4()), "deviceCode": EQUIPO, "type": tipo,
            "at": datetime.datetime.now(datetime.timezone.utc).isoformat(), **campos}

llamar("POST", "/api/devices/events", {"events": [evento("heartbeat", info={"lenguaje": "python"})]})

while True:
    try:
        r = llamar("GET", "/api/devices/commands?wait=25", espera=40)
    except Exception as e:          # 通信なし：待ってから再試行
        print("Sin conexión:", e); time.sleep(5); continue
    for orden in r.get("commands", []):
        if orden["type"] == "light_on":
            print("Prender", orden["slot"], "con", orden["qty"])
            resultado = {"ok": True}
        else:
            resultado = {"ok": False, "reason": f"no sé hacer {orden['type']}"}
        llamar("POST", f"/api/devices/commands/{orden['id']}/ack", resultado)
```

## 11. アダプターを追加する

```mermaid
flowchart LR
  A(["defineAdapterで<br/>adapters/mi-equipo.tsを作る"]) --> B["start、send、stop、check。<br/>イベントはbuildEventで"]
  B --> C["adapters/index.tsの<br/>ADAPTERSに追加"]
  C --> D["src/simulatorsにシミュレーター、<br/>apps/gateway/testにテスト"]
  D --> E(["このマニュアルに章を追加"])
```

1. `apps/gateway/src/adapters/mi-equipo.ts` を作り、`export default defineAdapter({ name, kinds, description, options, create, check })` を書きます。短くてよい例は `zpl-tcp.ts` です。`options` はzodのスキーマです（キーは、ほかの設定と同じくスペイン語）。`create(ctx)` は `start(config, emit)`、`send(orden)`、`stop()` を持つオブジェクト（契約のインターフェース `DeviceAdapter`）を返します。`check` は任意で、`--check` が使います。
2. `apps/gateway/src/adapters/index.ts` のリスト `ADAPTERS` に追加します（`import` を1つと1行）。
3. イベントには、SDKの `buildEvent(ctx.deviceCode, { type: 'scan', data })` を使います。IDと時刻を埋め、契約に照らして検証します。機器のコードは常にゲートウェイが入れるので、アダプターが別の機器になりすますことはできません。
4. 機器がシリアルかTCPを使うなら、`shared/link.ts`（再接続）、`shared/lines.ts`（接尾辞）、`shared/tcp-server.ts` を再利用します。
5. `src/simulators/` にシミュレーターを、`apps/gateway/test/` にそのテストを追加し、このマニュアルに章を追加します。

## 12. セキュリティ

- **トークン**：機器ごとに1つ。環境変数か別のファイルにだけ置きます。設定ファイルにトークンが書かれていると、ゲートウェイは起動せず、ログにトークンを書くことも決してありません。Linuxでは、`tokens.env` の権限を600にします。
- **暗号化**：`servidor.url` は `https://` でなければなりません。`http://` が使えるのは、同じパソコンへの接続か、`permitir_http_sin_cifrar: true` の場合だけです（閉じたネットワークで、自己責任で）。
- **外部からの開いたポートなし**：ゲートウェイは常に自分からサーバーを呼び出します。待ち受けるアダプター（サーバーモードのscanner-tcpとrfid-tcp、http-webhook）は `ips_permitidas` を受け付けます。Webhookはネットワークで待ち受ける場合はシークレットを必須とし、シークレットは一定時間で比較します。
- **機器が別の機器になりすますことはできない**：各イベントの機器コードを入れるのはゲートウェイで、機器やMQTT/HTTPのメッセージではありません。
- **追跡可能性**：各イベントにはID、機器、時刻があり、各指示は結果つきのackで終わります。サーバー側の記録（誰が、何を、いつ、結果）はWMSが残します。
- **最小権限のサービス**：専用のユーザーで、シェルはなく、自分のフォルダーにだけ書き込みます（systemdのユニットを参照）。
- **機器から来たものはログで切り詰めます**（行を「偽装」したり、ログを埋め尽くしたりできません）。

## 13. テスト済みのもの、シミュレーションのもの

| 対象 | テストの方法 | まだ足りないもの |
|---|---|---|
| ゲートウェイ全体：イベント、指示、ack、オフライン時のキュー、再起動 | `apps/gateway/test/gateway.test.ts` を、`@almacen/device-sdk/testing` の偽のサーバーに対して（本物と同じように応答する：イベントごとの `results`、エラー `{ error: { code, message } }`） | — |
| **実際のサーバー**に対するSDKとゲートウェイ | `apps/server/test/equipos-cable.test.ts`：テスト用データベースでポートを待ち受けるWMSに対し、SDKがイベントを送って指示に確認を返す。シミュレーションのプリンターとはかりを持つゲートウェイが、ハートビートと重量を送り、テストに答える（「ラベルなし」も） | 実際の機器 |
| ガイドが表示する設定 | `apps/gateway/test/asistente.test.ts` が、ガイドの `gateway.yaml` の各ブロックを、ゲートウェイの実際の検証に通す | — |
| ZPLプリンターと~HSの状態 | シミュレーションのプリンター（`simulators/printer.ts`） | 本物のZebra（203/300 dpi）と互換機 |
| シリアルのはかり | TCP（`tcp://`）で動くシミュレーションのはかり、`ST,GS` 形式 | USB-COMとRS-232の本物のはかり、メーカーごとのほかの形式 |
| シリアルとTCPのスキャナー | TCPのシミュレーター | USB-COMの本物のスキャナーと本物のトンネル |
| RFID | シミュレーションのリーダー（TCP）とHTTPのPOST | 本物のリーダー。LLRPは未対応 |
| MQTT | 本物の `mqtt` ライブラリを使った、メモリー上の最小限のブローカー（`simulators/mqtt-broker.ts`） | TLSを使う本物のブローカー（Mosquitto/EMQX） |
| 本物のシリアルポート（`serialport`） | 読み込めることと、存在しないポートを説明できることだけを確認 | LinuxとWindowsでの本物の機器 |
| Linux（systemd）とWindows（WinSW／タスク）のサービス | 文書化したが、このウェーブでは実行していない | 倉庫のパソコンへのインストール |
