<!-- fuente: docs/seguridad.md 3ae11f3d552b -->
# Segurança no almacen-abierto

[Español](../seguridad.md) · [English](../en/seguridad.md) · [简体中文](../zh-CN/seguridad.md) · [日本語](../ja/seguridad.md) · **Português** · [Deutsch](../de/seguridad.md)

A segurança não é uma fase do projeto: cada módulo a fecha com os seus próprios
controles e o CI não deixa integrar nada à `main` com achados altos ou críticos.

## Modelo de ameaças

| Ameaça | Exemplo | Controle | Onde fica |
| --- | --- | --- | --- |
| Conta comprometida | Um admin com senha vazada tenta esvaziar um armazém | Sem `DELETE` para o app, aprovação de duas pessoas, MFA, congelamento por rajada | `001_core.sql`, `core/bus.ts`, `modules/security.ts` |
| Escalada de privilégios | Um operador chama direto um comando de supervisor | Permissão por comando e alcance por armazém/depositante no barramento; ninguém concede mais do que tem | `core/authz.ts`, `core/bus.ts` |
| Instrução externa falsa ou repetida | Alguém reenvia uma ordem ou a fabrica | Assinatura HMAC por conector, idempotência por `message_id`, chaves com permissões mínimas | `integrations/` (fase 6) |
| Injeção | SQL ou scripts em importações ou EDI | Consultas sempre parametrizadas, validação de esquema, CSP rigorosa | `postgres.js`, `zod`, `http/security.ts` |
| Manipulação do histórico | Apagar os rastros de um ajuste | Livro de movimentos imutável, auditoria selada em cadeia | `001_core.sql`, `core/audit.ts` |
| Ransomware ou perda do servidor | Queda do provedor, disco criptografado | Backups criptografados com chave pública em armazenamento com Object Lock, PITR, restauração testada | `scripts/respaldo-externo.sh`, `docker-compose.pitr.yml`, `docs/OPERACION.md`, jobs `respaldo`, `respaldo-externo` e `pitr` do CI |
| Segredos expostos | Chaves no repo ou em logs | Só variáveis de ambiente, varredura com gitleaks no CI, a senha nunca entra na auditoria | `.env.example`, CI |
| Dependências vulneráveis | Pacote npm comprometido | Versões exatas com lockfile, `pnpm audit` no CI, dependências mínimas, SBOM CycloneDX | `.npmrc`, CI (jobs `security` e `sbom`) |
| Abuso da IA | Um prompt que tenta gravar | IA desativada por padrão, só propõe comandos, leituras somente leitura | `modules/ai.ts` (fase 7) |
| Força bruta | Adivinhar senhas | scrypt, bloqueio após 5 tentativas, limite por IP, mensagem genérica | `http/app.ts` |
| CSRF / clickjacking | Um site alheio dispara ações com o cookie | Cookie `SameSite=Strict` + cabeçalho `x-almacen-csrf`, `frame-ancestors 'none'` | `http/app.ts` |

## Se um atacante entrar: o que o detém em cada nível de acesso

A pergunta do dono: "muitos armazéns foram sequestrados e até tiveram
informações apagadas, mesmo com o sistema rodando em servidores próprios; como este
se defende?". A resposta curta: por camadas. Cada nível de acesso que um
atacante ganha esbarra em uma defesa diferente, e a última (backups criptografados e
impossíveis de apagar fora do servidor) resiste mesmo que o atacante seja root.

Colunas: **o que o detém hoje** (com o arquivo que o comprova), **o que falta**
(dito sem rodeios) e **onda 4** (o que foi adicionado nesta rodada).

