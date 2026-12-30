# Referência de comandos e consultas

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (registro de comandos, `apps/server/src/modules`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

Uma página por módulo (o arquivo que registra cada comando). Toda escrita é um comando em `POST /api/commands/{nombre}` e toda leitura, uma consulta em `POST /api/queries/{nombre}`.
Erros comuns a todos: `400` entrada inválida (a mensagem diz qual campo), `401` sem sessão, `403` sem permissão ou fora do seu alcance, `409` conflito com o estado atual. Enviar `Idempotency-Key` evita duplicar uma nova tentativa e `dryRun: true` simula sem salvar.
Resumo em uma tabela: [MAPA.md](../../../MAPA.md). API completa: [openapi.json](../../../openapi.json).

| Módulo | Arquivo | Comandos | Consultas |
|---|---|---|---|
| [Acessibilidade](accessibility.md) | `modules/accessibility.ts` | 1 | 1 |
| [Administração: campos, perfis e relatórios](admin.md) | `modules/admin.ts` | 5 | 5 |
| [ai-registro](ai-registro.md) | `modules/ai-registro.ts` | 2 | 2 |
| [Análise e indicadores](analytics.md) | `modules/analytics.ts` | 0 | 5 |
| [Cobrança 3PL](billing.md) | `modules/billing.ts` | 2 | 1 |
| [command-designs](command-designs.md) | `modules/command-designs.ts` | 7 | 3 |
| [Contêineres: LPN, caixas e paletes](containers.md) | `modules/containers.ts` | 11 | 4 |
| [Contagens](counts.md) | `modules/counts.ts` | 11 | 7 |
| [Equipamentos externos](devices.md) | `modules/devices.ts` | 13 | 6 |
| [environment](environment.md) | `modules/environment.ts` | 0 | 2 |
| [flows](flows.md) | `modules/flows.ts` | 5 | 5 |
| [idioma](idioma.md) | `modules/idioma.ts` | 2 | 0 |
| [Carga em massa (Excel e CSV)](imports.md) | `modules/imports.ts` | 5 | 5 |
| [Entradas: avisos e recebimento](inbound.md) | `modules/inbound.ts` | 14 | 7 |
| [Endereçamento](inbound-putaway.md) | `modules/inbound-putaway.ts` | 5 | 1 |
| [Qualidade nas entradas](inbound-quality.md) | `modules/inbound-quality.ts` | 2 | 1 |
| [Integrações, EDI e webhooks](integrations.md) | `modules/integrations.ts` | 8 | 7 |
| [Estoque](inventory.md) | `modules/inventory.ts` | 6 | 3 |
| [Controle de estoque: bloqueios, ajustes e transferências](inventory-control.md) | `modules/inventory-control.ts` | 9 | 4 |
| [Mão de obra](labor.md) | `modules/labor.ts` | 6 | 4 |
| [Carregamento do caminhão](loads.md) | `modules/loads.ts` | 15 | 3 |
| [location-safety](location-safety.md) | `modules/location-safety.ts` | 3 | 2 |
| [Endereços](locations.md) | `modules/locations.ts` | 9 | 6 |
| [observabilidad](observabilidad.md) | `modules/observabilidad.ts` | 1 | 2 |
| [Saídas: pedidos e ondas](outbound.md) | `modules/outbound.ts` | 14 | 4 |
| [Embalagem e expedição](packing.md) | `modules/packing.ts` | 9 | 3 |
| [Pátio](patio.md) | `modules/patio.ts` | 20 | 6 |
| [Separação](picking.md) | `modules/picking.ts` | 12 | 3 |
| [processes](processes.md) | `modules/processes.ts` | 4 | 2 |
| [Regras de armazenagem](reglas.md) | `modules/reglas.ts` | 21 | 10 |
| [Ressuprimento](replenish.md) | `modules/replenish.ts` | 5 | 1 |
| [Relatórios salvos](reports.md) | `modules/reports.ts` | 2 | 3 |
| [Devoluções e RTV](returns.md) | `modules/returns.ts` | 14 | 5 |
| [Regras próprias](rules.md) | `modules/rules.ts` | 6 | 4 |
| [Segurança: usuários, perfis, chaves e aprovações](security.md) | `modules/security.ts` | 14 | 8 |
| [Configuração base: armazéns, itens e configurações](setup.md) | `modules/setup.ts` | 19 | 9 |
| [Tarefas do galpão](tasks.md) | `modules/tasks.ts` | 5 | 2 |
| [Transferências](transfers.md) | `modules/transfers.ts` | 6 | 2 |
| [Telas e coletor RF](ui.md) | `modules/ui.ts` | 0 | 3 |
| [Kits e serviços de valor agregado](vas.md) | `modules/vas.ts` | 12 | 4 |
| [Visões personalizadas](view-prefs.md) | `modules/view-prefs.ts` | 2 | 1 |
| [Docas e agendamentos](yard.md) | `modules/yard.ts` | 3 | 2 |
