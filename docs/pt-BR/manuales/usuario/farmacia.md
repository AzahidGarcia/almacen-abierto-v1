<!-- fuente: docs/manuales/usuario/farmacia.md 032f7e74c878 -->
# Manual do usuário · Farmácia (Botica Alameda)

[Español](../../../manuales/usuario/farmacia.md) · [English](../../../en/manuales/usuario/farmacia.md) · [简体中文](../../../zh-CN/manuales/usuario/farmacia.md) · [日本語](../../../ja/manuales/usuario/farmacia.md) · **Português** · [Deutsch](../../../de/manuales/usuario/farmacia.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** como se opera o almacen-abierto em um CD farmacêutico (exemplo "Botica Alameda"): só o que muda em relação ao manual padrão, como quarentena e liberação sanitária, controlados, recall de lote e FEFO com validade mínima.
- **Vá direto para:** [2. O que muda](#2-o-que-muda-em-relação-ao-padrão) · [7. Quarentena](#7-quarentena-e-liberação-sanitária) · [9. Recall de lote](#9-recall-de-lote-alerta-sanitário) · [12. Exceções](#12-exceções-próprias-de-farmácia)

Este manual mostra como o almacen-abierto se adapta a um **centro de
distribuição farmacêutico**. Ele só explica o que **muda ou se acrescenta**
em relação ao produto padrão; para entrar, usar a tela do coletor, separar,
embalar, carregar e corrigir erros, siga o
[manual padrão](estandar.md).

> [!NOTE]
> **Botica Alameda** é uma marca fictícia. O armazém de exemplo é **FAR ·
> CD farmacêutico (demo)** com o tema **Botica** (verde farmácia com detalhes em
> terracota e letra humanista). Ele é carregado com `pnpm seed:nicho farmacia`. Os
> produtos são reais, com a apresentação tal como a fonte publica
> (veja [Produtos do exemplo](#3-produtos-do-exemplo)); os códigos de barras
> são internos da demo (começam com 29), não os EAN dos fabricantes.

---

## Índice

1. [Como é a aparência](#1-como-é-a-aparência)
2. [O que muda em relação ao padrão](#2-o-que-muda-em-relação-ao-padrão)
3. [Produtos do exemplo](#3-produtos-do-exemplo)
4. [O armazém: zonas e famílias](#4-o-armazém-zonas-e-famílias)
5. [Um dia no CD](#5-um-dia-no-cd)
6. [Receber medicamentos e cadeia fria](#6-receber-medicamentos-e-cadeia-fria)
7. [Quarentena e liberação sanitária](#7-quarentena-e-liberação-sanitária)
8. [Controlados na gaiola](#8-controlados-na-gaiola)
9. [Recall de lote (alerta sanitário)](#9-recall-de-lote-alerta-sanitário)
10. [Separar com FEFO e validade mínima](#10-separar-com-fefo-e-validade-mínima)
11. [Contagem de controlados](#11-contagem-de-controlados)
12. [Exceções próprias de farmácia](#12-exceções-próprias-de-farmácia)
13. [Como foi configurado (para replicar)](#13-como-foi-configurado-para-replicar)
14. [Pedir a uma IA que adapte à sua farmácia](#14-pedir-a-uma-ia-que-adapte-à-sua-farmácia)

---

## 1. Como é a aparência

O mesmo sistema, com outra marca e outras cores. Os botões e os passos são os
do padrão.

| Tela de login | Menu do coletor |
|---|---|
| ![Tela de login com a marca Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/login.png?raw=true) | ![Menu do coletor com o tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-menu.png?raw=true) |

| Celular: menu | Celular: receber |
|---|---|
| ![Menu no celular com o tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/menu-celular.png?raw=true) | ![Receber no celular com o tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

Usuários do exemplo: `far_operador` (Operação do galpão), `far_supervisor`
(Supervisão) e `far_calidad` (responsável técnico; na demo, tem o perfil
Supervisão).

---

## 2. O que muda em relação ao padrão

| Tema | Padrão | Em farmácia |
|---|---|---|
| Ao receber | O que é recebido vai para endereçamento. | **Tudo** entra em **quarentena** até que o responsável técnico libere. |
| Validade ao receber | Sem mínimo. | Não se recebe um lote com **menos de 180 dias** de validade. |
| Temperatura | Só se o item pede. | A insulina (cadeia fria) é recebida com temperatura de **2 a 8 °C**; fora da faixa, é **recusada** na doca. |
| Onde se guarda | Onde o sistema sugerir. | Cada família em sua zona: geral (15 a 25 °C), cadeia fria, **gaiola de controlados**. Cada zona tem a sua própria quarentena. |
| Misturas | Conforme o endereço. | **Um produto por posição** (evita confundir apresentações); lotes do mesmo produto podem ser misturados. |
| Giro ao separar | FIFO de fábrica. | **FEFO** (o primeiro a vencer é o primeiro a sair). |
| Validade mínima ao separar | Sem mínimo. | Não se envia às farmácias nada com **menos de 90 dias** de validade. |
| Recall de lote | Opcional. | Faz parte do dia a dia: um lote é bloqueado em minutos e deixa de ser separado. |
| Quem libera | Supervisão. | O **responsável técnico**, nunca quem recebeu. |

---

## 3. Produtos do exemplo

| SKU | Produto | Apresentação | O que importa no armazém |
|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra paracetamol 500 mg | Caixa com 20 comprimidos | Lote e validade. |
| FAR-ASPIRINA-500-40 | Aspirina 500 mg | Caixa com 40 comprimidos | Lote e validade. |
| FAR-AMOXIL-500-12 | Amoxil amoxicilina 500 mg | Caixa com 12 cápsulas | Antibiótico (com receita). |
| FAR-OMEPRAZOL-20-14 | Avivia omeprazol 20 mg | Caixa com 14 cápsulas | Lote e validade. |
| FAR-METFORMINA-850-30 | Alpharma metformina 850 mg | Caixa com 30 comprimidos | Lote e validade. |
| FAR-RIVOTRIL-2-30 | Rivotril (Roche) clonazepam 2 mg | Caixa com 30 comprimidos | **Controlado**: só na gaiola. |
| FAR-HUMULIN-N-10ML | Humulin N (Lilly) insulina 100 UI/ml | Frasco-ampola de 10 ml (1.000 UI), caixa com 1 | **Cadeia fria** 2 a 8 °C, não congelar. |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen 100 UI/ml | Caixa com 5 canetas de 3 ml | **Cadeia fria** 2 a 8 °C. |
| FAR-ELECTROLIT-MAR-625 | Electrolit (Pisa) maracujá | Frasco de 625 ml | Lote com alerta sanitário no exemplo. |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak seringa 3 ml, agulha 22G × 32 mm | Pacote com 5 | Dispositivo médico estéril: lote e validade da esterilização. |

As fontes de cada produto estão em `docs/procesos/nichos.md`, seção 4.2.

---

## 4. O armazém: zonas e famílias

```mermaid
flowchart LR
  REC[REC-01<br/>doca] --> CUA[CUA-01 / CUA-02<br/>quarentena ambiente]
  REC --> RCUA[R-CUA<br/>quarentena fria]
  REC --> KCUA[K-CUA<br/>quarentena de controlados]
  CUA -->|liberado| GEN[GEN: A-.. e B-..<br/>geral 15 a 25 °C]
  RCUA -->|liberado| RED[RED: R-..<br/>cadeia fria 2 a 8 °C]
  KCUA -->|liberado| CTRL[CTRL: K-..<br/>gaiola de controlados]
  GEN --> PREP[PREP-01<br/>preparação]
  RED --> PREP
  CTRL --> PREP
  PREP --> EMB[EMB-01<br/>expedição]
```

| Zona | Endereços | Regra |
|---|---|---|
| Docas (AND) | REC-01 | Recebimento. |
| Quarentena (CUA) | CUA-01, CUA-02 | Quarentena do que é de temperatura ambiente. |
| Armazém geral (GEN) | A-01-01-01 … B-0n-03-02 | 15 a 25 °C, um produto por posição. |
| Cadeia fria (RED) | R-01-01-01 … e R-CUA | Refrigerado; a quarentena também é fria. |
| Gaiola de controlados (CTRL) | K-01-01-01 … e K-CUA | Só controlados; a quarentena também é controlada. |
| Preparação e expedição (SAL) | PREP-01, EMB-01 | Saída. |
| Devoluções e recusas (DEV) | DEV-01 | Devoluções de farmácias. |

As **famílias** (classes de item) têm suas próprias regras e herdam as da
família pai:

```mermaid
flowchart TD
  MED[FAR-MED · Medicamentos] --> RF[FAR-REDFRIA · Cadeia fria 2 a 8 °C]
  MED --> CT[FAR-CTRL · Controlados]
  DISP[FAR-DISP · Dispositivos médicos]
```

![Endereços do CD farmacêutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

---

## 5. Um dia no CD

```mermaid
sequenceDiagram
  participant L as Laboratório
  participant O as Operador (far_operador)
  participant C as Qualidade (far_calidad)
  participant S as Supervisor (far_supervisor)
  L->>O: Chega com ASN (lote e validade por linha)
  O->>O: Receber: insulina com temperatura
  O-->>L: Recusa insulina a 11 °C e amoxicilina com 60 dias
  O->>O: Endereça na quarentena certa (ambiente, fria ou gaiola)
  C->>C: Confere certificados e libera (Inspecionar)
  O->>O: Endereça o que foi liberado em GEN, RED ou CTRL
  C->>C: Alerta sanitário: bloqueia o lote de Electrolit
  S->>S: Pedidos de Farmacia Centro e Norte, onda FEFO
  O->>O: Separa, embala por farmácia e expede
  S->>O: Inventário rotativo de controlados e insulina
```

---

## 6. Receber medicamentos e cadeia fria

Diagrama base: [Receber do padrão](estandar.md#71-receber-mercadoria). O que muda em farmácia:

```mermaid
flowchart TD
  A(["Linha em Receber"]) --> B["Lote e validade: obrigatórios"]
  B --> C{"É insulina ou outro item<br/>de cadeia fria?"}
  C -->|sim| D["Temperatura °C obrigatória"]
  C -->|não| E
  D --> D1{"Entre 2 e 8 °C?"}
  D1 -->|não| X1["Não se recebe: Recusar na<br/>doca por Temperatura, 6.1"]
  D1 -->|sim| E{"Validade de 180 dias ou mais?"}
  E -->|não| X2["Não se recebe: Recusar na<br/>doca por Validade curta, 6.2"]
  E -->|sim| F["Feito: entra em quarentena<br/>com sua inspeção INS-…"]
  F --> G(["Tarefa de endereçamento para a quarentena:<br/>CUA, R-CUA ou K-CUA"])
```

Recebe-se com o cartão **Receber** do [padrão](estandar.md#71-receber-mercadoria),
com estas mudanças:

1. **Lote** e **Validade** são obrigatórios em todos os produtos. Se você não os
   informar: *FAR-TEMPRA-500-20 é controlado por lote: informe o lote.*
2. Em **FAR-HUMULIN-N-10ML** e **FAR-HUMULIN-N-PEN**, meça a temperatura da
   caixa térmica com o termômetro de espeto ou leia o registrador do caminhão, e
   informe em *Temperatura °C*. Se você não informar: *FAR-HUMULIN-N-PEN
   exige informar a temperatura (faixa 2 a 8 °C).*
3. Ao terminar cada linha, aparece **Feito.**: a linha ficou **em quarentena** com
   seu número de inspeção (INS-…) e uma tarefa de endereçamento para a quarentena
   correspondente.

| Computador | Celular |
|---|---|
| ![Receber no CD farmacêutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-recibir.png?raw=true) | ![Receber no celular, tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

### 6.1 Insulina fora da faixa

Exemplo real do cenário: uma segunda entrega de canetas chega a **11 °C** (o
registrador do caminhão marcou 3 horas fora da faixa).

1. Você informa a temperatura `11`.
2. Aparece em vermelho: *FAR-HUMULIN-N-PEN chegou a 11 °C, fora da faixa 2 a 8 °C.
   Não é recebido: registre como recusa na doca (receipt.refuse).*
3. Toque em **Voltar** até o menu e abra **Recusar na doca**.
4. Item `FAR-HUMULIN-N-PEN`, quantidade `5`, motivo **Temperatura**, observação
   "Chegou a 11 °C; o registrador do caminhão marcou 3 h fora da faixa".
5. **Feito.** A recusa aparece em **Recebimento → Divergências e
   investigações** como *Recusado na doca* para a reclamação ao laboratório.

> [!WARNING]
> Não "resfrie e receba". Uma insulina que passou horas fora de 2 a 8 °C pode
> perder potência mesmo que pareça boa. A recusa protege o paciente.

### 6.2 Validade curta

Uma amoxicilina chega com **60 dias** de validade e o mínimo para receber é 180:

- Aparece: *FAR-AMOXIL-500-12 lote AMOX1C vence em 60 dias e o mínimo para
  receber é 180. Não é recebido: registre como recusa na doca (receipt.refuse).*
- Recuse com o motivo **Validade curta** e a observação "Vence em 60 dias".

Ao terminar o caminhão, **Fechar recebimento**, como no padrão.

---

## 7. Quarentena e liberação sanitária

Diagrama base: [dar o parecer, do padrão](estandar.md#101-dar-o-parecer-de-uma-inspeção-no-coletor). O que muda:

```mermaid
flowchart LR
  A(["Em quarentena"]) --> B["Responsável técnico confere<br/>certificado e documentos"]
  B --> C{"Parecer"}
  C -->|Aprovada| D(["Tarefa de endereçamento para GEN, RED ou CTRL"])
  C -->|Rejeitada ou Parcial| E(["Avariado ou devolução ao laboratório"])
  O["Operador do galpão"] -.->|tenta dar o parecer| X["Sem permissão: quem recebe<br/>não libera"]
```

Tudo o que é recebido fica em quarentena. O operador endereça na quarentena
correspondente (o sistema sugere): Tempra em `CUA-01`, insulina em
`R-CUA`, Rivotril em `K-CUA`.

Depois, o responsável técnico confere o certificado de análise e a
documentação do lote e libera:

**No coletor** (cartão **Inspecionar**):

1. *Escaneie a inspeção (INS-…)*.
2. *Parecer*: **Aprovada** se estiver tudo certo.
3. *Motivo / observação*: por exemplo, "Certificado de análise conferido". Fica em
   **Mais dados**: toque ali antes de escolher o *Parecer*.
4. **Feito.** É criada a tarefa para endereçar o que foi liberado na sua zona (GEN, RED ou CTRL).

**No computador**: **Recebimento → Inspeções de qualidade pendentes →
Aprovar**, ou **Rejeitar** / **Parcial**, como no
[padrão](estandar.md#10-qualidade-e-inspeção).

![Recebimento com inspeções pendentes no CD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true)

> [!IMPORTANT]
> O perfil Operação do galpão não pode dar parecer: assim, quem recebe nunca libera
> o que recebeu. Vale a pena criar um perfil **Responsável técnico** em
> **Perfis e permissões** (copie Supervisão e deixe só ver, inspecionar,
> bloquear e liberar) para não dar permissões demais à Qualidade.

---

## 8. Controlados na gaiola

```mermaid
flowchart LR
  A(["Mover, endereçar, receber ou<br/>ressuprir um controlado"]) --> B{"O destino é um<br/>endereço controlado?"}
  B -->|sim: K-… ou K-CUA| C(["É feito"])
  B -->|não| D["Aviso vermelho: só pode ser guardado<br/>em endereços controlados"]
  D --> E(["Nada foi movido: devolver<br/>à gaiola e avisar"])
  C -.->|regra própria de leitura dupla| F["O coletor pede a segunda leitura"]
```

FAR-RIVOTRIL-2-30 é **controlado**: só pode ficar em endereços marcados
como controlados (a gaiola `K-…` e sua quarentena `K-CUA`). O sistema
impede qualquer outro destino ao receber, endereçar, mover, ressuprir e em paletes.

Exemplo do cenário: alguém tenta mover uma caixa da gaiola para uma prateleira
geral com **Mover**:

- Aparece em vermelho: *FAR-RIVOTRIL-2-30 é um item controlado: só pode ser guardado em
  endereços controlados e A-01-01-01 não é.*
- Nada foi movido. Devolva a caixa à gaiola e avise o supervisor.

> [!TIP]
> Se o seu armazém quer uma **segunda leitura** ao separar
> controlados, ela é montada como regra própria (modelo **Controlados com leitura dupla ao separar**); o
> coletor vai pedir o dado extra na tela. Veja o
> [manual de regras próprias](../../../manual-reglas-propias.md), exemplo de farmácia.

---

## 9. Recall de lote (alerta sanitário)

```mermaid
flowchart TD
  A(["Alerta sanitário"]) --> B["Qualidade: Bloqueios → Lote → Bloquear"]
  B --> C["O lote não é alocado a pedidos;<br/>separa-se o outro lote"]
  C --> D{"Resultado do alerta"}
  D -->|é descartado| E{"Outra pessoa libera?"}
  E -->|sim| F(["Liberado com motivo"])
  E -->|não| X["Não é permitido"]
  D -->|é destruído| G(["Destruição com evidência<br/>e aprovação"])
```

Caso real que o cenário usa: o alerta 368-2024 da Invima (Colômbia) avisou
do roubo de 12.000 frascos do lote **M24J477** de Electrolit maracujá 625 ml;
os distribuidores devem parar de distribuí-lo. No exemplo, o lote
bloqueado é `M24J4771` (o número do dia vai no final).

1. A Qualidade entra em **Contagens e controle → Bloqueios**.
2. Tipo **Lote**, SKU `FAR-ELECTROLIT-MAR-625`, lote `M24J4771`.
3. Motivo: "Alerta sanitário: lote informado como roubado".
4. **Bloquear**.

A partir desse momento, o lote **não é alocado** a nenhum pedido: o sistema separa
o outro lote de Electrolit mesmo que ele vença depois. O lote continua no seu
endereço, visível em **Estoque** como bloqueado.

![Bloqueios no CD farmacêutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/control.png?raw=true)

Para soltá-lo (por exemplo, se o alerta for descartado), use **Liberar** com o
motivo; quem faz isso deve ser outra pessoa, diferente de quem bloqueou. Se o lote for
destruído, isso é feito em **Devoluções → Destruições**, com evidência e
aprovação.

---

## 10. Separar com FEFO e validade mínima

Diagrama base: [Separar do padrão](estandar.md#75-separar). O que muda é qual lote a tarefa traz:

```mermaid
flowchart LR
  A(["Alocar o pedido"]) --> B["Lotes sem bloqueio"]
  B --> C{"Restam 90 dias ou mais?"}
  C -->|não| D["Não é alocado a farmácias"]
  C -->|sim| E["O que vence primeiro: FEFO"]
  E --> F(["Tarefa com esse lote"])
  F -.->|você escaneia outro lote| G["Só é aceito se<br/>respeitar o giro"]
```

Separa-se igual ao [padrão](estandar.md#75-separar). O que muda é qual
lote cai para você:

- A tarefa sempre traz o **lote que vence primeiro** (FEFO). Escaneie esse: se
  escanear outro, o sistema só aceita se respeitar o giro.
- Um lote com menos de **90 dias** de validade não é alocado às farmácias.
- Um lote **bloqueado** nunca aparece em uma tarefa.

Os pedidos de exemplo (Farmacia Centro e Farmacia Norte) levam Electrolit,
insulina, Rivotril e Tempra na mesma onda. São embalados em um contêiner por
farmácia e expedidos.

| Computador | Celular |
|---|---|
| ![Separar no CD farmacêutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-surtir.png?raw=true) | ![Separar no celular, tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true) |

> [!NOTE]
> A insulina é separada da cadeia fria e embalada em sua própria caixa térmica: o
> sistema não junta refrigerado com ambiente ao sugerir caixas.

---

## 11. Contagem de controlados

Diagrama base: [Contar do padrão](estandar.md#77-contar). O que muda quando há uma diferença:

```mermaid
flowchart LR
  A(["Diferença em controlados"]) --> B["Rejeitar e pedir recontagem"]
  B --> C["Conferir as movimentações do lote"]
  C --> D{"O que foi?"}
  D -->|erro de registro| E(["movement.correct"])
  D -->|perda real| F(["Ajuste com seu termo<br/>e aprovação"])
```

Os controlados e a insulina são contados com frequência (inventário rotativo). Conta-se
com o cartão **Contar** do [padrão](estandar.md#77-contar).

| Computador | Celular |
|---|---|
| ![Contar no CD farmacêutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-contar.png?raw=true) | ![Contar no celular, tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-contar.png?raw=true) |

> [!WARNING]
> Uma diferença em controlados **não se ajusta sem investigar**. Em
> **Diferenças a aprovar**, use **Rejeitar** e peça recontagem; confira as
> movimentações do lote (**Relatórios personalizados → Movimentações de estoque**) e,
> se foi erro de registro, corrija com `movement.correct`
> ([padrão, seção 13](estandar.md#13-corrigir-um-erro-sem-que-ele-vire-falta)).
> Só uma perda real se aplica como ajuste, com seu termo.

---

## 12. Exceções próprias de farmácia

| Aconteceu isto | Mensagem | O que você faz |
|---|---|---|
| Insulina fora de 2 a 8 °C | *…chegou a 11 °C, fora da faixa 2 a 8 °C. Não é recebido…* | Recusar na doca, motivo **Temperatura**. |
| Lote com pouca validade | *…vence em 60 dias e o mínimo para receber é 180…* | Recusar na doca, motivo **Validade curta**. |
| Lote vencido | *O lote … está vencido… Não é recebido* | Recusar na doca, motivo **Vencido**. |
| Controlado fora da gaiola | *…é um item controlado: só pode ser guardado em endereços controlados…* | Devolver a `K-…` e avisar. |
| Insulina em uma prateleira de temperatura ambiente | *…é refrigerado e o endereço … é de temperatura ambiente.* | Endereçar em `R-…`. |
| Duas apresentações na mesma posição | *O endereço … não permite misturar itens (já tem …).* | Usar outra posição. |
| Alerta sanitário de um lote | — | Qualidade: **Bloqueios → Lote → Bloquear**. |
| Lote diferente do que está no aviso | Divergência *Lote diferente do anunciado* | É recebido; o supervisor verifica com o laboratório. |
| Diferença na contagem de controlados | Recontagem | Investigar antes de aplicar. |
| Devolução de farmácia | — | Receber devolução; inspecionar; o que for duvidoso vai para **Quarentena** ou é destruído com evidência. |

---

## 13. Como foi configurado (para replicar)

Tudo isto foi feito com configurações e famílias, sem programar. Quem configura é a
Administração, em **Configurações** (nível armazém ou família) e **Endereços**:

| Regra | Configuração | Nível | Valor |
|---|---|---|---|
| Giro | `outbound.allocation_strategy` | armazém FAR | `FEFO` |
| Validade mínima para separar | `outbound.min_remaining_shelf_life_days` | armazém FAR | `90` |
| Tudo para quarentena | `inbound.receive_to_quarantine` | armazém FAR | `true` |
| Validade mínima para receber | `inbound.min_shelf_life_days` | armazém FAR | `180` |
| Zonas de endereçamento | `inbound.putaway_zone_codes` | armazém / família | `GEN, CUA` / cadeia fria `RED` / controlados `CTRL` |
| Faixa de temperatura | `inbound.temperature_range_c` | família FAR-REDFRIA | 2 a 8 |
| O que fazer fora da faixa | `inbound.temperature_out_of_range_action` | família FAR-REDFRIA | `reject` |
| Tema | `ui.theme` | armazém FAR | Botica, "Botica Alameda" |

Os endereços foram gerados por intervalos com "um item por posição" e os da
gaiola, marcados como **controlados**. Para acrescentar suas próprias regras (por
exemplo, "um controlado só é separado para clientes com licença vigente"), vá ao
[manual de regras próprias](../../../manual-reglas-propias.md).

---

## 14. Pedir a uma IA que adapte à sua farmácia

```text
Estou passando o manual padrão do almacen-abierto e o de farmácia. Adapte ao meu
armazém: farmácia hospitalar com 1 doca, câmara fria de 2 a 8 °C,
geladeira de vacinas, armário de controlados com chave e área de
oncológicos. Use os nomes de botões do manual sem inventar telas.
Meus produtos de exemplo: Paracetamol 1 g IV frasco 100 ml, Heparina 5.000 UI
frasco-ampola, Morfina 10 mg ampola (controlado). No final, liste as
configurações que eu teria que mudar (validade mínima, zonas, temperatura) e quais
regras próprias você recomenda, explicadas passo a passo para quem não programa.
```

Para o resto (entrar, segundo fator, sem rede, correções, glossário), siga
o [manual padrão](estandar.md).
