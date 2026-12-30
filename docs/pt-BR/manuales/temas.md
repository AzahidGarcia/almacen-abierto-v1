<!-- fuente: docs/manuales/temas.md 24a1f8d55cc5 -->
# Mudar a aparência sem quebrar nada (temas e pacotes de tema)

[Español](../../manuales/temas.md) · [English](../../en/manuales/temas.md) · [简体中文](../../zh-CN/manuales/temas.md) · [日本語](../../ja/manuales/temas.md) · **Português** · [Deutsch](../../de/manuales/temas.md)

Para quem não programa (seção 2) e para quem programa ou pede a mudança a
uma IA (seções 3 a 7). Se você só quer a resposta curta, leia a seção 1.

## 1. Mudar a aparência afeta o sistema?

Depende de **como** se muda:

| Como se muda | Afeta fluxos, acessibilidade ou testes? | Por quê |
|---|---|---|
| Personalizar → Aparência (cores, letra, logo, arredondamento, densidade) | Não | Só muda variáveis CSS. O servidor recusa cores que não ficam legíveis (`ui.theme`, contraste 4.5:1). |
| Um **pacote de tema** (.json) feito por um designer ou uma IA, carregado na mesma tela | Não, se passar na verificação | O pacote só pode mudar variáveis e CSS limitado. O validador (`lib/themePackage.ts`, o mesmo no servidor, no app e em `pnpm tema:validar`) recusa o que quebra contraste, foco, tamanhos do coletor ou avisos. |
| Um desenvolvedor ou uma IA **edita o código** do app (componentes, `styles.css`) | Pode afetar | Pode remover rótulos ou papéis, diminuir botões, esconder avisos ou colocar cores sem contraste. A rede de segurança são os testes (seção 7); é preferível um pacote de tema. |

A regra de ouro: **um tema muda a aparência do app, nunca o que ele faz**. Os
fluxos (o que cada tela pede, qual comando roda, o que é validado) vivem no
servidor e no motor do coletor; um tema não mexe neles.

Evidência (onda 6):

- **O que estava acoplado a estilos e foi corrigido.** Os testes buscavam
  classes CSS (`.tiles .tile`, `.prompt`, `.rf-head h1`, `.rf .actions`): um
  redesenho que renomeasse classes os quebrava sem que nada falhasse de verdade.
  Agora buscam papéis e nomes: o menu do galpão é um grupo «Fluxos do galpão»,
  o passo atual do coletor é um cabeçalho e os botões do passo são o
  grupo «Ações do passo» (`apps/e2e/tests/helpers.ts`). O mesmo vale para o
  roteiro de capturas.
- **Cores fixas que foram removidas.** Contêineres usava uma variável que não
  existia (`--line`, caía em cinza fixo) e verde e vermelho escritos à mão; o
  desenho do palete, a prévia de documentos de Cargas, a linha
  escolhida de Comandos e os avisos e etiquetas de estado de `styles.css` tinham
  cores avulsas. Agora tudo sai de variáveis (`styles.css`, bloco `:root`).
- **Prova de que um tema radical não quebra nada.** `accesibilidad.spec.ts` ›
  «tema radical» carrega `docs/temas/radical.json` (escuro, letra de máquina de
  escrever, cantos retos, bordas pontilhadas e CSS próprio) e roda o axe nas
  14 telas de administração, no menu do galpão e no fluxo Mover completo,
  mais a medida de 44 × 44 px do coletor. Passa porque os testes não
  dependem de classes nem de cores.
- **Validador com testes.** `apps/server/test/temas.test.ts` (8 testes) e
  `apps/web/src/lib/themes.test.ts`: os 11 temas prontos e os exemplos passam;
  o que esconde alertas, tira o foco, diminui o coletor ou carrega arquivos de
  outros sites é recusado com o motivo em espanhol.

O que **muda** com outro tema: as capturas dos manuais foram tiradas com
os temas de cada nicho, então vão parecer diferentes da sua tela. E se um
desenvolvedor modificar componentes na cópia dele, cada atualização do
projeto pode trazer conflitos ao juntar o código: com um pacote de tema não
há nada a juntar.

## 2. Para quem não programa

### Mudar cores e logo

