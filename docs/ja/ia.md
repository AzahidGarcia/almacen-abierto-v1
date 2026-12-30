<!-- fuente: docs/ia.md 996544d93d5f -->
# almacen-abiertoのAI

[Español](../ia.md) · [English](../en/ia.md) · [简体中文](../zh-CN/ia.md) · **日本語** · [Português](../pt-BR/ia.md) · [Deutsch](../de/ia.md)

## すでに入っているもの（生成AIなし）

スプレッドシートで説明できる古典的な統計です：
需要予測（週の季節性を考慮した指数平滑法）と、安全在庫を含む発注点、
人とロケーションごとの異常な在庫調整の検出（zスコア）、
ピッキングの頻度にもとづくロケーション変更の提案（スロッティング）。

## 任意のAIアシスタント（既定ではオフ）

- **質問する**：「今月期限が切れるロットは？」。AIアシスタントは、あなたが使える
  読み取り専用のクエリから1つを選び、あなたの権限で実行して、
  結果を要約します。SQLを書くことはなく、あなたが見られる以上のものも見ません。
- **提案する**：「A-01からB-02へ10ケース移動して」。コマンドを提案して
  試し実行します。何も保存しません。実行するかどうかはあなたが決めます。
  破壊的なコマンドやユーザー関連のコマンドは、そもそも候補に出しません。

有効にするには：

1. サーバーで：`AI_PROVIDER=anthropic`（`ANTHROPIC_API_KEY`とともに）、または
   `AI_BASE_URL`と`AI_MODEL`とともに`AI_PROVIDER=openai-compatible`（OpenAI、
   ローカルのOllama、LM Studio、vLLM）。Ollamaならデータはあなたのネットワークの外に出ません。
2. 設定で：組織に対して`ai.enabled = true`。
3. 使うロールに権限`ai.ask`と`ai.propose`。

モデルに送るデータは質問ごとに20 KBに切り詰められ、モデルはそれを命令ではなく
データとして扱うよう指示されます。

## 対話型のAIアシスタント（チャットボット）

どの画面でも使えるチャットパネルです（バーの**AIアシスタント**ボタン）：
質問、画面上での確認つきの提案（本番ではCONFIRMARの入力）、
マニュアルを使った手順の案内、エラーの追跡、フローの設計、
テスト環境や開発環境でのシナリオのテスト。組織ごとに
プロバイダーを選べます（Anthropic、OpenAI互換、またはOllama、
vLLM、llama.cppによるローカルモデル）。すべて[docs/manuales/chatbot.md](manuales/chatbot.md)にあります。

## AIアシスタントでコードを合わせ込む

ルートの[AGENTS.md](../../AGENTS.md)は、どのアシスタント（Claude、
Codex、Copilot、Cursor…）に対しても、破ってはいけないルール、コマンド、そして
変更の内容に応じてどのファイルを見るかを説明します。`CLAUDE.md`はそれを読み込むだけです。
ルール：変更はすべてコマンド、在庫は移動するものであって編集しない、
何も削除しない、パラメーター化したSQL、シンプルでコメントつきのコード、
コマンドごとのテスト。コアに触れずに済むよう、変更は`local`層に頼んでください。
そうすれば衝突なしにアップデートできます。

### コマンドの見た目

```ts
r.command({
  name: 'modulo.accion',
  description: 'Qué hace, en lenguaje claro.',
  input: z.object({ warehouseCode: z.string(), ... }),
  async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
  async handler(ctx, i) {
    // ... ctx.tx、applyMovement(ctx, ...)、ctx.audit(...)、ctx.emit(...) を使う
    return { ok: true };
  },
});
```

### コアに触れずにカスタマイズする方法

`apps/server/src/local/index.ts`で：

```ts
r.extend('receipt.receive_line', {
  layer: 'local',
  async before(ctx, input) { /* validación propia */ },
});
```

（上のコメント validación propia は「独自の検証」という意味です。）

## プロンプトの例

次のどれかをAIアシスタントに貼り付けてください（`AGENTS.md`と`docs/MAPA.md`を
コンテキストとして渡します）。どれも変更をどこに入れ、どうテストするかをすでに書いて
あるので、結果が上のルールを守るようになります。

- 「クラスLÁCTEOSの入庫に温度の項目を追加して。そのクラスでだけ
  必須にすること。多階層の設定か独自ルールで行い（コアのコードではなく）、
  `apps/server/test`にテストを追加して。」
- 「`local`層で、品目が規制品のときは`inventory.adjust`がメモを
  必須にするようにして。メッセージには`invalid()`を使い、拒否される場合と
  通る場合を示すテストをつけて。」
- 「ピッキングのRF画面に、カート番号を入力する任意のステップを追加して。
  コマンド`pick.confirm`の実際の項目でなければならない。
  `ui.test.ts`を実行して、バリエーションが有効か確認して。」
- 「在庫のデータソースを使って、保存済みレポート『30日以内に期限切れ』を作り、
  手書きのSQLなしで、ロールsupervisorと共有して。」
- 「うちのERPをつないで：メッセージ`pedido@1`から`order.create`へのマッピングを公開し、
  `mapping.test`でこのサンプルのJSONを使ってテストして、有効にする前に
  足りない項目を教えて。」
- 「新しいコマンド`inventory.relabel_bulk`が必要です。技術マニュアルのレシピ17.1に
  従い、在庫移動はすべて`applyMovement`を通し、権限の
  否定テストを追加して。」
