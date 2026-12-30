<!-- fuente: docs/adr/0004-seguridad-como-eje.md 5216f68fecd1 -->
# ADR 0004: Segurança como eixo, não como fase

[Español](../../adr/0004-seguridad-como-eje.md) · [English](../../en/adr/0004-seguridad-como-eje.md) · [简体中文](../../zh-CN/adr/0004-seguridad-como-eje.md) · [日本語](../../ja/adr/0004-seguridad-como-eje.md) · **Português** · [Deutsch](../../de/adr/0004-seguridad-como-eje.md)

Data: 2026-12-19 · Status: aceita

## Decisão
- O banco de dados impede apagar, mesmo com as credenciais do app.
- Ações destrutivas ou em massa: aprovação de duas pessoas.
- Auditoria selada em cadeia, verificável.
- CI com auditoria de dependências, varredura de segredos e análise estática; um achado alto ou crítico bloqueia.

Detalhes em [docs/seguridad.md](../seguridad.md).
