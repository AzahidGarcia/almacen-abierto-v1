<!-- fuente: docs/procesos/README.md 633952877956 -->
# Processos de armazém: índice da pesquisa e lacunas

[Español](../../procesos/README.md) · [English](../../en/procesos/README.md) · [简体中文](../../zh-CN/procesos/README.md) · [日本語](../../ja/procesos/README.md) · **Português** · [Deutsch](../../de/procesos/README.md)

Aqui está a pesquisa de processos feita bloco a bloco, como faria um
consultor de implantação: cada documento descreve os processos do bloco com
suas variantes e exceções do galpão, quem os executa, o que se configura, as
fontes públicas consultadas e uma matriz de lacunas com o estado antes e
depois, com a sua evidência (teste, comando ou tela).

A matriz contra o plano completo do projeto está em
[../cumplimiento.md](../cumplimiento.md). Os diagramas do sistema, em
[../diagramas.md](../diagramas.md).

## 1. Índice

| Bloco | Documento | O que cobre |
|---|---|---|
| Endereços e itens | [ubicaciones.md](ubicaciones.md) | Hierarquia galpão-zona-corredor-porta-palete-nível-posição, geração com máscara, capacidade por peso, volume e unidades, misturas, compatibilidade produto-endereço (temperatura, controlados, perigosos), slot fixo, bloqueios, cadastro de item e embalagens |
| Entradas | [entradas.md](entradas.md) | ASN e ordem de compra, recebimento às cegas e por palete, qualidade e quarentena, endereçamento dirigido, cross-dock no recebimento e mais de 20 exceções de doca |
| Separação e embalagem | [surtido.md](surtido.md) | Alocação, ondas e modelos, separação discreta, por lote, cluster, zona em revezamento e sem onda, exceções de separação, decisão em caso de falta, embalagem e cubagem |
| Carregamento do caminhão | [carga.md](carga.md) | Montagem da carga, leitura ao carregar, ordem por parada, lacre, documentos e 856 |
| Pátio e docas | [patio.md](patio.md) | Áreas e vagas, portaria, agendamentos, movimentações do manobrista, lacres, saída e alertas de tempo |
| Mão de obra | [labor.md](labor.md) | Padrões por tipo de tarefa, tempo real, turnos, tempo indireto e desempenho |
| Controle de estoque | [inventario.md](inventario.md) | Inventário geral e rotativo (ABC, por evento, às cegas), acurácia, ajustes e sua aprovação por quantidade e valor, estados, bloqueios, transferências, alterações administrativas e ressuprimento |
| Devoluções, VAS e cobrança 3PL | [devoluciones-vas.md](devoluciones-vas.md) | RMA, destruição, devolução ao fornecedor, kits, serviços de valor agregado e cobrança por evento |
| Escalas de operação | [escalas.md](escalas.md) | Loja de conveniência, shopping com lojistas e CD de 50.000 itens, com medições reais |
| Regras de armazenagem | [reglas-almacenaje.md](reglas-almacenaje.md) | Famílias e grupos, segregação (úmido-seco, químico-alimento, cru-cozido), compartimentos, medidas de galpão e porta-palete, regras de endereçamento e rotação (FIFO, FEFO, FMFO, por lote) |
| Regras próprias | [reglas-propias.md](reglas-propias.md) | Como uma empresa cria, testa, simula, ativa e versiona suas próprias regras sem programar |
| Contêineres | [contenedores.md](contenedores.md) | Unidades de medida e hierarquia de embalagem, LPN aninhado (sub-LPN e detalhe), montagem de paletes, caixas, SSCC e GS1-128, com paletes e produtos reais |
| Administração sem programar | [administracion.md](administracion.md) | Campos personalizados, relatórios personalizados com XLSX, perfis editáveis, configurações por item-armazém e separação sem rede |
| Nichos | [nichos.md](nichos.md) | 19 tipos de armazém (farmácia, frio, moda, autopeças, construção, móveis…), sua regulamentação, regras, indicadores e cobertura; 85 produtos reais com fonte e quatro cenários de demonstração |

