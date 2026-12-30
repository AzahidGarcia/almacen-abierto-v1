<!-- fuente: docs/README.md 60bd331e72b1 -->
# Documentação do almacen-abierto

[Español](../README.md) · [English](../en/README.md) · [简体中文](../zh-CN/README.md) · [日本語](../ja/README.md) · **Português** · [Deutsch](../de/README.md)

Índice de tudo o que foi escrito. Se você programa ou é um assistente de IA, comece pelo
[AGENTS.md](../../AGENTS.md) e pelo [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md): eles têm uma
tela cada um. Se você procura por onde começar como pessoa usuária: quem opera no galpão ou
supervisiona vai para o **manual do usuário**; quem configura armazéns, regras e
usuários, para o **manual de administração**; quem instala ou programa, para o
**manual técnico**. Cada manual tem uma versão padrão e versões por
nicho que mostram como o mesmo sistema se adapta a outro tipo de armazém.

## Manuais

| Manual | Para quem | Padrão | Farmácia | Cadeia fria | Moda e e-commerce |
|---|---|---|---|---|---|
| Usuário | Operação do galpão e supervisão: cada tela e cada fluxo RF, passo a passo | [padrão](manuales/usuario/estandar.md) | [farmácia](manuales/usuario/farmacia.md) | [frio](manuales/usuario/frio.md) | [moda](manuales/usuario/moda.md) |
| Administração | Quem configura: armazéns, endereços, itens, configurações, regras próprias, perfis, campos, relatórios | [padrão](manuales/administracion/estandar.md) | [farmácia](manuales/administracion/farmacia.md) | [frio](manuales/administracion/frio.md) | [moda](manuales/administracion/moda.md) |
| Técnico | Quem instala, mantém ou programa | [padrão](manuales/tecnico/estandar.md) | [farmácia](manuales/tecnico/farmacia.md) | [frio](manuales/tecnico/frio.md) | [moda](manuales/tecnico/moda.md) |

**Acessibilidade (meta WCAG 2.2 AA):** [manuales/accesibilidad.md](manuales/accesibilidad.md)
explica como ativar alto contraste, letra grande, som, vibração, voz no
coletor (ler instruções e confirmar falando) e o aviso de sessão; os
atalhos de teclado; quais leitores de tela foram revisados e quais faltam testar
em dispositivo real; e como se testa com axe.

**Mudar a aparência sem quebrar nada (temas, pacotes de tema, pedir a uma IA):** [manuales/temas.md](manuales/temas.md)

**Equipamentos (impressoras, leitores, balanças, RFID, MQTT, webhooks; gateway e SDK):** [manuales/equipos/README.md](manuales/equipos/README.md)
**Conectar leitores, impressoras, balanças, RFID, esteiras, voz, luzes ou robôs (sem saber de redes):** [manuales/equipos/conectar-un-equipo.md](manuales/equipos/conectar-un-equipo.md)
**Ambientes (produção, testes, desenvolvimento, arquivo histórico) e como levar a configuração de um para outro:** [manuales/ambientes.md](manuales/ambientes.md)
**Boas práticas para fazer mudanças sem quebrar a operação (caminho da mudança, volta atrás, quem aprova, nomes de comandos, configurações e códigos, checklist):** [manuales/buenas-practicas.md](manuales/buenas-practicas.md)
**Assistente (chatbot): cada função com a sua captura, quem pode o quê, escolher o provedor de IA ou um modelo próprio:** [manuales/chatbot.md](manuales/chatbot.md)
**Editor de fluxos do coletor e de processos do sistema, com uma captura por função:** [manuales/disenador.md](manuales/disenador.md)

