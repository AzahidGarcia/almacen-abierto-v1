<!-- fuente: docs/OPERACION.md 394c5566ff5a -->
# 生产环境运维

[Español](../OPERACION.md) · [English](../en/OPERACION.md) · **简体中文** · [日本語](../ja/OPERACION.md) · [Português](../pt-BR/OPERACION.md) · [Deutsch](../de/OPERACION.md)

## 一屏速览

- **这是什么：** 维护一套生产环境安装的指南：备份、恢复并验证备份可用、监控、升级、轮换密钥、恢复以及应对事故。
- **给谁看：** 运维服务器的人；每月看一遍，每次事故之后再看一遍。
- **直接跳到：** [1.4 加密且删不掉的外部备份](#14-加密且删不掉的外部备份推荐) · [2. 恢复](#2-恢复并验证备份可用) · [3. 监控](#3-监控) · [4. 升级](#4-升级) · [8. 服务器被加密或被控制时](#8-事故应对计划服务器被加密或被控制时)

写给维护 almacen-abierto 安装的人：备份、
升级、监控、密钥轮换和恢复。每月看一遍，
任何事故之后也要看一遍。这里假定使用的是
[README](../../README.zh-CN.md#无需编程即可安装docker-compose) 中基于 Docker Compose 的参考安装方式；
换成别的托管方式，命令会变，思路不变。

简短例行检查：

| 频率 | 做什么 | 章节 |
|---|---|---|
| 每天 | 昨晚的备份存在，并且已经发到服务器之外（加密并锁定） | 1 |
| 每周 | 异常活动提醒（`security.anomaly`） | 3.2 |
| 每周 | 安全提醒、失败的任务、失败的集成消息 | 3 |
| 每月 | 在**另一台**机器上恢复最近一次外部备份（`scripts/verificar-respaldo-externo.sh`） | 2 |
| 每月 | 校验审计链 | 3.3 |
| 每个新版本 | 按第 4 节升级 | 4 |
| 每 90 天或有人离职时 | 轮换密钥和密码 | 5 |

## 1. 备份

### 1.1 用 Docker Compose 每日备份

`docker-compose.yml` 在一个单独的 profile 里带有 `backup` 服务。它每 24 小时
对整个数据库做一次 `pg_dump -Fc`，输出到 `./backups/almacen-AAAAMMDD-HHMM.dump`，
并删除超过 14 天的文件。

```bash
docker compose --profile backup up -d     # 开启（保持运行）
ls -lh backups/                            # 检查有没有今天的备份
```

一次 `pg_dump` 就能备份所有重要的东西：数据、余额、流水、
封存的审计、任务队列和待发布的事件。除了 EDI 文件夹（`EDI_INBOX_DIR`）之外，
数据库外面没有别的文件，而 EDI 文件夹本身就是合作方发来内容的副本。

### 1.2 把备份移出服务器

和数据库放在同一块磁盘上的备份，既防不了服务器丢失，也防不了
勒索软件。推荐使用第 1.4 节的自动服务
（用公钥加密并锁定防删除）。如果你还没有配好它，
至少每天把备份加密后复制到别处：

```bash
gpg --symmetric --cipher-algo AES256 -o almacen-$(date +%F).dump.gpg backups/almacen-$(date +%Y%m%d)-*.dump
# 然后用你的工具（rclone、rsync、scp）上传到外部存储
```

- 把加密密码保存在密码管理器里；没有它，备份就打不开。
- 至少保留 7 份每日、4 份每周和 3 份每月备份。
- 备份里有客户名称、地址和用户：绝不能不加密就放进代码仓库、
  聊天工具或共享文件夹。

### 1.3 使用托管 Postgres 的情况

如果数据库是托管的（Neon、你所用云平台的 Postgres），使用它的备份，
并且另外在服务商之外自己做一份 `pg_dump`：免费套餐往往没有定时备份，
或者恢复窗口只有几个小时。

### 1.4 加密且删不掉的外部备份（推荐）

1.1 的备份和服务器放在一起：如果攻击者以 root 身份进来，
或者勒索软件加密了磁盘，它也会一起被拿走。
`backup-externo` 服务用两把服务器打不开的锁解决这个问题：

1. **用公钥加密（age）。** 服务器上只有公钥：
   能加密，不能解密。私钥由你离线保管
   （密码管理器、放在保险柜里的 U 盘、纸质备份）。
2. **COMPLIANCE 模式的 Object Lock。** 每个文件上传时都带一个保留期限；
   到期之前谁都删不掉、改不了，即使拿着账号的主密钥也不行。
   支持 Backblaze B2、Wasabi、AWS S3，或者放在另一栋楼里的
   MinIO。

只需准备一次（在你自己的电脑上，不要在服务器上）：

```bash
age-keygen -o almacen-respaldos.key    # 会打印 "Public key: age1..."
# 把 almacen-respaldos.key 保存在服务器之外。没有它就什么都解不开。
```

在你的存储服务商那里：

- 创建一个**开启了 Object Lock** 的 bucket（只能在创建时开启）。
- 为服务器创建一个**只能上传**的访问密钥
  （B2 上：能力 `writeFiles` 和 `writeFileRetentions`，不带 `deleteFiles`；
  AWS 上：`s3:PutObject` 和 `s3:PutObjectRetention`，不带 `s3:DeleteObject*` 和
  `s3:PutBucketObjectLockConfiguration`）。
- 再创建一个**只读**密钥用于校验（第 2 节）；它不放在服务器上。

在服务器的 `.env` 里（见 `.env.example`）：`BACKUP_AGE_RECIPIENTS`（公钥
`age1...`）、`BACKUP_S3_BUCKET`、`BACKUP_S3_ENDPOINT`、`BACKUP_S3_REGION`、
`BACKUP_S3_ACCESS_KEY_ID`、`BACKUP_S3_SECRET_ACCESS_KEY` 和
`BACKUP_RETENTION_DAYS`（默认 35）。然后：

```bash
docker compose --profile backup --profile backup-externo up -d
docker compose logs backup-externo     # 应该显示 "subido ... bloqueado hasta ..."（已上传……锁定至……）
```

它每 24 小时把一份加密的 `pg_dump` 上传到 `dumps/`。如果 bucket 没有开启 Object
Lock，上传会故意失败：早点知道，总比留着一份能被删掉的备份强。
要恢复到某一分钟，再加上 PITR（第 2.2 节）。

**3-2-1 规则。** 数据有三份（运行中的数据库、
1.1 的本地备份和外部备份），放在两种不同介质上（服务器磁盘和
对象存储），其中一份在异地。这里的异地副本还是不可变的、加密的，
这才让它能对付勒索软件：加密或删除服务器的攻击者够不着这份副本。

## 2. 恢复（并验证备份可用）

从没恢复过的备份就不算经过测试。CI 在每次改动时都会测试它
（`respaldo` 任务）；你要每月用自己的数据测试一次。

### 2.1 恢复一个 dump

`scripts/restaurar-respaldo.sh` **总是恢复到一个新数据库**（从不
覆盖已有的数据库），最后执行完整性检查。

使用 Docker Compose 时：

```bash
docker compose cp backups/almacen-20261219-0300.dump db:/tmp/r.dump
docker compose exec db createdb -U postgres almacen_restaurada
docker compose exec db pg_restore -U postgres -d almacen_restaurada --exit-on-error /tmp/r.dump
docker compose exec app sh -c 'DATABASE_URL=postgres://wms_app:$WMS_APP_PASSWORD@db:5432/almacen_restaurada node dist/cli/check.js'
```

检查（`check.js`）必须在三行上都显示 `OK`：

1. 审计链没有缺口，也没有被篡改的行。
2. 余额对照流水：0 处差异。
3. 应用的用户无法删除或清空表。

要把恢复的数据库**切到生产**（事故之后）：停掉
应用，把 `DATABASE_URL` 和 `MIGRATION_DATABASE_URL` 改成恢复后的数据库
（或者给它改名），启动后再运行一次 `check.js`。Postgres
工具的版本必须和服务器一致（16）。

### 2.2 恢复到某个时间点（PITR）

每日 dump 只能让你回到昨晚。如果攻击发生在 14:05，用 PITR
可以回到 14:04，只丢一分钟。

用 Docker Compose 开启它（在 1.4 的基础上）：

```bash
docker compose -f docker-compose.yml -f docker-compose.pitr.yml --profile backup-externo up -d
```

这样，Postgres 至少每 5 分钟就把 WAL（每一次变更的记录）归档到
`wal-archive` 卷中，`backup-externo` 把每个加密后的段上传到 `wal/`，
每天一份基础备份上传到 `base/`，全部启用 Object Lock。
如果你是在这次改动之前安装的，`docker/postgres-pitr/pg_hba.conf` 文件
已经包含 `pg_basebackup` 所需的复制配置行；不需要动数据库。

恢复到某个时间点（在干净的服务器上，绝不覆盖原来的）：

```bash
# 1. 从 bucket 下载早于目标时间点的最近一份基础备份，以及从那天开始的 WAL。
# 2. 用你的私钥解密：
age -d -i almacen-respaldos.key -o base.tar base/almacen-20261223-030000.tar.age
mkdir wal && for f in wal-cifrado/*.age; do age -d -i almacen-respaldos.key -o "wal/$(basename "$f" .age)" "$f"; done
# 3. 启动一份恢复到该时间点的副本（需安装 Postgres 16；以 postgres 用户运行）：
scripts/restaurar-a-un-instante.sh base.tar wal '2026-12-23 14:04:00-06' /srv/restaurada 55433
# 4. 检查：psql -h /srv/restaurada -p 55433 -U postgres -d almacen
#    并在切到生产之前对这个数据库运行 check.js。
```

CI 的 `pitr` 任务在每次改动时用一个测试数据库把这些全做一遍：
造数据、做基础备份、模拟一次攻击（`DROP TABLE` 和修改余额的
`UPDATE`）、恢复到攻击前的时间点并比对计数
（`scripts/prueba-pitr.sh`）。你也可以在自己的测试服务器上照样运行。

### 2.3 每月校验外部备份

在一台**不是**服务器的机器上（只有它有私钥）：

```bash
BACKUP_AGE_IDENTITY=almacen-respaldos.key BACKUP_S3_BUCKET=... BACKUP_S3_ENDPOINT=... \
AWS_ACCESS_KEY_ID=<llave de solo lectura> AWS_SECRET_ACCESS_KEY=... \
PGHOST=localhost PGUSER=postgres PGPASSWORD=... \
scripts/verificar-respaldo-externo.sh
```

（尖括号中的 llave de solo lectura 处填只读密钥。）

它检查最近一份备份是否仍处于锁定状态，解密后恢复到一个新数据库，
并运行 `check.js` 的三项检查。CI 的
`respaldo-externo` 任务对一个启用 Object Lock 的 MinIO 做同样的事，
另外还会用服务器的凭据尝试删除备份，以确认删不掉。

## 3. 监控

### 3.1 健康状况

- 如果应用和数据库都有响应，`GET /api/health` 返回 `{ "ok": true }`。
  镜像里已经用这个路径配置了 `HEALTHCHECK`；把它接到你的外部监控上
  （任何每分钟请求一次、失败就报警的服务都行）。
- `GET /api/doctor`（需要 `view.security_alerts` 权限）会在以下情况报警：应用用一个能删除数据的用户连接、
  以超级用户身份连接，或者设置了 `SETUP_TOKEN`。它还会显示开启了哪些可观测性功能，
  在生产环境中，如果 `/metrics` 没有要求 `METRICS_TOKEN` 也会报警。
- `GET /metrics`（Prometheus 格式，需要 `METRICS_TOKEN`）：每条命令的延迟、
  错误、outbox 和任务的队列，以及 worker 的健康状况。运行
  `docker compose --profile observabilidad up -d` 就能得到 Prometheus、带现成仪表盘的 Grafana，
  以及用于追踪的 Jaeger
  （[技术手册，16.2](manuales/tecnico/estandar.md#162-可观测性)）。

### 3.2 每周检查什么

| 在哪里 | 找什么 | 怎么处理 |
|---|---|---|
| **错误** 页面（`support.view`） | 反复出现的故障（次数、最近一次）、Web、扫码枪和设备网关的错误 | 查找追踪号（[管理手册，17.4](manuales/administracion/estandar.md#174-用追踪号查找错误)）；修好之后点 **处理** |
| **安全** 页面（`view.security_alerts`） | 因短时间内大量破坏性操作被冻结的用户、被撤销的密钥、`anomaly_*` 提醒（大量调整、归档、权限变更、导出或登录失败） | 在“审计”里查看他做了什么；如果是正当操作，执行 `user.unfreeze` 或 `security_alert.resolve`；如果不是，见第 8 节 |
| **集成** 页面（`view.inbox`） | 失败的消息及其原因 | 修正映射或数据，然后 `integration.reprocess` |
| `view.webhooks` | 投递失败的订阅 | 检查目标的 URL 和证书 |
| 每台终端上的 **待发送** 页面 | 断网期间产生冲突的命令 | 交给主管核查；它们绝不会悄悄丢失 |
| **审批** 页面 | 长时间未处理的请求 | 批准或驳回 |
| 数据库，`wms.job` 表 | 处于 `failed` 的任务 | 查看 `last_error`；大多数是发往宕机目标的 webhook |
| 数据库，`wms.outbox_event` 表 | 几分钟前就该发布却没有 `published_at` 的事件 | worker 停了或某个订阅者出错：查看日志 |

有用的查询（以数据库所有者身份，只读）：

```sql
SELECT kind, status, count(*) FROM wms.job GROUP BY 1, 2 ORDER BY 1, 2;
SELECT count(*) AS sin_publicar, min(created_at) AS desde FROM wms.outbox_event WHERE published_at IS NULL;
SELECT command_name, error_code, count(*) FROM wms.command_failure
  WHERE created_at > now() - interval '7 days' GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20;
```

最后一条告诉你哪些命令失败最多、为什么失败：同一个 `invalid` 反复出现，
通常是某个页面或某个集成发来的数据有问题。

### 3.3 审计

在 **审计** 页面，或通过
`POST /api/audit/verify` 校验审计链。如果它说某一行与其哈希不符，就是有人
绕过应用改动了数据库：按安全事故处理（见第 8 节）。

### 3.4 日志

应用把每个事件作为一行 JSON 写到标准输出
（`docker compose logs app`）：时间、级别、消息、追踪号
（`traceId`）、组织、用户（内部 id）、命令、耗时和
结果。意外错误会把详细信息写进日志，而给用户的是一条笼统的消息
及其 **追踪号**。密码、token、邮箱以及用户录入的内容绝不会写进日志。

要查看别人报告的某个操作的全部记录：

```bash
docker compose logs app | grep 4f3a9c1e      # 对方报给你的追踪号（或完整的号码）
docker compose logs app | grep '"level":"error"'
```

在 `info` 级别（默认）会记录拒绝、失败和慢命令
（`comando_lento`，500 ms 及以上；`LOG_SLOW_COMMAND_MS`）。
`LOG_LEVEL=debug` 会加上每条命令、请求和查询（量很大，
也会慢一点：只用于排查问题）；`LOG_LEVEL=warn` 只保留警告和错误；`LOG_FORMAT=texto`
让它在终端里更易读。

## 4. 升级

1. 阅读新版本的说明（迁移、新增的设置及其
   默认值，见 [DECISIONES.md](DECISIONES.md)）。
2. 手动做一次备份：`docker compose exec db pg_dump -U postgres -d almacen -Fc -f /tmp/antes.dump`，
   再用 `docker compose cp db:/tmp/antes.dump backups/` 把它复制到容器外面。
3. 拉取代码并重新构建：

   ```bash
   git pull
   docker compose up -d --build
   ```

   启动时，应用会执行新的迁移（每个迁移在自己的事务中，
   并加锁，防止两个实例同时迁移），并再次收回应用角色的删除权限。
4. 检查：`curl -sf http://localhost:8080/api/health`、
   `docker compose exec app node dist/cli/check.js`，并在 RF 终端上走一遍简短流程。
5. 如果出了问题：迁移没有“回滚”。退回到上一版代码，
   把第 2 步的备份恢复到一个新数据库
   （第 2 节）。

如果你在 `apps/server/src/local/` 里做了定制，这些文件不会和
核心冲突；在构建镜像之前，先在你的分支上运行 `pnpm test`。

## 5. 密钥、密码和机密

它们都放在环境变量里（`.env` 或你的托管平台的机密管理器）。
绝不放进代码仓库或审计记录；CI 用 gitleaks 搜索机密。

### 5.1 集成的 API 密钥

`apikey.rotate` 创建一个权限相同的新密钥，并让旧密钥
只再保留几个小时，这样你可以在 ERP 里换掉它而不中断服务。
密钥只显示一次。如果怀疑它泄露了：
先 `apikey.revoke`（立即生效），再 `apikey.create`。

### 5.2 endpoint 的签名密钥

每个 endpoint 都写明它的 HMAC 密钥存放在哪个变量里（`secretEnv`，16 个
字符以上）。轮换方法：和合作方约好时间，修改变量，
重启应用（`docker compose up -d`），确认对方的下一条消息能通过签名校验。
在此期间，因签名被拒的消息会连同原因留在收件箱里，
合作方可以重发（id 能防止重复）。

### 5.3 数据库密码

```bash
docker compose exec db psql -U postgres -d almacen -c "ALTER ROLE wms_app PASSWORD 'nueva-contraseña-larga'"
# 修改 .env 中的 WMS_APP_PASSWORD 并重启应用
docker compose up -d app
```

`POSTGRES_PASSWORD` 同理，用 `ALTER ROLE postgres`。`.env` 里的密码
只在第一次创建数据库时使用；之后以角色上实际设置的密码为准。

### 5.4 用户

- 有人离职：`user.archive`（他的记录保留；他无法再登录）。
- 忘记密码：`user.reset_password`（登录时要求修改）。
  修改密码会撤销他的所有会话。
- 默认 admin 必须开启 MFA；可以在
  `security.mfa_required_roles` 中扩展到主管。

## 6. 恢复

| 发生了什么 | 怎么处理 |
|---|---|
| 录入错误（数量、库位、批次） | 对该流水执行 `movement.correct`：生成关联的反向流水，并计为人为错误，而不是短少 |
| 某个迁移批次出了问题 | `import.revert`（需审批）：用反向流水恢复库存，并归档创建的内容 |
| 某条自定义规则让作业停了下来 | 暂停它（`rule.set_status` 设为 `paused`）；紧急情况下，`rules.enabled = false` 关闭全部规则 |
| 某个用户被冻结 | 在“审计”里查看他做了什么；如果是正当操作，执行 `user.unfreeze` |
| 某个集成发来了错误数据 | 修正映射（新版本）并重新处理；已经应用的内容用相应的命令纠正 |
| 终端里有冲突的命令 | “待发送”页面：服务器会说明原因；由主管决定 |
| 审计校验不通过或余额对不上 | 按事故处理：冻结访问（断网或停掉应用），把数据库原样备份，把最近一份好的备份恢复到新数据库，用 `check.js` 比对 |
| 服务器丢了 | 新服务器、同一版本的代码、从你的机密管理器取回 `.env`，恢复最近一次备份（第 2 节），运行 `check.js` |
| 服务器被加密（勒索软件）或有人以 root 身份进入 | 第 8 节 |
| 管理员密码丢失 | 由另一位管理员执行 `user.reset_password`。故意没有命令行后门：所以最好始终有两位管理员 |

任何事故之后：记下发生了什么、做了什么、要改变什么，
并检查某个设置或规则能否避免它。

## 7. 加固（安装时做一次）

[docs/seguridad.md](seguridad.md) 的摘要：

1. 为 `POSTGRES_PASSWORD` 和 `WMS_APP_PASSWORD` 设置又长又互不相同的密码。
2. 应用以 `wms_app` 身份连接；`/api/doctor` 可以确认这一点。
3. 通过命令行创建组织；`SETUP_TOKEN` 留空。
4. 通过代理（Caddy、Nginx 或你的托管平台的代理）提供 HTTPS，只有在这种情况下才设置 `TRUST_PROXY=true`。
   不要把 5432 端口暴露到互联网。
5. 开启加密并启用 Object Lock 的外部备份（1.4），可以的话再开启 PITR（2.2）。
6. 为所有拥有主管权限的人员开启 MFA。
7. 至少两位管理员。

## 8. 事故应对计划：服务器被加密或被控制时

写成匆忙之中也能照着做的样子。在知道外部备份是否可用之前，
不要和攻击者谈判（它们几乎总是可用的：这就是它们存在的意义）。

**1. 隔离（几分钟内）。**
- 把服务器从网络上断开（拔网线、云平台的安全组，或者
  关闭网卡）。能不关机就先别关机：内存和进程都是证据。
- 在**另一台**机器上撤销服务器能用的一切：集成的 API 密钥
  （在恢复的副本里或在 ERP 中执行 `apikey.revoke`）、
  bucket 的上传密钥（在服务商的控制台里）、存放在 `.env` 里的
  邮箱或 VPN 密码。
- 通知现场作业：改用纸质单据，或在断网的终端上继续操作；终端上的
  命令会留在队列里，之后再发送（“待发送”页面）。

**2. 保全证据。**
- 可以的话，在动任何东西之前先把磁盘原样复制一份（镜像）。记下
  发现的时间和看到的东西（勒索信、`.encrypted` 文件）。
- 不要在被攻陷的服务器上直接恢复：它可能仍然带毒。

**3. 在干净的服务器上恢复。**
- 新服务器、全新安装的系统、同一版本的代码
  （`git checkout <versión>`），从你的机密管理器取回 `.env`，并使用**新的**
  密码（旧密码视为已被盗）。
- 在有私钥的那台机器上，从 bucket 下载最近一份好的备份并解密
  （第 2.3 节两件事都做）。
- Dump：在新数据库上运行 `scripts/restaurar-respaldo.sh respaldo.dump almacen`。
  用 PITR 的话：运行 `scripts/restaurar-a-un-instante.sh`，恢复到攻击最早迹象出现前的那一分钟
  （第 2.2 节）。

**4. 开放之前先校验。**
- `node dist/cli/check.js`（或 `pnpm --filter @almacen/server check`）必须在三行上都显示
  OK：
  1. 审计链（`verifyAudit`）：没有缺口，也没有被篡改的行；
  2. 余额对照流水：0 处差异；
  3. 应用的用户只有最小权限。
- 在 **审计** 页面（或 `POST /api/audit/verify`）查看中断前的最后一批操作：
  有没有谁都不认识的用户、角色或密钥被创建？把它们归档。
- 查看攻击之前的 `anomaly_*` 和 `destructive_burst` 提醒：它们说明了
  攻击者用哪个用户进来、从什么时候开始。

**5. 恢复作业。**
- 修改所有管理员的密码，并要求所有拥有主管权限的人开启 MFA
  （`security.mfa_required_roles`）。
- 轮换集成的签名密钥（5.2）和 API 密钥（5.1）；
  请合作方重发从恢复时间点以来发过的内容（消息标识符能防止重复）。
- 把中断期间在纸上做的作业录入系统。

**6. 事后。**
- 写下发生了什么、什么时候发现的、丢失了什么（恢复的时间点与攻击之间的分钟数）
  以及要改变什么。
- 查清攻击者是怎么进来的（重复使用的密码、暴露的端口、没打补丁的系统），
  在服务器重新上线之前把漏洞堵上。

链式审计能发现绕过应用做的改动，但拿到数据库所有者用户的攻击者
可以把整条链重新算一遍。所以最终的比对对象是不可变的备份：
从 bucket 恢复的那条链，才是攻击者没能碰到的版本。
