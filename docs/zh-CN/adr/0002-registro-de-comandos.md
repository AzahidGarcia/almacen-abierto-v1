<!-- fuente: docs/adr/0002-registro-de-comandos.md 11ff4e21f754 -->
# ADR 0002：分层的命令中央注册表

[Español](../../adr/0002-registro-de-comandos.md) · [English](../../en/adr/0002-registro-de-comandos.md) · **简体中文** · [日本語](../../ja/adr/0002-registro-de-comandos.md) · [Português](../../pt-BR/adr/0002-registro-de-comandos.md) · [Deutsch](../../de/adr/0002-registro-de-comandos.md)

日期：2026-12-19 · 状态：已采纳

## 背景
在企业级 WMS 中，各种操作都放在一个命令仓库里，按名称调用，并且可以按层级覆盖。
正是这一点让人能在不重写的情况下做定制，但当某个定制绕过了校验时，
它也是许多流程出错的根源。

## 决定
- 每一次写入都是一条已注册的命令（`modulo.accion`），带有结构定义、权限和 handler。
- 界面、API、导入、连接器和 AI 都调用同一个总线。
- 分层 `core` → `plugin` → `local`：前置/后置钩子，或替换 handler。
- 不变量（结构定义、权限、范围、余额不为负、审计）放在 handler 之外，
  任何一层都不能关闭它们。
- 通过 `command_log` 中的键实现幂等。

## 后果
只有一条写入路径：完整的可追溯性，以及唯一的安全面。