1. Entre como administrador e abra **Personalizar** (menu Administração).
2. Em **Aplicar a**, escolha toda a organização ou só o armazém atual.
3. Em **Temas prontos**, escolha um como ponto de partida (Grafite, Bosque,
   Oceano, Areia, Noite e os de nicho).
4. Ajuste **Cores**, **Letra e forma** e envie seu **Logo** (PNG, JPEG ou WebP,
   menos de 150 KB). Tudo aparece na hora, só na sua tela.
5. Se alguma cor não ficar legível, aparece em vermelho «contraste … é preciso pelo menos
   4.5:1» e o botão **Salvar aparência** fica desativado. Mude essa cor.
6. **Salvar aparência**: a partir desse momento toda a equipe a vê.
   **Desfazer alterações** volta ao que foi salvo.

### Usar um pacote de tema que enviaram a você

1. Em **Personalizar**, desça até **Pacote de tema (arquivo)**.
2. Em **Arquivo do pacote (.json)**, escolha o arquivo.
3. O sistema o verifica na hora:
   - «passou na verificação de acessibilidade»: pode ser usado;
   - «Este pacote não pode ser usado» e uma lista: cada item diz o que corrigir
     (mande-a para quem o fez);
   - «Confira também»: avisos que não impedem o uso.
4. **Testar só neste dispositivo**: só você vê, mais ninguém. No alto de cada
   tela aparece «Você está vendo o tema de teste…» com o botão
   **Remover tema de teste**.
5. Se gostar, **Salvar pacote para todos**. Para voltar, **Remover o
   pacote de todos**.
6. **Baixar o tema atual como pacote** dá a você um arquivo com as suas cores
   para entregar a um designer ou a uma IA como ponto de partida.

Se alguém tiver ativado o **alto contraste** (Minha conta → Acessibilidade), verá
alto contraste mesmo que haja um pacote: a necessidade de uma pessoa vem antes
da marca.

```mermaid
flowchart TD
  A[Arquivo .json do designer ou da IA] --> B[Personalizar → Pacote de tema]
  B --> C{Passou na verificação?}
  C -- Não --> D[Lista do que é preciso corrigir] --> A
  C -- Sim --> E[Testar só neste dispositivo]
  E --> F{Você gostou?}
  F -- Não --> G[Remover tema de teste]
  F -- Sim --> H[Salvar pacote para todos]
  H --> I[Cada tela o recebe com view.theme]
  I --> J{A pessoa usa alto contraste?}
  J -- Sim --> K[Vê alto contraste]
  J -- Não --> L[Vê o pacote]
```

## 3. As camadas da aparência (para quem programa)

De baixo para cima; cada camada vale mais que a anterior:

1. **Tokens** (`apps/web/src/styles.css`, bloco `:root`): todas as variáveis
   de cor, tipografia, espaçamento, raios, sombras e tamanhos mínimos. As
   regras abaixo só usam `var(--...)`.
2. **Tema** (configuração `ui.theme`, editor de Aparência, `lib/theme.ts`): seis
   cores base, letra, arredondamento, densidade, tamanho e logo. A partir delas são calculadas
   as cores derivadas (`--muted` com 4.5:1 garantido, `--border`,
   `--soft`, `--on-primary`...).
3. **Pacote de tema** (configuração `ui.theme_package`, ou um de teste no
   dispositivo, `localStorage["tema-prueba"]`): variáveis livres e CSS limitado.
4. **Preferências da pessoa** (Minha conta → Acessibilidade): o alto contraste
   substitui cores e desliga o pacote; o tamanho da letra dela (`--user-scale`)
   multiplica tudo.

```mermaid
flowchart LR
  T[styles.css :root<br/>tokens] --> U[ui.theme<br/>cores e letra]
  U --> P[ui.theme_package<br/>variáveis e CSS]
  P --> R[Preferências da pessoa<br/>alto contraste, letra]
  R --> V[O que se vê]
```

Sem recompilar: o tema e o pacote são salvos como configurações da
organização ou do armazém (com `setting.set`, auditado) e o app os lê ao
entrar (`view.theme`). Não é preciso construir nem implantar o app.

## 4. O pacote de tema

Um arquivo JSON. Exemplos prontos em [docs/temas/](../../temas/):
`plantilla.json` (todos os campos com os valores de fábrica) e
`radical.json` (o do teste).