| Atacante | O que o detém hoje | O que falta | Onda 4 |
| --- | --- | --- | --- |
| **Com as credenciais de um usuário** (operador ou supervisor roubado) | Permissão por comando e alcance por armazém e depositante (`core/authz.ts`, `core/bus.ts`); o que é destrutivo pede aprovação de outra pessoa; congelamento se ele faz uma rajada de ações destrutivas (`core/bus.ts` › `checkDestructiveRate`); bloqueio após 5 senhas erradas e limite por IP (`http/app.ts`, `http/security.ts`); nada é apagado (triggers `no_delete`/`no_truncate`, `001_core.sql`) | Uma sessão roubada continua viva até expirar ou ser revogada; não há verificação de "dispositivo novo" | Detector de atividade anormal: muitos ajustes, arquivamentos, mudanças de permissões, exportações ou logins com falha em pouco tempo geram alerta e evento `security.anomaly` (`core/anomalias.ts`, `170_seguridad_ataques.sql`). Cada login com falha e cada exportação ficam em `wms.security_event` |
| **Com acesso de administrador do app** | MFA obrigatório para `admin` (`http/app.ts` › `enforceMfa`); ninguém aprova o que pediu; aprovar algo destrutivo exige ter entrado com MFA (`modules/security.ts` › `approval.decide`); a organização nunca fica sem administrador; auditoria encadeada com hash (`core/audit.ts`) | Um administrador pode criar um segundo usuário e se aprovar com ele: isso não é impedido, é **detectado** (alerta de mudanças de permissões) | `security.mfa_required_roles` aceita `"*"` = qualquer perfil com todas as permissões, mesmo que não se chame `admin` (já vem assim por padrão); trocar um MFA que já funciona exige o código atual, para que uma sessão roubada não o substitua; alerta por mudanças de permissões |
| **Com acesso ao banco com a conexão do app** (`DATABASE_URL` roubada ou uma injeção SQL) | O role `wms_app` não tem `DELETE` nem `TRUNCATE` e não é dono de nada: não pode `DROP`, `ALTER`, nem desativar triggers; RLS por organização (`007_rls.sql`); movimentos e falhas imutáveis; a auditoria só aceita o seu selo uma vez | Pode fazer `UPDATE` em tabelas que o app precisa alterar (por exemplo, saldos): isso não é impedido, é **detectado** com `check.js` (saldos contra movimentos) e com a auditoria | Também lhe são retirados `TRIGGER`, `REFERENCES` e `CREATE` nos esquemas (`db/migrate.ts`); `check.js` e `/api/doctor` verificam superusuário, dono das tabelas, `BYPASSRLS`, `CREATEROLE`/`CREATEDB` e `CREATE` (`core/privilegios-db.ts`); teste que tenta tudo (`test/seguridad-ataques.test.ts`) |
| **Com o usuário dono do banco** (`MIGRATION_DATABASE_URL` ou `postgres`) | Os triggers detêm um `DELETE` por descuido; a cadeia de auditoria denuncia linhas alteradas ou apagadas à mão (`verifyAudit`) | O dono pode desativar triggers e reescrever tudo, inclusive recalcular a cadeia de auditoria (ela não leva chave secreta). Falta ancorar a cabeça da cadeia fora do servidor | Recuperação a um ponto no tempo (PITR): com o backup base e o WAL arquivado, volta-se ao minuto anterior ao ataque (`scripts/restaurar-a-un-instante.sh`, job `pitr`) |
| **Com root no servidor** | Nada dentro do servidor resiste ao root: por isso a defesa fica **fora** | — | Backups criptografados com a chave **pública** do age (o servidor não consegue descriptografá-los) e enviados ao S3 com Object Lock em modo COMPLIANCE: nem com a chave da conta eles são apagados antes da data (`scripts/respaldo-externo.sh`, serviço `backup-externo`, job `respaldo-externo` que tenta apagar e comprova que não consegue) |
| **Ransomware que criptografa o disco** | Igual ao root | Detectar a criptografia em si não é tarefa do app (isso é feito por um antivírus ou pelo monitor do servidor) | Plano de resposta passo a passo em `docs/OPERACION.md`, seção 8: isolar, restaurar a partir do backup imutável (ou a um instante com PITR) em um servidor limpo, verificar a cadeia de auditoria e os saldos |
| **Funcionário interno que apaga ou altera** | Não existe apagar: arquiva-se; os erros são corrigidos com o movimento inverso ligado; ajustes grandes com aprovação; tudo fica na auditoria com quem e quando | Alguém com permissão pode fazer muitos ajustes pequenos abaixo do limite de aprovação | O detector conta ajustes e arquivamentos de toda a organização, independentemente do tamanho de cada um, e avisa; as exportações em massa também |
| **Integração falsa** (alguém envia pedidos em nome do ERP) | Chave de API por conector com permissões mínimas e ligada ao seu endpoint; assinatura HMAC comparada em tempo constante (`security/crypto.ts` › `safeEqual`) com janela de 5 minutos; idempotência por `message_id`; um mapeamento não pode apontar para um comando destrutivo (`modules/integrations.ts`) | A assinatura (v1) não cobre o identificador da mensagem: uma versão 2 da assinatura deveria incluí-lo | Antirrepetição: uma assinatura já usada não é aceita com outro identificador (coluna `signature_sha256` com índice único) |
| **Dependência comprometida** | Lockfile com versões exatas, `pnpm audit` no CI, semgrep, gitleaks | Assinatura e procedência da imagem Docker | SBOM CycloneDX em cada execução do CI (artefato `sbom-cyclonedx`): com ele se responde em minutos "temos instalada a versão comprometida?" |

### Detecção de atividade anormal

Roda a cada minuto no worker. Conta, na janela
`security.anomaly_window_minutes` (15 min por padrão), por organização:

