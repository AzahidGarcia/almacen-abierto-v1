# 页面与 RF 扫码枪

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/ui.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：0 · 查询：3

## 查询（只读）

### `view.rf_scan`

扫码枪刚扫到的商品的已知信息：是否管理批次、效期、序列号、称重或温度，以及（带 receiptId 时）ASN 中该商品还差多少没收。用于不询问不适用的步骤。

只读。权限：`view.lookup`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 是 |
| `code` | 文本 (1 到 120 个字符) | 是 |
| `receiptId` | 文本 (格式 uuid) | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rf_scan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.rf_speed`

你所在仓库当前生效的 RF 扫码枪提速快捷方式（哪些步骤自动跳过）。

只读。权限：`me.view`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.rf_speed
Content-Type: application/json

{
  "input": {}
}
```

### `view.theme`

当前的视觉主题；如有主题包（变量和 CSS），放在 "paquete" 中。

只读。权限：`me.view`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.theme
Content-Type: application/json

{
  "input": {}
}
```