| Campo | Obrigatório | O que é |
|---|---|---|
| `formato` | sim | Sempre `1` |
| `nombre` | sim | Até 60 letras |
| `descripcion` | não | Até 300 letras |
| `tema` | não | O mesmo que o editor: `primary`, `accent`, `background`, `surface`, `text`, `nav` (`#rrggbb`), `brandName`, `font` (`sistema`, `humanista`, `geometrica`, `condensada`, `serif`), `radius` (0 a 24), `density` (`comfortable` ou `compact`), `fontScale` (0.85 a 1.6) |
| `variables` | não | Só as livres (tabela abaixo) |
| `css` | não | CSS de decoração, até 20 000 caracteres, com as regras da seção 4 |

### O que pode ser mudado livremente

| Variável | Valor | Para quê |
|---|---|---|
| `--font`, `--mono` | lista de fontes (`Georgia, serif`) | Tipografia geral e de códigos |
| `--shadow` | sombra CSS ou `none` | Sombra dos cartões |
| `--weight-strong` | 400 a 900 | Espessura dos títulos |
| `--ok`, `--err`, `--warn`, `--on-danger` | `#rrggbb` | Cores de estado e texto do botão de perigo |
| `--ok-soft`/`--ok-ink`, `--err-soft`/`--err-ink`, `--warn-soft`/`--warn-ink` | `#rrggbb` | Fundo e texto de avisos e etiquetas |
| `--brand-mark-bg` | `#rrggbb` | Fundo atrás do logo |

E em `css`: bordas, sombras, espaçamento de cartões e cabeçalhos, sublinhados,
maiúsculas de etiquetas, fundos com `var(--...)`... tudo o que for decoração.

### O que não pode ser mudado (o validador recusa)

- **Tamanhos mínimos**: `--target-min`, `--target-touch` (44 px), `--rf-target`,
  `--rf-input`, `--check-size`; nem `height`, `width`, `min-*`, `max-*`,
  `padding`, `font-size` ou `line-height` em botões, campos, links, blocos
  ou no coletor (`.rf`). A letra é mudada com `tema.fontScale`.
- **Foco**: `--focus-*`, nem `outline: none` nem `box-shadow: none` em `:focus`.
- **Avisos, alertas e estado**: não podem ser escondidos (`display: none`,
  `visibility: hidden`, `opacity: 0`, `clip`...) `[role=alert]`,
  `[role=status]`, `aria-live`, `.notice`, `.badge`, `.sr-only`, o link
  «Pular para o conteúdo» nem o aviso de sessão. Esconder outra coisa só gera aviso.
- **Cores base e derivadas por variável** (`--primary`, `--text`,
  `--muted`...): vão em `tema`, onde seu contraste é medido.
- **Letra base**: `font-size` em `html` ou `:root` (quebra a letra de cada
  pessoa).
- **Nada externo nem código**: `@import`, `url(...)`, `@font-face`,
  `expression(`, `javascript:`, o sinal `<`, sequências de escape com `\`.
  O logo é enviado em Aparência; uma fonte que não esteja instalada no equipamento
  aparece com a seguinte da lista.
- **Contraste**: texto sobre fundo e cartões, botões, menu, destaque, links e
  cores de estado em 4.5:1 (WCAG 1.4.3). Se uma regra do CSS trouxer `color` e
  `background` em `#rrggbb`, também é medida. O destaque sobre os cartões
  abaixo de 3:1 só gera aviso (WCAG 1.4.11).

## 5. Validar, testar e carregar

Validar um arquivo (sai com código 1 se for recusado):

```bash
pnpm tema:validar docs/temas/radical.json mi-tema.json
# OK    docs/temas/radical.json («Radical (ejemplo de prueba)»)
# FALLA mi-tema.json («Mi tema»)
#   error: CSS: «.rf button» cambia el tamaño de algo que se toca («min-height: 30px»)...
#   aviso: CSS: hay colores escritos a mano...
```

As linhas de comentário acima mostram a saída do comando tal como ela aparece (em espanhol).

Carregar:

