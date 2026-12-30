<!-- fuente: docs/manuales/equipos/README.md 69615c6958ef -->
# Manual de equipamentos: gateway e SDK

[Español](../../../manuales/equipos/README.md) · [English](../../../en/manuales/equipos/README.md) · [简体中文](../../../zh-CN/manuales/equipos/README.md) · [日本語](../../../ja/manuales/equipos/README.md) · **Português** · [Deutsch](../../../de/manuales/equipos/README.md)

## Em uma tela

- **O que é:** manual técnico de equipamentos: como o gateway funciona, instalá-lo como serviço, seu arquivo de configuração, cada adaptador, simuladores, o SDK, o formato no fio e como adicionar um adaptador.
- **Código:** `apps/gateway`, `apps/device-sdk` e `apps/device-contract` (cada um com seu README).
- **Vá direto para:** [1. Como funciona](#1-como-funciona) · [2. Passo a passo](#2-passo-a-passo) · [5. Adaptadores](#5-adaptadores) · [8. Simuladores](#8-testar-sem-hardware-simuladores) · [9. SDK](#9-sdk-conectar-seu-próprio-equipamento) · [11. Adicionar um adaptador](#11-adicionar-um-adaptador) · [13. Testado e simulado](#13-o-que-está-testado-e-o-que-está-simulado)

Para técnicos que conectam impressoras de etiquetas, leitores, balanças,
leitores RFID, esteiras e outros equipamentos ao almacen-abierto. Se você não é técnico,
comece pelo assistente de equipamentos do app web:
ele guia você para cadastrar o equipamento e dá o token dele; este manual é para o passo
de instalar o gateway no computador do armazém.

Conteúdo:

1. [Como funciona](#1-como-funciona)
2. [Passo a passo](#2-passo-a-passo)
3. [Instalar o gateway como serviço (Linux e Windows)](#3-instalar-o-gateway-como-serviço)
4. [Arquivo de configuração](#4-arquivo-de-configuração)
5. [Adaptadores](#5-adaptadores)
6. [Verificar com --check](#6-verificar-com---check)
7. [Registro, fila sem rede e ordens](#7-registro-fila-sem-rede-e-ordens)
8. [Testar sem hardware: simuladores](#8-testar-sem-hardware-simuladores)
9. [SDK: conectar seu próprio equipamento](#9-sdk-conectar-seu-próprio-equipamento)
10. [Formato no fio (curl, Python, qualquer linguagem)](#10-formato-no-fio)
11. [Adicionar um adaptador](#11-adicionar-um-adaptador)
12. [Segurança](#12-segurança)
13. [O que está testado e o que está simulado](#13-o-que-está-testado-e-o-que-está-simulado)

---

## 1. Como funciona

O WMS nunca fala o protocolo de cada equipamento. Ele fala um **contrato** único
(`apps/device-contract/src/index.ts`): os equipamentos enviam **eventos** (um
escaneamento, um peso, leituras RFID…) e recebem **ordens** (imprimir, tara,
desviar, acender luz…). O **gateway** é um programa pequeno que roda em um
computador do armazém e traduz entre esse contrato e cada equipamento.

```mermaid
flowchart LR
  subgraph Armazém
    IMP[Impressora Zebra<br/>TCP 9100]
    BAS[Balança<br/>serial/USB]
    ESC[Leitor fixo<br/>TCP]
    RFID[Leitor RFID<br/>TCP/HTTP]
    MQ[Equipamento MQTT]
    GW[Gateway<br/>apps/gateway]
    COLA[(Fila em disco)]
  end
  WMS[Servidor WMS]
  IMP <--> GW
  BAS --> GW
  ESC --> GW
  RFID --> GW
  MQ <--> GW
  GW --- COLA
  GW -- "POST eventos" --> WMS
  WMS -- "GET ordens (long polling)" --> GW
  GW -- "ack ok / motivo" --> WMS
```

- Cada equipamento tem seu próprio **token** (o WMS o mostra uma única vez ao
  cadastrá-lo e só guarda sua impressão digital). O gateway usa o token de cada equipamento,
  assim cada evento e cada ordem fica rastreado até esse equipamento.
- O gateway **não precisa de portas abertas para fora**: é sempre ele quem
  chama o servidor (as ordens chegam por "long polling": ele pergunta e o
  servidor responde assim que houver uma ordem, ou em 25 s se não houver).
- Se a rede cair, os eventos são guardados em disco e enviados quando ela voltar, em
  ordem e sem duplicatas.

Gateway ou SDK?

| Caso | Use |
|---|---|
| Equipamentos comuns (impressora, leitor, balança, RFID, MQTT, webhook) | O **gateway**, só com configuração |
| Leitor que escreve como teclado no coletor ou no PC | Nada: o app web já o lê |
| Seu próprio programa ou um equipamento com API própria | O **SDK** (Node) ou HTTP direto (curl, Python…) |
| Robôs, CLP de esteiras e sorters, luzes, voz | Adaptadores do gateway desses equipamentos (mesmo registro de adaptadores) |

## 2. Passo a passo

```mermaid
flowchart TD
  A(["Cadastrar o equipamento no WMS"]) --> B["Copiar o token: aparece uma vez"]
  B --> C["Instalar o gateway em um PC<br/>que enxergue o equipamento"]
  C --> D["gateway.yaml: bloco que o assistente<br/>dá ou o exemplo"]
  D --> E["Tokens em variáveis de ambiente"]
  E --> F["--check"]
  F --> G{"Tudo OK?"}
  G -->|falta token ou 401| H["Copiar de novo ou trocar o token"]
  G -->|o equipamento não responde| I["IP, porta, cabo ou permissões<br/>da porta: tabela da seção 6"]
  H --> F
  I --> F
  G -->|sim| J["Iniciar o serviço"]
  J --> K(["Ordem de teste a partir do WMS"])
```

1. **Cadastre o equipamento** no WMS (Administração → Equipamentos ou o assistente).
   Anote o **código** (por exemplo, `BASC-RECIBO-1`) e copie o **token**.
2. **Instale o gateway** em um computador do armazém que enxergue o equipamento na
   rede ou tenha o cabo USB/serial conectado ([seção 3](#3-instalar-o-gateway-como-serviço)).
3. **Escreva a configuração**: o assistente da web (passo 4) já dá a você o
   bloco de `gateway.yaml` desse equipamento, com seu `codigo`, seu `token_env` e seu
   adaptador ([Conectar um equipamento](conectar-un-equipo.md#5-passo-4-registrar-e-guardar-o-token)).
   Para vários equipamentos ou casos avançados, copie
   `apps/gateway/examples/gateway.ejemplo.yaml`, deixe só os seus equipamentos e
   mude IP, portas e códigos ([seção 4](#4-arquivo-de-configuração)).
4. **Coloque os tokens** em variáveis de ambiente (nunca no arquivo).
5. **Verifique**: `--check` diz, equipamento por equipamento, o que está certo e o que falha
   ([seção 6](#6-verificar-com---check)).
6. **Inicie o serviço** e envie uma ordem de teste a partir do WMS.

## 3. Instalar o gateway como serviço

```mermaid
flowchart LR
  A(["Node 22 e pnpm"]) --> B["pnpm install só do gateway"]
  B --> C["--adaptadores e --check à mão"]
  C --> D{"Linux ou Windows?"}
  D -->|Linux| E["Serviço systemd com usuário<br/>próprio e tokens.env"]
  D -->|Windows| F["WinSW ou tarefa agendada"]
  E --> G(["Inicia sozinho e reinicia se cair"])
  F --> G
  B -.->|não há binário do serialport| H["Os demais adaptadores funcionam;<br/>o --check avisa"]
```

Requisitos: Node 22 ou mais novo, pnpm 10 (vem com o Node: `corepack enable`) e
uma cópia do repositório. O gateway roda com `tsx` (não é preciso compilar).

```bash
# Instalar só o gateway e o que ele precisa
cd /opt/almacen-abierto
pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."

# Testar à mão
cd apps/gateway
node --import tsx src/cli.ts --adaptadores
node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml --check
```

> `--import tsx` é resolvido a partir da pasta atual: rode sempre a partir de
> `apps/gateway` (nos serviços, é o `WorkingDirectory`).

As portas seriais usam o pacote `serialport`, que traz binários já
compilados para Linux, Windows e macOS (x64 e arm64). Se no seu equipamento não houver
binário, o resto dos adaptadores continua funcionando e o `--check` avisa.

### Linux (systemd)

```bash
sudo useradd --system --home /var/lib/almacen-gateway --shell /usr/sbin/nologin almacen-gw
sudo usermod -aG dialout almacen-gw         # para ler /dev/ttyUSB* e /dev/ttyACM*
sudo mkdir -p /etc/almacen-gateway
sudo cp apps/gateway/examples/gateway.ejemplo.yaml /etc/almacen-gateway/gateway.yaml
sudo nano /etc/almacen-gateway/gateway.yaml  # cola.carpeta: /var/lib/almacen-gateway/cola

# Tokens: um arquivo que só o root lê (o systemd os passa ao serviço)
sudo tee /etc/almacen-gateway/tokens.env > /dev/null <<'EOF'
ALMACEN_TOKEN_IMP_ANDEN_1=pega-aqui-el-token
ALMACEN_TOKEN_BASC_RECIBO_1=pega-aqui-el-token
EOF
sudo chmod 600 /etc/almacen-gateway/tokens.env
```

`/etc/systemd/system/almacen-gateway.service`:

```ini
[Unit]
Description=Gateway de equipos de almacen-abierto
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=almacen-gw
Group=almacen-gw
SupplementaryGroups=dialout
WorkingDirectory=/opt/almacen-abierto/apps/gateway
EnvironmentFile=/etc/almacen-gateway/tokens.env
ExecStart=/usr/bin/node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml
Restart=always
RestartSec=5
StateDirectory=almacen-gateway
# Endurecimento: o serviço só pode escrever na sua pasta de estado.
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/almacen-gateway

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now almacen-gateway
journalctl -u almacen-gateway -f            # ver o registro ao vivo
```

### Windows

1. Instale o Node 22 (instalador oficial de nodejs.org) e, em um terminal como
   administrador: `corepack enable`.
2. Copie o repositório para `C:\almacen-abierto` e rode
   `pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."`.
3. Crie `C:\almacen-gateway\gateway.yaml` e coloque em `cola.carpeta`
   `C:\almacen-gateway\cola`. Para os tokens, use `token_archivo` (um arquivo
   por equipamento em `C:\almacen-gateway\tokens\`, com permissões só para a
   conta do serviço) ou variáveis de ambiente do sistema.
4. Teste: `cd C:\almacen-abierto\apps\gateway` e
   `node --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml --check`.

**Como serviço com WinSW** (programa livre que envolve qualquer executável
como serviço do Windows): baixe `WinSW-x64.exe` da página oficial dele no
GitHub, renomeie-o para `almacen-gateway.exe` em `C:\almacen-gateway\` e, junto dele,
crie `almacen-gateway.xml`:

```xml
<service>
  <id>almacen-gateway</id>
  <name>Gateway de equipos de almacen-abierto</name>
  <description>Conecta impresoras, escáneres y básculas con el WMS.</description>
  <executable>C:\Program Files\nodejs\node.exe</executable>
  <arguments>--import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml</arguments>
  <workingdirectory>C:\almacen-abierto\apps\gateway</workingdirectory>
  <onfailure action="restart" delay="5 sec"/>
  <log mode="roll-by-size"/>
</service>
```

Depois, `almacen-gateway.exe install` e `almacen-gateway.exe start`. O registro
fica em `C:\almacen-gateway\almacen-gateway.out.log`.

**Sem instalar mais nada** (Agendador de Tarefas): crie
`C:\almacen-gateway\gateway.cmd`:

```bat
@echo off
cd /d C:\almacen-abierto\apps\gateway
"C:\Program Files\nodejs\node.exe" --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml >> C:\almacen-gateway\gateway.log 2>&1
```

e registre-o para que inicie com o Windows:
`schtasks /Create /TN "almacen-gateway" /SC ONSTART /RU SYSTEM /TR "C:\almacen-gateway\gateway.cmd"`.
(Ele não reinicia sozinho se cair; o WinSW sim.)

No Windows, as portas seriais se chamam `COM3`, `COM4`… (Gerenciador de
Dispositivos → Portas (COM e LPT)).

## 4. Arquivo de configuração

YAML ou JSON. Exemplo completo e comentado:
[`apps/gateway/examples/gateway.ejemplo.yaml`](../../../../apps/gateway/examples/gateway.ejemplo.yaml).

| Chave | Para quê | Padrão |
|---|---|---|
| `servidor.url` | Endereço do WMS. Deve ser `https://`, exceto `localhost` ou `permitir_http_sin_cifrar: true` | — |
| `servidor.espera_ordenes_s` | Long polling ao pedir ordens (1 a 25 s) | 25 |
| `cola.carpeta` | Onde ficam os eventos sem rede e o log de ordens | `./cola-equipos` (relativa ao arquivo) |
| `registro.nivel` | `debug`, `info`, `warn`, `error` | `info` |
| `registro.archivo` | Além da tela, escrever o registro em um arquivo | — |
| `latido_s` | A cada quanto tempo cada equipamento avisa "continuo vivo" | 60 |
| `tiempo_orden_ms` | Tempo máximo para um equipamento executar uma ordem | 15000 |
| `equipos[]` | Um bloco por equipamento (abaixo) | — |

Por equipamento:

| Chave | Para quê |
|---|---|
| `codigo` | O código com que foi cadastrado no WMS |
| `nombre` | Opcional, só para o registro |
| `token_env` | Variável de ambiente com o token (recomendado) |
| `token_archivo` | Ou um arquivo que contém só o token |
| `adaptador` | Nome do adaptador ([seção 5](#5-adaptadores)) |
| `opciones` | As do adaptador |
| `activo` | `false` para desativá-lo sem apagá-lo |

Os erros são explicados em espanhol com o caminho exato, por exemplo:

```
La configuración tiene 2 problema(s):
  - equipos[1].opciones.host: Entrada inválida: se esperaba texto, recibido indefinido
  - equipos[2].codigo: "BASC-01" está repetido.
```

(Em português: a configuração tem 2 problemas; em um equipamento falta o texto do host e, em outro, o código "BASC-01" está repetido.)

Se alguém escrever `token:` dentro do arquivo, o gateway **não inicia** e
pede para movê-lo para uma variável de ambiente.

## 5. Adaptadores

`node --import tsx src/cli.ts --adaptadores` os lista. Todos aceitam a ordem
`test` (teste de conexão) e recusam com motivo as ordens que não lhes
correspondem (por exemplo, `tare` para uma impressora).

### zpl-tcp: impressora de etiquetas pela rede

Zebra e compatíveis com ZPL, porta 9100. Cada etiqueta abre uma conexão,
envia o ZPL e a fecha. Para o estado, usa `~HS` (papel, cabeçote, ribbon,
pausa).

| Opção | Padrão | Nota |
|---|---|---|
| `host` | — | IP da impressora (convém que seja fixo) |
| `puerto` | 9100 | |
| `tiempo_ms` | 5000 | |
| `estado_antes_de_imprimir` | false | `true` verifica papel e cabeçote antes de cada etiqueta (alguns ms a mais) |

Ordens: `print` com `language: zpl` (como está) ou `text` (é montada uma
etiqueta simples); `pdf` é recusado (as etiquetas PDF saem do navegador).
`copies` envia a etiqueta várias vezes. `test` responde "sem etiquetas",
"cabeçote aberto" etc. se houver um problema.

### scanner-serial: leitor por porta serial ou USB-COM

Para leitores em modo RS-232 ou USB-COM (CDC). Cada código terminado no
sufixo é enviado como evento `scan`.

| Opção | Padrão | Nota |
|---|---|---|
| `ruta` | — | `/dev/ttyACM0`, `/dev/ttyUSB0`, `COM3`, ou `tcp://IP:PUERTO` para conversores serial-rede |
| `baudios`, `bits_datos`, `paridad`, `bits_parada` | 9600, 8, none, 1 | Os do manual do leitor |
| `sufijo` | `auto` | `auto` (CR ou LF), `CR`, `LF`, `CRLF`, `TAB`, `ETX`, `ninguno` (corta por silêncio) ou o texto exato |
| `quitar_prefijo` | — | Texto que o leitor coloca na frente e que é preciso remover |
| `longitud_minima` | 1 | Leituras mais curtas são ignoradas |
| `prefijo_aim` | false | Se o leitor envia `]E0`, `]C1`…: é usado para a simbologia |

Se o cabo for desconectado, ele tenta de novo sozinho com espera crescente.

### scale-serial: balança por porta serial

Modo contínuo (a balança envia várias leituras por segundo) ou sob demanda (o
gateway envia `pedir_peso`). O peso sempre chega ao WMS em gramas.

| Opção | Padrão | Nota |
|---|---|---|
| `ruta`, `baudios`… | | Igual ao leitor |
| `formato` | `auto` | `auto` entende `ST,GS,+  1.250kg`, `2,5 lb`, `W: 12.0`… |
| `expresion` | — | Com `formato: regex`: grupos `(?<peso>…)`, opcionais `(?<unidad>…)` e `(?<estado>…)` |
| `unidad_por_defecto` | `kg` | Se a balança não envia unidade (`g`, `kg`, `lb`, `oz`) |
| `marcas_estable` / `marcas_inestable` | `[ST]` / `[US, MO, M, ?]` | Palavras que marcam estabilidade |
| `lecturas_iguales_para_estable` | 3 | Se a balança não marca: estável após N leituras iguais |
| `cambio_minimo_g` | 5 | Mudanças menores não são enviadas |
| `intervalo_minimo_ms` | 500 | Mínimo entre pesos instáveis |
| `pedir_peso` / `pedir_cada_ms` | — / 500 | Para balanças sob demanda (por exemplo, `W` ou `P`) |
| `comando_tara` | `T` | O que é enviado com a ordem `tare` |
| `fin_de_comando` | `CRLF` | Terminação dos comandos |

Para não saturar o WMS, só é enviado um evento quando o peso muda o
suficiente ou quando passa de instável a estável. Um peso negativo (depois da
tara) não é enviado.

### scanner-tcp: leitor fixo ou túnel por TCP

| Opção | Nota |
|---|---|
| `modo: cliente` + `host` + `puerto` | O gateway se conecta ao leitor (o mais comum em câmeras e túneis) |
| `modo: servidor` + `puerto` (+ `host`, `ips_permitidas`) | O leitor se conecta ao gateway |
| `sufijo`, `quitar_prefijo`, `longitud_minima`, `prefijo_aim` | Igual ao scanner-serial |

No modo servidor, preencha `ips_permitidas` com o IP do leitor.

### rfid-tcp: leitor RFID por TCP ou HTTP

| Opção | Padrão | Nota |
|---|---|---|
| `modo` | — | `cliente` (o gateway se conecta), `servidor` (o leitor se conecta) ou `http` (o leitor faz POST) |
| `formato` | `lineas` | `lineas`: `EPC`, `EPC,antena` ou `EPC;antena;rssi`. `json`: `{ "epcs": [...], "antenna": 1 }`, lista de `{ "epc" | "idHex", "antenna" }` ou `{ "data": { "idHex", "antenna" } }` |
| `agrupar_ms` | 300 | Junta leituras e envia um evento por antena |
| `ignorar_repetidos_ms` | 2000 | Uma etiqueta não se repete antes desse tempo |
| `solo_hex` | true | Descarta leituras que não são hexadecimais |
| `ruta`, `secreto_env` | `/rfid`, — | Só no modo `http`. Com segredo, o leitor envia `Authorization: Bearer <secreto>` |

**LLRP** (o protocolo binário padrão de leitores, porta 5084) fica para
depois: quase todos os leitores fixos podem enviar TCP ou HTTP sem LLRP pela
configuração deles. Se o seu leitor só fala LLRP, use o SDK com uma biblioteca
LLRP ou um middleware do fabricante que reenvie por HTTP.

### mqtt-generic: equipamento que fala MQTT

| Opção | Nota |
|---|---|
| `url` | `mqtt://`, `mqtts://`, `ws://` ou `wss://` |
| `usuario`, `contrasena_env`, `client_id`, `ca_archivo` | A senha vai em uma variável de ambiente |
| `escuchar[]` | `tema` (aceita `+`, `#` e `{equipo}`), `tipo` (tipo de evento), `formato` (`json` ou `texto`), `campos` (mapa campo → caminho no JSON, por exemplo `grams: lectura.peso_g`), `unidad` (para pesos em texto) |
| `ordenes.tema` | Onde publicar cada ordem (`{equipo}`, `{tipo}`); a mensagem é o JSON da ordem |
| `ordenes.qos` | 0, 1 ou 2 (1 por padrão) |
| `ordenes.esperar_resultado` | `tema` e `tiempo_ms`: o equipamento responde `{ "id": "<id de la orden>", "ok": true }` ou `{ "ok": false, "reason": "…" }`. Sem isso, a ordem é dada como feita ao ser publicada |

No formato texto são entendidos `scan` (o texto é o código), `weight` (um
número), `rfid_read` (EPC separados por espaço ou vírgula) e `heartbeat`. Os
demais tipos pedem JSON.

### http-webhook: equipamento com API HTTP

| Opção | Nota |
|---|---|
| `escuchar.puerto`, `ruta` (`/evento`), `host` (`0.0.0.0`) | O equipamento faz POST com um evento, uma lista ou `{ "events": [...] }`. id, hora e código são preenchidos sozinhos |
| `escuchar.secreto_env` | Obrigatório se escutar na rede; o equipamento envia `Authorization: Bearer <secreto>` |
| `escuchar.ips_permitidas` | Opcional |
| `enviar.url` | Cada ordem é enviada por POST (JSON do contrato). 2xx = feita; `{ "ok": false, "reason": "…" }` = recusada |
| `enviar.secreto_env`, `tiempo_ms` | Opcional: vai como `Authorization: Bearer` |

Se um lote trouxer um evento errado, o lote inteiro é recusado com 400 e o motivo.

## 6. Verificar com --check

```mermaid
flowchart TD
  A(["--check"]) --> B{"É possível escrever na fila?"}
  B -->|não| X1["FALHA: permissões da pasta"]
  B -->|sim| C["Para cada equipamento"]
  C --> D{"A variável do token existe?"}
  D -->|não| X2["FALHA: coloque o token"]
  D -->|sim| E{"O servidor aceita o token?"}
  E -->|401, 403 ou 404| X3["FALHA: token, equipamento<br/>arquivado ou URL"]
  E -->|sim| F{"O equipamento responde?"}
  F -->|não| X4["FALHA: rede, porta ou<br/>motivo do equipamento"]
  F -->|sim| G(["OK; não executa ordens nem imprime"])
```

```bash
node --import tsx src/cli.ts --config gateway.yaml --check
# ou a partir da raiz do repositório:
pnpm --filter @almacen/gateway check -- --config /ruta/gateway.yaml
```

Testa, para cada equipamento: que o token exista, que o servidor o aceite (envia
só um heartbeat marcado como teste) e que o equipamento responda (a impressora o seu
estado, a balança um peso, o broker MQTT o usuário…). **Não executa ordens
nem imprime.** Sai com código 0 se tudo estiver certo e 1 se algo falhar.

```
[OK]    cola: se puede escribir en /var/lib/almacen-gateway/cola
[OK]    IMP-ANDEN-1 token: variable ALMACEN_TOKEN_IMP_ANDEN_1
[OK]    IMP-ANDEN-1 servidor: contesta y acepta el token
[FALLA] IMP-ANDEN-1 equipo: la impresora 192.168.1.50:9100 contesta, pero: La impresora está sin etiquetas, cabezal abierto.
[FALLA] BASC-RECIBO-1 equipo: Sin permiso para abrir el puerto /dev/ttyUSB0. En Linux agrega el usuario del gateway al grupo "dialout"...
```

(A saída sai em espanhol: [OK] é certo e [FALLA] é falha; aqui a impressora está sem etiquetas e com o cabeçote aberto, e o gateway não tem permissão para abrir a porta da balança.)

| Mensagem | O que fazer |
|---|---|
| Falta a variável de ambiente … | Coloque o token nessa variável (ou no `tokens.env` do serviço) |
| O servidor não reconhece o token (401) | Copie o token de novo; se ele se perdeu, gere outro no WMS |
| O servidor recusou o equipamento (403) | O equipamento está desativado ou o código não é o do token |
| O servidor não tem essa rota (404) | Verifique `servidor.url` e se o WMS tem o módulo de equipamentos |
| …certificado… (NODE_EXTRA_CA_CERTS) | Servidor com certificado próprio: `NODE_EXTRA_CA_CERTS=/ruta/ca.pem` |
| …recusou a conexão | Equipamento desligado, outro IP ou outra porta |
| …não respondeu a tempo | Outra rede, firewall ou cabo |
| A porta … não existe | Cabo USB, nome da porta (`ls /dev/tty*`, Gerenciador de Dispositivos) |
| Sem permissão para abrir … | Linux: grupo `dialout` e reiniciar a sessão/o serviço |
| …ocupada por outro programa | Feche o outro programa (outro gateway, software do fabricante) |
| A balança envia dados, mas o peso não é entendido | Verifique `baudios`, `formato` ou `expresion` |
| …recusou o usuário ou a senha | Usuário e senha do broker MQTT |

## 7. Registro, fila sem rede e ordens

```mermaid
flowchart TD
  A(["Evento do equipamento"]) --> B[("Fila em disco<br/>EQUIPO.jsonl")]
  B --> C{"Há rede com o WMS?"}
  C -->|não| D["Nova tentativa 1 s, 2 s, 4 s…<br/>até 60 s"]
  D --> C
  C -->|sim| E["Envia em ordem, lotes de 500"]
  E --> F{"Resposta por evento"}
  F -->|ok ou duplicate| G(["Sai da fila"])
  F -->|400: dados ruins| H(["Separado em rechazados.jsonl"])
  O(["Ordem do WMS"]) --> P{"Já está em ordenes.json?"}
  P -->|já feita| Q(["Só é confirmada de novo"])
  P -->|ficou pela metade por reinício| R(["É recusada: verifique o equipamento<br/>antes de repeti-la"])
  P -->|nova| S["É executada"]
  S --> T(["ack ok ou motivo"])
```

**Registro.** Uma linha por ocorrência, com hora local, nível e equipamento:

```
2026-12-23 10:15:02 INFO  [BASC-RECIBO-1] Conectado con el puerto /dev/ttyUSB0.
2026-12-23 10:15:40 AVISO [IMP-ANDEN-1] No se pudo hablar con el servidor: el servidor rechazó la conexión. Los eventos se guardan en disco y se mandarán al volver la conexión.
2026-12-23 10:17:03 INFO  [IMP-ANDEN-1] Conexión con el servidor recuperada. Enviando 12 evento(s) guardados.
2026-12-23 10:17:04 INFO  [IMP-ANDEN-1] Orden print hecha (31 ms).
```

(O registro sai em espanhol: a balança se conectou, o servidor recusou a conexão e os eventos ficaram em disco, a conexão voltou e 12 eventos foram enviados, e a ordem print foi feita.)

Um erro repetido é escrito uma vez, não a cada segundo. Nunca são escritos
tokens nem senhas. Com `registro.nivel: debug` aparece cada leitura.

**Fila sem rede.** Cada evento é escrito em `cola.carpeta/<EQUIPO>.jsonl`
antes de ser enviado. Sem rede, tenta-se de novo com espera crescente (1 s, 2 s, 4 s…
até 60 s) e, assim que ela volta, tudo é enviado em ordem, em lotes de até 500.
Não há duplicatas: cada evento tem um id único e o servidor ignora ids
repetidos. Se o gateway reiniciar, o que estiver pendente é enviado ao iniciar. Os
heartbeats não são guardados (só importa o mais recente).

Se o servidor recusar um evento pelos seus dados (400), ele é separado em
`<EQUIPO>.rechazados.jsonl` com o motivo, para que não trave os demais.

**Ordens.** São executadas uma por uma e sempre confirmadas: `ok` ou o motivo
(por exemplo, "A impressora está sem etiquetas."). O log
`<EQUIPO>.ordenes.json` evita dois problemas:

- Se a confirmação não chegou ao servidor, tenta-se de novo antes de pedir mais
  ordens; se o servidor a enviar de novo, ela **não é executada outra vez**, só
  é confirmada de novo.
- Se o gateway desligou no meio de uma ordem, ao voltar **não a repete às
  cegas** (não imprime nem desvia duas vezes): recusa-a com "o gateway
  reiniciou enquanto executava esta ordem; verifique o equipamento antes de repeti-la".

## 8. Testar sem hardware: simuladores

```mermaid
flowchart LR
  A(["pnpm simular"]) --> B["Impressora, balança, leitores,<br/>RFID, MQTT e webhook simulados"]
  B --> C{"Contra qual servidor?"}
  C -->|sem opção| D["Servidor falso em memória"]
  C -->|--servidor| E["WMS local com os sete<br/>equipamentos cadastrados"]
  D --> F(["Resumo ao terminar"])
  E --> F
```

```bash
pnpm --filter @almacen/gateway simular                  # com servidor falso em memória
pnpm --filter @almacen/gateway simular -- --segundos 30 # termina sozinho
pnpm --filter @almacen/gateway simular -- --servidor http://127.0.0.1:3000   # contra o WMS local
```

Sobe uma impressora (responde `~HS` e guarda cada etiqueta em
`etiquetas-simuladas/`), uma balança, dois leitores, um leitor RFID, um broker
MQTT em memória e um equipamento webhook, mais o gateway com sete equipamentos
(`SIM-IMP-01`, `SIM-BASC-01`, `SIM-ESC-01`, `SIM-ESC-02`, `SIM-RFID-01`,
`SIM-MQTT-01`, `SIM-WEB-01`). A cada 2 segundos acontece algo (escaneamentos, pesos,
etiquetas RFID, mensagens MQTT) e o servidor falso envia ordens de impressão,
tara e desvio. No final mostra um resumo. Contra o WMS real, cadastre esses
sete equipamentos e coloque os tokens em `ALMACEN_TOKEN_SIM_IMP_01` etc.

Os simuladores estão em `apps/gateway/src/simulators/` e também são usados nos
testes. A balança simulada é exposta por TCP; para vê-la como uma porta
serial de verdade no Linux:

```bash
socat -d -d pty,raw,echo=0,link=/tmp/bascula tcp:127.0.0.1:<puerto de la báscula>
# e na configuração: ruta: /tmp/bascula
```

O servidor falso (`@almacen/device-sdk/testing`) implementa as rotas do
contrato em memória; serve para testar seu próprio equipamento sem subir o WMS.

## 9. SDK: conectar seu próprio equipamento

```mermaid
flowchart LR
  A(["connectDevice com URL e token"]) --> B["send: valida contra o contrato"]
  B --> C{"Resposta"}
  C -->|ok| D(["Feito"])
  C -->|sem rede ou 5xx| E["Tenta de novo"]
  E --> B
  C -->|rejected ou error| F(["DeviceApiError,<br/>retryable: false"])
  A --> G["onCommand: long polling"]
  G --> H(["Confirma cada ordem<br/>com ok ou motivo"])
```

`apps/device-sdk` (`@almacen/device-sdk`) é um cliente TypeScript pequeno:

```ts
import { connectDevice } from '@almacen/device-sdk';

const equipo = connectDevice({
  serverUrl: 'https://wms.mi-almacen.mx',
  deviceCode: 'BASC-01',
  token: process.env.ALMACEN_TOKEN!,   // nunca no código
});

await equipo.send({ type: 'weight', grams: 1250, stable: true }); // id, código e hora são preenchidos sozinhos

equipo.onCommand(async (orden) => {
  if (orden.type === 'tare') { /* habla con tu equipo */ return { ok: true }; }
  return { ok: false, reason: `no sé hacer ${orden.type}` };
});
```

(O comentário "habla con tu equipo" marca onde o seu código conversa com o equipamento.)

- `send` valida o evento contra o contrato antes de enviá-lo e tenta de novo se
  não houver rede (em memória; para fila em disco, use o gateway).
- `onCommand` escuta com long polling e confirma cada ordem com o que
  a sua função devolver (se ela lançar um erro, a ordem é recusada com essa mensagem).
- `DeviceClient` é a versão de baixo nível (`postEvents`, `pollCommands`,
  `ack`) com erros em espanhol (`DeviceApiError`, com `status` e `retryable`).

Exemplos que rodam:
[`examples/enviar-lecturas.ts`](../../../../apps/device-sdk/examples/enviar-lecturas.ts) e
[`examples/escuchar-ordenes.ts`](../../../../apps/device-sdk/examples/escuchar-ordenes.ts):

```bash
ALMACEN_URL=https://wms.mi-almacen.mx ALMACEN_TOKEN=xxxx \
  pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
```

## 10. Formato no fio

```mermaid
sequenceDiagram
  participant E as Seu equipamento
  participant W as WMS
  E->>W: POST /api/devices/events com Bearer token
  W-->>E: 200 com results por evento, ok, duplicate, rejected ou error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: commands, ou lista vazia após 25 s
  E->>W: POST /api/devices/commands/ID/ack
  Note over E,W: 401 ou 429 chegam como erro com code e message
```

Para quem não usa Node. Tudo é HTTPS com JSON e o token do equipamento:

| O quê | Chamada |
|---|---|
| Autenticação | Cabeçalho `Authorization: Bearer <token del equipo>` |
| Enviar eventos | `POST /api/devices/events` com `{ "events": [ … hasta 500 … ] }` → `{ "results": [ { "id", "status", "result"?, "error"? } ] }`, um por evento e na mesma ordem |
| Pedir ordens | `GET /api/devices/commands?wait=25` → `{ "commands": [ … ] }` (espera até 25 s se não houver) |
| Confirmar | `POST /api/devices/commands/<id>/ack` com `{ "ok": true }` ou `{ "ok": false, "reason": "…" }` |

Cada evento leva `id` (uuid novo; repeti-lo não duplica), `deviceCode`, `at`
(ISO 8601 com fuso) e `type` com seus campos. Os tipos e campos exatos estão
em `apps/device-contract/src/index.ts`.

Um evento que o servidor não aceita **não** faz a chamada falhar (continua sendo
200): sai com `status: "rejected"` (não cumpre o contrato, ou o token não
gerencia esse `deviceCode`: `error.code = "unknown_device"`) ou `status: "error"`
(o negócio não o aceitou, por exemplo um leitor sem operador atribuído), com
`error.code` e `error.message`. Tentar de novo não adianta: o gateway o separa em
`<carpeta de la cola>/<código>.rechazados.jsonl` e o anota no registro; o
SDK lança `DeviceApiError` com `retryable: false`. `duplicate` quer dizer
que esse `id` já tinha chegado. Os erros da chamada inteira (401, 429…)
chegam como `{ "error": { "code", "message" } }`. O que o servidor faz com
cada evento está no [manual técnico, 11.1](../tecnico/estandar.md#111-equipamentos-externos-leitores-impressoras-balanças-rfid-esteiras-voz-luzes-e-robôs).

**curl:**

```bash
curl -sS -X POST "$ALMACEN_URL/api/devices/events" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" \
  -d '{"events":[{"id":"'"$(uuidgen)"'","deviceCode":"BASC-01","at":"'"$(date -u +%FT%TZ)"'","type":"weight","grams":1250,"stable":true}]}'

curl -sS "$ALMACEN_URL/api/devices/commands?wait=25" -H "Authorization: Bearer $ALMACEN_TOKEN"

curl -sS -X POST "$ALMACEN_URL/api/devices/commands/<id>/ack" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" -d '{"ok":true}'
```

**Python** (só a biblioteca padrão):

```python
import datetime, json, os, time, urllib.request, uuid

URL = os.environ["ALMACEN_URL"]
TOKEN = os.environ["ALMACEN_TOKEN"]   # nunca no código
EQUIPO = "LUZ-01"

def llamar(metodo, ruta, cuerpo=None, espera=15):
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(URL + ruta, data=datos, method=metodo, headers={
        "Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=espera) as r:
        texto = r.read().decode()
        return json.loads(texto) if texto else {}

def evento(tipo, **campos):
    return {"id": str(uuid.uuid4()), "deviceCode": EQUIPO, "type": tipo,
            "at": datetime.datetime.now(datetime.timezone.utc).isoformat(), **campos}

llamar("POST", "/api/devices/events", {"events": [evento("heartbeat", info={"lenguaje": "python"})]})

while True:
    try:
        r = llamar("GET", "/api/devices/commands?wait=25", espera=40)
    except Exception as e:          # sem rede: esperar e tentar de novo
        print("Sin conexión:", e); time.sleep(5); continue
    for orden in r.get("commands", []):
        if orden["type"] == "light_on":
            print("Prender", orden["slot"], "con", orden["qty"])
            resultado = {"ok": True}
        else:
            resultado = {"ok": False, "reason": f"no sé hacer {orden['type']}"}
        llamar("POST", f"/api/devices/commands/{orden['id']}/ack", resultado)
```

## 11. Adicionar um adaptador

```mermaid
flowchart LR
  A(["adapters/mi-equipo.ts com<br/>defineAdapter"]) --> B["start, send, stop e check;<br/>eventos com buildEvent"]
  B --> C["Adicioná-lo a ADAPTERS<br/>em adapters/index.ts"]
  C --> D["Simulador em src/simulators<br/>e teste em apps/gateway/test"]
  D --> E(["Seção neste manual"])
```

1. Crie `apps/gateway/src/adapters/mi-equipo.ts` com
   `export default defineAdapter({ name, kinds, description, options, create, check })`.
   `zpl-tcp.ts` é um bom exemplo curto. `options` é um esquema zod (as
   chaves em espanhol, como o resto da configuração); `create(ctx)`
   devolve um objeto com `start(config, emit)`, `send(orden)` e `stop()`
   (a interface `DeviceAdapter` do contrato); `check` é opcional e é usado pelo
   `--check`.
2. Adicione-o à lista `ADAPTERS` em `apps/gateway/src/adapters/index.ts`
   (um `import` e uma linha).
3. Para eventos, use `buildEvent(ctx.deviceCode, { type: 'scan', data })` do
   SDK: preenche id e hora e valida contra o contrato. O gateway coloca sempre
   o código do equipamento, assim um adaptador não pode falar por outro.
4. Se o equipamento usar serial ou TCP, reutilize `shared/link.ts` (reconexão),
   `shared/lines.ts` (sufixos) e `shared/tcp-server.ts`.
5. Adicione um simulador em `src/simulators/` e seu teste em
   `apps/gateway/test/`, e uma seção neste manual.

## 12. Segurança

- **Tokens**: um por equipamento, só por variável de ambiente ou arquivo à parte.
  O gateway não inicia se encontrar um token escrito na configuração e
  nunca o escreve no registro. No Linux, `tokens.env` com permissões 600.
- **Criptografia**: `servidor.url` deve ser `https://`; `http://` só para o mesmo
  computador ou com `permitir_http_sin_cifrar: true` (rede fechada, sob sua
  responsabilidade).
- **Sem portas abertas para fora**: o gateway sempre chama o servidor.
  Os adaptadores que escutam (scanner-tcp e rfid-tcp em modo servidor,
  http-webhook) aceitam `ips_permitidas`; o webhook exige segredo se escutar
  na rede, e os segredos são comparados em tempo constante.
- **Um equipamento não fala por outro**: o código de equipamento de cada evento é colocado
  pelo gateway, não pelo equipamento nem pela mensagem MQTT/HTTP.
- **Rastreabilidade**: cada evento leva id, equipamento e hora; cada ordem termina em
  um ack com resultado. O registro do servidor (quem, o quê, quando,
  resultado) fica com o WMS.
- **Serviço com permissões mínimas**: usuário próprio, sem shell, só escreve
  na sua pasta (veja a unidade do systemd).
- **O que vem dos equipamentos é cortado** no registro (não pode "fingir"
  linhas nem enchê-lo).

## 13. O que está testado e o que está simulado

| O quê | Como foi testado | Falta |
|---|---|---|
| Gateway completo: eventos, ordens, ack, fila sem rede, reinícios | `apps/gateway/test/gateway.test.ts` contra o servidor falso de `@almacen/device-sdk/testing` (responde igual ao real: `results` por evento, erros `{ error: { code, message } }`) | — |
| SDK e gateway contra o **servidor real** | `apps/server/test/equipos-cable.test.ts`: o WMS escutando em uma porta com banco de testes; o SDK envia eventos e confirma ordens; o gateway com impressora e balança simuladas envia heartbeat e peso, e responde ao teste (também "sem etiquetas") | Equipamento real |
| Configuração que o assistente mostra | `apps/gateway/test/asistente.test.ts` passa cada bloco de `gateway.yaml` do assistente pela validação real do gateway | — |
| Impressora ZPL e estado ~HS | Impressora simulada (`simulators/printer.ts`) | Uma Zebra real (203/300 dpi) e uma compatível |
| Balança serial | Balança simulada por TCP (`tcp://`), formato `ST,GS` | Balança real por USB-COM e RS-232, outros formatos de marca |
| Leitores seriais e TCP | Simuladores por TCP | Leitor real em USB-COM e túnel real |
| RFID | Leitor simulado (TCP) e POST HTTP | Leitor real; não há LLRP |
| MQTT | Broker mínimo em memória (`simulators/mqtt-broker.ts`) com a biblioteca `mqtt` real | Broker real (Mosquitto/EMQX) com TLS |
| Porta serial real (`serialport`) | Só foi testado que carrega e que explica uma porta inexistente | Equipamentos reais no Linux e no Windows |
| Serviço no Linux (systemd) e no Windows (WinSW / tarefas) | Documentado, não executado nesta onda | Instalá-lo em um PC de armazém |