| Configuração (limite) | Padrão | O que conta |
| --- | --- | --- |
| `security.anomaly_max_adjustments` | 40 | `inventory.adjust*`, `movement.correct`, `count.apply_variances` |
| `security.anomaly_max_archives` | 20 | Qualquer comando `*.archive` ou `*_archive` |
| `security.anomaly_max_permission_changes` | 10 | Usuários, perfis, alcance, chaves de API e `setting.*` |
| `security.anomaly_max_exports` | 15 | Exportações de relatórios (Excel/CSV) |
| `security.anomaly_max_failed_logins` | 20 | Tentativas de login com falha (senha, usuário inexistente, bloqueado, MFA errado) |

Ao passar de um limite, cria um alerta em **Segurança** (com quem fez mais
dessas ações) e um evento `security.anomaly` no outbox. Assine um
webhook desse evento para que o aviso saia do servidor (e-mail, chat,
SIEM): assim ele chega mesmo que o atacante controle o app. Não repete o alerta
enquanto houver um aberto do mesmo tipo. `0` desativa uma verificação. A consulta
`view.security_activity` mostra as contagens atuais contra os seus limites.

### Backups que o atacante não consegue apagar

Ver `docs/OPERACION.md`, seções 1.4 (backup externo) e 2.2 (PITR). Regra
3-2-1: três cópias, em dois meios diferentes, uma fora do local; aqui a de
fora, além disso, é imutável e está criptografada com uma chave que o servidor não tem.

## Controles por camada

**Banco de dados**
- Dois roles: o dono do esquema (só migra) e `wms_app` (o app), sem `DELETE`, `TRUNCATE`, `TRIGGER`, `REFERENCES` nem `CREATE`, e sem ser dono de nada (não pode `DROP`, `ALTER` nem desativar triggers).
- Triggers `no_delete` e `no_truncate` em todas as tabelas: nem o dono pode apagar sem desativá-los de propósito.
- `inventory_movement` e `command_failure` recusam `UPDATE`; `audit_log` só aceita o seu selo uma vez.
- Saldos com `CHECK (qty >= 0)` e `allocated_qty <= qty`.

**Aplicação**
- Autorização centralizada no barramento: nenhum endpoint grava por fora.
- Regra dos quatro olhos: `approval_request` impede que quem pede aprove.
- Congelamento automático se um usuário fizer mais de `SECURITY_DESTRUCTIVE_MAX` ações destrutivas em `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`.
- MFA (TOTP) obrigatório para os perfis em `security.mfa_required_roles` (por padrão `admin` e `*`, que é qualquer perfil com todas as permissões).
- Alertas por atividade anormal (ver acima) além do congelamento por rajada.
- Sessões com token aleatório guardado como hash; expiram e são revogadas ao trocar a senha.
  A duração é definida pela organização (`security.session_hours`, de 1 a 24 h) e a pessoa pode
  estender a própria sessão a partir do aviso prévio (acessibilidade, WCAG 2.2.1), mas nunca além
  de 7 dias desde que entrou; cada extensão fica auditada (`auth.session_extend`).

**HTTP**
- CSP rigorosa, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, HSTS em produção.
- Limite de tamanho do corpo e de requisições por IP; limite especial no login.

**CI**
- Testes negativos de permissões (`apps/server/test`).
- `pnpm audit --prod --audit-level high`.
- gitleaks (segredos) e semgrep (TypeScript, Node, SQL injection, segredos).
- SBOM CycloneDX (job `sbom`), backup externo com Object Lock que tenta se apagar (`respaldo-externo`) e recuperação a um instante (`pitr`).

## Guia de hardening para quem instala

1. Use senhas longas e diferentes no `.env` para `POSTGRES_PASSWORD` e `WMS_APP_PASSWORD`.
2. O app deve se conectar como `wms_app`. Confira em **Segurança → Diagnóstico da instalação** (`GET /api/doctor`) que ele diz que não pode apagar.
3. Crie a organização pelo console (`pnpm org:create`); deixe `SETUP_TOKEN` vazio.
4. Coloque o app atrás de HTTPS (Caddy, Nginx ou o proxy da sua hospedagem) e ative `TRUST_PROXY=true` só nesse caso.
5. Ative o backup externo criptografado com Object Lock (`--profile backup-externo`) e, se puder, o PITR (`docker-compose.pitr.yml`). Verifique a restauração todo mês a partir de outra máquina (`scripts/verificar-respaldo-externo.sh`).
6. Ative o MFA para todo o pessoal com permissões de supervisão.
7. Revise os alertas de segurança toda semana e assine um webhook de `security.anomaly` para recebê-los fora do servidor.
8. Se você quer que o app avise sobre versões novas (com correções de segurança), defina `UPDATE_CHECK_URL` com um endereço https que publique a última versão; o aviso aparece em **Segurança**. Vem desativado por padrão: sem essa variável o servidor não acessa a internet.
