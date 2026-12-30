<!-- fuente: docs/manuales/administracion/refacciones.md 02fd34d81218 -->
# Manual de administração: autopeças

[Español](../../../manuales/administracion/refacciones.md) · [English](../../../en/manuales/administracion/refacciones.md) · [简体中文](../../../zh-CN/manuales/administracion/refacciones.md) · [日本語](../../../ja/manuales/administracion/refacciones.md) · **Português** · [Deutsch](../../../de/manuales/administracion/refacciones.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

Variante de nicho do [manual padrão](estandar.md). Diz **o que se configura
em uma distribuidora de autopeças, com que valores e por quê**; os passos
gerais de cada tela estão no padrão.

Armazém de exemplo: **distribuidora da marca fictícia "El Pistón"** (código
`REF`, tema **Taller**), que abastece duas oficinas mecânicas e uma frota. Produtos
reais: baterias LTH L-24F-710 (16,77 kg, 27,8 × 17,4 × 21,9 cm, classe 8)
e L-47-660, velas NGK BKR6E-11 e IZFR6B, pastilhas de freio Nissan originais, filtro
FRAM PH3593A e pneu Michelin Primacy 4 205/55 R16 (fontes em
`docs/procesos/nichos.md` §4.1).

![Estoque da El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true)

---

## 0. Carregar o exemplo

```mermaid
flowchart LR
  A(["pnpm seed:nicho refacciones"]) --> B["Organização e usuário<br/>do nicho"]
  B --> C["Armazém com baterias, pneus,<br/>peças pequenas e cascos"]
  C --> D["Um dia com bateria fora da zona,<br/>falta com expedição parcial e cascos"]
  D --> E(["Capturas e manual; o que está marcado<br/>como seu você adiciona depois"])
```

```bash
pnpm seed:nicho refacciones          # organização NICHO-REFACCIONES, usuário admin_refacciones
pnpm seed:nicho refacciones -- --completo
```

Cada bloco diz se **vem no cenário** ou se **você adiciona**.

**O que muda em relação a um armazém padrão**

| Tema | Padrão | Autopeças |
|---|---|---|
| Endereços | Um tipo de porta-paletes | Estante de **peças pequenas** (um SKU por posição), **porta-paletes de pneus** (8 por posição) e **estante reforçada para baterias** (apta para corrosivos, 300 kg por prateleira) |
| Perigosos | — | Bateria **classe 8** só em endereço apto; incompatível com inflamáveis (3) e aerossóis (2.1) |
| Giro | FIFO por recebimento | Por **data de fabricação** (o lote): uma bateria velha perde carga e um pneu envelhece mesmo sem uso |
| Faltas | Barram | O pedido **sai parcial**; a posição é contada |
| Devoluções | Do cliente | **Cascos** (bateria usada) que a oficina devolve e que são devolvidos ao fabricante em troca de crédito |

---

## 1. Layout

![Endereços de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

*Vem no cenário.*

| Zona | Endereços | Atributos |
|---|---|---|
| `CHI` Peças pequenas | corredor `A`, 4 níveis × 4 posições, estante, uso `pick` | `allowMixedItems: false` |
| `LLA` Porta-paletes de pneus | corredor `L`, 2 níveis × 2 posições | `maxUnits: 8`, sem misturas |
| `BAT` Baterias (classe 8) | corredor `B`, 2 níveis × 2 posições, e `CASCOS-01` de piso | `hazmatApproved: true`, `maxWeightKg: 300` |

```json
{ "warehouseCode": "REF", "zoneCode": "BAT", "role": "storage", "aisles": ["B"], "racks": 1,
  "levels": 2, "positions": 2, "kind": "shelf", "hazmatApproved": true, "maxWeightKg": 300 }
```

A capacidade de 8 pneus e os 300 kg por prateleira são política da demo:
use a ficha do seu porta-paletes. Com 300 kg cabem 17 baterias L-24F-710 por
prateleira pelo peso; o volume decide antes.

---

## 2. Itens, classes e perigosos

![Regras de armazenagem de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas.png?raw=true)

**Classes (cenário)**: `REF-CHICAS`, `REF-LLANTAS`, `REF-ACUM` e `REF-CASCOS`.

**Bateria** (classe ONU 8, lote = data de fabricação):

```json
{ "sku": "REF-LTH-24F-710", "description": "LTH Acumulador L-24F-710 AGM 12 V 70 Ah (Pieza, grupo BCI 24F)",
  "itemClassCode": "REF-ACUM", "lotControlled": true, "hazardClass": "8",
  "weightKg": 16.77, "lengthCm": 27.8, "widthCm": 17.4, "heightCm": 21.9,
  "attributes": { "grupo_bci": "24F", "cca": 710 } }
```

Uma bateria AGM "não derramável" pode ficar isenta no transporte se passar no
teste correspondente: confirme com a ficha do fabricante. Para a
armazenagem, é tratada como corrosivo.

**Tabela de segregação (cenário)**, pronta para quando entrarem aditivos
inflamáveis e aerossóis:

```json
{ "classA": "8", "classB": "3", "separation": "location", "note": "Corrosivos lejos de inflamables" }
{ "classA": "8", "classB": "2.1", "separation": "location", "note": "Corrosivos lejos de aerosoles inflamables" }
```

Mais `location.hazmat_requires_approved_location = true` no armazém. No
cenário, endereçar a bateria na estante de peças pequenas é recusado:
"REF-LTH-24F-710 é material perigoso (classe 8) e o endereço A-01-01-01 não
está marcado como apto".

**Pneus só no seu porta-paletes (você adiciona):** grupo `REF-G-LLANTA` (categoria
`size`) atribuído à classe `REF-LLANTAS`, e a zona `LLA` **só aceita**
`REF-G-LLANTA`, para que ninguém use o porta-paletes de pneus como depósito.

---

## 3. Configurações

![Configurações de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ajustes.png?raw=true)

| Configuração | Nível | Valor | Por quê | Origem |
|---|---|---|---|---|
| `outbound.allocation_strategy` | armazém `REF` | `"FIFO"` | O mais antigo sai primeiro | cenário |
| `location.hazmat_requires_approved_location` | armazém `REF` | `true` | Classe 8 só em endereço apto | cenário |
| `inbound.putaway_zone_codes` | classes `REF-CHICAS`, `REF-LLANTAS`, `REF-ACUM`, `REF-CASCOS` | `["CHI"]`, `["LLA"]`, `["BAT"]`, `["BAT"]` | Cada família para a sua zona | cenário |
| `ui.theme` | armazém `REF` | tema Taller | Seção 6 | cenário |
| `outbound.allocation_strategy` | classe `REF-ACUM` | `"LOT"` | O lote é a data de fabricação `F` + AAAAMMDD, que ordena bem como texto: sai a mais antiga de fábrica, mesmo que tenha chegado depois | você adiciona |
| `location.heavy_item_kg` | classe `REF-ACUM` | `15` | Com 16,77 kg a bateria não chega ao limite geral de 23 kg; assim ela conta como pesada e o endereçamento ergonômico a leva para baixo | você adiciona |
| `outbound.allow_substitution` | armazém `REF` | `true` | Com os substitutos cadastrados (`order.substitute_set`), o separador pode pegar o equivalente | você adiciona |
| `outbound.shortage_action` | armazém `REF` | `"ship_partial"` (padrão) | A oficina prefere receber o que houver | revisar |

Atenção com os pneus: o código DOT traz semana e ano (`WWYY`, por exemplo,
`0126` = semana 1 de 2026), que **não** ordena bem como texto. Se você for usar
`LOT` em pneus, informe o lote como ano e semana (`2601`); se não, fique
com FIFO.

**Inventário rotativo ABC (você adiciona)**: A toda semana, B todo mês, C todo
trimestre (prática citada em `docs/procesos/nichos.md` §3.7):

```json
{ "warehouseCode": "REF", "name": "ABC refacciones", "aDays": 7, "bDays": 30, "cDays": 90, "blind": true }
```

---

## 4. Regras próprias

Cada regra segue o ciclo do padrão: [rascunho, simular, em teste e ativar](estandar.md#93-criar-uma-regra-passo-a-passo). Onde cada uma atua:

```mermaid
flowchart LR
  A["Sugestão de endereçamento"] --> B["Movimentação"] --> C["Ajustar"]
  R1["4.1 Pesado embaixo"] -.-> A
  R2["4.2 Cascos só em CASCOS-01"] -.-> B
  R3["4.3 Ajuste de mais de 10 peças"] -.-> C
```

![Regras próprias de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas-propias.png?raw=true)

*Você adiciona.* Ciclo do padrão (seção 9).

### 4.1 O que é pesado vai embaixo

```mermaid
flowchart LR
  A(["Sugerir endereçamento"]) --> B{"Pesa mais de 15 kg?"}
  B -->|não| C(["Sugestão normal"])
  B -->|sim| D["Prefere o nível 1 e<br/>exclui os níveis 3 e 4"]
  D --> E(["Sugestão embaixo"])
```

Modelo **O pesado é endereçado embaixo** com 15 kg, nível 1 preferido e
níveis 3 e 4 proibidos (a estante de peças pequenas tem 4 níveis):

```json
{ "template": "pesado_niveles_bajos", "code": "REF-PESADO-ABAJO",
  "params": { "weightKg": 15, "lowLevels": ["1"], "highLevels": ["3", "4"] },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

**Simular** com 200 recebimentos: para cada um, o endereço que era sugerido e
o que seria sugerido com a regra. Como só muda sugestões, a ativação
não pede aprovação.

### 4.2 Os cascos só no seu lugar

```mermaid
flowchart LR
  A(["Mover um casco"]) --> B{"Destino de armazenagem ou separação<br/>diferente de CASCOS-01?"}
  B -->|sim| C(["Bloqueado: vai para CASCOS-01"])
  B -->|não: CASCOS-01, doca<br/>ou expedição| D(["É feito"])
```

As baterias usadas (cascos) são juntadas em `CASCOS-01` para devolvê-las ao
fabricante; misturadas com as novas, alguém acaba vendendo uma usada.

```json
{ "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "REF-CASCOS" },
                     { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                     { "field": "location.code", "op": "neq", "value": "CASCOS-01" } ] },
  "then": [ { "action": "block", "message": "{item.sku} es un casco usado: va a CASCOS-01, no a {location.code}." } ] }
```

Ponto *Movimentação para um endereço*. A condição de uso deixa passar a
doca e a expedição, por onde o casco entra e sai.

### 4.3 Ajustes grandes são aprovados por um supervisor

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"Mais de 10 peças?"}
  B -->|sim| C(["Pendente de aprovação"])
  B -->|não| D(["É aplicado"])
```

```json
{ "template": "ajuste_mayor_supervisor", "code": "REF-AJUSTE-10", "params": { "units": 10 },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

Dez velas é pouco; dez baterias ou pneus é muito dinheiro. Se
você quiser distinguir por valor, use de preferência `inventory.adjust_approval_threshold_value`
com o custo unitário (`inventory.unit_cost`) por classe.

---

## 5. Campos e relatórios

![Campos de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/campos.png?raw=true)

| Entidade | Código | Tipo | Para quê |
|---|---|---|---|
| Item | `numero_parte_fabricante` | texto | O número que vem na caixa (410602581R) |
| Item | `requiere_casco` | sim/não | A oficina deve devolver a bateria usada |
| Parceiro (cliente) | `tipo_cliente` | lista: Oficina, Frota, Balcão | Relatórios por tipo de cliente |

**"Cascos a devolver"**: fonte *Estoque*; filtro *Classe de item*
igual a `REF-CASCOS`; colunas Endereço, SKU, Quantidade.

**"Faltas ao separar"**: fonte *Linhas do pedido*; filtro *Falta*
maior que 0; agrupar por SKU com soma de Falta. É a base para revisar o
mínimo de cada posição.

---

## 6. Tema Taller

![Aparência Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/apariencia.png?raw=true)

*Vem no cenário.* Cinza-aço e amarelo de segurança, letra condensada
para ler rápido no terminal e densidade **compacta** (mais linhas na
tela, no balcão):

```json
{ "preset": "taller", "brandName": "El Pistón", "primary": "#334155", "accent": "#ca8a04",
  "background": "#f1f2f4", "surface": "#ffffff", "text": "#111827", "nav": "#1f2937",
  "font": "condensada", "radius": 4, "density": "compact", "fontScale": 1 }
```

![Separar na El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true)

---

## 7. O que o sistema barra no dia de exemplo

| Exceção | O que o sistema faz | Configuração que causa isso |
|---|---|---|
| Bateria na estante comum | Recusa o endereçamento | `hazmat_requires_approved_location` e endereço sem `hazmatApproved` |
| Pastilhas de freio que não estão na posição | `pick.short`: pede contagem e o pedido sai parcial | `outbound.shortage_action` |
| Casco que a oficina devolve | Recebimento às cegas em `CASCOS-01` e devolução ao fabricante (`rtv.create`, `rtv.pick`, `rtv.ship`) | zona e classe de cascos |

## 8. O que ainda não cobre (com honestidade)

- Supersessão de número de peça (o número antigo se converte no novo)
  como relação do cadastro; hoje só como substituto.
- Compatibilidade por veículo (ano, marca, modelo): costuma ficar no sistema
  de vendas.
- Slotting por giro que mova sozinho: `view.slotting` sugere, não move.
- Idade da bateria em meses como condição de uma regra ("não é vendida com
  mais de 6 meses sem recarga"): as regras leem a validade do lote, não sua
  data de fabricação.
