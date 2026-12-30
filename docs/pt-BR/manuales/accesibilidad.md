<!-- fuente: docs/manuales/accesibilidad.md 6471291243f7 -->
# Manual de acessibilidade

[Español](../../manuales/accesibilidad.md) · [English](../../en/manuales/accesibilidad.md) · [简体中文](../../zh-CN/manuales/accesibilidad.md) · [日本語](../../ja/manuales/accesibilidad.md) · **Português** · [Deutsch](../../de/manuales/accesibilidad.md)

A meta do almacen-abierto é cumprir o **WCAG 2.2 nível AA** na web e no
coletor RF. Este manual diz quais ajudas existem, como são ativadas, como são testadas e
o que falta comprovar em equipamentos reais.

Para quem é: operação do galpão, supervisão e quem administra a
instalação. A parte técnica (arquivos e testes) está no final.

## 1. Onde cada ajuda é ativada

```mermaid
flowchart LR
  A(["Minha conta → Acessibilidade"]) --> B["Contraste, letra, animações,<br/>bipe, vibração, voz, aviso de sessão"]
  B --> C["Aparece na hora"]
  C --> D{"Há rede?"}
  D -->|sim| E(["Salvo para a pessoa:<br/>a acompanha em qualquer aparelho"])
  D -->|não| F["Salvo no dispositivo"]
  F --> E
```

Quase tudo está em **Minha conta → Acessibilidade** (menu *Você → Minha conta*, ou o
link "Ajudas de acessibilidade" no rodapé do menu do Coletor). Cada alteração aparece na
hora e fica salva para a pessoa: ela a acompanha em qualquer coletor, celular ou
computador com que entrar. Se não houver rede, fica salva no dispositivo e
é enviada depois.

| Ajuda | Para que serve | Padrão | Como ativar |
|---|---|---|---|
| Contraste | Alto contraste claro (preto sobre branco) ou escuro (branco e amarelo sobre preto), além dos temas da organização. Bordas grossas, links sublinhados, foco bem visível. | Igual ao sistema operacional: se o telefone ou o computador pedir mais contraste, ativa sozinho | Minha conta → Acessibilidade → Contraste |
| Tamanho da letra | Aumenta toda a letra e os botões até o dobro, por cima do tamanho que a organização definiu. Também respeita o tamanho da letra do telefone ou do navegador. | 100 % | Minha conta → Acessibilidade → Tamanho da letra |
| Remover animações | Sem transições nem movimento | Igual ao sistema operacional | Minha conta → Acessibilidade |
| Bipe ao ler | Agudo e curto = leitura certa. Dois tons graves = erro. Dá para distinguir sem olhar a tela. | Ligado | Minha conta → Acessibilidade → Coletor: som e vibração (com volume e botões de teste) |
| Vibração | Vibra curto ao ler certo e três vezes ao falhar | Ligada | Mesmo lugar. O Safari no iPhone não deixa páginas web vibrarem: ali só toca o som |
| Voz: ler a instrução | Cada passo do coletor é lido em voz alta ("Escaneie o endereço A 01 02") | Desligada | Minha conta → Acessibilidade → Coletor: voz. Com velocidade ajustável e botão "Testar voz" |
| Voz: confirmar falando | Dizer o dígito de controle do endereço, os últimos 4 do item, a quantidade ou "pronto" em vez de escanear | Desligada. Só aparece se o navegador conseguir ouvir | Mesmo lugar |
| Aviso de sessão | Avisa antes de a sessão terminar e permite continuar conectado com um botão | O que a organização definir (5 minutos) | Minha conta → Acessibilidade → Tempo de sessão |

Quem administra define para toda a organização, em **Configurações**:

| Configuração | O que faz | Valor padrão |
|---|---|---|
| `security.session_hours` | Horas que uma sessão dura desde que se entra ou se estende (1 a 24) | 12 (ou a variável `SESSION_HOURS`) |
| `security.session_warning_minutes` | Minutos antes de expirar em que o aviso aparece (1 a 120). Cada pessoa pode pedir outro valor | 5 |

Uma sessão nunca dura mais de 7 dias desde a entrada, mesmo que seja estendida
muitas vezes. Estender fica registrado na auditoria (`auth.session_extend`).

## 2. Coletor RF

- **Uma coisa de cada vez.** Cada passo pede um único dado. O campo de leitura
  recebe o foco sozinho, assim o leitor do coletor (que funciona como teclado) escreve ali
  sem tocar na tela.
- **Botões grandes.** Tudo o que se toca no coletor mede pelo menos
  44 × 44 px (o WCAG pede 24; 44 é nossa meta para uso com luvas). Há um teste
  automático que mede isso.
