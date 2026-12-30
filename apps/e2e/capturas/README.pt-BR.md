<!-- fuente: apps/e2e/capturas/README.md 70239f41d719 -->
# Capturas de tela para o README e os manuais

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

Estes testes percorrem o app com dados de demonstração e salvam uma imagem por tela. Eles não testam funções (isso é feito por `tests/`), mas falham se uma tela der erro ou ficar vazia quando deveria mostrar dados, para que um manual nunca mostre uma tela em branco.

Elas são tiradas pelo fluxo `.github/workflows/capturas.yml` quando chega à `main` uma mudança do app ou da demo (ou à mão com "Run workflow"), e ficam no branch `capturas` do repositório (nunca na `main`). Quem mantém o projeto as copia para `docs/img/` em um commit normal.

## Como são nomeadas

```
docs/img/<variante>/<tamaño>/<nombre>.png
```

(No caminho: variante = variante, tamaño = tamanho, nombre = nome.)

| Variante | O que é | Armazém | Tema | É populada com |
|---|---|---|---|---|
| `estandar` | Demo geral, armazém de alimentos com validade | ALI | Grafito | `pnpm db:seed` + `pnpm simulate` |
| `farmacia` | CD farmacêutico "Botica Alameda" | FAR | Botica | `pnpm seed:nicho farmacia` |
| `frio` | Frigorífico "Cumbre Fría" | CFR | Glaciar | `pnpm seed:nicho frio` |
| `moda` | E-commerce de moda "Paso Firme" | MOD | Pasarela | `pnpm seed:nicho moda` |
| `refacciones` | Loja de autopeças "El Pistón" | REF | Taller | `pnpm seed:nicho refacciones` |

As marcas são fictícias. Cada nicho fica na própria organização dentro do mesmo banco, então os usuários de cada um só veem o seu armazém.

Tamanhos: `escritorio` (1366 x 860), `tableta` (iPad Mini) e `celular` (Pixel 7). Tudo com Chromium.

Nomes:

- `login`: início de sessão. Antes de entrar não se sabe o armazém, então aparece com o tema padrão em todas as variantes.
- `rf-menu`, `rf-recibir`, `rf-surtir`, `rf-contar`, `rf-mover` e `rf-mover-paso` (um movimento digitado pela metade): telas do coletor do operador.
- `menu-celular`: o menu aberto, só no celular.
- `apariencia`: Personalizar em página inteira, só desktop e tablet.
- `tema-bosque`, `tema-oceano`, `tema-arena`, `tema-noche`: prévia desses temas sobre Indicadores, só na variante `estandar`, no desktop e no tablet.
- Uma por tela, com o nome da rota sem a barra: `inventario`, `tareas`, `pedidos`, `empaque`, `recepcion`, `control`, `olas`, `andenes`, `cargas`, `patio`, `labor`, `devoluciones`, `trabajo-vas`, `aprobaciones`, `indicadores`, `cobro`, `asistente`, `migracion`, `integraciones`, `ubicaciones`, `reglas`, `reglas-propias`, `contenedores` (com a árvore do palete `TAR-<almacén>-001` aberta), `reportes`, `roles`, `campos`, `ajustes`, `personalizar`, `disenador`, `auditoria`, `seguridad`, `comandos`, `pendientes`, `perfil`.

No desktop e no tablet vão todas. No celular, só as do galpão: `login`, `menu-celular`, `rf-*`, `inventario`, `tareas`, `pedidos`, `recepcion`, `control`, `cargas`, `patio`, `aprobaciones`, `indicadores` e `contenedores`.

Normas de segurança por endereço, só na variante `estandar` (a demo as traz ativadas e tem um saco de 50 kg, `ALI-AZUCAR-50K`; ver `pesado` em `variantes.ts`):

- `normas-seguridad-rechazo`, nos três tamanhos: o coletor recusa colocar um saco no nível 3 (`S-01-03-01`) e sugere um endereço mais baixo. Não move nada.
- `reglas-seguridad-ubicacion`, no desktop e no tablet: Regras › Segurança por endereço › "Cabe aqui?" com o mesmo saco e o mesmo endereço.

Assistente e editor de fluxos, uma captura por função, só na variante `estandar` (`asistente-disenador.capturas.ts`; a lista fica em `recorrido.ts`):

- Assistente (chatbot), nos três tamanhos: `chatbot-panel`, `chatbot-pregunta`, `chatbot-propuesta` (com a entrada exata do comando aberta), `chatbot-confirmar` (CONFIRMAR digitado), `chatbot-ejecutado`, `chatbot-error-traza`, `chatbot-escenarios-descripcion`, `chatbot-escenarios-matriz` e `chatbot-escenarios-produccion` (o plano bloqueado). São tiradas no armazém `REF` da demo, que tem itens sem lote para que o movimento proposto possa ser simulado.
- Editor de fluxos, no desktop e no tablet. Aba Coletor (RF): `disenador-rf-flujos`, `disenador-rf-diagrama`, `disenador-rf-agregar-paso`, `disenador-rf-mover-pasos`, `disenador-rf-revision`, `disenador-rf-borrador`, `disenador-rf-publicar`, `disenador-rf-versiones`, `disenador-rf-regresar`, `disenador-macros` e `disenador-textos`. Aba Processos do sistema: `disenador-procesos-lista`, `disenador-procesos-recepcion`, `disenador-procesos-agregar`, `disenador-procesos-revision` e `disenador-procesos-publicar`.

O que estes testes publicam é deixado como estava: o fluxo e os textos publicados voltam ao padrão de fábrica, e cada tamanho usa um fluxo, um comando e um processo diferentes para não colidirem quando rodam ao mesmo tempo. O movimento que o assistente executa é de uma unidade em `REF`, que não aparece em outras capturas.

