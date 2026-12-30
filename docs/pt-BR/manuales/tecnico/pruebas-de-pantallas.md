<!-- fuente: docs/manuales/tecnico/pruebas-de-pantallas.md 188320ad74a4 -->
# Testes de telas (Playwright): detalhes

[Español](../../../manuales/tecnico/pruebas-de-pantallas.md) · [English](../../../en/manuales/tecnico/pruebas-de-pantallas.md) · [简体中文](../../../zh-CN/manuales/tecnico/pruebas-de-pantallas.md) · [日本語](../../../ja/manuales/tecnico/pruebas-de-pantallas.md) · **Português** · [Deutsch](../../../de/manuales/tecnico/pruebas-de-pantallas.md)

Detalhes de [apps/e2e](../../../../apps/e2e/README.pt-BR.md). As rotas como `tests/…`,
`scripts/…` e `capturas/…` são relativas à pasta `apps/e2e/`.

Abrem o almacen-abierto em navegadores reais e o usam como uma
pessoa faria: instalam, entram com segundo fator, movimentam estoque no terminal
RF, escaneiam com coletor e com câmera, ficam sem rede no meio da separação e
percorrem todas as telas. À parte, o mesmo pacote tira as capturas dos
manuais.

## O que é testado

| Arquivo | O que faz |
|---|---|
| `tests/seed.setup.ts` | Instala do zero com `SETUP_TOKEN`: organização `E2E`, administrador com MFA (TOTP), operador, armazéns `CDMX` e `ESC` e estoque inicial. Guarda as sessões em `.auth/` |
| `tests/app.spec.ts` | O operador movimenta estoque na tela RF; um dado errado mostra o erro do servidor e não movimenta nada; o administrador entra com segundo fator e vê auditoria e personalização |
| `tests/escaner.spec.ts` | Leitor simulado: o coletor é aceito e a digitação à mão é rejeitada onde se exige escanear; a câmera lê um código de barras |
| `tests/sin-red.spec.ts` | A rede cai no meio da separação, a leitura continua e, quando ela volta, sincroniza sem duplicar; o que outra pessoa já pegou aparece como conflito claro |
| `tests/accesibilidad.spec.ts` | WCAG 2.2 AA com axe (`@axe-core/playwright`): falha com violações sérias ou críticas na entrada, em 14 telas, no coletor, no aviso de sessão e nos dois modos de alto contraste (axe só no Chromium). Além disso: 44 px no coletor, letra a 200% sem rolagem horizontal, coletor só com teclado e "Seguir conectado". Veja `docs/manuales/accesibilidad.md` |
| `tests/pantallas.spec.ts` | Cada tela da lista `RUTAS` abre sem erros de JavaScript, mostra seu título e não transborda na largura; o menu do celular; a aparência muda na hora e avisa se uma cor não é legível; cada fluxo RF abre e volta; o assistente simulado responde |

Cada teste roda em cinco combinações (`playwright.config.ts`):

| Projeto | Navegador | Tela |
|---|---|---|
| `desktop-chromium` | Chromium | Desktop, com câmera falsa |
| `desktop-firefox` | Firefox | Desktop |
| `tablet-webkit` | WebKit (motor do Safari) | iPad (7ª geração) |
| `mobile-chromium` | Chromium | Pixel 7, com câmera falsa |
| `mobile-webkit` | WebKit | iPhone 14 |

Na CI, rodam no trabalho `e2e` de `.github/workflows/ci.yml`; se algo
falhar, o relatório HTML é enviado como artefato por 7 dias.

## Rodar no seu computador

Você precisa do Node 22, do pnpm 10 e de um Postgres 16 local em que o usuário de
`TEST_ADMIN_DATABASE_URL` possa criar bancos.

```bash
pnpm install
pnpm build                                   # o servidor e a web compilados (os testes usam dist/)
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e               # as cinco combinações
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # só celular Android
pnpm --filter @almacen/e2e exec playwright show-report                                      # ver o relatório
```

`scripts/start-server.mjs` inicia o servidor para você: **apaga e cria** o banco
`almacen_e2e` (com `TEST_ADMIN_DATABASE_URL`, por padrão
`postgres://postgres:postgres@localhost:5432/postgres`), escuta na porta
8091, gera um `SETUP_TOKEN` por execução, aumenta os limites de requisições (os
testes entram muitas vezes a partir do mesmo IP) e usa `AI_PROVIDER=simulado`
para que o assistente responda sem chaves nem rede. Nunca o aponte para um banco
com dados reais.

Os testes compartilham o banco e rodam em série (`workers: 1`); cada teste
cria seus próprios dados com um sufixo por projeto para não colidir.

## Leitor simulado