- **Sem gestos obrigatórios.** Não é preciso deslizar, fazer pinça nem manter
  pressionado. Tudo é feito com um toque, com o teclado ou com um acionador
  (switch).
- **O resultado é anunciado.** "Feito.", os avisos e os erros são lidos pelo
  leitor de tela assim que aparecem (os erros interrompem). O
  nome do campo inclui a instrução: "Leitura: Escaneie o endereço A-01".
- **Progresso.** A barra de progresso diz "Passo 2 de 4" ao leitor de tela.
- **Equipamentos conectados.** No alto do coletor aparece, em texto e não só por
  cor, qual leitor ou balança está conectado (*Balança: 1.250 kg (estável)*).
  Conectar e desconectar são anunciados; o peso não (muda muitas vezes por
  segundo e não deixaria ouvir mais nada). O que um leitor USB ou de anel
  lê entra no mesmo campo, com o mesmo bipe. Veja
  [Conectar um equipamento](equipos/conectar-un-equipo.md).

### Separação por voz

```mermaid
flowchart TD
  A(["Passo do coletor"]) --> B["É lido em voz alta"]
  B --> C{"Confirmar falando ativo e<br/>o fluxo não exige escanear?"}
  C -->|não| S["Escanear como sempre"]
  C -->|sim| D["Ouve: dígito de controle, últimos 4,<br/>quantidade, pronto ou opção"]
  D --> E{"Coincide?"}
  E -->|sim| F(["Mesmo comando que com leitor;<br/>o servidor valida igual"])
  E -->|não| G["Tom de erro e o motivo"]
  G --> D
  G -.-> S
  S --> F
  A -.->|Alt+R| B
```

1. Minha conta → Acessibilidade → Coletor: voz → marque "Ler cada instrução
   em voz alta". Teste com "Testar voz" e ajuste a velocidade.
2. Se o navegador conseguir ouvir, aparece "Confirmar falando". Marque.
3. No coletor, cada passo é lido sozinho. Ao terminar a leitura, ele ouve. Diga:
   - em um endereço: seu **dígito de controle** (dois algarismos impressos na
     etiqueta do porta-palete) ou o código completo;
   - em um item, lote ou contêiner: seus **últimos 4 caracteres** ou o
     código completo;
   - em uma quantidade: o número ("doze" ou "um dois"), ou **"pronto"** para
     aceitar a quantidade que a tarefa propõe;
   - em uma escolha (motivo, estado): o nome da opção.
4. Se não coincidir, toca o erro e é dito o porquê. Você pode falar de novo
   com "Confirmar por voz" ou simplesmente escanear.
5. **Alt+R** (ou o botão "Repetir instrução") lê o passo de novo.

Regras que não mudam com a voz:

- É só outra forma de registrar **o mesmo dado**. O comando que chega ao
  servidor é idêntico e o servidor o valida como sempre.
- Onde o armazém exige escanear (variante com `requireScan`), a voz lê a
  instrução, mas **não** aceita confirmações faladas.
- **Dígito de controle.** São dois algarismos calculados a partir do código do endereço
  (função `checkDigits` em `apps/web/src/lib/voice.ts`). Aparecem em
  **Endereços** (coluna `control_voz`) e saem no CSV para serem impressos nas
  etiquetas de porta-palete. Não são secretos: só evitam confirmar de memória sem
  estar diante do endereço.
- **Privacidade.** No Chrome, Edge e Android, o reconhecimento de voz costuma
  enviar o áudio ao serviço do fabricante do navegador. Se sua política não
  permitir isso, deixe a confirmação falada desligada (a leitura em voz alta é
  feita no próprio dispositivo).

| Navegador | Ler em voz alta | Confirmar falando |
|---|---|---|
| Chrome / Edge (desktop e Android, incluindo coletores RF com Android) | Sim | Sim |
| Safari (iPhone, iPad, Mac) | Sim | Sim em versões recentes; se não existir, a opção não aparece |
| Firefox | Sim | Não: a opção não aparece e tudo continua por escaneamento |

## 3. Teclado, acionadores (switch) e foco

```mermaid
flowchart LR
  A(["Tela nova"]) --> B["Foco no título"]
  B --> C["Primeiro Tab: pular para o conteúdo"]
  C --> D["Tab entre controles na ordem de leitura"]
  D --> E["Enter ou Espaço ativam"]
  E --> F(["O acionador percorre o mesmo que o Tab"])
  D -.->|aviso de sessão| G["Alt+X: continuar conectado"]
```

Tudo pode ser usado sem mouse nem tela sensível ao toque.

