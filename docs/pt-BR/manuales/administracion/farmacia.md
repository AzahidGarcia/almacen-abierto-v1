<!-- fuente: docs/manuales/administracion/farmacia.md cd07889f962c -->
# Manual de administração: farmácia e dispositivos médicos

[Español](../../../manuales/administracion/farmacia.md) · [English](../../../en/manuales/administracion/farmacia.md) · [简体中文](../../../zh-CN/manuales/administracion/farmacia.md) · [日本語](../../../ja/manuales/administracion/farmacia.md) · **Português** · [Deutsch](../../../de/manuales/administracion/farmacia.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** variante de nicho do manual de administração para um CD farmacêutico: o que se configura, com que valores e por quê (zonas com quarentena, classes, configurações, responsável técnico, regras próprias, campos e tema).
- **Vá direto para:** [0. Carregar o exemplo](#0-carregar-o-exemplo) · [4. Responsável técnico](#4-perfis-o-responsável-técnico) · [5. Regras próprias de farmácia](#5-regras-próprias-de-farmácia) · [9. O que ainda não cobre](#9-o-que-ainda-não-cobre-com-honestidade)

Variante de nicho do [manual padrão](estandar.md). Aqui não se repete como
funciona cada tela: diz-se **o que se configura em um CD farmacêutico,
com que valores e por quê**, e como fica. Os passos gerais (como fixar uma
configuração, como simular uma regra) estão no padrão; aqui há links para eles.

Armazém de exemplo: **CD farmacêutico da marca fictícia "Botica
Alameda"** (código `FAR`, tema **Botica**), que abastece duas farmácias. Os
produtos são reais (Tempra, Amoxil, Rivotril, Humulin N, Electrolit, BD
Plastipak…), com a fonte em `docs/procesos/nichos.md` §4.2.

![Estoque da Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true)

---

## 0. Carregar o exemplo

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["Organização NICHO-FARMACIA<br/>e usuário admin_farmacia"]
  B --> C["Armazém FAR com zonas, classes,<br/>itens e configurações: só comandos"]
  C --> D["Um dia de operação com<br/>suas exceções"]
  D --> E(["O que já vem: capturas e manual.<br/>O que você adiciona: seções marcadas"])
```

```bash
pnpm seed:nicho farmacia            # organização NICHO-FARMACIA, usuário admin_farmacia
pnpm seed:nicho farmacia -- --completo
```

O cenário monta o armazém **só com comandos** e roda um dia de
operação com suas exceções. Neste manual, cada bloco diz se **vem no
cenário** ou se **você adiciona** seguindo os passos. As capturas saem
do cenário: o que você adiciona aparece nas suas telas quando você configurar.

**O que muda em relação a um armazém padrão**

| Tema | Padrão | Farmácia |
|---|---|---|
| Recebimento | Disponível ao receber | Tudo para **quarentena**; quem libera é o responsável técnico, que não é quem recebeu |
| Temperatura | Ambiente | **Cadeia fria 2 a 8 °C** com quarentena fria; fora da faixa é recusado na doca |
| Controlados | — | Só na **gaiola**, inclusive a quarentena deles; leitura dupla; quem trabalha com eles é um perfil |
| Giro | FIFO | **FEFO** estrito; não se recebe com menos de 180 dias nem se separa com menos de 90 |
| Endereço | Mistura permitida | **Um produto por posição** (evita confundir apresentações parecidas) |
| Recall de lote | Ocasional | Em horas: `lot.hold` e o lote deixa de ser alocado |

Base normativa (resumo de `docs/procesos/nichos.md` §3.4): Lei Geral de
Saúde do México, Regulamento de Insumos para a Saúde, Suplemento da FEUM (farmacopeia mexicana) para
estabelecimentos e a Alta Diretiva Sanitária da COFEPRIS (agência sanitária mexicana) para distribuidores
(registrar lote e validade em cada transação, conservar registros por 3 anos,
separar o produto suspeito, rastreabilidade para recalls). O guia da OMS
(TRS 1025, anexo 7) pede áreas separadas para quarentena, rejeitado e
controlados, ou um sistema eletrônico com segurança equivalente.

---

## 1. Layout: zonas com sua própria quarentena

![Endereços de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

*Vem no cenário.* A ideia-chave: **a quarentena também é um
endereço de armazenagem**, então o frio precisa de quarentena fria e o
controlado, de quarentena controlada.

| Zona | kind | Endereços | Atributos | Por quê |
|---|---|---|---|---|
| `AND`, `SAL`, `DEV` | dock, staging, storage | `REC-01`, `PREP-01`, `EMB-01`, `DEV-01` | — | Comuns a todo armazém |
| `CUA` Quarentena (ambiente) | quarantine | `CUA-01`, `CUA-02` | uso e tipo `quarantine` | O que foi recebido espera o parecer |
| `GEN` Geral 15 a 25 °C | storage | `A`/`B`-porta-paletes-nível-posição, 3 níveis × 2 posições, estante | `allowMixedItems: false`, `allowMixedLots: true` | Um produto por posição; lotes do mesmo produto, sim |
| `RED` Cadeia fria 2 a 8 °C | cold | `R-01-01-01`… e `R-CUA` | `temperatureClass: refrigerated`, um produto por posição | Insulinas; `R-CUA` é a quarentena fria |
| `CTRL` Gaiola de controlados | controlled | `K-01-01-01`… e `K-CUA` | `controlled: true` | Psicotrópicos; `K-CUA` é a quarentena controlada |

Comando com que se gera o armazém geral (seção 2.5 do padrão):

```json
{ "warehouseCode": "FAR", "zoneCode": "GEN", "role": "storage", "aisles": ["A", "B"],
  "racks": 6, "levels": 3, "positions": 2, "kind": "shelf",
  "allowMixedItems": false, "allowMixedLots": true }
```

E a quarentena fria, um único endereço com a temperatura da câmara:

```json
{ "warehouseCode": "FAR", "zoneCode": "RED", "code": "R-CUA", "role": "quarantine",
  "kind": "quarantine", "temperatureClass": "refrigerated" }
```

---

## 2. Classes, grupos e itens

![Regras de armazenagem de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas.png?raw=true)

### 2.1 Classes (vêm no cenário)

| Classe | Pai | Itens |
|---|---|---|
| `FAR-MED` Medicamentos | — | Tempra, Aspirina, Amoxil, Omeprazol, Metformina, Electrolit |
| `FAR-REDFRIA` Cadeia fria (2 a 8 °C) | `FAR-MED` | Humulin N frasco e KwikPen |
| `FAR-CTRL` Controlados | `FAR-MED` | Rivotril (clonazepam 2 mg) |
| `FAR-DISP` Dispositivos médicos | — | Seringa BD Plastipak 3 ml |

As subclasses herdam o que vem de `FAR-MED` (FEFO, validade mínima) e fixam só o
que é delas (zona, temperatura).

### 2.2 Itens

Exemplo real: a insulina Humulin N é conservada de 2 a 8 °C e não pode ser congelada
(bula para o prescritor). É cadastrada com lote, validade e
temperatura:

```json
{ "sku": "FAR-HUMULIN-N-10ML", "description": "Humulin N (Lilly) Insulina humana isófana 100 UI/ml (Frasco ámpula de 10 ml)",
  "itemClassCode": "FAR-REDFRIA", "baseUom": "PZA", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

E o clonazepam como controlado: `"controlled": true`, classe `FAR-CTRL`.

### 2.3 Grupos e restrições (você adiciona)

As classes já mandam cada produto para a sua zona; os grupos fazem com que **a zona
não aceite mais nada**, para que ninguém encha a câmara fria com produto de
ambiente "porque havia lugar".

1. **Regras de armazenagem → Grupos → Novo grupo**:
   ```json
   { "code": "FAR-G-FRIO", "name": "Red fría", "category": "temperature", "preferredZoneCodes": ["RED"] }
   { "code": "FAR-G-CTRL", "name": "Controlado", "category": "pharma", "preferredZoneCodes": ["CTRL"] }
   ```
2. **Atribuir ou remover um grupo**: `FAR-G-FRIO` à classe `FAR-REDFRIA`;
   `FAR-G-CTRL` à classe `FAR-CTRL`.
3. **Compatibilidade → Restrições por zona**: a zona `RED` **só aceita**
   `FAR-G-FRIO`; a zona `CTRL` **só aceita** `FAR-G-CTRL`.
   ```json
   { "warehouseCode": "FAR", "zoneCode": "RED", "groupCode": "FAR-G-FRIO", "mode": "only" }
   ```
4. Aba **Por item** com `FAR-HUMULIN-N-PEN`: deve dizer que ele tem
   `FAR-G-FRIO` herdado da classe `FAR-REDFRIA` e zona preferida `RED`.

O núcleo já impede que um controlado saia da gaiola: no cenário,
mover o Rivotril para `A-01-01-01` é recusado com "FAR-RIVOTRIL-2-30 é um
item controlado: só é guardado em endereços controlados…".

---

## 3. Configurações

![Configurações de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ajustes.png?raw=true)

Em **Configurações**, escreva `FAR-HUMULIN-N-PEN` em "Ver para o item": a
coluna **origem** mostra o que vem do armazém e o que vem da classe.

| Configuração | Nível | Valor | Por quê | Origem |
|---|---|---|---|---|
| `outbound.allocation_strategy` | armazém `FAR` | `"FEFO"` | Sai primeiro o que vence primeiro | cenário |
| `outbound.min_remaining_shelf_life_days` | armazém `FAR` | `90` | Política das farmácias clientes | cenário |
| `inbound.receive_to_quarantine` | armazém `FAR` | `true` | Tudo espera a liberação sanitária | cenário |
| `inbound.min_shelf_life_days` | armazém `FAR` | `180` | Não se recebe um lote com menos de 180 dias | cenário |
| `inbound.putaway_zone_codes` | armazém `FAR` | `["GEN","CUA"]` | Zonas de endereçamento padrão | cenário |
| `inbound.putaway_zone_codes` | classe `FAR-REDFRIA` | `["RED"]` | O frio para a câmara | cenário |
| `inbound.putaway_zone_codes` | classe `FAR-CTRL` | `["CTRL"]` | O controlado para a gaiola | cenário |
| `inbound.temperature_range_c` | classe `FAR-REDFRIA` | `{"min":2,"max":8}` | Faixa da cadeia fria | cenário |
| `inbound.temperature_out_of_range_action` | classe `FAR-REDFRIA` | `"reject"` | Fora da faixa não entra | cenário |
| `ui.theme` | armazém `FAR` | tema Botica | Veja a seção 7 | cenário |
| `inbound.require_temperature` | classe `FAR-REDFRIA` | `true` | Que ninguém receba insulina sem informar a temperatura | você adiciona |
| `inbound.allow_keyed_entry` | classe `FAR-CTRL` | `false` | Em controlados se escaneia, não se digita | você adiciona |
| `lpn.allow_mixed_lots` | armazém `FAR` | `false` | Um palete ou caixa, um lote: o recall é exato | você adiciona |
| `location.pick_forbid_mixed_expiry` | armazém `FAR` | `true` | Na separação, uma só validade por posição | você adiciona |
| `security.mfa_required_roles` | organização | `["admin","supervisor","responsable_sanitario"]` | Quem libera e bloqueia, com segundo fator | você adiciona |

Resultado no galpão (cenário): uma segunda entrega de insulina a **11 °C** é
recusada na doca e registrada com `receipt.refuse` motivo `temperature`;
um Amoxil que vence em **60 dias** é recusado por validade curta.

---

## 4. Perfis: o responsável técnico

```mermaid
flowchart LR
  A(["Copiar Supervisão como<br/>responsable_sanitario"]) --> B["Deixar ver, inspecionar,<br/>bloquear e liberar"]
  B --> C["user.set_roles com alcance<br/>só ao armazém FAR"]
  C --> D(["Libera quarentenas"])
  D -.->|a mesma pessoa recebeu| X["Não pode liberar"]
```

![Perfis de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/roles.png?raw=true)

*Você adiciona.* No cenário, o responsável pela qualidade usa o perfil
Supervisão; em uma farmácia real convém um perfil próprio, só com o necessário:

1. **Perfis e permissões → Novo perfil** (ou **Copiar como…** a partir de Supervisão e
   remover o que sobra).
2. Código `responsable_sanitario`, nome "Responsável técnico".
3. Permissões:
   ```json
   { "code": "responsable_sanitario", "name": "Responsable sanitario",
     "permissions": ["me.*", "view.*", "report.run", "approval.decide",
       "receipt.inspection_decide", "lot.hold", "lot.release",
       "inventory.hold_place", "inventory.hold_release", "inventory.change_status",
       "disposal.create", "count.plan_create", "count.submit"] }
   ```
4. Atribua-o à pessoa (`user.set_roles`) com alcance só ao armazém `FAR`.

Quatro olhos que o sistema já traz e de que esta operação precisa: quem
recebeu não pode liberar a quarentena; liberar um lote bloqueado é tarefa de outra
pessoa (`inventory.release_requires_other_person`); a destruição
(`disposal.create`) sempre pede aprovação e registra método, testemunha e número do termo.

---

## 5. Regras próprias de farmácia

Cada regra segue o ciclo do padrão: [rascunho, simular, em teste e ativar](estandar.md#93-criar-uma-regra-passo-a-passo). Onde cada uma atua:

```mermaid
flowchart LR
  A["Alocação"] --> B["Tarefas"] --> C["Separar"] --> D["Ajustar"]
  R3["5.3 Farmácia Centro: 120 dias"] -.-> A
  R2["5.2 Controlados só para o responsável"] -.-> B
  R1["5.1 Leitura dupla de controlados"] -.-> C
  R4["5.4 Ajuste de controlados com aprovação"] -.-> D
```

![Regras próprias de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true)

*Você adiciona.* Quatro regras, com o ciclo completo: criar, simular, testar e
ativar (seção 9 do padrão).

### 5.1 Leitura dupla de controlados ao separar

```mermaid
flowchart LR
  A(["Separar"]) --> B{"Item controlado?"}
  B -->|não| Z(["Segue normal"])
  B -->|sim| C["O coletor pede uma segunda leitura"]
  C --> D{"Coincide com o SKU ou<br/>um código do item?"}
  D -->|sim| Z
  D -->|não| C
  B -.->|a regra falha| X["Parar por segurança"]
```

1. **Regras próprias → Modelos → Controlados com leitura dupla ao separar**.
2. Código `FAR-CTRL-2ESC`, **Aplica-se a**: armazém `FAR`.
   ```json
   { "template": "controlado_doble_escaneo", "code": "FAR-CTRL-2ESC", "scope": { "kind": "warehouse", "code": "FAR" } }
   ```
   O modelo já vem com *parar por segurança* se a regra falhar.
3. **Simular** com um caso à mão: `item.controlled = true`. O resultado
   deve dizer que a regra pediria a segunda leitura.
4. **Testar** por dois dias; em **Histórico → O que ela já fez** você verá cada separação
   de Rivotril que a teria disparado.
5. **Ativar**. Como pede um dado, outra pessoa aprova a ativação em
   **Aprovações**. A partir daí, ao separar um controlado, o coletor pede uma
   segunda leitura que deve coincidir com o SKU ou um código de barras do
   item.

### 5.2 Só o responsável trabalha com os controlados

```mermaid
flowchart LR
  A(["Uma tarefa é criada"]) --> B{"Item controlado?"}
  B -->|sim| C(["Reservada ao perfil<br/>responsable_sanitario"])
  B -->|não| D(["Para qualquer operador"])
```

Modelo **Controlados: só um perfil trabalha com eles**:

```json
{ "template": "controlado_solo_rol", "code": "FAR-CTRL-ROL", "params": { "role": "responsable_sanitario" },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

Simule com a fonte **tarefas abertas**: lista quais tarefas mudariam de responsável.
Atenção ao ativá-la: o operador não verá mais as tarefas de Rivotril em
"próxima tarefa", então o responsável precisa estar no turno.

### 5.3 A Farmácia Centro pede 120 dias de validade

```mermaid
flowchart LR
  A(["Alocar um pedido"]) --> B{"Cliente Farmácia Centro?"}
  B -->|sim| C["Validade mínima 120 dias"]
  B -->|não| D["Validade mínima 90 dias"]
  C --> E["Vence a mais exigente"]
  D --> E
  E --> F{"Há lote que cumpra?"}
  F -->|sim| G(["Lote FEFO que cumpre"])
  F -->|não| H(["A linha fica sem estoque"])
```

A política geral é de 90 dias; um cliente pode pedir mais:

```json
{ "template": "cliente_fefo_dias", "code": "FAR-CENTRO-120", "params": { "customerCode": "FAR-FARMACIACENTRO", "minDays": 120 },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

Simule com **pedidos abertos**: a tela mostra, por linha, que lote
saía antes e qual sairia com a regra, e quais linhas ficariam sem
estoque. Outra forma, sem regra: `customer.rotation_set` com
`minShelfLifeDays: 120` (vence a validade mínima mais exigente).

### 5.4 Um ajuste em controlados é sempre aprovado por outra pessoa

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"Item controlado?"}
  B -->|não| C(["Limites normais"])
  B -->|sim| D(["Pendente: quem aprova é<br/>o responsável técnico"])
  E(["count.submit ou movement.correct"]) --> F(["Nunca são bloqueados"])
```

Uma diferença em controlados é investigada, não simplesmente ajustada. Regra nova
(não é modelo):

1. **Nova regra**, código `FAR-CTRL-AJUSTE`, **Quando é verificada**: *Ao
   ajustar*.
2. **Se…**: `item.controlled` igual a `true`.
3. **Então…**: *Pedir aprovação de outra pessoa* com a mensagem
   `Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario.`
   ```json
   { "when": { "field": "item.controlled", "op": "eq", "value": true },
     "then": [ { "action": "require_approval", "message": "Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario." } ] }
   ```
4. **Simular** com o caso `item.controlled = true`, `command.name =
   inventory.adjust`. Ativar com aprovação.

A contagem (`count.submit`) e a correção de erros (`movement.correct`)
nunca são bloqueadas: sempre é possível registrar o que existe.

---

## 6. Campos e relatórios

![Campos personalizados de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/campos.png?raw=true)

*Você adiciona.*

| Entidade | Código | Tipo | Para quê |
|---|---|---|---|
| Item | `registro_sanitario` | texto, obrigatório | Número de registro na COFEPRIS |
| Item | `tipo_controlado` | lista: Psicotrópico, Entorpecente, Não se aplica | Classificar o livro de controlados |
| Parceiro (cliente) | `licencia_sanitaria` | texto | Licença ou aviso de funcionamento da farmácia cliente |
| Recebimento | `certificado_analisis` | texto | Número do certificado que o responsável confere |

```json
{ "entity": "item", "code": "registro_sanitario", "label": "Registro sanitario", "dataType": "text", "required": true, "maxLength": 40 }
```

Um obrigatório novo é exigido dos itens cadastrados a partir desse
momento; os existentes são completados com **Preencher ou corrigir valores**.

![Relatórios de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reportes.png?raw=true)

**Relatório "Livro de controlados"**: fonte *Movimentações de estoque*;
colunas Data e hora, Tipo, SKU, Lote, De, Para, Quantidade, Usuário;
filtro *Classe do item* igual a `FAR-CTRL`; ordem por data. Compartilhe com
`responsable_sanitario` e baixe em Excel todo mês.

**Relatório "Validades em 180 dias"**: fonte *Estoque*; filtro *Dias para
vencer* menor ou igual a 180; colunas Endereço, SKU, Lote, Validade,
Disponível.

---

## 7. Tema Botica

![Aparência Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/apariencia.png?raw=true)

*Vem no cenário* (`ui.theme` no nível do armazém `FAR`), então só
quem entra em `FAR` o vê:

```json
{ "preset": "botica", "brandName": "Botica Alameda", "primary": "#0f5c4d", "accent": "#c2410c",
  "background": "#f3f7f6", "surface": "#ffffff", "text": "#10201c", "nav": "#0b3d34",
  "font": "humanista", "radius": 8, "density": "comfortable", "fontScale": 1 }
```

Verde farmácia com destaque terracota e letra humanista. Para mudá-lo:
**Personalizar → Aplicar a: Só o armazém FAR → Temas prontos → Botica**, e
ajuste cor por cor. É assim que fica no terminal:

![RF na Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true)

---

## 8. O que o sistema barra no dia de exemplo

| Exceção | O que o sistema faz | Configuração que causa isso |
|---|---|---|
| Insulina a 11 °C | Recusa a linha; é registrada como divergência | faixa e ação de `FAR-REDFRIA` |
| Amoxil com 60 dias de validade | Recusa a linha | `inbound.min_shelf_life_days = 180` |
| Clonazepam para uma estante geral | Recusa a movimentação | endereço `controlled` |
| Alerta sanitário de um lote de Electrolit (caso real: lote M24J477, informado como roubado) | `lot.hold`; o lote não é alocado a nenhum pedido | bloqueio de lote |
| Quem recebeu tenta liberar | Não consegue: quem libera é o responsável | quarentena com parecer |

## 9. O que ainda não cobre (com honestidade)

- Rastreabilidade para a frente de um lote (para quais clientes saiu) em uma só
  consulta: hoje é reconstruída com movimentações e pedidos.
- Validar a receita ou a licença do cliente antes de separar um controlado (o
  campo `licencia_sanitaria` a guarda, mas nenhuma regra consegue comparar a
  vigência dela ainda).
- Monitoramento contínuo da temperatura das câmaras.
- O livro de controlados no formato oficial (o relatório personalizado dá os
  dados, não o formato).