- **Coletor RF** (Zebra com DataWedge, Honeywell ou qualquer leitor em modo
  teclado): o teste escreve o código com 5 ms entre teclas e envia Enter,
  como faz um coletor real.
- **Pessoa digitando**: 120 ms entre teclas. Em um armazém onde o fluxo
  exige escanear (`ESC`), a tela responde "Aqui é preciso escanear, não
  digitar." O limite está em `apps/web/src/rf/ScanField.tsx` (um coletor
  leva menos de uns 35 ms por tecla).

## Câmera falsa

`scripts/camara-falsa.mjs` gera `.camara/codigo.y4m`: um vídeo de 640×480
com um código Code 128 que diz `A-01`, desenhado com o mesmo codificador das
etiquetas do servidor (`apps/server/dist/labels/code128.js`). O Chromium o
recebe como se fosse a câmera do telefone:

```
--use-fake-ui-for-media-stream --use-fake-device-for-media-stream
--use-file-for-fake-video-capture=.camara/codigo.y4m
```

O teste abre "Mover", toca em **Câmera** e espera que o fluxo avance sozinho para o
próximo passo. Só roda no Chromium: Firefox e WebKit não aceitam um vídeo
como câmera simulada (o teste é pulado ali com um motivo). Em um telefone
real, o Chrome no Android usa `BarcodeDetector` e o Safari usa ZXing.

## Sem rede

`tests/sin-red.spec.ts` usa `context.setOffline(true)` para cortar a rede do
navegador no meio da separação, como acontece entre porta-paletes metálicos ou em câmaras de
resfriamento. Comprova que:

1. Com rede, o terminal guarda suas tarefas.
2. Se a resposta do servidor se perde, o comando fica na fila com a
   **mesma chave de idempotência** e, ao ser reenviado, não se duplica (uma única
   movimentação de separação).
3. Sem rede, as tarefas guardadas continuam visíveis e o que se confirma fica
   na fila.
4. Se, enquanto isso, outra pessoa pegou a mesma tarefa, quando a rede volta o
   comando aparece como conflito claro em **Não enviados**, não se perde.

## Adicionar uma tela aos testes

Ao criar uma rota em `apps/web/src/App.tsx`, adicione-a a `RUTAS` em
`tests/pantallas.spec.ts` com uma expressão que encontre seu título:

```ts
['/mi-pantalla', /mi pantalla/i],
```

Com isso, ela fica testada nas cinco combinações.

## Capturas para os manuais

`playwright.capturas.config.ts` não testa nada: percorre o app com os dados carregados e
salva imagens. Tamanhos: `escritorio` (1366×860), `tableta` (iPad Mini) e
`celular` (Pixel 7). Convenção dos manuais:

```
docs/img/<variante>/<tamaño>/<nombre>.png
  variante: estandar | farmacia | frio | moda | refacciones
```

`estandar` sai da demo geral (`pnpm db:seed` e `pnpm simulate`) e cada
nicho, de `pnpm seed:nicho <nombre>`, com seu tema visual. Quem as tira é o fluxo
`.github/workflows/capturas.yml`, que as deixa na branch `capturas`, nunca em
`main`. À mão:

```bash
createdb almacen_demo
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_demo
export DEMO_SEED_OUTPUT=$PWD/apps/e2e/.demo-passwords.json
pnpm build
pnpm db:seed && pnpm simulate -- --rounds 4 --seed 7
PORT=8092 WEB_DIST=$PWD/apps/web/dist RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js &
pnpm --filter @almacen/e2e exec playwright install chromium webkit
pnpm --filter @almacen/e2e exec playwright test -c playwright.capturas.config.ts
```

As capturas de cada função do assistente e do editor
(`capturas/asistente-disenador.capturas.ts`, só em `estandar`) precisam de
mais dois servidores sobre o mesmo banco, um em testes e outro em produção:
a configuração os sobe sozinha nas portas 8093 e 8094 (detalhes e
lista de nomes em [capturas/README.md](../../../../apps/e2e/capturas/README.pt-BR.md)).

`capturas/sesiones.setup.ts` entra com as senhas temporárias da demo
(lidas de `DEMO_SEED_OUTPUT`), troca-as por outras aleatórias e guarda as
sessões. Os dados são inventados; revise as imagens antes de publicá-las.

Arquivos que o `.gitignore` deixa fora do repositório: `.auth/`, `.camara/`,
`.claves/`, `.demo-passwords.json`, `.e2e-secrets.json`, `playwright-report/` e
`test-results/`. Mesmo assim, `.demo-passwords.json` e `.claves/` guardam senhas
temporárias: apague-os ao terminar ou guarde-os fora da pasta do repositório
(`DEMO_SEED_OUTPUT=/tmp/...`).
