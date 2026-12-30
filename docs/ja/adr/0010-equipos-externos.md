<!-- fuente: docs/adr/0010-equipos-externos.md 69f5214367c2 -->
# ADR 0010：外部の自動化機器（ロボット、コンベヤー、ライト、音声）

[Español](../../adr/0010-equipos-externos.md) · [English](../../en/adr/0010-equipos-externos.md) · [简体中文](../../zh-CN/adr/0010-equipos-externos.md) · **日本語** · [Português](../../pt-BR/adr/0010-equipos-externos.md) · [Deutsch](../../de/adr/0010-equipos-externos.md)

日付：2026-12-23 · ステータス：ロボット（VDA 5050）、PLC（OPC UAと
Modbus TCP）、ライトモジュール、音声について承認済み。すべて**シミュレーターでのみテスト済み**です。

コード：`apps/gateway/src/adapters/`（`vda5050.ts`、`opcua-plc.ts`、
`modbus-plc.ts`、`light-modules.ts`、`voice-tcp.ts`）、そのシミュレーターは
`apps/gateway/src/simulators/`、テストは`apps/gateway/test/`にあります。
マニュアル：[docs/manuales/equipos/automatizacion.md](../manuales/equipos/automatizacion.md)。

## 背景

自動化された倉庫にあるのは、ハンディスキャナーとプリンターだけではありません。
仕分け装置（ソーター）つきのコンベヤー、ピッキングを案内するライトモジュール、
音声ヘッドセットをつけた作業者、自律移動ロボット（AMR/AGV）があります。
オーナーからの問いは、almacen-abiertoをそうした機器に「技術者にもそうでない人にも
簡単なやり方で」つなげられるか、というものでした。

制約：

- WMSがメーカーごとのプロトコルを覚えてはいけません。そうすると、新しい機器のたびに
  コアに手が入り、1つのアダプターの不具合でサーバーが落ちる可能性があります。
- 現場のネットワーク（OT：PLC、ロボット）を、オフィスのネットワークやインターネットに
  さらしてはいけません。倉庫を人質に取る攻撃は、たいていそこから入ってきます。
- ここにあるものは、ほとんどが物理的な機器なしではテストできません。実機でテストして
  いないものは、そうはっきり書く必要があります。

## 決定

### 1. コントラクト、ゲートウェイ、アダプター

```
 WMS (servidor) <-- HTTPS, token por equipo --> gateway (en el almacén) <-- protocolo de planta --> equipo
                   contrato @almacen/device-contract                         adaptador por protocolo
```

（図の意味：WMS（サーバー）とゲートウェイ（倉庫内）は機器ごとのトークンつきHTTPSで、ゲートウェイと機器は現場のプロトコルでつながります。前者の取り決めがコントラクト @almacen/device-contract、後者がプロトコルごとのアダプターです。）

- **コントラクト**（`apps/device-contract`）：イベント（機器がWMSに伝えること）と
  オーダー（WMSが機器に頼むこと）。サーバーが知っているのはこれだけです。
- **ゲートウェイ**（`apps/gateway`）：倉庫内のコンピューターで、現場のネットワーク側に
  置いて動かすプロセスです。現場のネットワークとWMSをつなぐ**唯一の橋**です。
  このウェーブの別のブランチで作っています。
- **アダプター**：メーカーごとではなく、オープンなプロトコルごとに1つ。それぞれが
  `DeviceAdapter`（`start`、`send`、`stop`）を実装して変換します。アダプターが
  失敗しても、失敗するのはその機器だけで、WMSは止まりません。

コントラクトの変更（最小限で後方互換）：`robot_order`は、実行中のオーダーを取り消すための
`action: 'cancel'`を受け付けます（VDA 5050では即時アクション`cancelOrder`にあたります）。
古いメッセージも引き続き有効です。

### 2. ロボット：VDA 5050バージョン2.x

VDA 5050は、ドイツ自動車工業会によるオープンな標準で、上位システムが
メーカーを問わずAGV/AMRにMQTTで作業を送るためのものです。バージョン2.1の定義どおりに使います。

