<!-- fuente: docs/migracion.md 8905f3850217 -->
# Migration guide

[Español](../migracion.md) · **English** · [简体中文](../zh-CN/migracion.md) · [日本語](../ja/migracion.md) · [Português](../pt-BR/migracion.md) · [Deutsch](../de/migracion.md)

## Load order

The Migration screen (or `view.import_plan`) shows the order and the columns:
warehouses → owners → suppliers/customers/carriers → item
classes → zones → locations → items → replenishment rules → opening
inventory → ASN → orders. Loading in a different order fails with a clear message
(for example "the location doesn't exist").

## Templates

Download the Excel or CSV template for each step. They come from the same schema that
validates the commands, so they can't fall out of date. Rules:

- Columns marked with `*` on the form are required.
- Simple lists (for example several barcodes) are separated with `|`.
- Objects go as `shipTo.city`, `shipTo.name`…
- Orders and ASNs: one row per line (`lines.sku`, `lines.qty`); rows with
  the same header are combined into a single order.
- Dates as `AAAA-MM-DD` (YYYY-MM-DD; Excel dates are converted automatically).
- At most 20 000 rows per file.

## Validate, apply and revert

1. Upload the file: it's read and a preview is shown. Unknown
   columns are rejected (so a header mistake doesn't get lost).
2. **Create batch and validate**: each row runs as a dry run; nothing is saved. You'll see
   which rows fail and why, with their row number.
3. **Apply**: runs each row as its normal command, with its idempotency
   key (retrying doesn't duplicate anything). Opening inventory is approved by another
   person.
4. **Revert** (with approval): inventory goes back through reverse
   movements, items and locations are archived, and orders and ASNs are cancelled.
   Nothing is deleted and everything stays in the audit log.

Via the API: `POST /api/import/parse` `{ command, fileName, contentBase64 }` →
`import.create` → `import.apply` → `import.revert`.