## 2. Matriz de lacunas consolidada

Contagem das linhas da matriz de cada documento, na coluna "depois".
"Cumpre" inclui linhas que descrevem o comportamento esperado ("recusado
salvo confirmação", "bloqueado no banco"). As linhas "escrito, não executado
aqui" são testes do Playwright que o CI executa.

| Bloco | Linhas | Cumpre | Parcial | Falta | O que não está completo |
|---|---|---|---|---|---|
| [Endereços](ubicaciones.md) | 49 | 49 | 0 | 0 | — |
| [Entradas](entradas.md) | 43 | 42 | 1 | 0 | "Endereço mais próximo" é ordem de percurso, sem coordenadas |
| [Separação e embalagem](surtido.md) | 35 | 35 | 0 | 0 | — |
| [Carga](carga.md) | 36 | 34 | 2 | 0 | Carreta vinculada ao pátio (depois a integração fechou isso: `integracion.test.ts` › "el remolque registrado en caseta queda ligado a la carga…"); alerta de carga atrasada (só é informada ao expedir) |
| [Pátio](patio.md) | 42 | 42 | 0 | 0 | — |
| [Mão de obra](labor.md) | 20 | 20 | 0 | 0 | — |
| [Controle de estoque](inventario.md) | 50 | 50 | 0 | 0 | — |
| [Devoluções e VAS](devoluciones-vas.md) | 32 | 32 | 0 | 0 | — |
| [Escalas](escalas.md) | 29 | 28 | 1 | 0 | A venda do ponto de venda entra como pedido, não como consumo direto |
| [Regras de armazenagem](reglas-almacenaje.md) | 48 | 48 | 0 | 0 | — |
| [Regras próprias](reglas-propias.md) | 37 | 37 | 0 | 0 | — |
| [Contêineres](contenedores.md) | 27 | 27 | 0 | 0 | — |
| [Administração](administracion.md) | 26 | 25 | 0 | 0 | Teste e2e sem rede: o CI o executa, não foi executado na máquina do bloco |
| [Nichos](nichos.md) | 10 | 9 | 0 | 1 | Cenários de construção, móveis, bebidas, mercearia, 3PL e químicos |
| **Total** | **484** | **478** | **4** | **1** | mais 1 teste e2e que só roda no CI |

O que esta tabela **não** diz: cada bloco mediu contra o que ele mesmo
pesquisou. As lacunas que cada documento deixou na sua seção "Pendente" nem
sempre têm linha na sua matriz; estão resumidas abaixo.

### 2.1 Cobertura por nicho

De [nichos.md](nichos.md), seção 2, revisada contra o código atual:

| Cobertura | Nichos |
|---|---|
| cumpre (com cenário de escala) | Loja de conveniência (`seed:escala tienda`), shopping (`seed:escala plaza`) |
| parcial alto (com cenário `seed:nicho`) | Refrigerados e congelados (`frio`), farmácia e dispositivos (`farmacia`), autopeças (`refacciones`), moda, calçados e e-commerce de unidade avulsa (`moda`), 3PL multicliente (com o shopping) |
| parcial | Mercearia, bebidas, hospital, químicos, eletrônicos, construção, cosméticos, livros, agrícola, pet |
| falta o central | Móveis e volumosos (falta o item de várias caixas) |

Desde que essa ficha foi escrita, a integração fechou uma das suas lacunas de
prioridade 1: **famílias que não se misturam** (úmido com seco, alimento com
químico, cru com cozido) já existem (`reglas.test.ts` › "misma ubicación:
seco y húmedo no se juntan…", "siempre abajo: lo crudo nunca encima de lo
listo para comer…"). A etiqueta GS1-128 já é gerada e também lida: ao
escaneá-la, `parseGs1` preenche item, lote, validade, série, quantidade e SSCC;
só falta o peso dentro do código (AI 310n), que passou para a prioridade 2.

### 2.2 Pendências dos blocos, agrupadas por tema

Resumo das seções "Pendente" de cada documento. Prioridade 1 impede operar
um nicho ou deixa um controle obrigatório manual; 2 é feito à mão com risco;
3 é melhoria. Onde algo já foi fechado depois, isso é dito.

| Prio | Tema | O que falta | Documento |
|---|---|---|---|
| 1 | Rastreabilidade | Lote para a frente: para quais clientes, pedidos e expedições um lote saiu, em uma consulta exportável (recall de produto) | [nichos](nichos.md) |
| 1 | Volumosos | Item de várias caixas (conjunto que é recebido, guardado, separado e expedido completo) | [nichos](nichos.md) |
| 2 | Leitura de códigos | Ler o peso dentro da etiqueta GS1-128 ao escanear (AI 310n); lote, validade, série, quantidade e SSCC já são lidos | [nichos](nichos.md) |
| 2 | Peso variável | Saldo em peso além de unidades, diferenças de peso na contagem, recebimento por peso | [ubicaciones](ubicaciones.md), [entradas](entradas.md) |
| 2 | Contêineres e separação | Separar um LPN completo sem desmontá-lo; contar dentro de um LPN; carregar um palete carrega suas caixas; palete misto sem pedido único | [contenedores](contenedores.md), [surtido](surtido.md), [inventario](inventario.md) |
| 2 | Disparos automáticos | Contagem por evento e ressuprimento urgente chamados sozinhos a partir de `pick.confirm`; ressuprimento por demanda de onda | [inventario](inventario.md) |
| 2 | Carga | Pedido dividido entre caminhões, volume real do que foi embalado, lacre por parada, pré-resfriamento, alerta de atraso | [carga](carga.md) |
| 2 | Qualidade no recebimento | Amostragem AQL, fotos de evidência, indicadores de fornecedor | [entradas](entradas.md) |
| 2 | Cobrança 3PL | Mínimo mensal, tarifas escalonadas e por tipo de VAS, cobranças manuais; cobrança de estadia do pátio | [devoluciones-vas](devoluciones-vas.md), [patio](patio.md), [nichos](nichos.md) |
| 2 | Devoluções e kits | Catálogo de motivos e classificação A/B/C, reserva de componentes de kit, genealogia de lotes componente→kit | [devoluciones-vas](devoluciones-vas.md) |
| 2 | Loja | Venda do ponto de venda como consumo direto; mesmo código de barras em dois lojistas | [escalas](escalas.md) |
| 2 | Regulamentação por nicho | Livro de controlados, registro contínuo de temperatura das câmaras, embalagem retornável por cliente, quantidade máxima por zona e classe de risco | [nichos](nichos.md) |
| 3 | Espaço físico | Coordenadas X/Y (distâncias em metros, "mais próximo" real), lado par e ímpar, renomear um galpão com estoque | [ubicaciones](ubicaciones.md), [reglas-almacenaje](reglas-almacenaje.md) |
| 3 | Pátio | Cavalo mecânico e carreta em tandem, inspeção de entrada com checklist, lavagem, mapa gráfico | [patio](patio.md) |
| 3 | Mão de obra | Relógio de ponto, padrões por zona ou distância, planejamento de pessoal | [labor](labor.md) |
| 3 | Coletor RF | Botão "próxima tarefa" nos fluxos, captura de campos personalizados no galpão, motivo de fora de rotação, desfazer por busca | [escalas](escalas.md), [administracion](administracion.md), [reglas-almacenaje](reglas-almacenaje.md), [surtido](surtido.md) |
| 3 | Relatórios | Relatórios agendados por e-mail | [administracion](administracion.md) |
| — | Já fechado depois | Bloqueio de VAS ao fechar a caixa (`integracion.test.ts` › "la caja no cierra mientras el pedido tenga VAS pendiente"); carreta do pátio vinculada à carga; famílias e grupos lidos do cadastro nas regras próprias | [devoluciones-vas](devoluciones-vas.md), [carga](carga.md), [reglas-propias](reglas-propias.md) |

Em todos os blocos, os testes de telas do Playwright foram adicionados a
`apps/e2e/tests/pantallas.spec.ts`, mas não foram executados na máquina do
bloco (não há navegadores): o CI os executa.

## 3. Decisões pendentes do dono do projeto

Agrupadas por tema. Entre parênteses, o documento que a deixou.

### Dados e marca da demo

1. Mantêm-se marcas reais nos produtos da demo e nos manuais, ou elas passam
   a marca genérica? Os códigos de barras já não são os reais. ([nichos](nichos.md))
2. Ficam as marcas fictícias dos temas (Botica Alameda, Cumbre Fría,
   Paso Firme, El Pistón, La Cimbra, La Milpa)? Convém pesquisá-las no IMPI
   (o órgão mexicano de propriedade industrial) antes de publicar. ([nichos](nichos.md))
3. Qual palete é o "padrão mexicano" da demo? Proposta: 1200×1000 mm
   enquanto não houver uma norma que diga outra coisa. ([contenedores](contenedores.md))
4. O catálogo usa fichas logísticas de marcas dos Estados Unidos porque são
   as que publicam medidas de caixa e TI×HI. Existem fichas mexicanas públicas
   para substituí-las? ([contenedores](contenedores.md))

### Prioridades

5. Ordem dos próximos cenários de nicho. Proposta: mercearia e loja mista,
   depois móveis (quando existir o item de várias caixas), depois
   construção. ([nichos](nichos.md))
6. Ordem das lacunas grandes. Proposta: rastreabilidade de lote primeiro (afeta
   seis nichos), depois item de várias caixas. A leitura GS1-128 já existe; só
   falta o peso. ([nichos](nichos.md))

### Desenho do sistema

7. O código de barras deve ser único por depositante (shopping, 3PL) e não
   por organização? Exige uma migração e que a busca use o escopo do
   usuário. ([escalas](escalas.md))
8. A venda do ponto de venda entra como um comando próprio de consumo, sem
   onda nem tarefa? Hoje entra como pedido. ([escalas](escalas.md))
9. A segurança por depositante no banco (RLS) se aplica a consultas; os
   comandos são protegidos no código porque precisam ver o físico de outros
   para validar capacidade e mistura. Fica assim? ([escalas](escalas.md))

### Valores de fábrica que convém confirmar

10. Ao fechar um palete fora do limite e uma caixa acima do peso ou com
    misturas incompatíveis, há bloqueio; em "pesado embaixo" só há aviso.
    Assim para todos os nichos? ([contenedores](contenedores.md))
11. Nenhuma matriz de segregação nem tabela de perigosos é carregada por
    padrão, porque depende da norma e das fichas de segurança de cada
    operação. Confirma-se? ([reglas-almacenaje](reglas-almacenaje.md), [ubicaciones](ubicaciones.md))
12. A permissão para aprovar ajustes de nível 2 (`approval.high_value`) só o
    administrador tem. A qual perfil base ela deve ser dada? ([inventario](inventario.md))
13. Incentivos por desempenho: as pessoas não foram classificadas (excelente,
    padrão, lento) porque isso tem implicações trabalhistas. Fica de fora? ([labor](labor.md))
14. A Carta Porte (CFDI, o documento fiscal eletrônico mexicano, com
    complemento de transporte) não é emitida; o documento é de expedição.
    Fica fora do WMS? ([carga](carga.md))

### Do plano, no nível do projeto

15. Quando tornar o repositório público.
16. Se um endereço para o aviso de nova versão (`UPDATE_CHECK_URL`) será
    publicado, por exemplo o "último release" do GitHub quando o repositório
    for público. Vem desativado por padrão. ([../cumplimiento.md](../cumplimiento.md))
