<!-- fuente: docs/manuales/tecnico/frio.md 5e110bfdd4c4 -->
# Manual técnico por nicho · Cadeia fria (frigorífico de alimentos)

[Español](../../../manuales/tecnico/frio.md) · [English](../../../en/manuales/tecnico/frio.md) · [简体中文](../../../zh-CN/manuales/tecnico/frio.md) · [日本語](../../../ja/manuales/tecnico/frio.md) · **Português** · [Deutsch](../../../de/manuales/tecnico/frio.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

Como o almacen-abierto se adapta a um frigorífico com câmara de resfriamento e
de congelamento: o que foi configurado sem programar, que integração e que código
seriam necessários e como carregar e testar o cenário. Leia primeiro o
[manual técnico padrão](estandar.md). O processo, a norma mexicana (NOM-251-SSA1-2009)
e as fontes estão em [docs/procesos/nichos.md, seção 3.2](../../procesos/nichos.md#32-alimentos-refrigerados-e-congelados-cadeia-fria).

A marca **Cumbre Fría**, os clientes, os lotes e as quantidades são fictícios; os
produtos são reais (marca e apresentação públicas, fonte em
`src/demo/nichos/productos.ts`).

| Recebimento com temperatura por linha | Estoque por câmara |
|---|---|
| ![Recebimento no frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true) | ![Estoque do frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) |

## 1. O que o nicho pede e como o sistema atende

| Necessidade | Como é atendida | Tipo |
|---|---|---|
| Duas câmaras: resfriamento de 0 a 4 °C e congelamento a -18 °C ou menos | Zonas `REF` e `CON` com endereços `temperatureClass` refrigerated e frozen | dados |
| Um congelado nunca vai para o resfriamento, nem o contrário | Validação de temperatura de `core/location-rules.ts` em cada movimentação, mesmo com motivo de exceção | núcleo |
| Laticínios e cárneos mornos são recusados na doca | `inbound.temperature_range_c {0,4}` e `action = reject` na classe `CFR-REFRIG` | configuração por classe |
| Um congelado morno entra bloqueado e a qualidade dá o parecer | `inbound.temperature_range_c {-30,-15}` e `action = quarantine` em `CFR-CONG`; parecer com `receipt.inspection_decide` | configuração por classe |
| FEFO com validade mínima diferente por família | `outbound.allocation_strategy = FEFO` (armazém); `outbound.min_remaining_shelf_life_days` 5 para laticínios, 3 para cárneos, 30 para congelados | configuração por classe |
| Um lote por palete para que o FEFO seja exato | `allowMixedItems: false`, `allowMixedLots: false` nas posições | dados |
| Frango fresco por quilo | Unidade base `KG` com quantidades decimais; peso real com `actualWeightKg` | núcleo |
| Perda por vencimento com motivo | `inventory.adjust` com `category: shrinkage` e `reasonCode: CADUCIDAD` | núcleo |
| Cru separado do cozido | Grupos de armazenagem e matriz de compatibilidade (veja 2.3) | dados |
| Registro contínuo de temperatura das câmaras | Falta: integração de sensores (veja 3.1) | a programar |
| Tempo fora do frio na doca | Falta (veja 3.2) | a programar |

## 2. O que foi configurado (sem programar)

Fonte: `apps/server/src/demo/nichos/frio.ts`, só com comandos.

### 2.1 Zonas e endereços

| Zona | Código | Endereços | Atributos |
|---|---|---|---|
| Câmara de resfriamento de 0 a 4 °C | `REF` | corredores F1 e F2, 2 níveis, 2 posições | `kind: pallet_single`, `refrigerated`, um item e um lote |
| Câmara de congelamento a -18 °C | `CON` | corredor C1 + `C-CUA` (quarentena congelada) + `C-MERMA` | `frozen`, um item e um lote |

A quarentena e a perda de congelados ficam **dentro** da câmara: um
produto bloqueado continua precisando de frio.

### 2.2 Famílias e configurações

Classes: `CFR-REFRIG` Refrigerados, com as filhas `CFR-LACTEO` Laticínios e
`CFR-CARNE` Cárneos frescos; `CFR-CONG` Congelados.

| Configuração | Nível | Valor |
|---|---|---|
| `outbound.allocation_strategy` | armazém CFR | `FEFO` |
| `inbound.putaway_strategy` | armazém CFR | `["empty_location"]` (palete para posição vazia) |
| `inbound.putaway_zone_codes` | classe CFR-REFRIG / CFR-CONG | `["REF"]` / `["CON"]` |
| `inbound.temperature_range_c` | classe CFR-REFRIG | `{"min":0,"max":4}` |
| `inbound.temperature_out_of_range_action` | classe CFR-REFRIG | `reject` |
| `inbound.temperature_range_c` | classe CFR-CONG | `{"min":-30,"max":-15}` |
| `inbound.temperature_out_of_range_action` | classe CFR-CONG | `quarantine` |
| `outbound.min_remaining_shelf_life_days` | CFR-LACTEO / CFR-CARNE / CFR-CONG | 5 / 3 / 30 |
| `ui.theme` | armazém CFR | preset `glaciar` |

A mesma configuração com dois valores em duas classes é o que faz o iogurte a
9 °C ser recusado e os nuggets a -12 °C entrarem bloqueados: a diferença de
negócio vive na configuração, não no código.

### 2.3 Cru e cozido não se misturam (regras de armazenagem)

O cenário base não carrega isso; adiciona-se assim (tela **Regras de
armazenagem** ou pela API):

```text
storage_group.create  { code: "CRUDO",  name: "Cárnico crudo",  category: "food_safety", preferredZoneCodes: ["REF"] }
storage_group.create  { code: "COCIDO", name: "Listo para comer", category: "food_safety" }
storage_group.assign  { groupCode: "CRUDO",  targetKind: "item_class", targetCode: "CFR-CARNE" }
storage_group.assign  { groupCode: "COCIDO", targetKind: "item", targetCode: "FRI-BACHOCO-NUGGETS-500" }
storage_group.rule_set { groupA: "CRUDO", groupB: "COCIDO", separation: "below", warehouseCode: "CFR",
                         note: "Lo listo para comer siempre arriba de lo crudo (goteo)" }
```

`separation` aceita `location`, `adjacent`, `aisle`, `zone` e `below` (o grupo A sempre abaixo do B). Quem
verifica é `applyMovement`, em cada movimentação, como a temperatura.

### 2.4 Regras próprias úteis no frio

- Modelo `temperatura_al_recibir` (`receive.validate`): exige digitar a
  temperatura de todo item refrigerado ou congelado, mesmo que a classe dele não
  tenha faixa.
- Regra JSON "se o caminhão chegou quente, todo o recebimento vai para a quarentena":
  hoje a faixa é verificada por linha; para o veículo inteiro é preciso o dado
  do caminhão. Ele pode ser pedido com `require_field` em `receive.validate`
  (`data.temp_caja_c`) e bloquear ou pedir aprovação acima de 4 °C:

```json
{
  "code": "CFR-CAJA-CALIENTE", "name": "Caja del camión arriba de 4 °C", "hook": "receive.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] },
    "then": [{ "action": "require_field", "field": "data.temp_caja_c", "label": "Temperatura de la caja del camión (°C)" }]
  }
}
```

  Comparar esse dado com 4 °C e mandar a linha para a quarentena é uma regra em
  código (o JSON não compara um dado digitado com um número para mudar o
  destino); veja 3.2.

## 3. O que seria preciso programar

### 3.1 Monitoramento contínuo das câmaras

Proposta (não está programado; as setas tracejadas são o que falta):

```mermaid
flowchart LR
  S(["Sensor ou gateway"]) -.->|mensagem lectura@1 assinada| A["Caixa de entrada de integrações"]
  A -.-> B["camera.reading_record"]
  B -.-> C[("wms.camera_reading")]
  B -.->|fora da faixa| D["Evento camera.out_of_range"]
  D -.-> E["Assinante onEvents:<br/>bloquear a zona e avisar"]
  C -.-> F(["Gráfico por câmara"])
```

Hoje a temperatura é medida ao receber. Uma câmara que esquenta à noite
afeta tudo o que ela guarda. O que seria preciso, com as peças do sistema:

1. **Migração** `NNN_lecturas_camara.sql` com `wms.camera_reading` (zona,
   sensor, data, °C), protegida, imutável e com RLS. O SQL completo está no
   [manual padrão, 17.5](estandar.md#175-uma-migração).
2. **Comando** `camera.reading_record { warehouseCode, zoneCode, sensorCode, readAt, celsius }`
   que insira a leitura e, se ela sair da faixa da zona (uma configuração nova
   `camera.range_c` por zona, por exemplo `{min:-25,max:-18}` em CON),
   emita `camera.out_of_range`.
3. **Integração de sensores**: os registradores com Wi-Fi ou um gateway
   enviam cada leitura para a caixa de entrada, um endpoint com sua chave de API limitada
   a `camera.reading_record` e um mapeamento:

```text
apikey.create   { name: "sensores", permissions: ["camera.reading_record"] }
endpoint.create { code: "SENSORES", name: "Sensores de cámaras", secretEnv: "SENSORES_SECRET", apiKeyName: "sensores" }
mapping.publish { endpointCode: "SENSORES", messageType: "lectura@1", targetCommand: "camera.reading_record",
                  mapping: { "fields": { "warehouseCode": { "const": "CFR" }, "zoneCode": "$.camara",
                                         "sensorCode": "$.sensor", "readAt": "$.fecha",
                                         "celsius": { "path": "$.temp", "type": "number" } } } }
```

   Cada mensagem traz `X-Almacen-Message-Id` (sensor + data), assim um reenvio
   do gateway não duplica a leitura.
4. **Reação**: um assinante `onEvents` que, diante de um `camera.out_of_range`
   sustentado (por exemplo, três leituras seguidas), enfileire um trabalho que chame
   `camera.excursion_hold` (exemplo no [manual padrão, 17.1](estandar.md#171-um-comando))
   para bloquear os lotes dessa câmara até que a qualidade dê o parecer, e avise
   por webhook.
5. **Tela**: gráfico por câmara em Indicadores ou em uma página própria, e a
   rota em `pantallas.spec.ts`.

Enquanto isso não existir, a recomendação honesta é manter o registro no
sistema do fabricante do registrador e, diante de uma excursão, bloquear os
lotes com `lot.hold`.

### 3.2 Tempo fora do frio e baú do caminhão

Proposta (regra em código, não vem ativada):

```mermaid
flowchart LR
  A(["receive.validate"]) --> B{"Traz data.temp_caja_c?"}
  B -->|não| C["require_field: temperatura<br/>do baú do caminhão"]
  B -->|sim| D{"Acima do limite?"}
  D -->|sim| E(["Aviso ou aprovação"])
  D -->|não| F(["Segue"])
```

- Guardar no recebimento a temperatura do baú do caminhão e a hora em
  que a porta foi aberta (um campo personalizado de `receipt` serve para
  registrá-las sem programar).
- Uma regra em código em `receive.validate` que leia `data.temp_caja_c` e, acima
  do limite, devolva `require_approval` (a qualidade decide) em vez de bloquear.
- Medir o tempo entre receber e endereçar cada palete frio (as
  movimentações `receive` e `putaway` já têm hora) e avisar com
  `task.assign`/`set_priority` para que o endereçamento do que é frio vá primeiro:

```json
{
  "code": "CFR-FRIO-PRIMERO", "name": "Acomodar lo frío primero", "hook": "task.assign",
  "definition": {
    "when": { "all": [{ "field": "task.kind", "op": "eq", "value": "putaway" },
                      { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] }] },
    "then": [{ "action": "set_priority", "value": 5 }]
  }
}
```

  Esta última já funciona hoje sem programar.

### 3.3 Peso no saldo

O peso real de cada movimentação fica em `actual_weight_kg`, mas o saldo
continua em unidades ou em quilos, conforme a unidade base. Para produto de peso
variável vendido por unidade (peça de queijo, pernil de porco) falta manter o
peso acumulado por saldo (veja [docs/procesos/ubicaciones.md](../../procesos/ubicaciones.md)).

## 4. Carregar o cenário

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["Migração com leite perto do vencimento"]
  B --> C["Recebimento com temperatura por linha"]
  C --> D["Endereçamento, parecer, pedidos FEFO,<br/>perda e contagem"]
  D --> E(["Resumo de passos e exceções"])
  C -.->|nuggets a -12 °C bloqueados,<br/>iogurte a 9 °C recusado| X["Exceções"]
```

```bash
pnpm seed:nicho frio                 # organização NICHO-FRIO
pnpm seed:nicho frio -- --completo   # 8 porta-paletes por corredor, 30 pedidos, 8 paletes por linha
```

Usuários: `admin_frio`, `cfr_supervisor`, `cfr_operador` e `cfr_calidad`; as
senhas são impressas uma vez e é preciso trocá-las ao entrar.

| Passo do dia | O que acontece | Exceção que o sistema barra ou resolve |
|---|---|---|
| Início por migração | Um lote de leite `LECHE-ANT` que vence em 3 dias, carregado com `inventory.load` | — |
| Recebimento | Temperatura por linha (3 °C refrigerado, -20 °C congelado) | Nuggets a -12 °C: entram bloqueados em `C-CUA` |
| | | Iogurte a 9 °C: "fora da faixa de 0 a 4 °C", recusa na doca |
| Endereçamento | Palete para posição vazia da sua câmara | Vegetais congelados para `F2-01-01-01` (resfriamento) com motivo: bloqueado do mesmo jeito |
| Parecer | A qualidade rejeita os nuggets (cristais de gelo) e eles passam a avariados | — |
| Pedidos | Leite, iogurte, peito de frango por quilo (10,5 kg) e vegetais; onda FEFO | O leite com 3 dias não é alocado (laticínios pedem 5) |
| Perda | O leite é ajustado por vencimento com o motivo `CADUCIDAD` | — |
| Contagem | Inventário rotativo de congelados | — |

## 5. Testar

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t cadena fría"]) --> B["Um dia do cenário"]
  B --> C{"Bloqueio, recusa, perda,<br/>FEFO e quilos certos?"}
  C -->|sim| D(["Verde"])
  C -->|não| E(["Vermelho com o passo que falhou"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_frio npx vitest run test/nichos.test.ts -t "cadena fría"
```

"cadena fría > un día" verifica um bloqueio e uma recusa por temperatura, o
bloqueio de congelado no resfriamento, o parecer, uma perda (categoria
`shrinkage`), que o leite perto do vencimento não foi alocado, que o frango foi separado com
decimais (10,5 kg por pedido) e que os saldos batem com o livro-razão.

Para a integração de sensores (3.1), o teste natural fica em
`test/integrations.test.ts`: envia duas vezes a mesma mensagem e verifica uma única
leitura; envia uma fora da faixa e verifica o evento.

## 6. Capturas deste nicho

Saem de `pnpm seed:nicho frio` com o tema glaciar, na
branch `capturas` (`frio/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` as copia para `docs/img/`.

| Celular: receber com temperatura | Celular: contar | Desktop: configurações por classe |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="200" alt="Receber no celular, frigorífico"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true" width="200" alt="Contar no celular, frigorífico"> | ![Configurações do frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true) |