Os cenários de cada nicho são populados com `pnpm seed:nicho <farmacia|frio|moda|refacciones>`
e as capturas de tela de cada manual saem deles, com o seu tema visual
(branch `capturas`, `<variante>/<escritorio|tableta|celular>/`; ver [Onde estão as capturas](#onde-estão-as-capturas)). Autopeças tem
cenário, tema (taller, El Pistón) e capturas; os manuais dele são adicionados com
a mesma estrutura.

Manuais anteriores, que os novos substituem e que são mantidos enquanto a mudança
termina: [operação](manual-operacion.md),
[administração](manual-administracion.md),
[regras próprias](manual-reglas-propias.md) (passo a passo para criar, testar e
ativar regras próprias, com exemplos por nicho) e
[técnico](manual-tecnico.md) (agora remete ao novo).

## Operar e decidir

| Documento | O que traz |
|---|---|
| [OPERACION.md](OPERACION.md) | Backups, restaurar, atualizar, monitorar, rotacionar chaves, recuperar-se de incidentes |
| [infraestructura.md](infraestructura.md) | Orçamento de infraestrutura em três níveis (baixo, médio, alto): servidores, rede, equipamentos do galpão, backups, monitoramento, segurança, suporte; custo inicial e mensal em USD e MXN com fontes, e como economizar |
| [DECISIONES.md](DECISIONES.md) | Por que é feito e configurado assim, e as decisões abertas para o dono do projeto |
| [adr/](../adr/) | Registros de decisões de arquitetura: [0001 monolito modular](adr/0001-monolito-modular-postgres.md), [0002 registro de comandos](adr/0002-registro-de-comandos.md), [0003 licença](adr/0003-licencia-apache.md), [0004 segurança como eixo](adr/0004-seguridad-como-eje.md), [0005 framework web](adr/0005-framework-web.md), [0006 hospedagem](adr/0006-hospedaje.md), [0007 worker no Postgres](adr/0007-worker-de-trabajos-en-postgres.md), [0008 esquema único com RLS](adr/0008-esquema-unico-con-rls.md), [0009 Rust em rotas quentes e app desktop](adr/0009-rust-rutas-calientes.md), [0010 equipamentos externos](adr/0010-equipos-externos.md) |

## Processos de armazém (pesquisa e status)

Cada documento descreve o processo como um consultor de
implantação faria: variantes, exceções do galpão, quem faz, o que se
configura, fontes públicas, matriz de lacunas antes e depois, e o que
fica pendente.

| Processo | Documento |
|---|---|
| Endereços, itens, unidades de medida e capacidade | [procesos/ubicaciones.md](procesos/ubicaciones.md) |
| Entradas: recebimento, qualidade, quarentena e endereçamento | [procesos/entradas.md](procesos/entradas.md) |
| Controle de estoque: contagens, ajustes, estados, bloqueios, transferências e ressuprimento | [procesos/inventario.md](procesos/inventario.md) |
| Separação e embalagem: ondas, métodos, faltas, cubagem | [procesos/surtido.md](procesos/surtido.md) |
| Carregamento do caminhão e expedição | [procesos/carga.md](procesos/carga.md) |
| Pátio e docas | [procesos/patio.md](procesos/patio.md) |
| Mão de obra: padrões, desempenho e tempo indireto | [procesos/labor.md](procesos/labor.md) |
| Devoluções, VAS, kits e cobrança 3PL | [procesos/devoluciones-vas.md](procesos/devoluciones-vas.md) |
| Contêineres: LPN, sub-LPN, caixas, paletes, SSCC | [procesos/contenedores.md](procesos/contenedores.md) |
| Regras de armazenagem: famílias, grupos, segregação, FIFO/FEFO | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |
| Regras próprias: motor, ganchos e modelos | [procesos/reglas-propias.md](procesos/reglas-propias.md) |
| Administração sem programar: relatórios, perfis, campos, sem rede | [procesos/administracion.md](procesos/administracion.md) |
| Escalas: loja de conveniência, shopping e CD | [procesos/escalas.md](procesos/escalas.md) |
| Nichos: 19 tipos de armazém, produtos reais e cenários | [procesos/nichos.md](procesos/nichos.md) |

## Integrar, migrar e usar IA

| Documento | O que traz |
|---|---|
| [integraciones.md](integraciones.md) | Caixa de entrada com envelope e assinatura, mapeamentos versionados, EDI X12 (940, 943, 944, 945, 856, 846), SFTP e webhooks |
| [migracion.md](migracion.md) | Ordem de carga, modelos Excel/CSV, validar em simulação, aplicar e reverter |
| [ia.md](ia.md) | Estatística incluída, assistente opcional (desativado por padrão) e como adaptar o código com assistentes |
| [../AGENTS.md](../../AGENTS.md) | Regras que não se quebram, comandos e qual arquivo abrir conforme a mudança, para pessoas e assistentes de IA (o `CLAUDE.md` o importa) |
| [../MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) | Uma tela: por onde começar conforme a tarefa, pacotes e pastas (gerado) |
| [../llms.txt](../../llms.txt) | Índice de toda a documentação para assistentes de IA (formato llmstxt.org, gerado) |
| [lectura.md](lectura.md) | Como o projeto se mantém fácil de ler, quanto custa lê-lo (`pnpm docs:costo`) e o que o CI verifica |

## Segurança e conformidade

| Tema | Onde |
|---|---|
| Modelo de ameaças, controles por camada e guia de hardening | [seguridad.md](seguridad.md) |
| Acessibilidade WCAG 2.2 AA: recursos de apoio, leitores de tela, testes com axe | [manuales/accesibilidad.md](manuales/accesibilidad.md) |
| Como reportar uma vulnerabilidade | [../SECURITY.md](../../SECURITY.pt-BR.md) |
| Auditoria selada, sem exclusões, RLS | [manual técnico, 5 e 6](manuales/tecnico/estandar.md#5-auditoria-encadeada) |
| Regulação por nicho (NOM-251 alimentos, COFEPRIS e controlados em farmácia, NOM-005 e NOM-018 químicos, NOM-012 pesos do transporte rodoviário; normas e órgãos mexicanos) | [procesos/nichos.md](procesos/nichos.md) e [procesos/carga.md](procesos/carga.md) |
| Segregação de perigosos e alimentos | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |

Nada na documentação é assessoria jurídica nem regulatória: os resumos de
normas são de fontes públicas e são citados.

## Referência gerada do código

Não são editados à mão; o CI falha se não estiverem em dia (`pnpm docs:check`).

| Arquivo | O que é |
|---|---|
| [MAPA.md](../MAPA.md) | Todos os comandos e consultas em uma tabela: o que fazem, permissão, se pedem aprovação, se são destrutivos, se são carregados por arquivo e as suas camadas |
| [openapi.json](../openapi.json) | A API completa em OpenAPI 3.1 (também em `GET /api/openapi.json` da sua instalação) |
| [referencia/comandos/](../referencia/comandos/README.md) | Uma página por módulo com cada comando e consulta: descrição, permissão, entrada com tipos e exemplo, se pede aprovação, se é destrutivo e os erros que aparecem no código dele |
| [referencia/ajustes.md](../referencia/ajustes.md) | Catálogo da configuração multinível: chave, níveis permitidos, valor padrão e descrição |
| [referencia/permisos.md](../referencia/permisos.md) | Permissões e perfis padrão, e qual perfil tem cada permissão |
| [referencia/base-de-datos.md](../referencia/base-de-datos.md) | Tabelas e colunas do banco migrado, com diagramas entidade-relacionamento (Mermaid) por área |
| [referencia/eventos.md](../referencia/eventos.md) | Eventos do outbox que chegam aos webhooks e o contrato de equipamentos externos |
| [CAMBIOS.md](CAMBIOS.md) | O que mudou, dia a dia, tirado das mensagens de commit |

**O que se atualiza sozinho.** Tudo desta tabela e a tabela de passos do
coletor do manual do usuário saem do código com `pnpm docs:generate`: dos
comandos registrados, das configurações, dos perfis padrão, do banco já
migrado (com a descrição de cada tabela) e do histórico de commits. Ninguém
precisa se lembrar de atualizá-lo: a cada push em um branch, o fluxo
`.github/workflows/docs.yml` o gera de novo e, se mudou, sobe um commit
`docs: regenerada` nesse mesmo branch; na `main` o CI só verifica e falha se
algo chegou desatualizado. Também falha se um comando, consulta ou configuração nova não
tiver descrição, porque é dela que sai a sua página.

**O que continua sendo escrito à mão.** Os manuais (usuário, administração,
técnico, acessibilidade, equipamentos), os guias de processos, integrações e
migração, os ADR e este índice explicam o porquê e o passo a passo, e isso
não pode ser tirado do código. Quando uma mudança afeta um fluxo, atualize o
manual no mesmo commit; a referência gerada diz o que mudou
(nomes, campos, permissões, configurações) para que nada escape. Detalhes no
[manual técnico, 15.3](manuales/tecnico/estandar.md#153-documentação-que-se-gera-sozinha).

## Desempenho e testes

| Tema | Onde |
|---|---|
| Metas e resultados por escala (loja com 4.000 itens, shopping com 50 lojistas, CD com 50.000 itens) | [procesos/escalas.md](procesos/escalas.md) |
| Bench do plano (10.000 movimentos simultâneos, onda de 2.000 linhas, 50.000 itens com erros) | [manual técnico, 14](manuales/tecnico/estandar.md#14-testes) |
| Testes de telas, leitor simulado, câmera falsa e sem rede | [../apps/e2e/README.md](../../apps/e2e/README.pt-BR.md) e [os detalhes](manuales/tecnico/pruebas-de-pantallas.md) |
| Testes de acessibilidade com axe (WCAG 2.2 AA), teclado, letra a 200 % e 44 px no coletor | [manuales/accesibilidad.md, 6](manuales/accesibilidad.md#6-como-é-testado) |
| CI e os seus jobs | [manual técnico, 15](manuales/tecnico/estandar.md#15-ci) |

## Imagens

`docs/img/<variante>/<tamaño>/<pantalla>.png`, com variante `estandar`,
`farmacia`, `frio`, `moda` ou `refacciones` e tamanho `escritorio`, `tableta` ou
`celular`. São tiradas pelo CI com dados inventados; ver
[manual técnico, 18](manuales/tecnico/estandar.md#18-capturas-para-os-manuais).

### Onde estão as capturas

- **Não estão na `main`.** O fluxo `.github/workflows/capturas.yml` as publica
  no branch [`capturas`](https://github.com/AzahidGarcia/almacen-abierto-v1/tree/capturas)
  do repositório, como `<variante>/<tamaño>/<pantalla>.png` (umas 570
  imagens: 5 variantes × desktop, tablet e celular, mais uma por função
  do assistente e do editor de fluxos na variante padrão).
- **No GitHub elas aparecem sozinhas.** O README e os manuais as ligam com o
  endereço completo desse branch
  (`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<pantalla>.png?raw=true`),
  então elas aparecem ao abrir o manual no GitHub. Enquanto o repositório for
  privado, só as vê quem tem acesso a ele e está com a sessão aberta.
- **Sem conexão.** `pnpm capturas:bajar` (script
  [`scripts/bajar-capturas.sh`](../../scripts/bajar-capturas.sh)) copia o branch
  `capturas` para `docs/img/` para vê-las no seu computador. `docs/img/` está no
  `.gitignore`: nunca é enviado à `main`.
- **Se você mudar uma tela**, ao unir à `main` o fluxo de capturas volta a
  tirá-las e substitui o branch; os links não mudam porque o nome de
  cada imagem é fixo.
- **Revisão automática.** `pnpm docs:enlaces` verifica que cada link interno
  do README e de docs aponte para um arquivo e um título que existam, e que cada
  captura ligada tenha a forma correta (e exista, se você baixou o branch). Roda
  no CI, no job de testes; ali verifica, sim, que exista, porque o CI
  baixa todos os branches. Uma captura nova aparece quando o fluxo de capturas
  roda sobre o branch que a adiciona: se o CI ficou vermelho por isso, rode-o
  de novo quando o de capturas terminar.
