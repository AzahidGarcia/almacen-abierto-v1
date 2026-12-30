<!-- fuente: docs/manuales/equipos/automatizacion.md ebe3cb06e1e9 -->
# Equipamentos de automação: robôs, esteiras, luzes e voz

[Español](../../../manuales/equipos/automatizacion.md) · [English](../../../en/manuales/equipos/automatizacion.md) · [简体中文](../../../zh-CN/manuales/equipos/automatizacion.md) · [日本語](../../../ja/manuales/equipos/automatizacion.md) · **Português** · [Deutsch](../../../de/manuales/equipos/automatizacion.md)

## Em uma tela

- **O que é:** conectar robôs móveis (VDA 5050), esteiras e sorters por CLP (OPC UA ou Modbus TCP), módulos de luzes e sistemas de voz; tudo testado só com simuladores.
- **Vá direto para:** [Como se encaixa](#como-se-encaixa) · [Parte 1: para quem não é técnico](#parte-1-para-quem-não-é-técnico) · [Parte 2: para a equipe técnica](#parte-2-para-a-equipe-técnica)

Este manual explica como conectar o almacen-abierto com:

- **Robôs móveis** (AMR/AGV) que falam **VDA 5050**.
- **Esteiras e sorters** controlados por um **CLP** (PLC) com **OPC UA** ou **Modbus TCP**.
- **Módulos de luzes** (pick-to-light e put-to-light) por TCP.
- **Sistemas de voz** por TCP.

A decisão de arquitetura e suas fontes estão no
[ADR 0010](../../adr/0010-equipos-externos.md).

> **Estado honesto.** Tudo isto foi testado com **simuladores**, não com equipamento
> real. Antes de usar na operação, faça o teste com o seu equipamento (seção
> "Antes de operar") e avise qual marca e modelo funcionou.

## Como se encaixa

```
WMS  <--internet o red de oficina (HTTPS)-->  gateway  <--red de planta-->  robot / PLC / luces / voz
```

(O WMS fala com o gateway pela internet ou pela rede do escritório, por HTTPS; o gateway fala com o robô, o CLP, as luzes ou a voz pela rede da planta.)

O **gateway** é um programa que roda em um computador do armazém. É o
único que fala com o equipamento e com o WMS. O WMS nunca se conecta direto a
um CLP nem a um robô.

---

## Parte 1: para quem não é técnico

```mermaid
flowchart TD
  A(["Pedir ao técnico: endereço,<br/>porta e usuário"]) --> B["Assistente: robôs, esteira ou<br/>sorter, luzes ou voz"]
  B --> C["Código e dados; nunca a senha"]
  C --> D["Testar"]
  D --> E{"Respondeu?"}
  E -->|sim| F(["Conectado"])
  E -->|sem conexão| G["Verificar o PC do gateway,<br/>a rede da planta, IP e porta"]
  G --> D
```

1. Peça ao técnico do seu equipamento (ou ao fornecedor) estes dados: o **endereço**
   do equipamento (por exemplo, `192.168.10.5`), a **porta** e, se tiver, o
   **usuário**. A senha nunca é escrita na tela: o técnico a
   guarda no computador do gateway.
2. No assistente de equipamentos do WMS, escolha o tipo:
   - "Robôs de armazém" para uma frota de robôs.
   - "Esteira ou sorter" para um CLP.
   - "Luzes (pick ou put to light)" para módulos de pick/put-to-light.
   - "Separação por voz" para um sistema de voz.
3. Escreva um **código** fácil de reconhecer (por exemplo, `SORTER-01`) e os dados
   do passo 1.
4. Pressione **Testar**. O WMS envia uma ordem de teste e diz se ele respondeu.
5. Se disser "sem conexão": verifique se o computador do gateway está ligado e
   conectado à rede da planta, e se o endereço e a porta estão corretos.

Mensagens que você pode ver e o que significam:

| Mensagem | O que acontece | O que fazer |
|---|---|---|
| não há robôs online e livres | Todos os robôs estão ocupados, carregando ou desligados. | Espere ou verifique os robôs. |
| o robô perdeu a conexão | O robô saiu da rede sem fio. | Verifique o robô; a ordem fica pendente. |
| o PLC não aceitou a solicitação a tempo | O CLP está parado ou em modo manual. | Avise a manutenção. |
| pista cheia / pista inexistente | O sorter não conseguiu mandar a caixa para essa pista. | A caixa sai pela pista de rejeito; reposicione-a. |
| sem conexão com o controlador | A barra de luzes ou seu controlador não responde. | Verifique o cabo de rede do controlador. |

---

## Parte 2: para a equipe técnica

### Testar sem equipamento (simuladores)

A partir de `apps/gateway`:

| Equipamento | Comando | Notas |
|---|---|---|
| Robôs VDA 5050 | `MQTT_URL=mqtt://localhost:1883 ROBOTS=2 pnpm exec tsx src/simulators/vda5050.ts` | Precisa de um broker MQTT (por exemplo, Mosquitto). Robôs `almacen-sim/SIM-001`, ... |
| CLP Modbus TCP | `PORT=5020 pnpm exec tsx src/simulators/modbus-plc.ts` | Pistas 1 a 4. Escreva um código + Enter para simular uma leitura do túnel. |
| CLP OPC UA | `PORT=4840 pnpm exec tsx src/simulators/opcua-plc.ts` | Requer `pnpm --filter @almacen/gateway add node-opcua`. Variáveis `ns=1;s=WMS.*`, segurança `None` (só para testes). |
| Barra de luzes | `PORT=7000 pnpm exec tsx src/simulators/light-modules.ts` | Escreva `<dirección> [cantidad]` + Enter para pressionar um botão. |
| Servidor de voz | `PORT=7100 pnpm exec tsx src/simulators/voice-tcp.ts` | Responde sozinho com o esperado; escreva `<operador> <palabras>` para falar. |

Testes automáticos: `pnpm --filter @almacen/gateway test`.

### Robôs (adaptador `vda5050`, tipo `robot_fleet`)

```mermaid
flowchart TD
  A(["robot_order do WMS"]) --> B{"Tipo"}
  B -->|pick, drop, move ou charge| C{"Há robô online e livre?"}
  C -->|não| X1["Erro: não há robôs livres"]
  C -->|sim| D["Publica order VDA 5050"]
  D --> E["robot_state: moving"]
  E --> F{"Termina?"}
  F -->|sim| G(["arrived"])
  F -->|erro fatal, ação que falhou<br/>ou sem state por 65 s| H(["error: a ordem fica<br/>pendente e há exceção"])
  B -->|cancel| I(["instantActions cancelOrder"])
```

Um equipamento do WMS = uma frota. Configuração:

```json
{
  "deviceCode": "FLOTA-01",
  "brokerUrl": "mqtts://broker.planta.local:8883",
  "username": "gateway-almacen",
  "passwordEnv": "MQTT_PASSWORD_FLOTA01",
  "robots": [
    { "robotId": "AMR-1", "manufacturer": "fabricante", "serialNumber": "0001" },
    { "robotId": "AMR-2", "manufacturer": "fabricante", "serialNumber": "0002" }
  ],
  "nodePositions": { "PICK-01": { "x": 12.5, "y": 3.0, "mapId": "planta-baja" } },
  "stationType": "rack",
  "loadType": "tote"
}
```

| Campo | Padrão | Para quê |
|---|---|---|
| `interfaceName`, `majorVersion` | `uagv`, `v2` | Início dos tópicos: `uagv/v2/<fabricante>/<serie>/<tema>`. |
| `version` | `2.1.0` | Vai em cada mensagem. |
| `nodePositions` | nenhum | Coordenadas por nó, se o robô não conhece os nós pelo nome. |
| `stationType`, `loadType` | `rack`, `tote` | Parâmetros de `pick` e `drop` (o fabricante diz quais espera). |
| `stateTimeoutMs` | `65000` | Sem `state` nesse tempo, o robô é dado como perdido. |

O que ele faz com cada ordem do WMS:

- `robot_order` `pick`/`drop`/`move`/`charge`: publica `order` com um nó para
  cada elemento de `nodes` e a ação no último (`startCharging` para `charge`).
  A ordem vai para o primeiro robô online e livre.
- `robot_order` `cancel`: publica `instantActions` com `cancelOrder` para o robô que
  tem essa ordem.
- Eventos `robot_state`: `moving` enquanto trabalha, `arrived` ao terminar,
  `error` (erro FATAL, ação que falhou, conexão perdida, sem relatórios),
  `charging`, `idle`.

### Esteiras e sorters (adaptadores `opcua-plc` e `modbus-plc`, tipos `conveyor` e `sorter`)

```mermaid
sequenceDiagram
  participant W as WMS e gateway
  participant P as CLP
  W->>P: Solicitação: contêiner, pista e Seq
  P-->>W: AckSeq = Seq, antes de 2 s
  Note over W,P: sem AckSeq a tempo: o CLP não aceitou, aviso à manutenção
  P->>W: Confirmação: contêiner, pista real, ok e motivo, Seq + 1
  W-->>P: AckSeq = Seq
  Note over W,P: ok = 0 por pista cheia ou inexistente: a caixa vai para rejeito e cria-se exceção
```

#### Para o programador do CLP: as três caixas de mensagem

O WMS nunca controla motores. Ele só usa três caixas de mensagem com número de sequência:

1. **Solicitação** (o WMS escreve): contêiner, pista e, no final, `Seq`. Quando
   o CLP guarda a solicitação no seu rastreamento, copia `Seq` em `AckSeq`. O WMS
   espera essa cópia (2 s por padrão) e não escreve outra solicitação antes.
2. **Confirmação** (o CLP escreve): quando a caixa passa (ou não consegue passar) pelo
   desviador, o CLP escreve contêiner, pista real, ok (1/0), motivo e, no
   final, `Seq` + 1. Enquanto `Seq ≠ AckSeq`, a caixa de mensagem está ocupada: o CLP
   guarda as seguintes na sua fila. O WMS lê, avisa e escreve `AckSeq = Seq`.
3. **Leitor do túnel** (opcional, o CLP escreve): dados e `Seq`, igual à
   confirmação.

As sequências vão de 1 a 32000 e voltam para 1. Zero significa "nunca foi usada".

#### OPC UA

```json
{
  "deviceCode": "SORTER-01",
  "endpointUrl": "opc.tcp://192.168.10.5:4840",
  "securityMode": "SignAndEncrypt",
  "securityPolicy": "Basic256Sha256",
  "username": "wms-gateway",
  "passwordEnv": "OPCUA_PASSWORD_SORTER01",
  "nodePrefix": "ns=3;s=WMS",
  "laneType": "Int16"
}
```

Variáveis padrão (`<prefijo>.` + nome); qualquer uma pode ser mudada em `nodes`
(útil quando o CLP nomeia suas variáveis de outra forma, por exemplo com
aspas por bloco de dados: `"nodes": { "requestSeq": "ns=3;s=\"WMS\".\"Req\".\"Seq\"" }`):

| Caixa de mensagem | Variáveis | Tipo |
|---|---|---|
| Solicitação | `Request.Container`, `Request.Lane`, `Request.Seq`; o CLP escreve `Request.AckSeq` | String, `laneType`, `seqType` |
| Confirmação | `Confirm.Container`, `Confirm.Lane`, `Confirm.Ok`, `Confirm.Reason`, `Confirm.Seq`; o WMS escreve `Confirm.AckSeq` | String, `laneType`, Boolean, String, `seqType` |
| Leitor | `Scan.Data`, `Scan.Seq`; o WMS escreve `Scan.AckSeq` | String, `seqType` |

`seqType` é `Int32` por padrão e `laneType` é `String`. Com `"scanner": false`
o leitor não é lido. O cliente OPC UA (`node-opcua-client`) é instalado à parte:
`pnpm --filter @almacen/gateway add node-opcua-client`. Na primeira vez, ele cria o
certificado do gateway; é preciso marcá-lo como confiável no CLP (e o do CLP
no gateway).

#### Modbus TCP

```json
{
  "deviceCode": "BANDA-01",
  "host": "192.168.10.6",
  "port": 502,
  "unitId": 1,
  "lanes": { "RAMPA-NORTE": 1, "RAMPA-SUR": 2, "RECHAZO": 99 }
}
```

Mapa de holding registers padrão (endereço 0 = primeiro registrador; se o
manual do CLP numera a partir de 40001 ou de 1, subtraia o que corresponder):

| Registrador | Conteúdo | Quem escreve |
|---|---|---|
| 0-9 | Contêiner da solicitação (ASCII, 2 letras por registrador, 20 letras) | WMS |
| 10 | Pista pedida (número) | WMS |
| 11 | Seq da solicitação | WMS |
| 12 | AckSeq da solicitação | CLP |
| 20-29 | Contêiner confirmado | CLP |
| 30 | Pista real | CLP |
| 31 | Ok (1 sim, 0 não) | CLP |
| 32 | Código de motivo (0 nenhum) | CLP |
| 33 | Seq da confirmação | CLP |
| 34 | AckSeq da confirmação | WMS |
| 40 | Seq do leitor | CLP |
| 41 | AckSeq do leitor | WMS |
| 42 | Comprimento da leitura em letras | CLP |
| 43-74 | Leitura (ASCII, 64 letras) | CLP |

Opções: `requestBase`, `confirmBase`, `scanBase` (`null` sem leitor),
`containerRegs`, `scanRegs`, `byteSwap` (se as letras saírem invertidas, como
"BA" em vez de "AB"), `reasonCodes` (por padrão 1 pista inexistente, 2 pista
cheia, 3 sem leitura, 4 caixa fora de medida, 5 não chegou ao desviador),
`pollMs` (100), `acceptTimeoutMs` (2000), `timeoutMs` (1000).

### Módulos de luzes (adaptador `light-modules`, tipo `light_module`)

```mermaid
flowchart LR
  A(["light_on: endereço, quantidade<br/>e cor"]) --> B["A luz acende"]
  B --> C["O operador pega e<br/>pressiona confirmar"]
  C --> D{"Confirmou a quantidade pedida?"}
  D -->|sim| E(["pick.confirm"])
  D -->|menos| F(["short: falta"])
  B -.->|sem conexão com o controlador| X["Verificar o cabo de rede"]
```

```json
{
  "deviceCode": "LUCES-01",
  "host": "192.168.10.20",
  "port": 7000,
  "framing": "line",
  "templates": { "on": "ON;{address};{qty};{color};{text}", "off": "OFF;{address}", "test": "" },
  "ackPattern": "^ACK;(?<address>[^;]+);(?<qty>\\d+)(?:;(?<short>[01]))?$",
  "slots": { "A-01-01": "101", "A-01-02": "102" },
  "colors": { "verde": "G", "rojo": "R" }
}
```

- Copie o formato do manual do controlador para `templates`. Variáveis:
  `{address}`, `{qty}`, `{color}`, `{text}`.
- `ackPattern` reconhece o botão de confirmar. Grupos com nome: `address`
  (obrigatório), `qty` e `short` (1 = falta). Se o operador confirmar menos
  do que o pedido, o WMS recebe `short: true` mesmo que o controlador não o marque.
- `framing`: `line` (fim de linha) ou `stx_etx` (0x02 ... 0x03).
- `unsafeChars` (`;|,`): são removidos dos valores para que um texto não possa
  injetar outra mensagem.

### Voz (adaptador `voice-tcp`, tipo `voice`)

```mermaid
sequenceDiagram
  participant W as WMS e gateway
  participant V as Servidor de voz
  W->>V: speak com o texto e o que espera ouvir
  V-->>W: confirm com as palavras do operador e a tarefa
  V-->>W: error, por exemplo operador sem sessão
  V-->>W: heartbeat
```

```json
{ "deviceCode": "VOZ-01", "host": "192.168.10.30", "port": 7100 }
```

O gateway se conecta ao servidor de voz e fala uma linha JSON por mensagem
(UTF-8):

```text
gateway -> voz: {"type":"speak","id":"<uuid>","operator":"OP-07","text":"Corredor 3, nível 2","expect":"42"}
voz -> gateway: {"type":"confirm","operator":"OP-07","words":"42","replyTo":"<uuid>","taskId":"<uuid opcional>"}
voz -> gateway: {"type":"error","replyTo":"<uuid>","reason":"operador sem sessão"}
voz -> gateway: {"type":"heartbeat"}
```

Se o seu sistema de voz tiver um formato próprio, coloque um pequeno tradutor entre ele
e o gateway, ou escreva um adaptador novo com a mesma interface.

### Segurança (obrigatório na produção)

- Equipamento da planta na sua própria rede, sem internet. Só o computador do
  gateway enxerga as duas redes, e para o WMS só sai por HTTPS.
- Senhas só em variáveis de ambiente do computador do gateway; na
  configuração vai o **nome** da variável (`passwordEnv`).
- MQTT com TLS (`mqtts://`) e um usuário por robô; OPC UA com `SignAndEncrypt`.
- Modbus, luzes e voz não criptografam: que nunca saiam da rede da planta. No CLP,
  deixe graváveis só os registradores das caixas de mensagem.

### Antes de operar (teste com o equipamento real)

1. Conecte o gateway ao equipamento e rode a ordem de teste pelo assistente.
2. Robôs: envie uma ordem `move` curta, uma `pick` e cancele uma no meio do caminho.
3. Sorter: envie 20 caixas para pistas diferentes, uma para uma pista cheia e uma para uma
   que não existe; verifique se chegam 22 confirmações sem repetir.
4. Luzes: acenda 5 módulos, confirme um completo e um com falta.
5. Voz: um diálogo completo com um operador e um com dígitos errados.
6. Desconecte o cabo de rede por 30 s e conecte de novo: o gateway deve
   avisar e se recuperar sozinho.

### Adicionar outra marca ou protocolo

Crie `apps/gateway/src/adapters/<nombre>.ts` com uma classe que implemente
`DeviceAdapter` de `@almacen/device-contract` (`name`, `kinds`, `start`,
`send`, `stop`), seu simulador em `src/simulators/<nombre>.ts` e um teste em
`test/<nombre>.test.ts` que valide cada evento com `DeviceEvent.parse`. Use
como exemplo o mais parecido dos cinco deste manual.
