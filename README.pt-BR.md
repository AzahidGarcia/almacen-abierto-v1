<!-- fuente: README.md b19fe9443688 -->
# almacen-abierto

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

> Este README, os manuais e as telas do aplicativo já estão em português. Por enquanto, as capturas continuam em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

![Um armazém com empilhadeira e estantes, ao lado da tela de estoque com o assistente, que propõe uma movimentação e a simula sem salvar](docs/portada.png)

**WMS livre para receber, armazenar, contar, separar e expedir a partir de
qualquer dispositivo**, com rastreabilidade completa e sem que ninguém consiga
apagar o seu armazém. Serve tanto para um centro de distribuição quanto para um
operador logístico (3PL) com vários clientes, um shopping com doca compartilhada
ou uma loja de conveniência com um celular, e se adapta por configuração a
farmácia, cadeia fria, moda, autopeças e outros nichos. O nome quer dizer
"armazém aberto".

## Em uma tela

- **Usar:** [manual do usuário](docs/pt-BR/manuales/usuario/estandar.md) (operação e supervisão) e [de administração](docs/pt-BR/manuales/administracion/estandar.md) (armazéns, regras, usuários). [Instalar com Docker Compose](#instalar-sem-programar-docker-compose).
- **Programar ou pedir mudanças a uma IA:** [AGENTS.md](AGENTS.md) (regras, comandos, qual arquivo abrir) e [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md) (o que fica onde). Cada pacote de `apps/` traz um README de uma tela.
- **Toda a documentação:** [docs/README.md](docs/pt-BR/README.md) para pessoas e [llms.txt](llms.txt) para assistentes de IA.
- **Como funciona:** cada mudança é um comando com permissões, auditoria e transação própria; o estoque só se movimenta, nada se apaga ([em um minuto](#como-funciona-em-um-minuto)).

| Computador: estoque | Celular: separação com o coletor RF |
|---|---|
| ![Estoque no computador](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-surtir.png?raw=true" width="260" alt="Separação no celular"> |

[![CI](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml)
[![Licença Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue)](LICENSE)

> [!IMPORTANT]
> **Software livre e de uso livre, sem garantia.** O almacen-abierto é publicado
> com a licença [Apache-2.0](LICENSE): você pode usar, copiar, modificar e
> vender, para o seu armazém ou para os seus clientes, sem pagar nada. Ele é
> entregue **"no estado em que se encontra"**, sem garantia de nenhum tipo
> (seção 7 da licença). **Antes de levar para produção, teste em um ambiente de
> testes com os seus próprios dados** (itens, endereços, pedidos e equipamentos
> reais) e com as pessoas que vão operar; nenhum resultado desta página
> substitui esse teste.

<a id="pruebas-realizadas"></a>
**Testes realizados, à vista de todos:**

| O quê | Onde ver |
|---|---|
| Cada mudança passa por checagem de tipos, revisão de estilo, testes do servidor com Postgres real, compilação, testes de telas no Chromium, no Firefox e no WebKit (celular, tablet e desktop), auditoria de dependências, busca de segredos, análise de segurança e restauração de backups | [Execuções do CI no GitHub Actions](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml) (o selo acima mostra se a `main` está verde) · [o que cada job faz](docs/pt-BR/manuales/tecnico/estandar.md#15-ci) |
| Cada ponto do plano com seu status (cumpre, parcial, falta ou simulado) e o teste que comprova | [docs/cumplimiento.md](docs/pt-BR/cumplimiento.md) |
| Desempenho medido: velocidade de cada comando do coletor RF e escalas de loja, shopping e CD | [Manual técnico, desempenho](docs/pt-BR/manuales/tecnico/estandar.md#151-desempenho-velocidade-do-coletor-rf) · [escalas](docs/pt-BR/procesos/escalas.md) · [medido na máquina de desenvolvimento](docs/pt-BR/cumplimiento.md#9-desempenho-medido-nesta-máquina) |
| O que foi testado **só com simuladores** (leitor, câmera, impressoras, balanças, RFID, esteiras, robôs, IA) e ainda precisa ser validado com equipamento real | [Simulado e real](#o-que-é-simulado-e-o-que-exige-hardware-real) · [equipamentos externos](docs/pt-BR/manuales/equipos/README.md#13-o-que-está-testado-e-o-que-está-simulado) · [conformidade, seção 7](docs/pt-BR/cumplimiento.md#7-o-que-está-simulado-e-o-que-exige-hardware-ou-pessoas-reais) |

> As capturas são reais e
> usam dados inventados; os produtos dos cenários por nicho são reais
> (marca e embalagem públicas, com a fonte) com códigos de barras fictícios.
> As capturas ficam na branch `capturas` e aparecem no GitHub; sem conexão,
> use `pnpm capturas:bajar` ([onde estão](docs/pt-BR/README.md#onde-estão-as-capturas)).

**Índice:** [Novidades](#novidades-assistente-e-editor-de-fluxos) · [Testes realizados](#pruebas-realizadas) · [Para quem é](#para-quem-é) · [O que inclui](#o-que-inclui) ·
[Galeria](#galeria) · [Nichos](#um-sistema-vários-nichos) ·
[Aparência](#a-aparência-da-sua-marca) · [Como funciona](#como-funciona-em-um-minuto) ·
[Manuais](#manuais) · [Instalar sem programar](#instalar-sem-programar-docker-compose) ·
[Para programadores](#para-programadores) · [Hospedagem e custos](#onde-hospedar-e-quanto-custa) ·
[Requisitos e dispositivos](#requisitos-e-dispositivos) · [Simulado e real](#o-que-é-simulado-e-o-que-exige-hardware-real) ·
[Segurança](#segurança) · [Com ajuda de uma IA](#como-adaptar-com-a-ajuda-de-uma-ia) · [Licença](#licença)

---

## Novidades: assistente e editor de fluxos

**Assistente (chatbot).** Um painel de chat em qualquer tela que responde com os
seus dados, orienta você com os manuais, rastreia um erro pelo código e propõe
ações com uma prévia e uma simulação sem salvar; nada é executado sem o seu
clique e, em produção, você ainda digita CONFIRMAR. Testa cenários a partir de
uma descrição ou de uma matriz, só em testes ou desenvolvimento. Funciona com um
provedor na nuvem, com um modelo próprio dentro da sua rede ou simulado.
[Manual do chatbot com capturas](docs/pt-BR/manuales/chatbot.md#guia-com-capturas-cada-função-passo-a-passo).

**Editor de fluxos e processos** (*Diseñador*). Cada fluxo do coletor e cada
processo do sistema (recebimento, endereçamento, separação, devoluções…) vira um
diagrama que se muda sem programar: dá para acrescentar, mover ou tirar etapas,
com uma revisão que aponta os conflitos antes de salvar, rascunho, publicação e
volta a qualquer versão. [Manual do editor com capturas](docs/pt-BR/manuales/disenador.md).

| Assistente: proposta com prévia e simulação | Assistente: cenários a partir de uma matriz, em testes |
|---|---|
| ![Proposta do assistente com a prévia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-propuesta.png?raw=true) | ![Cenários a partir de uma matriz com o relatório](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-escenarios-matriz.png?raw=true) |
| **Editor: a revisão aponta um conflito no coletor** | **Editor: processo de Recebimento** |
| ![Revisão que aponta um conflito no fluxo Mover](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true) | ![Diagrama do processo de Recebimento](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true) |

---

## Para quem é

| Se você opera… | Serve para… | Testado com |
|---|---|---|
| Centro de distribuição ou armazém | Recebimento com ASN, endereçamento dirigido, ondas, separação por leitura de código, embalagem, carregamento do caminhão, pátio e docas, inventário rotativo, produtividade da equipe | Cenário de 50.000 itens, 20.000 endereços e 50 operadores ao mesmo tempo (`pnpm bench -- --escenario almacen`) |
| Operador logístico (3PL) com vários clientes | Estoque por depositante com isolamento no banco, cobrança por atividade e armazenagem, EDI com parceiros | Demo de e-commerce 3PL com duas marcas |
| Shopping ou centro comercial | Doca e pátio compartilhados; cada lojista vê só o que é dele | 50 lojistas, 20 pessoas ao mesmo tempo, zero linhas de outro lojista (`--escenario plaza`) |
| Loja de conveniência ou mercadinho | Receber fornecedores pela porta dos fundos, validades, contagens e reposição pelo celular | 4.000 itens, duas pessoas, cada tela abaixo de 300 ms (`--escenario tienda`) |
| Um nicho com regras próprias | Farmácia (quarentena, cadeia fria, controlados), cadeia fria (temperatura, FEFO por família), moda (tamanhos, unidade por unidade, devoluções), autopeças (perigosos, cascos à base de troca) | Um dia de operação com suas exceções por nicho (`pnpm seed:nicho`) |
| Programador ou integrador | Uma base testada: 270 comandos e 130 consultas com API OpenAPI, camadas para personalizar sem quebrar o núcleo | Testes com Postgres real e em 5 perfis de navegador (Chromium, Firefox e WebKit) |

Os detalhes de cada escala estão em [docs/procesos/escalas.md](docs/pt-BR/procesos/escalas.md)
e os de cada nicho (19 tipos de armazém, com regulamentação e fontes) em
[docs/procesos/nichos.md](docs/pt-BR/procesos/nichos.md).

---

## O que inclui

Os processos de um armazém, da porta de entrada à de saída, e o que dá
sustentação a eles. No WMS, "endereço" é a posição onde a mercadoria fica
(*ubicación*, na tela):

```mermaid
flowchart LR
  subgraph Entradas
    A1[Agendamento de doca e pátio] --> A2[Recebimento com ASN ou às cegas<br/>lote, validade, série, temperatura]
    A2 --> A3[Qualidade e quarentena]
    A3 --> A4[Endereçamento dirigido<br/>por regras e famílias]
  end
  subgraph Armazenagem
    B1[Estoque por endereço, LPN,<br/>lote e status]
    B2[Inventário rotativo e geral]
    B3[Ressuprimento mín/máx e urgente]
    B4[Bloqueios, transferências, kits e VAS]
  end
  subgraph Saídas
    C1[Pedido e alocação<br/>FIFO, FEFO, LIFO] --> C2[Ondas e separação<br/>por leitura de código]
    C2 --> C3[Embalagem, cubagem<br/>e etiquetas ZPL/SSCC]
    C3 --> C4[Carregamento do caminhão,<br/>lacre e expedição]
  end
  A4 --> B1
  B1 --> C1
  C4 --> D1[Devoluções com RMA]
  D1 --> B1
```

| Processo | O que traz | Exceções que resolve |
|---|---|---|
| **Pátio e docas** | Agendamentos sem conflito, portaria, vagas, movimentações do manobrista, estadia | Veículo sem agendamento, doca ocupada, carreta retida |
| **Entradas** | ASN ou ordem de compra, recebimento por linha ou por palete (LPN), quarentena e inspeção, endereçamento dirigido, cross-docking | Faltas e sobras com tolerância, item desconhecido, avariado, validade curta, fora da temperatura, recusa na doca |
| **Endereços e itens** | Zonas, corredores, porta-paletes, níveis e posições; medidas e capacidade em unidades, volume e peso; unidades de medida (unidade, caixa, palete); famílias e grupos | Mistura de itens ou lotes, perigosos, controlados, temperatura, frágil, pesado embaixo |
| **Contêineres** | LPNs aninhados (palete > caixa > detalhe), catálogo de caixas e paletes com medidas reais, montagem de paletes TI×HI, etiquetas SSCC | Palete acima da altura ou do peso, caixa com excesso de peso, misturas não permitidas |
| **Estoque** | Livro de movimentações imutável, status (disponível, quarentena, avariado, bloqueado), bloqueio de lotes, transferências | Erro de digitação corrigido como erro humano, não como falta |
| **Contagens e ressuprimento** | Inventário rotativo às cegas com recontagem por outra pessoa, ABC, inventário geral com congelamento, mín/máx | Diferenças com aprovação por quantidade ou valor |
| **Saídas** | Alocação por giro e validade mínima por cliente, ondas, separação em carrinho, em revezamento ou por lote, embalagem unidade por unidade | Endereço vazio, falta com decisão do cliente, separação a mais, substituto, avariado, desfazer |
| **Carregamento e expedição** | Carregamento por paradas, lacre, documento de expedição, EDI 856 | Caixa faltando, capacidade do veículo |
| **Devoluções e VAS** | RMA com prazo, inspeção e destinação, devolução ao fornecedor, kits, etiquetagem e serviços com bloqueio da embalagem | Fora do prazo com aprovação, destruição com evidência |
| **3PL** | Vários depositantes por armazém, cobrança por atividade e armazenagem | Tarifas por data sem mudar o que já foi cobrado |
| **Mão de obra** | Padrões por tarefa, desempenho por pessoa e turno, tempo indireto | Tarefas sem padrão ou sem tempo |
| **Regras próprias** | Regras em JSON ou em código em 9 pontos do processo, com teste, simulação, versões e aprovação | Uma regra que falha nunca deixa a operação pela metade |
| **Administração** | Perfis e permissões, campos personalizados, relatórios que você monta e exporta para o Excel, configurações multinível | Último administrador protegido |
| **Integrações e migração** | Caixa de entrada com assinatura, mapeamentos versionados, EDI X12, SFTP, webhooks; modelos Excel/CSV com simulação e lotes reversíveis | Mensagem repetida, mapeamento faltando, linhas com erro |
| **Indicadores e IA opcional** | No prazo, atendimento, acurácia, produtividade, previsão, anomalias; assistente desativado por padrão | — |

Cada processo tem sua pesquisa, com exceções, fontes e matriz de lacunas, em
[docs/procesos](docs/pt-BR/README.md#processos-de-armazém-pesquisa-e-status).

---

## Galeria

**Supervisão e escritório (computador)**

| Recebimento (*Recepción*) | Ondas (*Olas*) | Cargas |
|---|---|---|
| ![Recebimento](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/recepcion.png?raw=true) | ![Ondas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/olas.png?raw=true) | ![Cargas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cargas.png?raw=true) |
| **Regras próprias** (*Reglas propias*) | **Indicadores** | **Aprovações** (*Aprobaciones*) |
| ![Regras próprias](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true) | ![Indicadores](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/indicadores.png?raw=true) | ![Aprovações](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true) |

**Operação (celular ou coletor RF)**

| Menu RF | Receber (*Recibir*) | Contar | Mover, passo a passo | Menu do celular |
|---|---|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="150" alt="Menu RF"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-recibir.png?raw=true" width="150" alt="Receber"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-contar.png?raw=true" width="150" alt="Contar"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="150" alt="Mover"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/menu-celular.png?raw=true" width="150" alt="Menu do celular"> |

Todas as telas, explicadas passo a passo, estão no
[manual do usuário](docs/pt-BR/manuales/usuario/estandar.md).

---

## Um sistema, vários nichos

O mesmo código se adapta por configuração: zonas, configurações por classe de
item, regras próprias e um tema visual. Cada nicho tem um cenário que é
carregado com `pnpm seed:nicho <nombre>` e roda um dia de operação com suas
exceções típicas. As marcas são fictícias.

| Nicho | Tema e marca | Computador | Celular | O que mostra |
|---|---|---|---|---|
| Farmácia | botica · Botica Alameda | ![Farmácia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="140" alt="Farmácia no celular"> | Quarentena com liberação pelo responsável técnico, cadeia fria de 2 a 8 °C, gaiola de controlados, recall de lote |
| Cadeia fria | glaciar · Cumbre Fría | ![Cadeia fria](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="140" alt="Cadeia fria no celular"> | Temperatura por linha, bloqueio de congelado que chegou acima da temperatura, FEFO com validade mínima por família, perdas |
| Moda e e-commerce | pasarela · Paso Firme | ![Moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="140" alt="Moda no celular"> | Grade de tamanhos, pedidos de uma peça, embalagem peça por peça, devoluções |
| Autopeças | taller · El Pistón | ![Autopeças](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true" width="140" alt="Autopeças no celular"> | Baterias em zona para corrosivos, rack de pneus, falta com expedição parcial, cascos |

---

## A aparência da sua marca

Escolha um tema e ajuste à sua marca em **Personalizar**, sem programar: seis
cores, tipografia, cantos e densidade, por organização ou por armazém. O editor
mostra o resultado antes de salvar e recusa combinações difíceis de ler
(contraste menor que 4,5:1).

![Editor de aparência](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

| Quem | O que pode mudar | Onde |
|---|---|---|
| Sem programar | Tema (grafite, *grafito*; bosque; oceano, *océano*; areia, *arena*; noite, *noche*; e os de nicho: *botica*, *glaciar*, *pasarela*, *taller*, *obra*, *mercado*), cores, fonte, cantos, densidade; textos e ordem das etapas das telas RF | Personalizar ([manual de administração](docs/pt-BR/manuales/administracion/estandar.md)) |
| Programando | Novos temas | `apps/web/src/lib/themes.ts` e `themeSchema` em `apps/server/src/modules/ui.ts` ([manual técnico, 13.5](docs/pt-BR/manuales/tecnico/estandar.md#135-temas)) |

---

## Como funciona em um minuto

```mermaid
flowchart TB
  subgraph Entradas["Quem grava"]
    P[Telas e coletor RF]
    API[API REST / OpenAPI]
    INT[Integrações: JSON, EDI X12, CSV, XLSX]
    MIG[Migração por arquivo]
    IA[IA: só propõe]
  end
  BUS["Barramento de comandos<br/>valida, permissão e escopo, idempotência,<br/>aprovação de outra pessoa, uma transação"]
  subgraph Capas["Camadas do comando"]
    CORE[core: o que vem no sistema]
    PLUG[plugin: módulos opcionais]
    LOC[local: suas personalizações]
  end
  REGLAS[Regras próprias em JSON ou código<br/>e configurações multinível]
  INV["applyMovement<br/>movimentação imutável + saldo"]
  DB[(Postgres: RLS por organização e depositante,<br/>sem DELETE, auditoria selada)]
  OUT[(Outbox de eventos)]
  W[Worker]
  EXT[ERP, loja virtual,<br/>parceiros EDI, transportadoras]
  P --> BUS
  API --> BUS
  INT --> BUS
  MIG --> BUS
  IA -->|uma pessoa confirma| BUS
  BUS --> CORE --> PLUG --> LOC
  LOC --> REGLAS --> INV --> DB
  BUS --> OUT
  W --> OUT
  W -->|webhooks assinados, EDI 945, 856, 944, 846| EXT
```

1. **Toda gravação é um comando** com nome (`receipt.receive_line`), o
   mesmo para a tela, a API, a migração, as integrações e a IA.
2. **Um comando é uma transação**: a mudança, suas movimentações, sua auditoria
   e seus eventos ficam juntos ou não fica nada. Repetir com a mesma chave não
   duplica nada, o que permite trabalhar sem sinal e tentar de novo as integrações.
3. **O estoque é um livro**: o saldo nunca é editado, ele muda com
   movimentações que não podem ser apagadas; um erro se corrige com outra movimentação.
4. **Personalizar não quebra fluxos**: as camadas `plugin` e `local` e as regras
   próprias acrescentam validações, mas nenhuma desliga permissões, aprovações,
   auditoria nem as regras do banco.

Mais detalhes no [manual técnico](docs/pt-BR/manuales/tecnico/estandar.md#1-arquitetura-em-uma-página).

---

## Idiomas

O aplicativo funciona em seis línguas, com nove opções: espanhol do México (`es-MX`)
e da América Latina (`es-419`), inglês (`en`, `en-GB`), chinês simplificado
(`zh-CN`), japonês (`ja`), português (`pt-BR`, `pt-PT`) e alemão (`de`). O idioma é
definido em três níveis, e vale o mais específico:

1. **Cada pessoa** escolhe o seu ao entrar, no menu, em Minha conta ou com F7 no
   coletor; ele fica guardado na conta dela e a acompanha em qualquer aparelho.
2. **A administração** define o da plataforma em Configurações → Idioma e pode
   definir o de uma pessoa e, se quiser, bloqueá-lo para que ela não o mude.
3. **A instalação** traz um padrão (`VITE_IDIOMA`, `TERMINAL_IDIOMA`,
   `IDIOMA_POR_DEFECTO`); sem nenhum deles, espanhol do México.

Detalhes e permissões no [manual de administração](docs/pt-BR/manuales/administracion/estandar.md#57-idioma-da-plataforma-e-de-cada-pessoa).

---

## Manuais

Cada manual tem uma versão padrão e quatro de nicho (o técnico não tem a de
autopeças) que mostram como o sistema se adapta, com capturas de cada um.

| Manual | Para quem | Padrão | Farmácia | Cadeia fria | Moda | Autopeças |
|---|---|---|---|---|---|---|
| Usuário | Operação e supervisão: cada tela e fluxo RF | [padrão](docs/pt-BR/manuales/usuario/estandar.md) | [farmácia](docs/pt-BR/manuales/usuario/farmacia.md) | [cadeia fria](docs/pt-BR/manuales/usuario/frio.md) | [moda](docs/pt-BR/manuales/usuario/moda.md) | [autopeças](docs/pt-BR/manuales/usuario/refacciones.md) |
| Administração | Quem configura armazéns, regras próprias, perfis, campos e relatórios | [padrão](docs/pt-BR/manuales/administracion/estandar.md) | [farmácia](docs/pt-BR/manuales/administracion/farmacia.md) | [cadeia fria](docs/pt-BR/manuales/administracion/frio.md) | [moda](docs/pt-BR/manuales/administracion/moda.md) | [autopeças](docs/pt-BR/manuales/administracion/refacciones.md) |
| Técnico | Quem instala, mantém ou programa | [padrão](docs/pt-BR/manuales/tecnico/estandar.md) | [farmácia](docs/pt-BR/manuales/tecnico/farmacia.md) | [cadeia fria](docs/pt-BR/manuales/tecnico/frio.md) | [moda](docs/pt-BR/manuales/tecnico/moda.md) | — |

Veja também: [operação em produção](docs/pt-BR/OPERACION.md) ·
[decisões de design](docs/pt-BR/DECISIONES.md) · [integrações e EDI](docs/pt-BR/integraciones.md) ·
[migração](docs/pt-BR/migracion.md) · [IA](docs/pt-BR/ia.md) · [segurança](docs/pt-BR/seguridad.md) ·
[mapa de comandos](docs/MAPA.md) · [índice completo](docs/pt-BR/README.md).

**Infraestrutura e orçamento em três níveis (baixo, médio, alto), com fontes:** [docs/infraestructura.md](docs/pt-BR/infraestructura.md)
**Boas práticas para fazer mudanças e dar nome a comandos, configurações e códigos sem quebrar a operação:** [docs/manuales/buenas-practicas.md](docs/pt-BR/manuales/buenas-practicas.md)
**Assistente (chatbot) e editor de fluxos e processos, uma captura por função:** [docs/manuales/chatbot.md](docs/pt-BR/manuales/chatbot.md) · [docs/manuales/disenador.md](docs/pt-BR/manuales/disenador.md)

---

## Instalar sem programar (Docker Compose)

Você precisa de um computador ou servidor com **Docker** (Docker Desktop no
Windows ou macOS; Docker Engine com o plugin Compose no Linux) e uns 2 GB de
memória livres. O CI repete estes mesmos passos a cada mudança e falha se
demorarem mais de 30 minutos (`scripts/probar-instalacion.sh`).

1. **Baixe o projeto** (botão *Code → Download ZIP* ou `git clone`) e abra
   um terminal na pasta dele.
2. **Crie seu arquivo de configuração** e troque **todas** as senhas:

   ```bash
   cp .env.example .env
   # edite .env: POSTGRES_PASSWORD e WMS_APP_PASSWORD, longas e diferentes
   ```
3. **Inicie**:

   ```bash
   docker compose up -d
   ```

   Na primeira vez, ele constrói a imagem e cria o banco. Quando
   `http://localhost:8080/api/health` responder `{"ok":true}`, está pronto.
4. **Crie sua organização e o primeiro administrador** (ele pede a senha,
   com no mínimo 10 caracteres):

   ```bash
   docker compose exec app node dist/cli/create-org.js --org MIEMPRESA --name "Mi Empresa"
   ```
5. **Entre** em `http://localhost:8080` com o usuário `admin`. O sistema
   pede para ativar o segundo fator (um aplicativo autenticador no celular): o
   perfil de administrador exige isso.
6. **Configure seu armazém** seguindo o
   [manual de administração](docs/pt-BR/manuales/administracion/estandar.md):
   armazém, zonas e endereços, itens, usuários. Ou importe o que você já tem
   com **Migração** (*Migración*, modelos Excel).
7. **Ligue os backups diários** e copie-os para fora do servidor
   ([OPERACION.md](docs/pt-BR/OPERACION.md)):

   ```bash
   docker compose --profile backup up -d
   ```
8. **Para usar fora da sua rede**, coloque o sistema atrás de HTTPS (Caddy, Nginx ou o
   proxy da sua hospedagem) e defina `TRUST_PROXY=true` no `.env`. Não exponha a
   porta do banco.

Quer ver com dados antes? Veja [Experimente com a demo](#experimente-com-a-demo).

---

## Para programadores

Requisitos: Node 22, pnpm 10 e Postgres 16.

```bash
pnpm install
cp .env.example .env                      # ajuste senhas e URLs
createdb almacen
psql -d almacen -c "CREATE ROLE wms_app LOGIN PASSWORD 'la-de-WMS_APP_PASSWORD'"
set -a && . ./.env && set +a              # o servidor lê o ambiente; não carrega o .env sozinho
pnpm db:migrate
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm dev                                  # API em :8080, web em :5173
```

O que fica em cada pasta e pacote (servidor, web, modo terminal, gateway e SDK
de equipamentos, testes de telas, desktop): [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md),
gerado a partir dos README de cada pacote para não ficar desatualizado.

Antes de mudar o código, leia o [AGENTS.md](AGENTS.md) (regras que não se quebram e comandos) e
o [manual técnico](docs/pt-BR/manuales/tecnico/estandar.md#17-receitas-como-adicionar-coisas)
(como acrescentar um comando, um fluxo RF, uma configuração, uma regra, uma migração ou
uma tela). Verificação antes de um commit:

```bash
pnpm -r typecheck && pnpm lint && pnpm test && pnpm build
pnpm docs:generate        # se você mudou comandos: atualiza docs/MAPA.md e docs/openapi.json
```

### Experimente com a demo

```bash
pnpm db:seed                          # organização DEMO: 5 armazéns e usuários por perfil
pnpm simulate -- --rounds 5           # dias de operação com erros humanos
pnpm seed:nicho farmacia              # ou frio, moda, refacciones, todos
pnpm seed:escala tienda -- --dia      # ou plaza, almacen
```

Os cinco armazéns da demo: autopeças, alimentos com validade, e-commerce 3PL com
duas marcas, loja mista (perecíveis e mercearia) e farmácia com controlados. As
senhas são exibidas uma única vez e o sistema pede para trocá-las ao entrar.

---

## Onde hospedar e quanto custa

Você decide onde ele roda: qualquer máquina com Docker e uns 2 GB de memória, ou
Node 22 com um Postgres 16. O sistema tem trabalho contínuo (sela a
auditoria, publica eventos, lê a pasta EDI), então **precisa de um processo
que não entre em repouso**. O que dizem hoje os provedores (consulta feita em
**19 de dezembro de 2026**; os preços mudam, confira antes de contratar):

| Opção | O que diz a página deles | Serve? | Fonte |
|---|---|---|---|
| Oracle Cloud Always Free (Ampere A1) | 2 OCPU e 12 GB de memória no total, 200 GB de disco e 5 backups de volume, sem custo. Uma instância pode ser recuperada pela Oracle se, em 7 dias, a CPU (percentil 95), a rede e a memória ficarem abaixo de 20% | Sim, para começar ou para uma loja. Atenção: um armazém pequeno pode usar menos de 20% e a instância poderia ser retirada; faça backup fora | [docs.oracle.com, Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) |
| DigitalOcean Droplet básico | 1 GiB / 1 vCPU / 25 GiB: 6 USD por mês; 2 GiB / 1 vCPU / 50 GiB: 12 USD por mês. Backups automáticos: +20% (semanal) ou +30% (diário) | Sim. Recomendado 2 GiB para aplicativo e banco na mesma máquina: uns 14,40 USD por mês com backup semanal | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| Hetzner Cloud CX23 | 2 vCPU, 4 GB, 40 GB: 5,99 EUR por mês sem IVA (imposto europeu). No momento da consulta, a página marcava os planos como indisponíveis por enquanto | Sim, se houver disponibilidade | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Neon Free (só o banco) | 1 GB por projeto, 100 horas de computação por mês (umas 400 h com 0,25 CU), é suspenso depois de 5 minutos sem uso, restauração de 6 h, sem backups programados | Não para produção: o worker consulta o banco a cada segundo, então ele nunca é suspenso, e 400 h não bastam para um mês de 730 h | [neon.com/docs/introduction/free-plan](https://neon.com/docs/introduction/free-plan) |
| Render Free | O serviço web entra em repouso depois de 15 minutos sem tráfego; o banco grátis (1 GB) expira em 30 dias; não aceita workers grátis | Não para produção; serve para uma demo de alguns dias | [render.com/docs/free](https://render.com/docs/free) |

**Receita com o plano gratuito (0 USD por mês):**

1. Crie uma conta na Oracle Cloud e uma instância Ampere A1 (por exemplo, 2
   OCPU e 12 GB) com Ubuntu na sua região de origem.
2. Instale o Docker e siga [Instalar sem programar](#instalar-sem-programar-docker-compose).
3. Configure HTTPS com o Caddy (grátis, certificado da Let's Encrypt automático) se você
   tiver um domínio; o domínio é pago à parte.
4. Ligue o perfil `backup` e copie os backups criptografados para outro lugar
   (outra nuvem ou o seu computador): o plano gratuito não garante a sua instância.

**Receita de baixo custo (uns 12 a 15 USD por mês):** uma máquina de 2 GB
(DigitalOcean 12 USD + 20% de backup semanal, ou Hetzner CX23 se houver
disponibilidade), os mesmos passos e backups fora do provedor. Para um CD
com dezenas de operadores, separe o banco em uma máquina própria ou em um
Postgres gerenciado pago e meça com `pnpm bench -- --escenario almacen`.

Criar contas e aceitar os termos de cada provedor é decisão de quem
opera; este projeto não recomenda nenhum em particular.

Orçamento completo (servidores, rede, coletores, impressoras, backups, suporte) por nível de operação: [docs/infraestructura.md](docs/pt-BR/infraestructura.md).

---

## Requisitos e dispositivos

**Para usar.** É um aplicativo web instalável (PWA): abre no navegador e pode ser
"instalado" na tela inicial no Android, iOS e iPadOS, Windows, macOS e Linux, sem
passar por loja de aplicativos. Funciona sem sinal e sincroniza quando a conexão volta.

| Dispositivo | O que é preciso | Status |
|---|---|---|
| Celular ou tablet Android | Chrome atualizado. A câmera lê códigos com o detector do navegador | Testado em emulação de Pixel 7 (Chromium) |
| iPhone ou iPad | Safari atualizado. A câmera lê códigos com ZXing | Testado em emulação de iPhone 14 e iPad (WebKit) |
| Computador | Chrome, Edge, Firefox ou Safari atualizado | Testado no Chromium e no Firefox para desktop |
| Coletor RF com leitor (Zebra com DataWedge, Honeywell, outros com Android) | Leitor em **modo teclado** que envie Enter no final; Chrome no coletor | Testado com leitor simulado; falta testar em coletor físico |
| Leitor USB ou Bluetooth para computador | Modo teclado (HID) | Funciona como teclado; sem teste em equipamento físico |
| Impressora de etiquetas Zebra (ou compatível com ZPL) | Conectada à rede, porta 9100, etiqueta de 4×6 pol para LPN | Testado com o simulador de impressora; falta impressora física |

A compilação do aplicativo mira Chrome/Edge 87+, Firefox 78+ e Safari 14+
(alvo padrão do Vite 6); os testes rodam com as versões
atuais de cada motor. Recomendação: navegador atualizado.

Lê Code 128, EAN-13, EAN-8, UPC-A, QR, Data Matrix, Code 39 e ITF com a câmera;
com leitor, o que o seu leitor conseguir ler.

**Para hospedar.** Docker com Compose, ou Node 22 e Postgres 16, em Linux,
macOS ou Windows, x64 ou ARM64 (a imagem é construída sobre `node:22-alpine`).

---

## O que é simulado e o que exige hardware real

| Peça | Nos testes e na demo | Em produção |
|---|---|---|
| Leitor RF | Teclas a cada 5 ms com Enter (Playwright) | Qualquer leitor em modo teclado; configure o sufixo Enter |
| Câmera | Vídeo de um código Code 128 como câmera falsa do Chromium | Câmera traseira do celular |
| Impressora de etiquetas | `pnpm --filter @almacen/server printer:sim` escuta na 9100, valida o ZPL e salva cada etiqueta como `.zpl` e `.svg` | Impressora ZPL em rede; é registrada com `printer.register` |
| Sinal Wi-Fi | `context.setOffline` corta a rede no meio da separação | A fila sem rede funciona do mesmo jeito |
| Parceiros EDI e ERP | Mensagens de teste assinadas e arquivos X12 de exemplo | Chave de API, segredo de assinatura e mapeamento por parceiro; SFTP montado em `EDI_INBOX_DIR` |
| Assistente de IA | `AI_PROVIDER=simulado`, regras fixas sem rede | Anthropic, OpenAI ou Ollama local, desativado por padrão |
| Sensores de temperatura de câmaras frias | Ainda não existem | A temperatura é registrada no recebimento; o monitoramento contínuo está no [manual de cadeia fria](docs/pt-BR/manuales/tecnico/frio.md#31-monitoramento-contínuo-das-câmaras) |
| Balanças | Balança simulada por TCP no gateway (formato `ST,GS`) e peso digitado à mão | Balança real por USB-COM ou RS-232 através do gateway; falta testar com equipamento real |
| Leitores fixos, RFID, esteiras, luzes, voz e robôs (gateway de equipamentos) | Simuladores de `apps/gateway/src/simulators/` (leitor, RFID, MQTT, luzes, voz, VDA 5050, OPC UA e Modbus) | **Todo o hardware externo só foi testado com simuladores**; veja [o que falta por equipamento](docs/pt-BR/manuales/equipos/README.md#13-o-que-está-testado-e-o-que-está-simulado) e [automação](docs/pt-BR/manuales/equipos/automatizacion.md) |
| Transportadoras | Código de rastreio digitado na expedição | Sem integração com transportadoras (é feita via ERP ou webhook) |

---

## Segurança

| Risco | Controle | Onde |
|---|---|---|
| Alguém apaga o armazém (conta roubada, erro, ransomware) | O banco não permite `DELETE` nem `TRUNCATE` ao aplicativo; gatilhos que recusam essas operações; backups com restauração testada no CI | `db/migrate.ts`, `wms.protect_table`, [OPERACION.md](docs/pt-BR/OPERACION.md) |
| Um funcionário "dá um jeito" em uma falta | Movimentações imutáveis; ajustes grandes com aprovação de outra pessoa; correções ligadas ao original | `core/inventory.ts`, `approval.decide` |
| Alteração do histórico | Auditoria selada em cadeia com SHA-256, verificável | `core/audit.ts`, `check.js` |
| Uma empresa vê dados de outra, ou um lojista os do vizinho | RLS por organização e por depositante no banco, além do filtro do código | `007_rls.sql`, `090_owner_rls.sql` |
| Escalada de permissões | Permissão por comando e escopo por armazém e depositante, verificados no barramento | `core/authz.ts`, `core/bus.ts` |
| Sequência rápida de ações destrutivas | Congela o usuário ou revoga a chave e avisa | `core/bus.ts` |
| Senhas adivinhadas | scrypt, bloqueio depois de várias tentativas, limite por IP, MFA obrigatório para admin | `http/app.ts`, `modules/security.ts` |
| Instrução externa falsa ou repetida | Assinatura HMAC com data, id único por mensagem, chaves com permissões mínimas, sem comandos destrutivos | [integrações](docs/pt-BR/integraciones.md) |
| Injeção | SQL sempre parametrizado, validação de esquema, CSP restritiva | `postgres.js`, `zod`, `http/security.ts` |
| Segredos vazados | Só variáveis de ambiente; gitleaks no CI | `.env.example`, CI |
| Dependências vulneráveis | Versões exatas, `pnpm audit` e semgrep no CI | `.github/workflows/ci.yml` |
| A IA grava algo | Desativada por padrão; só propõe e simula; uma pessoa confirma | [ia.md](docs/pt-BR/ia.md) |

Detalhes e guia de reforço de segurança: [docs/seguridad.md](docs/pt-BR/seguridad.md). Para
relatar uma vulnerabilidade: [SECURITY.md](SECURITY.pt-BR.md).

---

## Como adaptar com a ajuda de uma IA

Qualquer assistente (Claude, ChatGPT, Gemini, Copilot, Cursor) pode ajudar você a
mudar regras, telas ou integrações se tiver contexto: como é o seu
armazém, o que você quer mudar e os arquivos indicados. Passe sempre o
[AGENTS.md](AGENTS.md), que explica o que não se quebra e qual arquivo abrir
(o Claude Code o carrega sozinho por meio do `CLAUDE.md`).

| Quero… | Arquivos para passar |
|---|---|
| Uma regra do meu armazém sem programar ("nada de produtos químicos em cima de alimentos") | `docs/procesos/reglas-propias.md`, `docs/manual-reglas-propias.md` e um exemplo do que você quer bloquear |
| Uma regra em código | `AGENTS.md`, `apps/server/src/local/ejemplo-regla.ts`, `apps/server/src/core/custom-rules-schema.ts` |
| Uma validação extra em um processo | `AGENTS.md`, `apps/server/src/local/index.ts`, o módulo do processo e o teste dele |
| Um comando ou uma tela | `AGENTS.md`, `docs/MAPA.md`, o módulo ou a página mais parecida e o teste correspondente |
| Mudar as etapas do coletor RF | Sem programar: Personalizar. Programando: `apps/server/src/modules/ui.ts` |
| Cores e marca | `apps/web/src/lib/themes.ts` |
| Conectar meu ERP ou minha loja virtual | `docs/integraciones.md`, uma mensagem real de exemplo e o esquema do comando de destino (`/api/meta`) |
| Importar meu estoque de outro sistema | `docs/migracion.md` e as primeiras linhas do seu arquivo |

Exemplos de instruções para copiar:

- "Leia o AGENTS.md. Quero que, no meu armazém, os ajustes de estoque da classe
  CONTROLADOS exijam uma observação. Faça isso na camada local, sem mexer no núcleo, e
  escreva o teste."
- "Com base em docs/manual-reglas-propias.md, escreva o JSON de uma regra que não
  deixe guardar alimentos úmidos e secos no mesmo endereço, para eu criar na tela
  Regras próprias (Reglas propias) e testar em modo de teste."
- "Este é um pedido da minha loja virtual (colo o JSON). Com base em
  docs/integraciones.md, monte o mapeamento para o comando order.create."

Antes de aceitar o que mudou: revise o diff, rode `pnpm -r typecheck`,
`pnpm lint` e `pnpm test`, e experimente em uma branch com a demo. Guia completo:
[manual técnico, 19](docs/pt-BR/manuales/tecnico/estandar.md#19-adaptar-com-a-ajuda-de-uma-ia).

---

## Licença

Autor: **Adrian Azahid García Galicia** ([@AzahidGarcia](https://github.com/AzahidGarcia)),
com desenvolvimento assistido por IA (Claude, da Anthropic). Para citar, veja
[CITATION.cff](CITATION.cff).

[Apache-2.0](LICENSE). Projetado do zero, sem material proprietário de nenhum
fornecedor de WMS. Veja [NOTICE](NOTICE).

É software livre e de uso livre: você pode usar, modificar e redistribuir,
inclusive para fins comerciais, mantendo o aviso de licença. É entregue
"no estado em que se encontra", sem garantias; quem instala é responsável por
testá-lo em um ambiente de testes com os próprios dados antes de operar com ele
(veja [Testes realizados](#pruebas-realizadas) acima).
