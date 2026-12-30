<!-- fuente: docs/manuales/ambientes.md 90e0ee4ee2a4 -->
# Ambientes: produção, testes, desenvolvimento e arquivo histórico

[Español](../../manuales/ambientes.md) · [English](../../en/manuales/ambientes.md) · [简体中文](../../zh-CN/manuales/ambientes.md) · [日本語](../../ja/manuales/ambientes.md) · **Português** · [Deutsch](../../de/manuales/ambientes.md)

## Em uma tela

- **O que é:** ambientes (produção, testes, desenvolvimento e arquivo histórico): como saber em qual você está e como levar a configuração de um para outro com um pacote que é exportado, comparado e aplicado.
- **Vá direto para:** [3. O fluxo típico](#3-o-fluxo-típico) · [4. O que viaja no pacote](#4-o-que-viaja-no-pacote-e-o-que-não-viaja) · [5. Ler o relatório de comparação](#5-como-ler-o-relatório-de-comparação) · [9. Comandos](#9-comandos) · [14. Copiar produção para testes](#14-copiar-produção-para-testes-anonimizada) · [17. O que falta](#17-o-que-falta-ou-está-simulado-com-honestidade)

Quase todas as empresas têm mais de uma cópia do sistema. Em uma se trabalha
de verdade e nas outras se testa, se programa ou se consulta o que é antigo. Este
manual explica o que é cada uma e como passar a configuração de uma para outra sem
quebrar nada.

- **Parte 1, para todos** (não é preciso entender de sistemas): o que é cada
  ambiente, como saber em qual você está, o fluxo típico e o que fazer e o que não fazer.
- **Parte 2, para a equipe técnica**: variáveis, comandos, formato do arquivo,
  conflitos e como resolvê-los, cópia anonimizada, arquivo histórico e CI/CD.

---

# Parte 1 · Para todos

## 1. O que é um ambiente?

Pense em um restaurante. A **cozinha de serviço** é de onde saem os pratos
que são cobrados: ali não se experimenta. Antes de colocar um prato novo no
cardápio, o chef o testa em uma **cozinha de testes** com os mesmos
ingredientes. E as comandas do ano passado ficam guardadas em um **arquivo**
caso alguém pergunte.

Com o almacen-abierto é igual. Cada ambiente é uma instalação completa (seu
próprio servidor e seu próprio banco de dados) com um propósito diferente:

| Ambiente | Cor na barra | Para que serve | Quem entra | Dados | Algo sai para fora? |
|---|---|---|---|---|---|
| **Produção** | Verde | Operar: receber, separar, expedir de verdade | Todo o pessoal | Os reais | Sim: pedidos ao ERP, etiquetas às impressoras, ordens aos equipamentos |
| **Testes** | Âmbar | Testar uma mudança (uma regra, um endereço novo, uma configuração) antes de levá-la à produção; treinar | Supervisão, administração, quem treina | Cópia da produção **sem dados pessoais** | Não (bloqueado), a menos que alguém técnico o habilite de propósito |
| **Desenvolvimento** | Roxo | Programar e experimentar | Quem programa | Inventados ou de demonstração | Não (bloqueado) |
| **Arquivo histórico** | Cinza | Consultar a operação antiga (auditorias, reclamações, anos anteriores) | Quem consulta | Uma foto fixa em uma data | Não, e além disso **não é possível registrar nada** |

Você pode ter mais (por exemplo, um de treinamento): qualquer nome que não
seja um dos quatro é tratado como **testes**, que é o mais seguro.

## 2. Como sei em qual estou?

No alto, à direita do app, há uma etiqueta colorida com o nome do
ambiente: **PRODUÇÃO** em verde, **TESTES** em âmbar, **DESENVOLVIMENTO** em
roxo ou **ARQUIVO HISTÓRICO** em cinza. Fora da produção também aparece
uma faixa fina da mesma cor na borda de cima da tela.

Se você não vê nenhuma etiqueta, o servidor não diz em qual ambiente está: avise
quem o instalou (falta a variável `APP_ENV`, veja a parte 2).

> Regra de ouro: **antes de registrar algo importante, olhe a cor.** Se você vai
> receber um caminhão real e a barra está âmbar, você está em testes.

## 3. O fluxo típico

```mermaid
flowchart LR
    D["Desenvolvimento<br/>(programa-se e testa-se rapidamente)"] -->|"pacote de configuração"| P["Testes<br/>(a supervisão revisa com dados parecidos com os reais)"]
    P -->|"pacote de configuração<br/>comparar → revisar → aplicar"| R["Produção<br/>(operação real)"]
    R -->|"backup diário, anonimizado"| P
    R -->|"backup em uma data, só consulta"| A["Arquivo histórico"]
```

Em palavras:

1. Alguém prepara uma mudança de **configuração** (por exemplo, endereços
   novos, uma regra de "nada de químicos sobre alimentos" ou um perfil novo) em
   desenvolvimento ou diretamente em testes.
2. Ela é **testada** em testes: recebem-se e separam-se pedidos de teste para ver
   se a regra faz o que se esperava.
3. Em testes, **baixa-se** um arquivo com a configuração (o
   "pacote").
4. Na produção, esse arquivo é **comparado**: o sistema diz o que é novo,
   o que muda (com o antes e o depois) e o que entra em conflito. Nada é salvo ainda.
5. Uma pessoa revisa o relatório e, se estiver de acordo, alguém técnico o
   **aplica**. Tudo entra de uma vez ou nada entra, e fica registrado na auditoria.
6. De vez em quando, o ambiente de testes é **atualizado** com uma cópia da produção sem
   dados pessoais, para que testes se pareça com a realidade.
7. Ao fechar um ano (ou quando for preciso), tira-se uma cópia da produção para o
   **arquivo histórico**, para consultá-la à parte.

### 3.1 Como uma mudança é levada de testes para a produção

```mermaid
flowchart TD
    A["Em testes: Administração → Ambientes → Baixar arquivo"] --> B["Na produção: Administração → Ambientes → escolher o arquivo"]
    B --> C{"O relatório tem conflitos?"}
    C -- "Sim" --> D["Ler o motivo de cada um.<br/>Corrigir em testes ou à mão na produção"]
    D --> A
    C -- "Não, ou são partes que não queremos levar" --> E{"As mudanças são as esperadas?"}
    E -- "Não" --> F["Não aplicar. Revisar o que mudou em testes"]
    E -- "Sim" --> G["Alguém técnico roda: pnpm entorno:aplicar archivo.json"]
    G --> H["Tudo em uma única transação, com permissões, auditoria e aprovações"]
    H --> I{"Algo pediu aprovação?"}
    I -- "Sim" --> J["Outra pessoa aprova em Aprovações"]
    I -- "Não" --> K["Pronto. Comparar de novo dá 'nada a aplicar'"]
    J --> K
```

## 4. O que viaja no pacote e o que não viaja?

**Viaja** (a configuração e os dados mestres):

- Configurações multinível (de organização, armazém, zona, endereço, classe, família, item, depositante).
- Perfis e suas permissões.
- Regras: famílias de itens, grupos de armazenagem e suas atribuições,
  matriz de compatibilidade (úmido contra seco, químicos contra alimentos),
  regras próprias (com seu estado: rascunho, em teste, ativa…).
- Armazéns, zonas, tipos de endereço e endereços.
- Itens com suas unidades (unidade, caixa, palete, TI×HI), códigos de barras e manuseio físico.
- Depositantes.
- Modelos de onda.
- Equipamentos externos (impressoras, leitores, balanças…) **sem o token**.
- Visões salvas por perfil.
- Campos personalizados (a definição, não os valores).

**Não viaja** (é próprio de cada ambiente):

- Estoque, movimentações, pedidos, recebimentos, contagens, cargas: a
  **operação** nunca é copiada com o pacote.
- Usuários, senhas, segundo fator, sessões e chaves de API.
- Tokens de equipamentos (em cada ambiente é gerado um novo) e segredos de qualquer tipo.
- Dados pessoais: contatos de clientes e fornecedores, endereços de entrega, motoristas.
- Visões pessoais de cada pessoa.

Tudo vai **por código** ("armazém WH1", "endereço A-01-01-01", "item
LECHE-1L"), nunca por número interno: esses números mudam de um ambiente para
outro e os códigos não.

## 5. Como ler o relatório de comparação

O relatório começa com um resumo em poucas palavras e depois o detalhe:

| Palavra | O que quer dizer | O que acontece ao aplicar? |
|---|---|---|
| **Novo** | Está no arquivo e não neste ambiente | É criado |
| **Muda** | Está nos dois, com dados diferentes. Mostra-se o antes → depois | É atualizado |
| **Igual** | Está nos dois, igual | Não é tocado |
| **Só no destino** | Está neste ambiente e não no arquivo | **Não é apagado.** Só se avisa (ou é arquivado se alguém técnico pedir explicitamente) |
| **Conflito** | Essa parte não pode ser aplicada sem risco. Diz-se por quê | Essa parte **não é aplicada**; o resto sim |

Exemplo de relatório:

```text
## Em poucas palavras
- 12 coisas novas que serão criadas.
- 3 coisas que já existem e mudam.
- 420 coisas iguais (não são tocadas).
- 1 coisa que só existe no destino (não é apagada; só se avisa).
- 2 com conflito: essas partes NÃO são aplicadas. Leia abaixo o motivo de cada uma.

## Conflitos (não são aplicados)
- Endereços · WH1/A-01-01-01: O endereço tem 24 unidades neste ambiente: maxWeightKg não é alterado. Esvazie-o ou altere à mão.
- Itens e suas unidades · DEMO/LECHE-1L: A unidade CAJA muda de 12 para 6 unidades e neste ambiente já tem 24 unidades: essa mudança é rejeitada. Crie outra unidade (por exemplo, CAJA2).

## Mudanças (antes → depois)
- Armazéns · WH1
  - name: Nombre viejo → Almacén WH1
```

## 6. O que fazer e o que não fazer

**Sim:**

- Olhe a cor da barra antes de registrar.
- Teste toda mudança de regras ou endereços em testes antes de levá-la à produção.
- Compare sempre antes de aplicar, e leia os conflitos.
- Guarde os arquivos de configuração com data (ou no git, veja a parte 2): são o histórico do que foi levado e quando.
- Atualize testes com uma cópia anonimizada da produção de tempos em tempos.

**Não:**

- Não registre operação real em testes nem testes na produção.
- Não passe dados de pessoas (clientes, motoristas, usuários) para testes por fora da cópia anonimizada.
- Não habilite as saídas de testes (mensagens ao ERP, impressoras da planta) "para ver o que acontece": um pedido de teste pode chegar ao ERP real.
- Não use o arquivo histórico para registrar (ele não deixa) nem para operar.
- Não aplique um pacote se o relatório tiver mudanças que ninguém esperava.

## 7. Tela Ambientes (Administração → Ambientes)

Quem tem permissão vê, no menu **Administração**, a entrada
**Ambientes** (junto de Configurações). Ali:

1. **Você está em**: o ambiente deste servidor e se mensagens e impressões saem para fora.
2. **Baixar a configuração deste ambiente**: baixa o arquivo (pacote).
3. **Ver o que mudaria aqui**: você escolhe um arquivo baixado de outro ambiente e
   aparece o resumo (novos, mudam, iguais, só aqui, com conflito),
   a lista de conflitos com o motivo, as mudanças com antes e depois, e
   o que é novo. Compara-se **e simula-se** sem salvar nada.

Aplicar não é feito pela web de propósito: é uma mudança grande que
alguém técnico roda com um comando (parte 2), para que fique em uma única
transação e com o relatório salvo.

---

# Parte 2 · Para a equipe técnica

## 8. Marca de ambiente: `APP_ENV`

Cada servidor declara seu ambiente com uma variável de ambiente:

| Variável | Valores | Efeito |
|---|---|---|
| `APP_ENV` | `produccion`, `pruebas`, `desarrollo`, `archivo` (aceita também `prod`, `test`, `qa`, `staging`, `dev`, `archive`…; qualquer outro valor = `pruebas`) | Etiqueta e cor na barra (`GET /api/environment`, pública); bloqueio de saídas fora da produção; em `archivo` o barramento recusa todo registro |
| `PERMITIR_SALIDAS` | lista separada por vírgulas: `webhooks`, `impresoras` ou `todas` | Fora da produção, habilita essas saídas de propósito |

O que é bloqueado fora da produção (código em `apps/server/src/core/ambiente.ts`):

- **Webhooks** (`webhook.deliver`, `modules/integrations.ts`): nada é
  enviado; a entrega fica registrada como falha com o motivo, sem novas tentativas.
- **Impressão direta** por TCP a impressoras cadastradas (`label.print`,
  `lpn.print`): o comando responde com um conflito claro. A impressão pelo
  gateway de equipamentos não é bloqueada aqui: em uma cópia anonimizada, os equipamentos
  ficam desativados e com token novo, então o gateway da planta não
  consegue se conectar.
- Em **archivo**, além disso, o barramento recusa todo comando, exceto os pessoais
  (`me.*`, visões próprias), para que seja possível entrar e consultar.

Sem `APP_ENV`, o servidor se comporta como antes (sem etiqueta nem bloqueio)
para não quebrar instalações existentes, e `/api/doctor` (tela Segurança)
avisa que ela falta. **Defina-a em todos os servidores.**

## 9. Comandos

Todos trabalham sobre o banco de `DATABASE_URL` (o ambiente onde rodam):
**exporta-se na origem** e **compara-se/aplica-se no destino**.

```bash
# Na ORIGEM (por exemplo, testes): gera o pacote
pnpm entorno:exportar -- --org MIEMPRESA --salida config/paquete.json
pnpm entorno:exportar -- --secciones ubicaciones,articulos --salida solo-maestros.json

# No DESTINO (por exemplo, produção): compara e simula, sem salvar nada
pnpm entorno:comparar config/paquete.json -- --reporte comparacion.md --json comparacion.json

# No DESTINO: compara, simula, pergunta e aplica em uma única transação
pnpm entorno:aplicar config/paquete.json -- --usuario admin --reporte aplicado.md
```

Na imagem Docker (sem `tsx`): `docker compose exec app node dist/cli/entorno.js comparar /ruta/paquete.json`.

Opções:

| Opção | Para quê |
|---|---|
| `--org CODIGO` | Organização. Se o banco tiver uma só, não é necessário |
| `--usuario NOMBRE` | Quem aplica (padrão `admin`). Suas permissões e seu alcance valem, e cada mudança fica na auditoria em seu nome |
| `--secciones a,b` | Só essas seções ao exportar |
| `--salida`, `--reporte`, `--json` | Arquivos de saída (caminhos a partir de onde você digita o comando) |
| `--archivar-sobrantes` | Arquiva o que só existe no destino (por padrão, só se avisa). Nunca apaga |
| `--si` | Aplica sem perguntar (CI) |
| `--falla-si-conflictos` | Código de saída 2 se houver conflitos (CI) |

Também pela API (permissões `environment.export` e `environment.compare`; o
perfil admin as tem; aparecem no catálogo de Perfis):

- `GET /api/environment/export` baixa o pacote (passa pela consulta
  `view.environment_export`, que respeita o alcance por depositante de quem baixa).
- `POST /api/environment/compare` com `{ "paquete": {...}, "archivarSobrantes": false }`
  compara **e simula**. Devolve `{ informe, texto }`.
- A consulta `view.environment_compare` compara sem simular (somente leitura).

## 10. Como funciona por dentro

Código: `apps/server/src/entorno/secciones.ts` (o que é lido e quais comandos
cada seção aplica) e `apps/server/src/entorno/paquete.ts` (exportar,
comparar, simular, aplicar, relatório).

1. **Planejar.** Em uma transação somente leitura do destino, lê-se cada
   seção que o pacote traz e cruza-se por chave (código). Cada registro
   sai como `nuevo`, `cambiado` (lista de campos com antes e depois), `igual` ou
   `solo_destino`. Cada seção decide quais comandos do barramento aplica e quais
   partes bloqueia (com motivo).
2. **Simular.** Todos os comandos são executados com `dryRun` em uma
   transação que é desfeita no final, cada registro em seu próprio savepoint.
   O que falha (permissões, alcance, validações de negócio, regras próprias,
   referências que não existem) é anotado como conflito e sai do plano;
   repete-se até que tudo passe (o que dependia do que falhou também cai).
3. **Aplicar.** O que passou na simulação é executado com `bus.executeInTx` dentro
   de **uma única transação**: cada comando valida sua entrada, permissão e
   alcance, deixa seu `command_log` e sua auditoria, emite seus eventos e, se
   pedir, cria sua solicitação de aprovação. Se qualquer comando falhar,
   tudo é desfeito e o relatório diz por quê.
4. **Idempotência.** Aplicar duas vezes o mesmo arquivo não muda nada na
   segunda vez: a comparação sai toda "igual" e não há comandos a executar
   (`ambientes.test.ts` comprova isso). Não se usam chaves de idempotência fixas de
   propósito: se alguém mudou o destino à mão, compara-se de novo com
   o que existe hoje.

Ordem: perfis, depositantes, classes, famílias, tipos de endereço, armazéns, zonas,
endereços, itens, grupos, atribuições de grupo, compatibilidade, campos
personalizados, configurações, regras próprias, modelos de onda, equipamentos e visões
por perfil. O que é arquivado vai no final e em ordem inversa.

## 11. Formato do arquivo

JSON com chaves ordenadas (sempre é escrito igual: dá para versionar no git
e ver o diff). Exemplo resumido:

```json
{
  "formato": "almacen-abierto/paquete-configuracion",
  "version": 1,
  "generado": "2026-12-23T20:00:00.000Z",
  "origen": { "ambiente": "pruebas", "organizacion": "MIEMPRESA" },
  "huella": "5b1c…",
  "secciones": {
    "almacenes": [{ "address": {}, "code": "WH1", "name": "Almacén WH1", "timezone": "America/Mexico_City" }],
    "ubicaciones": [{ "warehouseCode": "WH1", "code": "A-01-01-01", "zoneCode": "STO", "role": "storage", "maxWeightKg": 900, "pickSequence": 5, "...": "..." }],
    "articulos": [{ "ownerCode": "MIEMPRESA", "sku": "LECHE-1L", "baseUom": "PZA",
                    "uoms": [{ "uom": "CAJA", "factor": 12, "level": "case", "...": "..." }],
                    "barcodes": [{ "barcode": "7501055300013", "uom": "PZA" }], "...": "..." }],
    "ajustes": [{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "WH1", "warehouseCode": null, "value": "FEFO" }]
  }
}
```

`huella` é o sha256 de `secciones`: dois arquivos com a mesma huella trazem
exatamente o mesmo conteúdo. Um servidor recusa pacotes de uma versão mais nova
que a sua e seções que não conhece.

| Seção | Chave | Comandos que usa |
|---|---|---|
| `roles` | código | `role.upsert` · arquivar: `role.archive` |
| `duenos` | código | `owner.create` · arquivar: `owner.archive` (pede aprovação) |
| `clases` | código | `item_class.create` |
| `familias` | código | `item_family.create`, `item_family.update` · arquivar: `item_family.archive` |
| `tipos_ubicacion` | código | `location_type.create` |
| `almacenes` | código | `warehouse.create`, `warehouse.update` · arquivar: `warehouse.archive` (pede aprovação) |
| `zonas` | armazém/código | `zone.create` |
| `ubicaciones` | armazém/código | `location.create`, `location.update` · arquivar: `location.archive` |
| `articulos` | depositante/SKU | `item.create`, `item.update`, `item.uom_set`, `item.barcode_add`, `item.family_assign`, `item.handling_set` · arquivar: `item.archive` |
| `grupos_almacenaje` | código | `storage_group.create`, `storage_group.update` · arquivar: `storage_group.archive` |
| `grupos_asignaciones` | grupo/tipo/depositante/código | `storage_group.assign` · arquivar: `storage_group.unassign` |
| `compatibilidad` | par de grupos/armazém/zona | `storage_group.rule_set` · arquivar: `storage_group.rule_clear` |
| `campos_personalizados` | entidade/código | `custom_field.define` · arquivar: `custom_field.archive` |
| `ajustes` | chave@nível:armazém/código | `setting.set` · arquivar: `setting.clear` (volta a herdar) |
| `reglas_propias` | código | `rule.create`, `rule.update`, `rule.set_status` (ativar pode pedir aprovação) |
| `plantillas_ola` | armazém/código | `wave.template_set` |
| `equipos` | código | `device.register` (token novo no destino), `device.update` · arquivar: `device.archive` |
| `vistas_por_rol` | perfil/tabela/nome | `view_pref.save` · arquivar: `view_pref.archive` |
| `disenos` | tipo/armazém/chave (só o publicado: fluxos do coletor, macros e textos de comandos) | `flow.save_draft` + `flow.publish`, `macro.save_draft` + `macro.publish`, `command_text.publish` (são validados contra os comandos e regras do destino; os avisos já foram aceitos na origem) · arquivar: `flow.rollback`, `macro.rollback`, `command_text.rollback` |

## 12. Diferenças de informação entre ambientes

Os ambientes nunca são idênticos. O que é preciso saber:

- **Os ids não servem entre ambientes**; por isso tudo vai por código. Se um
  código muda de nome (por exemplo, um endereço renomeado), para o
  pacote é um endereço novo e o antigo fica "só no destino".
- **O depositante padrão tem o nome da organização.** Use o mesmo código
  de organização em todos os ambientes (`pnpm org:create -- --org
  MIEMPRESA`); senão, os itens do depositante padrão aparecem como novos
  de outro depositante.
- **O destino tem operação e a origem talvez não.** Por isso as mudanças
  perigosas com estoque são bloqueadas (seção 13).
- **O destino pode ter coisas a mais.** Embalagens ou códigos de barras extras em um
  item não contam como mudança (não há comando para removê-los e não
  atrapalham). Registros inteiros a mais aparecem como "só no destino".
- **Alguns comandos só adicionam ou mudam, não removem.** Um valor vazio no
  pacote para um campo que no destino tem valor (por exemplo, a descrição
  de um grupo) não conta como mudança nas seções marcadas assim
  (perfis, famílias, armazéns, grupos).
- **Usuários diferentes.** As visões por perfil viajam; as pessoais não. O
  operador atribuído a um equipamento não viaja.

## 13. Conflitos e como resolvê-los

| Conflito | Por que é bloqueado | Como resolver |
|---|---|---|
| "O endereço … tem N unidades: … não são alterados" | Mudar capacidade, função, temperatura ou mistura com mercadoria dentro pode deixá-la onde já não cabe ou não deve estar. As sequências de separação e endereçamento podem ser mudadas | Esvazie o endereço (mover) e aplique de novo, ou altere à mão no destino se tiver certeza |
| "… muda de unidade base … e já tem movimentações" | As quantidades salvas significariam outra coisa (24 unidades passariam a ser 24 litros) | Crie um item novo com outro SKU e arquive o antigo quando esvaziar |
| "A unidade CAJA … muda de 12 para 6 unidades e já tem …" | O que foi contado em caixas mudaria de quantidade | Crie outra unidade (CAJA2) em testes e exporte de novo |
| "Código repetido: … já é do item …" | Um código de barras só pode pertencer a um item | Remova o código do outro item no destino, ou corrija o pacote |
| "Código repetido no arquivo" | O mesmo código aparece duas vezes no pacote (arquivo editado à mão) | Deixe só um |
| "Não há um comando para mudar …" (nome de depositante, zona, classe, tipo de endereço; zona ou tipo de um endereço; controle de lote/série/validade) | O sistema não tem essa mudança como comando: seria feita por fora das regras | Faça à mão no destino se realmente precisar mudar, ou crie um novo |
| "A família … muda de nível" / "A regra … muda de ponto de acoplamento" / "O equipamento … muda de armazém, tipo ou protocolo" | São mudanças de identidade | Crie um novo com outro código |
| "Ao simular, falha: …" | Um comando do barramento o recusou: permissão, alcance, validação, regra própria, algo que não existe no destino | Leia a mensagem: é a mesma que você veria na tela |
| "Não há um comando para arquivar …" | Com `--archivar-sobrantes`, essa seção não tem arquivamento (zonas, classes, tipos de endereço) | Fica; arquive à mão se for preciso |

O que pede aprovação de outra pessoa (arquivar um depositante ou um armazém,
ativar uma regra que bloqueia) fica como solicitação em **Aprovações** e o
relatório o lista em "Pedem aprovação".

## 14. Copiar produção para testes (anonimizada)

```bash
PGPASSWORD=... PRUEBAS_ADMIN_PASSWORD='una-contraseña-larga-de-pruebas' \
scripts/copiar-produccion-a-pruebas.sh backups/almacen-20261223-0300.dump almacen_pruebas_20261223 admin
```

1. Restaura o backup diário (`pg_dump -Fc`, o de `docs/OPERACION.md`) em
   um banco **novo** com `scripts/restaurar-respaldo.sh` (nunca escreve sobre
   um banco existente; nunca mexe na produção). Se o backup for o criptografado
   com age de `respaldo-externo.sh`, descriptografe-o antes.
2. Rode `pnpm entorno:anonimizar -- --es-una-copia --conservar-usuario admin`
   com o dono do banco (`MIGRATION_DATABASE_URL`). Ele se recusa se
   `APP_ENV` for `produccion` ou não estiver definido. Faz:
   - **Pessoas:** usuários viram `usuario-N` / "Usuario N" (exceto o que é
     conservado); senhas, segundo fator, sessões e chaves de API da
     produção ficam inválidas. O usuário conservado entra com
     `PRUEBAS_ADMIN_PASSWORD` e precisa ativar seu segundo fator de novo.
   - **Dados pessoais:** contatos de parceiros vazios; dos endereços de
     entrega só ficam cidade, estado, CEP e país; motoristas,
     placas, testemunhas e IPs anonimizados.
   - **Saídas:** webhooks desativados, sistemas externos arquivados, equipamentos
     desativados e com token novo (o gateway da planta já não conecta),
     impressoras apontando para um endereço que não existe, entregas pendentes
     canceladas.
   - **Histórico:** dentro da auditoria, do log de comandos, das mensagens
     recebidas, dos eventos, das aprovações, das importações e dos trabalhos, substitui-se
     o valor das chaves pessoais (`shipTo`, `contact`, `username`,
     `displayName`, `email`, `phone`, `address`, `driverName`, `plates`…). O
     corpo das mensagens recebidas é substituído por completo.
3. Inicie o servidor de testes com `APP_ENV=pruebas` apontando para o banco
   novo.

O que é preciso saber:

- **A cadeia de auditoria da cópia já não verifica** (o
  histórico foi alterado). É esperado; a da produção continua intacta.
- Os nomes de itens, clientes (razão social) e armazéns ficam:
  são dados do negócio, não de pessoas. Se no seu caso um cliente for uma
  pessoa física, o nome dele fica: adicione a chave ao array
  `LLAVES_PERSONALES` ou limpe `wms.partner.name` no seu próprio script.
- Os campos personalizados com dados pessoais (se você os definiu) não são
  limpos sozinhos: revise-os.

## 15. Arquivo histórico

O almacen-abierto **nunca apaga**: a produção conserva tudo. O arquivo
histórico é uma foto fixa para consultar à parte (por exemplo, ao fechar o
ano), sem sobrecarregar a produção nem arriscar mudanças.

```bash
# De um backup diário:
scripts/crear-archivo-historico.sh backups/almacen-20261231-0300.dump almacen_archivo_2026

# De um instante exato (PITR, veja docs/OPERACION.md):
scripts/restaurar-a-un-instante.sh base.tar wal/ '2026-12-31 23:59:00-06' /srv/archivo-2026
scripts/crear-archivo-historico.sh --solo-preparar almacen   # sobre esse banco restaurado

# Congelado (somente leitura para todos; consultado por SQL ou BI, a web não abre sessões):
CONGELAR=1 scripts/crear-archivo-historico.sh backups/....dump almacen_archivo_2026
```

O script cria o perfil de banco `wms_archivo` (só `SELECT`) para relatórios ou uma
ferramenta de BI. Para consultá-lo na web, inicie um servidor com
`APP_ENV=archivo MIGRATE_ON_START=false WORKER=false`: a barra fica cinza e
o barramento recusa todo comando de registro.

```mermaid
flowchart LR
    P["Produção<br/>(nunca apaga)"] -->|"backup diário ou PITR em uma data"| R["Banco restaurado novo"]
    R -->|"crear-archivo-historico.sh"| A["Arquivo histórico<br/>APP_ENV=archivo<br/>perfil wms_archivo somente leitura"]
    A --> W["Web: só consulta"]
    A --> B["SQL / BI com wms_archivo"]
```

## 16. CI/CD sugerido

A configuração pode ser tratada como código: o pacote vive no git e cada
mudança passa por revisão.

```mermaid
flowchart LR
    T["Testes"] -->|"entorno:exportar (diário ou à mão)"| G["PR no repositório de configuração<br/>(diff legível do JSON)"]
    G -->|"CI: entorno:comparar --falla-si-conflictos contra a produção"| C["Relatório no PR"]
    C -->|"aprovação de uma pessoa (environment do GitHub com revisores)"| A["entorno:aplicar --si na produção"]
    A --> K["Salvar o relatório como artefato"]
```

Exemplo de job do GitHub Actions (em um repositório **privado** de
configuração; as credenciais vão em *secrets*, nunca no repositório):

```yaml
name: Configuración a producción
on:
  pull_request: { paths: ['config/paquete.json'] }
  push: { branches: [main], paths: ['config/paquete.json'] }
jobs:
  comparar:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js comparar /config/paquete.json
               --usuario despliegue --reporte /config/comparacion.md --falla-si-conflictos
      - uses: actions/upload-artifact@v4
        with: { name: comparacion, path: config/comparacion.md }
  aplicar:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: produccion   # pede a aprovação de um revisor antes de rodar
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js aplicar /config/paquete.json
               --usuario despliegue --si --reporte /config/aplicado.md
```

Recomendações:

- Um usuário próprio para implantações (`despliegue`) com um perfil que tenha só
  as permissões de configuração: assim a auditoria diz que foi a implantação e
  não uma pessoa.
- Comparar com o usuário do app (`wms_app`): a simulação escreve dentro de
  uma transação que é desfeita, então precisa dos mesmos privilégios que
  o app. Não lhe dê privilégios de dono do banco.
- Se a produção não for alcançável a partir do CI, rode os mesmos comandos no
  servidor de produção com o arquivo baixado do PR.
- A versão do servidor deve ser a mesma (ou mais nova) no destino que na
  origem; um pacote de versão mais nova é recusado.

## 17. O que falta ou está simulado (com honestidade)

- Ainda não viajam: incompatibilidades de classes de risco, catálogo de
  caixas e paletes, regras de palete, padrões de mão de obra, relatórios salvos,
  variantes de telas RF, slots fixos e regras de ressuprimento, porta-paletes e
  corredores com geometria, compartimentos, valores de campos personalizados,
  fornecedores/clientes/transportadoras e mapeamentos de integração (estes últimos
  são diferentes por ambiente de propósito). Eles são adicionados como seções novas
  em `entorno/secciones.ts`.
- Uma renomeação de código aparece como "novo + só no destino"; não há
  detecção de renomeações.
- Cada registro é um comando: 20 mil endereços novos levam minutos (são
  simulados e aplicados). Para cargas iniciais grandes, continua sendo melhor a
  migração por arquivo (`docs/migracion.md`).
- A tela Ambientes não tem teste de Playwright próprio; o servidor
  (exportar, comparar, aplicar, conflitos, idempotência, anonimização,
  marca e bloqueio de saídas, arquivo) está testado em
  `apps/server/test/ambientes.test.ts`.
- Os scripts de cópia e arquivo (`scripts/*.sh`) não rodam no CI; usam
  `restaurar-respaldo.sh`, que tem seu job de backup no CI.
