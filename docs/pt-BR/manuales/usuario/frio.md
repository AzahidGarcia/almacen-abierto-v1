<!-- fuente: docs/manuales/usuario/frio.md 15c93f893ef1 -->
# Manual do usuário · Frigorífico (Cumbre Fría)

[Español](../../../manuales/usuario/frio.md) · [English](../../../en/manuales/usuario/frio.md) · [简体中文](../../../zh-CN/manuales/usuario/frio.md) · [日本語](../../../ja/manuales/usuario/frio.md) · **Português** · [Deutsch](../../../de/manuales/usuario/frio.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** como se opera o almacen-abierto em um frigorífico (exemplo "Cumbre Fría"): só o que muda em relação ao manual padrão, como receber com temperatura, a câmara correta, peso variável, FEFO e trabalhar sem sinal.
- **Vá direto para:** [2. O que muda](#2-o-que-muda-em-relação-ao-padrão) · [6. Receber com temperatura](#6-receber-com-temperatura) · [9. Peso variável](#9-quilos-e-peso-variável) · [13. Exceções](#13-exceções-próprias-do-frio)

Este manual mostra como o almacen-abierto se adapta a um **frigorífico de
alimentos refrigerados e congelados**. Ele só explica o que **muda ou se
acrescenta** em relação ao produto padrão; para o resto (entrar, tela do
coletor, embalagem, carga, correções), siga o [manual padrão](estandar.md).

> [!NOTE]
> **Cumbre Fría** é uma marca fictícia. O armazém de exemplo é **CFR ·
> Frigorífico de alimentos (demo)** com o tema **Glaciar** (azul-gelo e ciano,
> letra geométrica). Ele é carregado com `pnpm seed:nicho frio`. Os produtos são
> reais (laticínios, frango e congelados de marcas vendidas no México), com
> a apresentação conforme a fonte; os códigos de barras são internos da
> demo (começam com 29).

---

## Índice

1. [Como é a aparência](#1-como-é-a-aparência)
2. [O que muda em relação ao padrão](#2-o-que-muda-em-relação-ao-padrão)
3. [Produtos do exemplo](#3-produtos-do-exemplo)
4. [As câmaras](#4-as-câmaras)
5. [Um dia no frigorífico](#5-um-dia-no-frigorífico)
6. [Receber com temperatura](#6-receber-com-temperatura)
7. [Congelado acima da temperatura: bloqueio e parecer](#7-congelado-acima-da-temperatura-bloqueio-e-parecer)
8. [Endereçar na câmara correta](#8-endereçar-na-câmara-correta)
9. [Quilos e peso variável](#9-quilos-e-peso-variável)
10. [Separar com FEFO e validade mínima por família](#10-separar-com-fefo-e-validade-mínima-por-família)
11. [Perda por vencimento](#11-perda-por-vencimento)
12. [Trabalhar na câmara sem sinal](#12-trabalhar-na-câmara-sem-sinal)
13. [Exceções próprias do frio](#13-exceções-próprias-do-frio)
14. [Como foi configurado (para replicar)](#14-como-foi-configurado-para-replicar)
15. [Pedir a uma IA que adapte ao seu frigorífico](#15-pedir-a-uma-ia-que-adapte-ao-seu-frigorífico)

---

## 1. Como é a aparência

| Tela de login | Menu do coletor |
|---|---|
| ![Tela de login com a marca Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/login.png?raw=true) | ![Menu do coletor com o tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-menu.png?raw=true) |

| Celular: menu | Celular: receber |
|---|---|
| ![Menu no celular com o tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/menu-celular.png?raw=true) | ![Receber no celular com o tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

> [!TIP]
> Em câmaras onde a tela embaça ou com luvas grossas, ative o **Alto contraste** em
> **Minha conta**. A Administração pode aumentar o **Tamanho da letra** em
> **Personalizar** só para este armazém.

Usuários do exemplo: `cfr_operador`, `cfr_supervisor` e `cfr_calidad`.

---

## 2. O que muda em relação ao padrão

| Tema | Padrão | No frigorífico |
|---|---|---|
| Temperatura ao receber | Só se o item pede. | **Cada linha** é recebida com sua temperatura: refrigerados **0 a 4 °C**, congelados **-30 a -15 °C**. |
| Fora da faixa | Recusar. | Refrigerado **é recusado** na doca; congelado acima da temperatura **entra bloqueado** na quarentena de congelamento e a Qualidade dá o parecer. |
| Onde se guarda | Onde o sistema sugerir. | Refrigerados só na câmara **REF**, congelados só na **CON**. Nunca o contrário. |
| Endereços | Conforme a configuração. | Posições de palete com **um só item e um só lote**, para o FEFO ser exato. Endereça-se em posições vazias. |
| Giro | FIFO. | **FEFO**. |
| Validade mínima ao separar | Sem mínimo. | Por família: laticínios **5 dias**, carnes frescas **3 dias**, congelados **30 dias**. |
| Unidade de medida | Unidades. | O frango fresco é controlado **por quilo**, com decimais (85,4 kg). |
| Vencidos | Ajuste. | **Perda por vencimento** com o motivo `CADUCIDAD`. |

---

## 3. Produtos do exemplo

| SKU | Produto | Apresentação | Família | Unidade |
|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala leite integral fresco | Caixa de 1 L | Laticínios | PZA |
| FRI-YOPLAIT-NAT-1KG | Yoplait iogurte batido natural | 1 kg | Laticínios | PZA |
| FRI-LALA-OAXACA-400 | Lala queijo Oaxaca | 400 g | Laticínios | PZA |
| FRI-LALA-OAXACA-L-400 | Lala queijo Oaxaca light | 400 g | Laticínios | PZA |
| FRI-BACHOCO-PECHUGA-KG | Bachoco peito de frango fresco | Por quilo | Carnes frescas | **KG** |
| FRI-BACHOCO-FILETE-KG | Bachoco filé de peito | Por quilo | Carnes frescas | **KG** |
| FRI-LAHUERTA-COMB-500 | La Huerta seleta de legumes | Pacote de 500 g | Congelados | PZA |
| FRI-BACHOCO-NUGGETS-500 | Bachoco nuggets de peito | 500 g | Congelados | PZA |
| FRI-PECHUGA-CONG-KG | Peito sem osso congelado | Por quilo | Congelados | **KG** |

Todos com **lote** e **validade**. As fontes estão em
`docs/procesos/nichos.md`, seção 4.3.

---

## 4. As câmaras

```mermaid
flowchart LR
  REC[REC-01<br/>doca com túnel] -->|0 a 4 °C| REF[Câmara REF<br/>F1-.. e F2-..<br/>refrigeração]
  REC -->|-15 °C ou menos| CON[Câmara CON<br/>C1-..<br/>congelamento]
  REC -->|congelado acima da temperatura| CCUA[C-CUA<br/>quarentena congelada]
  CCUA -->|aprovado| CON
  CCUA -->|rejeitado| CM[C-MERMA / avariado]
  REF --> PREP[PREP-01]
  CON --> PREP
  PREP --> EMB[EMB-01]
```

| Zona | Endereços | Regra |
|---|---|---|
| Câmara de refrigeração 0 a 4 °C (REF) | F1-01-01-01 …, F2-01-01-01 … | Temperatura *refrigerado*; palete de um item e um lote. |
| Câmara de congelamento -18 °C (CON) | C1-01-01-01 … | Temperatura *congelado*; palete de um item e um lote. |
| Quarentena congelada | C-CUA | O que chega acima da temperatura, enquanto a Qualidade decide. |
| Perda congelada | C-MERMA | O que vai ser destruído sem romper a cadeia. |
| Docas, preparação, devoluções | REC-01, PREP-01, EMB-01, DEV-01 | Como no padrão. |

Famílias:

```mermaid
flowchart TD
  R[CFR-REFRIG · Refrigerados<br/>0 a 4 °C, recusar] --> L[CFR-LACTEO · Laticínios<br/>validade mínima 5 dias]
  R --> C[CFR-CARNE · Carnes frescas<br/>validade mínima 3 dias]
  G[CFR-CONG · Congelados<br/>-30 a -15 °C, bloquear<br/>validade mínima 30 dias]
```

![Endereços do frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

---

## 5. Um dia no frigorífico

```mermaid
sequenceDiagram
  participant P as Fornecedor
  participant O as Operador (cfr_operador)
  participant C as Qualidade (cfr_calidad)
  participant S as Supervisor (cfr_supervisor)
  P->>O: Chega com ASN (lote e validade)
  O->>O: Receber: temperatura em cada linha
  Note over O: Nuggets a -12 °C: entram bloqueados
  O-->>P: Recusa iogurte de outro caminhão a 9 °C
  O->>O: Endereça: refrigerado em REF, congelado em CON
  C->>C: Nuggets com cristais de gelo: rejeitado (avariado)
  S->>S: Pedidos: leite, iogurte, 10,5 kg de peito, legumes
  O->>O: Separa por FEFO, o leite que vence em 3 dias não sai
  S->>S: Perda por vencimento desse leite
  S->>O: Inventário rotativo da câmara de congelamento
```

---

## 6. Receber com temperatura

Diagrama base: [Receber do padrão](estandar.md#71-receber-mercadoria). O que muda no frio:

```mermaid
flowchart TD
  A(["Linha em Receber"]) --> B["Lote, validade e<br/>temperatura: obrigatórios"]
  B --> C{"O que é?"}
  C -->|refrigerado| D{"Entre 0 e 4 °C?"}
  D -->|não| X1(["Não se recebe: Recusar<br/>na doca, 6.1"])
  D -->|sim| OK(["Recebido"])
  C -->|congelado| E{"A -15 °C ou menos?"}
  E -->|sim| OK
  E -->|não| X2(["Entra bloqueado em C-CUA<br/>para parecer, 7"])
```

Recebe-se com **Receber** do [padrão](estandar.md#71-receber-mercadoria).
O que é diferente:

1. **Lote** e **Validade** obrigatórios.
2. *Temperatura °C* obrigatória em **todos** os produtos. Meça o centro do
   produto (termômetro de espeto na caixa mais exposta, perto da porta
   do caminhão) ou leia o registrador. Para congelados, digite o sinal de menos:
   `-20`.
3. Se você esquecer: *FRI-LALA-ENTERA-1L exige informar a temperatura (faixa
   0 a 4 °C).*

| Computador | Celular |
|---|---|
| ![Receber no frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-recibir.png?raw=true) | ![Receber no celular, tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

### 6.1 Refrigerado quente: é recusado

Exemplo do cenário: outro caminhão traz iogurte a **9 °C**.

1. Você informa `9`.
2. Aparece em vermelho: *FRI-YOPLAIT-NAT-1KG chegou a 9 °C, fora da faixa 0 a 4 °C.
   Não é recebido: registre como recusa na doca (receipt.refuse).*
3. Abra **Recusar na doca**: item `FRI-YOPLAIT-NAT-1KG`, quantidade `40`,
   motivo **Temperatura**, observação "Chegou a 9 °C".

> [!NOTE]
> O critério de recusar refrigerados acima de 4 °C segue a
> NOM-251-SSA1-2009 (norma mexicana de práticas de higiene). O seu armazém pode mudar a
> faixa por família ou por item.

---

## 7. Congelado acima da temperatura: bloqueio e parecer

```mermaid
flowchart LR
  A(["Congelado acima de -15 °C"]) --> B["Entra em quarentena C-CUA<br/>com inspeção e divergência"]
  B --> C["A Qualidade abre uma caixa"]
  C --> D{"Cristais de gelo<br/>dentro do pacote?"}
  D -->|sim| E(["Rejeitada: vai para avariado<br/>e é destruído com evidência"])
  D -->|não| F(["Aprovada: é endereçado<br/>na câmara CON"])
```

Um congelado acima de -15 °C não é recusado automaticamente: pode ser só a
camada de fora. Ele entra **bloqueado** e a Qualidade decide.

Exemplo do cenário: os nuggets chegam a **-12 °C**.

1. Você informa `-12`. Aparece **Feito.**: a linha entrou **em quarentena** com
   número de inspeção (INS-…) e o endereçamento vai para `C-CUA`.
2. Em **Recebimento** aparecem a divergência *Temperatura* e a inspeção pendente.
3. A Qualidade abre uma caixa e confere. Se há **cristais de gelo** dentro do
   pacote, houve descongelamento.
4. Parecer (cartão **Inspecionar** ou **Recebimento → Rejeitar**):
   **Rejeitada**, o que foi rejeitado vai para **Avariado**, observação "Amostra com cristais de
   gelo: houve descongelamento".
5. Se estava bom: **Aprovada** e é endereçado na câmara CON.

![Recebimento com a inspeção do congelado acima da temperatura](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true)

> [!WARNING]
> Um produto descongelado **não volta a ser congelado** para venda. Se a Qualidade
> o rejeita, ele vai para avariado e é destruído com evidência.

---

## 8. Endereçar na câmara correta

Diagrama base: [Endereçar do padrão](estandar.md#74-endereçar). O que muda:

```mermaid
flowchart LR
  A(["Escanear destino"]) --> B{"Câmara da temperatura certa?"}
  B -->|não| X1["Aviso vermelho: congelado na<br/>refrigeração ou o contrário"]
  B -->|sim| C{"A posição está vazia<br/>ou tem o mesmo lote?"}
  C -->|não| X2["Não permite misturar lotes"]
  C -->|sim| D(["Endereçado"])
  X1 --> A
  X2 --> A
```

Endereça-se com **Endereçar** ou **Endereçar palete** do padrão. O sistema
sugere uma **posição vazia** da câmara correspondente.

Exemplo do cenário: o operador de empilhadeira quer deixar os legumes
congelados na refrigeração "porque é mais perto da doca":

- Ele escaneia `F2-01-01-01` e escreve o motivo.
- Aparece em vermelho: *FRI-LAHUERTA-COMB-500 é congelado e o endereço
  F2-01-01-01 é refrigerado.*
- Nada foi movido. Leve para o endereço sugerido em `C1-…`.

Outra mensagem frequente: *O endereço F1-01-01-01 não permite misturar lotes.*
Cada posição leva um só lote para que o giro seja exato.

> [!TIP]
> Enderece **primeiro** o que chegou, antes de separar: cada minuto na doca
> aumenta a temperatura. O indicador **Da doca ao endereço**, em **Indicadores**,
> mede quanto tempo leva.

---

## 9. Quilos e peso variável

```mermaid
flowchart LR
  A(["Item"]) --> B{"Como é controlado?"}
  B -->|por quilo| C["Quantidade com decimais<br/>ao receber, separar e contar"]
  B -->|peça de peso variável| D["Peso real em kg além<br/>da quantidade"]
  B -->|unidade normal| E["Quantidade inteira"]
  C --> F(["O saldo fica em quilos"])
  D --> F
```

O peito e o filé de frango são controlados **por quilo** (unidade base `KG`):

- Ao receber, *Quantidade* leva decimais: `85.4`.
- Ao separar, a tarefa diz quantos quilos (por exemplo, `10.5`) e em *Quantidade*
  você informa o que a balança marcou.
- Na contagem, *Quantidade contada* é em quilos.

Para produtos vendidos por peça, mas em que cada peça pesa diferente (queijo
em peça, cortes embalados), o seu armazém pode ativar **peso variável** no
item: aí você preenche o passo opcional *Peso real (kg), se for de peso
variável* ao receber e ao separar (nos outros itens, você pula).

| Separar no computador | Separar no celular |
|---|---|
| ![Separar no frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-surtir.png?raw=true) | ![Separar no celular, tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-surtir.png?raw=true) |

---

## 10. Separar com FEFO e validade mínima por família

Diagrama base: [Separar do padrão](estandar.md#75-separar). O que muda é qual lote sai:

```mermaid
flowchart LR
  A(["Alocar"]) --> B{"Validade restante maior ou igual à<br/>mínima da sua família?"}
  B -->|não: laticínios 5, carnes 3,<br/>congelados 30 dias| C["Não é alocado:<br/>próximo lote"]
  C --> B
  B -->|sim| D(["O que vence primeiro"])
  C -.->|não há outro lote| E(["O pedido fica incompleto:<br/>o supervisor decide"])
```

Separa-se como no [padrão](estandar.md#75-separar). O que muda é qual
lote sai:

- Sempre o que **vence primeiro**.
- Um lote não sai se restar menos validade que a mínima da sua família (laticínios
  5 dias, carnes 3, congelados 30). No cenário, um lote de leite que
  vence em 3 dias **não é alocado**: o sistema usa o próximo lote.

Os pedidos de exemplo (Tienda Lomas e Cocina Industrial Sur) levam leite,
iogurte, peito por quilo e legumes na mesma onda. O sistema não junta
congelado com refrigerado ao sugerir caixas.

---

## 11. Perda por vencimento

```mermaid
flowchart TD
  A(["Lote que não pode mais sair"]) --> B{"A validade foi<br/>registrada certo?"}
  B -->|não| C(["inventory.lot_update:<br/>é correção, não perda"])
  B -->|sim| D["inventory.adjust: shrinkage,<br/>CADUCIDAD, delta negativo"]
  D --> E["Simular e Executar"]
  E --> F{"Passa do limite?"}
  F -->|sim| G["Pendente de aprovação"]
  F -->|não| H(["Perda registrada"])
  G --> H
```

O que não pode mais sair é baixado como **perda**, não como erro.

1. O supervisor busca o saldo em **Estoque** (no exemplo, leite lote
   `LECHE-ANT` em `F1-01-01-01`, 48 unidades).
2. Entra em **Comandos → inventory.adjust** e preenche: armazém `CFR`, endereço,
   SKU, lote, **delta** `-48`, **category** `shrinkage` (perda),
   **reasonCode** `CADUCIDAD`, observação "Vence em 3 dias; o cliente pede 5 de
   validade mínima".
3. **Simular (não salva)**, confere e **Executar**. Se passar do limite, fica
   pendente de aprovação.

> [!IMPORTANT]
> Perda por vencimento é perda de verdade: aparece em **Indicadores → Ajustes por tipo**. Um
> lote que ainda não venceu também é perda se já não cumpre a validade mínima e não
> pode sair. Se a validade só foi registrada errada, não é perda: corrige-se a data com `inventory.lot_update` (veja o
> [padrão, seção 13](estandar.md#13-corrigir-um-erro-sem-que-ele-vire-falta)).

---

## 12. Trabalhar na câmara sem sinal

Diagrama base: [Sem rede do padrão](estandar.md#122-sem-rede-e-conflito-ao-sincronizar). Na câmara:

```mermaid
flowchart LR
  A(["Com sinal: pegar suas tarefas"]) --> B["Entrar na câmara"]
  B --> C["Separar ou contar: fica salvo"]
  C --> D["Sair: é enviado sozinho"]
  D --> E(["A nuvem esvazia"])
  B -.->|não pegou tarefas antes| X["Sem sinal não há tarefas novas"]
```

Dentro das câmaras, o Wi-Fi costuma falhar. O coletor continua funcionando com
as tarefas salvas (veja o [padrão, 12.2](estandar.md#122-sem-rede-e-conflito-ao-sincronizar)):

1. Pegue suas tarefas **antes** de entrar na câmara (com sinal).
2. Lá dentro, separe ou conte normalmente; você verá *Sem sinal: ficou salvo e será
   enviado sozinho quando a rede voltar.*
3. Ao sair, a nuvem no topo esvazia sozinha.

| Contar no computador | Contar no celular |
|---|---|
| ![Contar no frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-contar.png?raw=true) | ![Contar no celular, tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true) |

---

## 13. Exceções próprias do frio

| Aconteceu isto | Mensagem ou sinal | O que você faz |
|---|---|---|
| Refrigerado acima de 4 °C | *…chegou a 9 °C, fora da faixa 0 a 4 °C. Não é recebido…* | Recusar na doca, motivo **Temperatura**. |
| Congelado acima de -15 °C | Entra em quarentena (`C-CUA`) | A Qualidade confere se há cristais de gelo e dá o parecer. |
| Congelado na refrigeração (ou o contrário) | *…é congelado e o endereço … é refrigerado.* | Endereçar na câmara certa. |
| Dois lotes em uma posição | *O endereço … não permite misturar lotes.* | Usar outra posição vazia. |
| Lote com pouca validade para o cliente | Não é alocado; usa-se outro lote | Se não houver outro, o pedido fica incompleto e o supervisor decide. |
| Produto vencido na câmara | — | Perda com `inventory.adjust`, `shrinkage`, `CADUCIDAD`. |
| Falha de uma câmara | — | Bloquear por **Endereço** em **Contagens e controle → Bloqueios** cada posição afetada enquanto a Qualidade confere. |
| Quilos registrados errado | — | Corrigir com `movement.correct` (é erro humano, não perda). |

> [!NOTE]
> Hoje o sistema não lê sensores de temperatura das câmaras nem bloqueia uma
> zona inteira de uma só vez; veja o que está pendente em `docs/procesos/nichos.md`.

---

## 14. Como foi configurado (para replicar)

| Regra | Configuração | Nível | Valor |
|---|---|---|---|
| Giro | `outbound.allocation_strategy` | armazém CFR | `FEFO` |
| Endereçamento em posições vazias | `inbound.putaway_strategy` | armazém CFR | `empty_location` |
| Zonas por família | `inbound.putaway_zone_codes` | família | Refrigerados `REF`, Congelados `CON` |
| Faixa de refrigerados | `inbound.temperature_range_c` | CFR-REFRIG | 0 a 4 |
| Ação para refrigerados | `inbound.temperature_out_of_range_action` | CFR-REFRIG | `reject` |
| Faixa de congelados | `inbound.temperature_range_c` | CFR-CONG | -30 a -15 |
| Ação para congelados | `inbound.temperature_out_of_range_action` | CFR-CONG | `quarantine` |
| Validade mínima | `outbound.min_remaining_shelf_life_days` | Laticínios / Carnes / Congelados | 5 / 3 / 30 |
| Tema | `ui.theme` | armazém CFR | Glaciar, "Cumbre Fría" |

As posições foram geradas por intervalos como palete simples, com classe de
temperatura e sem misturar itens nem lotes. Regras próprias úteis aqui
(veja o [manual de regras próprias](../../../manual-reglas-propias.md)): "Temperatura
obrigatória para refrigerados" e "Não misturar duas classes no mesmo
endereço" (cru e cozido).

---

## 15. Pedir a uma IA que adapte ao seu frigorífico

```text
Estou passando o manual padrão do almacen-abierto e o de frigorífico. Adapte ao
meu armazém: fábrica terceirizada de sorvetes com uma câmara de -25 °C, um túnel de
congelamento e uma doca refrigerada. Meus produtos: sorvete de baunilha em
balde de 10 L, picolés de fruta caixa com 24, cone de chocolate caixa com 12.
Use só os botões e as mensagens do manual. Troque as faixas de temperatura
e a validade mínima pelo que se aplica ao sorvete e, no final, liste as configurações e
regras próprias que eu teria que cadastrar, passo a passo.
```

Para o resto, siga o [manual padrão](estandar.md).