### Servidores do assistente

O assistente se comporta de forma diferente conforme o ambiente: em produção, executar exige digitar CONFIRMAR e os testes de cenários são recusados; em testes, eles rodam. Por isso `playwright.capturas.config.ts` sobe, além do servidor principal, dois servidores sobre o mesmo banco (`DATABASE_URL`), sem migrações nem worker: `APP_ENV=pruebas` na porta 8093 e `APP_ENV=produccion` na 8094 (`SERVIDORES_ASISTENTE` em `variantes.ts`). A sessão salva serve nos três porque o cookie de `localhost` não depende da porta. Se eles já estiverem no ar, são reaproveitados; para usar outros, defina `CAPTURAS_PRUEBAS_URL` e `CAPTURAS_PRODUCCION_URL`. A preparação da variante padrão liga o assistente (`ai.enabled`) com o provedor simulado.

A lista fica em `recorrido.ts`: para adicionar uma tela, adicione a linha dela ali (com o que deve aparecer para não ficar vazia e a consulta que a alimenta). Para adicionar uma variante, adicione-a em `variantes.ts` e popule-a no fluxo.

## De onde vêm os dados

A carga inicial de cada variante deixa um armazém com a operação do dia. Depois, `pnpm demo:pantallas` completa esse armazém para que cada tela tenha algo real para mostrar, usando só comandos do sistema (`apps/server/src/demo/pantallas.ts`): um recebimento recebido pela metade e um ASN por chegar, um plano de contagem aberto, um modelo de onda, um pedido separado esperando caixa, um pedido com etiquetagem (VAS) em uma carga com duas paradas, o pátio com duas docas, um agendamento e duas carretas, padrões de mão de obra e um tempo indireto, uma RMA recebida para inspeção, um palete americano com duas caixas montadas, um endereço bloqueado para manutenção, um ajuste grande esperando aprovação, tarifas e cobrança do mês, um ponto de entrada do ERP, dois campos personalizados, um relatório salvo, famílias e grupos de armazenagem, e duas regras próprias (uma em teste e outra em rascunho).

## Como rodá-las na sua máquina

Você precisa de Postgres e do Chromium do Playwright (`pnpm --filter @almacen/e2e exec playwright install chromium`).

1. Compile e popule um banco novo. Cada carga inicial deixa as senhas temporárias em um arquivo que só você pode ler (permissões 600) e não as imprime:

   ```sh
   pnpm build
   export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_capturas
   export CAPTURAS_CLAVES=$PWD/apps/e2e/.claves
   createdb -h localhost -U postgres almacen_capturas
   mkdir -p "$CAPTURAS_CLAVES" && chmod 700 "$CAPTURAS_CLAVES"

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/estandar.json" pnpm db:seed
   pnpm simulate -- --rounds 4 --seed 7
   pnpm demo:pantallas -- --almacen ALI --admin admin --supervisor supervisor --operador op_ali

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/farmacia.json" pnpm seed:nicho farmacia
   pnpm demo:pantallas -- --almacen FAR --admin admin_farmacia --supervisor far_supervisor --operador far_operador
   # o mesmo para frio (CFR, cfr_*), moda (MOD, mod_*) e refacciones (REF, ref_*)
   ```

2. Suba o servidor com o app compilado:

   ```sh
   PORT=8092 WEB_DIST=$PWD/apps/web/dist SETUP_TOKEN=$(openssl rand -hex 16) \
     RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js
   ```

3. Em outro terminal, tire as capturas (com a mesma `DATABASE_URL` e o app compilado: o Playwright sobe sozinho os dois servidores do assistente, ver "Servidores do assistente"):

   ```sh
   cd apps/e2e
   CAPTURAS_CLAVES=$PWD/.claves npx playwright test -c playwright.capturas.config.ts
   ```

   Para ir mais rápido, você pode escolher variantes e tamanhos: `CAPTURAS_VARIANTES=estandar,farmacia CAPTURAS_TAMANOS=escritorio`. Popule só as variantes que vai capturar. Outras opções: `WEB_URL` (outro servidor) e `CAPTURAS_WORKERS` (navegadores em paralelo, 2 por padrão).

As senhas temporárias servem uma única vez: a preparação entra com elas, troca-as por senhas aleatórias e salva a sessão em `.auth/`. Para rodar a preparação de novo, popule outra vez um banco novo. Se você só quer repetir as capturas com as sessões já salvas, adicione `--no-deps`.

## O que verifica e o que diz quando falha

- A preparação de cada variante (`sesiones.setup.ts`, não usa navegador) verifica pela API que o armazém tenha o seu tema e que cada tela que deve ter dados os tenha. Se faltar algo, falha com a lista: `Variante frio (almacén CFR): estas pantallas quedarían vacías o con error: /cargas: view.loads no regresó datos`.
- Cada tela é um teste (`[farmacia-tableta] › pantalla /patio`). Falha se a API respondeu com erro ou houve um erro de JavaScript ao abri-la, se não apareceu o que ela deve mostrar (`la pantalla quedó vacía (no apareció "main tbody tr")`) ou se o tema do armazém não foi aplicado. A captura é salva mesmo que falhe, para ver o que aconteceu.
- Telas que podem estar vazias sem que seja um erro (formulários ou listas que dependem do dia): `cobro`, `asistente`, `migracion`, `personalizar`, `seguridad`, `comandos`, `pendientes`, `perfil`.

Quando uma tela fica vazia, normalmente falta um passo em `apps/server/src/demo/pantallas.ts` ou o cenário do nicho mudou; rode `pnpm demo:pantallas` à mão contra o seu banco e confira a mensagem, que diz o armazém e o comando que falhou.
