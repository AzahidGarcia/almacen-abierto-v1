<!-- fuente: docs/manuales/disenador.md 2f3eae2d3eef -->
# Editor de fluxos e processos

[Español](../../manuales/disenador.md) · [English](../../en/manuales/disenador.md) · [简体中文](../../zh-CN/manuales/disenador.md) · [日本語](../../ja/manuales/disenador.md) · **Português** · [Deutsch](../../de/manuales/disenador.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** manual do Editor de fluxos (`/disenador`): mudar sem programar os fluxos do coletor RF e os processos do sistema, verificá-los, salvá-los como rascunho, publicá-los e voltar a uma versão, com uma captura por função.
- **Vá direto para:** [1. Quem pode o quê](#1-quem-pode-o-quê) · [2. Coletor (RF)](#2-coletor-rf-função-por-função) · [3. Comandos compostos e textos](#3-comandos-compostos-e-textos) · [4. Processos do sistema](#4-processos-do-sistema) · [7. Para a equipe técnica](#7-para-a-equipe-técnica)

O **Editor de fluxos** (menu **Editor de fluxos**, rota `/disenador`) permite ver e
mudar, sem programar, como o sistema trabalha:

- **Coletor (RF)**: cada fluxo do terminal do operador (Receber, Separar,
  Mover, Fechar palete…) desenhado como diagrama, mais os **comandos
  compostos** (macros) e os **textos de comandos**.
- **Processos do sistema**: os processos completos do armazém (Recebimento,
  Endereçamento, Inventário rotativo, Separação e expedição, Ressuprimento, Devoluções,
  Transferências, Integrações e eventos) com suas etapas.

Toda mudança é **verificada antes de ser salva**: se algo quebraria o fluxo, a
verificação aponta isso no passo, com o motivo, e não deixa salvar. O que é salvo é
um **rascunho** que não muda nada até ser **publicado**, e cada versão
publicada pode ser **revertida**. A tela nunca executa código: o
que é salvo são dados que o servidor valida contra os comandos que já
existem.

Este manual vai função por função, com uma captura de cada uma. O detalhe do
que cada regra verifica está no
[manual de administração, 12.5](administracion/estandar.md#125-editor-de-fluxos-ver-e-mudar-os-fluxos-do-coletor)
e os hábitos para fazer mudanças sem quebrar a operação, em
[boas práticas](buenas-practicas.md).

> As capturas são da demo padrão (armazém ALI, dados inventados) no
> desktop; também estão em tablet (troque `escritorio` por `tableta` no
> endereço da imagem). O CI as tira a cada mudança
> (`apps/e2e/capturas/asistente-disenador.capturas.ts`).

**Índice:** [1. Quem pode o quê](#1-quem-pode-o-quê) ·
[2. Coletor (RF), função por função](#2-coletor-rf-função-por-função) ·
[3. Comandos compostos e textos](#3-comandos-compostos-e-textos) ·
[4. Processos do sistema](#4-processos-do-sistema) ·
[5. Com o assistente](#5-com-o-assistente) ·
[6. Boas práticas](#6-boas-práticas) ·
[7. Para a equipe técnica](#7-para-a-equipe-técnica)

---

## 1. Quem pode o quê

As permissões vêm por perfil (tela **Perfis e permissões**). Com os perfis de
fábrica:

| Perfil | O que pode | O que NÃO pode |
|---|---|---|
| **Administração** (`*`) | Ver, verificar, salvar rascunhos, publicar e reverter fluxos e processos; criar macros e textos de comandos | Publicar algo com erros; tirar um escaneamento físico sem escrever o motivo (fica na auditoria); colocar em uma macro comandos que apagam, arquivam, ajustam ou pedem aprovação; escrever código |
| **Supervisão** e **Auditoria** (`view.*`) | Ver os diagramas, as versões e a documentação de cada fluxo | Verificar, salvar, publicar ou reverter: a tela aparece para eles **somente leitura**, com o aviso de qual permissão pedir |
| **Operação do galpão**, **Pátio**, **Suporte técnico** | Nada no Editor de fluxos (não aparece no menu deles) | Usam os fluxos publicados no coletor |

Permissões do coletor: `view.flows` (ver), `flow.validate` (verificar),
`flow.edit` (salvar rascunho), `flow.publish` (publicar e reverter). Macros:
`macro.edit`, `macro.publish`, `macro.run`. Textos: `command_text.publish`.
Os processos do sistema usam seus próprios comandos `process.*`, com as mesmas
regras que os do coletor (lista completa na
[referência de permissões](../../referencia/permisos.md)).

Se várias pessoas desenham, ative a configuração
`flows.publish_requires_approval`: publicar e reverter viram uma solicitação
que outra pessoa aprova em **Aprovações**.

## 2. Coletor (RF), função por função

```mermaid
flowchart TD
  A(["Editor de fluxos → Coletor (RF)"]) --> B["Escolha um fluxo da lista"]
  B --> C["Diagrama: início, telas,<br/>comando e aviso verde"]
  C --> D["Adicione, mova, configure ou remova passos"]
  D --> E["Verificação automática<br/>(flow.validate)"]
  E --> F{"Há erros?"}
  F -->|sim| G["São apontados no passo<br/>e não deixa salvar"]
  G --> D
  F -->|não| H["Salvar rascunho<br/>(o coletor não muda)"]
  H --> I["Publicar<br/>(o coletor o usa)"]
  I --> J["Versões"]
  J -.->|algo deu errado| K(["Voltar para esta versão<br/>ou para a de fábrica"])
```

### 2.1 Lista de fluxos

Ao abrir o Editor de fluxos, a aba **Coletor (RF)** mostra à esquerda a
lista **Fluxos**: cada fluxo com seu ícone, de onde vem (**de fábrica**,
**da organização** ou **do armazém**) e sua versão publicada ou seu
rascunho. No alto, você escolhe se a mudança é para **toda a organização** ou
**só para o armazém** escolhido (o do armazém vale mais que o da
organização, e este mais que o de fábrica).

![Lista de fluxos do coletor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-flujos.png?raw=true)

### 2.2 O diagrama

Toque em um fluxo (na captura, **Mover**) para ver seu diagrama: de cima
para baixo, o início, cada tela com o que pede (escanear, número, texto,
data ou escolher), o comando que é enviado no final e o aviso verde. Embaixo de
cada tela aparece se ela pode ser pulada, se só aparece com uma condição ou se
fica em **Mais dados**. Acima do diagrama aparece **Sem problemas: o fluxo
está bem montado** ou a lista do que é preciso corrigir. O diagrama sai do
mesmo motor que roda o coletor: o que você vê é o que acontece no galpão.

![Diagrama do fluxo Mover](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-diagrama.png?raw=true)

### 2.3 Adicionar um passo

Entre dois passos há um botão **+ Adicionar passo**. O passo novo aparece com seu
formulário **Configurar o passo** aberto: você escolhe o **campo do comando** (a
lista diz quais são obrigatórios), o **texto que a pessoa vê**, o tipo,
se pode ser pulado, o valor sugerido, quando é perguntado e sua validação no
coletor. Enquanto o campo não existir no comando, a verificação o marca como
erro.

![Passo novo com seu formulário](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-agregar-paso.png?raw=true)

### 2.4 Mover passos

**↑ Subir** e **↓ Descer** mudam a ordem (também dá para arrastar o
passo). Com teclado: Tab até o botão e Enter; o foco fica no passo e
o leitor de tela anuncia sua nova posição. Na captura, "Escaneie o
endereço de origem" desceu para o passo 2.

![Passo movido com Descer](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-mover-pasos.png?raw=true)

### 2.5 A verificação aponta os conflitos

Cada mudança é verificada sozinha, com o servidor, enquanto você edita. Na captura,
**Escaneie o endereço de destino** foi removido do fluxo Mover: a verificação diz que
`inventory.move` pede `toLocationCode` e nenhum passo o captura, que esse
escaneamento era uma validação física, e deixa **Salvar rascunho** desativado. Cada
problema traz **Ir ao passo**. **Descartar alterações** deixa tudo como estava.

![Verificação com um conflito](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true)

O que ela verifica, com exemplos (campos obrigatórios, tipos, passos inalcançáveis,
escaneamentos físicos, contagem de passos, regras próprias e conflitos com outras
versões ou com Personalizar), está na tabela do
[manual de administração, 12.5](administracion/estandar.md#125-editor-de-fluxos-ver-e-mudar-os-fluxos-do-coletor).

### 2.6 Salvar rascunho

Com a verificação limpa, **Salvar rascunho** salva uma versão nova **sem
mudar o coletor**. Na captura, mudou-se só o texto do primeiro passo
de **Fechar palete**; o aviso diz **Feito.**, a lista marca o rascunho e
**Publicar rascunho v…** é ativado. Se alguém salvou outra versão enquanto você
editava, a verificação aponta isso para que uma não sobrescreva a outra.

![Rascunho salvo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-borrador.png?raw=true)

### 2.7 Publicar

**Publicar rascunho v…** faz o coletor usar essa versão e regenera sua
documentação (aba **Documentação**). Se a verificação deixou avisos, primeiro
você marca **Revisei os avisos e estou de acordo**. O título mostra **versão …
publicada** e o fluxo passa a ser **da organização** (ou do armazém).

![Fluxo publicado](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-publicar.png?raw=true)

### 2.8 Versões e reverter

A aba **Versões** lista cada versão com seu estado, nota, avisos e
data; nada é apagado. Escreva o **motivo para voltar atrás** (fica na
auditoria) e use **Voltar para esta** em uma versão antiga ou **Voltar ao de
fábrica (ou ao da organização)** para retirar a publicada.

![Versões com o motivo escrito](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-versiones.png?raw=true)

Depois de reverter, a versão publicada fica retirada e o coletor volta a
usar a de fábrica:

![Fluxo de volta ao de fábrica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-regresar.png?raw=true)

Outras abas do fluxo: **Simulação** (você escreve o que a pessoa registraria e
vê quais telas apareceriam e o que o servidor responderia, sem salvar nada) e
**Documentação** (a página do fluxo que está em uso hoje, com seu diagrama
Mermaid, para copiar para o seu manual). Para quem não é técnico, há o
**Assistente passo a passo** (qual fluxo, o que você quer fazer, os detalhes e
revisar).

## 3. Comandos compostos e textos

```mermaid
flowchart LR
  A(["Editor de fluxos → Coletor (RF)"]) --> B{"O que você quer?"}
  B -->|"Encadear comandos"| C["Comandos compostos"]
  C --> D["Código, nome, dados que pede<br/>e passos com seus campos"]
  D --> E["Verificar (macro.validate)"]
  E --> F["Salvar rascunho → Publicar → Executar<br/>(com simulação)"]
  B -->|"Mudar o nome de um comando"| G["Textos de comandos"]
  G --> H["Rótulo, descrição e ajuda"]
  H --> I["Publicar textos"]
  I -.->|"se não gostou"| J(["Voltar aos de fábrica"])
```

### 3.1 Comandos compostos (macros)

Uma macro encadeia comandos que já existem, em ordem e em uma única operação:
se um passo falhar, nada fica pela metade. Cada campo de um passo vem de um
**valor fixo**, de um **dado pedido ao executar** ou do **que um passo
anterior devolveu**. **Verificar** diz o que falta e quais permissões precisa quem
for executá-la. Na captura: `cerrar_tarima_medida`, um passo `lpn.close` com o
armazém fixo e o palete como dado; a verificação sai **Sem problemas.** e
avisa que quem for executá-la precisa de `lpn.close`.

![Macro verificada](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-macros.png?raw=true)

Não admite comandos que apagam, arquivam, ajustam ou pedem aprovação, nem os de
administração. Para lógica nova (cálculos, condições, laços) é preciso
programar: veja o [manual técnico](tecnico/estandar.md).

### 3.2 Textos de comandos

Muda o nome e a explicação de um comando no app (**rótulo**,
**descrição** e **ajuda**; só texto, sem HTML nem links). O que o
comando faz não muda. **Publicar textos** os aplica e **Voltar aos de
fábrica** os remove.

![Textos de um comando publicados](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-textos.png?raw=true)

## 4. Processos do sistema

> [!NOTE]
> **Novo na onda 8.** Esta parte descreve a aba **Processos do
> sistema** segundo seu contrato de tela (nomes da lista, regiões e
> botões). As regras exatas que cada processo verifica estão na referência
> gerada dos comandos `process.validate`, `process.save_draft`,
> `process.publish` e `process.rollback` e das consultas `view.processes` e
> `view.process_versions` ([referência](../../referencia/README.md)). Se a
> tela mudar, esta seção e suas capturas são atualizadas juntas.

A aba **Processos do sistema** (ou o endereço `/disenador?vista=procesos`)
desenha os processos completos do armazém, não só o que acontece no coletor.
Funciona igual ao coletor: verifica-se, salva-se como rascunho, publica-se
e reverte-se, com as mesmas regras e o mesmo histórico de versões.

```mermaid
flowchart TD
  A(["Editor de fluxos → Processos do sistema"]) --> B["Lista Processos:<br/>Recebimento, Endereçamento, Inventário rotativo,<br/>Separação e expedição, Ressuprimento, Devoluções,<br/>Transferências, Integrações e eventos"]
  B --> C["Diagrama do processo"]
  C --> D["Passos do processo:<br/>Adicionar passo, Subir, Descer, Remover"]
  D --> E["Verificar"]
  E --> F{"A Verificação traz problemas?"}
  F -->|sim| D
  F -->|não| G["Salvar rascunho"]
  G --> H["Publicar"]
  H -.->|algo deu errado| I(["Voltar a uma versão"])
```

### 4.1 Lista de processos

À esquerda está a lista **Processos**. Escolha um para ver seu diagrama.

![Lista de processos do sistema](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-lista.png?raw=true)

### 4.2 Diagrama de um processo

A região **Diagrama do processo** desenha as etapas em ordem. Na captura,
**Recebimento**.

![Diagrama do processo de Recebimento](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true)

### 4.3 Adicionar uma etapa

No painel **Passos do processo**, **Adicionar passo** coloca uma etapa nova;
**↑ Subir** e **↓ Descer** a reposicionam e **Remover** a elimina do rascunho.

![Etapa nova no processo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-agregar.png?raw=true)

### 4.4 Verificação

**Verificar** envia o processo ao servidor e os problemas aparecem na região
**Verificação**. Na captura, foi adicionada uma etapa sem completar e se tocou em
**Verificar**: o que é preciso corrigir aparece ali. Enquanto houver erros, não se
publica.

![Verificação de um processo com um problema](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-revision.png?raw=true)

### 4.5 Salvar, publicar e reverter

**Salvar rascunho** salva uma versão nova sem mudar nada da
operação; **Publicar** a coloca em uso; **Voltar a uma versão** volta a
uma anterior. Na captura, **Devoluções** foi publicado tal como vinha.

![Processo publicado](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-publicar.png?raw=true)

## 5. Com o assistente

O [assistente (chatbot)](chatbot.md) também desenha fluxos do coletor: no
modo **Desenhar um fluxo** você pede a mudança ("mude o fluxo move para…"),
ele a verifica com o mesmo `flow.validate` e, se não tiver erros, propõe
**salvá-la como rascunho** com um botão. **Nunca publica nem reverte**: isso
é feito aqui, em Versões. Com o modo **Testar cenários** você testa, em
testes ou desenvolvimento, se um fluxo ou uma regra nova se comportam como você espera
antes de publicá-los ([guia com capturas](chatbot.md#guia-com-capturas-cada-função-passo-a-passo)).

## 6. Boas práticas

- **Primeiro em testes.** Desenhe, simule e publique no ambiente de testes;
  os desenhos publicados viajam no pacote de configuração para a produção
  ([ambientes](ambientes.md)).
- **Uma mudança de cada vez**, com uma nota que diga por quê.
- **Comece por um armazém** e publique para a organização quando já
  tiver funcionado um turno no galpão.
- **Não remova escaneamentos físicos**, a menos que você tenha outra forma de comprovar o
  que é correto.
- **Cuide da contagem de passos**: cada tela a mais é paga em cada tarefa.
- **Nomes**: fluxos novos `x_` + o que fazem (`x_mover_a_cuarentena`),
  macros com verbo e objeto (`cerrar_tarima_medida`), textos com verbo no
  início ("Fechar palete").
- **Avise o galpão** antes de publicar uma mudança que eles veem no coletor.

O caminho completo (desenvolvimento → testes → produção, quem aprova,
janelas de mudança e a lista de verificação) está em
[boas práticas para fazer mudanças](buenas-practicas.md).

## 7. Para a equipe técnica

- Tela: `apps/web/src/pages/Disenador.tsx` (e `DisenadorComandos.tsx`
  para macros e textos).
- Servidor: `apps/server/src/modules/flow-design.ts` (verificação),
  `flows.ts` (comandos `flow.validate`, `flow.save_draft`, `flow.publish`,
  `flow.rollback`, `flow.rehearse`; consultas `view.flows`,
  `view.flow_versions`, `view.flow_doc`, `view.flow_catalog`),
  `command-designs.ts` (macros e textos). Os processos do sistema usam
  `process.*`, `view.processes` e `view.process_versions`.
- Versões: tabela `wms.design_version` (migração 260), uma linha por versão;
  `kind` diz o que é: `flow`, `macro` ou `command_text` e, desde a onda 8,
  `process` para os processos do sistema. A definição de uma versão
  nunca muda (só seu estado); publicar retira a anterior.
- O coletor roda o que foi publicado com o mesmo motor puro (`rf-engine.ts`) com
  que o diagrama é desenhado.
- Capturas deste manual: `apps/e2e/capturas/asistente-disenador.capturas.ts`
  (lista de nomes em `recorrido.ts`, `CAPTURAS_DISENADOR`). Cada tamanho
  publica um fluxo diferente e o reverte para o de fábrica ao terminar.
