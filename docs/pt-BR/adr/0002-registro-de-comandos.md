<!-- fuente: docs/adr/0002-registro-de-comandos.md 11ff4e21f754 -->
# ADR 0002: Registro central de comandos com camadas

[Español](../../adr/0002-registro-de-comandos.md) · [English](../../en/adr/0002-registro-de-comandos.md) · [简体中文](../../zh-CN/adr/0002-registro-de-comandos.md) · [日本語](../../ja/adr/0002-registro-de-comandos.md) · **Português** · [Deutsch](../../de/adr/0002-registro-de-comandos.md)

Data: 2026-12-19 · Status: aceita

## Contexto
Nos WMS corporativos as ações ficam em um repositório de comandos que são
invocados pelo nome e podem ser sobrescritos por níveis. É o que permite
personalizar sem reescrever, mas também a origem de muitos fluxos quebrados quando
uma personalização pula validações.

## Decisão
- Toda escrita é um comando registrado (`modulo.accion`) com esquema, permissão e handler.
- UI, API, importação, conectores e IA chamam o mesmo barramento.
- Camadas `core` → `plugin` → `local`: ganchos antes/depois ou substituição do handler.
- As invariantes (esquema, permissões, alcance, saldos não negativos, auditoria) ficam fora
  do handler e nenhuma camada pode desativá-las.
- Idempotência por chave em `command_log`.

## Consequências
Um único caminho de escrita: rastreabilidade completa e uma única superfície de segurança.