| MQTTトピック`uagv/v2/<fabricante>/<serie>/...` | 発行者 | ここでの使い方 |
|---|---|---|
| `order` | ゲートウェイ | `robot_order` → ノード（sequenceIdは偶数）とエッジ（奇数）、すべて`released`。アクションは最後のノードに置きます：`pick`/`drop`（`stationType`と`loadType`つき）、`startCharging`、または`move`ならなし。 |
| `instantActions` | ゲートウェイ | `cancel`つきの`robot_order` → `cancelOrder`。 |
| `state` | ロボット | → `robot_state`：`FATAL`のエラーがあるか最後のアクションが`FAILED`なら`error`。`nodeStates`が空になり最後のアクションが`FINISHED`なら`arrived`。それ以外は`charging`、`moving`、`idle`。何かが変わったときだけ出します。 |
| `connection`（retain、QoS 1） | ロボットまたはブローカー（Last Will） | `CONNECTIONBROKEN`または`OFFLINE` → `robot_state` `error`。 |
| `visualization`、`factsheet` | ロボット | まだ使っていません。 |

接続の喪失：`connection`トピックに加えて、65秒間`state`を出さないロボットは監視役が
接続喪失とみなします（標準では少なくとも30秒ごとの発行を求めています）。また、
ゲートウェイがブローカーとの接続を失うと、そのすべてのロボットについてエラーを通知します。

割り当て：コントラクトはどのロボットかを指定しません。アダプターは、オンラインで空いている
最初のロボットにオーダーを渡します。細かい割り当て（ゾーン、バッテリー、距離）が必要なら、
後からコントラクトに任意の`robotId`を追加できます。

2.xを選んだのは、このウェーブの計画で求められたもので、市場での実績も最も長い（2022年から）
ためです。3.0は2025年に公開されました（公式リポジトリはすでに3.0.1）。そちらへの移行は、
実際のロボットが求めたときに、別のアダプターかバージョンのオプションとして行います。

**MassRobotics AMR Interoperability Standard。** これも別のオープンな標準ですが、
**状態の報告**だけのものです（`identityReport`と`statusReport`、`operationalState`は
`navigating`、`idle`、`charging`、`offline`、
`manualOverride`など）。複数メーカーのロボットを共通の地図上で見るためのもので、
作業を送るためのものではありません。実装はしていません。必要なら、`operationalState`を
`robot_state`に対応づける読み取り専用のアダプターになります
（`navigating` → `moving`、`idle` → `idle`、`charging` → `charging`、
`offline`/`disabled` → `error`）。

### 3. コンベヤーとソーター：OPC UAまたはModbus TCPによるPLC

WMSはモーターやセンサーを制御しません。それはPLCの仕事です。WMSは「この箱はレーンXへ」と
伝えるだけで、PLCが何が起きたかを確認します。メーカーに依存しないように、
**シーケンス番号つきのメールボックス**によるやり取りを定めました。PLCのプログラマーなら
誰でも知っている「ハンドシェイク」のパターンです。

- 要求（WMS → PLC）：コンテナ、レーン、`Seq`。PLCは受け付けると`Seq`を
  `AckSeq`にコピーします。
- 確認（PLC → WMS）：コンテナ、レーン、ok、理由、`Seq`。WMSは読み取ると`AckSeq`を
  書き込み、それまでPLCは次の確認を出しません。
- トンネルスキャナー（PLC → WMS）：データと`Seq`/`AckSeq`。確認と同じです。

こうすれば、ゲートウェイやPLCが再起動しても、確認が失われたり重複したりしません。
ロジックは1つ（`PlcHandshake`）で、変わるのは変数だけです。

- **OPC UA**（IEC 62541、`opcua-plc.ts`）：名前つきの変数
  （`ns=2;s=WMS.Request.Seq`、設定可能）。セキュリティの既定は、`Basic256Sha256`とユーザーを
  使う`SignAndEncrypt`。`None`は明示的に指定したときだけです。クライアントは
  `node-opcua-client`で、このアダプターを使うときだけ読み込みます
  （大きいため。「パッケージ」を参照）。
