<!-- fuente: docs/adr/0002-registro-de-comandos.md 11ff4e21f754 -->
# ADR 0002：層を持つコマンドの中央レジストリ

[Español](../../adr/0002-registro-de-comandos.md) · [English](../../en/adr/0002-registro-de-comandos.md) · [简体中文](../../zh-CN/adr/0002-registro-de-comandos.md) · **日本語** · [Português](../../pt-BR/adr/0002-registro-de-comandos.md) · [Deutsch](../../de/adr/0002-registro-de-comandos.md)

日付：2026-12-19 · ステータス：承認済み

## 背景
エンタープライズ向けWMSでは、操作は名前で呼び出すコマンドのリポジトリにあり、
階層ごとに上書きできます。書き直さずにカスタマイズできるのはこのためですが、
カスタマイズが検証を飛ばすと、壊れたフローの大きな原因にもなります。

## 決定
- 書き込みはすべて、スキーマ、権限、ハンドラーを持つ登録済みのコマンド（`modulo.accion`）です。
- UI、API、インポート、コネクター、AIは同じバスを呼びます。
- 層は`core` → `plugin` → `local`：前後のフック、またはハンドラーの置き換え。
- 不変条件（スキーマ、権限、範囲、マイナスにならない残高、監査ログ）はハンドラーの外にあり、
  どの層も無効にできません。
- 冪等性は`command_log`のキーで保証します。

## 結果
書き込みの経路が1つだけになります。完全なトレーサビリティと、ただ1つのセキュリティ境界が得られます。
