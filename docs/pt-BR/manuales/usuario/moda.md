<!-- fuente: docs/manuales/usuario/moda.md 0742ffb8fb04 -->
# Manual do usuário · Moda e e-commerce (Paso Firme)

[Español](../../../manuales/usuario/moda.md) · [English](../../../en/manuales/usuario/moda.md) · [简体中文](../../../zh-CN/manuales/usuario/moda.md) · [日本語](../../../ja/manuales/usuario/moda.md) · **Português** · [Deutsch](../../../de/manuales/usuario/moda.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** como se opera o almacen-abierto em um centro de e-commerce de calçados e roupas (exemplo "Paso Firme"): só o que muda em relação ao manual padrão, como separar e embalar peça por peça e as devoluções com troca de tamanho.
- **Vá direto para:** [2. O que muda](#2-o-que-muda-em-relação-ao-padrão) · [7. Separar peça por peça](#7-separar-peça-por-peça) · [9. Devoluções e trocas de tamanho](#9-devoluções-e-trocas-de-tamanho) · [11. Exceções](#11-exceções-próprias-de-moda)

Este manual mostra como o almacen-abierto se adapta a um **centro de
e-commerce de calçados e roupas**: muitos pedidos de uma ou duas peças, um SKU por
tamanho, embalagem peça por peça e muitas devoluções. Ele só explica o que
**muda ou se acrescenta** em relação ao produto padrão; para o resto, siga o
[manual padrão](estandar.md).

> [!NOTE]
> **Paso Firme** é uma marca fictícia. O armazém de exemplo é **MOD ·
> Centro de e-commerce de moda (demo)** com o tema **Pasarela** (ameixa e
> coral sobre marfim, letra geométrica). Ele é carregado com `pnpm seed:nicho moda`.
> Os produtos (calçados Flexi e Quirelli, jeans Levi's 501) são reais, com
> estilo, cor e tamanho conforme a loja virtual da marca; os códigos de
> barras são internos da demo (começam com 29).

---

## Índice

1. [Como é a aparência](#1-como-é-a-aparência)
2. [O que muda em relação ao padrão](#2-o-que-muda-em-relação-ao-padrão)
3. [Produtos e tamanhos do exemplo](#3-produtos-e-tamanhos-do-exemplo)
4. [O armazém: posições e reserva](#4-o-armazém-posições-e-reserva)
5. [Um dia de e-commerce](#5-um-dia-de-e-commerce)
6. [Receber a coleção](#6-receber-a-coleção)
7. [Separar peça por peça](#7-separar-peça-por-peça)
8. [Embalar peça por peça](#8-embalar-peça-por-peça)
9. [Devoluções e trocas de tamanho](#9-devoluções-e-trocas-de-tamanho)
10. [Contar uma grade de tamanhos](#10-contar-uma-grade-de-tamanhos)
11. [Exceções próprias de moda](#11-exceções-próprias-de-moda)
12. [Como foi configurado (para replicar)](#12-como-foi-configurado-para-replicar)
13. [Pedir a uma IA que adapte à sua loja](#13-pedir-a-uma-ia-que-adapte-à-sua-loja)

---

## 1. Como é a aparência

| Tela de login | Menu do coletor |
|---|---|
| ![Tela de login com a marca Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/login.png?raw=true) | ![Menu do coletor com o tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-menu.png?raw=true) |

| Celular: menu | Celular: separar |
|---|---|
| ![Menu no celular com o tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/menu-celular.png?raw=true) | ![Separar no celular com o tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true) |

Usuários do exemplo: `mod_operador`, `mod_supervisor` e `mod_calidad`.

---

## 2. O que muda em relação ao padrão

| Tema | Padrão | Em moda e e-commerce |
|---|---|---|
| Item | Um SKU por produto. | Um SKU por **estilo + cor + tamanho** (a grade). O estilo 415306 marrom são 11 SKU. |
| Dados do item | Descrição. | Atributos **estilo**, **cor**, **tamanho**, **largura**, **material**, **coleção**. |
| Pedidos | Várias linhas, caixas completas. | Muitos pedidos de **uma ou duas peças**, cada um para um cliente final com endereço de entrega. |
| Endereços | Conforme a configuração. | **Um SKU por posição** na separação (para não confundir tamanhos) e reserva em caixas máster. |
| Embalagem | Opcional, com quantidade. | **Obrigatória e peça por peça**: cada leitura é uma peça. |
| Caixa de envio | Livre. | Catálogo: **ECO-ZAP** (um par) e **ECO-MED** (média). |
| Devoluções | Ocasionais. | Altas (em roupa online, ficam perto de uma em cada quatro); prazo de **30 dias**. |
| Lote e validade | Conforme o item. | Não se aplica. |

---

## 3. Produtos e tamanhos do exemplo

**A grade do estilo 415306** (Flexi, sneaker casual masculino, marrom, largura
EEE, material sintético, par em caixa individual):

| Tamanho | 25 | 25.5 | 26 | 26.5 | 27 | 27.5 | 28 | 28.5 | 29 | 29.5 | 30 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| SKU `MOD-FX-415306-CAF-` | 25 | 25.5 | 26 | 26.5 | 27 | 27.5 | 28 | 28.5 | 29 | 29.5 | 30 |

Outros itens (tamanho 27 como exemplo):

| SKU | Produto | Apresentação |
|---|---|---|
| MOD-FX-415307-CAF-27 | Flexi sneaker slip on 415307 marrom | Par em caixa individual |
| MOD-FX-419801-NEG-27 | Flexi sneaker casual 419801 preto | Par em caixa individual |
| MOD-FX-421503-NEG-27 | Flexi slip on esporte fino de couro 421503 preto | Par em caixa individual |
| MOD-FX-419409-CAF-27 | Flexi botina casual de couro 419409 marrom (outono-inverno) | Par em caixa individual |
| MOD-FX-420903-CAF-27 | Flexi sneaker chunky 420903 marrom | Par em caixa individual |
| MOD-QUI-88701-NEG-27 | Quirelli sapato casual de escritório 88701 preto | Par em caixa individual |
| MOD-LEV-501-0193-3232 | Levi's 501 Original 00501-0193 azul, cintura 32 comprimento 32 | Peça dobrada |
| MOD-LEV-501-0193-3832 | Levi's 501 Original 00501-0193 azul, cintura 38 comprimento 32 | Peça dobrada |

> [!TIP]
> Leia o SKU da direita para a esquerda: o **tamanho** vai no final. Assim,
> `MOD-FX-415306-CAF-27` e `MOD-FX-415306-CAF-27.5` são quase iguais na
> etiqueta: por isso cada tamanho tem a sua própria posição.

---

## 4. O armazém: posições e reserva

```mermaid
flowchart LR
  REC[REC-01<br/>doca] --> RES[RES: R1-..<br/>reserva em caixa máster]
  RES -->|ressuprimento| PICK[PICK: P1-.. e P2-..<br/>um SKU por posição<br/>percurso em serpentina]
  PICK --> PREP[PREP-01<br/>embalagem]
  PREP --> EMB[EMB-01<br/>transportadora]
  DEV[DEV-01<br/>mesa de devoluções] -->|bom estado| PICK
```

| Zona | Endereços | Regra |
|---|---|---|
| Separação peça por peça (PICK) | P1-01-01-01 …, P2-… (prateleira, 4 níveis, 3 posições) | Um SKU por posição; as tarefas saem em serpentina (um corredor na ida, o próximo na volta). |
| Reserva (RES) | R1-01-01-01 … | Caixas máster; aqui se endereça o que chega. |
| Docas, preparação, devoluções | REC-01, PREP-01, EMB-01, DEV-01 | Como no padrão. |

Famílias: **MOD-CALZADO** (Calçados) e **MOD-ROPA** (Roupas).

![Estoque de moda: cada tamanho na sua posição](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 5. Um dia de e-commerce

```mermaid
sequenceDiagram
  participant P as Fornecedor
  participant O as Operador (mod_operador)
  participant S as Supervisor (mod_supervisor)
  participant C as Cliente final
  P->>O: Chega a coleção: botina nova e reposição dos tamanhos 26, 27 e 28
  O->>O: Receber e endereçar na reserva
  S->>S: Entram pedidos web de 1 ou 2 peças
  S->>O: Onda de separação
  O->>O: Separa, uma posição do tamanho 27 está vazia
  O->>O: Embala peça por peça (rejeita um tamanho errado)
  S->>C: Expede com código de rastreio da transportadora
  C->>S: Pede troca de tamanho (RMA)
  O->>O: Recebe a devolução, inspeciona e devolve à sua posição
  O->>O: Conta a grade 25, 25.5 e 26
```

---

## 6. Receber a coleção

Diagrama base: [Receber do padrão](estandar.md#71-receber-mercadoria). O que muda em moda:

```mermaid
flowchart LR
  A(["Doca e ASN"]) --> B["Escanear a caixa do par<br/>ou a caixa máster"]
  B --> C{"O tamanho está cadastrado?"}
  C -->|não| X1["Item desconhecido"]
  C -->|sim| D["Quantidade; sem lote nem validade"]
  D --> E["Fechar recebimento"]
  E --> F{"A máster trazia outra grade?"}
  F -->|sim| G(["Falta de um tamanho e sobra<br/>de outro em Recebimento"])
  F -->|não| H(["Endereçar na reserva R1-…"])
```

Recebe-se com **Receber** do [padrão](estandar.md#71-receber-mercadoria). Em
moda não há lote nem validade: esses passos não aparecem (só surgem sem rede; aí
toque em **Pular**).

1. Doca `REC-01`, aviso `ASN-MOD-1`.
2. Escaneie a caixa individual de cada par (ou a caixa máster, se estiver
   cadastrada com seu fator) e a quantidade.
3. **Fechar recebimento**. Se a caixa máster trazia uma grade de tamanhos diferente da
   anunciada, você verá as diferenças (falta de um tamanho, sobra de outro)
   em **Recebimento**.
4. Enderece na reserva `R1-…` com **Endereçar**.

| Computador | Celular |
|---|---|
| ![Receber no centro de moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-recibir.png?raw=true) | ![Receber no celular, tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-recibir.png?raw=true) |

> [!WARNING]
> Se uma caixa traz um tamanho que não está cadastrado (por exemplo, o 31),
> receba com **Item desconhecido**; não a registre como "o 30, que é
> parecido".

---

## 7. Separar peça por peça

Diagrama base: [Separar do padrão](estandar.md#75-separar). O que muda:

```mermaid
flowchart LR
  A(["Onda com carrinho ou<br/>horário de corte"]) --> B["Escanear posição e caixa do par"]
  B --> C(["Separada 1 peça; próxima tarefa"])
  B -.->|posição vazia| D["Cartão Endereço vazio"]
  D --> E(["Contagem da posição e a tarefa<br/>é reatribuída à reserva"])
```

Os pedidos web são de uma ou duas peças, com número `WEB-MOD-1-0001`, etc.

1. O supervisor monta a onda em **Ondas**. Para muitos pedidos de uma peça,
   o método **Carrinho (cluster, um contêiner por pedido)** economiza
   percursos; com **Horário de corte** você isola o que precisa sair hoje.
2. O separador usa **Separar** ou **Separar no carrinho** do
   [padrão](estandar.md#75-separar). Na tarefa aparecem a posição e o tamanho.
3. Escaneie a posição, escaneie a caixa do par e confirme `1`.

| Computador | Celular |
|---|---|
| ![Separar no centro de moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-surtir.png?raw=true) | ![Separar no celular, tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true) |

**Posição vazia.** Exemplo do cenário: você chega à posição do tamanho 27 e não há
nada (o par foi guardado no lugar errado).

1. Toque em **Voltar** e abra o cartão **Endereço vazio**.
2. Toque na **mesma tarefa** na lista.
3. *Escaneie o endereço vazio* (o da tarefa) e escreva um comentário.
4. **Feito.** O sistema pede contagem dessa posição e reatribui a tarefa (e as
   outras que apontavam para lá) a outro endereço com estoque, por exemplo, a
   reserva recém-recebida.

---

## 8. Embalar peça por peça

Diagrama base: [Embalar do padrão](estandar.md#710-embalar). O que muda:

```mermaid
flowchart TD
  A(["Pedido separado"]) --> B["Sugerir caixas: ECO-ZAP ou ECO-MED"]
  B --> C["Abrir caixa"]
  C --> D["Escanear cada peça, quantidade 1"]
  D --> E{"É do pedido?"}
  E -->|outro tamanho| X1["Não está separado para<br/>este pedido: confira a etiqueta"]
  X1 --> D
  E -->|sim| F["Fechar caixa e imprimir"]
  D -.->|digitaram outra quantidade| X2["Embalagem peça por peça"]
  F --> G{"Bate com o que foi separado?"}
  G -->|não| X3["Diz o que falta"]
  X3 --> C
  G -->|sim| H(["Concluir pedido e expedir<br/>com o código de rastreio"])
```

Neste armazém a embalagem é **obrigatória** e **peça por peça**: não se
digitam quantidades, cada leitura é um par ou uma peça de roupa.

1. **Embalagem** → toque no pedido separado.
2. **Sugerir caixas**: diz qual caixa do catálogo usar. Um par cabe na
   **ECO-ZAP** (caixa de envio para um par, 36 × 24 × 14 cm, até 5 kg); duas
   peças vão na **ECO-MED** (40 × 30 × 25 cm, até 10 kg).
3. **Abrir caixa**.
4. Escaneie o par → em *Quantidade de …* deixe o `1` e pressione **Enter**.
   Repita para cada peça.
5. **Fechar caixa** → imprima a etiqueta.
6. **Concluir pedido**.

![Embalagem peça por peça](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true)

Mensagens que você verá:

- Você escaneou um tamanho que não é do pedido: *MOD-FX-415306-CAF-30 não está
  separado para este pedido (ou já está tudo embalado).* Confira a etiqueta do
  par: é o erro mais caro do e-commerce (o cliente devolve e pede outra vez).
- Você mudou a quantidade: *Embalagem unidade por unidade: escaneie cada unidade, sem
  digitar a quantidade.* Deixe o `1`.
- Faltou escanear algo ao concluir: *A embalagem não bate com o que foi separado…* com
  o que falta.

O supervisor expede cada pedido com o código de rastreio da transportadora (quem o preenche é a
integração com a transportadora, ou ele é informado em **Comandos → shipment.ship**,
campo `trackingNumber`).

---

## 9. Devoluções e trocas de tamanho

Diagrama base: [Devoluções do padrão](estandar.md#88-devoluções-vas-e-kits). O que muda:

```mermaid
flowchart TD
  A(["RMA: troca de tamanho"]) --> B{"Dentro de 30 dias?"}
  B -->|não| B1["Pendente de aprovação"]
  B -->|sim| C["Receber devolução em DEV-01"]
  B1 --> C
  C --> D{"Como chegou?"}
  D -->|bom estado| E["Inspecionar"]
  D -->|aberto| E
  D -->|avariado ou usado| F(["Recondicionar, quarentena<br/>ou destruição"])
  E --> G{"Destino"}
  G -->|sem uso| H(["Voltar à posição do seu tamanho"])
  G -->|caixa ou etiqueta| I(["Recondicionar: serviço VAS"])
  G -->|dúvida| J(["Quarentena"])
```

Exemplo do cenário: o cliente do primeiro pedido pediu outro tamanho.

**Supervisor: autorizar (RMA).**

1. **Devoluções → Autorizar devolução (RMA)**.
2. *Pedido original*: `WEB-MOD-1-0001`.
3. *Motivo*: "Troca de tamanho".
4. *Itens*: `MOD-FX-415306-CAF-25, 1`.
5. Crie a RMA. Fora dos **30 dias**, pede aprovação.

**Operador: receber.** Cartão **Receber devolução**:

1. *Escaneie a mesa de devoluções*: `DEV-01`.
2. *Escaneie a RMA*.
3. Escaneie o par, quantidade `1`, *Como chegou?* **Bom estado** (ou
   **Aberto** se a caixa veio aberta, **Avariado** se está usado ou rasgado).
4. **Fechar recebimento**. O par fica em quarentena até ser inspecionado.

**Inspecionar.** Cartão **Inspecionar devolução** ou **Devoluções → A
inspecionar → Inspecionar**:

1. Confira sola, caixa e etiquetas.
2. *Destino*: **Voltar ao estoque** (disponível) se está sem uso; **Recondicionar**
   se só é preciso trocar a caixa ou reetiquetar (cria serviço VAS);
   **Quarentena** se há dúvida.
3. *Endereço de destino*: a posição desse tamanho (busque em **Estoque**).
4. Motivo: "Caixa e par sem uso".

![Devoluções no centro de moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

> [!IMPORTANT]
> Um par avariado ou com sinais de uso não pode voltar a ficar disponível. Ele vai para
> recondicionamento, quarentena ou destruição com evidência.

---

## 10. Contar uma grade de tamanhos

Diagrama base: [Contar do padrão](estandar.md#77-contar). O que muda:

```mermaid
flowchart LR
  A(["Contar juntos os tamanhos<br/>vizinhos de um estilo"]) --> B{"O par é do tamanho da posição?"}
  B -->|sim| C["Contar"]
  B -->|não| D["Escanear a etiqueta real dele"]
  D --> E["Falta em uma posição,<br/>sobra na outra"]
  E --> F(["Supervisor: Rejeitar diferenças<br/>e Mover o par, não ajustar"])
```

Conta-se com **Contar** do [padrão](estandar.md#77-contar). O erro
típico de moda é o **tamanho trocado**: o 26 na posição do 25.5. Por isso
os tamanhos vizinhos de um estilo são contados juntos (no exemplo, 25, 25.5 e 26).

| Computador | Celular |
|---|---|
| ![Contar no centro de moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-contar.png?raw=true) | ![Contar no celular, tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-contar.png?raw=true) |

Se você encontrar um par de outro tamanho na posição, **não o conte como se fosse desse
tamanho**: escaneie a etiqueta real do par. A contagem vai mostrar falta em uma
posição e sobra na outra; o supervisor usa **Rejeitar** nas diferenças e
leva o par à sua posição com **Mover**, em vez de ajustar.

---

## 11. Exceções próprias de moda

| Aconteceu isto | Mensagem ou sinal | O que você faz |
|---|---|---|
| Posição vazia ao separar | — | Cartão **Endereço vazio**. |
| Tamanho errado ao embalar | *… não está separado para este pedido…* | Confira a etiqueta; escaneie de novo o par correto. |
| Quantidade digitada na embalagem | *Embalagem unidade por unidade: escaneie cada unidade…* | Deixe o `1`. |
| Dois tamanhos em uma posição | *O endereço … não permite misturar itens (já tem …).* | Use outra posição. |
| Caixa máster com outra grade | Falta e sobra em **Recebimento** | O supervisor resolve com o fornecedor. |
| Tamanho não cadastrado | *Não encontrei o item…* | **Item desconhecido**. |
| Cliente devolve algo usado | — | **Avariado** ao receber; para quarentena ou destruição. |
| Devolução fora do prazo | Fica pendente de aprovação | O supervisor decide. |
| Tamanho trocado na contagem | Falta em uma posição, sobra em outra | Rejeitar diferenças e **Mover**. |

---

## 12. Como foi configurado (para replicar)

| Regra | Configuração ou dado | Nível | Valor |
|---|---|---|---|
| Embalagem obrigatória | `outbound.require_packing` | armazém MOD | `true` |
| Peça por peça | `outbound.pack_scan_each` | armazém MOD | `true` |
| Endereçamento na reserva | `inbound.putaway_zone_codes` | armazém MOD | `RES` |
| Prazo de devolução | `returns.window_days` | armazém MOD | `30` |
| Caixas de envio | Catálogo de caixas (`carton.type_set`) | organização | ECO-ZAP, ECO-MED |
| Um SKU por posição | Endereços gerados sem misturar itens | zona PICK | — |
| Percurso | Rota em serpentina ao gerar | zona PICK | `serpentine` |
| Tema | `ui.theme` | armazém MOD | Pasarela, "Paso Firme" |

Os tamanhos foram cadastrados como um SKU cada, com seus atributos (estilo,
cor, tamanho, coleção). Se quiser que o coletor peça para **escanear sempre**
(sem digitar) nas telas do coletor, como Separar, a Administração ativa isso em
**Personalizar → Telas RF**. Para regras como "as devoluções da
coleção passada vão direto para liquidação", vá ao
[manual de regras próprias](../../../manual-reglas-propias.md).

---

## 13. Pedir a uma IA que adapte à sua loja

```text
Estou passando o manual padrão do almacen-abierto e o de moda. Adapte ao meu
depósito: loja virtual de roupa esportiva feminina, tamanhos P, M, G e GG,
peças dobradas em saquinho e algumas penduradas, envios por transportadora e
devoluções na loja física que chegam ao depósito toda semana. Use os
botões e as mensagens do manual, sem inventar telas. Exemplos: legging
modelo 2201 preta (P a GG) e moletom 3105 cinza (P a GG). No final, diga
quais configurações e regras próprias eu teria que cadastrar, passo a passo.
```

Para o resto, siga o [manual padrão](estandar.md).