| Tecla | O que faz |
|---|---|
| Tab / Shift+Tab | Controle seguinte / anterior, na ordem em que a tela é lida |
| Primeiro Tab de cada tela | "Pular para o conteúdo": salta o menu |
| Enter | Confirma a leitura (o coletor o envia sozinho); ativa links e botões |
| Espaço | Ativa o botão ou a caixa de seleção com foco |
| Setas | Movem dentro de listas, barras e tabelas com foco (as tabelas longas rolam com as setas) |
| Esc | Fecha o menu do celular e devolve o foco ao botão do menu |
| Alt+R | Coletor: repetir a instrução (voz e leitor de tela) |
| Alt+X | Continuar conectado quando aparece o aviso de sessão |

Mais detalhes:

- O foco sempre aparece: um anel de dois tons (escuro e de destaque) que se
  distingue sobre fundos claros e escuros. A barra superior fixa não cobre o
  elemento com foco.
- Ao mudar de tela, o foco vai para o título da nova tela.
- Os cabeçalhos das tabelas são botões: ordenam com Enter ou Espaço e o
  leitor diz se a ordem é crescente ou decrescente.
- Com o menu do celular fechado, seus links saem da ordem do Tab.
- **Acionadores (switch).** Os sistemas de acesso por acionador (Controle
  Assistivo do iOS, Acesso com interruptor do Android) percorrem os mesmos
  controles que o Tab e os ativam como o Enter, então funcionam igual.

## 4. Leitores de tela

| Leitor | Plataforma | Estado |
|---|---|---|
| NVDA | Windows, com Chrome ou Firefox | Revisado na teoria (papéis, nomes, regiões dinâmicas segundo WAI-ARIA e axe). **Falta testar com uma pessoa usuária.** |
| JAWS | Windows | Igual ao NVDA. **Falta testar.** |
| VoiceOver | macOS (Safari) e iPhone/iPad | Revisado na teoria. **Falta testar em dispositivo real**, especialmente o aviso de sessão e "Feito." repetido. |
| TalkBack | Android e coletores RF com Android | Revisado na teoria. **Falta testar em um coletor RF real**, com o leitor escrevendo no campo enquanto o TalkBack fala. |
| Narrador | Windows | Sem revisão. |

O que é anunciado:

- Resultado de cada comando do coletor ("Feito.", "Sem sinal: ficou
  salvo…", erros do servidor). Erros: na hora. O resto: quando o
  leitor termina o que estava dizendo.
- "Você leu X, não coincide com o esperado", "Aqui é preciso escanear, não digitar".
- O aviso de que a sessão vai terminar, o último minuto e "Sessão estendida até
  …".

## 5. Letra, zoom e cores

- Todo o tamanho vem de `rem`: respeita o tamanho da letra do telefone ou do
  navegador e o zoom até 200 % sem cortar texto nem criar rolagem horizontal
  (há um teste automático com a letra no dobro no coletor e em Minha conta).
- O texto secundário (cinza) é calculado para não ficar abaixo de 4.5:1 contra o fundo
  em nenhum tema. Antes, seis dos onze temas ficavam entre 4.2 e 4.4:1.
- A tela de Aparência (Personalizar) já avisava se um tema próprio fica
  ilegível, e o servidor recusa contrastes menores que 4.5:1.
- Windows no modo "Alto contraste" do sistema: o app usa as cores do
  sistema para o foco e a barra de progresso.
- Se você tiver ativado o alto contraste pessoal, a prévia de
  Personalizar → Aparência aparece com o seu contraste, não com o tema que você está
  editando. Para revisar um tema, coloque Contraste em "Normal".

## 6. Como é testado

```mermaid
flowchart LR
  A(["Cada CI"]) --> B["axe WCAG 2.2 A e AA em telas,<br/>coletor, alto contraste e assistente"]
  B --> C["44 px, letra a 200 %,<br/>só teclado, aviso de sessão"]
  C --> D{"Violação séria ou crítica?"}
  D -->|sim e não está em EXCEPCIONES| X(["CI em vermelho"])
  D -->|não| E(["Verde"])
  E -.->|o axe vê a metade| F["Testes com pessoas: seção 7"]
```

- **Automático (cada CI):** `apps/e2e/tests/accesibilidad.spec.ts` usa
  `@axe-core/playwright` (motor axe da Deque) com as regras do WCAG 2.0, 2.1 e
  2.2 A e AA. Falha com qualquer violação de impacto sério ou crítico em:
  entrada, Galpão, Tarefas, Estoque, Recebimento, Pedidos, Ondas, Endereços,
  Configurações, Personalizar, Auditoria, Relatórios, Perfis, Comandos, Minha conta, o
  coletor (menu, fluxo Mover e um erro), o aviso de sessão, os dois modos de
  alto contraste, a tela Equipamentos e cada passo do assistente "Conectar um
  equipamento" (cartões, pergunta com ajuda, dados com erros, token e teste de
  balança). Além disso, mede os 44 px do coletor, a letra a 200 %, o
  uso completo do coletor só com teclado e o aviso de sessão com
  "Continuar conectado".
