<!-- fuente: docs/adr/0004-seguridad-como-eje.md 5216f68fecd1 -->
# ADR 0004：セキュリティはフェーズではなく軸

[Español](../../adr/0004-seguridad-como-eje.md) · [English](../../en/adr/0004-seguridad-como-eje.md) · [简体中文](../../zh-CN/adr/0004-seguridad-como-eje.md) · **日本語** · [Português](../../pt-BR/adr/0004-seguridad-como-eje.md) · [Deutsch](../../de/adr/0004-seguridad-como-eje.md)

日付：2026-12-19 · ステータス：承認済み

## 決定
- アプリの認証情報を使っても、データベースが削除を防ぎます。
- 破壊的な操作や一括の操作：2人による承認。
- チェーンで封印された、検証可能な監査ログ。
- CIで依存関係の監査、シークレットのスキャン、静的解析を行い、重大度が高い（high）または致命的（critical）な検出があればブロックします。

詳細は[docs/seguridad.md](../seguridad.md)にあります。
