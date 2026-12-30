<!-- fuente: docs/adr/0010-equipos-externos.md 69f5214367c2 -->
# ADR 0010: Equipamentos externos de automação (robôs, esteiras, luzes e voz)

[Español](../../adr/0010-equipos-externos.md) · [English](../../en/adr/0010-equipos-externos.md) · [简体中文](../../zh-CN/adr/0010-equipos-externos.md) · [日本語](../../ja/adr/0010-equipos-externos.md) · **Português** · [Deutsch](../../de/adr/0010-equipos-externos.md)

Data: 2026-12-23 · Status: aceita para robôs (VDA 5050), CLP (OPC UA e
Modbus TCP), módulos de luzes e voz; tudo **testado só com simuladores**.

Código: `apps/gateway/src/adapters/` (`vda5050.ts`, `opcua-plc.ts`,
`modbus-plc.ts`, `light-modules.ts`, `voice-tcp.ts`), seus simuladores em
`apps/gateway/src/simulators/` e testes em `apps/gateway/test/`.
Manual: [docs/manuales/equipos/automatizacion.md](../manuales/equipos/automatizacion.md).

## Contexto

Um armazém automatizado não tem só coletores e impressoras: tem esteiras com
desviadores (sorters), módulos de luzes que guiam a separação, operadores com
headset de voz e robôs móveis (AMR/AGV). A pergunta do dono foi se o
almacen-abierto pode se conectar a esses equipamentos "de forma simples, para
técnicos e não técnicos".

Restrições:

- O WMS não deve aprender o protocolo de cada marca. Se aprendesse, cada
  equipamento novo mexeria no núcleo, e um erro de um adaptador poderia derrubar o
  servidor.
- A rede de chão de fábrica (OT: CLPs, robôs) não deve ficar exposta à rede do
  escritório nem à internet. Os sequestros de armazéns costumam entrar por aí.
- Quase nada disso pode ser testado sem o equipamento físico. O que não foi testado com
  equipamento real tem que dizer isso.

## Decisão

### 1. Contrato, gateway e adaptadores

```
 WMS (servidor) <-- HTTPS, token por equipo --> gateway (en el almacén) <-- protocolo de planta --> equipo
                   contrato @almacen/device-contract                         adaptador por protocolo
```

(No diagrama: o WMS fala com o gateway, que fica no armazém, por HTTPS com um token por equipamento, usando o contrato de equipamentos; o gateway fala com cada equipamento pelo protocolo de chão de fábrica, com um adaptador por protocolo.)

- **Contrato** (`apps/device-contract`): eventos (o que o equipamento diz ao
  WMS) e ordens (o que o WMS pede a ele). É a única coisa que o servidor conhece.
- **Gateway** (`apps/gateway`): um processo que roda em um computador do
  armazém, do lado da rede de chão de fábrica. É a **única ponte** entre a rede de
  chão de fábrica e o WMS. É construído por outro branch desta onda.
- **Adaptadores**: um por protocolo aberto, não por marca. Cada um implementa
  `DeviceAdapter` (`start`, `send`, `stop`) e traduz. Se um adaptador falha,
  falha esse equipamento, não o WMS.

Mudança no contrato (mínima e retrocompatível): `robot_order` aceita
`action: 'cancel'` para cancelar uma ordem em andamento (no VDA 5050 é a ação
instantânea `cancelOrder`). Mensagens antigas continuam válidas.

### 2. Robôs: VDA 5050 versão 2.x

O VDA 5050 é o padrão aberto da associação alemã da indústria
automobilística para que um sistema mestre envie trabalho a AGV/AMR de qualquer
marca por MQTT. Nós o usamos tal como a versão 2.1 o define:

| Tópico MQTT `uagv/v2/<fabricante>/<serie>/...` | Quem publica | Uso aqui |
|---|---|---|
| `order` | gateway | `robot_order` → nós (sequenceId par) e arestas (ímpar), tudo `released`; a ação vai no último nó: `pick`/`drop` (com `stationType` e `loadType`), `startCharging`, ou nenhuma para `move`. |
| `instantActions` | gateway | `robot_order` com `cancel` → `cancelOrder`. |
| `state` | robô | → `robot_state`: `error` se houver um erro `FATAL` ou se a ação final ficou `FAILED`; `arrived` quando `nodeStates` fica vazio e a ação final está `FINISHED`; `charging`, `moving` ou `idle` no resto. Só é emitido quando algo muda. |
| `connection` (retido, QoS 1) | robô ou broker (last will) | `CONNECTIONBROKEN` ou `OFFLINE` → `robot_state` `error`. |
| `visualization`, `factsheet` | robô | Ainda não são usados. |

Perda de conexão: além do tópico `connection`, um vigia dá como perdido
o robô que não publica `state` em 65 s (o padrão pede pelo menos a cada 30 s), e
se o gateway perde o broker avisa erro em todos os seus robôs.

Atribuição: o contrato não diz qual robô; o adaptador dá a ordem ao primeiro
robô online e livre. Para uma atribuição fina (por zona, bateria, distância) é
possível adicionar `robotId` opcional ao contrato mais adiante.

