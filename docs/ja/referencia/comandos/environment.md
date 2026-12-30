# environment

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/environment.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：0 · クエリ：2

## 照会（閲覧のみ）

### `view.environment_compare`

設定パッケージをこの環境と比較します：新規、変更（変更前と変更後）、移行先のみ、競合。試し実行はしません。POST /api/environment/compare と `pnpm entorno:comparar` では、各変更の試し実行もします。

閲覧のみ。権限：`environment.compare`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `paquete` | 任意 | はい |  |
| `archivarSobrantes` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.environment_compare
Content-Type: application/json

{
  "input": {
    "paquete": null
  }
}
```

### `view.environment_export`

この環境の設定とマスターデータを、コードで識別するパッケージにして（ID、トークン、個人データなし）、別の環境へ持っていきます。セクション：roles、duenos、clases、familias、tipos_ubicacion、almacenes、zonas、ubicaciones、articulos、grupos_almacenaje、grupos_asignaciones、compatibilidad、campos_personalizados、ajustes、reglas_propias、plantillas_ola、equipos、vistas_por_rol、disenos。

閲覧のみ。権限：`environment.export`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `secciones` | テキストのリスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.environment_export
Content-Type: application/json

{
  "input": {}
}
```
