# アクセシビリティ

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/accessibility.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：1 · クエリ：1

## コマンド

### `me.set_accessibility`

アクセシビリティの設定（コントラスト、文字、音、振動、音声、セッションの警告）を保存します。変わるのは自分の画面の見え方と聞こえ方だけです。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `me.set_accessibility` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `prefs` | オブジェクト | はい |  |
| `prefs.contrast` | 次のいずれか：`normal`, `alto`, `alto-oscuro` | いいえ |  |
| `prefs.textScale` | 数値 (≥ 1, ≤ 2) | いいえ |  |
| `prefs.reduceMotion` | はい・いいえ | いいえ |  |
| `prefs.sound` | はい・いいえ | いいえ |  |
| `prefs.soundVolume` | 数値 (≥ 0.1, ≤ 1) | いいえ |  |
| `prefs.vibration` | はい・いいえ | いいえ |  |
| `prefs.voice` | はい・いいえ | いいえ |  |
| `prefs.voiceConfirm` | はい・いいえ | いいえ |  |
| `prefs.voiceRate` | 数値 (≥ 0.5, ≤ 2) | いいえ |  |
| `prefs.sessionWarningMinutes` | 整数 (≥ 1, ≤ 120) | いいえ |  |
| `replace` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/me.set_accessibility
Content-Type: application/json

{
  "input": {
    "prefs": {}
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): 人のみ。

## 照会（閲覧のみ）

### `view.my_accessibility`

あなたのアクセシビリティ設定と、組織のセッション時間。

閲覧のみ。権限：`me.view`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.my_accessibility
Content-Type: application/json

{
  "input": {}
}
```