Escolheu-se a 2.x porque é a que o plano desta onda pediu e a que está há mais
tempo no mercado (desde 2022). A 3.0 foi publicada em 2025 (o repositório
oficial já está na 3.0.1); passar para ela é outro adaptador ou uma opção de versão,
quando houver um robô real que a peça.

**MassRobotics AMR Interoperability Standard.** É outro padrão aberto, mas
só de **relatório de estado** (`identityReport` e `statusReport` com
`operationalState`: `navigating`, `idle`, `charging`, `offline`,
`manualOverride`, ...): serve para ver robôs de várias marcas em um mapa
comum, não para enviar trabalho a eles. Não foi implementado; se for necessário, é um
adaptador somente leitura que mapeia `operationalState` para `robot_state`
(`navigating` → `moving`, `idle` → `idle`, `charging` → `charging`,
`offline`/`disabled` → `error`).

### 3. Esteiras e sorters: CLP por OPC UA ou Modbus TCP

O WMS não controla motores nem sensores; isso é do CLP. O WMS só diz "esta
caixa vai para a rampa X" e o CLP confirma o que aconteceu. Para não depender da
marca, foi definida uma troca por **caixas de mensagem com número de sequência**, o
padrão de "handshake" que qualquer programador de CLP conhece:

- Pedido (WMS → CLP): contêiner, rampa e `Seq`; o CLP copia `Seq` em
  `AckSeq` ao aceitá-lo.
- Confirmação (CLP → WMS): contêiner, rampa, ok, motivo e `Seq`; o WMS
  escreve `AckSeq` ao lê-la, e até então o CLP não publica a seguinte.
- Leitor do túnel (CLP → WMS): dados e `Seq`/`AckSeq`, igual à confirmação.

Assim uma confirmação não se perde nem se duplica mesmo que o gateway ou o CLP
reiniciem. A lógica é uma só (`PlcHandshake`); mudam só as variáveis:

- **OPC UA** (IEC 62541, `opcua-plc.ts`): variáveis com nome
  (`ns=2;s=WMS.Request.Seq`, configuráveis). Segurança padrão
  `SignAndEncrypt` com `Basic256Sha256` e usuário; `None` só se for pedido
  explicitamente. O cliente é o `node-opcua-client`, que só é carregado se este
  adaptador for usado (é grande; ver "Pacotes").
- **Modbus TCP** (`modbus-plc.ts`): holding registers com um mapa configurável;
  textos em ASCII de 2 letras por registrador, rampa numérica com mapa de nomes,
  motivo como código. O cliente Modbus (funções 03, 06 e 16) foi escrito
  aqui mesmo, umas 100 linhas sem dependências, conforme a especificação pública.

O **PackML** (OPC 30050, ISA-TR88.00.02) padroniza o estado de uma máquina
(modos, estados como Execute/Held/Aborted, PackTags de comando, estado e
alarmes). Encaixa para saber se uma esteira está rodando ou parada, mas não
define "desviar esta caixa", então não foi usado para o desvio. Fica como melhoria:
ler `Status.StateCurrent` de uma esteira PackML e reportá-lo como heartbeat.

### 4. Módulos de luzes (pick/put-to-light)

Não há padrão aberto: cada controlador fala um texto próprio por TCP. O
adaptador `light-modules.ts` é configurado com **modelos** (`on`, `off`,
`test`) e uma expressão regular para o botão de confirmar (grupos `address`,
`qty`, `short`). Quadros por fim de linha ou STX/ETX. Os valores são limpos
(sem caracteres de controle nem separadores) para que um texto não injete outra
mensagem. Se o operador confirma menos do que o pedido, `light_ack` sai com
`short: true` (falta).

### 5. Voz

Também não há padrão aberto entre WMS e servidor de voz. Foi definido um
simples, de uma linha JSON por mensagem (`speak` → `confirm`/`error`/`heartbeat`),
documentado no manual, para colocá-lo na frente de qualquer servidor de voz com
um tradutor pequeno. `expect` viaja para que o servidor de voz possa repetir a
pergunta sem ir ao WMS; a validação final continua sendo do WMS.

### Pacotes

- `mqtt` (MQTT.js, 5.16.1): já está no gateway desta onda.
- `node-opcua-client`: **opcional**, não está no lockfile; é carregado com
  `import()` só ao usar `opcua-plc`. Instalar com
  `pnpm --filter @almacen/gateway add node-opcua-client`. O simulador OPC UA em
  rede usa `node-opcua` (também opcional).
- Modbus, luzes e voz: só `node:net`, sem pacotes.

## O que foi testado e o que falta validar com equipamento real