- **Modbus TCP**（`modbus-plc.ts`）：設定可能なマップを持つholding register。
  文字列はレジスタあたり2文字のASCII、レーンは名前のマップつきの数値、
  理由はコードです。Modbusのクライアント（ファンクション03、06、16）は、公開されている
  仕様をもとにここで書いた、依存関係なしの約100行です。

**PackML**（OPC 30050、ISA-TR88.00.02）は機械の状態を標準化します
（モード、Execute/Held/Abortedなどの状態、コマンド・状態・アラームのPackTags）。
コンベヤーが動いているか止まっているかを知るのには合いますが、「この箱を振り分ける」は
定義していないので、振り分けには使いませんでした。改善案として残します：
PackMLのコンベヤーの`Status.StateCurrent`を読み、ハートビートとして報告すること。

### 4. ライトモジュール（pick/put-to-light）

オープンな標準はありません。コントローラーはそれぞれ独自のテキストをTCPで話します。
アダプター`light-modules.ts`は**テンプレート**（`on`、`off`、
`test`）と、確認ボタン用の正規表現（グループ`address`、
`qty`、`short`）で設定します。フレームは改行区切りかSTX/ETX。値は
（制御文字や区切り文字を除いて）きれいにするので、テキストで別のメッセージを
注入することはできません。作業者が指示より少ない数を確認すると、`light_ack`は
`short: true`（欠品）つきで出ます。

### 5. 音声

WMSと音声サーバーの間にも、オープンな標準はありません。メッセージ1つにつきJSON1行の
シンプルな方式（`speak` → `confirm`/`error`/`heartbeat`）を定め、マニュアルに記載しました。
小さな変換役を置けば、どの音声サーバーの前にも置けます。`expect`も送るので、
音声サーバーはWMSに問い合わせずに質問を繰り返せます。最終的な検証は引き続きWMSが行います。

### パッケージ

- `mqtt`（MQTT.js、5.16.1）：このウェーブのゲートウェイにすでに入っています。
- `node-opcua-client`：**任意**で、lockfileには入っていません。`opcua-plc`を使うときだけ
  `import()`で読み込みます。インストールは
  `pnpm --filter @almacen/gateway add node-opcua-client`。ネットワーク越しのOPC UA
  シミュレーターは`node-opcua`を使います（これも任意）。
- Modbus、ライト、音声：`node:net`だけで、パッケージは不要です。

## テストしたことと、実機での検証が残っていること

| 要素 | テスト | 方法 | 実機で残っていること |
|---|---|---|---|
| VDA 5050 | シミュレーション | メモリー上のブローカーとシミュレーションのロボットで10件のテスト。さらに、実際のMQTTブローカー（aedes）と同じシミュレーションのロボットで手動の実行を1回：オーダー、到着、取り消し | VDA 5050 2.xの実際のロボット：ノード名と地図、メーカーが求める`pick`/`drop`のパラメーター、`state`のタイミング、エッジの途中での`cancelOrder`の挙動、TLSとロボットごとのユーザーを使うブローカー。 |
| OPC UA | シミュレーション | メモリー上のセッションで9件のテスト。さらに、実際のOPC UAサーバー（node-opcua）と実際のクライアントで、セキュリティ`None`の手動の実行を1回 | 実際のPLC（たとえば、S7-1500や、OPC UAサーバーを持つTwinCATのコントローラー）：証明書と相互の信頼、`SignAndEncrypt`、PLCのプログラムの実際のデータ型、サイクルタイム。 |
| Modbus TCP | シミュレーション | ローカルのポートで動く実際のModbus TCPサーバー（シミュレーター）に対して9件のテスト | Modbus TCPを持つ実際のPLC（たとえば、Modicon）：文字列のバイト順（`byteSwap`）、マニュアルに従ったアドレスの起点（0か1か）、ユニット。 |
| ライト | シミュレーション | TCPでシミュレーションしたバーに対して9件のテスト | 実際のコントローラー：その形式をテンプレートに写すこと、ボタンのタイミング、同じモジュールに2つの出荷オーダーがあるときの動き。 |
| 音声 | シミュレーション | シミュレーションの音声サーバーに対して6件のテスト | 実際の音声サーバー（ヘッドセットとベルトの端末を使うタイプのシステム）：その形式から私たちの形式への変換役を書くこと、対話ごとの遅延。 |

