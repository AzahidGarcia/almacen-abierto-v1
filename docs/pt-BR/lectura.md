<!-- fuente: docs/lectura.md 0f0fd9ef204f -->
# Leitura rápida: entender o projeto lendo o mínimo

[Español](../lectura.md) · [English](../en/lectura.md) · [简体中文](../zh-CN/lectura.md) · [日本語](../ja/lectura.md) · **Português** · [Deutsch](../de/lectura.md)

Este documento explica como o almacen-abierto está organizado para que uma pessoa
nova ou um assistente de IA saiba o que ele faz, onde fica cada coisa e como
mudá-la sem gastar tempo nem tokens lendo demais; como se mede quanto
custa essa leitura, e o que o CI verifica para que ela não fique defasada.

## O que ler primeiro

| Arquivo | Para quem | O que traz |
|---|---|---|
| [AGENTS.md](../../AGENTS.md) | Quem programa e todo agente de IA (Codex, Cursor, Copilot…) | Regras que não se quebram, comandos-chave e qual arquivo abrir conforme a mudança. Curto de propósito: é lido em cada tarefa |
| [CLAUDE.md](../../CLAUDE.md) | Claude Code | Só importa o AGENTS.md (`@AGENTS.md`); o Claude Code o carrega sozinho |
| [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) | Todos | Uma tela: por onde começar conforme a tarefa, pacotes e pastas do servidor. **Gerado** |
| [llms.txt](../../llms.txt) | Assistentes de IA | Índice de toda a documentação no formato [llmstxt.org](https://llmstxt.org/): uma linha por documento. **Gerado** |
| `apps/*/README.md` | Quem mexe em um pacote | Uma tela cada um, sempre com as mesmas seções: o que faz, Como rodar, Arquivos de entrada, Testes, Leia mais |
| "Em uma tela" | Quem abre um documento longo | Todo documento com mais de 300 linhas começa com um resumo: o que é e para qual seção ir direto |

Os arquivos-chave do servidor começam com um comentário de 3 a 6 linhas
que diz o que o arquivo faz e quem o chama, para não ser preciso lê-lo
inteiro nem procurar os usos dele.

## Como se mede

`pnpm docs:costo` (script `apps/server/src/cli/costo-lectura.ts`) conta
quanto é preciso ler, seguindo os ponteiros do próprio repositório, para
responder a seis perguntas típicas:

| Pergunta | Onde está a resposta |
|---|---|
| Como um comando roda? | `apps/server/src/core/bus.ts` |
| Onde um endereço é validado? | `apps/server/src/core/location-rules.ts` ou `location-safety.ts` |
| Como adiciono um fluxo RF? | `apps/server/src/modules/ui.ts` (`BASE_FLOWS`) ou a receita 17.2 do manual técnico |
| Como conecto um equipamento? | `docs/manuales/equipos/conectar-un-equipo.md` |
| Como rodo os testes? | Qualquer documento que diga com qual variável se escolhe o banco de testes (`TEST_ADMIN_DATABASE_URL` ou `TEST_DATABASE_NAME`) |
| O que faz o modo terminal? | `apps/terminal/README.md` ou uma seção dedicada ao modo terminal em qualquer documento |

Método:

1. **Grafo de ponteiros.** Cada arquivo de texto do repositório (`.md`,
   `.txt`, `.ts`, `.tsx`, `.yml` e `package.json`) aponta para outro quando o
   liga (`[texto](ruta)`) ou cita o caminho dele (`core/bus.ts`).
2. **Dois leitores.** O *agente* paga sempre a carga automática
   (`CLAUDE.md` e o que ele importa, completos, em cada tarefa) e a partir daí segue
   ponteiros. A *pessoa* abre o `README.md` e lê de cima para baixo.
3. **Duas formas de ler.** *Até o ponteiro*: cada arquivo é lido de cima
   para baixo só até a linha que leva ao seguinte (um link com âncora
   começa nesse título). *Arquivos completos*: cada arquivo do caminho é
   lido inteiro, como quando uma ferramenta devolve o arquivo completo.
4. **O caminho mais barato.** Para cada pergunta busca-se o caminho de menor
   custo (Dijkstra). É um limite inferior: supõe que o leitor sempre escolhe o
   link certo. Um leitor real que não sabe por onde ir lê mais.
5. **Tokens ≈ caracteres / 4.** É uma aproximação; cada modelo conta
   de um jeito. As linhas e os arquivos, sim, são exatos.
6. **Chegar basta.** Quando a resposta é um arquivo de código, chegar a ele
   encerra a busca (lê-lo é o trabalho, não a busca). Quando é um
   texto dentro de um documento, conta-se até a linha que responde.

As perguntas e as respostas são fixas no script: não são mudadas para
melhorar um número, porque isso muda a medida e não a documentação.

## Resultados

Medido com o mesmo script sobre o mesmo repositório: **antes** é a base
deste branch (commit `42e1d65`, a união da onda 8, com o script copiado
por cima); **depois** é este branch. Para repetir: `pnpm docs:costo` (com
`--ruta` mostra o caminho de cada pergunta e com `--json` a saída para
comparar).

Carga automática do agente: antes `CLAUDE.md` (87 linhas, uns 939 tokens);
depois `CLAUDE.md` + `AGENTS.md` (54 linhas longas, uns 1.318 tokens). Ela está
incluída em cada número do agente e por isso o agente conta 2 arquivos.

### Lendo até o ponteiro (limite inferior)

| Pergunta | Agente antes | Agente depois | Pessoa antes | Pessoa depois |
|---|---|---|---|---|
| Como um comando roda? | 1 arq. · 87 lin. · 939 tok. | 2 arq. · 54 lin. · 1.318 tok. | 5 arq. · 125 lin. · 1.549 tok. | 2 arq. · 20 lin. · 352 tok. |
| Onde um endereço é validado? | 4 arq. · 127 lin. · 1.560 tok. | 2 arq. · 54 lin. · 1.318 tok. | 7 arq. · 126 lin. · 1.611 tok. | 2 arq. · 30 lin. · 515 tok. |
| Como adiciono um fluxo RF? | 6 arq. · 153 lin. · 2.366 tok. | 2 arq. · 54 lin. · 1.318 tok. | 6 arq. · 127 lin. · 1.651 tok. | 2 arq. · 31 lin. · 552 tok. |
| Como conecto um equipamento? | 5 arq. · 135 lin. · 1.750 tok. | 2 arq. · 54 lin. · 1.318 tok. | 2 arq. · 90 lin. · 1.773 tok. | 2 arq. · 32 lin. · 590 tok. |
| Como rodo os testes? | 1 arq. · 87 lin. · 939 tok. | 2 arq. · 54 lin. · 1.318 tok. | 2 arq. · 49 lin. · 816 tok. | 3 arq. · 40 lin. · 680 tok. |
| O que faz o modo terminal? | 6 arq. · 192 lin. · 2.161 tok. | 2 arq. · 54 lin. · 1.318 tok. | 8 arq. · 207 lin. · 2.476 tok. | 2 arq. · 34 lin. · 645 tok. |
| **Total de tokens** | 9.715 | 7.908 (−19 %) | 9.876 | 3.334 (−66 %) |

### Lendo arquivos completos

| Pergunta | Agente antes | Agente depois | Pessoa antes | Pessoa depois |
|---|---|---|---|---|
| Como um comando roda? | 1 arq. · 87 lin. · 939 tok. | 2 arq. · 54 lin. · 1.318 tok. | 1 arq. · 520 lin. · 8.981 tok. | 1 arq. · 524 lin. · 9.072 tok. |
| Onde um endereço é validado? | 2 arq. · 342 lin. · 4.406 tok. | 2 arq. · 54 lin. · 1.318 tok. | 2 arq. · 786 lin. · 12.435 tok. | 3 arq. · 607 lin. · 10.121 tok. |
| Como adiciono um fluxo RF? | 4 arq. · 702 lin. · 9.207 tok. | 2 arq. · 54 lin. · 1.318 tok. | 1 arq. · 520 lin. · 8.981 tok. | 1 arq. · 524 lin. · 9.072 tok. |
| Como conecto um equipamento? | 6 arq. · 857 lin. · 12.238 tok. | 2 arq. · 54 lin. · 1.318 tok. | 2 arq. · 697 lin. · 12.291 tok. | 2 arq. · 574 lin. · 10.315 tok. |
| Como rodo os testes? | 1 arq. · 87 lin. · 939 tok. | 2 arq. · 54 lin. · 1.318 tok. | 2 arq. · 607 lin. · 9.920 tok. | 3 arq. · 607 lin. · 10.121 tok. |
| O que faz o modo terminal? | 4 arq. · 2.852 lin. · 35.495 tok. | 2 arq. · 54 lin. · 1.318 tok. | 2 arq. · 1.375 lin. · 37.999 tok. | 2 arq. · 574 lin. · 10.315 tok. |
| **Total de tokens** | 63.224 | 7.908 (−87 %) | 90.607 | 59.016 (−35 %) |

Como ler:

- **Agente.** Antes, exceto nas duas perguntas que o `CLAUDE.md` já respondia,
  o caminho passava pelo mapa de comandos, pelo manual técnico antigo e por um ou
  dois manuais de milhares de linhas (o modo terminal: uns 35.000 tokens
  lendo arquivos completos). Agora o `AGENTS.md` leva direto ao arquivo nas
  seis perguntas. O custo: a carga automática cresceu uns 380 tokens,
  então as perguntas que já eram baratas custam um pouco mais.
- **Pessoa.** O README agora abre com "Em uma tela" e leva ao
  `AGENTS.md` e ao `MAPA-DEL-REPO.md` nas primeiras linhas. Lendo arquivos
  completos, o piso é o próprio README (umas 520 linhas, uns 9.000 tokens):
  quem o lê inteiro paga isso de qualquer jeito.
- **Limite inferior.** Antes, o caminho mais barato às vezes era um que ninguém
  seguiria (por exemplo README → seção de CI do manual técnico →
  `ci.yml` → referência → `bus.ts`); o limite inferior de "antes" é otimista.

## O que o CI verifica

`pnpm docs:lectura` (script `apps/server/src/cli/lectura-docs.ts`, regras em
`apps/server/src/docs/lectura.ts`) roda no job de testes de
`.github/workflows/ci.yml`, em todos os branches, e falha se:

- um pacote de `apps/` não tem `README.md`, passa de 80 linhas, falta
  alguma das suas seções (Como rodar, Arquivos de entrada, Testes, Leia
  mais) ou cita um caminho que não existe;
- falta o `AGENTS.md`, ele passa de 90 linhas ou cita um caminho que não existe;
  o `CLAUDE.md` não importa o `AGENTS.md`;
- o `MAPA-DEL-REPO.md` ou o `llms.txt` não são iguais ao que é gerado por
  `pnpm docs:generate`, ou ligam um arquivo que não existe;
- uma pasta nova de `apps/server/src/` ou de `docs/` não tem a sua linha no
  mapa;
- um documento de `docs/` (ou o `README.md`) com mais de 300 linhas não traz
  `## En una pantalla` (ou `## Resumen`) nas primeiras 60 linhas. A
  referência gerada não conta.

Além disso, `pnpm docs:enlaces` verifica arquivos e âncoras dos links de
`AGENTS.md`, `CLAUDE.md`, `MAPA-DEL-REPO.md`, `llms.txt` e de cada README de
pacote, e `pnpm docs:check` (na `main`) exige que o que é gerado esteja em dia.

## Como manter

- **Pacote novo em `apps/`:** o `README.md` dele de uma tela com as quatro
  seções. O primeiro parágrafo é a linha que aparece no mapa e no
  `llms.txt`.
- **Pasta nova em `apps/server/src/` ou em `docs/`:** a linha dela em
  `CARPETAS_SERVIDOR` ou `CARPETAS_DOCS` de `apps/server/src/docs/lectura.ts`.
- **Documento que passa de 300 linhas:** o seu `## En una pantalla` logo abaixo
  do título, com `- **Qué es:**` (essa frase é a linha dele no `llms.txt`) e
  `- **Ve directo a:**` com links para as suas seções.
- **Regra nova do projeto:** no `AGENTS.md`, em uma linha. Se não couber, vai
  para o manual técnico e o AGENTS.md a liga.
- Depois: `pnpm docs:generate` (refaz o mapa e o `llms.txt`),
  `pnpm docs:lectura` e, se quiser ver o efeito, `pnpm docs:costo`.

