<!-- fuente: docs/adr/0008-esquema-unico-con-rls.md 4c49e1b8f164 -->
# ADR 0008: Um único esquema com RLS por organização e por depositante

[Español](../../adr/0008-esquema-unico-con-rls.md) · [English](../../en/adr/0008-esquema-unico-con-rls.md) · [简体中文](../../zh-CN/adr/0008-esquema-unico-con-rls.md) · [日本語](../../ja/adr/0008-esquema-unico-con-rls.md) · **Português** · [Deutsch](../../de/adr/0008-esquema-unico-con-rls.md)

Data: 2026-12-19 · Status: aceita

## Contexto
Uma instalação pode ter várias organizações (demos, empresas de um
grupo, um provedor que hospeda vários clientes) e, dentro de uma
organização, vários donos do estoque (depositantes) que compartilham o armazém: os clientes
de um operador logístico (3PL) ou os lojistas de um shopping com doca comum.

Opções consideradas:
- Um banco por organização: isolamento forte, mas migrações, backups e
  conexões multiplicados.
- Um esquema por organização: o mesmo em escala menor, e consultas que cruzam
  esquemas.
- Um esquema com `org_id` em cada tabela e filtragem só no código: simples,
  mas um `WHERE` esquecido vaza dados de outra empresa.

## Decisão
- **Um esquema `wms`**, `org_id` em cada tabela e **Row Level Security** em
  todas (`007_rls.sql`, política `org_isolation`). O barramento fixa
  `wms.org_id` em cada transação; o banco devolve só linhas dessa
  organização mesmo que o código esqueça de filtrar.
- **Por depositante**, políticas RESTRICTIVE somente de leitura (`090_owner_rls.sql`)
  ativas quando o usuário está limitado a certos depositantes (`wms.owner_ids`).
- Os comandos não filtram por depositante no banco, porque precisam ver o físico de
  outros depositantes para validar capacidade e mistura em um endereço compartilhado; o
  alcance por depositante é verificado no código (`core/owner-scope.ts`, a partir de
  `applyMovement`).
- Toda tabela nova copia o padrão de `011_import_column_maps.sql`.

## Consequências
- Defesa em profundidade: código e banco filtram.
- Uma única migração, um único backup e um único pool de conexões.
- As tabelas filhas (linhas de pedido, alocações) sem `owner_id` são alcançadas
  só pelo documento pai, que é filtrado; uma consulta futura que as
  leia diretamente deve filtrar (anotado em docs/procesos/escalas.md).
- Separar também por depositante nos comandos fica como decisão pendente
  (docs/DECISIONES.md).
