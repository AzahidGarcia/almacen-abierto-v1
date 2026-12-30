<!-- fuente: docs/manuales/usuario/refacciones.md 6bef6700d530 -->
# Manual do usuário · Autopeças (El Pistón)

[Español](../../../manuales/usuario/refacciones.md) · [English](../../../en/manuales/usuario/refacciones.md) · [简体中文](../../../zh-CN/manuales/usuario/refacciones.md) · [日本語](../../../ja/manuales/usuario/refacciones.md) · **Português** · [Deutsch](../../../de/manuales/usuario/refacciones.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

Este manual mostra como o almacen-abierto se adapta a uma **distribuidora de
autopeças**: muitas peças pequenas, pneus, baterias
(material perigoso) e cascos que as oficinas devolvem. Ele só explica o que
**muda ou se acrescenta** em relação ao produto padrão; para o resto, siga o
[manual padrão](estandar.md).

> [!NOTE]
> **El Pistón** é uma marca fictícia. O armazém de exemplo é **REF ·
> Distribuidora de autopeças (demo)** com o tema **Taller** (cinza-aço e
> amarelo de segurança, letra condensada e telas compactas para ler
> rápido no coletor). Ele é carregado com `pnpm seed:nicho refacciones`. Os
> produtos são reais (baterias LTH, velas NGK, pastilhas de freio Nissan, filtro
> FRAM, pneu Michelin); os códigos de barras são internos da demo
> (começam com 29).

---

## Índice

1. [Como é a aparência](#1-como-é-a-aparência)
2. [O que muda em relação ao padrão](#2-o-que-muda-em-relação-ao-padrão)
3. [Produtos do exemplo](#3-produtos-do-exemplo)
4. [O armazém](#4-o-armazém)
5. [Um dia na distribuidora](#5-um-dia-na-distribuidora)
6. [Receber: o lote é a data de fabricação](#6-receber-o-lote-é-a-data-de-fabricação)
7. [Baterias: só em zona para corrosivos](#7-baterias-só-em-zona-para-corrosivos)
8. [Separar e expedir com falta](#8-separar-e-expedir-com-falta)
9. [Cascos: receber e devolver ao fabricante](#9-cascos-receber-e-devolver-ao-fabricante)
10. [Exceções próprias de autopeças](#10-exceções-próprias-de-autopeças)
11. [Como foi configurado (para replicar)](#11-como-foi-configurado-para-replicar)

---

## 1. Como é a aparência

| Tela de login | Menu do coletor |
|---|---|
| ![Tela de login com a marca El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/login.png?raw=true) | ![Menu do coletor com o tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-menu.png?raw=true) |

| Celular: menu | Celular: separar |
|---|---|
| ![Menu no celular com o tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/menu-celular.png?raw=true) | ![Separar no celular com o tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

Usuários do exemplo: `ref_operador`, `ref_supervisor` e `ref_calidad`.

---

## 2. O que muda em relação ao padrão

| Tema | Padrão | Em autopeças |
|---|---|---|
| Lote | Conforme o item. | **Tudo** é controlado por lote: o lote é a **data de fabricação** (no pneu, a semana e o ano do código DOT). |
| Giro | FIFO. | **FIFO por fabricação**: uma bateria velha perde carga e um pneu envelhece mesmo sem uso. |
| Material perigoso | Conforme a configuração. | A bateria (classe 8, corrosivo) só vai em endereços **aptos para perigosos**, e longe de inflamáveis e aerossóis. |
| Capacidade | Conforme a configuração. | Rack de pneus: **8 pneus por posição**; prateleira de baterias: **300 kg por posição**. |
| Falta ao separar | Decisão em caso de falta. | Não trava o pedido: expede-se o que há (**expedição parcial**). |
| Devoluções | RMA do cliente. | Além disso, as oficinas devolvem o **casco** (bateria usada) para que ele volte ao fabricante. |

---

## 3. Produtos do exemplo

| SKU | Produto | Apresentação | O que importa |
|---|---|---|---|
| REF-LTH-24F-710 | LTH bateria L-24F-710 AGM 12 V 70 Ah | Peça, 16,77 kg, 27,8 × 17,4 × 21,9 cm | Classe 8 (corrosivo). |
| REF-LTH-47-660 | LTH bateria L-47(LN2)-660 AGM 12 V 60 Ah | Peça, 17,35 kg | Classe 8. |
| REF-LTH-24R-530 | LTH bateria L-24R-530 | Peça, 17,37 kg | Classe 8. |
| REF-NGK-BKR6E11 | NGK vela de ignição BKR6E-11 | Peça, 46 g | Peça pequena. |
| REF-NGK-IZFR6B | NGK vela de irídio IZFR6B | Peça, 49 g | Peça pequena. |
| REF-NIS-410602581R | Nissan pastilhas de freio dianteiras 410602581R | Jogo, 1,26 kg | Peça pequena. |
| REF-NIS-41060ZC025 | Nissan jogo de pastilhas de freio a disco 41060ZC025 | Jogo, 2,22 kg | Peça pequena. |
| REF-FRAM-PH3593A | FRAM filtro de óleo Extra Guard PH3593A | Peça | Peça pequena. |
| REF-MICH-2055516-P4 | Michelin Primacy 4 205/55 R16 91W | Peça, 63,2 cm de diâmetro × 20,5 cm | Lote = código DOT. |
| REF-CASCO-ACUM | Casco de bateria usada | Peça, 16 kg de referência | Casco a devolver ao fabricante. |

---

## 4. O armazém

```mermaid
flowchart LR
  REC[REC-01<br/>doca] --> CHI[CHI: A-..<br/>peças pequenas em prateleira]
  REC --> LLA[LLA: L-..<br/>rack de pneus, 8 por posição]
  REC --> BAT[BAT: B-..<br/>baterias, apto classe 8<br/>300 kg por posição]
  TALLER[Oficina devolve casco] --> CAS[CASCOS-01<br/>piso, apto classe 8]
  CAS -->|devolução ao fornecedor| EMB[EMB-01]
  CHI --> PREP[PREP-01]
  LLA --> PREP
  BAT --> PREP
  PREP --> EMB
```

![Endereços da distribuidora de autopeças](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

---

## 5. Um dia na distribuidora

1. Chega o atacadista com aviso: velas, pastilhas, filtro, pneus e baterias.
2. Recebe-se com lote de fabricação e endereça-se cada família em sua zona. Uma
   bateria que alguém quis deixar nas peças pequenas é rejeitada.
3. Entram pedidos de Taller Norte, Taller Sur e Flotilla Centro.
4. Na separação, as pastilhas não estão na posição delas: informa-se a falta e o
   pedido sai parcial.
5. A oficina que comprou a bateria devolve o casco da velha; ele é recebido e
   devolvido ao fabricante para gerar a nota de crédito.
6. Contagem de pneus e baterias (alto valor).

---

## 6. Receber: o lote é a data de fabricação

Diagrama base: [Receber do padrão](estandar.md#71-receber-mercadoria). O que muda:

```mermaid
flowchart LR
  A(["Linha em Receber"]) --> B{"Qual item?"}
  B -->|pneu| C["Lote: semana e ano do DOT"]
  B -->|outro| D["Lote: data de fabricação"]
  C --> E["Validade: não é pedida"]
  D --> E
  E --> F(["Recebido"])
  A -.->|sem lote| X["É controlado por lote:<br/>informe o lote"]
```

Com **Receber** do [padrão](estandar.md#71-receber-mercadoria):

- *Lote*: obrigatório. Digite a data de fabricação que está na etiqueta
  (no exemplo, `F20261119` para 19 de novembro de 2026). Nos pneus,
  os quatro dígitos do final do código DOT na lateral (semana e ano:
  `4726` é a semana 47 de 2026). O aviso da demo traz `DOT126`, um lote
  de exemplo que não segue esse formato.
- *Validade*: não se aplica e o passo não aparece (só surge sem rede; aí toque em
  **Pular**).

| Computador | Celular |
|---|---|
| ![Receber na distribuidora](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-recibir.png?raw=true) | ![Receber no celular, tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-recibir.png?raw=true) |

---

## 7. Baterias: só em zona para corrosivos

```mermaid
flowchart TD
  A(["Destino de uma bateria"]) --> B{"Endereço apto<br/>para perigosos?"}
  B -->|não| X1["Aviso vermelho: classe 8 e o endereço<br/>não é apto"]
  B -->|sim| C{"Aguenta o peso?"}
  C -->|não| X2["Ficaria com mais de 300 kg"]
  C -->|sim| D{"Há classe 3 ou 2.1<br/>no endereço?"}
  D -->|sim| X3["Incompatível: manter separado"]
  D -->|não| E(["Endereçada em B-…"])
  X1 --> A
  X2 --> A
  X3 --> A
```

A bateria contém ácido (classe 8). Só se guarda em endereços marcados
como **aptos para perigosos** (`B-…` e `CASCOS-01`).

Exemplo do cenário: o operador de empilhadeira quer deixá-la nas peças pequenas
"porque não há lugar nas baterias":

- Ele escaneia `A-01-01-01` com o motivo.
- Aparece em vermelho: *REF-LTH-24F-710 é material perigoso (classe 8) e o
  endereço A-01-01-01 não está marcado como apto para perigosos.*
- Leve para o endereço sugerido em `B-…`, ou avise o supervisor se
  realmente não houver lugar.

Outras mensagens desta zona:

- *O endereço B-01-01-01 não aguenta o peso: ficaria com 301,86 kg de 300
  kg.* (cabem 17 baterias de 16,77 kg; a 18ª já não.)
- Se entrarem aditivos inflamáveis (classe 3) ou aerossóis (classe 2.1): *… (classe
  8) é incompatível com … (classe 3), que já está em …*. A tabela de
  segregação já vem carregada.

> [!WARNING]
> Uma bateria com vazamento é tratada como **Item avariado**: não a mova sem
> luvas nem a deixe em prateleira comum.

---

## 8. Separar e expedir com falta

Diagrama base: [Separar do padrão](estandar.md#75-separar). O que muda quando há uma falta:

```mermaid
flowchart TD
  A(["Tarefa com o lote mais antigo"]) --> B{"Está na posição?"}
  B -->|sim| C(["Separar normalmente"])
  B -->|não| D["Informar falta: 0"]
  D --> E{"Há outro endereço?"}
  E -->|sim| F(["É reatribuída"])
  E -->|não| G["Linha incompleta e contagem da posição"]
  G --> H{"Combinaram expedição parcial?"}
  H -->|sim| I(["shipment.ship com allowPartial"])
  H -->|não| J(["O pedido espera: não está completo"])
```

Separa-se com **Separar** do [padrão](estandar.md#75-separar). A tarefa traz
o lote mais antigo (FIFO por fabricação).

Exemplo do cenário: as pastilhas não estão na posição delas.

1. Na tarefa, **Informar falta**.
2. *Quantas unidades você encontrou em A-…?*: `0`.
3. O sistema procura outro endereço; se não houver, a linha fica incompleta e ele pede
   contagem dessa posição.

O pedido fica **em separação** (incompleto), então em **Pedidos** não aparece
o botão **Expedir**. O supervisor expede o que há em **Comandos →
shipment.ship** com o pedido e **allowPartial** ativado. Sem isso, aparece *O
pedido … não está completo. Use "expedição parcial" se foi isso o combinado.*

| Computador | Celular |
|---|---|
| ![Separar na distribuidora](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-surtir.png?raw=true) | ![Separar no celular, tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

---

## 9. Cascos: receber e devolver ao fabricante

```mermaid
flowchart LR
  A(["Recebimento às cegas de cascos"]) --> B["Endereçar em CASCOS-01"]
  B --> C["Supervisor: rtv.create"]
  C --> D["Operador: rtv.pick para EMB-01"]
  D --> E(["Supervisor: Expedir a<br/>devolução ao fornecedor"])
```

1. **Receber** sem aviso nem ordem (toque em **Pular** nos dois: é um
   recebimento às cegas): item `REF-CASCO-ACUM` e quantidade.
2. **Endereçar** em `CASCOS-01` (piso, apto para corrosivos).
3. O supervisor cria a devolução ao fabricante em **Comandos →
   rtv.create** (fornecedor, motivo "Devolução de cascos para crédito", linhas).
4. O operador a separa com `rtv.pick` (endereço, item, quantidade e
   preparação `EMB-01`).
5. O supervisor a expede em **Devoluções → Devoluções ao fornecedor →
   Expedir**.

---

## 10. Exceções próprias de autopeças

| Aconteceu isto | Mensagem ou sinal | O que você faz |
|---|---|---|
| Bateria fora da zona apta | *… é material perigoso (classe 8) e o endereço … não está marcado como apto…* | Levar para `B-…`. |
| Posição sobrecarregada | *O endereço … não aguenta o peso: ficaria com … de 300 kg.* | Usar outra posição. |
| Rack de pneus cheio | *O endereço … não tem capacidade: ocupa 8 de 8 unidades…* | Outra posição. |
| Corrosivo junto de inflamável | *… é incompatível com …* | Manter separados. |
| Falta ao separar | — | **Informar falta**; expedição parcial. |
| Lote não informado | *… é controlado por lote: informe o lote.* | Informe a data de fabricação. |
| Bateria com vazamento | — | **Item avariado**; manuseio com equipamento de proteção. |

---

## 11. Como foi configurado (para replicar)

| Regra | Configuração ou dado | Nível | Valor |
|---|---|---|---|
| Giro | `outbound.allocation_strategy` | armazém REF | `FIFO` |
| Perigosos em endereço apto | `location.hazmat_requires_approved_location` | armazém REF | `true` |
| Zonas por família | `inbound.putaway_zone_codes` | família | Peças pequenas `CHI`, Pneus `LLA`, Baterias e Cascos `BAT` |
| Segregação | Tabela de incompatibilidades | organização | 8 com 3 e 8 com 2.1: por endereço |
| Capacidade | Endereços | LLA / BAT | 8 unidades / 300 kg por posição e apto para perigosos |
| Tema | `ui.theme` | armazém REF | Taller, "El Pistón" |

Para a regra "o que é pesado vai embaixo" (baterias e pneus nos
níveis baixos), use o modelo **O que é pesado vai embaixo** do
[manual de regras próprias](../../../manual-reglas-propias.md), que traz um exemplo
completo de autopeças.

Para o resto, siga o [manual padrão](estandar.md).
