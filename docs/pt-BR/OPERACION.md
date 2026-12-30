<!-- fuente: docs/OPERACION.md 394c5566ff5a -->
# Operação em produção

[Español](../OPERACION.md) · [English](../en/OPERACION.md) · [简体中文](../zh-CN/OPERACION.md) · [日本語](../ja/OPERACION.md) · **Português** · [Deutsch](../de/OPERACION.md)

## Em uma tela

- **O que é:** guia para manter uma instalação em produção: backups, restaurar e comprovar que o backup funciona, monitoramento, atualizar, rotacionar chaves, recuperar-se e responder a um incidente.
- **Para quem:** quem opera o servidor; revise-o uma vez por mês e depois de cada incidente.
- **Vá direto para:** [1.4 Backup externo criptografado e impossível de apagar](#14-backup-externo-criptografado-e-impossível-de-apagar-recomendado) · [2. Restaurar](#2-restaurar-e-comprovar-que-o-backup-funciona) · [3. Monitoramento](#3-monitoramento) · [4. Atualizar](#4-atualizar) · [8. Se criptografarem ou tomarem o servidor](#8-plano-de-resposta-a-incidentes-se-criptografarem-ou-tomarem-o-servidor)

Guia para quem mantém uma instalação do almacen-abierto: backups,
atualizações, monitoramento, rotação de chaves e recuperação. Revise-o uma vez
por mês e depois de qualquer incidente. Supõe a instalação de referência
com Docker Compose do [README](../../README.pt-BR.md#instalar-sem-programar-docker-compose);
com outra hospedagem os comandos mudam, a ideia não.

Rotina curta:

| A cada | O quê | Seção |
|---|---|---|
| Dia | O backup da noite passada existe e saiu do servidor (criptografado e bloqueado) | 1 |
| Semana | Alertas de atividade anormal (`security.anomaly`) | 3.2 |
| Semana | Alertas de segurança, trabalhos com falha, mensagens de integração com falha | 3 |
| Mês | Restaurar o último backup externo a partir de OUTRA máquina (`scripts/verificar-respaldo-externo.sh`) | 2 |
| Mês | Verificar a cadeia de auditoria | 3.3 |
| Cada versão nova | Atualizar seguindo a seção 4 | 4 |
| A cada 90 dias ou quando alguém sai | Rotacionar chaves e senhas | 5 |

## 1. Backups

### 1.1 Backup diário com Docker Compose

O `docker-compose.yml` traz um serviço `backup` em um perfil separado. A cada 24 h
ele faz `pg_dump -Fc` do banco inteiro em `./backups/almacen-AAAAMMDD-HHMM.dump` e
remove os arquivos com mais de 14 dias.

```bash
docker compose --profile backup up -d     # ligar (fica rodando)
ls -lh backups/                            # conferir que há um de hoje
```

Um único `pg_dump` faz backup de tudo o que importa: dados, saldos, movimentos,
auditoria selada, fila de trabalhos e eventos pendentes. Não há arquivos
fora do banco, exceto a pasta EDI (`EDI_INBOX_DIR`), que já é cópia do que os
parceiros enviam.

### 1.2 Tirá-lo do servidor

Um backup no mesmo disco não protege de um servidor perdido nem de
ransomware. O recomendado é o serviço automático da seção 1.4
(criptografado com chave pública e bloqueado contra exclusão). Se você ainda não o
tem, pelo menos copie-o criptografado para outro lugar todo dia:

```bash
gpg --symmetric --cipher-algo AES256 -o almacen-$(date +%F).dump.gpg backups/almacen-$(date +%Y%m%d)-*.dump
# e envie-o para um armazenamento externo com a sua ferramenta (rclone, rsync, scp)
```

- Guarde a senha de criptografia em um gerenciador de senhas; sem ela o
  backup não abre.
- Mantenha pelo menos 7 diários, 4 semanais e 3 mensais.
- O backup traz nomes de clientes, endereços e usuários: nunca em um
  repositório, um chat ou uma pasta compartilhada sem criptografia.

### 1.3 Hospedagem com Postgres gerenciado

Se o banco for gerenciado (Neon, um Postgres da sua nuvem), use os backups dele e
além disso um `pg_dump` próprio fora do provedor: os planos gratuitos costumam não
ter backups programados ou têm janelas de recuperação de horas.

### 1.4 Backup externo criptografado e impossível de apagar (recomendado)

O backup de 1.1 fica no mesmo servidor: se um atacante entrar como root
ou um ransomware criptografar o disco, ele vai junto. O serviço
`backup-externo` resolve isso com dois cadeados que o servidor não consegue abrir:

1. **Criptografia com chave pública (age).** O servidor só tem a chave
   pública: consegue criptografar, não descriptografar. A chave privada fica com você,
   offline (gerenciador de senhas, pen drive em um cofre, papel).
2. **Object Lock em modo COMPLIANCE.** Cada arquivo é enviado com uma data de
   retenção; até essa data ninguém pode apagá-lo nem alterá-lo, nem com a
   chave mestra da conta. Funciona com Backblaze B2, Wasabi, AWS S3 ou um
   MinIO em outro prédio.

Preparar uma única vez (a partir do seu computador, não do servidor):

```bash
age-keygen -o almacen-respaldos.key    # imprime "Public key: age1..."
# Guarde almacen-respaldos.key FORA do servidor. Sem ela nada é descriptografado.
```

No seu provedor de armazenamento:

- Crie um bucket **com Object Lock ativado** (só é possível ao criá-lo).
- Crie uma chave de acesso para o servidor que **só possa enviar**
  (no B2: capacidades `writeFiles` e `writeFileRetentions`, sem `deleteFiles`;
  na AWS: `s3:PutObject` e `s3:PutObjectRetention`, sem `s3:DeleteObject*` nem
  `s3:PutBucketObjectLockConfiguration`).
- Crie outra chave **somente leitura** para verificar (seção 2); essa não vai no servidor.

No `.env` do servidor (ver `.env.example`): `BACKUP_AGE_RECIPIENTS` (a chave
pública `age1...`), `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`, `BACKUP_S3_REGION`,
`BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` e
`BACKUP_RETENTION_DAYS` (35 por padrão). Depois:

```bash
docker compose --profile backup --profile backup-externo up -d
docker compose logs backup-externo     # deve dizer "subido ... bloqueado hasta ..." (enviado ... bloqueado até ...)
```

Envia um `pg_dump` criptografado a cada 24 h para `dumps/`. Se o bucket não tiver Object
Lock, o envio falha de propósito: é melhor ficar sabendo do que ter um backup
que pode ser apagado. Para recuperar até um minuto exato, adicione o PITR (seção 2.2).

**Regra 3-2-1.** Três cópias dos dados (o banco vivo, o backup local de
1.1 e o externo), em dois meios diferentes (o disco do servidor e o
armazenamento de objetos), uma delas fora do local. Aqui a de fora,
além disso, é imutável e está criptografada, e é isso que a torna útil contra
ransomware: um atacante que criptografa ou apaga o servidor não alcança essa cópia.

## 2. Restaurar (e comprovar que o backup funciona)

Um backup que nunca foi restaurado não está testado. O CI o testa em cada
mudança (job `respaldo`); você, teste-o todo mês com os seus dados.

### 2.1 Restaurar um dump

`scripts/restaurar-respaldo.sh` restaura **sempre em um banco novo** (nunca
grava sobre um existente) e no final roda a verificação de integridade.

Com Docker Compose:

```bash
docker compose cp backups/almacen-20261219-0300.dump db:/tmp/r.dump
docker compose exec db createdb -U postgres almacen_restaurada
docker compose exec db pg_restore -U postgres -d almacen_restaurada --exit-on-error /tmp/r.dump
docker compose exec app sh -c 'DATABASE_URL=postgres://wms_app:$WMS_APP_PASSWORD@db:5432/almacen_restaurada node dist/cli/check.js'
```

A verificação (`check.js`) deve dizer `OK` em três linhas:

1. Cadeia de auditoria sem lacunas nem linhas alteradas.
2. Saldos contra movimentos: 0 diferenças.
3. O usuário do app não consegue apagar nem esvaziar tabelas.

Para **colocar em produção** o banco restaurado (depois de um incidente): pare
o app, mude `DATABASE_URL` e `MIGRATION_DATABASE_URL` para o banco restaurado
(ou renomeie-o), inicie e rode `check.js` de novo. As ferramentas do
Postgres devem ser da mesma versão do servidor (16).

### 2.2 Recuperar a um ponto no tempo (PITR)

Um dump diário leva você de volta à noite passada. Se o ataque foi às 14:05, com PITR
você volta às 14:04 e só perde um minuto.

Ativá-lo com Docker Compose (além de 1.4):

```bash
docker compose -f docker-compose.yml -f docker-compose.pitr.yml --profile backup-externo up -d
```

Com isso o Postgres arquiva o WAL (o registro de cada mudança) no volume
`wal-archive` pelo menos a cada 5 minutos, e o `backup-externo` envia cada segmento
criptografado para `wal/` e um backup base diário para `base/`, tudo com Object Lock.
Se você instalou antes desta mudança, o arquivo `docker/postgres-pitr/pg_hba.conf`
já traz a linha de replicação de que o `pg_basebackup` precisa; não é preciso mexer
no banco.

Restaurar a um instante (em um servidor limpo, nunca por cima do original):

```bash
# 1. Baixe do bucket o backup base mais recente ANTERIOR ao instante e os WAL a partir desse dia.
# 2. Descriptografe-os com a sua chave privada:
age -d -i almacen-respaldos.key -o base.tar base/almacen-20261223-030000.tar.age
mkdir wal && for f in wal-cifrado/*.age; do age -d -i almacen-respaldos.key -o "wal/$(basename "$f" .age)" "$f"; done
# 3. Suba uma cópia no instante (Postgres 16 instalado; rode como usuário postgres):
scripts/restaurar-a-un-instante.sh base.tar wal '2026-12-23 14:04:00-06' /srv/restaurada 55433
# 4. Confira: psql -h /srv/restaurada -p 55433 -U postgres -d almacen
#    e rode check.js contra esse banco antes de colocá-lo em produção.
```

O job `pitr` do CI faz tudo isso em cada mudança com um banco de
teste: cria dados, tira um backup base, simula um ataque (`DROP TABLE` e
`UPDATE` de saldos), restaura ao instante anterior e compara contagens
(`scripts/prueba-pitr.sh`). Você pode rodá-lo do mesmo jeito no seu servidor de testes.

### 2.3 Verificar o backup externo todo mês

A partir de uma máquina que NÃO seja o servidor (a única que tem a chave privada):

```bash
BACKUP_AGE_IDENTITY=almacen-respaldos.key BACKUP_S3_BUCKET=... BACKUP_S3_ENDPOINT=... \
AWS_ACCESS_KEY_ID=<llave de solo lectura> AWS_SECRET_ACCESS_KEY=... \
PGHOST=localhost PGUSER=postgres PGPASSWORD=... \
scripts/verificar-respaldo-externo.sh
```

(Onde diz "llave de solo lectura", use a chave somente leitura da seção 1.4.)

Verifica que o último backup continue bloqueado, descriptografa-o, restaura-o em um
banco novo e roda as três verificações do `check.js`. O job
`respaldo-externo` do CI faz o mesmo contra um MinIO com Object Lock e
além disso tenta apagar o backup com as credenciais do servidor para
comprovar que não consegue.

## 3. Monitoramento

### 3.1 Saúde

- `GET /api/health` responde `{ "ok": true }` se o app e o banco respondem.
  A imagem já traz `HEALTHCHECK` com essa rota; conecte-a ao seu monitor externo
  (qualquer serviço que faça uma requisição a cada minuto e avise se falhar).
- `GET /api/doctor` (com a permissão `view.security_alerts`) avisa se o app se
  conecta com um usuário que pode apagar, como superusuário, ou se há
  `SETUP_TOKEN` definido. Também diz qual observabilidade está ligada e, em
  produção, avisa se `/metrics` não pede `METRICS_TOKEN`.
- `GET /metrics` (formato Prometheus, com `METRICS_TOKEN`): latência por
  comando, erros, fila do outbox e de trabalhos e saúde do worker. Com
  `docker compose --profile observabilidad up -d` você tem Prometheus, Grafana
  com um painel pronto e Jaeger para os traces
  ([manual técnico, 16.2](manuales/tecnico/estandar.md#162-observabilidade)).

### 3.2 O que revisar toda semana

| Onde | O que procurar | O que fazer |
|---|---|---|
| Tela **Erros** (`support.view`) | Falhas que se repetem (contagem, última vez), erros da web, do coletor e do gateway de equipamentos | Procure o código de rastreamento ([manual de administração, 17.4](manuales/administracion/estandar.md#174-buscar-um-erro-com-o-código-de-rastreamento)); depois de corrigido, **Resolver** |
| Tela **Segurança** (`view.security_alerts`) | Usuários congelados por rajada de ações destrutivas, chaves revogadas, alertas `anomaly_*` (muitos ajustes, arquivamentos, mudanças de permissões, exportações ou logins com falha) | Veja o que a pessoa fez em Auditoria; se foi legítimo, `user.unfreeze` ou `security_alert.resolve`; se não, seção 8 |
| Tela **Integrações** (`view.inbox`) | Mensagens com falha e o motivo | Corrija o mapeamento ou o dado e `integration.reprocess` |
| `view.webhooks` | Assinaturas que falham | Confira a URL e o certificado do destino |
| Tela **Não enviados** em cada terminal | Comandos que ficaram em conflito sem rede | Que a supervisão os revise; nunca se perdem em silêncio |
| Tela **Aprovações** | Solicitações antigas sem decisão | Decidir ou rejeitar |
| Banco, tabela `wms.job` | Trabalhos em `failed` | Ver `last_error`; a maioria são webhooks para destinos fora do ar |
| Banco, tabela `wms.outbox_event` | Eventos sem `published_at` de mais de alguns minutos atrás | O worker está parado ou um assinante falha: confira o log |

Consultas úteis (como dono do banco, somente leitura):

```sql
SELECT kind, status, count(*) FROM wms.job GROUP BY 1, 2 ORDER BY 1, 2;
SELECT count(*) AS sin_publicar, min(created_at) AS desde FROM wms.outbox_event WHERE published_at IS NULL;
SELECT command_name, error_code, count(*) FROM wms.command_failure
  WHERE created_at > now() - interval '7 days' GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20;
```

A última diz quais comandos falham mais e por quê: um mesmo `invalid` repetido
costuma ser uma tela ou uma integração que envia um dado errado.

### 3.3 Auditoria

Verifique a cadeia na tela **Auditoria** ou com
`POST /api/audit/verify`. Se ela disser que uma linha não bate com o seu hash, alguém
mudou o banco por fora do app: trate isso como incidente de segurança (seção 8).

### 3.4 Logs

O app escreve uma linha JSON por ocorrência na saída padrão
(`docker compose logs app`): hora, nível, mensagem, código de rastreamento
(`traceId`), organização, usuário (id interno), comando, duração e
resultado. Os erros inesperados saem com o detalhe no log e com uma
mensagem genérica e o seu **Código de rastreamento** para o usuário. Nunca são escritas
senhas, tokens, e-mails nem o que a pessoa digitou.

Para ver tudo de uma ação que foi reportada:

```bash
docker compose logs app | grep 4f3a9c1e      # o código que ditaram para você (ou o completo)
docker compose logs app | grep '"level":"error"'
```

No nível `info` (o normal) ficam as recusas, as falhas e os comandos
lentos (`comando_lento`, 500 ms ou mais; `LOG_SLOW_COMMAND_MS`).
`LOG_LEVEL=debug` adiciona cada comando, requisição e consulta (muito volume e
um pouco mais lento: só para investigar); `LOG_LEVEL=warn` deixa só avisos e erros; `LOG_FORMAT=texto`
o torna legível em um terminal.

## 4. Atualizar

1. Leia as notas da versão nova (migrações, configurações novas e seus
   valores padrão em [DECISIONES.md](DECISIONES.md)).
2. Faça um backup manual: `docker compose exec db pg_dump -U postgres -d almacen -Fc -f /tmp/antes.dump`
   e copie-o para fora do contêiner com `docker compose cp db:/tmp/antes.dump backups/`.
3. Baixe o código e reconstrua:

   ```bash
   git pull
   docker compose up -d --build
   ```

   Ao iniciar, o app aplica as migrações novas (cada uma na sua
   transação, com uma trava para que duas instâncias não migrem ao mesmo tempo) e
   volta a tirar a permissão de apagar do role do app.
4. Confira: `curl -sf http://localhost:8080/api/health`,
   `docker compose exec app node dist/cli/check.js` e um percurso curto no
   coletor RF.
5. Se algo der errado: as migrações não têm "volta". Retorne à versão
   anterior do código e restaure o backup do passo 2 em um banco novo
   (seção 2).

Se você personalizou em `apps/server/src/local/`, esses arquivos não colidem com o
núcleo; rode `pnpm test` no seu branch antes de construir a imagem.

## 5. Chaves, senhas e segredos

Todos ficam em variáveis de ambiente (`.env` ou o gerenciador de segredos da sua
hospedagem). Nunca no repositório nem na auditoria; o CI procura segredos
com gitleaks.

### 5.1 Chaves de API de integrações

`apikey.rotate` cria uma chave nova com as mesmas permissões e deixa a
anterior viva só por algumas horas, para trocá-la no ERP sem interromper o
serviço. A chave é mostrada uma única vez. Se você suspeitar que ela vazou:
`apikey.revoke` (efeito imediato) e depois `apikey.create`.

### 5.2 Segredos de assinatura dos endpoints

Cada endpoint diz em qual variável fica o seu segredo HMAC (`secretEnv`, 16+
caracteres). Para rotacioná-lo: combine o horário com o parceiro, mude a variável,
reinicie o app (`docker compose up -d`) e confirme que a próxima mensagem dele
passa na assinatura. Enquanto isso, as mensagens recusadas pela assinatura ficam na
caixa de entrada com o motivo e o parceiro pode reenviá-las (o id evita duplicados).

### 5.3 Senhas do banco

```bash
docker compose exec db psql -U postgres -d almacen -c "ALTER ROLE wms_app PASSWORD 'nueva-contraseña-larga'"
# mude WMS_APP_PASSWORD no .env e reinicie o app
docker compose up -d app
```

Para `POSTGRES_PASSWORD` é igual, com `ALTER ROLE postgres`. A senha do
`.env` só é usada ao criar o banco pela primeira vez; depois vale a que o
role tiver.

### 5.4 Usuários

- Uma pessoa que sai: `user.archive` (os registros dela ficam; ela não consegue entrar).
- Senha esquecida: `user.reset_password` (pede para trocá-la ao entrar).
  Trocar a senha revoga as sessões dela.
- MFA obrigatório para admin por padrão; amplie-o para a supervisão em
  `security.mfa_required_roles`.

## 6. Recuperar

| O que aconteceu | O que fazer |
|---|---|
| Um erro de digitação (quantidade, endereço, lote) | `movement.correct` sobre o movimento: cria o inverso ligado e o conta como erro humano, não como falta |
| Um lote de migração deu errado | `import.revert` (com aprovação): devolve o estoque com movimentos inversos e arquiva o que foi criado |
| Uma regra própria está parando a operação | Pausá-la (`rule.set_status` para `paused`); em emergência, `rules.enabled = false` desativa todas |
| Um usuário ficou congelado | Veja em Auditoria o que ele fez; se foi legítimo, `user.unfreeze` |
| Uma integração enviou dados errados | Corrija o mapeamento (versão nova) e reprocesse; o que já foi aplicado é corrigido com os seus comandos |
| O terminal traz comandos em conflito | Tela Não enviados: o servidor diz por quê; a supervisão decide |
| A auditoria não verifica ou os saldos não batem | Incidente: congele o acesso (tire a rede ou pare o app), faça backup do banco como está, restaure o último backup bom em um banco novo e compare com `check.js` |
| O servidor foi perdido | Servidor novo, mesma versão do código, `.env` a partir do seu gerenciador de segredos, restaurar o último backup (seção 2), `check.js` |
| Criptografaram o servidor (ransomware) ou alguém entrou como root | Seção 8 |
| Senha de admin perdida | Outro administrador roda `user.reset_password`. De propósito não há porta dos fundos pelo console: por isso convém ter sempre dois administradores |

Depois de qualquer incidente: anote o que aconteceu, o que foi feito e o que muda, e
verifique se uma configuração ou uma regra o teria evitado.

## 7. Hardening (uma vez, ao instalar)

Resumo de [docs/seguridad.md](seguridad.md):

1. Senhas longas e diferentes para `POSTGRES_PASSWORD` e `WMS_APP_PASSWORD`.
2. O app se conecta como `wms_app`; `/api/doctor` confirma isso.
3. Organização criada pelo console; `SETUP_TOKEN` vazio.
4. HTTPS com um proxy (Caddy, Nginx ou o da sua hospedagem) e `TRUST_PROXY=true`
   só nesse caso. Não exponha a porta 5432 à internet.
5. Backup externo criptografado com Object Lock ligado (1.4) e, se puder, PITR (2.2).
6. MFA para todo o pessoal com permissões de supervisão.
7. No mínimo dois administradores.

## 8. Plano de resposta a incidentes: se criptografarem ou tomarem o servidor

Escrito para ser seguido com pressa. Não negocie com o atacante antes de saber
se os seus backups externos funcionam (quase sempre funcionam: é para isso que existem).

**1. Isolar (minutos).**
- Desconecte o servidor da rede (cabo, grupo de segurança da nuvem ou
  desligue a interface). Não o desligue ainda se puder evitar: a memória e
  os processos são evidência.
- Revogue, a partir de OUTRA máquina, o que o servidor podia usar: chaves de API de
  integrações (`apikey.revoke` na cópia restaurada ou no ERP),
  a chave de envio do bucket (no painel do provedor), senhas de
  e-mail ou VPN que estivessem no `.env`.
- Avise a operação: trabalha-se no papel ou no coletor sem rede; os
  comandos dos coletores ficam na fila e são enviados depois (tela
  Não enviados).

**2. Preservar evidências.**
- Se puder, copie o disco como está (imagem) antes de mexer em qualquer coisa. Anote a
  hora em que foi percebido e o que se viu (nota de resgate, arquivos `.encrypted`).
- Não restaure por cima do servidor comprometido: ele pode continuar infectado.

**3. Restaurar em um servidor limpo.**
- Servidor novo, sistema recém-instalado, mesma versão do código
  (`git checkout <versión>`), `.env` a partir do seu gerenciador de segredos com
  senhas NOVAS (as antigas são consideradas roubadas).
- A partir da sua máquina com a chave privada, baixe o último backup bom do
  bucket e descriptografe-o (a seção 2.3 faz as duas coisas).
- Dump: `scripts/restaurar-respaldo.sh respaldo.dump almacen` no banco novo.
  Com PITR: `scripts/restaurar-a-un-instante.sh` até o minuto anterior ao primeiro
  sinal do ataque (seção 2.2).

**4. Verificar antes de abrir.**
- `node dist/cli/check.js` (ou `pnpm --filter @almacen/server check`) deve dar
  OK nas três linhas:
  1. cadeia de auditoria (`verifyAudit`): sem lacunas nem linhas alteradas;
  2. saldos contra movimentos: 0 diferenças;
  3. o usuário do app tem permissões mínimas.
- Na tela **Auditoria** (ou `POST /api/audit/verify`) revise as últimas
  ações antes do corte: há usuários, perfis ou chaves criados que ninguém
  reconhece? Arquive-os.
- Revise os alertas `anomaly_*` e `destructive_burst` anteriores ao ataque: eles dizem
  com qual usuário o atacante entrou e desde quando.

**5. Voltar a operar.**
- Troque as senhas de todos os administradores e exija MFA de todos os
  que tenham permissões de supervisão (`security.mfa_required_roles`).
- Rotacione os segredos de assinatura das integrações (5.2) e as chaves de API (5.1);
  peça aos parceiros que reenviem o que mandaram desde o horário restaurado (o
  identificador da mensagem evita duplicados).
- Registre no sistema o que foi feito no papel durante o corte.

**6. Depois.**
- Escreva o que aconteceu, quando foi detectado, o que se perdeu (os minutos entre o
  instante restaurado e o ataque) e o que muda.
- Verifique como o atacante entrou (senha reutilizada, porta exposta, sistema sem
  patches) e feche essa entrada antes de voltar a publicar o servidor.

A auditoria encadeada detecta mudanças feitas por fora do app, mas um
atacante com o usuário dono do banco poderia recalcular a cadeia inteira.
Por isso a comparação definitiva é contra o backup imutável: a cadeia
restaurada do bucket é a versão que o atacante não conseguiu tocar.