計測して**いない**もの：実機でのエンドツーエンドの遅延、ソーターで1分あたり何百箱もの
負荷。

## セキュリティ

- **ネットワークの分離。** PLC、ロボット、コントローラーは現場のネットワーク（OT）に置き、
  オフィスのネットワークから分離して、インターネットへの出口を持たせません（NIST SP 800-82 r3と
  IEC 62443のゾーンモデル）。両側に足をかけている機器はゲートウェイ**だけ**です。現場側には
  機器のプロトコルで話し、WMS側にはトークンつきの外向きHTTPSだけを使います。
  WMSが現場に向けて接続を開くことはありません。
- **PLCでの最小権限。** WMSが書き込むのは要求のメールボックスと`AckSeq`だけで、
  PLCのロジック、出力、モードには触れません。OPC UAでは、ゲートウェイのユーザーには
  それらの変数だけに書き込み権限を与えてください。Modbusには権限がありません。
  PLC側で書き込めるレジスタの範囲を制限し、PLCが対応していればModbus/TCP Security（TLS、ポート802）を使ってください。
- **機器ごとの認証情報。** プロトコルが許すなら、ロボット、PLC、コントローラーはそれぞれ
  自分のユーザーを持ちます（ロボットごとのMQTTユーザー、ゲートウェイごとのOPC UAユーザー）。
  パスワードは設定に書きません。それを持つ環境変数の名前（`passwordEnv`）を書きます。
  各機器はトークンつきでWMSに登録します（保存するのはハッシュだけです）。
- **暗号化のないプロトコル。** Modbus TCPと、ライトと音声のテキストプロトコルは平文です。
  現場のネットワークの中にとどめてください。本番ではMQTTとOPC UAは
  TLS／`SignAndEncrypt`を使う必要があります。
- **信頼できない入力。** 機器から届くものはすべてコントラクト（zod）で検証し、
  コントラクトの長さに切り詰めます。壊れたメッセージは無視します。テンプレートは
  区切り文字を取り除いて、メッセージの注入を防ぎます。
- **トレーサビリティ。** オーダーとイベントにはそれぞれ一意のIDがつき、コントラクトが
  求めるとおりサーバーに記録されます（誰が、何を、いつ、結果）。

## 結果

- これらのプロトコルのどれかを話す限り、ロボット、ソーター、ライトのバー、音声システムの
  追加は設定であり、コードではありません。
- 独自プロトコルのメーカーには新しいアダプター（またはライトと音声の汎用アダプターの前に
  置く変換役）が必要です。コアは変わりません。
- 特定の機器について「対応済み」と言う前に、上の表のテストを実機で行う必要があります。
  それまでは、適合マトリクスでは「シミュレーション」と表示します。

## 出典

- VDA 5050バージョン2.1.0（VDAの公式PDF）：https://vda.de/dam/jcr:f0c9c019-1506-4dee-998a-e92723fbf025/VDA5050-V2p1p0.pdf — トピック（6.3）、発行者とQoS（6.5）、retainの`connection`、`cancelOrder`、アクション`pick`/`drop`/`startCharging`、少なくとも30秒ごとの`state`。
- VDA 5050の公式リポジトリ（公開済みのバージョンとJSONスキーマ）：https://github.com/VDA5050/VDA5050
- MassRobotics AMR Interoperability Standard（JSONスキーマ）：https://github.com/MassRobotics-AMR/AMR_Interop_Standard 、発表：https://www.massrobotics.org/autonomous-mobile-robot-standards-published-by-massrobotics/
- OPC UA、OPC Foundationのリファレンス仕様：https://reference.opcfoundation.org/
- OPC 30050 PackML：https://reference.opcfoundation.org/PackML 、概要は https://reference.opcfoundation.org/specs/OPC-30050/4.2
- Modbusの仕様（Application Protocol V1.1b3、Messaging Implementation Guide、Modbus Security Protocol）：https://modbus.org/modbus-specifications
- NIST SP 800-82 Rev. 3, Guide to Operational Technology (OT) Security：https://csrc.nist.gov/pubs/sp/800/82/r3/final
