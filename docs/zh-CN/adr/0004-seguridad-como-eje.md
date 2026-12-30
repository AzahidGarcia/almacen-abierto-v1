<!-- fuente: docs/adr/0004-seguridad-como-eje.md 5216f68fecd1 -->
# ADR 0004：安全是主轴，不是一个阶段

[Español](../../adr/0004-seguridad-como-eje.md) · [English](../../en/adr/0004-seguridad-como-eje.md) · **简体中文** · [日本語](../../ja/adr/0004-seguridad-como-eje.md) · [Português](../../pt-BR/adr/0004-seguridad-como-eje.md) · [Deutsch](../../de/adr/0004-seguridad-como-eje.md)

日期：2026-12-19 · 状态：已采纳

## 决定
- 数据库禁止删除，即使用的是应用的凭据。
- 破坏性或批量操作：需要两个人审批。
- 审计记录链式封存，可以校验。
- CI 做依赖审计、密钥扫描和静态分析；一旦发现高危或严重问题就阻断。

详见 [docs/seguridad.md](../seguridad.md)。
