<!-- fuente: docs/diagramas.md 27769bab9016 -->
# Diagramas do almacen-abierto

[Español](../diagramas.md) · [English](../en/diagramas.md) · [简体中文](../zh-CN/diagramas.md) · [日本語](../ja/diagramas.md) · **Português** · [Deutsch](../de/diagramas.md)

Diagramas em Mermaid (o GitHub os desenha sozinho). Descrevem como o
sistema é feito hoje; se você mudar o fluxo, mude também o diagrama.

## 1. Um único caminho para gravar

Tudo o que altera dados, venha de onde vier, é um comando com nome que
roda em uma única transação.

```mermaid
flowchart LR
  P[Telas web] --> BUS
  RF[Coletor RF / celular<br/>com fila sem sinal] --> BUS
  API[API REST + chaves] --> BUS
  IMP[Migração<br/>modelo + simulação] --> BUS
  INT[Caixa de entrada de integrações<br/>JSON e EDI X12] --> BUS
  IA[Assistente de IA<br/>só propõe com simulação] -.-> BUS
  BUS{{Barramento de comandos<br/>esquema, permissão, alcance,<br/>idempotência, aprovação}}
  BUS --> TX
  subgraph TX[Uma transação do Postgres]
    C[Alteração em tabelas]
    M[Movimento imutável<br/>applyMovement]
    A[Auditoria]
    O[Evento no outbox]
  end
  TX --> W[Worker: sela a auditoria,<br/>publica eventos, roda a fila]
  W --> WH[Webhooks assinados<br/>com novas tentativas]
```

As camadas `plugin` e `local` se encaixam antes, depois ou no lugar do
handler, mas o esquema, as permissões, a aprovação e as regras de
estoque são aplicados do mesmo jeito (teste: `test/cumplimiento.test.ts`, "capas de
comandos").

## 2. Uma instrução externa

```mermaid
flowchart TD
  E[Mensagem com envelope:<br/>id, tipo@versão, assinatura] --> F{Assinatura válida<br/>e no prazo?}
  F -- não --> R1[É recusada na entrada]
  F -- sim --> D{Esse id já chegou?}
  D -- mesmo conteúdo --> R2[Devolve o resultado original]
  D -- outro conteúdo --> R3[Conflito: não é processada]
  D -- nova --> G[É salva como veio: recebida]
  G --> MP{Há mapeamento ativo<br/>para esse tipo?}
  MP -- não --> NR[Requer revisão]
  MP -- sim --> V{A entrada é válida<br/>para O SEU comando?}
  V -- não --> NR
  V -- sim --> X[Executa um único comando<br/>com o id como chave]
  X -- ok --> EX[Executada: cada movimento<br/>guarda o id da mensagem]
  X -- regra de negócio --> RJ[Recusada com motivo claro]
  X -- pede aprovação --> PA[Pendente de aprovação]
  NR --> RP[Corrigir o mapeamento ou o dado mestre<br/>e reprocessar]
  RJ --> RP
  RP --> MP
```

## 3. O percurso da mercadoria

```mermaid
flowchart LR
  ASN[ASN / ordem de compra<br/>ou recebimento às cegas] --> REC[Recebimento na doca<br/>lote, validade, série,<br/>temperatura, LPN]
  REC -->|qualidade| QC[Inspeção /<br/>quarentena]
  QC --> PUT
  REC -->|pedido esperando| XD[Cross-dock]
  REC --> PUT[Endereçamento dirigido<br/>regras e prévia]
  PUT --> ALM[(Armazenagem)]
  ALM --> REA[Ressuprimento mín/máx<br/>ou urgente]
  REA --> PICKLOC[(Endereço de separação)]
  ALM --> OLA
  PICKLOC --> OLA[Ondas / sem onda<br/>alocação FIFO-FEFO]
  OLA --> SUR[Separação RF<br/>discreta, em lote, cluster, zona]
  SUR --> EMP[Embalagem e caixas<br/>etiquetas ZPL / GS1-128]
  XD --> EMP
  EMP --> CAR[Carregamento do caminhão<br/>lacre e pátio]
  CAR --> EMB[Expedição<br/>945 / 856]
  ALM -.-> CON[Inventários rotativos,<br/>ABC e geral]
  EMB -.-> DEV[Devoluções RMA,<br/>RTV e destruição]
  DEV -.-> ALM
```

## 4. Ajuste versus correção de erro humano

```mermaid
flowchart TD
  Q{A diferença existe<br/>fisicamente?}
  Q -- sim: perda, avaria, roubo --> AJ[inventory.adjust<br/>com motivo do catálogo]
  AJ --> AP1{Passa do limite<br/>de unidades ou valor?}
  AP1 -- sim --> APR[Outra pessoa aprova<br/>com segundo fator]
  AP1 -- não --> OK1[Aplicado: conta na acurácia]
  Q -- não: dedo errado,<br/>item ou endereço errado --> CO[movement.correct<br/>aponta para o movimento original]
  CO --> AP2{É da própria pessoa, dentro da<br/>janela e abaixo do limite?}
  AP2 -- sim --> OK2[Inverso + movimento correto,<br/>ligados; conta como erro de digitação]
  AP2 -- não --> APR
  CO --> CH[Se o estoque já foi usado:<br/>mostra a cadeia de movimentos]
```

## 5. Ciclo de uma regra própria

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: testar (só avisa)
  testing --> active: ativar (se bloqueia, outra pessoa aprova)
  active --> paused
  paused --> active
  testing --> draft
  active --> testing
  draft --> archived
  testing --> archived
  active --> archived
  paused --> archived
  archived --> draft
  note right of testing
    rule.simulate roda um caso à mão
    ou os últimos movimentos, sem gravar
  end note
```

Detalhes de cada fluxo: [manual de operação](manual-operacion.md),
[manual de administração](manual-administracion.md),
[regras próprias](manual-reglas-propias.md), [integrações](integraciones.md)
e a [matriz de conformidade do plano](cumplimiento.md).