| Peça | Testado | Como | Falta com equipamento real |
|---|---|---|---|
| VDA 5050 | simulado | 10 testes com broker em memória e robô simulado; além disso, uma execução à mão com broker MQTT real (aedes) e o mesmo robô simulado: ordem, chegada e cancelamento | Robô real com VDA 5050 2.x: nomes de nós e mapa, parâmetros de `pick`/`drop` que o fabricante pedir, tempos de `state`, comportamento de `cancelOrder` no meio de uma aresta, broker com TLS e usuário por robô. |
| OPC UA | simulado | 9 testes com sessão em memória; além disso, uma execução à mão com um servidor OPC UA real (node-opcua) e o cliente real, segurança `None` | CLP real (por exemplo, um S7-1500 ou um controlador TwinCAT com servidor OPC UA): certificados e confiança mútua, `SignAndEncrypt`, tipos de dados reais do programa do CLP, tempo de ciclo. |
| Modbus TCP | simulado | 9 testes contra um servidor Modbus TCP real em uma porta local (simulador) | CLP real com Modbus TCP (por exemplo, um Modicon): ordem dos bytes dos textos (`byteSwap`), base de endereços 0 ou 1 conforme o manual, unidade. |
| Luzes | simulado | 9 testes contra uma barra simulada por TCP | Controlador real: copiar o formato dele para os modelos; tempos do botão; o que acontece com dois pedidos no mesmo módulo. |
| Voz | simulado | 6 testes contra um servidor de voz simulado | Servidor de voz real (sistemas tipo headset com terminal no cinto): escrever o tradutor do formato dele para o nosso; latência por diálogo. |

O que **não** foi medido: latência de ponta a ponta com equipamento real, nem carga com
centenas de caixas por minuto em um sorter.

## Segurança

- **Redes separadas.** CLPs, robôs e controladores ficam na rede de chão de fábrica
  (OT), separada da do escritório e sem saída para a internet (modelo por zonas do
  NIST SP 800-82 r3 e da IEC 62443). O gateway é o **único** equipamento com um pé em
  cada lado: para o chão de fábrica fala os protocolos dos equipamentos; para o WMS, só
  HTTPS de saída com o seu token. O WMS nunca abre conexões para o chão de fábrica.
- **Privilégio mínimo no CLP.** O WMS só escreve as caixas de mensagem de pedido e
  os `AckSeq`; nunca mexe na lógica, nas saídas nem nos modos do CLP. No OPC UA, o
  usuário do gateway deve ter permissão de escrita só nessas variáveis. No
  Modbus não há permissões: limite no CLP a faixa de registradores graváveis e,
  se o CLP suportar, use Modbus/TCP Security (TLS, porta 802).
- **Credenciais por equipamento.** Cada robô, CLP e controlador com o seu próprio
  usuário quando o protocolo permite (usuário MQTT por robô, usuário OPC UA
  por gateway). As senhas não vão na configuração: nomeia-se a
  variável de ambiente que as contém (`passwordEnv`). Cada equipamento é cadastrado no
  WMS com o seu token (só o hash é guardado).
- **Protocolos sem criptografia.** O Modbus TCP e os protocolos de texto de luzes e voz
  trafegam em claro: devem ficar dentro da rede de chão de fábrica. MQTT e OPC UA devem
  usar TLS / `SignAndEncrypt` em produção.
- **Entrada não confiável.** Tudo o que chega do equipamento é validado contra o
  contrato (zod) e cortado nos tamanhos do contrato; mensagens quebradas são
  ignoradas. Os modelos limpam separadores para evitar injeção de mensagens.
- **Rastreabilidade.** Cada ordem e cada evento leva um id único e fica registrado no
  servidor (quem, o quê, quando, resultado), como o contrato pede.

## Consequências

- Adicionar um robô, sorter, barra de luzes ou sistema de voz é configuração, não
  código, desde que ele fale um destes protocolos.
- Uma marca com protocolo próprio precisa de um adaptador novo (ou de um tradutor
  na frente dos genéricos de luzes e voz); o núcleo não muda.
- Antes de dizer "compatível" com um equipamento concreto, é preciso fazer o teste da
  tabela acima com o equipamento real. Até lá, a matriz de
  conformidade o marca como "simulado".

## Fontes

- VDA 5050 versão 2.1.0 (PDF oficial da VDA): https://vda.de/dam/jcr:f0c9c019-1506-4dee-998a-e92723fbf025/VDA5050-V2p1p0.pdf — tópicos (6.3), publicadores e QoS (6.5), `connection` retido, `cancelOrder`, ações `pick`/`drop`/`startCharging`, `state` pelo menos a cada 30 s.
- Repositório oficial do VDA 5050 (versões publicadas e esquemas JSON): https://github.com/VDA5050/VDA5050
- MassRobotics AMR Interoperability Standard (esquema JSON): https://github.com/MassRobotics-AMR/AMR_Interop_Standard e anúncio: https://www.massrobotics.org/autonomous-mobile-robot-standards-published-by-massrobotics/
- OPC UA, especificações de referência da OPC Foundation: https://reference.opcfoundation.org/
- OPC 30050 PackML: https://reference.opcfoundation.org/PackML e resumo em https://reference.opcfoundation.org/specs/OPC-30050/4.2
- Especificações Modbus (Application Protocol V1.1b3, Messaging Implementation Guide, Modbus Security Protocol): https://modbus.org/modbus-specifications
- NIST SP 800-82 Rev. 3, Guide to Operational Technology (OT) Security: https://csrc.nist.gov/pubs/sp/800/82/r3/final