- **Tela**: Personalizar → Pacote de tema (seção 2).
- **API** (o mesmo que a tela faz): as cores e a letra com
  `setting.set` `{ "key": "ui.theme", "scopeKind": "org", "value": { ...tema, "preset": "personalizado" } }`
  e o resto (sem `tema`) com
  `setting.set` `{ "key": "ui.theme_package", "scopeKind": "org", "value": { "formato": 1, "nombre": "...", "variables": {...}, "css": "..." } }`.
  Para removê-lo, `setting.clear` com a mesma chave. Também por armazém
  (`"scopeKind": "warehouse", "scopeCode": "MX1"`).
- Ao salvar, o servidor verifica o pacote; ao entregá-lo (`view.theme`), ele o
  mede de novo com o tema vigente desse armazém. Se já não ficar legível com
  ele, não o entrega e o app aparece só com o tema.

## 6. Pedir a uma IA (ou a um desenvolvedor)

Prompt sugerido (copie e complete o que está entre colchetes):

```text
Faça um pacote de tema para o almacen-abierto (um WMS web). Quero que ele fique
[descreva o estilo: cores da marca, sério/amigável, claro/escuro...].

Regras (se não forem cumpridas, o sistema o recusa):
- Entregue SÓ um arquivo JSON com este formato: docs/temas/plantilla.json
  (formato 1, nombre, descripcion, tema, variables, css). Guia completo:
  docs/manuales/temas.md, seções 4 e 5.
- Cores base em "tema" como #rrggbb; contraste mínimo de 4.5:1 do texto sobre
  fundo e cartões, dos botões, do menu, do destaque e dos links
  (em temas escuros os links usam o destaque).
- Em "variables" só: --font, --mono, --shadow, --weight-strong, --ok, --err,
  --warn, --on-danger, --ok-soft, --ok-ink, --err-soft, --err-ink, --warn-soft,
  --warn-ink, --brand-mark-bg.
- Em "css" só decoração e sempre com var(--...) para cores. Proibido:
  mudar tamanhos de botões, campos, links ou do coletor (.rf), tirar o
  foco, esconder avisos/alertas/estado, font-size em html, @import, url(),
  @font-face, o sinal < e escapes com \.
- Não mude o HTML nem os componentes: só o pacote.
No final, diga o que você mudou e por quê, e me lembre de validá-lo com
`pnpm tema:validar archivo.json`.
```

Se em vez de um pacote você for **mudar o código** (componentes ou
`styles.css`), peça também:

- usar só `var(--...)` (nada de cores fixas nem `style={{ color: ... }}`);
- conservar papéis, rótulos e textos (`aria-label`, cabeçalhos, `role="group"`
  «Flujos de piso» e «Acciones del paso», regiões `role="alert"` e
  `role="status"`), porque o leitor de tela e os testes dependem deles;
- não mexer nos tokens protegidos (`--target-*`, `--rf-*`, `--check-size`,
  `--focus-*`);
- rodar os testes da seção 7 antes de entregar.

## 7. Quais testes rodar

| O quê | Comando | Quando |
|---|---|---|
| Validar o pacote | `pnpm tema:validar archivo.json` | Sempre |
| Validador e temas prontos | `pnpm --filter @almacen/web test` e, com Postgres, `cd apps/server && pnpm exec vitest run test/temas.test.ts` | Se você mudar o validador ou os temas |
| Fluxos e axe com o **seu** pacote | `TEMA_ARCHIVO=../../mi-tema.json pnpm --filter @almacen/e2e e2e accesibilidad --project=desktop-chromium` (o caminho é a partir de `apps/e2e`) | Antes de salvá-lo para todos, se você puder rodar o Playwright |
| Tudo (fluxos, telas, acessibilidade) | `pnpm --filter @almacen/e2e e2e` | Se você mudou código do app |

O teste «tema radical» do CI faz o mesmo com `docs/temas/radical.json`:
carrega o pacote só nesse navegador, roda o axe em 14 telas e no
coletor, percorre o fluxo Mover completo e mede se tudo o que se toca no
coletor continua medindo pelo menos 44 × 44 px.

Código: `apps/web/src/lib/themePackage.ts` (cópia exata de
`apps/server/src/core/theme-package.ts`; `temas.test.ts` verifica que sejam
iguais), `apps/web/src/lib/theme.ts` (aplica tema e pacote),
`apps/web/src/pages/Appearance.tsx` (tela), configuração `ui.theme_package` em
`apps/server/src/modules/ui.ts`.