- **Com outro tema (onda 6):** a mesma revisão se repete com um tema
  "radical" (`docs/temas/radical.json`: escuro, letra de máquina de escrever,
  cantos retos, CSS próprio) nas 14 telas, no coletor e no fluxo
  Mover completo, para demonstrar que mudar a aparência não quebra fluxos nem
  acessibilidade. Os testes buscam papéis, rótulos e textos, não classes CSS.
  Os pacotes de tema passam por um validador que recusa o que quebraria
  estas regras: [manual de temas](temas.md).
- **Primeira execução no CI (onda 4):** o axe encontrou abas sem `role="tab"`
  em Endereços (e o mesmo padrão em Regras → Ocupação). Foram corrigidas no
  app: cada aba diz qual está aberta (`aria-selected`). Na mesma
  revisão, a lista de Comandos (que rola) agora recebe foco e cada
  comando é um botão, e a prévia de Aparência tem `role="group"`
  para que seu nome seja válido.
- **Exceções:** se uma regra ainda não puder ser cumprida, ela entra na lista
  `EXCEPCIONES` desse teste com o motivo; aparece como anotação no
  relatório de cada execução. Hoje a lista está vazia.
- **Servidor:** `apps/server/test/accesibilidad.test.ts` (preferências por
  pessoa, validação, auditoria, duração e extensão de sessão, limite de
  7 dias). **Web:** `apps/web/src/lib/voice.test.ts` (como se interpreta o
  que é dito) e `apps/web/src/lib/devices.test.ts` (leitura de balanças e
  leitores HID). O assistente de equipamentos também é percorrido com teclado em
  `apps/e2e/tests/equipos.spec.ts` (o foco vai para o título de cada passo e para o
  primeiro campo com erro).
- O axe encontra mais ou menos a metade dos problemas de acessibilidade. O
  resto precisa de pessoas: veja a seção 7.

## 7. O que falta comprovar no mundo real

- Uma pessoa que use cada leitor de tela da tabela da seção 4
  percorrendo recebimento, separação e contagem.
- Coletor RF Android real (Zebra, Honeywell ou similar) com luvas, TalkBack e
  o bipe em um armazém barulhento. Confirmar que o volume é suficiente.
- Separação por voz com barulho de empilhadeira e com sotaques regionais; medir
  quantas confirmações faladas são entendidas de primeira.
- Imprimir o dígito de controle nas etiquetas de porta-palete (hoje sai na
  tela de Endereços e no seu CSV; o modelo ZPL de etiquetas de
  endereço ainda não o inclui).
- Leitores de tela com o aviso de sessão enquanto o leitor do coletor escreve.
- As telas que não estão na lista do axe (por exemplo Regras próprias,
  Integrações, Migração) foram revisadas só manualmente; convém incluí-las.

## 8. Para quem programa

| Peça | Arquivo |
|---|---|
| Preferências (dispositivo e servidor) | `apps/web/src/lib/a11y.ts` |
| Anúncios (regiões `aria-live`) | `apps/web/src/lib/announce.ts` |
| Voz: ler, ouvir, dígito de controle | `apps/web/src/lib/voice.ts`, `apps/web/src/rf/VoiceAssist.tsx` |
| Aviso de sessão | `apps/web/src/components/SessionTimer.tsx` |
| Tela de preferências | `apps/web/src/components/AccessibilityPrefs.tsx` |
| Cores de alto contraste e texto secundário legível | `apps/web/src/lib/theme.ts`, `apps/web/src/styles.css` (seção "Accesibilidad") |
| Comando e consulta | `me.set_accessibility`, `view.my_accessibility` em `apps/server/src/modules/accessibility.ts` |
| Sessão | `GET /api/auth/session`, `POST /api/auth/session/extend` em `apps/server/src/http/app.ts` |
| Coluna de preferências | migração `150_accesibilidad.sql` (`wms.app_user.a11y_prefs`) |

Regras para telas novas: todo campo com `<label>` ou `aria-label`; botões
só com ícone com `aria-label`; avisos com `Notice` (já é região dinâmica);
nada de `px` para letra; testar com Tab antes de terminar; e adicionar a
tela a `PANTALLAS_ADMIN` no teste de acessibilidade.
