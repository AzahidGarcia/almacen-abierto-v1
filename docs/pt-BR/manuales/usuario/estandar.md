<!-- fuente: docs/manuales/usuario/estandar.md 0ae44a4bb572 -->
# Manual do usuário · almacen-abierto (produto padrão)

[Español](../../../manuales/usuario/estandar.md) · [English](../../../en/manuales/usuario/estandar.md) · [简体中文](../../../zh-CN/manuales/usuario/estandar.md) · [日本語](../../../ja/manuales/usuario/estandar.md) · **Português** · [Deutsch](../../../de/manuales/usuario/estandar.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** guia do dia a dia para operar sem programar: a tela do coletor (RF), as tarefas do galpão e da supervisão, portaria e pátio, qualidade, auditoria e o que fazer em cada exceção.
- **Vá direto para:** [6. A tela do coletor (RF)](#6-como-funciona-a-tela-do-coletor-rf) · [7. Operação do galpão](#7-operação-do-galpão-tarefas-do-dia) · [8. Supervisão](#8-supervisão-tarefas-do-dia) · [12. Exceções no galpão](#12-o-que-fazer-em-cada-exceção-no-galpão) · [13. Corrigir um erro](#13-corrigir-um-erro-sem-que-ele-vire-falta) · [16. Perguntas frequentes](#16-perguntas-frequentes)

Guia para trabalhar no armazém todos os dias, explicado para quem **não
programa**. Cada tarefa vem passo a passo, com os nomes dos botões e as
mensagens como aparecem na tela, e com capturas no computador e no celular.

> [!NOTE]
> As capturas deste manual são da demo geral: o armazém **ALI ·
> Alimentos com validade** com o tema **Grafite**. Os produtos (arroz,
> atum, iogurte, queijo) e os nomes de usuário são de exemplo. No seu armazém
> mudam o nome, as cores, os produtos e algumas regras, mas os
> botões e os passos são os mesmos. Para ver como ele fica e se adapta em outros
> ramos, abra os manuais por tipo de armazém:
> [farmácia](farmacia.md) · [frigorífico](frio.md) · [moda e e-commerce](moda.md) · [autopeças](refacciones.md).

---

## Índice

1. [Como ler este manual](#1-como-ler-este-manual)
2. [Antes de começar](#2-antes-de-começar)
3. [O sistema em uma imagem](#3-o-sistema-em-uma-imagem)
4. [Mapa de telas](#4-mapa-de-telas)
5. [Perfis: quem pode fazer o quê](#5-perfis-quem-pode-fazer-o-quê)
6. [Como funciona a tela do coletor (RF)](#6-como-funciona-a-tela-do-coletor-rf)
7. [Operação do galpão: tarefas do dia](#7-operação-do-galpão-tarefas-do-dia)
8. [Supervisão: tarefas do dia](#8-supervisão-tarefas-do-dia)
9. [Portaria e pátio](#9-portaria-e-pátio)
10. [Qualidade e inspeção](#10-qualidade-e-inspeção)
11. [Auditoria](#11-auditoria)
12. [O que fazer em cada exceção no galpão](#12-o-que-fazer-em-cada-exceção-no-galpão)
13. [Corrigir um erro sem que ele vire falta](#13-corrigir-um-erro-sem-que-ele-vire-falta)
14. [Versões visuais e regras do seu armazém](#14-versões-visuais-e-regras-do-seu-armazém)
15. [Como pedir a uma IA que adapte este manual ou o sistema](#15-como-pedir-a-uma-ia-que-adapte-este-manual-ou-o-sistema)
16. [Perguntas frequentes](#16-perguntas-frequentes)
17. [Glossário](#17-glossário)

---

## 1. Como ler este manual

| Se você é… | Leia primeiro | Depois |
|---|---|---|
| Operador do galpão (recebimento, endereçamento, separação, contagem, carregamento) | [2](#2-antes-de-começar), [6](#6-como-funciona-a-tela-do-coletor-rf) e [7](#7-operação-do-galpão-tarefas-do-dia) | [12. Exceções](#12-o-que-fazer-em-cada-exceção-no-galpão) |
| Supervisor de turno | [5. Perfis](#5-perfis-quem-pode-fazer-o-quê) e [8](#8-supervisão-tarefas-do-dia) | [12](#12-o-que-fazer-em-cada-exceção-no-galpão) e [13](#13-corrigir-um-erro-sem-que-ele-vire-falta) |
| Porteiro ou manobrista | [2](#2-antes-de-começar) e [9](#9-portaria-e-pátio) | [12. Exceções](#12-o-que-fazer-em-cada-exceção-no-galpão) |
| Qualidade ou responsável técnico | [10](#10-qualidade-e-inspeção) | [farmacia.md](farmacia.md) e [frio.md](frio.md) |
| Auditor ou controller | [11](#11-auditoria) | [13. Correções](#13-corrigir-um-erro-sem-que-ele-vire-falta) |

Os avisos em destaque significam:

> [!TIP]
> Um atalho ou uma boa prática.

> [!IMPORTANT]
> Algo que é bom não deixar passar.

> [!WARNING]
> Algo que pode causar um problema de estoque, de dinheiro ou de segurança se for malfeito.

As capturas vêm em três tamanhos: computador (1366 × 860), tablet (iPad
Mini) e celular (Pixel 7). Quando uma tarefa é feita no coletor ou no
celular, você verá as duas lado a lado. Elas aparecem ao abrir o manual no GitHub; para
vê-las sem conexão, use `pnpm capturas:bajar` ([onde estão](../../README.md#onde-estão-as-capturas)).

Cada processo começa com seu **fluxograma**: as caixas são os passos,
os losangos são as perguntas, e as setas com texto ou pontilhadas são as
exceções (falta, endereço ocupado, sem rede, aprovação pendente…).
As formas ovais são o começo ou o fim.

---

## 2. Antes de começar

### 2.1 Entrar

```mermaid
flowchart TD
  A(["Abrir o endereço web do sistema"]) --> B["Usuário e senha → Entrar"]
  B --> C{"Dados corretos?"}
  C -->|não| C1["Aviso; depois de várias tentativas,<br/>o usuário fica bloqueado por um tempo"]
  C1 --> B
  B -.->|sem sinal| X["Não foi possível conectar:<br/>confira o Wi-Fi"]
  C -->|sim| D{"Sua conta tem<br/>segundo fator?"}
  D -->|sim| E["Código de 6 dígitos → Entrar"]
  D -->|não| F{"Senha temporária?"}
  E --> F
  F -->|sim| G["Trocar a senha: 2.2"]
  F -->|não| H{"Seu perfil exige segundo<br/>fator e você não tem?"}
  G --> H
  H -->|sim| I["Ativar: 2.3"]
  H -->|não| J["Conferir o armazém no topo: 2.4"]
  I --> J
  J --> K(["Menu"])
```

1. Abra no navegador o link que o administrador passou para você (Chrome,
   Edge, Safari ou o do seu coletor Android).
2. Digite seu **Usuário** e sua **Senha**.
3. Toque em **Entrar**.
4. Se a sua conta tem segundo fator, aparece o campo **Código de 6 dígitos**:
   digite o que o seu app autenticador mostra e toque em **Entrar** de novo.

| Computador | Celular |
|---|---|
| ![Tela de login no computador](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/login.png?raw=true) | ![Tela de login no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/login.png?raw=true) |

À esquerda (no computador) fica a apresentação do sistema; à
direita, o quadro **Acesse sua conta**.

> [!NOTE]
> Se aparecer **Nova instalação** em vez de **Acesse sua conta**, o sistema ainda não
> tem organização. Quem faz isso é quem instala, uma única vez; veja o manual
> de administração.

Se aparecer **Não foi possível conectar ao servidor.**, confira o sinal ou o Wi-Fi.
Se a senha estiver errada, não fique tentando várias vezes seguidas: depois
de algumas tentativas aparece *Usuário bloqueado temporariamente por tentativas
sem sucesso. Tente mais tarde.* Espere alguns minutos ou peça ajuda ao seu supervisor.

### 2.2 Trocar a senha

```mermaid
flowchart LR
  A(["Aviso: senha temporária"]) --> B["Senha atual e nova,<br/>com 10 caracteres ou mais"]
  B --> C{"Foi aceita?"}
  C -->|não| B
  C -->|sim| D(["Senha trocada; suas outras<br/>sessões são encerradas"])
```

Na primeira vez que você entra, sua senha é **temporária** e o sistema não
deixa continuar até você trocá-la. Aparece o aviso *Sua senha é temporária:
troque-a para continuar.*

1. Em **Senha atual**, digite a temporária.
2. Em **Nova senha (mínimo de 10 caracteres)**, digite a sua.
3. Toque em **Salvar**.
4. Aparece *Senha trocada. Suas outras sessões foram encerradas.* e você entra.

Para trocar depois: menu **Você → Minha conta**, quadro **Trocar senha**.

![Minha conta: idioma, alto contraste, segundo fator e senha](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/perfil.png?raw=true)

### 2.3 Segundo fator (MFA)

```mermaid
flowchart LR
  A(["Minha conta → Segundo fator → Ativar"]) --> B["Escanear o QR ou<br/>digitar a chave"]
  B --> C["Código de 6 dígitos → Confirmar"]
  C --> D{"Código correto?"}
  D -->|não, ou já mudou| C
  D -->|sim| E(["Segundo fator ativado"])
  P["Você perdeu ou trocou<br/>o celular sem transferir"] -.-> Q(["Só a Administração<br/>redefine"])
```

O segundo fator é um código que muda a cada 30 segundos no seu celular. Se
o seu perfil exige isso (por padrão, Administração), aparece *Seu perfil exige segundo
fator. Ative-o para continuar.* Mesmo que não exija, vale a pena ativar, e ele é
obrigatório para **aprovar** ações grandes (apagar, arquivar, ajustes grandes).

1. Instale um app autenticador: Google Authenticator, Microsoft
   Authenticator, Aegis ou 1Password.
2. Vá em **Minha conta → Segundo fator (MFA)** e toque em **Ativar**.
3. Escaneie o código QR com o app. Se não der, digite a chave que aparece
   abaixo do QR.
4. Digite o **Código de 6 dígitos** que o app mostra e toque em **Confirmar**.
5. Aparece *Segundo fator ativado.*

> [!WARNING]
> Se for trocar de celular, ative o segundo fator no novo **antes** de
> apagar o app do antigo. Se você perder o acesso, só a Administração pode
> redefinir.

### 2.4 Escolher o armazém

```mermaid
flowchart LR
  A(["Você entrou"]) --> B{"A quantos armazéns<br/>você tem acesso?"}
  B -->|nenhum| C(["Ainda não há armazéns ao seu alcance:<br/>peça acesso ao supervisor"])
  B -->|um| D["Já vem selecionado"]
  B -->|vários| E["Escolher na lista do topo"]
  D --> F{"É o armazém onde você está?"}
  E --> F
  F -->|não| E
  F -->|sim| G(["Escanear"])
```

No canto superior direito há uma lista com os armazéns a que você tem acesso,
por exemplo **ALI · Alimentos com validade**. Tudo o que você vê e registra é
do armazém escolhido. Se você só tem um, ele já vem selecionado.

> [!IMPORTANT]
> Antes de escanear, confira se o armazém que aparece no topo é aquele onde você
> está. Se você não tiver nenhum, aparece *Ainda não há armazéns ao seu alcance*:
> peça ao seu supervisor que libere o acesso.

Ao lado do armazém fica o **sinal**: ponto verde **Online** ou ponto vermelho
**Sem conexão**. Se houver registros salvos sem enviar, aparece uma nuvem com
o número de pendências (veja [Sem rede](#122-sem-rede-e-conflito-ao-sincronizar)).

### 2.5 Celular, tablet e coletor

O sistema é uma página web que funciona igual nos três. Não é preciso
instalar nada, mas você pode adicioná-lo à tela inicial:

- **Android (coletor ou celular)**: menu do navegador (⋮) → **Instalar app** ou
  **Adicionar à tela inicial**.
- **iPhone ou iPad**: botão compartilhar → **Adicionar à Tela de Início**.

Como ler um código:

| Com… | Faça isto |
|---|---|
| Coletor RF (Zebra, Honeywell, Urovo…) | Aponte e dispare. O coletor escreve o código e dá Enter sozinho. |
| Celular sem leitor | Toque no botão da **câmera** ao lado do campo e aponte para o código. |
| Teclado | Digite o código e pressione **Enter** ou toque em **Avançar**. |
| Coletor com tela de terminal (só texto, sem navegador) | Você entra com o mesmo usuário e senha e trabalha igual: escaneia e o coletor dá Enter sozinho. As teclas mudam (F1 ajuda, F3 voltar, F4 sair): veja [6.4](#64-coletores-com-tela-de-terminal-modo-texto). |
| Leitor USB ou de anel, balança USB | Em **Coletor (RF)**, abra **Conectar leitor ou balança a esta tela** e escolha o equipamento (Chrome ou Edge). No topo aparece *Leitor USB: conectado* ou o peso da balança. O que ele lê entra no mesmo campo, como no coletor. Passo a passo: [Conectar um equipamento](../equipos/conectar-un-equipo.md#7-leitor-ou-balança-direto-no-coletor-ou-no-computador). |

No celular, o menu fica escondido: toque nos três risquinhos (**Abrir menu**)
no canto superior esquerdo.

![Menu aberto no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/menu-celular.png?raw=true)

O idioma se muda ao entrar, no fim do menu ou em **Minha conta → Idioma**:
cada idioma aparece com o nome no próprio idioma. Ele fica guardado na sua
conta e acompanha você em qualquer aparelho: outro navegador, outro celular ou um
coletor compartilhado. Se a administração definiu o seu idioma, o seletor aparece
desativado com um aviso; peça à administração que o mude. O que as pessoas
escreveram (produtos, observações) não é traduzido.

Para o seu conforto, em **Minha conta → Acessibilidade** você pode ativar o **Alto contraste** claro ou
escuro (útil com sol forte no pátio ou em câmaras frias com a tela embaçada), aumentar a
letra, desligar ou ajustar o bipe e a vibração, fazer o coletor **ler em
voz alta** cada instrução e, se o seu navegador conseguir ouvir, **confirmar
falando** (dígito de controle do endereço ou "pronto"). Tudo isso e os atalhos
de teclado estão no [manual de acessibilidade](../accesibilidad.md).

---

## 3. O sistema em uma imagem

Tudo o que entra e sai do armazém segue o mesmo caminho. Cada seta é uma
movimentação que fica registrada e que ninguém pode apagar. "Endereço", aqui e
em todo o manual, é a posição no armazém onde a mercadoria fica.

```mermaid
flowchart LR
  subgraph Pátio
    C[Portaria: entrada do caminhão] --> P[Vaga ou doca]
  end
  P --> R[Receber na doca]
  R -->|tudo certo| A[Endereçar]
  R -->|mau estado, fora da temperatura,<br/>vencido, não pedido| RZ[Recusar na doca]
  R -->|bloqueado| Q[Quarentena e inspeção]
  Q -->|aprovado| A
  Q -->|rejeitado| DP[Avariado ou devolução ao fornecedor]
  A --> U[(Endereços<br/>reserva e separação)]
  U -->|ressuprimento| U
  U --> S[Separar]
  S --> E[Embalar em caixa ou palete]
  E --> CG[Carregar caminhão]
  CG --> EB[Expedir]
  EB --> SA[Portaria: saída com lacre]
  U -.-> CT[Inventário rotativo<br/>e inventário geral]
  CT -.->|diferença aprovada| U
  DV[Devolução do cliente RMA] --> I2[Inspecionar devolução]
  I2 -->|bom estado| U
  I2 -->|recondicionar, fornecedor,<br/>quarentena ou destruir| X[Outro destino]
```

O que é bom saber sobre esse caminho:

- **Nada se apaga.** Se alguém se engana, corrige-se com uma movimentação que
  reverte a anterior (veja a [seção 13](#13-corrigir-um-erro-sem-que-ele-vire-falta)).
- **O sistema valida no servidor**, não no coletor. Mesmo que uma tela
  deixe você digitar algo, se isso quebrar uma regra (endereço de outra temperatura,
  capacidade, lote vencido), aparece uma mensagem vermelha e nada se move.
- **O que é grande precisa de outra pessoa.** Ajustes grandes, anular um
  recebimento ou destruir mercadoria ficam *pendentes de aprovação* até que
  outra pessoa revise. Ninguém aprova o que é seu.

---

## 4. Mapa de telas

O menu é agrupado por tipo de trabalho. Você só vê o que o seu perfil pode usar.

| Grupo | Tela | Para quê |
|---|---|---|
| Galpão | **Coletor (RF)** | Todas as tarefas com leitor: receber, endereçar, separar, contar, mover, paletes, carga, pátio, devoluções. |
| Galpão | **Tarefas** | Trabalho pendente e com quem está. |
| Galpão | **Embalagem** | Embalar pedidos separados escaneando cada unidade. |
| Operação | **Recebimento** | Painel das docas: recebimentos abertos, divergências, inspeções e endereçamentos a liberar. |
| Operação | **Estoque** | Saldos por endereço, item, lote e status; busca "O que é este código?". |
| Operação | **Contêineres** | Paletes, caixas e totes (LPN): árvore, histórico e calculadora de palete. |
| Operação | **Contagens e controle** | Contagens, diferenças a aprovar, acurácia, bloqueios, transferências e ressuprimento. |
| Operação | **Pedidos** | Pedidos de saída: alocar, planejar onda rápida, expedir. |
| Operação | **Ondas** | Planejar, revisar e liberar ondas de separação; modelos. |
| Operação | **Docas** | Agendamentos de carga e descarga. |
| Operação | **Cargas** | Montar caminhões por paradas, fechar com lacre e expedir. |
| Operação | **Pátio** | Carretas entre a portaria e as docas. |
| Operação | **Devoluções** | RMA de clientes, inspeção, devoluções ao fornecedor e destruições. |
| Operação | **Serviços VAS** | Etiquetagem, presente, montagem leve e kits. |
| Operação | **Aprovações** | O que outra pessoa pediu e espera o seu ok. |
| Análise | **Indicadores**, **Cobrança 3PL**, **Mão de obra**, **Assistente** | Medir, cobrar, tempos e perguntas em linguagem natural. |
| Dados | **Migração**, **Integrações** | Carregar arquivos e ver mensagens de outros sistemas. |
| Administração | **Endereços**, **Regras de armazenagem**, **Regras próprias**, **Configurações**, **Personalizar**, **Auditoria**, **Relatórios personalizados**, **Perfis e permissões**, **Campos personalizados**, **Segurança**, **Comandos** | Configurar e revisar (o manual de administração explica). |
| Você | **Não enviados**, **Minha conta** | O que foi registrado sem rede e a sua conta. |

### 4.1 Visões personalizadas das tabelas

```mermaid
flowchart TD
  A(["Você entra em uma tabela"]) --> B{"Você tem uma visão<br/>inicial sua?"}
  B -->|sim| V1["Abre a sua visão"]
  B -->|não| C{"O seu perfil tem uma<br/>visão inicial?"}
  C -->|sim| V2["Abre a do perfil"]
  C -->|não| V3["Abre no formato padrão"]
  V1 --> D["Colunas, filtros e ordem"]
  V2 --> D
  V3 --> D
  D --> E{"De quem é a visão?"}
  E -->|sua| F(["Salvar alterações"])
  E -->|do perfil ou nenhuma| G(["Salvar como…: fica uma cópia sua"])
```

Quase todas as tabelas no computador (estoque, tarefas, pedidos, ondas,
recebimentos…) têm no topo uma barra **Visão**. Com ela você arruma a tabela do seu
jeito e salva com um nome para não repetir isso todo dia:

| Botão | O que faz |
|---|---|
| **Visão** (lista) | Alterna entre *Formato padrão*, **Minhas visões** e as visões **Do perfil** que a administração preparou. A que diz *(ao entrar)* é a que abre sozinha. |
| **Colunas** | Marque quais colunas ver e mude a ordem com ↑ e ↓. |
| **Filtros** | Abre uma linha de filtros abaixo dos títulos: digite parte do valor (por exemplo, `A-` em endereço). |
| Clique em um título | Ordena por essa coluna; outro clique inverte a ordem. |
| **Salvar como…** | Salva o que você vê (colunas, ordem, filtros e busca) com um nome. Marque *Abrir sempre com esta visão* se quiser que ela seja a inicial. |
| **Salvar alterações** | Aparece quando você mudou algo em uma visão sua. *Descartar alterações* volta para como ela estava salva. |
| **Abrir sempre com esta** / **Remover como inicial** | Escolhe qual visão abre ao entrar nessa tabela. Se você escolher uma do perfil, uma cópia sua é salva. |
| **Arquivar** | Tira uma visão sua da lista. Ela não é apagada: fica na auditoria. |

Ao entrar em uma tabela, abre, nesta ordem: **a sua visão inicial**; se você não
tiver, **a inicial do seu perfil**; se também não houver, a tabela no **formato padrão**. As
visões do perfil você não pode alterar (são da administração), mas pode
salvá-las com o seu nome e modificá-las como quiser.

> [!NOTE]
> Suas visões ficam salvas no servidor: elas acompanham você em qualquer computador ou
> tablet em que entrar com o seu usuário. Ninguém mais as vê. **Exportar CSV**
> exporta as linhas que sobraram depois dos seus filtros.

---

## 5. Perfis: quem pode fazer o quê

O sistema traz estes perfis de acesso. A Administração pode copiá-los e ajustá-los em
**Perfis e permissões** (por exemplo, criar um perfil "Qualidade").

| Perfil | Para quem | O principal |
|---|---|---|
| **Operação do galpão** | Recebedores, operadores de empilhadeira, separadores, embaladores, carregadores | Tela Coletor (RF), Embalagem, ver estoque e tarefas, corrigir seus próprios erros recentes. |
| **Supervisão** | Supervisores de turno, líderes de recebimento e expedição | Tudo o que é operacional e mais aprovar, liberar, ajustar, planejar ondas e cargas, inspecionar e bloquear. |
| **Pátio (portaria e manobrista)** | Portaria e motorista do cavalo mecânico de pátio | Entradas, saídas, lacres e movimentações de carretas. |
| **Qualidade** (não vem de fábrica) | Qualidade ou responsável técnico | Dar o parecer das inspeções, bloquear e liberar lotes. Hoje se usa Supervisão ou um perfil próprio. |
| **Auditoria (somente leitura)** | Auditor interno ou externo, controladoria | Ver tudo, verificar o log, rodar relatórios. Não muda nada. |
| **Administração** | Quem configura | Tudo, inclusive configurações, perfis e segurança. |

### Quem pode fazer o quê?

| Ação | Galpão | Supervisão | Pátio | Auditoria |
|---|:-:|:-:|:-:|:-:|
| Receber, recusar na doca, item desconhecido | ✓ | ✓ | | |
| Endereçar, separar, contar, mover, ressuprir | ✓ | ✓ | | |
| Informar falta, endereço vazio, avariado, separar de outro endereço | ✓ | ✓ | | |
| Montar, fechar, mover e desmontar paletes | ✓ | ✓ | | |
| Embalar e carregar caminhão | ✓ | ✓ | | |
| Corrigir a **sua própria** movimentação dentro do prazo | ✓ | ✓ | | |
| Corrigir a de outra pessoa, uma antiga ou uma grande | pede aprovação | pede aprovação | | |
| Dar o parecer das inspeções, bloquear e liberar | | ✓ | | |
| Planejar e liberar ondas, alocar pedidos, expedir | | ✓ | | |
| Criar e fechar cargas, colocar lacre | | ✓ | | |
| Aprovar o que outra pessoa pediu | | ✓ | | |
| Portaria: entrada, saída, lacre; mover carreta | | ✓ | ✓ | |
| Liberar uma carreta retida, pedir movimentações de pátio | | ✓ | | |
| Ver a auditoria, verificar a cadeia, relatórios | | ✓ | | ✓ |

> [!IMPORTANT]
> **Ninguém aprova o que é seu.** Se você pede algo que precisa de aprovação, quem
> aprova tem que ser outra pessoa. E, para aprovar algo grande (destrutivo), é preciso
> ter entrado com segundo fator.

> [!NOTE]
> O seu alcance também pode estar limitado por **armazém** e por **depositante**, o dono
> do estoque (em um 3PL, um operador pode ver só a mercadoria de certos
> clientes). Se você não vê algo que esperava, provavelmente está fora do seu alcance.

---

## 6. Como funciona a tela do coletor (RF)

```mermaid
flowchart TD
  A(["Tocar em um cartão no Coletor RF"]) --> T{"É um fluxo com tarefas?"}
  T -->|sim| L["Lista: tocar em uma tarefa,<br/>que fica no seu nome"]
  T -->|não| P
  L --> P["Passo: escanear ou digitar → Enter"]
  P --> V{"Confere com o esperado?"}
  V -->|não| R["Aviso: escaneie de novo ou<br/>releia o mesmo código para seguir"]
  R --> P
  V -->|sim| M{"Faltam passos?"}
  M -->|sim| P
  M -->|não| S{"O comando é enviado"}
  S -->|deu certo| OK["Aviso verde: o que foi feito"]
  S -->|uma regra impede| NO["Aviso vermelho com o motivo:<br/>nada foi movido"]
  S -->|sem rede| Q["Fica em Não enviados e é<br/>enviado quando o sinal volta: 12.2"]
  S -->|pede aprovação| AP["Aguarda em Aprovações"]
  NO --> P
  OK --> N{"Há outra tarefa na sua rota?"}
  N -->|sim| P
  N -->|não| L
```

Entre em **Coletor (RF)**. Você verá um cartão para cada tarefa que o seu perfil pode fazer.

| Computador | Celular |
|---|---|
| ![Menu do coletor com os cartões de cada fluxo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-menu.png?raw=true) | ![Menu do coletor no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true) |

Todas as telas do coletor funcionam do mesmo jeito:

1. **Uma coisa de cada vez.** O topo diz o que informar (por exemplo, *Escaneie o
   endereço*). Escaneie ou digite e pressione **Enter** ou **Avançar**.
2. A **barra de progresso** abaixo do título mostra em que passo você está.
3. Quando o passo tem um valor esperado (o endereço da tarefa, o
   item), ele aparece **em letra grande** abaixo da pergunta para você
   encontrar.
4. **Voltar** retorna à tela anterior. **Pular** só funciona em passos
   opcionais; nos obrigatórios fica desativado.
5. Ao terminar, aparece um aviso verde que **diz o que foi feito**, por exemplo
   *Movidas 12 un. de TOR-001 de A-01-01 para B-02-03.* ou *Separadas 6 de
   TOR-001 de A-01-01.*, e a tela fica pronta para o próximo.
6. Se algo não for possível, aparece um aviso vermelho com o motivo em palavras claras.
   Nada foi movido: corrija e informe de novo.
7. O botão **Voltar** no canto superior direito tira você do fluxo (se você estava
   com uma tarefa, ele a solta para que outra pessoa possa pegar).

Os fluxos com **tarefas** (Endereçar, Separar, Contar, Ressuprir, Mover
carreta) mostram primeiro uma lista: cada linha diz de onde, para onde,
qual item e quantas unidades. Toque em uma para pegar; ela fica no seu nome.
**Ao concluir uma tarefa, a próxima da sua rota é atribuída sozinha**: você não volta para
a lista. Se quiser outra, toque em **Voltar** (no topo) para soltá-la e escolher.

![Lista de tarefas de separação](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-surtir.png?raw=true)

### 6.1 Menos telas: o coletor só pergunta o que se aplica

Cada tela a mais são segundos por linha e, em um turno, são horas. Por isso
o coletor pula o que não faz falta, **sem tirar validações**: o
servidor confere tudo do mesmo jeito ao receber o comando.

| Atalho | O que você vê no galpão |
|---|---|
| **Só o que se aplica ao item** | Ao escanear o item, o coletor pergunta ao servidor o que ele controla. Lote, validade, série, peso real e temperatura **só aparecem se aquele item tiver isso**. Na separação, o lote só é pedido se a tarefa traz um lote atribuído. Sem rede não dá para saber, e então ele pergunta tudo. |
| **Quantidade sugerida** | Ao receber com ASN, a quantidade proposta é **o que falta daquele item no ASN** (e o lote, se o ASN trouxer): basta pressionar Enter. Nas tarefas, a quantidade é a da tarefa. |
| **Quantidade 1 sem perguntar** | Se a tarefa pede 1 unidade, basta escanear o item. |
| **Endereçamento sem quantidade** | Ao endereçar, a quantidade é a da tarefa e não é perguntada; para endereçar só uma parte, toque em **Mais dados** antes de escanear o endereço. |
| **Mais dados** | Os dados de exceção (unidades avariadas, outra unidade de medida, palete, observações, status) não atrapalham mais em cada linha: toque em **Mais dados** e eles aparecem. |
| **Motivo só se você mudou** | O motivo de *não é o endereço sugerido* só é pedido se você realmente escaneou outro. |
| **Uma única opção** | Se um passo de escolha só tem uma resposta possível, ele se responde sozinho (menos as confirmações, como *Confirma que você pegou a mais?*). |
| **Código de barras do item** | Na separação, se você escanear o código de barras da unidade do item em vez do SKU, ele é aceito de primeira. Se for o código de uma **caixa**, o coletor avisa (para não separar 12 em vez de 1). |
| **Próxima tarefa sozinha** | Ao concluir uma tarefa, a próxima da rota já fica com você. |

O seu armazém pode desligar ou ligar cada atalho (o manual de
administração explica, na configuração **Atalhos do coletor RF**). Se o seu coletor perguntar
algo que este manual diz que é pulado, é por isso.

### 6.2 Etiquetas GS1-128 do fornecedor: uma leitura, vários dados

```mermaid
flowchart LR
  A(["Escanear a etiqueta GS1-128"]) --> B{"Onde você a escaneou?"}
  B -->|onde pede o item| C["Preenche item, lote, validade,<br/>série e quantidade"]
  B -->|onde pede o palete| D["Usa o SSCC como LPN"]
  C --> E["Pula essas telas"]
  E --> F{"A quantidade é de caixas?"}
  F -->|sim| G["Multiplica pelas<br/>unidades da caixa"]
  F -->|não| H(["O fluxo continua"])
  G --> H
  D --> H
```

Muitas caixas e paletes de fornecedor trazem uma etiqueta GS1-128 com vários
dados em um só código: item (GTIN), lote, validade, série e quantidade.
Se você escanear essa etiqueta onde o coletor pede o item, ele **preenche tudo de uma
vez** e pula essas telas. Onde pede o palete (LPN), ele usa o SSCC da
etiqueta. Funciona com o coletor em modo GS1 (envia o separador entre os
dados) ou com o texto como está impresso, com parênteses:
`(01)07501234567890(10)L-77(17)270131(37)24`.

> [!NOTE]
> A quantidade da etiqueta vai **na unidade do código escaneado**: se o
> GTIN é o de uma caixa de 12 e a etiqueta diz 2, são 24 unidades.

### 6.3 Telas, leituras e toques de tecla por fluxo (antes e agora)

A tabela compara cada fluxo antes dos atalhos e com os atalhos que o
sistema traz de fábrica. **Toques** conta Enter, Pular, botões e cada dígito
digitado; uma leitura não conta como toque. Nos fluxos com tarefas, *agora* já
inclui que a tarefa chega sozinha (menos o caso *Primeira tarefa do turno*). A
tabela é calculada pelo sistema com o mesmo motor que o coletor usa
(`pnpm docs:generate`), e um teste automático confere que nenhum fluxo cresça
sem querer.

<!-- rf-pasos:inicio -->
| Fluxo | Caso | Antes: telas / leituras / toques | Agora | Economia de telas |
|---|---|---|---|---|
| Receber | Abrir recebimento com ASN (uma vez por caminhão) | 3 / 2 / 1 | 2 / 2 / 0 | −1 |
| Receber | Linha sem lote, quantidade do ASN | 11 / 1 / 10 | 2 / 1 / 1 | −9 |
| Receber | Linha com lote e validade | 11 / 2 / 17 | 4 / 2 / 10 | −7 |
| Receber | Etiqueta GS1-128 (item, lote, validade e quantidade) | 11 / 2 / 17 | 1 / 1 / 0 | −10 |
| Receber | Quantidade parcial (chegaram menos) | 11 / 1 / 12 | 2 / 1 / 3 | −9 |
| Receber | Chegaram unidades avariadas | 11 / 1 / 12 | 6 / 1 / 7 | −5 |
| Receber palete | Palete do ASN | 2 / 1 / 1 | 2 / 1 / 1 | = |
| Endereçar | No endereço sugerido | 4 / 1 / 3 | 1 / 1 / 0 | −3 |
| Endereçar | Endereço ocupado (pede outro e escaneia) | 4 / 1 / 4 | 1 / 1 / 1 | −3 |
| Endereçar | Outro endereço que não é o sugerido | 4 / 2 / 7 | 2 / 2 / 5 | −2 |
| Endereçar | Quantidade parcial | 4 / 1 / 5 | 2 / 1 / 3 | −2 |
| Endereçar palete | Palete completo | 3 / 2 / 1 | 3 / 2 / 1 | = |
| Separar | 1 unidade | 6 / 2 / 4 | 2 / 2 / 0 | −4 |
| Separar | 6 unidades (quantidade sugerida) | 6 / 2 / 4 | 3 / 2 / 1 | −3 |
| Separar | Com lote atribuído | 6 / 3 / 3 | 4 / 3 / 1 | −2 |
| Separar | Lote diferente do atribuído | 6 / 4 / 3 | 4 / 4 / 1 | −2 |
| Separar | Quantidade parcial | 6 / 2 / 5 | 3 / 2 / 2 | −3 |
| Separar | Falta (botão e unidades encontradas) | 2 / 1 / 4 | 1 / 1 / 3 | −1 |
| Separar | Primeira tarefa do turno (da lista) | 6 / 2 / 4 | 4 / 2 / 2 | −2 |
| Separar no carrinho | No contêiner do pedido | 6 / 3 / 3 | 3 / 3 / 0 | −3 |
| Ressuprir | Ressuprimento | 2 / 1 / 1 | 1 / 1 / 0 | −1 |
| Ressuprir | Origem sem saldo | 2 / 0 / 4 | 1 / 0 / 3 | −1 |
| Contar | Linha sem lote | 4 / 1 / 6 | 2 / 1 / 4 | −2 |
| Contar | Linha com lote | 4 / 2 / 5 | 3 / 2 / 4 | −1 |
| Mover | Item sem lote | 5 / 3 / 4 | 4 / 3 / 3 | −1 |
| Mover | Item com lote | 5 / 4 / 3 | 5 / 4 / 3 | = |
| Mover | Etiqueta GS1-128 (item, lote e quantidade) | 5 / 4 / 3 | 3 / 3 / 0 | −2 |
| Mover palete completo | Palete completo | 2 / 2 / 0 | 2 / 2 / 0 | = |
| Montar palete | Adicionar item sem lote | 7 / 2 / 9 | 5 / 2 / 7 | −2 |
| Fechar palete | Fechar sem medir | 3 / 1 / 2 | 1 / 1 / 0 | −2 |
| Carregar caminhão | Abrir carga (uma vez por caminhão) | 2 / 2 / 0 | 2 / 2 / 0 | = |
| Carregar caminhão | Carregar cada caixa ou palete | 1 / 1 / 0 | 1 / 1 / 0 | = |
| Receber transferência | Linha sem lote | 5 / 2 / 8 | 3 / 2 / 1 | −2 |
| Receber devolução | Devolução em bom estado | 7 / 1 / 6 | 3 / 1 / 2 | −4 |
| Inspecionar devolução | Volta a ficar disponível | 8 / 3 / 5 | 5 / 3 / 2 | −3 |
| Inspecionar devolução | Para quarentena | 8 / 2 / 6 | 4 / 2 / 2 | −4 |
| Inspecionar | Aprovada | 6 / 1 / 5 | 2 / 1 / 1 | −4 |
| Inspecionar | Parcial | 6 / 1 / 7 | 5 / 1 / 6 | −1 |
| Mover carreta | Para o destino da tarefa | 5 / 3 / 2 | 3 / 3 / 0 | −2 |
| Levar componentes | Componente sem lote | 5 / 3 / 4 | 4 / 3 / 3 | −1 |

Soma de telas e toques de todos os casos: antes 415, agora 194 (53% a menos). As leituras não diminuem: cada leitura é uma validação física.
<!-- rf-pasos:fin -->

Boas práticas que o coletor segue: uma leitura por passo; não digitar o que
dá para escanear; valores sugeridos (quantidade, endereço) que se aceitam com
Enter; não pedir confirmação quando a leitura já validou; e um só toque (ou
nenhum) para a próxima tarefa.

> [!TIP]
> Sua empresa pode mudar a ordem dos passos, os textos, definir valores
> padrão ou ocultar passos opcionais (em **Personalizar → Telas RF**).
> O que nunca dá é pular um dado obrigatório sem valor padrão.
> Se a sua tela estiver um pouco diferente da que aparece neste manual, é por isso.

> [!NOTE]
> Algumas telas podem exigir **escanear** e não digitar. Se você digitar
> à mão, aparece *Aqui é preciso escanear, não digitar.* Um coletor escreve em
> milésimos de segundo e uma pessoa não: assim se evita digitar códigos de memória.

### 6.4 Coletores com tela de terminal (modo texto)

Alguns coletores, principalmente os robustos ou os de modelos antigos, não
abrem um navegador: mostram uma tela de **só texto**, como um
terminal (por exemplo, 20 colunas por 16 linhas, ou 16×8). O sistema
também funciona ali, com **os mesmos fluxos, os mesmos passos e as mesmas
validações** do navegador. Se a sua empresa mudou um fluxo com o
Editor de fluxos, a mudança também aparece na tela de texto.

```mermaid
flowchart TD
  A(["Ligar o coletor"]) --> U["Usuário e senha<br/>(os mesmos do navegador)"]
  U --> M["Menu: número do fluxo + Enter"]
  M --> T{"Fluxo com tarefas?"}
  T -->|sim| L["Lista: número da tarefa + Enter"]
  T -->|não| P
  L --> P["Passo: escanear (o Enter sai sozinho)<br/>ou digitar e Enter"]
  P --> V{"Faltam passos?"}
  V -->|sim| P
  V -->|não| C["O comando é enviado:<br/>a mensagem diz o que foi feito"]
  C --> P
  P -->|F4| M
  M -->|F4| X(["Sessão encerrada"])
```

É assim que o fluxo Mover aparece em uma tela de 20×16, logo depois de enviar uma
movimentação (a tela já está pronta para a próxima):

```text
MOVER            1/4
Escanea la ubicacion
origen







Movidas 12 pzas de
TOR-001 de
A-01-01-01 a
B-02-03-01.
>
F1 Ayuda F3 Atras
```

E assim em uma de 16×8, quando se escaneia um endereço diferente do da
tarefa (a mensagem é cortada com `~` se não couber):

```text
SURTIR       1/2
Escanea la     >
* Leiste
A-01-01-02, no
coincide.
Escanea otra ve~
>
F1 Ayuda F3 Atr
```

- No topo fica o **fluxo** e, à direita, **em que passo você está** (1 de 4).
- Abaixo, **o que informar**. Se a tarefa espera um valor (o endereço da
  tarefa), ele aparece com uma seta: `-> A-01-01-01`.
- Acima da linha de digitação aparece a **mensagem**: o que foi feito, ou o motivo
  se algo não foi possível (começa com `!` e o coletor apita; um aviso começa com
  `*`). Se a mensagem for longa, termina com `~`.
- A linha que começa com `>` é o que você está digitando. Se já trouxer um valor
  (a quantidade da tarefa), **Enter o aceita** e a primeira tecla o
  substitui.
- Embaixo, as **teclas** que funcionam nessa tela.
- Os acentos, o ç e o ñ não aparecem (*endereco*, *nao*): as telas
  de terminal antigas não os entendem. Sua empresa pode ligá-los se o
  coletor conseguir mostrá-los.

**Teclas.** Se o seu coletor não tem teclas de função, use as combinações
com Ctrl. Sua empresa pode mudá-las; a tecla **F1** sempre mostra as que
estão valendo.

| Tecla | Ctrl | O que faz |
|---|---|---|
| Enter | | Aceita o que foi informado (o leitor dá Enter sozinho). Em um passo opcional vazio, pula. |
| Apagar | | Apaga a última letra (ou o valor proposto inteiro). |
| F1 | Ctrl-A | Ajuda: mostra todas as teclas. Qualquer tecla volta. |
| F2 | Ctrl-N | Pular um passo opcional. |
| F3 | Ctrl-B | Voltar: retorna ao passo anterior sem perder o que foi informado. No primeiro passo, sai do fluxo. |
| F4 | Ctrl-E | Sair: do passo para a lista de tarefas (solta a tarefa), da lista para o menu, do menu encerra a sua sessão. |
| F5 | Ctrl-D | **Mais dados**: mostra os passos de exceção (avaria, unidade, palete, observações) nesta linha. |
| F6 | Ctrl-O | **Exceções** da tarefa: informar falta, endereço cheio, deixar pela metade, origem sem saldo. |
| F7 | Ctrl-G | **Idioma** do coletor: na entrada, na lista de armazéns e no menu. Fica guardado na sua conta: na próxima vez que você entrar, neste ou em outro coletor, ele aparece no seu idioma. Se a administração definiu o seu idioma, ele avisa e não o muda. |
| F9 | Ctrl-T | **Concluir**: envia a contagem com suas linhas, ou fecha o recebimento. |
| | Ctrl-X | Cancelar: apaga o que foi digitado. Se não havia nada, cancela a linha (nada é enviado). |
| | Ctrl-L | Redesenha a tela se ela ficar estranha. |

**Menus e listas.** O menu e as listas de tarefas são numerados: digite o
número e Enter. Se não couberem, o canto superior direito diz a página (`1/3`) e
**Enter sem número** passa para a próxima. Na última página, Enter lê a
lista de novo (é assim que aparece um fluxo novo ou uma tarefa recém-liberada).

**Se o sinal cair.** Não tem problema: a tela em que você estava, com o que
já informou, fica salva por um tempo (30 minutos de fábrica). Conecte de novo,
entre com o seu usuário e aparece *Sessão retomada de onde você parou*. Se o sinal
caiu justo quando você enviava algo, aparece *Sem conexão… Enter tenta de novo (não
duplica)*: pressione Enter. O sistema reconhece que é o mesmo envio e **não o
aplica duas vezes**.

**Outras coisas que é bom saber:**

- Se você não tocar em nenhuma tecla por um tempo (10 minutos de fábrica), a conexão é
  encerrada. Sua tarefa fica salva como se o sinal tivesse caído.
- Se você entrar com o seu usuário em outro coletor, o primeiro é encerrado com o aviso
  *Você entrou por outro terminal* e você continua no novo de onde estava.
- A senha nunca aparece: saem asteriscos.
- Depois de várias tentativas erradas, o coletor deixa de aceitar senhas
  por um tempo. Avise o seu supervisor.
- Se um passo exige escanear e você digita à mão, aparece *Aqui é preciso escanear, não
  digitar* (igual ao navegador).

---

## 7. Operação do galpão: tarefas do dia

### 7.1 Receber mercadoria

```mermaid
flowchart TD
  A(["Receber"]) --> B["Escanear a doca"]
  B --> C{"Tem aviso ASN?"}
  C -->|sim| D["Escanear o ASN"]
  C -->|não| E{"Tem ordem de compra?"}
  E -->|sim| F["Escanear a ordem"]
  E -->|não| G["Recebimento às cegas"]
  D --> H["Escanear item ou GS1-128"]
  F --> H
  G --> H
  H --> I{"O código existe?"}
  I -->|não| X1["Item desconhecido: 7.3"]
  I -->|sim| J["Quantidade e só o que se aplica:<br/>lote, validade, série,<br/>temperatura, peso"]
  J --> K{"O sistema aceita?"}
  K -->|sim| L["Aviso verde: recebido"]
  K -->|vencido ou fora<br/>da temperatura| X2["Não entra: Recusar na doca, 7.2"]
  K -->|validade curta| X3["Rejeita, bloqueia ou pede<br/>aprovação, conforme o seu armazém"]
  K -->|a mais ou não estava<br/>no ASN| X4["Pendente de aprovação<br/>ou conforme o seu armazém"]
  K -->|série repetida| X5["Não receba: avise"]
  L --> M{"Mais itens?"}
  X3 --> M
  X4 --> M
  M -->|sim| H
  M -->|não| N["Fechar recebimento"]
  N --> O(["Faltas e sobras ficam<br/>anotadas para o supervisor"])
```

Use quando chega um caminhão com mercadoria de um fornecedor.

1. Em **Coletor (RF)**, toque em **Receber**.
2. *Escaneie a doca*: escaneie a etiqueta da doca onde está o caminhão
   (na demo, `DOCK-01`).
3. *Aviso de chegada (ASN), se houver*: escaneie o número do aviso que o
   motorista traz. Se não houver, toque em **Pular**.
4. *Ordem de compra, se não houver ASN*: só aparece se você não escaneou um aviso.
   Escaneie a ordem ou toque em **Pular** (se não há nem aviso nem ordem, é um
   **recebimento às cegas**).
5. Para cada item (o coletor só pergunta o que aquele item controla):
   1. *Escaneie o item* (código de barras da unidade ou da caixa). Se a
      caixa traz etiqueta **GS1-128** do fornecedor, escaneie essa: ela preenche item,
      lote, validade e quantidade em uma leitura e pula essas telas
      ([seção 6.2](#62-etiquetas-gs1-128-do-fornecedor-uma-leitura-vários-dados)).
   2. *Quantidade*: vem **o que falta daquele item no aviso**; pressione
      Enter se chegou tudo ou digite quantas você está recebendo. Sem aviso, vem 1.
   3. *Lote* e *Validade*: só se o item tem esse controle (o atum e o
      arroz da demo têm). Se o aviso traz o lote, ele já vem preenchido.
   4. *Número de série*: só itens com número de série (uma unidade por leitura).
   5. *Temperatura °C*: só em refrigerados ou onde o seu armazém pede (o
      iogurte e o queijo da demo).
   6. *Peso real (kg)*: só itens de peso variável (carne, queijo por peça).
   7. **Mais dados** (botão): toque antes de concluir a linha se você contou em
      **caixas** (*Unidade de medida*, por exemplo `CJA`), se vai em um **palete
      etiquetado** (*LPN*) ou se alguma unidade veio **avariada** (*Quantas vieram
      avariadas* e, se você informou alguma, *Motivo da avaria*: batida, molhado,
      aberto, amassado, outro).
6. Aparece um aviso verde que diz o que foi recebido (por exemplo, *Recebidas 24 de
   ALI-ATUN lote L-77.*) e a tela volta para *Escaneie o item*.
7. Ao terminar o caminhão, toque em **Fechar recebimento**. O sistema compara com o
   aviso e deixa anotadas as diferenças (faltas e sobras) para o supervisor.

| Computador | Celular |
|---|---|
| ![Receber: primeiro passo, escanear a doca](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-recibir.png?raw=true) | ![Receber no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-recibir.png?raw=true) |

O que pode acontecer ao receber e o que fazer:

| Mensagem (resumo) | O que significa | O que você faz |
|---|---|---|
| *ALI-YOG-1L exige informar a temperatura…* | É refrigerado. | Meça com o termômetro e informe. |
| *…chegou a 9 °C, fora da faixa… Não é recebido: registre como recusa na doca* | Cadeia fria rompida. | Use [Recusar na doca](#72-recusar-na-doca). |
| *O lote … está vencido… Não é recebido* | Já venceu. | Recusar na doca com o motivo **Vencido**. |
| *…vence em N dias e o mínimo para receber é M* | Validade curta. | Conforme o seu armazém, é rejeitado, bloqueado ou pede aprovação: siga o que a mensagem disser. |
| *Ficou pendente de aprovação por outra pessoa. Receber 130 de … quando o ASN espera 120 (tolerância 5%)* | Chegou a mais. | Continue com o resto; o supervisor decide em **Aprovações**. |
| *… não está no ASN…* | Não estava anunciado. | Avise o supervisor; conforme o seu armazém, é recebido às cegas, rejeitado ou pede aprovação. |
| *Não encontrei o item "…". Se não estiver cadastrado, receba-o como desconhecido* | O código não existe. | Use [Item desconhecido](#73-item-desconhecido). |
| *… não tem a unidade CJA. Unidades válidas: PZA e as cadastradas* | A unidade de medida não está cadastrada. | Informe em unidades avulsas ou peça que cadastrem a unidade de medida. |
| *O número de série … já existe no armazém* | Etiqueta repetida. | Não receba: avise o supervisor. |

> [!TIP]
> Se o código da caixa não lê e você o digita, o sistema recebe, mas deixa
> anotado *Código digitado (não leu)* para que o supervisor confira a
> etiqueta. O seu armazém pode proibir a digitação de certos itens.

#### Receber um palete completo

Se o fornecedor manda paletes com etiqueta (LPN ou SSCC) e o aviso diz o que
cada um traz:

1. Toque em **Receber palete**, escaneie a doca e o aviso.
2. *Escaneie a etiqueta do palete (LPN)*.
3. *Temperatura °C*, se for o caso (se não, **Pular**).
4. Aparece *Palete … recebido.*: entra tudo o que o aviso diz que esse palete traz.

Se aparecer *Um recebimento às cegas não sabe o que o palete traz: receba unidade por
unidade*, use **Receber**. Se aparecer *O palete traz itens com número de série: escaneie
cada um*, também.

<!-- rf-diagrama-recibir:inicio -->
<details>
<summary>Telas de "Receber" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Receber"])
  previo0["Escaneie a doca"]
  previo1["Aviso de chegada (ASN), se houver (pode pular)"]
  previo2["Ordem de compra, se não houver ASN (pode pular)"]
  previo_cmd[["Abre com receipt.open (uma vez)"]]
  p0["Escanear: Escaneie o item"]
  p1["Digitar número: Quantidade · sugere o dado do item · sugerido: 1"]
  d2{"Tocou em 'Mais dados'?"}
  p2["Escrever: Unidade de medida (PZA, CAJA…), se não for avulsa · pode pular · fica em 'Mais dados'"]
  d3{"o item tem controle de lote?"}
  p3["Escanear: Lote · pode pular · sugere o dado do item"]
  d4{"o item tem controle de validade?"}
  p4["Digitar data: Validade · pode pular · sugere o dado do item"]
  d5{"o item tem número de série?"}
  p5["Escanear: Número de série · pode pular"]
  d6{"Tocou em 'Mais dados'?"}
  p6["Escanear: Etiqueta do palete (LPN) · pode pular · fica em 'Mais dados'"]
  d7{"o item exige temperatura?"}
  p7["Digitar número: Temperatura °C · pode pular"]
  d8{"o item é de peso variável?"}
  p8["Digitar número: Peso real (kg), se for de peso variável · pode pular"]
  d9{"Tocou em 'Mais dados'?"}
  p9["Digitar número: Quantas vieram avariadas · pode pular · fica em 'Mais dados'"]
  d10{"damagedQty é maior que zero?"}
  p10["Escolher: Motivo da avaria · pode pular"]
  comando[["Envia receipt.receive_line"]]
  fin(["Aviso verde: Recebidas «qty» de «sku» lote «lotCode» no palete «lpnCode» («damagedQty» avariadas)."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> d3
  d2 -->|"não"| d3
  d3 -->|"sim"| p3
  p3 --> d4
  d3 -->|"não"| d4
  d4 -->|"sim"| p4
  p4 --> d5
  d4 -->|"não"| d5
  d5 -->|"sim"| p5
  p5 --> d6
  d5 -->|"não"| d6
  d6 -->|"sim"| p6
  p6 --> d7
  d6 -->|"não"| d7
  d7 -->|"sim"| p7
  p7 --> d8
  d7 -->|"não"| d8
  d8 -->|"sim"| p8
  p8 --> d9
  d8 -->|"não"| d9
  d9 -->|"sim"| p9
  p9 --> d10
  d9 -->|"não"| d10
  d10 -->|"sim"| p10
  p10 --> comando
  d10 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p10
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-receive).

</details>

<details>
<summary>Telas de "Receber palete" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Receber palete"])
  previo0["Escaneie a doca"]
  previo1["Aviso de chegada (ASN), se houver (pode pular)"]
  previo2["Ordem de compra, se não houver ASN (pode pular)"]
  previo_cmd[["Abre com receipt.open (uma vez)"]]
  p0["Escanear: Escaneie a etiqueta do palete (LPN)"]
  p1["Digitar número: Temperatura °C · pode pular"]
  comando[["Envia receipt.receive_lpn"]]
  fin(["Aviso verde: Palete «lpnCode» recebido."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p1
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-receive-pallet).

</details>
<!-- rf-diagrama-recibir:fin -->

### 7.2 Recusar na doca

```mermaid
flowchart LR
  A(["Recusar na doca"]) --> B["Doca e aviso"]
  B --> C["Item"]
  C --> D["Quantidade recusada"]
  D --> E["Mais dados: observação, opcional"]
  E --> F["Motivo"]
  F --> G["Recusadas: não entram no<br/>estoque, fica a reclamação"]
  G --> H{"Outra recusa?"}
  H -->|sim| C
  H -->|não| I(["Fechar o recebimento em Receber<br/>ou em Recebimento"])
```

O que é recusado **não entra** no estoque, mas fica registrado para a reclamação
ao fornecedor.

1. Toque em **Recusar na doca**, escaneie a doca e o aviso.
2. *Escaneie o item*.
3. *Quantidade recusada*.
4. *Motivo*: um botão por motivo: Avariado, Vencido, Validade curta, Temperatura,
   Não pedido, Item errado ou Outro.
5. Para deixar uma observação (por exemplo, "chegou a 9 °C, o registrador do caminhão
   marcou 3 h fora da faixa"), toque em **Mais dados** antes de escolher o motivo.
6. Aparece *Recusadas … (motivo).* Toque em **Começar outro** para outra recusa. O recebimento é fechado
   em **Receber → Fechar recebimento** ou na tela **Recebimento**.

<!-- rf-diagrama-rechazar:inicio -->
<details>
<summary>Telas de "Recusar na doca" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Recusar na doca"])
  previo0["Escaneie a doca"]
  previo1["Aviso de chegada (ASN), se houver (pode pular)"]
  previo2["Ordem de compra, se não houver ASN (pode pular)"]
  previo_cmd[["Abre com receipt.open (uma vez)"]]
  p0["Escanear: Escaneie o item"]
  p1["Digitar número: Quantidade recusada"]
  p2["Escolher: Motivo"]
  d3{"Tocou em 'Mais dados'?"}
  p3["Escrever: Observação · pode pular · fica em 'Mais dados'"]
  comando[["Envia receipt.refuse"]]
  fin(["Aviso verde: Recusadas «qty» de «sku» («reason»)."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"sim"| p3
  p3 --> comando
  d3 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p3
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-refuse).

</details>
<!-- rf-diagrama-rechazar:fin -->

### 7.3 Item desconhecido

```mermaid
flowchart LR
  A(["Item desconhecido"]) --> B["Doca e aviso"]
  B --> C["O que diz a etiqueta"]
  C --> D["Quantidade e descrição"]
  D --> E["Fica bloqueado em pendências<br/>e abre-se uma investigação"]
  E --> F{"Supervisor em Recebimento"}
  F -->|Identificar| G(["É recebido com o SKU real<br/>no mesmo lugar"])
  F -->|Devolver| H(["Sai como devolução<br/>ao fornecedor"])
```

Chegou algo cujo código não está cadastrado.

1. Toque em **Item desconhecido**, escaneie a doca e o aviso.
2. *Escaneie ou escreva o que diz a etiqueta*.
3. *Quantidade*.
4. *Descreva a mercadoria (cor, marca, embalagem)*.
5. **Feito.** A mercadoria fica **bloqueada** no endereço de pendências e
   é aberta uma investigação. O supervisor a identifica ou devolve em
   **Recebimento → Divergências e investigações**.

> [!WARNING]
> Não receba com o código de outro item "parecido". Isso, sim, acaba virando
> diferença de estoque.

<!-- rf-diagrama-desconocido:inicio -->
<details>
<summary>Telas de "Item desconhecido" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Item desconhecido"])
  previo0["Escaneie a doca"]
  previo1["Aviso de chegada (ASN), se houver (pode pular)"]
  previo2["Ordem de compra, se não houver ASN (pode pular)"]
  previo_cmd[["Abre com receipt.open (uma vez)"]]
  p0["Escanear: Escaneie ou escreva o que diz a etiqueta"]
  p1["Digitar número: Quantidade"]
  p2["Escrever: Descreva a mercadoria (cor, marca, embalagem)"]
  comando[["Envia receipt.receive_unknown"]]
  fin(["Aviso verde: Registradas «qty» de '«scannedCode»' como item desconhecido."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p2
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-receive-unknown).

</details>
<!-- rf-diagrama-desconocido:fin -->

### 7.4 Endereçar

```mermaid
flowchart TD
  A(["Endereçar"]) --> B["Pegar uma tarefa da lista"]
  B --> P{"Vai endereçar só uma parte?"}
  P -->|sim| Q["Mais dados → Quantidade"]
  P -->|não| C
  Q --> C["Escanear o endereço de destino"]
  C --> D{"É o sugerido?"}
  D -->|não| E["Motivo da mudança"]
  D -->|sim| F
  E --> F{"O endereço serve?"}
  F -->|não: temperatura, capacidade,<br/>mistura ou peso| G["Aviso vermelho com o motivo"]
  G --> C
  F -->|sim| H["Endereçadas: a próxima<br/>tarefa já fica com você"]
  H --> C
  B -.->|Endereço cheio| I["O sistema sugere outro<br/>e deixa registrado"]
  I --> C
  B -.->|Deixar pela metade| J(["O que falta fica livre<br/>para outra pessoa"])
```

Endereçar é guardar a mercadoria no lugar dela. Cada linha recebida cria uma tarefa de
endereçamento com um endereço sugerido.

1. Toque em **Endereçar**. Você verá a lista de tarefas (de onde → item × quantidade
   · para onde).
2. Toque em uma tarefa para pegá-la. No topo aparece o cartão com o item,
   *De DOCK-01 para S-01-02-02 · 20 un.* e, se for o caso, o lote.
3. *Escaneie o endereço de destino*: o sugerido aparece em letra grande. Com isso
   termina: a quantidade é a da tarefa.
4. Se você vai endereçar **só uma parte**, toque em **Mais dados** *antes* de escanear o
   endereço: aparece *Quantidade* para digitar quantas vai deixar.
5. *Motivo, se não for o sugerido*: só aparece se você escaneou outro endereço;
   explique por quê.
6. Aparece *Endereçadas 20 de … em S-01-02-02.* e **a próxima tarefa da sua rota
   já fica com você**; se não houver mais, a lista volta.

Botões de exceção dentro da tarefa:

- **Endereço cheio**: o sugerido está ocupado, cheio ou danificado. O sistema
  sugere outro e o cartão muda de destino. Fica registrado.
- **Deixar pela metade**: fim de turno ou equipamento quebrado. Ele pergunta *Por
  que você está deixando o endereçamento pela metade?* (já vem "Fim de turno"); o que falta fica
  livre para outra pessoa.

Se você escanear um endereço que não serve para aquele item, a mensagem diz
por quê, por exemplo:

- *ALI-YOG-1L é refrigerado e o endereço S-01-01-01 é de temperatura ambiente.*
- *O endereço S-02-01-01 não tem capacidade: ocupa 40 de 50 unidades e entram 20.*
- *O endereço S-02-01-02 não permite misturar itens (já tem ALI-ATUN).*
- *O endereço … não aguenta o peso: ficaria com 1.040 kg de 1.000 kg.*
- *O palete (TARIMA) de … (120 × 100 × 160 cm) não cabe em P-01-02-01 (altura livre 135 cm…).*
- *MANCUERNA é pesado (25 kg por unidade) e P-01-03-02 é nível 3; os pesados vão do nível 2 para baixo.*

Quando a rejeição é por segurança (peso, carga do porta-paletes, não caber,
pesados em cima, altura de empilhamento), a mensagem termina com o endereço que
serve (*Sugestão: P-01-01-02 aceita.*) e diz se é um limite físico
(não tem exceção) ou uma norma que um supervisor pode autorizar. Se for
mesmo necessário, peça ao seu supervisor: ele autoriza com um motivo e
depois você escaneia de novo o mesmo endereço.

Procure outro endereço ou toque em **Endereço cheio** para o sistema sugerir.

#### Endereçar um palete completo

1. Toque em **Endereçar palete**.
2. *Escaneie o palete (LPN)*.
3. *Escaneie o endereço de destino*.
4. *Motivo, se não for o sugerido* ou **Pular**.
5. Aparece *Palete … endereçado em ….*

Todas as tarefas desse palete são confirmadas com uma só leitura.

<!-- rf-diagrama-acomodar:inicio -->
<details>
<summary>Telas de "Endereçar" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Endereçar"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço de destino"]
  p1["Digitar número: Quantidade · pode pular · aceita a da tarefa sem perguntar"]
  d2{"toLocationCode é diferente do que a tarefa pedia?"}
  p2["Escrever: Motivo, se não for o sugerido · pode pular"]
  comando[["Envia putaway.confirm"]]
  fin(["Aviso verde: Endereçadas «qty ou task.qty» de «task.sku» em «toLocationCode»."])
  salida(["Sair para o menu"])
  x0>"Endereço cheio (putaway.report_full)"]
  x1>"Deixar pela metade (putaway.pause)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não confere: aviso e escaneie de novo"| p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> comando
  d2 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p2
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
  p0 -.->|"botão"| x1
  x1 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-putaway).

</details>

<details>
<summary>Telas de "Endereçar palete" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Endereçar palete"])
  p0["Escanear: Escaneie o palete (LPN)"]
  p1["Escanear: Escaneie o endereço de destino"]
  p2["Escrever: Motivo, se não for o sugerido · pode pular"]
  comando[["Envia putaway.confirm_lpn"]]
  fin(["Aviso verde: Palete «lpnCode» endereçado em «toLocationCode»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p2
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-putaway-pallet).

</details>
<!-- rf-diagrama-acomodar:fin -->

### 7.5 Separar

```mermaid
flowchart TD
  A(["Separar"]) --> B["Pegar uma tarefa"]
  B --> C["Escanear o endereço"]
  C --> C1{"É o da tarefa?"}
  C1 -->|não| C2["Não confere: escaneie de novo;<br/>outro endereço é rejeitado"]
  C2 --> C
  C1 -->|sim| D["Escanear o item"]
  D --> E{"A tarefa traz lote?"}
  E -->|sim| F["Escanear o lote"]
  E -->|não| G
  F --> G{"É 1 unidade?"}
  G -->|não| H["Quantidade"]
  G -->|sim| I
  H --> I["Separadas: ficam em preparação"]
  I --> J(["Próxima tarefa da rota"])
  C1 -.->|há menos| X1["Informar falta:<br/>quantas você encontrou"]
  X1 --> X2(["Pega o que há, procura outro endereço<br/>e pede contagem; se não houver, vale a<br/>decisão em caso de falta do pedido"])
  B -.->|outra exceção| X3(["Cartões à parte: endereço vazio,<br/>separei a mais, avariado, outro endereço,<br/>substituir ou desfazer: seção 12"])
```

As tarefas de separação (picking) surgem quando o supervisor libera uma onda. Elas vêm na
ordem do percurso para você andar o mínimo possível.

1. Toque em **Separar** e pegue uma tarefa da lista (por exemplo,
   **S-01-02-02 → ALI-ARROZ-1K × 10**, *Arroz 1 kg · lote LALI21 · para SHIP-01*).
2. *Escaneie o endereço*: o esperado aparece em letra grande.
3. *Escaneie o item* (o SKU ou o código de barras da unidade).
4. *Lote*: só se a tarefa traz um lote atribuído; escaneie o da unidade que você
   está pegando.
5. *Quantidade*: vem a da tarefa; Enter. Se a tarefa é de **1 unidade**, ela não
   é perguntada: basta escanear o item.
6. *Peso real (kg)*: só itens de peso variável.
7. Aparece *Separadas 10 de ALI-ARROZ-1K de S-01-02-02.* A mercadoria fica em
   preparação (na demo, `SHIP-01`) e **a próxima tarefa da sua rota já
   está na tela**.

| Computador | Celular |
|---|---|
| ![Separar: lista de tarefas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-surtir.png?raw=true) | ![Separar no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-surtir.png?raw=true) |

Se você escanear algo diferente do esperado, aparece *Você leu X, não confere com o
esperado. Escaneie de novo ou releia X para continuar mesmo assim (o
sistema vai validar).* Se você está mesmo em outro endereço, o sistema o
rejeita com *Você escaneou outro endereço: informe a falta no endereço
que a tarefa indica.*

Dentro da tarefa está o botão **Informar falta**. As outras exceções
de separação são **cartões à parte** no menu do coletor: abra o cartão, toque na
**mesma tarefa** na lista e siga os passos. Todas estão explicadas na
[seção 12](#12-o-que-fazer-em-cada-exceção-no-galpão):

| Cartão | Quando |
|---|---|
| **Separei a mais** | Você pegou mais unidades do que a tarefa pede. |
| **Endereço vazio** | Você chega e não há nada. |
| **Item avariado** | A unidade está quebrada, molhada ou aberta. |
| **Separar de outro endereço** | Você encontrou o item em outra posição. |
| **Substituir item** | Falta o original e há um substituto autorizado. |
| **Desfazer separação** | Você separou por engano e vai devolver. |

#### Separar no carrinho (vários pedidos de uma vez)

Igual a Separar, com um passo a mais no final: *Escaneie o contêiner do
pedido*. A tarefa diz em qual tote ou caixa do carrinho vai cada unidade (*vai no
T-03*). Se você escanear outro contêiner, o sistema percebe.

<!-- rf-diagrama-surtir:inicio -->
<details>
<summary>Telas de "Separar" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Separar"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço"]
  p1["Escanear: Escaneie o item"]
  d2{"a tarefa traz lot code?"}
  p2["Escanear: Lote · pode pular"]
  p3["Digitar número: Quantidade · se a tarefa pede 1, não pergunta"]
  d4{"a tarefa traz catch weight?"}
  p4["Digitar número: Peso real (kg), se for de peso variável · pode pular"]
  comando[["Envia pick.confirm"]]
  fin(["Aviso verde: Separadas «qty» de «sku» de «locationCode»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não confere: aviso e escaneie de novo"| p0
  p0 --> p1
  p1 -.->|"não confere: aviso e escaneie de novo"| p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 -.->|"não confere: aviso e escaneie de novo"| p2
  p2 --> p3
  d2 -->|"não"| p3
  p3 --> d4
  d4 -->|"sim"| p4
  p4 --> comando
  d4 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p4
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-pick).

</details>

<details>
<summary>Telas de "Separar no carrinho" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Separar no carrinho"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço"]
  p1["Escanear: Escaneie o item"]
  d2{"a tarefa traz lot code?"}
  p2["Escanear: Lote · pode pular"]
  p3["Digitar número: Quantidade · se a tarefa pede 1, não pergunta"]
  p4["Escanear: Escaneie o contêiner do pedido"]
  comando[["Envia pick.confirm"]]
  fin(["Aviso verde: Separadas «qty» de «sku» de «locationCode» para o contêiner «containerCode»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não confere: aviso e escaneie de novo"| p0
  p0 --> p1
  p1 -.->|"não confere: aviso e escaneie de novo"| p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 -.->|"não confere: aviso e escaneie de novo"| p2
  p2 --> p3
  d2 -->|"não"| p3
  p3 --> p4
  p4 -.->|"não confere: aviso e escaneie de novo"| p4
  p4 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p4
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-pick-cluster).

</details>

<details>
<summary>Telas de "Separei a mais" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Separei a mais"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço"]
  p1["Escanear: Escaneie o item"]
  d2{"a tarefa traz lot code?"}
  p2["Escanear: Lote · pode pular"]
  p3["Digitar número: Quantidade que você pegou · é digitada duas vezes"]
  p4["Escolher: Confirma que você pegou a mais?"]
  comando[["Envia pick.confirm"]]
  fin(["Aviso verde: Separadas «qty» de «sku» de «locationCode» (a mais, confirmado)."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não confere: aviso e escaneie de novo"| p0
  p0 --> p1
  p1 -.->|"não confere: aviso e escaneie de novo"| p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 -.->|"não confere: aviso e escaneie de novo"| p2
  p2 --> p3
  d2 -->|"não"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p4
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-pick-over).

</details>

<details>
<summary>Telas de "Endereço vazio" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Endereço vazio"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço vazio"]
  d1{"Tocou em 'Mais dados'?"}
  p1["Escrever: Comentário · pode pular · fica em 'Mais dados'"]
  comando[["Envia pick.location_empty"]]
  fin(["Aviso verde: Endereço «locationCode» informado como vazio."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não confere: aviso e escaneie de novo"| p0
  p0 --> d1
  d1 -->|"sim"| p1
  p1 --> comando
  d1 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p1
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-pick-empty).

</details>

<details>
<summary>Telas de "Item avariado" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Item avariado"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço"]
  p1["Escanear: Escaneie o item avariado"]
  p2["Digitar número: Unidades avariadas"]
  p3["Escrever: Qual é a avaria"]
  comando[["Envia pick.damaged"]]
  fin(["Aviso verde: Informadas «damagedQty» de «sku» avariadas em «locationCode»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não confere: aviso e escaneie de novo"| p0
  p0 --> p1
  p1 -.->|"não confere: aviso e escaneie de novo"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p3
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-pick-damaged).

</details>

<details>
<summary>Telas de "Separar de outro endereço" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Separar de outro endereço"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço de onde você retira"]
  p1["Escanear: Escaneie o item"]
  p2["Digitar número: Quantidade · se a tarefa pede 1, não pergunta"]
  p3["Escrever: Motivo"]
  comando[["Envia pick.from_alternate"]]
  fin(["Aviso verde: Separadas «qty» de «sku» de «locationCode» (endereço alternativo)."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 -.->|"não confere: aviso e escaneie de novo"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p3
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-pick-alternate).

</details>

<details>
<summary>Telas de "Substituir item" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Substituir item"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço do substituto"]
  p1["Escanear: Escaneie o substituto"]
  d2{"o item tem controle de lote?"}
  p2["Escanear: Lote · pode pular"]
  p3["Digitar número: Quantidade do substituto"]
  p4["Escrever: Motivo"]
  comando[["Envia pick.substitute"]]
  fin(["Aviso verde: Substituído: «qty» de «sku» a partir de «locationCode»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> p3
  d2 -->|"não"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p4
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-pick-substitute).

</details>

<details>
<summary>Telas de "Desfazer separação" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Desfazer separação"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Digitar número: Quantidade que você devolve ao endereço · é digitada duas vezes"]
  p1["Escrever: O que aconteceu"]
  comando[["Envia pick.undo"]]
  fin(["Aviso verde: Devolvidas «qty» de «task.sku» a «task.from_location»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p1
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-pick-undo).

</details>
<!-- rf-diagrama-surtir:fin -->

### 7.6 Ressuprir

```mermaid
flowchart LR
  A(["Ressuprir"]) --> B["Pegar uma tarefa"]
  B --> C{"O que a tarefa pede<br/>está na reserva?"}
  C -->|sim| D["Escanear o endereço de separação"]
  D --> E(["Ressuprido; próxima tarefa"])
  C -->|não, ou há menos| F["Origem sem saldo:<br/>quantas você encontrou"]
  F --> G(["Move o que há, pede contagem<br/>da origem e procura outra"])
```

O supervisor (ou o sistema) cria tarefas para descer mercadoria da reserva para
o endereço de separação.

1. Toque em **Ressuprir** e pegue uma tarefa.
2. *Escaneie o endereço de separação* (o de destino).
3. Aparece *… ressuprido em …* e a próxima tarefa já fica com você.

Se, ao chegar à reserva, não estiver lá o que a tarefa diz, toque em **Origem sem
saldo** e digite quantas unidades encontrou: o que há é movido, é pedida uma
contagem da origem e o sistema procura outra origem.

<!-- rf-diagrama-reabastecer:inicio -->
<details>
<summary>Telas de "Ressuprir" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Ressuprir"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço de separação"]
  comando[["Envia replenish.confirm"]]
  fin(["Aviso verde: «task.sku» ressuprido em «toLocationCode»: «result.qty ou task.qty» un."])
  salida(["Sair para o menu"])
  x0>"Origem sem saldo (replenish.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não confere: aviso e escaneie de novo"| p0
  p0 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p0
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-replenish).

</details>
<!-- rf-diagrama-reabastecer:fin -->

### 7.7 Contar

```mermaid
flowchart TD
  A(["Contar"]) --> B["Pegar uma tarefa: um endereço"]
  B --> C["Escanear o item"]
  C --> D["Lote, se for o caso"]
  D --> E["Quantidade contada"]
  E --> F{"Há mais itens?"}
  F -->|sim| C
  F -->|não| G["Concluir contagem"]
  B -.->|endereço vazio| Z["Escanear o item do<br/>cartão e informar 0"]
  Z --> G
  G --> H{"Diferença em relação ao sistema?"}
  H -->|nenhuma| I(["Bateu"])
  H -->|grande, primeira contagem| J["Recontagem por outra pessoa"]
  J --> B
  H -->|pequena ou já é recontagem| K(["Diferenças a aprovar:<br/>o supervisor aplica ou rejeita, 8.5"])
```

As contagens são **às cegas**: você não vê quanto o sistema diz, para contar de
verdade.

1. Toque em **Contar** e pegue uma tarefa (um endereço).
2. Para cada item que encontrar nesse endereço:
   1. *Escaneie o item*.
   2. *Lote*: só se o item é controlado por lote.
   3. *Quantidade contada*.
   4. A linha é salva e volta para *Escaneie o item*.
3. Quando terminar o endereço, toque em **Concluir contagem (N linhas)**. Aparece
   *Contagem de … enviada: N linhas.* e o próximo endereço já fica com você.

| Computador | Celular |
|---|---|
| ![Contar: tarefas de contagem](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-contar.png?raw=true) | ![Contar no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-contar.png?raw=true) |

> [!IMPORTANT]
> Um item que está no endereço e você não escaneia conta como **zero**. Se
> o endereço estiver vazio, o botão **Concluir contagem** não é ativado sem
> linhas: escaneie o item que o cartão mostra e informe `0`. Se o
> cartão não disser o item, avise o seu supervisor.

Se o cartão disser **Recontagem**, alguém já contou e houve diferença grande:
o sistema pede que outra pessoa conte de novo. Se o seu armazém usa contagem
com a quantidade à vista, você verá *Sistema: ALI-ATUN lote … · 96*.

<!-- rf-diagrama-contar:inicio -->
<details>
<summary>Telas de "Contar" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Contar"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o item"]
  d1{"o item tem controle de lote?"}
  p1["Escanear: Lote · pode pular"]
  p2["Digitar número: Quantidade contada"]
  comando[["Concluir: envia count.submit com todas as linhas"]]
  fin(["Aviso verde: Contagem de «task.from_location ou task.to_location» enviada: «lineCount» linhas."])
  salida(["Sair para o menu"])
  inicio --> tarea
  tarea --> p0
  p0 --> d1
  d1 -->|"sim"| p1
  p1 --> p2
  d1 -->|"não"| p2
  p2 -.->|"outra linha"| p0
  p2 -->|"Concluir"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p2
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-count).

</details>
<!-- rf-diagrama-contar:fin -->

### 7.8 Mover

```mermaid
flowchart LR
  A(["Mover"]) --> B["Endereço de origem"]
  B --> C["Item ou GS1-128"]
  C --> D["Lote, se for o caso"]
  D --> E["Quantidade"]
  E --> F["Endereço de destino"]
  F --> G{"É permitido?"}
  G -->|parte reservada<br/>para um pedido| H["Só deixa mover o que está livre"]
  H --> E
  G -->|o destino não serve| I["Aviso vermelho com o motivo"]
  I --> F
  G -->|sim| J(["Movidas"])
```

Para mover mercadoria solta de um endereço para outro.

1. Toque em **Mover**.
2. *Escaneie o endereço de origem*.
3. *Escaneie o item* (ou a etiqueta GS1-128 dele: preenche lote e quantidade).
4. *Lote*: só se o item é controlado por lote.
5. *Quantidade*.
6. *Escaneie o endereço de destino*.
7. Aparece *Movidas 12 un. de … de A-01-01 para B-02-03.*

| Computador | Celular |
|---|---|
| ![Mover: primeiro passo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-mover.png?raw=true) | ![Mover no celular, no meio do fluxo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true) |

Se algo desse endereço estiver reservado para um pedido, o sistema só
deixa mover o que está livre.

<!-- rf-diagrama-mover:inicio -->
<details>
<summary>Telas de "Mover" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Mover"])
  p0["Escanear: Escaneie o endereço de origem"]
  p1["Escanear: Escaneie o item"]
  d2{"o item tem controle de lote?"}
  p2["Escanear: Lote · pode pular"]
  p3["Digitar número: Quantidade"]
  p4["Escanear: Escaneie o endereço de destino"]
  comando[["Envia inventory.move"]]
  fin(["Aviso verde: Movidas «result.qty ou qty» un. de «sku» lote «lotCode» de «fromLocationCode» para «toLocationCode»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> p3
  d2 -->|"não"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p4
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-move).

</details>
<!-- rf-diagrama-mover:fin -->

### 7.9 Paletes, caixas e LPN

```mermaid
flowchart TD
  A(["Montar palete"]) --> B["Endereço, etiqueta e tipo de palete"]
  B --> C["Item ou caixa, lote e<br/>quantidade duas vezes"]
  C --> D{"Cabe em TI × HI,<br/>altura e peso?"}
  D -->|não| E["Aviso: qual limite e de quem"]
  E --> C
  D -->|sim| F{"Mais?"}
  F -->|sim| C
  F -->|não| G["Fechar palete: altura e peso"]
  G --> H{"Dentro do limite?"}
  H -->|não| I["Tirar uma camada ou trocar<br/>o tipo de palete"]
  I --> G
  H -->|sim| J(["Palete fechado"])
  J --> K["Mover palete completo"]
  K -->|algo reservado| L["Não move: diz qual pedido"]
  J -.->|Desmontar com motivo| M(["Caixas soltas; a etiqueta<br/>não é mais usada"])
```

Cada palete, caixa ou tote com etiqueta é um **LPN**. Um LPN pode trazer outros
dentro: um palete (LPN pai) com caixas (LPN filhos ou sub-LPN), e cada uma com
o seu **detalhe**: item, lote e quantidade.

```mermaid
flowchart TD
  T["Palete LPN-000123<br/>(GMA 48 x 40 in)"] --> C1["Caixa LPN-000124"]
  T --> C2["Caixa LPN-000125"]
  T --> S["Solto no palete:<br/>ALI-ARROZ-1K lote L1 · 40 un."]
  C1 --> D1["ALI-ATUN lote L7 · 48 un."]
  C2 --> D2["ALI-ATUN lote L7 · 48 un."]
```

| Cartão | Passos | O que o sistema confere |
|---|---|---|
| **Montar palete** | Endereço onde você monta → etiqueta do palete (vazio = nova) → *Tipo de palete (GMA-48X40, EUR-1200X800…)*, opcional e em **Mais dados** → item **ou a caixa dele** → lote → quantidade (é pedida **duas vezes**). Se você escaneou a caixa, a quantidade vai em caixas. | Que você não ultrapasse as caixas por camada × camadas (TI × HI), a altura nem o peso. |
| **Caixa no palete** | Palete → cada caixa que você coloca. | Não se põe um palete dentro de uma caixa, nem uma caixa de outro depositante, nem nada em um palete fechado. |
| **Mover palete completo** | Palete → endereço de destino. | Se algo está reservado para um pedido, diz qual e não move. |
| **Fechar palete** | Palete → altura medida (cm) → peso da balança (kg), se você tiver. Os dois ficam em **Mais dados**: toque ali antes de escanear o palete. | Se passar do limite do armazém, do tipo de palete ou do cliente, diz qual e de quem é. |
| **Desmontar palete** | Palete → motivo. | As caixas ficam soltas, a mercadoria fica no endereço e a etiqueta não é mais usada. |

A tela **Contêineres** mostra a árvore de um LPN com suas unidades, peso e
altura calculados, seu histórico e a calculadora **Montar palete: padrão TI × HI**.

![Contêineres: árvore de um LPN e calculadora de palete](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/contenedores.png?raw=true)

> [!TIP]
> Medidas de referência que costumam ser cadastradas: palete americano GMA de
> 48 × 40 polegadas (121,9 × 101,6 cm) e europeu de 120 × 80 cm. O limite de
> altura e peso é definido pelo seu armazém conforme o porta-paletes.

<!-- rf-diagrama-tarimas:inicio -->
<details>
<summary>Telas de "Montar palete" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Montar palete"])
  p0["Escanear: Escaneie o endereço onde você monta"]
  p1["Escanear: Escaneie a etiqueta do palete (vazio = nova) · pode pular"]
  d2{"Tocou em 'Mais dados'?"}
  p2["Escrever: Tipo de palete (GMA-48X40, EUR-1200X800…) · pode pular · fica em 'Mais dados'"]
  p3["Escanear: Escaneie o item ou a caixa dele"]
  d4{"o item tem controle de lote?"}
  p4["Escanear: Lote · pode pular"]
  p5["Digitar número: Quantidade (na unidade escaneada) · é digitada duas vezes"]
  comando[["Envia lpn.build"]]
  fin(["Aviso verde: Adicionadas «qty» de «sku» ao palete «lpnCode ou result.lpnCode ou result.code»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> p3
  d2 -->|"não"| p3
  p3 --> d4
  d4 -->|"sim"| p4
  p4 --> p5
  d4 -->|"não"| p5
  p5 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p5
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-lpn-build).

</details>

<details>
<summary>Telas de "Caixa no palete" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Caixa no palete"])
  p0["Escanear: Escaneie o palete"]
  p1["Escanear: Escaneie a caixa que vai colocar"]
  comando[["Envia lpn.nest"]]
  fin(["Aviso verde: Caixa «lpnCode» colocada no palete «parentLpnCode»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p1
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-lpn-nest).

</details>

<details>
<summary>Telas de "Mover palete completo" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Mover palete completo"])
  p0["Escanear: Escaneie o palete (LPN)"]
  p1["Escanear: Escaneie o endereço de destino"]
  comando[["Envia lpn.move"]]
  fin(["Aviso verde: Palete «lpnCode» movido para «toLocationCode»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p1
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-lpn-move).

</details>

<details>
<summary>Telas de "Fechar palete" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Fechar palete"])
  p0["Escanear: Escaneie o palete"]
  d1{"Tocou em 'Mais dados'?"}
  p1["Digitar número: Altura medida (cm), se você mediu · pode pular · fica em 'Mais dados'"]
  d2{"Tocou em 'Mais dados'?"}
  p2["Digitar número: Peso da balança (kg), se você pesou · pode pular · fica em 'Mais dados'"]
  comando[["Envia lpn.close"]]
  fin(["Aviso verde: Palete «lpnCode» fechado."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> d1
  d1 -->|"sim"| p1
  p1 --> d2
  d1 -->|"não"| d2
  d2 -->|"sim"| p2
  p2 --> comando
  d2 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p2
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-lpn-close).

</details>

<details>
<summary>Telas de "Desmontar palete" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Desmontar palete"])
  p0["Escanear: Escaneie o palete que vai desmontar"]
  p1["Escrever: Motivo"]
  comando[["Envia lpn.dismantle"]]
  fin(["Aviso verde: Palete «lpnCode» desmontado."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p1
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-lpn-dismantle).

</details>
<!-- rf-diagrama-tarimas:fin -->

### 7.10 Embalar

```mermaid
flowchart TD
  A(["Embalagem: pedido separado"]) --> B["Sugerir caixas, opcional"]
  B --> C["Abrir caixa ou palete"]
  C --> D["Escanear item e quantidade"]
  D --> E{"Está separado para este<br/>pedido e sem embalar?"}
  E -->|não| F["Aviso: não está separado<br/>ou já está embalado"]
  F --> D
  E -->|sim| G{"Mais nesta caixa?"}
  G -->|sim| D
  G -->|não| H["Peso: balança ou à mão"]
  H --> I{"O peso bate?"}
  I -->|não| J["Aviso: confira o conteúdo"]
  I -->|sim| K["Fechar caixa e imprimir etiqueta"]
  J --> K
  K --> L{"Outra caixa?"}
  L -->|sim| C
  L -->|não| M["Concluir pedido"]
  M --> N{"Tudo o que foi separado está<br/>em caixas fechadas?"}
  N -->|não| O["Diz o que falta ou sobra"]
  O --> C
  N -->|sim| P(["Pedido embalado"])
```

Na tela **Embalagem** (não no cartão RF):

1. Toque no pedido separado na lista (*Não há pedidos separados para embalar.*
   se não houver).
2. Opcional: **Sugerir caixas** (diz quais caixas do catálogo usar por
   volume e peso) ou **Romaneio**.
3. Toque em **Abrir caixa** (ou **Abrir palete** se o pedido sai em palete).
4. *Escaneie o item* → *Quantidade de …* (vem 1) → Enter. Repita para cada
   item.
5. Se houver balança conectada (o topo diz *Balança: … kg*), ponha a caixa
   em cima: ao fechar, o peso dela é usado, só se estiver estável. Você também pode
   digitá-lo em **Peso da caixa** ou tocar em **Usar peso da balança**. Se
   o peso não bater com o esperado, aparece um aviso para conferir o
   conteúdo.
   Toque em **Fechar caixa**. Aparece *Etiqueta pronta*: digite o **Código da
   impressora** e toque em **Imprimir**, ou baixe a etiqueta.
6. **Outra caixa** se o pedido tem mais; **Voltar ao pedido** se você já terminou.
7. Toque em **Concluir pedido**: o sistema verifica às cegas se tudo o que foi separado
   está em caixas fechadas.

> **Idioma das etiquetas.** O texto fixo de uma etiqueta impressa sai no idioma da
> instalação, não no que você escolheu. A fonte de fábrica das impressoras Zebra
> não tem chinês nem japonês, e o sistema sempre usa essa fonte: numa instalação em
> chinês ou japonês o texto fixo sai em inglês, e um dado escrito com caracteres
> chineses ou japoneses (armazém, cliente, endereço) é impresso em branco ou com
> quadradinhos, mesmo que a prévia na tela pareça certa. Imprima uma etiqueta de
> teste antes de usar dados com esses caracteres.

![Embalagem](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/empaque.png?raw=true)

Mensagens típicas: *ALI-ATUN não está separado para este pedido (ou já está tudo
embalado).*, *Só há 4 de ALI-ATUN separados sem embalar.*, *A embalagem não
bate com o que foi separado…* (diz o que falta ou sobra) e, se o seu armazém embala unidade
por unidade, *Embalagem unidade por unidade: escaneie cada unidade, sem digitar a quantidade.*

### 7.11 Carregar caminhão

```mermaid
flowchart TD
  A(["Carregar caminhão"]) --> B["Escanear a carga"]
  B --> C["Escanear a doca"]
  C --> C1{"É a doca da carga?"}
  C1 -->|não| C2["Aviso: a carga está em outra doca"]
  C1 -->|sim| D["Escanear caixa ou palete"]
  D --> E{"Pode ser carregado?"}
  E -->|é de outra carga| X1["Não carregue: diz<br/>de qual carga e parada é"]
  E -->|já está no caminhão| X2["Não escaneie duas vezes"]
  E -->|ainda está aberto| X3["Feche na embalagem"]
  E -->|fora da ordem<br/>das paradas| X4["Bloqueia ou só avisa,<br/>conforme o seu armazém"]
  E -->|sim| F["Feito"]
  F --> G{"Mais?"}
  G -->|sim| D
  G -->|não| H(["Avisar o supervisor:<br/>ele fecha com lacre, 8.7"])
```

1. Toque em **Carregar caminhão**.
2. *Escaneie a carga* (o número que o supervisor passou).
3. *Escaneie a doca*.
4. *Escaneie a caixa ou o palete que está carregando*, um por um. Cada leitura é
   **Feito.**
5. Ao terminar, avise o supervisor para que feche a carga com o lacre.

O sistema rejeita o que não vai: *O contêiner … é da carga … (parada 2):
não o carregue neste caminhão.*, *… já está neste caminhão… Não escaneie
duas vezes.*, *… ainda está aberto: feche-o na embalagem antes de carregar.*, *Você está
na doca …, mas a carga … está em outra doca.*

Ordem de carregamento: o que se entrega por último vai no fundo do caminhão, então
é carregado **primeiro**; o da primeira parada fica perto da porta. Se
o seu armazém está em "bloquear", carregar fora de ordem aparece em vermelho: *Sequência
invertida: a parada 3 é entregue depois e ainda tem 2 pendente(s); isso
vai no fundo, carregue primeiro.* Com o valor de fábrica ("avisar"), o aviso
fica registrado na carga para o supervisor.

<!-- rf-diagrama-cargar:inicio -->
<details>
<summary>Telas de "Carregar caminhão" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Carregar caminhão"])
  previo0["Escaneie a carga"]
  previo1["Escaneie a doca"]
  previo_cmd[["Abre com load.start (uma vez)"]]
  p0["Escanear: Escaneie a caixa ou o palete que está carregando"]
  comando[["Envia load.scan"]]
  fin(["Aviso verde: «containerCode» carregado na carga."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p0
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-load).

</details>
<!-- rf-diagrama-cargar:fin -->

### 7.12 Devoluções de clientes

```mermaid
flowchart TD
  A(["Receber devolução"]) --> B["Mesa de devoluções e RMA"]
  B --> C["Por unidade: item, quantidade,<br/>lote, série e como chegou"]
  C --> D["Fechar recebimento"]
  D --> E["Tudo fica em quarentena"]
  E --> F(["Inspecionar devolução"])
  F --> G{"Destino"}
  G --> H["Voltar ao estoque disponível"]
  G --> I["Recondicionar"]
  G --> J["Devolver ao fornecedor"]
  G --> K["Deixar em quarentena"]
  H -.->|avariada, vencida ou<br/>série desconhecida| X["Não pode voltar<br/>a ficar disponível"]
```

**Receber devolução**: *Escaneie a mesa de devoluções* → *Escaneie a RMA*
(se houver) → para cada unidade: item, quantidade, lote, validade, série,
*Como chegou?* (**Bom estado**, **Aberto**, **Avariado**) e observação → ao
terminar, **Fechar recebimento**. Tudo fica em quarentena até ser inspecionado.

**Inspecionar devolução**: RMA → item → lote → série → quantidade →
*Destino* (**Voltar ao estoque**, **Recondicionar**, **Devolver ao fornecedor**,
**Quarentena**) → endereço de destino se voltar a ficar disponível → motivo. Uma unidade
avariada, vencida ou com série desconhecida não pode voltar a ficar disponível.

<!-- rf-diagrama-devoluciones:inicio -->
<details>
<summary>Telas de "Receber devolução" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Receber devolução"])
  previo0["Escaneie a mesa de devoluções"]
  previo1["Escaneie a RMA (pode pular)"]
  previo_cmd[["Abre com rma.receive_open (uma vez)"]]
  p0["Escanear: Escaneie o item"]
  p1["Digitar número: Quantidade · sugerido: 1"]
  d2{"o item tem controle de lote?"}
  p2["Escanear: Lote · pode pular"]
  d3{"o item tem controle de validade?"}
  p3["Digitar data: Validade · pode pular"]
  d4{"o item tem número de série?"}
  p4["Escanear: Número de série · pode pular"]
  p5["Escolher: Como chegou? · sugerido: good"]
  d6{"Tocou em 'Mais dados'?"}
  p6["Escrever: Observação · pode pular · fica em 'Mais dados'"]
  comando[["Envia rma.receive_line"]]
  fin(["Aviso verde: Recebidas «qty» de «sku» na devolução («condition»)."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> d3
  d2 -->|"não"| d3
  d3 -->|"sim"| p3
  p3 --> d4
  d3 -->|"não"| d4
  d4 -->|"sim"| p4
  p4 --> p5
  d4 -->|"não"| p5
  p5 --> d6
  d6 -->|"sim"| p6
  p6 --> comando
  d6 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p6
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-return-receive).

</details>

<details>
<summary>Telas de "Inspecionar devolução" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Inspecionar devolução"])
  p0["Escanear: Escaneie a RMA"]
  p1["Escanear: Escaneie o item"]
  d2{"o item tem controle de lote?"}
  p2["Escanear: Lote · pode pular"]
  d3{"o item tem número de série?"}
  p3["Escanear: Número de série · pode pular"]
  p4["Digitar número: Quantidade · sugerido: 1"]
  p5["Escolher: Destino"]
  d6{"disposition é restock?"}
  p6["Escanear: Endereço de destino (se voltar a ficar disponível) · pode pular"]
  d7{"Tocou em 'Mais dados'?"}
  p7["Escrever: Motivo · pode pular · fica em 'Mais dados'"]
  comando[["Envia rma.inspect"]]
  fin(["Aviso verde: Devolução «rmaNumber»: «qty» de «sku» para «disposition»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> d3
  d2 -->|"não"| d3
  d3 -->|"sim"| p3
  p3 --> p4
  d3 -->|"não"| p4
  p4 --> p5
  p5 --> d6
  d6 -->|"sim"| p6
  p6 --> d7
  d6 -->|"não"| d7
  d7 -->|"sim"| p7
  p7 --> comando
  d7 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p7
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-return-inspect).

</details>
<!-- rf-diagrama-devoluciones:fin -->

### 7.13 Receber uma transferência de outro armazém

```mermaid
flowchart LR
  A(["Receber transferência"]) --> B["Número da transferência"]
  B --> C["Item, lote e quantidade"]
  C --> D["Onde você vai deixar"]
  D --> E{"Status"}
  E -->|bom| F["Disponível"]
  E -->|avariado| G["Avariado"]
  F --> H{"Mais itens?"}
  G --> H
  H -->|sim| C
  H -->|não| I(["O que não chegou, o supervisor<br/>encerra: perdido ou volta"])
```

1. **Receber transferência** → *Escaneie o número da transferência*.
2. Para cada item: item, lote, quantidade, *Escaneie onde vai deixar*,
   *Estado: digite bueno (bom) ou dañado (avariado)* (já vem "bueno"). Digite exatamente uma destas
   palavras: "bueno", "dañado", "good" ou "damaged"; palavras em português não são aceitas. O estado fica em **Mais dados**: se algo
   chegou avariado, toque ali antes de escanear onde vai deixar.

<!-- rf-diagrama-traspaso:inicio -->
<details>
<summary>Telas de "Receber transferência" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Receber transferência"])
  previo0["Escaneie o número da transferência"]
  previo_cmd[["Abre com inventory.transfer_receipt_start (uma vez)"]]
  p0["Escanear: Escaneie o item"]
  d1{"o item tem controle de lote?"}
  p1["Escanear: Lote · pode pular"]
  p2["Digitar número: Quantidade · sugerido: 1"]
  p3["Escanear: Escaneie onde vai deixar"]
  d4{"Tocou em 'Mais dados'?"}
  p4["Escrever: Estado: digite bueno (bom) ou dañado (avariado) · pode pular · fica em 'Mais dados' · sugerido: bueno"]
  comando[["Envia inventory.transfer_receive"]]
  fin(["Aviso verde: Recebidas «qty» de «sku» lote «lotCode» da transferência em «toLocationCode»."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo_cmd
  previo_cmd --> p0
  p0 --> d1
  d1 -->|"sim"| p1
  p1 --> p2
  d1 -->|"não"| p2
  p2 --> p3
  p3 --> d4
  d4 -->|"sim"| p4
  p4 --> comando
  d4 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p4
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-transfer-receive).

</details>
<!-- rf-diagrama-traspaso:fin -->

### 7.14 Kits e montagem

```mermaid
flowchart LR
  S(["O supervisor cria a ordem<br/>em Serviços VAS"]) --> A["Levar componentes: ordem,<br/>origem, componente, lote, quantidade"]
  A --> B["Montar kit: ordem, kits<br/>montados e lote do kit"]
  B --> C(["Kits no estoque"])
```

**Levar componentes**: ordem de montagem → origem → componente → lote →
quantidade. **Montar kit**: ordem de montagem → *Kits montados* → lote do kit.
O supervisor cria as ordens em **Serviços VAS**.

<!-- rf-diagrama-kits:inicio -->
<details>
<summary>Telas de "Levar componentes" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Levar componentes"])
  p0["Escanear: Escaneie a ordem de montagem"]
  p1["Escanear: Escaneie o endereço de origem"]
  p2["Escanear: Escaneie o componente"]
  d3{"o item tem controle de lote?"}
  p3["Escanear: Lote · pode pular"]
  p4["Digitar número: Quantidade"]
  comando[["Envia kit.stage"]]
  fin(["Aviso verde: Levadas «qty» de «sku» para a ordem «woNumber»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"sim"| p3
  p3 --> p4
  d3 -->|"não"| p4
  p4 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p4
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-kit-stage).

</details>

<details>
<summary>Telas de "Montar kit" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Montar kit"])
  p0["Escanear: Escaneie a ordem de montagem"]
  p1["Digitar número: Kits montados · sugerido: 1"]
  p2["Escanear: Lote do kit · pode pular"]
  comando[["Envia kit.build"]]
  fin(["Aviso verde: Montados «qty» kits da ordem «woNumber»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p2
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-kit-build).

</details>
<!-- rf-diagrama-kits:fin -->

### 7.15 Tempo indireto (mão de obra)

```mermaid
flowchart LR
  A(["Mão de obra → Meu tempo indireto"]) --> B["Motivo"]
  B --> C["Começar"]
  C --> D["Ao voltar: Concluir"]
  D --> E(["Conta no seu desempenho"])
  D -.->|foi registrado errado| F(["O supervisor anula"])
```

Quando você não está em uma tarefa do sistema (reunião, limpeza, espera,
treinamento, manutenção, descanso), registre isso para que a sua produtividade
seja medida direito: **Mão de obra → Meu tempo indireto**, escolha o motivo, **Começar** e,
ao voltar, **Concluir**. Em **Meu desempenho de hoje** você vê suas tarefas e tempos.

---

## 8. Supervisão: tarefas do dia

### 8.1 Início de turno (lista rápida)

```mermaid
flowchart LR
  P["Pátio"] --> R["Recebimento"] --> AP["Aprovações"] --> C["Contagens do dia ABC"] --> O["Ondas do turno"] --> T["Tarefas travadas"]
```

1. **Pátio**: o que há na portaria, quais docas estão livres, alertas urgentes.
2. **Recebimento**: recebimentos abertos, divergências e inspeções pendentes.
3. **Aprovações**: o que a sua equipe deixou esperando.
4. **Contagens e controle → Contagens**: gere as **Contagens do dia (programa ABC)**.
5. **Ondas**: planeje e libere as do turno.
6. **Tarefas**: quem está com o quê e o que está travado.

### 8.2 Painel de recebimento

```mermaid
flowchart TD
  A(["Recebimento aberto"]) --> B["Prévia do endereçamento"]
  B --> C{"Os destinos estão certos?"}
  C -->|não| D["Trocar destino"]
  D --> C
  C -->|sim| E["Liberar endereçamento"]
  A --> F["Fechar recebimento"]
  F --> G{"Houve diferenças?"}
  G -->|não| H(["Fechado"])
  G -->|sim| I["Divergências e investigações"]
  I -->|item desconhecido| J(["Identificar ou Devolver"])
  I -->|falta, sobra, avariado…| K(["Resolvida: escrever o que foi feito"])
  A -.->|o documento espera<br/>outra entrega| L(["Fechar com falta e motivo"])
  A -.->|inspeção pendente| M(["Qualidade: seção 10"])
```

![Recebimento: painel do supervisor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/recepcion.png?raw=true)

No topo ficam os indicadores: **Recebimentos abertos**, **Documentos
pendentes**, **Divergências abertas**, **Inspeções pendentes** e
**Endereçamentos pendentes**. Abaixo, cinco blocos:

| Bloco | O que você faz |
|---|---|
| **Recebimentos abertos** | **Endereçamento** abre a prévia do endereçamento; **Fechar** fecha o recebimento e anota as diferenças. |
| **Documentos pendentes** | Avisos e ordens que esperam outra entrega. **Prévia**, ou **Fechar com falta** (pede o motivo, por exemplo, *O fornecedor não vai enviar o que está pendente*). |
| **Endereçamento de …** (prévia) | Confira cada destino; mude o **Endereço de destino** e toque em **Trocar destino**; no final, **Liberar endereçamento**. |
| **Divergências e investigações** | Cada tipo com nome claro: *Falta*, *Sobra*, *Não estava no documento*, *Item desconhecido*, *Avariado*, *Recusado na doca*, *Código digitado (não leu)*, *Chegou atrasado*, *Validade curta*, *Temperatura*, *Lote diferente do anunciado*… Um item desconhecido se resolve com **Identificar** (digite o SKU com que ele já foi cadastrado) ou **Devolver**; o resto, com **Resolvida** (escreva o que foi feito). |
| **Inspeções de qualidade pendentes** | **Aprovar**, **Rejeitar** ou **Parcial** (veja a [seção 10](#10-qualidade-e-inspeção)). |

No celular:

![Recebimento no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/recepcion.png?raw=true)

### 8.3 Pedidos e ondas

```mermaid
flowchart TD
  A(["Pedidos abertos"]) --> C["Planejar onda: modelo, método,<br/>cliente, horário de corte"]
  C --> D["Prévia"]
  D --> E{"Faltas previstas?"}
  E -->|sim| F["Revisar o ressuprimento ou a<br/>decisão em caso de falta"]
  F --> G
  E -->|não| G["Planejar onda: aloca por<br/>FIFO, FEFO ou a sua regra"]
  G --> H{"Espera ressuprimento?"}
  H -->|não| I["Liberar: cria as tarefas de separação"]
  H -->|sim| J["Esperar ou liberar sem<br/>esperar ressuprimento"]
  J --> I
  I --> K(["Separação, embalagem e expedição"])
  G -.->|Cancelar com motivo| M(["O que foi separado volta com<br/>tarefas de reendereçamento"])
  A -.->|sem ondas| N["Liberação contínua"]
  N --> I
```

**Pedidos** mostra cada pedido com o seu status. Botões por linha:
**Alocar** (reserva estoque conforme FIFO, FEFO ou a regra do seu armazém) e
**Expedir** (quando está separado ou embalado). No topo há o **Planejar onda**
rápido: *Endereço de preparação*, *Método* (**Por pedido**, **Por lote
(vários pedidos juntos)**, **Por zona**) e **Planejar com pedidos abertos**.

| Computador | Celular |
|---|---|
| ![Pedidos](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/pedidos.png?raw=true) | ![Pedidos no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/pedidos.png?raw=true) |

A tela **Ondas** dá mais controle:

1. Em **Planejar uma onda**, escolha um **Modelo** (ou preencha os campos):
   *Endereço de preparação*, *Método* (por pedido, por lote, **Zona em
   revezamento**, **Carrinho (cluster, um contêiner por pedido)**), *Cliente*,
   *Horário de corte*, *Máximo de pedidos*.
2. Toque em **Prévia**: você verá tarefas por zona e **Faltas previstas**. Se
   houver, aparece *Há faltas previstas: revise o ressuprimento ou a decisão em caso de
   falta antes de liberar.*
3. Toque em **Planejar onda**.
4. Na lista **Ondas**: **Liberar** cria as tarefas de separação. Se a onda
   espera ressuprimento, **Liberar sem esperar ressuprimento**. **Detalhes** mostra
   tarefas por zona, faltas, exceções de separação e pedidos.
5. **Cancelar** uma onda pede motivo; o que foi separado volta ao seu endereço com
   tarefas de reendereçamento.

Você também pode trabalhar sem ondas com **Liberação contínua (sem onda) →
Liberar próximos pedidos**, e salvar **Modelos de onda** (código, nome,
preparação, método, cliente, horário de corte, pedidos por carrinho).

![Ondas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/olas.png?raw=true)

### 8.4 Tarefas

```mermaid
flowchart LR
  A(["Tarefa criada"]) --> B["Aberta"]
  B --> C["Com alguém"]
  C --> D(["Feita"])
  C -.->|Voltar ou fim de turno| B
  B -.->|não será mais feita| E(["Cancelar"])
```

**Tarefas** lista o trabalho aberto com tipo, status, prioridade, origem,
destino, item, lote, quantidade, feito e com quem está. Filtre por tipo
(a lista mostra as chaves `putaway` endereçamento, `pick` separação, `count`
contagem, `replenish` ressuprimento, `move` movimentação). **Cancelar** cancela uma
tarefa que não será mais feita.

| Computador | Celular |
|---|---|
| ![Tarefas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/tareas.png?raw=true) | ![Tarefas no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/tareas.png?raw=true) |

### 8.5 Contagens e controle de estoque

```mermaid
flowchart TD
  A(["Contagens do dia ABC, por evento<br/>ou inventário geral"]) --> B["Tarefas de contagem para o galpão"]
  A -.->|inventário geral| F["Endereços congelados<br/>até fechar"]
  B --> C["Diferenças a aprovar"]
  C --> D{"Há outra explicação?<br/>outro endereço, erro de registro"}
  D -->|sim| E["Rejeitar, pedir outra contagem<br/>ou corrigir: seção 13"]
  D -->|não| G["Aplicar: é um ajuste real"]
  G -->|grande em quantidade ou valor| H(["Pede aprovação"])
  G --> I(["Estoque ajustado"])
```

A tela **Contagens e controle** tem abas:

| Aba | Para quê | Botões |
|---|---|---|
| **Contagens** | Programa ABC e inventário geral | **Contagens do dia (programa ABC)**, **Buscar contagens por evento**, **Iniciar inventário geral** (congela os endereços: *ninguém poderá mover estoque ali até fechar*), em cada plano **Fechar** e **Cancelar**. |
| **Diferenças a aprovar** | O que foi contado contra o sistema | **Aplicar** (observação "Diferença de contagem revisada") ou **Rejeitar** (pergunta se você quer pedir outra contagem). |
| **Acurácia (IRA)** | Quão exato está o estoque | Somente leitura. |
| **Bloqueios** | Segurar item, lote, depositante ou endereço | **Bloquear** (motivo com 5 letras ou mais) e **Liberar** (outra pessoa). |
| **Transferências** | Envios entre armazéns | **Encerrar: perdido**, **Encerrar: volta**, **Cancelar**. |
| **Ressuprimento** | Descer da reserva para a separação | **Gerar ressuprimento**, **Urgente**; **Consolidar endereços meio vazios → Criar tarefa**. |

| Computador | Celular |
|---|---|
| ![Contagens e controle](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/control.png?raw=true) | ![Contagens e controle no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/control.png?raw=true) |

> [!IMPORTANT]
> Antes de **Aplicar** uma diferença, veja se a mercadoria está em outro
> endereço ou se houve um erro de registro. Aplicar uma diferença é um
> **ajuste** (perda ou achado real). Se foi erro humano, use **Rejeitar** e
> corrija a movimentação (veja a [seção 13](#13-corrigir-um-erro-sem-que-ele-vire-falta)).

### 8.6 Aprovações

```mermaid
flowchart TD
  A(["Alguém pede algo que<br/>precisa de ok"]) --> B["Fica pendente em Aprovações"]
  B --> C["Ler motivo e impacto"]
  C --> D{"Quem aprova?"}
  D -->|quem pediu| X1["Você não pode aprovar a sua<br/>própria solicitação"]
  D -->|outra pessoa| E{"É destrutiva?"}
  E -->|sim e sem segundo fator| X2["Entre com segundo fator"]
  X2 --> E
  E -->|não, ou com segundo fator| F{"Decisão"}
  F -->|Aprovar| G(["É executada na hora"])
  F -->|Rejeitar com motivo| H(["Nada é feito"])
```

Aqui chega o que outra pessoa pediu e precisa de ok: receber a mais,
ajustes grandes, anular um recebimento, destruir mercadoria, correções fora
do prazo, fechamentos parciais de carga.

1. Leia o motivo e o **impacto** (quantas unidades, de que valor).
2. **Aprovar** (com observação opcional) ou **Rejeitar** (pergunta por quê).
3. Ao aprovar, a ação é executada na hora.

| Computador | Celular |
|---|---|
| ![Aprovações](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true) | ![Aprovações no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/aprobaciones.png?raw=true) |

Se aparecer *Você não pode aprovar a sua própria solicitação: tem que ser outra pessoa.*,
passe para outro supervisor. Se aparecer *Para aprovar uma ação destrutiva,
você precisa ter entrado com segundo fator (MFA)*, ative o segundo fator,
saia e entre de novo.

### 8.7 Docas e cargas

```mermaid
flowchart TD
  A(["Agendar em Docas"]) -->|doca ocupada nesse horário| A
  A --> B["Criar carga com paradas<br/>na ordem de entrega"]
  B --> C["Atribuir pedidos a cada parada"]
  C --> D["Carregar caminhão com o coletor: 7.11"]
  D --> E["Número do lacre → Fechar carga"]
  E --> F{"Lacre válido e novo?"}
  F -->|não| X1["Formato diferente ou lacre<br/>já usado: outro lacre"]
  X1 --> E
  F -->|sim| G{"Todos os contêineres<br/>foram carregados?"}
  G -->|não| X2["Fechamento parcial com motivo<br/>e aprovação"]
  G -->|sim| H["Expedir"]
  X2 --> H
  H --> I(["Manifesto, carta porte e lista de carregamento"])
  E -.->|Reabrir| R["Rompe o lacre: use um novo"]
```

**Docas**: escolha *Dia*, *Doca*, *Tipo*, *Hora*, *Minutos* e *Referência*
(o aviso ou a expedição) e toque em **Agendar**. O sistema não deixa dois caminhões no
mesmo horário na mesma doca.

![Docas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/andenes.png?raw=true)

**Cargas**:

1. Crie a carga: *Número (vazio = automático)*, *Transportadora (código)*,
   *Veículo* (**Baú seco**, **Baú refrigerado**, **Plataforma**,
   **Utilitário**), *Peso máximo (kg)*, *Volume máximo (m³)*, *Posições de
   palete*, *Sai a partir de*, *Sai no máximo até* e as **Paradas, uma por
   linha, na ordem de entrega (a primeira é entregue primeiro)**. Toque em
   **Criar carga**.
2. Abra a carga com **Ver**. No topo você vê **Contêineres carregados**, **Peso**,
   **Posições de palete** e **Pedidos**.
3. **Atribuir à parada**: escolha a *Parada* e digite os *Pedidos
   (separados por vírgula)*.
4. O carregador coloca os contêineres no caminhão com **Carregar caminhão** no RF.
5. Digite o **Número do lacre** e toque em **Fechar carga**. Se faltarem
   contêineres, ela só fecha com *Motivo do fechamento parcial* e aprovação.
6. **Expedir**. Imprima o **Manifesto**, a **Carta porte / BOL** (carta porte é o documento
   mexicano que acompanha o transporte da carga) ou a **Lista de
   carregamento** com **Imprimir ou salvar PDF**.

Outros botões: **Descarregar contêiner** (com motivo), **Trocar doca**,
**Adicionar parada**, **Reabrir (rompe o lacre)** e **Cancelar carga** (os
pedidos ficam livres para outra).

| Computador | Celular |
|---|---|
| ![Cargas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cargas.png?raw=true) | ![Cargas no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/cargas.png?raw=true) |

Mensagens do lacre: *Informe o número do lacre para fechar a carga.*, *O
lacre … não tem o formato esperado…*, *O lacre … já foi usado na carga …
Um lacre não se reutiliza*, *… já foi rompido ao reabrir esta carga: use um
lacre novo.*

### 8.8 Devoluções, VAS e kits

```mermaid
flowchart TD
  A(["Autorizar RMA: pedido,<br/>motivo e itens"]) --> B{"Dentro do prazo?"}
  B -->|não| B1["Pede aprovação"]
  B -->|sim| C["Chega e é recebida: 7.12"]
  B1 --> C
  C --> D["A inspecionar"]
  D --> E{"Destino"}
  E --> F(["Voltar ao estoque disponível"])
  E --> G(["Recondicionar: cria serviço VAS"])
  E --> H(["Devolver ao fornecedor → Expedir"])
  E --> I(["Deixar em quarentena"])
  E --> J["Destruir"]
  J --> K(["Método, testemunha, nº do termo ou foto<br/>e aprovação de outra pessoa"])
```

**Devoluções**:

1. **Autorizar devolução (RMA)**: *Pedido original*, *Motivo* e *Itens:
   uma linha por item, "SKU, quantidade"*. Fora do prazo de devolução,
   pede aprovação.
2. **A inspecionar**: **Inspecionar** → quantidade, *Destino*
   (**Voltar ao estoque disponível**, **Recondicionar (cria serviço VAS)**,
   **Devolver ao fornecedor**, **Deixar em quarentena**, **Destruir (pede
   aprovação e evidência)**), motivo, endereço de destino → **Salvar decisão**.
   Para destruir, pede *Método de destruição*, *Testemunha* e *Nº do termo ou foto*.
3. **RMA**: **Fechar** (mesmo que falte mercadoria) ou **Cancelar**.
4. **Devoluções ao fornecedor**: **Expedir**.

![Devoluções](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/devoluciones.png?raw=true)

**Serviços VAS**: tarefas de **Etiquetar**, **Reetiquetar**, **Embrulhar para
presente** e **Montagem leve** com **Iniciar**, **Ficou apta**, **Não serve**,
**Concluir**. **Adicionar VAS a um pedido** (pedido, linha, serviço,
instruções). **Ordens de montagem e desmontagem** de kits.

![Serviços VAS](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/trabajo-vas.png?raw=true)

### 8.9 Estoque e "O que é este código?"

```mermaid
flowchart LR
  A(["Digitar ou escanear um código"]) --> B{"O que é?"}
  B -->|endereço| C["O que há nele"]
  B -->|item| D["Onde está e quanto há"]
  B -->|LPN| E["Seu conteúdo e histórico"]
  B -->|nada| F["Não encontrado"]
```

Em **Estoque**, digite qualquer código (endereço, item ou LPN) em
**O que é este código? (endereço, item ou LPN)** e toque em **Buscar**. Abaixo
fica a tabela de saldos com busca e **Exportar CSV**.

| Computador | Celular |
|---|---|
| ![Estoque](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/inventario.png?raw=true) | ![Estoque no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/inventario.png?raw=true) |

No celular são carregados os primeiros 100 saldos; para o resto, use a busca.

### 8.10 Indicadores e mão de obra

**Indicadores** mostra **Pedidos expedidos**, **No prazo**, **Atendimento
(fill rate)**, **Linhas perfeitas**, **Acurácia do estoque**, **Da doca ao
endereço**, **Pedidos abertos** e **Tarefas abertas**, além de ajustes por tipo,
pessoas e sugestões de mudança de endereço.

| Computador | Celular |
|---|---|
| ![Indicadores](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/indicadores.png?raw=true) | ![Indicadores no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/indicadores.png?raw=true) |

**Mão de obra** mostra o desempenho **Por pessoa e turno**, os **Padrões**
(segundos fixos, por unidade e por endereço para cada tipo de tarefa) e o
**Tempo indireto** (com **Anular** se foi registrado errado).

![Mão de obra](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/labor.png?raw=true)

---

## 9. Portaria e pátio

O pátio é o espaço entre a portaria de entrada e as docas.
Ali se estacionam carretas e contêineres em **vagas**, e o **manobrista** os
leva até a doca quando é hora de carregar ou descarregar.

```mermaid
flowchart LR
  E[Chega o caminhão] --> CI[Portaria: entrada]
  CI -->|agendamento, lacre e hora certos| CJ[Vaga atribuída]
  CI -->|sem agendamento ou fora do horário| ES[Em espera]
  CI -->|lacre diferente ou carregado sem lacre| RT[Retido]
  ES -->|supervisor libera| CJ
  RT -->|supervisor confere e libera| CJ
  CJ -->|tarefa do manobrista| PU[Doca]
  PU -->|descarga ou carga| CJ
  CJ --> SA[Portaria: saída com lacre]
```

### 9.1 Registrar uma entrada na portaria (RF)

1. Em **Coletor (RF)**, toque em **Portaria**.
2. *Escaneie ou escreva o número da carreta*.
3. *Transportadora* (código), ou **Pular**.
4. *Chegou carregada ou vazia?*: **Carregada** ou **Vazia**.
5. *Escaneie o lacre* (se veio carregada, quase sempre).
6. *Referência do agendamento (ASN ou expedição), se houver*.
7. *Placa* e *Nome do motorista*.
8. *Tipo de veículo*: **Carreta**, **Contêiner**, **Cavalo mecânico** ou **Caminhão**.
9. **Feito.** O sistema atribui uma vaga ou deixa na portaria se não houver lugar
   (*Não há vaga livre: o veículo fica na portaria até que uma seja liberada.*).

Se algo não bater, o veículo entra, mas fica **em espera** ou **retido**:

| Situação | Resultado |
|---|---|
| *Chegou sem agendamento.* | Fica em espera, é recusado ou é permitido, conforme o seu armazém. |
| *Chegou 45 min atrasado para o agendamento (tolerância 30 min).* / *Chegou … antes…* / *O agendamento … é do dia …, não de hoje* | Igual: conforme o seu armazém. |
| *O agendamento esperava o veículo … e chegou …* / *O agendamento é de outra transportadora.* | Em espera. |
| *Lacre 1234567 diferente do esperado 1234576.* | **Retido.** Não vai para a doca nem sai até que um supervisor confira. |
| *Chegou carregado e sem lacre.* | **Retido** (se o seu armazém exige lacre). |

> [!WARNING]
> Um lacre diferente pode ser um erro de digitação ou um sinal de que alguém
> abriu o baú no caminho. Não corte o lacre nem descarregue: avise o
> supervisor, que compara com os documentos e o libera em **Pátio →
> Veículos no pátio → Liberar**.

<!-- rf-diagrama-caseta:inicio -->
<details>
<summary>Telas de "Portaria" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Portaria"])
  p0["Escanear: Escaneie ou escreva o número da carreta"]
  p1["Escanear: Transportadora · pode pular"]
  p2["Escolher: Chegou carregada ou vazia?"]
  p3["Escanear: Escaneie o lacre · pode pular"]
  p4["Escanear: Referência do agendamento (ASN ou expedição), se houver · pode pular"]
  p5["Escrever: Placa · pode pular"]
  p6["Escrever: Nome do motorista · pode pular"]
  p7["Escolher: Tipo de veículo · sugerido: trailer"]
  comando[["Envia yard.check_in"]]
  fin(["Aviso verde: Entrada registrada: «number» («loadState»)."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> p3
  p3 --> p4
  p4 --> p5
  p5 --> p6
  p6 --> p7
  p7 --> comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p7
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-yard-check-in).

</details>
<!-- rf-diagrama-caseta:fin -->

### 9.2 Mover uma carreta (manobrista)

```mermaid
flowchart LR
  A(["Mover carreta"]) --> B["Pegar uma movimentação"]
  B --> C["Escanear a carreta"]
  C --> D["Onde ela está"]
  D --> E["Onde você deixou"]
  E --> F{"Doca livre?"}
  F -->|ocupada ou bloqueada| G["Rejeitado: escolha outra"]
  G --> E
  F -->|sim| H{"É o destino da tarefa?"}
  H -->|não| I["Motivo"]
  H -->|sim| J(["Movida"])
  I --> J
```

1. Toque em **Mover carreta** e pegue uma movimentação da lista.
2. *Escaneie a carreta*.
3. *Escaneie onde ela está (vaga ou doca)*.
4. *Escaneie onde você deixou*.
5. *Motivo, se não for o destino da tarefa*, ou **Pular**.

O sistema rejeita docas ocupadas ou bloqueadas.

<!-- rf-diagrama-patiero:inicio -->
<details>
<summary>Telas de "Mover carreta" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Mover carreta"])
  tarea["Pegue a tarefa na lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie a carreta"]
  p1["Escanear: Escaneie onde ela está (vaga ou doca)"]
  p2["Escanear: Escaneie onde você deixou"]
  d3{"toCode é diferente do que a tarefa pedia?"}
  p3["Escrever: Motivo, se não for o destino da tarefa · pode pular"]
  comando[["Envia yard.move_confirm"]]
  fin(["Aviso verde: Carreta «number» movida para «toCode»."])
  salida(["Sair para o menu"])
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não confere: aviso e escaneie de novo"| p0
  p0 --> p1
  p1 -.->|"não confere: aviso e escaneie de novo"| p1
  p1 --> p2
  p2 -.->|"não confere: aviso e escaneie de novo"| p2
  p2 --> d3
  d3 -->|"sim"| p3
  p3 --> comando
  d3 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p3
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-yard-move).

</details>
<!-- rf-diagrama-patiero:fin -->

### 9.3 A tela Pátio

```mermaid
flowchart TD
  A(["Saída: número e lacre"]) --> B{"Sai carregado?"}
  B -->|não| E(["Saída registrada"])
  B -->|sim| C{"Carga fechada e lacre<br/>igual ao registrado?"}
  C -->|sim| E
  C -->|não| D["Não deixe sair: confira"]
  R(["Veículo em espera ou retido"]) --> L["Supervisor: Liberar com motivo"]
  L --> P["Vaga ou doca"]
```

![Pátio: docas, vagas, alertas e movimentações](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/patio.png?raw=true)

No topo: **Veículos no pátio**, **Docas livres**, **Movimentações pendentes** e
**Alertas urgentes**. Depois, **Alertas**, **Docas** (com seu status, se é
refrigerada, seu agendamento), **Áreas do pátio** (vagas ocupadas) e **Na portaria,
sem vaga**. Abaixo, os formulários:

- **Entrada**: o mesmo que o cartão Portaria → **Registrar entrada**.
- **Pedir movimentação** (supervisão): *Número* e *Destino (doca, vaga ou
  "auto")* → **Criar tarefa para o manobrista**. Com `auto`, o sistema escolhe a
  doca livre adequada.
- **Saída**: *Número*, *Lacre* e, se sai carregado com o que trouxe, *Motivo* →
  **Registrar saída**. Um veículo carregado só sai com a carga fechada e o
  lacre lido igual ao registrado; se não, *O lacre lido … não confere
  com o registrado …: confira antes de deixar sair.*
- **Bloquear ou liberar doca**: *Doca*, *Motivo* → **Bloquear** /
  **Liberar** (rampa danificada, limpeza).
- **Movimentações pendentes** com **Cancelar**, e **Veículos no pátio** com
  **Liberar** (para veículo em espera ou retido; pede motivo).

![Pátio no celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/patio.png?raw=true)

---

## 10. Qualidade e inspeção

A Qualidade decide o que acontece com o que ficou **bloqueado**: mercadoria que entrou em
quarentena, que chegou com validade curta ou acima da temperatura (se o seu armazém a bloqueia em vez
de rejeitar), ou devoluções de clientes.

> [!IMPORTANT]
> Quem recebe não deve ser quem libera. O perfil Operação do galpão não pode
> dar parecer; dê à Qualidade um perfil com permissão de inspeção (Supervisão ou
> um perfil "Qualidade" criado em **Perfis e permissões**).

### 10.1 Dar o parecer de uma inspeção no coletor

```mermaid
flowchart TD
  A(["Inspecionar"]) --> B["Escanear a inspeção INS-…"]
  B --> C{"Já tem parecer ou o<br/>endereçamento está pela metade?"}
  C -->|sim| X["Aviso: não dá para dar o parecer"]
  C -->|não| D{"Parecer"}
  D -->|aprovado| E(["Sai da quarentena com<br/>sua tarefa de endereçamento"])
  D -->|parcial| F["Quantidade aprovada e rejeitada:<br/>somam o que foi inspecionado"]
  D -->|rejeitado| G["O que foi rejeitado vai para: avariado<br/>ou devolver ao fornecedor"]
  F --> G
  G --> H["Motivo obrigatório"]
  H --> I(["O rejeitado fica avariado ou<br/>pronto para devolver"])
  F -.-> E
```

1. Toque em **Inspecionar**.
2. *Escaneie a inspeção (INS-…)*: a etiqueta ou o número que o recebimento dá.
3. *Parecer*: botões **Aprovada**, **Rejeitada** ou **Parcial**.
4. Se for parcial: *Quantidade aprovada* e *Quantidade rejeitada* (devem somar o que foi
   inspecionado e nenhuma pode ser zero).
5. *O que foi rejeitado vai para*: **Avariado** ou **Devolver ao fornecedor**.
6. *Motivo / observação*: obrigatória se você rejeitar algo. Fica em **Mais dados**:
   toque ali antes de escolher o *Parecer* e a observação aparece no final.
7. **Feito.** O que foi aprovado sai da quarentena com sua tarefa de endereçamento; o que foi
   rejeitado fica como avariado ou pronto para devolver.

<!-- rf-diagrama-inspeccion:inicio -->
<details>
<summary>Telas de "Inspecionar" passo a passo (gerado a partir do motor do coletor)</summary>

```mermaid
flowchart TD
  inicio(["Toque em Inspecionar"])
  p0["Escanear: Escaneie a inspeção (INS-…)"]
  p1["Escolher: Parecer"]
  d2{"result é partial?"}
  p2["Digitar número: Quantidade aprovada (se for parcial) · pode pular"]
  d3{"result é partial?"}
  p3["Digitar número: Quantidade rejeitada (se for parcial) · pode pular"]
  d4{"result é rejected ou partial?"}
  p4["Escolher: O que foi rejeitado vai para · pode pular"]
  d5{"Tocou em 'Mais dados'?"}
  p5["Escrever: Motivo / observação · pode pular · fica em 'Mais dados'"]
  comando[["Envia receipt.inspection_decide"]]
  fin(["Aviso verde: Inspeção «inspectionNumber»: «result»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> d3
  d2 -->|"não"| d3
  d3 -->|"sim"| p3
  p3 --> d4
  d3 -->|"não"| d4
  d4 -->|"sim"| p4
  p4 --> d5
  d4 -->|"não"| d5
  d5 -->|"sim"| p5
  p5 --> comando
  d5 -->|"não"| comando
  comando -.->|"o servidor rejeita: aviso vermelho e corrija"| p5
  comando --> fin
  fin -.->|"próximo"| p0
  fin --> salida
```

Detalhes de cada tela na [referência de fluxos](../../../referencia/flujos-rf.md#flujo-inspect).

</details>
<!-- rf-diagrama-inspeccion:fin -->

### 10.2 Dar o parecer no computador

É o mesmo fluxo de [10.1](#101-dar-o-parecer-de-uma-inspeção-no-coletor),
em **Recebimento → Inspeções de qualidade pendentes**.

```mermaid
flowchart LR
  A(["Inspeção pendente"]) --> B{"Botão"}
  B -->|Aprovar| C(["Sai da quarentena"])
  B -->|Rejeitar| D{"Vai ser devolvido ao fornecedor?"}
  D -->|sim| E(["Pronto para devolver"])
  D -->|não| F(["Avariado"])
  B -->|Parcial| G(["Quantidades aprovada e rejeitada"])
```

Em **Recebimento → Inspeções de qualidade pendentes**: **Aprovar**,
**Rejeitar** (pergunta *Vai ser devolvido ao fornecedor? (Cancelar = marca
como avariado)* e o motivo) ou **Parcial**.

Mensagens: *A inspeção INS-… já tem parecer*, *O endereçamento de INS-… está
pela metade: termine-o antes de dar o parecer ou devolver.*, *Indique o que fazer com
o que foi rejeitado…*, *Explique o motivo da rejeição na observação.*

### 10.3 Bloquear e liberar

```mermaid
flowchart LR
  A(["Bloqueios"]) --> B["Tipo: item, lote,<br/>depositante ou endereço"]
  B --> C["Código e motivo"]
  C --> D["Bloquear: deixa de ser alocado<br/>a pedidos"]
  D --> E{"Quem libera?"}
  E -->|quem bloqueou| X["Não é permitido"]
  E -->|outra pessoa| F(["Liberar com motivo"])
```

Para impedir a saída de algo sem movê-lo (recall de lote, suspeita de
contaminação, reclamação do cliente):

1. **Contagens e controle → Bloqueios**.
2. Escolha o tipo: **Item**, **Lote**, **Depositante** ou **Endereço**.
3. Digite o código (e o lote) e o **Motivo**.
4. **Bloquear**. O que está bloqueado deixa de ser alocado a pedidos.
5. Para soltar: **Liberar** e responda *Por que está liberando?*. Quem faz isso deve ser
   **outra pessoa**, diferente de quem bloqueou.

### 10.4 Devoluções e destruição

```mermaid
flowchart LR
  A(["Destruir"]) --> B["Método, testemunha e<br/>nº do termo ou foto"]
  B --> C{"Outra pessoa aprova?"}
  C -->|sim| D(["Destruído, com evidência"])
  C -->|não| E(["Não é destruído"])
```

A inspeção de devoluções está explicada em [8.8](#88-devoluções-vas-e-kits).
Destruir sempre pede evidência (método, testemunha, número do termo ou foto) e a
aprovação de outra pessoa.

---

## 11. Auditoria

O perfil **Auditoria (somente leitura)** vê tudo e não pode mudar nada.

### 11.1 O log e sua cadeia

```mermaid
flowchart LR
  A(["Auditoria"]) --> B["Filtrar e exportar"]
  A --> C["Verificar a cadeia"]
  C --> D{"Íntegra?"}
  D -->|sim| E(["Cadeia íntegra"])
  D -->|não| F(["Diz em qual registro se rompeu:<br/>avise a Administração"])
```

**Auditoria** mostra quem fez o quê e quando. Cada registro é encadeado
ao anterior: se alguém alterar o histórico, a verificação detecta.

1. Entre em **Auditoria**. A tabela mostra os últimos 300 registros: data,
   pessoa, ação, o que foi alterado e como estava antes e depois.
2. Filtre por pessoa, ação ou data com a busca da tabela, e baixe o
   que precisar com **Exportar CSV**.
3. Toque em **Verificar a cadeia**. O resultado diz se a cadeia está íntegra
   ou em qual registro se rompeu.

![Auditoria](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/auditoria.png?raw=true)

### 11.2 O que conferir

| Pergunta | Onde |
|---|---|
| Quanto estoque foi ajustado e por quê? | **Relatórios personalizados** → fonte *Movimentações de estoque*, filtre por categoria. |
| Quantas correções foram erro humano e não falta? | O mesmo relatório: coluna *É correção* e categoria `human_error`. |
| Quão exato está o estoque? | **Contagens e controle → Acurácia (IRA)** e **Indicadores**. |
| Quem aprovou o quê? | **Aprovações** e **Auditoria**. |
| Alguém entrou fora de hora ou errou muitas senhas? | **Segurança → Alertas abertos**. |
| O que mudou nas regras do armazém? | **Configurações** (cada valor diz de que nível saiu) e o histórico de **Regras próprias**. |

![Relatórios personalizados](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reportes.png?raw=true)

Em **Relatórios personalizados** você escolhe a fonte, as colunas e os filtros, vê a
**Prévia** e baixa em **Excel** ou **CSV**. Os relatórios salvos se
**Abrem** com um toque.

---

## 12. O que fazer em cada exceção no galpão

### 12.1 Tabela rápida

As exceções de separação, que são as mais comuns, em uma só árvore:

```mermaid
flowchart TD
  A(["Você vai separar e algo não bate"]) --> B{"O que aconteceu?"}
  B -->|há menos| C["Informar falta, na tarefa"]
  B -->|não há nada| D["Cartão Endereço vazio"]
  B -->|peguei a mais| E["Cartão Separei a mais"]
  B -->|está avariado| F["Cartão Item avariado"]
  B -->|está em outra posição| G["Cartão Separar de outro endereço"]
  B -->|não há e existe substituto| H["Cartão Substituir item"]
  B -->|separei por engano| I["Cartão Desfazer separação"]
  C --> Z(["O sistema reatribui, pede contagem<br/>e deixa tudo registrado"])
  D --> Z
  F --> Z
  G --> Z
  E -->|fora da tolerância| E1(["Devolva o excedente<br/>ao endereço"])
  H -->|o cliente não aceita substitutos| H1(["Não se substitui"])
  I --> I1(["Volta ao seu endereço e<br/>a tarefa fica pendente"])
```

| Aconteceu isto | Faça isto | O que o sistema faz |
|---|---|---|
| **Falta ao separar**: há menos do que a tarefa pede | Na tarefa, **Informar falta** e responda *Quantas unidades você encontrou em …?* | Pega o que há, libera o resto, procura outro endereço, pede contagem desse endereço e, se não houver mais, aplica a decisão em caso de falta (expedir parcial, pendente ou cancelar linha). |
| **Endereço vazio** | Cartão **Endereço vazio** → mesma tarefa → escaneie o endereço → comentário. | Cria uma contagem, reatribui esta e as outras tarefas que apontavam para lá. Só aceita o endereço da tarefa. |
| **Separação a mais**: você pegou a mais | Cartão **Separei a mais** → mesma tarefa → endereço, item, lote, *Quantidade que você pegou* (duas vezes) → **sim**. | Se o seu armazém tem tolerância, aceita e registra o excedente. O que o pedido não leva, você devolve fisicamente ao mesmo endereço (no sistema, nunca saiu de lá); só fica no pedido se o cliente aceita receber a mais. Sem tolerância, aparece *Só faltam N para separar nesta tarefa.*; se você passar da tolerância, *…a tolerância de separação a mais é X: devolva o excedente ao endereço.* Nos dois casos, devolva o que está a mais e confirme a quantidade correta em **Separar**. |
| **Você separou por engano** (outro pedido, outra quantidade) | Cartão **Desfazer separação** → mesma tarefa → quantidade que você devolve (duas vezes) → o que aconteceu. | Devolve a quantidade ao seu endereço com uma movimentação de estorno e a tarefa fica pendente. Se já está embalado, primeiro tire da caixa. |
| **Item avariado** no endereço | Cartão **Item avariado** → mesma tarefa → endereço, item, unidades avariadas, qual é a avaria. | Passa para o status avariado no mesmo lugar (a Qualidade decide) e reatribui a partir de outro estoque. |
| **Você encontrou em outra posição** | Cartão **Separar de outro endereço** → mesma tarefa → endereço de onde você retira, item, quantidade, motivo. | Passa a reserva para esse endereço e confirma. |
| **Falta o item e há substituto** | Cartão **Substituir item** → endereço do substituto, substituto, lote, quantidade, motivo. | Só se o substituto está cadastrado e o cliente o aceita (*O cliente deste pedido não aceita substitutos.*). |
| **Item desconhecido** ao receber | Cartão **Item desconhecido**. | Bloqueia e abre uma investigação. |
| **Chegou avariado** | Em **Receber**: *Quantas vieram avariadas* e motivo; se você não aceita, **Recusar na doca** com o motivo **Avariado**. | O que está avariado entra como avariado, ou não entra e fica como reclamação. |
| **Endereço cheio** ao endereçar | Na tarefa, **Endereço cheio**. | Sugere outro e anota. |
| **O endereço não serve** (temperatura, perigoso, mistura, peso) | Leia a mensagem e procure outro endereço. | Não move nada. |
| **Origem sem saldo** no ressuprimento | Na tarefa, **Origem sem saldo**. | Move o que há, pede contagem, procura outra origem. |
| **Fim de turno no meio da tarefa** | **Deixar pela metade** (endereçamento) ou **Voltar** (solta a tarefa). | O que falta fica livre para outra pessoa. |
| **O código não lê** | Digite o código; se disser *Aqui é preciso escanear…*, use a câmera ou peça para reetiquetar. | No recebimento, anota como *Código digitado (não leu)*. |
| **Você escaneou algo diferente do esperado** | Escaneie de novo; se tiver certeza, escaneie mais uma vez. | O servidor valida e rejeita se não corresponder. |
| **Lacre diferente** na portaria | Não corte o lacre. Avise o supervisor. | Retém o veículo até que o liberem. |
| **Contêiner de outra carga** | Não carregue. | Diz de qual carga e parada é. |
| **A embalagem não bate** | Leia o que falta ou sobra; abra a caixa certa. | Não conclui o pedido até bater. |
| **Diferença grande na contagem** | Nada: outra pessoa vai recontar. | Pede recontagem. |
| **Ficou pendente de aprovação** | Continue com o resto e avise o seu supervisor. | Aguarda em **Aprovações**. |
| **Uma regra do seu armazém pede um dado extra** (por exemplo, uma segunda leitura) | Informe o que a tela pede. | Reenvia com o dado. Isso não funciona sem rede. |
| **O palete passa da altura ou do peso** ao fechar | Tire uma camada ou troque o tipo de palete. | Diz qual limite e de quem é. |

### 12.2 Sem rede e conflito ao sincronizar

```mermaid
flowchart TD
  A(["O sinal cai"]) --> B["Ponto vermelho: Sem conexão"]
  B --> C["Você continua com suas tarefas salvas"]
  C --> D["Cada confirmação fica em Não enviados"]
  D --> E{"O sinal voltou?"}
  E -->|não| C
  E -->|sim| F["É enviado sozinho, sem duplicar"]
  F --> G{"Outra pessoa pegou ou<br/>concluiu essa tarefa?"}
  G -->|não| H(["Aplicado"])
  G -->|sim| I["Conflito ao sincronizar:<br/>o estoque não foi movimentado<br/>duas vezes"]
  I --> J(["Conferir com o supervisor<br/>e Remover da lista"])
  C -.->|abrir novo recebimento, dado de uma<br/>regra própria ou aprovar| K["Precisa de rede: espere o sinal"]
```

Se o sinal cair (câmara fria, fundo do armazém, pátio):

1. O ponto no topo fica vermelho: **Sem conexão**.
2. **Continue trabalhando.** As tarefas que você já tinha salvas aparecem com o aviso
   *Sem rede: você está trabalhando com suas tarefas salvas às 10:42. O que você confirmar
   é enviado sozinho quando o sinal voltar.*
3. Cada confirmação aparece em amarelo: *Sem sinal: ficou salvo e será enviado
   sozinho quando a rede voltar.*
4. No topo aparece a nuvem com o número de pendências.
5. Quando o sinal volta, tudo é enviado sozinho e **nunca é duplicado**. Se quiser
   forçar, vá em **Não enviados → Tentar de novo agora**.

![Não enviados: o que foi registrado sem sinal](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/pendientes.png?raw=true)

**Conflito ao sincronizar.** Se, enquanto você estava sem sinal, outra pessoa pegou ou
concluiu a mesma tarefa, ao reconectar você verá em vermelho *Conflito ao
sincronizar. Uma confirmação não foi aplicada: outra pessoa já pegou ou concluiu essa
tarefa. O estoque não foi movimentado duas vezes.* com os detalhes (item e
endereço).

1. Não separe essa tarefa de novo.
2. Veja com o seu supervisor o que aconteceu com a mercadoria que está na sua mão
   (se você a pegou, ela volta ao endereço ou se usa **Desfazer separação**).
3. Em **Não enviados**, toque em **Remover da lista** no conflito.

> [!NOTE]
> Sem rede não funcionam os passos que precisam consultar algo no servidor
> na hora: abrir um novo recebimento, o dado extra que uma regra própria pede ou
> aprovar. O resto é salvo e enviado depois.

---

## 13. Corrigir um erro sem que ele vire falta

Um erro de registro (você digitou 100 em vez de 10, escaneou o lote
errado, deixou em outro endereço) **não é uma falta**. Se for ajustado
como perda, o estoque bate, mas os indicadores mentem e alguém
acaba pagando por uma perda que não existiu. Por isso o sistema separa:

| Tipo | Quando | Como fica |
|---|---|---|
| **Correção** (erro humano) | A mercadoria física está certa; o registro não. | A movimentação original é revertida e a correta é registrada. Categoria *erro humano*, ligada à movimentação original. |
| **Ajuste** (diferença real) | Mercadoria se perdeu, quebrou ou apareceu. | Ajuste com motivo (perda, avaria, achado). Acima de certa quantidade ou valor, pede aprovação. |

### 13.1 Escolha a ferramenta certa

| Erro | Ferramenta | Quem |
|---|---|---|
| Você moveu, endereçou ou recebeu errado uma quantidade, lote, item ou endereço | **Comandos → movement.correct** | Você, se for sua e recente; se não, pede aprovação. |
| Você separou a mais, a menos ou para o pedido errado | Cartão **Desfazer separação** | Você (se foi você que separou) ou um supervisor. |
| Você recebeu uma linha errada e ela ainda está na doca | **Comandos → receipt.correct_line** | Supervisão. |
| Você registrou um recebimento inteiro por engano | **Comandos → receipt.void** (pede aprovação) | Supervisão. |
| Validade ou data de fabricação registrada errada | **Comandos → inventory.lot_update** | Supervisão. |
| Você contou errado | **Diferenças a aprovar → Rejeitar** e peça outra contagem | Supervisão. |
| Você pôs algo na caixa errada | **pack.remove**, **pack.move** ou **pack.unpack** em Comandos | Embalagem ou supervisão. |
| Você carregou um contêiner no caminhão errado | **Cargas → Descarregar contêiner** | Supervisão (o carregador também pode, com `load.unload_container`). |
| O sistema mostra uma carreta em outra vaga | **Comandos → yard.correct_location** | Pátio ou supervisão. |
| Palete mal montado | **Desmontar palete**, ou **Comandos → lpn.reopen** / **lpn.unnest** | Galpão ou supervisão. |

### 13.2 Corrigir uma movimentação passo a passo

```mermaid
flowchart TD
  A(["Erro de registro"]) --> B["Número da movimentação"]
  B --> C["Comandos → movement.correct:<br/>motivo e dado correto"]
  C --> D["Simular: não salva"]
  D --> E{"O resultado é o esperado?"}
  E -->|não| C
  E -->|sim| F["Executar"]
  F --> G{"É sua, de menos de 12 h<br/>e de 50 unidades ou menos?"}
  G -->|sim| H(["Feito: original revertida<br/>e correta registrada"])
  G -->|não| I["Pendente de aprovação<br/>por outra pessoa"]
  I --> H
  F -.->|já é correção ou<br/>já foi corrigida| X(["Aviso: corrija a original"])
```

Exemplo: você moveu 100 latas de atum de `S-01-01-01` para `S-02-01-01` e, na
verdade, eram 10.

1. Consiga o **número da movimentação**. O seu supervisor o vê em **Relatórios
   personalizados → Movimentações de estoque** (coluna *Número*), filtrando pelo seu
   usuário, item e hora. Se você fez a movimentação em **Comandos**, o
   número vem no resultado (`movementId`).
2. Entre em **Comandos** e digite `movement.correct` na busca.
3. No formulário:
   - **movementId**: o número.
   - **reason**: o que aconteceu, com 5 letras ou mais ("Registrei 100 em vez de 10").
   - **replacement → qty**: `10` (o correto). Se o erro foi no destino,
     use **toLocationCode**; se foi no lote, **lotCode**; se foi no item, **sku**.
4. Toque em **Simular (não salva)** e confira se o resultado é o que você espera.
5. Toque em **Executar**.
6. Se aparecer **Feito.**, a movimentação original foi revertida e a correta,
   registrada. Se aparecer *Ficou pendente de aprovação por outra pessoa.
   Corrigir a movimentação 4812 (registrada por outra pessoa)*, espere a aprovação.

![Comandos: formulário de um comando com Simular e Executar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/comandos.png?raw=true)

Quando pede aprovação (valores de fábrica, o seu armazém pode mudá-los):

- A movimentação foi registrada por **outra pessoa**.
- Passaram-se mais de **12 horas** (prazo de correção).
- São mais de **50 unidades**.

Mensagens: *Essa movimentação já é uma correção; corrija a original.* e *A
movimentação … já foi corrigida.*

> [!WARNING]
> Não use **Ajuste** para consertar um erro de registro, nem **Correção** para
> esconder uma perda real. As duas ficam na auditoria com quem, quando
> e por quê.

---

## 14. Versões visuais e regras do seu armazém

**Aparência.** Em **Personalizar**, a Administração escolhe um tema ou monta o
seu: nome e logotipo, cores, **Tipografia**, **Tamanho da letra**,
**Arredondamento** e **Densidade**, para toda a organização ou só para um armazém.
O sistema não deixa salvar combinações ilegíveis (ele confere o contraste).

![Personalizar: aparência e telas RF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

| Tema | Pensado para | Manual com esse tema |
|---|---|---|
| Grafite | Geral (este manual) | Este |
| Botica | Farmácia | [farmacia.md](farmacia.md) |
| Glaciar | Cadeia fria | [frio.md](frio.md) |
| Pasarela | Moda e e-commerce | [moda.md](moda.md) |
| Taller | Autopeças | [refacciones.md](refacciones.md) |
| Bosque, Oceano, Areia, Noite, Obra, Mercado | Outros ramos e turnos noturnos | — |

**Telas RF.** Em **Personalizar → Telas RF** se muda a ordem dos
passos, os textos, os valores padrão e quais passos opcionais aparecem, e se
toca em **Validar** antes de salvar.

**Regras.** O que muda de um armazém para outro (FIFO ou FEFO, validade mínima por
cliente, tolerâncias, temperatura, o que se guarda junto de quê) é configurado em
**Configurações**, **Regras de armazenagem** e **Regras próprias**, sem programar. Como
criar, testar e ativar uma regra própria está no
[manual de regras próprias](../../manual-reglas-propias.md); usuários, configurações e
backups, no [manual de administração](../../manual-administracion.md).

---

## 15. Como pedir a uma IA que adapte este manual ou o sistema

Você pode dar este manual (e, se quiser, o do nicho mais parecido com o seu) a uma IA
como o Claude e pedir que ela o adapte ao seu armazém. Funciona melhor se você der
dados concretos e pedir que ela não invente botões.

Exemplo de instrução:

```text
Estou passando o manual do usuário padrão do almacen-abierto e o de frigorífico.
Adapte para o meu armazém: distribuidora de mercearia e bebidas em Monterrey,
2 docas, porta-paletes seletivo com palete americano 48x40, uma zona de bebidas
alcoólicas com gaiola e vasilhame retornável que volta das lojas.

Regras:
- Use exatamente os nomes de botões e mensagens do manual; não invente
  telas. Se algo da minha operação não existir no manual, marque como
  "pendente de configurar" em uma lista no final.
- Troque os exemplos pelos meus produtos: Coca-Cola 600 ml (caixa com 24),
  água Ciel 1 L (pacote com 6), Corona lata 355 ml (12 pack).
- Escreva para operadores sem formação técnica, com passos numerados curtos.
- Acrescente uma seção "O que muda no meu armazém" com as regras que seria
  preciso cadastrar em Configurações ou Regras próprias (FEFO, validade mínima,
  zona de alcoólicos), explicadas passo a passo.
```

Para adaptar o **sistema** (não só o manual), peça à IA que proponha
as configurações e regras próprias e teste primeiro com **Simular (não salva)** ou
com a simulação de **Regras próprias** antes de ativá-las. O **Assistente**
do menu Análise também responde perguntas sobre os seus dados (*Que lotes
vencem este mês?*) e, se propuser uma mudança, ele só a simula: quem decide é você.
O botão **Assistente** na barra do topo abre o mesmo assistente como chat
em qualquer tela: ele também orienta você passo a passo com este manual e ajuda
a entender um erro (veja [o manual do chatbot](../chatbot.md), com um
[guia com capturas de cada função](../chatbot.md#guia-com-capturas-cada-função-passo-a-passo)).
Quem administra muda os fluxos do coletor e os processos do sistema
no [Editor de fluxos](../disenador.md): se você notar uma mudança no seu coletor, ela veio
de lá e pode ser desfeita.

> [!WARNING]
> Não cole senhas, chaves nem dados pessoais de clientes em uma IA
> externa. Para adaptar o manual bastam nomes de produtos, medidas e regras.

---

## 16. Perguntas frequentes

**Posso apagar uma movimentação que fiz errado?**
Não. Nada se apaga. Corrige-se com uma movimentação que reverte a anterior
([seção 13](#13-corrigir-um-erro-sem-que-ele-vire-falta)).

**Por que não vejo o cartão Receber (ou qualquer outro)?**
O seu perfil não o tem, ou o armazém escolhido no topo não é o correto.

**O sistema diz "Feito.", mas não vejo a mudança em Estoque.**
Se você estava sem sinal, ficou em **Não enviados** e será enviado quando a rede voltar. Se
ficou pendente de aprovação, será aplicado quando for aprovado.

**Por que ele não me deixa endereçar no endereço que eu quero?**
Porque quebra uma regra (temperatura, capacidade, mistura, perigoso). A
mensagem diz qual. Se você quer mesmo outro endereço válido, informe o motivo.

**O que é melhor, escanear a unidade ou a caixa?**
O que o seu armazém tiver cadastrado. Se você escanear a caixa e ela estiver
cadastrada com seu fator (por exemplo, `CJA` = 48 latas), a quantidade vai em caixas.

**Por que a contagem não me diz quanto deveria haver?**
Porque é às cegas: se você soubesse o número, tenderia a "encontrá-lo".

**Caiu uma recontagem para mim, fiz algo errado?**
Não necessariamente. Houve uma diferença maior que a tolerância e outra pessoa
precisa confirmar.

**Posso trabalhar com o celular pessoal?**
Tecnicamente, sim; se a sua empresa permitir, use a câmera para escanear.

**Como mudo o idioma ou aumento a letra?**
Em **Minha conta** para o idioma (fica guardado na sua conta) e o alto contraste. O tamanho da letra quem muda é a
Administração, em **Personalizar**.

**Quem vê o que eu faço?**
O seu supervisor vê suas tarefas e tempos, e a Auditoria vê tudo o que altera
dados, com hora e usuário.

---

## 17. Glossário

| Termo | O que significa |
|---|---|
| **ABC** | Classificação de itens por importância (A são os que mais giram ou mais valem). Define de quanto em quanto tempo são contados. |
| **Ajuste** | Mudança no estoque por uma diferença física real (perda, avaria, achado). |
| **Doca** | Porta do armazém onde se carrega ou descarrega um caminhão. |
| **ASN** | Aviso antecipado de embarque: o fornecedor avisa o que manda, quanto, em quais paletes e com quais lotes. |
| **Vaga** | Lugar do pátio onde se estaciona uma carreta. |
| **Carga** | Um caminhão com suas paradas e os contêineres que vão nele. |
| **Portaria** | Entrada e saída de veículos, onde se conferem lacre, placa e agendamento. |
| **Cluster (carrinho)** | Separar vários pedidos em um percurso, cada um no seu contêiner. |
| **Contagem às cegas** | Contar sem ver quanto o sistema diz. |
| **Correção** | Estorno de um erro de registro; não conta como falta. |
| **Cross-dock** | O que entra e sai sem ser guardado. |
| **Quarentena** | Status ou endereço onde a mercadoria espera o parecer; não pode ser separada. |
| **Detalhe do LPN** | O que um LPN traz: item, lote, validade, série e quantidade. |
| **Depositante** | A quem pertence o estoque (em um 3PL, cada cliente). |
| **FEFO** | O primeiro a vencer é o primeiro a sair. |
| **FIFO** | O primeiro a entrar é o primeiro a sair. |
| **IRA** | Acurácia do estoque: que porcentagem do que foi contado coincidia com o sistema. |
| **Lote** | Grupo de unidades fabricadas juntas; é rastreado para recalls. |
| **LPN** | Etiqueta de um contêiner (palete, caixa, tote). Pode trazer outros LPN dentro. |
| **LPN filho (sub-LPN)** | Um LPN que vai dentro de outro, como uma caixa em seu palete. |
| **Perda** | Redução real do estoque (venceu, quebrou, sumiu). |
| **Onda** | Grupo de pedidos liberados juntos para separação. |
| **Manobrista** | Quem move carretas no pátio. |
| **Preparação (staging)** | Lugar onde se junta o que foi separado antes de embalar ou carregar. |
| **Ressuprimento** | Descer mercadoria da reserva para o endereço de separação. |
| **Bloqueio** | Trava em um item, lote, depositante ou endereço para que não seja separado. |
| **RF** | Terminal de radiofrequência: o coletor com leitor. Aqui, a tela Coletor. |
| **RMA** | Autorização de devolução de um cliente. |
| **RTV** | Devolução ao fornecedor. |
| **Lacre** | Trava numerada de plástico ou metal que fecha o baú do caminhão. |
| **SKU** | Código do item. |
| **SSCC** | Número de 18 dígitos que identifica um palete ou caixa (padrão GS1). |
| **Tarefa** | Trabalho atribuível: endereçar, separar, contar, ressuprir, mover carreta. |
| **TI × HI** | Caixas por camada (TI) pelo número de camadas (HI) em um palete. |
| **Tolerância** | Quanto se aceita a mais ou a menos sem pedir aprovação. |
| **Unidade de medida (UOM)** | PZA, CJA, KG… Cada item tem uma base e outras com seu fator. |
| **VAS** | Serviços de valor agregado: etiquetar, embrulhar, montar kits. |
