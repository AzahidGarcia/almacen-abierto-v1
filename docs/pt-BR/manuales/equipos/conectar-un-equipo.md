<!-- fuente: docs/manuales/equipos/conectar-un-equipo.md 402bcea1753f -->
# Conectar um equipamento (guia para pessoas não técnicas)

[Español](../../../manuales/equipos/conectar-un-equipo.md) · [English](../../../en/manuales/equipos/conectar-un-equipo.md) · [简体中文](../../../zh-CN/manuales/equipos/conectar-un-equipo.md) · [日本語](../../../ja/manuales/equipos/conectar-un-equipo.md) · **Português** · [Deutsch](../../../de/manuales/equipos/conectar-un-equipo.md)

## Em uma tela

- **O que é:** guia para pessoas não técnicas: conectar um leitor, impressora, balança, leitor RFID, esteira, voz, luzes ou robôs com o assistente **Conectar um equipamento**, em cinco passos, e o que fazer se algo falhar.
- **Vá direto para:** [1. Antes de começar](#1-antes-de-começar) · [2. Passo 1](#2-passo-1-que-equipamento-é) · [6. Testar](#6-passo-5-testar) · [9. Se algo não funcionar](#9-o-que-fazer-se-algo-não-funcionar) · [10. Segurança](#10-segurança-com-o-que-tomar-cuidado)

Este guia explica como conectar ao armazém um leitor, uma impressora de
etiquetas, uma balança, um leitor RFID, uma esteira ou sorter, um sistema de voz,
luzes de separação ou robôs, usando o assistente **Conectar um equipamento**. Não é
preciso entender de redes: o assistente pergunta em palavras simples e, quando
você não sabe algo, tem uma opção **Não sei** que diz como descobrir.

Para a parte técnica (instalar o gateway, a API de equipamentos, escrever um
adaptador), há o [manual técnico padrão](../tecnico/estandar.md), seção
de equipamentos externos.

> As capturas deste guia estão pendentes. Cada uma está marcada assim:
> **[Captura pendente: …]**, com o que ela deve mostrar.

## Conteúdo

1. [Antes de começar](#1-antes-de-começar)
2. [Passo 1: que equipamento é](#2-passo-1-que-equipamento-é)
3. [Passo 2: como ele se conecta](#3-passo-2-como-ele-se-conecta)
4. [Passo 3: dados do equipamento](#4-passo-3-dados-do-equipamento)
5. [Passo 4: registrar e guardar o token](#5-passo-4-registrar-e-guardar-o-token)
6. [Passo 5: testar](#6-passo-5-testar)
7. [Leitor ou balança direto no coletor ou no computador](#7-leitor-ou-balança-direto-no-coletor-ou-no-computador)
8. [A tela Equipamentos](#8-a-tela-equipamentos)
9. [O que fazer se algo não funcionar](#9-o-que-fazer-se-algo-não-funcionar)
10. [Segurança: com o que tomar cuidado](#10-segurança-com-o-que-tomar-cuidado)

---

## 1. Antes de começar

O assistente completo, do começo ao fim:

```mermaid
flowchart TD
  A(["Dados → Equipamentos → Conectar um equipamento"]) --> B["Passo 1: que equipamento é"]
  B --> C["Passo 2: uma ou duas perguntas<br/>escolhem a conexão"]
  C --> D["Passo 3: nome, código e<br/>dados de conexão"]
  D --> E{"Dados completos e bem escritos?"}
  E -->|não| D
  E -->|sim| F["Passo 4: registrar; o token<br/>aparece uma vez"]
  F --> G{"Como ele se conecta?"}
  G -->|direto ao navegador| H["Passo 5: conectar e testar<br/>nesta tela"]
  G -->|com gateway| I["Colar gateway.yaml e o token<br/>no PC do gateway"]
  G -->|API de outra marca| J["Dar o token e a URL<br/>ao sistema externo"]
  I --> K["Passo 5: Testar agora"]
  J --> K
  K --> L{"Resultado"}
  L -->|Pronto| M(["Conectado"])
  L -->|ninguém buscou o teste| N["Verificar gateway, yaml e token: 9"]
  L -->|motivo do equipamento| O["Resolver: por exemplo<br/>sem etiquetas"]
  H --> M
  K -.->|Testar depois| P(["Fica registrado;<br/>é testado em Equipamentos"])
```

- Você precisa de um usuário que possa **conectar equipamentos** (o administrador já
  pode; outros perfis recebem a permissão `device.register`).
- Deixe o equipamento ligado e à mão. Se ele for de rede (impressora, leitor RFID),
  tenha à mão a **folha de configuração** dele: ali vem o endereço IP.
- Escolha o armazém correto no alto, à direita: o equipamento fica registrado
  nesse armazém.

Para abrir o assistente: **Dados → Equipamentos → Conectar um equipamento**.

**[Captura pendente: menu com Dados → Equipamentos e o botão "Conectar um equipamento" no alto, à direita]**

## 2. Passo 1: que equipamento é

Escolha o cartão com o desenho do seu equipamento e pressione **Avançar**.

| Cartão | Para que serve |
|---|---|
| Leitor ou coletor | Lê códigos de barras. |
| Impressora de etiquetas | Imprime etiquetas de caixas, paletes e endereços. |
| Balança | Pesa caixas ou produto. |
| Leitor RFID | Lê muitas etiquetas de uma vez, sem precisar vê-las. |
| Esteira ou sorter | Move caixas e as desvia para a sua faixa. |
| Separação por voz | Um headset diz o que fazer e ouve a resposta. |
| Luzes (pick ou put to light) | Uma luz mostra onde pegar ou deixar e quantas unidades. |
| Robôs de armazém | Robôs móveis (AMR ou AGV) que levam mercadoria. |
| Outro equipamento | Algo que não está na lista. |

Com teclado: **Tab** chega aos cartões, as **setas** mudam de cartão
e **Tab** de novo chega a **Avançar**.

**[Captura pendente: passo 1 com os nove cartões e "Impressora de etiquetas" escolhida]**

## 3. Passo 2: como ele se conecta

```mermaid
flowchart TD
  A(["Tipo de equipamento"]) --> B{"Qual?"}
  B -->|leitor| C{"Escreve sozinho em um campo?"}
  C -->|sim| T(["Teclado: nada a instalar"])
  C -->|não| U["USB, Bluetooth, rede ou<br/>a outro computador"]
  B -->|impressora| D{"Tem IP?"}
  D -->|sim| R(["Rede com gateway"])
  D -->|não| S(["Cabo ao PC do gateway"])
  D -->|não sei| H["Imprimir a folha de configuração"]
  H --> D
  B -->|balança| E{"USB neste computador?"}
  E -->|sim| N(["Direto ao navegador"])
  E -->|não| R
  B -->|voz| F{"No coletor?"}
  F -->|sim| P(["Minha conta → Acessibilidade"])
  F -->|não| Q(["API de outra marca"])
  B -->|robôs| G{"VDA 5050?"}
  G -->|sim| R
  G -->|não| Q
  B -->|esteira, luzes ou RFID| R
```

O assistente faz uma ou duas perguntas e, com as suas respostas, escolhe a forma de
conexão (o "protocolo"). No final, ele diz em uma frase como vai ficar, por
exemplo *Vai se conectar: Rede (endereço IP)*. Se você errou, toque em
**Trocar respostas**.

As perguntas conforme o equipamento:

| Equipamento | Ele pergunta | O que acontece com a sua resposta |
|---|---|---|
| Leitor | Ao escanear, o código aparece escrito sozinho em um campo de texto? | **Sim**: funciona como teclado, não é preciso instalar nada. **Não**: pergunta se vai por USB, Bluetooth, rede ou a outro computador. |
| Impressora | Tem endereço de rede (IP)? | **Sim**: conecta-se pela rede. **Não**: vai por cabo a um computador com o gateway. **Não sei**: diz como imprimir a folha de configuração. |
| Balança | Como ela se conecta? | **USB neste computador**: direto ao navegador. **Rede** ou **cabo a outro computador**: com gateway. |
| Leitor RFID | Tem IP? O manual dele fala em MQTT? | Rede ou MQTT com gateway. |
| Esteira ou sorter | Desvia caixas para faixas? Como fala o painel dela (CLP)? | A segunda pergunta é para o técnico da esteira: OPC UA, Modbus ou MQTT. |
| Voz | No coletor ou com um sistema de outra marca? | **No coletor**: não é preciso registrar nada (ativa-se em Minha conta → Acessibilidade). **Outra marca**: conecta-se por API. |
| Luzes | Por MQTT, Modbus ou outra? | Com gateway. |
| Robôs | O sistema deles fala VDA 5050? | **Sim**: VDA 5050 com gateway. **Não**: pela API própria deles. |

**[Captura pendente: passo 2 da impressora com a pergunta "A impressora tem endereço de rede (IP)?" e a ajuda de "Não sei" aberta]**

**[Captura pendente: passo 2 com a frase "Vai se conectar: Rede (endereço IP)" e o aviso de que é preciso o gateway]**

## 4. Passo 3: dados do equipamento

Sempre pede dois dados:

- **Nome**: para reconhecê-lo, por exemplo *Impressora da embalagem 1*.
- **Código**: curto e único, por exemplo *IMP-01*. O assistente sugere um.

E, conforme a forma de conexão, mais um ou dois:

| Conexão | O que você escreve | Exemplo |
|---|---|---|
| Rede (IP) | Endereço IP e porta | 192.168.1.50 e 9100 (as impressoras quase sempre usam 9100) |
| Cabo a outro computador | Porta e velocidade | COM3 ou /dev/ttyUSB0, 9600 |
| USB direto (balança) | Velocidade | 9600 (a mais comum) |
| MQTT ou VDA 5050 | Endereço do servidor MQTT e tópico (opcional) | mqtt://192.168.1.30:1883 |
| CLP por OPC UA | Endereço | opc.tcp://192.168.1.20:4840 |
| Sistema externo por API | Endereço do sistema (opcional) | https://flota.ejemplo.local |

Se faltar algo ou estiver mal escrito, ao pressionar **Avançar** o campo fica marcado
em vermelho, o cursor vai para o primeiro que é preciso corrigir e embaixo diz o que colocar.
Aqui não se escrevem senhas: só dados de conexão.

**[Captura pendente: passo 3 com o campo "Endereço IP" marcado em vermelho e a mensagem dele]**

## 5. Passo 4: registrar e guardar o token

Pressione **Registrar equipamento**. O armazém lhe dá o **token** do equipamento: uma
chave longa que o equipamento usa para falar com o armazém.

- **Ele aparece uma única vez.** Pressione **Copiar** e cole-o onde você vai
  entregá-lo (o gateway ou o sistema do fornecedor). O armazém só guarda uma
  impressão digital do token, não o token: ninguém pode vê-lo de novo.
- Se você o perder, não é nada grave: em **Equipamentos**, use **Trocar token** e
  coloque o novo. O anterior deixa de servir nesse momento.

O que vem a seguir depende de como ele se conecta:

- **Direto ao navegador** (leitor como teclado, leitor USB ou de anel,
  balança USB): não é preciso instalar nada. O token fica em uma lista suspensa
  caso algum dia você o conecte com gateway.
- **Com gateway** (rede, cabo a outro computador, MQTT, CLP, VDA 5050): o
  assistente mostra quatro passos curtos, prontos para copiar:
  1. Em um computador junto do equipamento ou na mesma rede, e que fique
     ligado, instale o gateway (os passos para a TI estão no
     [manual de equipamentos, seção 3](README.md#3-instalar-o-gateway-como-serviço)).
  2. Salve como `gateway.yaml` o texto que ele mostra. Ele já traz o endereço
     do armazém (`servidor.url`), o código do equipamento (`codigo`), o nome
     da variável onde vai o token (`token_env`, por exemplo
     `ALMACEN_TOKEN_IMP_01`) e o adaptador com o IP, a porta ou o cabo que você
     escreveu. **O token não vai nesse arquivo**: o gateway não inicia se o
     encontrar ali.
  3. Coloque o token que você copiou nessa variável do computador do gateway
     (o assistente mostra como no Linux e no Windows).
  4. Verifique-o com `--check` e abra-o; quando disser «conectado», volte ao
     assistente para testar.
  Um mesmo gateway pode cuidar de vários equipamentos: cada um leva seu bloco em
  `equipos:` e sua própria variável com seu token. Para esteiras e sorters com CLP
  e para robôs, o assistente avisa o que falta completar com quem programou o
  equipamento ([automação](automatizacion.md)).
- **Sistema de outra marca por API** (voz, robôs com API própria): dê ao
  fornecedor o endereço do armazém, o código e o token. Ele deve guardar o
  token como segredo, nunca em um e-mail aberto.

**[Captura pendente: passo 4 com o token, o botão Copiar, o aviso "única vez" e as instruções do gateway]**

## 6. Passo 5: testar

O assistente testa o equipamento e diz **Pronto** ou o que verificar.

| Equipamento | Como é testado |
|---|---|
| Leitor como teclado | Você escaneia um código no campo. Se foi digitado à mão ou sem Enter no final, ele avisa. |
| Leitor USB ou de anel | Você pressiona **Conectar leitor USB** ou **Buscar leitor de anel**, escolhe o equipamento na janela do navegador e escaneia algo. |
| Balança USB | Você pressiona **Conectar balança**, escolhe-a e coloca algo em cima. Aparece o peso (por exemplo, *1.250 kg*). |
| Impressora | Você pressiona **Testar agora**: o gateway pergunta à impressora seu estado (não imprime nada). Se ela tiver etiquetas, ribbon e a tampa fechada, diz **Pronto**; senão, diz o que falta (por exemplo, «sem etiquetas»). |
| Leitor, balança ou RFID com gateway | **Testar agora** verifica se ele responde e depois pede que você escaneie, pese ou aproxime uma etiqueta. Espera até um minuto. |
| Esteira, luzes, robôs, voz externa | **Testar agora** verifica se ele responde. |

O teste espera até 10 segundos a resposta do equipamento. Se o gateway não
estiver ligado, ele diz que **ninguém buscou o teste** e o que verificar.

Se você ainda não instalou o gateway, toque em **Testar depois**: o equipamento fica
registrado e você o testa mais tarde em **Equipamentos → Ver → Testar**.

**[Captura pendente: passo 5 da balança com "Pronto: a balança marca 1.250 kg"]**

**[Captura pendente: passo 5 da impressora com "Ainda não" e a lista do que verificar]**

## 7. Leitor ou balança direto no coletor ou no computador

```mermaid
flowchart LR
  A(["Galpão ou Embalagem → Conectar<br/>leitor ou balança"]) --> B{"Chrome ou Edge?"}
  B -->|não: Safari| X(["Não é possível: use o leitor<br/>em modo teclado"])
  B -->|sim| C["Escolher USB, anel ou balança<br/>na janela do navegador"]
  C --> D(["No alto: conectado ou o peso;<br/>o que é lido entra no mesmo campo"])
  D -.->|desconecta| E["Aviso na tela e ao<br/>leitor de tela"]
```

Não é preciso o assistente para conectar um leitor USB, um leitor de anel
ou uma balança à tela onde você trabalha:

1. Em **Galpão** (o coletor) ou em **Embalagem**, abra **Conectar leitor ou
   balança a esta tela**.
2. Toque em **Leitor USB**, **Leitor de anel (Bluetooth)** ou **Balança USB**
   e escolha o equipamento na janela do navegador. Para a balança, escolha antes
   a velocidade (se não souber, 9600).
3. No alto aparece o que está conectado, por exemplo *Leitor USB: conectado* ou
   *Balança: 1.250 kg (estável)*.

Coisas que convém saber:

- **Funciona no Chrome e no Edge** (computador e Android). Safari (iPhone, iPad)
  e Firefox não permitem; ali, coloque o leitor em **modo teclado** e funciona
  igual. Se o navegador não puder, a tela diz isso e oferece essa opção.
- **A permissão é lembrada.** Na próxima vez que você abrir o app nesse
  navegador, o leitor USB e a balança se reconectam sozinhos (se estiverem
  plugados). O anel Bluetooth é reconectado com o botão.
- **O leitor entra no mesmo campo** de sempre: o que ele lê aparece no
  passo do coletor como se fosse um leitor em modo teclado, com seu bipe.
- **A balança na Embalagem**: ao fechar a caixa, se você deixou vazio o campo
  **Peso da caixa**, é usado o peso da balança (só se estiver estável). O
  armazém o compara com o peso esperado e avisa se não bater. Você também
  pode tocar em **Usar peso da balança** ou digitá-lo à mão.
- Se desconectar, a tela avisa (também ao leitor de tela) e
  você pode continuar em modo teclado ou digitando o peso.

**[Captura pendente: coletor com o indicador "Balança: 1.250 kg (estável)" no alto e o painel de conexão aberto]**

**[Captura pendente: Embalagem com o campo "Peso da caixa" e o texto "A balança marca 1.250 kg"]**

## 8. A tela Equipamentos

**Dados → Equipamentos** mostra todos os equipamentos do armazém com:

- **Estado**: *conectado* (enviou sinal nos últimos 2 minutos), *sem sinal*,
  *no navegador* (conecta-se em cada coletor ou computador, não envia sinal ao
  servidor) ou *arquivado*.
- **Último sinal**: há quanto tempo se teve notícia dele.
- No alto, o resumo: quantos conectados, sem sinal e no navegador.

A lista se atualiza sozinha a cada 30 segundos. Como toda tabela do sistema,
tem busca, exportação para CSV e visões salvas.

Ao tocar em **Ver** em um equipamento, abre-se o detalhe dele:

- **Testar**: envia um teste e diz se ele respondeu e em quanto tempo, ou
  o que verificar.
- **Trocar token**: gera um novo (aparece uma única vez) e o anterior
  deixa de servir.
- **Arquivar**: pede o motivo. O equipamento deixa de ser usado, mas seu histórico é
  mantido (nada é apagado).
- **Atividade recente**: o que o equipamento enviou (escaneamentos, pesos, leituras) e
  o que foi pedido a ele (imprimir, desviar, acender luz), com o resultado.

**[Captura pendente: Equipamentos com três equipamentos (um conectado, um sem sinal, um no navegador)]**

**[Captura pendente: detalhe de uma impressora com Testar, Trocar token, Arquivar e sua atividade]**

## 9. O que fazer se algo não funcionar

```mermaid
flowchart TD
  A(["Algo não funciona"]) --> B{"O que diz?"}
  B -->|não consegue se conectar direto| C["Chrome ou Edge, ou modo teclado"]
  B -->|foi digitado à mão| D["Modo teclado com sufixo Enter"]
  B -->|a balança não envia o peso| E["Velocidade e modo contínuo"]
  B -->|ninguém buscou o teste| F["PC do gateway ligado, yaml<br/>com o código e token na sua variável"]
  B -->|motivo do equipamento| G["Ligado, mesma rede, IP correto;<br/>na impressora, o que falta"]
  C --> H(["Testar outra vez"])
  D --> H
  E --> H
  F --> H
  G --> H
```

| O que você vê | O que verificar |
|---|---|
| *Este navegador não consegue se conectar direto a equipamentos USB ou Bluetooth* | Use Chrome ou Edge, ou coloque o leitor em modo teclado. |
| *Parece que foi digitado à mão* ao testar um leitor | Que esteja em modo teclado (USB HID keyboard) e com sufixo Enter (CR). O manual do leitor traz os códigos para configurá-lo. |
| *A balança não envia o peso* | A velocidade (teste 9600 ou a do manual) e se a balança está em modo contínuo ou "impressão". |
| *Este anel não tem porta serial Bluetooth* | Pareie-o nas configurações de Bluetooth do aparelho: vai funcionar em modo teclado. |
| *Ainda não* e *ninguém buscou o teste* | Que o computador do gateway esteja ligado e o gateway aberto; que o `gateway.yaml` dele tenha o código deste equipamento e que a variável de `token_env` tenha o token dele; que o `--check` não marque FALLA. |
| *Ainda não* com um motivo do equipamento | Que o equipamento esteja ligado e na mesma rede, e que o IP seja o correto. Em uma impressora, o motivo diz o que falta (*sem etiquetas*, *cabeçote aberto*, *sem ribbon*, *em pausa*). |
| A impressora disse *Pronto*, mas as etiquetas não saem ao trabalhar | Que a impressora esteja em linguagem ZPL (quase todas as de etiquetas aceitam; em algumas é preciso mudar no menu) e que seja a impressora escolhida para essa mesa ou armazém (manual de administração, 13.3). |
| *Nenhuma leitura chegou em um minuto* | Que você escaneie, pese ou aproxime a etiqueta enquanto aparecer *Esperando a leitura…*; que o gateway esteja aberto. |
| Um equipamento aparece *sem sinal* em Equipamentos | O mesmo que acima. Se o equipamento foi retirado, arquive-o. |

Se continuar igual, peça ajuda à TI e informe o **motivo técnico** que aparece
embaixo da lista.

## 10. Segurança: com o que tomar cuidado

- **O token é como uma chave.** Quem o tiver pode enviar escaneamentos ou
  pesos em nome desse equipamento. Não o envie por chat nem por e-mail aberto; se
  achar que alguém o viu, **troque o token**.
- **Cada equipamento tem o seu.** Se um for perdido ou roubado, só esse é arquivado ou
  tem o token trocado.
- **Tudo fica registrado**: quem registrou, testou, trocou o token ou arquivou cada
  equipamento, e cada escaneamento, peso ou ordem com o resultado.
- No assistente, nunca se escrevem senhas do equipamento nem do wi-fi: só
  dados de conexão (IP, porta, velocidade).
