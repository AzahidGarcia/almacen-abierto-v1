<!-- fuente: docs/manuales/equipos/automatizacion.md 9539d1b227aa -->
# 自動化機器：ロボット、コンベヤー、ランプ、音声

[Español](../../../manuales/equipos/automatizacion.md) · [English](../../../en/manuales/equipos/automatizacion.md) · [简体中文](../../../zh-CN/manuales/equipos/automatizacion.md) · **日本語** · [Português](../../../pt-BR/manuales/equipos/automatizacion.md) · [Deutsch](../../../de/manuales/equipos/automatizacion.md)

## ひと目でわかる概要

- **内容：** 移動ロボット（VDA 5050）、PLC（OPC UAまたはModbus TCP）経由のコンベヤーとソーター、ランプのモジュール、音声システムの接続方法です。どれもシミュレーターでしかテストしていません。
- **すぐに見たい方へ：** [全体の構成](#全体の構成) · [第1部：技術者でない方へ](#第1部技術者でない方へ) · [第2部：技術者向け](#第2部技術者向け)

このマニュアルでは、almacen-abiertoを次の機器と接続する方法を説明します。

- **VDA 5050**を話す**移動ロボット**（AMR/AGV）。
- **OPC UA**または**Modbus TCP**を使う**PLC**で制御する**コンベヤーとソーター**。
- TCPで接続する**ランプのモジュール**（ピック・トゥ・ライトとプット・トゥ・ライト）。
- TCPで接続する**音声システム**。

アーキテクチャの決定とその根拠は[ADR 0010](../../adr/0010-equipos-externos.md)にあります。

> **正直な現状。** ここにあるものはすべて、実機ではなく**シミュレーター**でテストしました。業務で使う前に、自分の機器でテストし（「業務で使う前に」の節）、どのメーカーとモデルで動いたかを知らせてください。

## 全体の構成

```
WMS  <--internet o red de oficina (HTTPS)-->  gateway  <--red de planta-->  robot / PLC / luces / voz
```

（WMSとゲートウェイはインターネットまたはオフィスのネットワーク（HTTPS）で、ゲートウェイとロボット／PLC／ランプ／音声は工場のネットワークでつながります。）

**ゲートウェイ**は、倉庫のパソコンで動くプログラムです。機器とWMSの両方と話すのは、ゲートウェイだけです。WMSがPLCやロボットに直接接続することは決してありません。

---

## 第1部：技術者でない方へ

```mermaid
flowchart TD
  A(["技術者に聞く：アドレス、<br/>ポート、ユーザー"]) --> B["ガイド：ロボット、コンベヤーまたは<br/>ソーター、ランプ、音声"]
  B --> C["コードとデータ。パスワードは決して入れない"]
  C --> D["テスト"]
  D --> E{"応答した？"}
  E -->|はい| F(["接続済み"])
  E -->|接続なし| G["ゲートウェイのパソコン、工場の<br/>ネットワーク、IPとポートを確認"]
  G --> D
```

1. 機器の技術者（または提供会社）に、次のデータを聞きます：機器の**アドレス**（例：`192.168.10.5`）、**ポート**、あれば**ユーザー**。パスワードは決して画面に入力しません。技術者がゲートウェイのパソコンに保存します。
2. WMSの機器のガイドで、種類を選びます。
   - ロボットのフリートなら「倉庫ロボット」。
   - PLCなら「コンベヤーまたはソーター」。
   - ピック／プット・トゥ・ライトのモジュールなら「ランプ（ピック・トゥ・ライト／プット・トゥ・ライト）」。
   - 音声システムなら「音声ピッキング」。
3. わかりやすい**コード**（例：`SORTER-01`）と、手順1のデータを入力します。
4. **テスト**を押します。WMSがテストの指示を送り、応答があったかを知らせます。
5. 「接続なし」と表示されたら、ゲートウェイのパソコンの電源が入っていて工場のネットワークにつながっているか、アドレスとポートが正しいかを確認してください。

表示される可能性のあるメッセージとその意味：

| メッセージ | 何が起きているか | どうするか |
|---|---|---|
| オンラインで空いているロボットがいません | ロボットがすべて作業中、充電中、または電源オフです。 | 待つか、ロボットを確認します。 |
| ロボットの接続が切れました | ロボットが無線ネットワークから外れました。 | ロボットを確認します。指示は保留のまま残ります。 |
| PLCが時間内に要求を受け付けませんでした | PLCが停止しているか、手動モードです。 | 保守担当に知らせます。 |
| レーン満杯／存在しないレーン | ソーターがそのレーンに箱を送れませんでした。 | 箱はリジェクトレーンから出ます。別の場所に置き直してください。 |
| コントローラーに接続されていません | ランプのバーかそのコントローラーが応答しません。 | コントローラーのネットワークケーブルを確認します。 |

---

## 第2部：技術者向け

### 機器なしで試す（シミュレーター）

`apps/gateway` から：

| 機器 | コマンド | 補足 |
|---|---|---|
| VDA 5050のロボット | `MQTT_URL=mqtt://localhost:1883 ROBOTS=2 pnpm exec tsx src/simulators/vda5050.ts` | MQTTブローカー（例：Mosquitto）が必要。ロボットは `almacen-sim/SIM-001`、... |
| Modbus TCPのPLC | `PORT=5020 pnpm exec tsx src/simulators/modbus-plc.ts` | レーン1〜4。コードを入力してEnterを押すと、トンネルの読み取りをシミュレーションする。 |
| OPC UAのPLC | `PORT=4840 pnpm exec tsx src/simulators/opcua-plc.ts` | `pnpm --filter @almacen/gateway add node-opcua` が必要。変数は `ns=1;s=WMS.*`、セキュリティは `None`（テスト専用）。 |
| ランプのバー | `PORT=7000 pnpm exec tsx src/simulators/light-modules.ts` | `<dirección> [cantidad]` を入力してEnterを押すと、ボタンを押したことになる。 |
| 音声サーバー | `PORT=7100 pnpm exec tsx src/simulators/voice-tcp.ts` | 期待どおりの内容だけで自動応答する。話させるには `<operador> <palabras>` と入力する。 |

自動テスト：`pnpm --filter @almacen/gateway test`。

### ロボット（アダプター `vda5050`、種類 `robot_fleet`）

```mermaid
flowchart TD
  A(["WMSからのrobot_order"]) --> B{"種類"}
  B -->|pick、drop、move、charge| C{"オンラインで空いているロボットはいる？"}
  C -->|いない| X1["エラー：空いているロボットがいない"]
  C -->|いる| D["VDA 5050のorderを公開"]
  D --> E["robot_state: moving"]
  E --> F{"終わった？"}
  F -->|はい| G(["arrived"])
  F -->|致命的エラー、アクション失敗、<br/>または65秒stateなし| H(["error：指示は保留のまま<br/>残り、例外ができる"])
  B -->|cancel| I(["instantActions cancelOrder"])
```

WMSの機器1つ＝フリート1つです。設定：

```json
{
  "deviceCode": "FLOTA-01",
  "brokerUrl": "mqtts://broker.planta.local:8883",
  "username": "gateway-almacen",
  "passwordEnv": "MQTT_PASSWORD_FLOTA01",
  "robots": [
    { "robotId": "AMR-1", "manufacturer": "fabricante", "serialNumber": "0001" },
    { "robotId": "AMR-2", "manufacturer": "fabricante", "serialNumber": "0002" }
  ],
  "nodePositions": { "PICK-01": { "x": 12.5, "y": 3.0, "mapId": "planta-baja" } },
  "stationType": "rack",
  "loadType": "tote"
}
```

| 項目 | 既定値 | 用途 |
|---|---|---|
| `interfaceName`、`majorVersion` | `uagv`、`v2` | トピックの先頭：`uagv/v2/<fabricante>/<serie>/<tema>`。 |
| `version` | `2.1.0` | 各メッセージに入る。 |
| `nodePositions` | なし | ロボットがノードを名前で知らない場合の、ノードごとの座標。 |
| `stationType`、`loadType` | `rack`、`tote` | `pick` と `drop` のパラメーター（どれを期待するかはメーカーが示す）。 |
| `stateTimeoutMs` | `65000` | この時間内に `state` がなければ、ロボットを見失ったとみなす。 |

WMSの各指示に対する動作：

- `robot_order` の `pick`/`drop`/`move`/`charge`：`nodes` の各要素に1つのノードを置き、最後のノードにアクション（`charge` なら `startCharging`）をつけて `order` を公開します。指示は、オンラインで空いている最初のロボットに送られます。
- `robot_order` の `cancel`：その指示を持っているロボットに、`cancelOrder` つきの `instantActions` を公開します。
- イベント `robot_state`：作業中は `moving`、終わると `arrived`、`error`（致命的エラー、アクション失敗、接続断、報告なし）、`charging`、`idle`。

### コンベヤーとソーター（アダプター `opcua-plc` と `modbus-plc`、種類 `conveyor` と `sorter`）

```mermaid
sequenceDiagram
  participant W as WMSとゲートウェイ
  participant P as PLC
  W->>P: 要求：コンテナ、レーン、Seq
  P-->>W: AckSeq = Seq、2秒以内に
  Note over W,P: 時間内にAckSeqがない：PLCが受け付けなかったので、保守担当に知らせる
  P->>W: 確認：コンテナ、実際のレーン、okと理由、Seq + 1
  W-->>P: AckSeq = Seq
  Note over W,P: レーン満杯や存在しないレーンでok = 0：箱はリジェクトへ行き、例外ができる
```

#### PLCのプログラマーへ：3つのメールボックス

WMSが直接モーターを制御することは決してありません。使うのは、シーケンス番号つきの3つのメールボックスだけです。

1. **要求**（WMSが書く）：コンテナ、レーン、最後に `Seq`。PLCは要求を追跡処理に取り込んだら、`Seq` を `AckSeq` にコピーします。WMSはそのコピーを待ち（既定は2秒）、その前に次の要求を書くことはありません。
2. **確認**（PLCが書く）：箱が分岐装置を通過したとき（または通過できなかったとき）、PLCはコンテナ、実際のレーン、ok（1/0）、理由、最後に `Seq` + 1を書きます。`Seq ≠ AckSeq` の間はメールボックスが使用中なので、PLCは次の確認を自分のキューに保持します。WMSは読み取って知らせ、`AckSeq = Seq` を書きます。
3. **トンネルのスキャナー**（任意、PLCが書く）：データと `Seq`。確認と同じです。

シーケンスは1から32000まで進み、1に戻ります。ゼロは「一度も使っていない」という意味です。

#### OPC UA

```json
{
  "deviceCode": "SORTER-01",
  "endpointUrl": "opc.tcp://192.168.10.5:4840",
  "securityMode": "SignAndEncrypt",
  "securityPolicy": "Basic256Sha256",
  "username": "wms-gateway",
  "passwordEnv": "OPCUA_PASSWORD_SORTER01",
  "nodePrefix": "ns=3;s=WMS",
  "laneType": "Int16"
}
```

既定の変数（`<prefijo>.` ＋名前）。どれも `nodes` で変えられます（PLCが変数に別の名前をつけている場合に便利です。たとえばデータブロックごとに引用符をつける場合：`"nodes": { "requestSeq": "ns=3;s=\"WMS\".\"Req\".\"Seq\"" }`）。

| メールボックス | 変数 | 型 |
|---|---|---|
| 要求 | `Request.Container`、`Request.Lane`、`Request.Seq`。PLCが `Request.AckSeq` を書く | String、`laneType`、`seqType` |
| 確認 | `Confirm.Container`、`Confirm.Lane`、`Confirm.Ok`、`Confirm.Reason`、`Confirm.Seq`。WMSが `Confirm.AckSeq` を書く | String、`laneType`、Boolean、String、`seqType` |
| スキャナー | `Scan.Data`、`Scan.Seq`。WMSが `Scan.AckSeq` を書く | String、`seqType` |

`seqType` の既定は `Int32`、`laneType` の既定は `String` です。`"scanner": false` にすると、スキャナーは読みません。OPC UAクライアント（`node-opcua-client`）は別にインストールします：`pnpm --filter @almacen/gateway add node-opcua-client`。初回にゲートウェイの証明書を作るので、PLC側でそれを信頼済みにする必要があります（ゲートウェイ側でもPLCの証明書を信頼済みにします）。

#### Modbus TCP

```json
{
  "deviceCode": "BANDA-01",
  "host": "192.168.10.6",
  "port": 502,
  "unitId": 1,
  "lanes": { "RAMPA-NORTE": 1, "RAMPA-SUR": 2, "RECHAZO": 99 }
}
```

既定のホールディングレジスタの割り当て（アドレス0＝最初のレジスタ。PLCのマニュアルが40001や1から番号をつけている場合は、その分を引いてください）：

| レジスタ | 内容 | 書く側 |
|---|---|---|
| 0-9 | 要求のコンテナ（ASCII、1レジスタに2文字、20文字） | WMS |
| 10 | 指定したレーン（番号） | WMS |
| 11 | 要求のSeq | WMS |
| 12 | 要求のAckSeq | PLC |
| 20-29 | 確認したコンテナ | PLC |
| 30 | 実際のレーン | PLC |
| 31 | Ok（1＝はい、0＝いいえ） | PLC |
| 32 | 理由コード（0＝なし） | PLC |
| 33 | 確認のSeq | PLC |
| 34 | 確認のAckSeq | WMS |
| 40 | スキャナーのSeq | PLC |
| 41 | スキャナーのAckSeq | WMS |
| 42 | 読み取りの文字数 | PLC |
| 43-74 | 読み取り（ASCII、64文字） | PLC |

オプション：`requestBase`、`confirmBase`、`scanBase`（スキャナーなしなら `null`）、`containerRegs`、`scanRegs`、`byteSwap`（文字が入れ替わって出る場合。「AB」が「BA」になるなど）、`reasonCodes`（既定は1＝存在しないレーン、2＝レーン満杯、3＝読み取りなし、4＝寸法外の箱、5＝分岐装置に届かなかった）、`pollMs`（100）、`acceptTimeoutMs`（2000）、`timeoutMs`（1000）。

### ランプのモジュール（アダプター `light-modules`、種類 `light_module`）

```mermaid
flowchart LR
  A(["light_on：ロケーション、数量、<br/>色"]) --> B["ランプが点灯"]
  B --> C["作業者が取り、<br/>確認ボタンを押す"]
  C --> D{"指示どおりの数量を確認した？"}
  D -->|はい| E(["pick.confirm"])
  D -->|少ない| F(["short：欠品"])
  B -.->|コントローラーに接続なし| X["ネットワークケーブルを確認"]
```

```json
{
  "deviceCode": "LUCES-01",
  "host": "192.168.10.20",
  "port": 7000,
  "framing": "line",
  "templates": { "on": "ON;{address};{qty};{color};{text}", "off": "OFF;{address}", "test": "" },
  "ackPattern": "^ACK;(?<address>[^;]+);(?<qty>\\d+)(?:;(?<short>[01]))?$",
  "slots": { "A-01-01": "101", "A-01-02": "102" },
  "colors": { "verde": "G", "rojo": "R" }
}
```

- コントローラーのマニュアルにある形式を `templates` にコピーします。変数：`{address}`、`{qty}`、`{color}`、`{text}`。
- `ackPattern` は確認ボタンを認識します。名前つきグループ：`address`（必須）、`qty`、`short`（1＝欠品）。作業者が指示より少ない数量で確認すると、コントローラーが欠品の印をつけなくても、WMSは `short: true` を受け取ります。
- `framing`：`line`（行末）または `stx_etx`（0x02 ... 0x03）。
- `unsafeChars`（`;|,`）：値から取り除く文字です。テキストに別のメッセージを紛れ込ませられないようにします。

### 音声（アダプター `voice-tcp`、種類 `voice`）

```mermaid
sequenceDiagram
  participant W as WMSとゲートウェイ
  participant V as 音声サーバー
  W->>V: speak：テキストと、聞き取りたい内容
  V-->>W: confirm：作業者の言葉と作業
  V-->>W: error、たとえばセッションのない作業者
  V-->>W: heartbeat
```

```json
{ "deviceCode": "VOZ-01", "host": "192.168.10.30", "port": 7100 }
```

ゲートウェイは音声サーバーに接続し、1つのメッセージにつき1行のJSON（UTF-8）でやり取りします。

```text
gateway -> voz: {"type":"speak","id":"<uuid>","operator":"OP-07","text":"Pasillo 3, nivel 2","expect":"42"}
voz -> gateway: {"type":"confirm","operator":"OP-07","words":"42","replyTo":"<uuid>","taskId":"<uuid opcional>"}
voz -> gateway: {"type":"error","replyTo":"<uuid>","reason":"operador sin sesión"}
voz -> gateway: {"type":"heartbeat"}
```

上はやり取りされるメッセージそのものです（text は作業者に読み上げる文で、ここでは「通路3、2段目」、reason は「セッションのない作業者」という意味です）。

音声システムが独自の形式を使う場合は、システムとゲートウェイの間に小さな変換プログラムを置くか、同じインターフェースで新しいアダプターを書いてください。

### セキュリティ（本番では必須）

- 工場の機器は専用のネットワークに置き、インターネットにはつなぎません。両方のネットワークが見えるのはゲートウェイのパソコンだけで、WMSへはHTTPSでしか出ません。
- パスワードはゲートウェイのパソコンの環境変数にだけ置きます。設定には変数の**名前**（`passwordEnv`）を書きます。
- MQTTはTLS（`mqtts://`）で、ロボットごとにユーザーを分けます。OPC UAは `SignAndEncrypt` で。
- Modbus、ランプ、音声は暗号化しません。工場のネットワークの外に決して出さないでください。PLCでは、書き込み可能にするのはメールボックスのレジスタだけにします。

### 業務で使う前に（実機でのテスト）

1. ゲートウェイを機器に接続し、ガイドからテストの指示を実行します。
2. ロボット：短い `move`、`pick` を1つずつ送り、1つを途中でキャンセルします。
3. ソーター：20箱を別々のレーンに、1箱を満杯のレーンに、1箱を存在しないレーンに送り、22件の確認が重複なしに届くことを確認します。
4. ランプ：5つのモジュールを点灯し、1つは全数で、1つは欠品で確認します。
5. 音声：作業者との完全な対話を1回と、数字を間違えた対話を1回。
6. ネットワークケーブルを30秒抜いて、また挿します。ゲートウェイが知らせ、自動で復旧するはずです。

### 別のメーカーやプロトコルを追加する

`apps/gateway/src/adapters/<nombre>.ts` を作り、`@almacen/device-contract` の `DeviceAdapter`（`name`、`kinds`、`start`、`send`、`stop`）を実装するクラスを書きます。あわせて、`src/simulators/<nombre>.ts` にシミュレーターを、`test/<nombre>.test.ts` に、各イベントを `DeviceEvent.parse` で検証するテストを作ります。このマニュアルの5つのうち、いちばん近いものを手本にしてください。
