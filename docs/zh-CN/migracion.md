<!-- fuente: docs/migracion.md 8905f3850217 -->
# 迁移指南

[Español](../migracion.md) · [English](../en/migracion.md) · **简体中文** · [日本語](../ja/migracion.md) · [Português](../pt-BR/migracion.md) · [Deutsch](../de/migracion.md)

## 导入顺序

“数据迁移”页面（或 `view.import_plan`）会显示顺序和各列：
仓库 → 货主 → 供应商/客户/承运商 → 商品类别
→ 库区 → 库位 → 商品 → 补货规则 → 期初库存
→ ASN → 订单。按别的顺序导入会失败，并给出清楚的提示
（例如“库位不存在”）。

## 模板

每一步都可以下载 Excel 或 CSV 模板。模板和校验命令用的是同一个结构定义，
所以不会过时。规则：

- 表单里带 `*` 的列是必填的。
- 简单列表（例如多个条码）用 `|` 分隔。
- 对象写成 `shipTo.city`、`shipTo.name`……
- 订单和 ASN：每个明细行占一行（`lines.sku`、`lines.qty`）；
  表头相同的行会合并成一个订单。
- 日期用 `AAAA-MM-DD`（Excel 日期会自动转换）。
- 每个文件最多 20 000 行。

## 检查、应用和回退

1. 上传文件：系统读取后显示预览。未知的列会被拒绝
   （这样表头写错不会被悄悄忽略）。
2. **新建批次并检查**：每一行都以试运行方式执行；什么都不保存。你会看到
   哪些行失败、为什么，以及行号。
3. **应用**：把每一行当作它对应的正常命令来执行，带着自己的幂等键
   （重试不会产生重复）。期初库存要由另一个人审批。
4. **回退**（需审批）：库存通过反向流水恢复，
   商品和库位被归档，订单和 ASN 被取消。
   什么都不删除，一切都留在审计记录里。

通过 API：`POST /api/import/parse` `{ command, fileName, contentBase64 }` →
`import.create` → `import.apply` → `import.revert`。
