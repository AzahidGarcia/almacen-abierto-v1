# Referência gerada

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Toda esta pasta é gerada a partir do código** com `pnpm docs:generate`. Não edite nada aqui à mão: nos branches ela é reescrita sozinha a cada push (fluxo `.github/workflows/docs.yml`) e na `main` o CI falha se ficar desatualizada.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

| Página | O que contém |
|---|---|
| [comandos/](comandos/README.md) | Os 308 comandos e 158 consultas, uma página por módulo: entrada com tipos e exemplo, permissão, aprovação, se é destrutivo e erros conhecidos |
| [ajustes.md](ajustes.md) | As 152 configurações da configuração em vários níveis: chave, níveis permitidos, valor padrão e descrição |
| [permisos.md](permisos.md) | Permissões e perfis padrão, com qual perfil tem cada permissão |
| [base-de-datos.md](base-de-datos.md) | Tabelas e colunas do banco migrado, com diagramas entidade-relacionamento por área |
| [eventos.md](eventos.md) | Eventos da outbox que chegam aos webhooks e o contrato de equipamentos externos |
| [flujos-rf.md](flujos-rf.md) | Fluxos de fábrica do coletor: telas, condições e diagrama gerado com o mesmo motor que roda o coletor |
| [procesos.md](procesos.md) | Processos do sistema de fábrica (recebimento, endereçamento, contagem, separação e expedição…): etapas, gatilhos, eventos, o que tem efeito real e diagrama |

Também gerados, fora desta pasta: [../MAPA.md](../../MAPA.md), [../openapi.json](../../openapi.json), [../CAMBIOS.md](../CAMBIOS.md) e a tabela de passos do coletor do [manual do usuário](../manuales/usuario/estandar.md).
