<!-- fuente: docs/seguridad.md 3ae11f3d552b -->
# almacen-abierto 的安全

[Español](../seguridad.md) · [English](../en/seguridad.md) · **简体中文** · [日本語](../ja/seguridad.md) · [Português](../pt-BR/seguridad.md) · [Deutsch](../de/seguridad.md)

安全不是项目的一个阶段：每个模块都用自己的控制措施收尾，
CI 不允许任何带高危或严重问题的东西合入 `main`。

## 威胁模型

| 威胁 | 例子 | 控制措施 | 在哪里 |
| --- | --- | --- | --- |
| 账号被盗 | 一个密码泄露的管理员试图清空一个仓库 | 应用没有 `DELETE`、两人审批、MFA、突发操作时冻结 | `001_core.sql`、`core/bus.ts`、`modules/security.ts` |
| 权限提升 | 操作员直接调用主管的命令 | 总线按命令检查权限，按仓库/货主检查范围；谁都不能授予超出自己拥有的权限 | `core/authz.ts`、`core/bus.ts` |
| 伪造或重复的外部指令 | 有人重发或伪造一张订单 | 每个连接器的 HMAC 签名、按 `message_id` 幂等、最小权限的密钥 | `integrations/`（第 6 阶段） |
| 注入 | 导入或 EDI 中夹带 SQL 或脚本 | 查询始终参数化、结构定义校验、严格的 CSP | `postgres.js`、`zod`、`http/security.ts` |
| 篡改历史 | 抹掉一次调整的痕迹 | 不可变的流水账、链式封存的审计 | `001_core.sql`、`core/audit.ts` |
| 勒索软件或服务器损毁 | 服务商宕机、磁盘被加密 | 用公钥加密、存放在启用 Object Lock 的存储中的备份，PITR，经过测试的恢复 | `scripts/respaldo-externo.sh`、`docker-compose.pitr.yml`、`docs/OPERACION.md`，CI 的 `respaldo`、`respaldo-externo` 和 `pitr` 任务 |
| 密钥泄露 | 仓库或日志里出现密钥 | 只用环境变量、CI 中用 gitleaks 扫描、密码绝不进入审计 | `.env.example`、CI |
| 有漏洞的依赖 | 被攻破的 npm 包 | 用 lockfile 锁定精确版本、CI 中的 `pnpm audit`、最少的依赖、CycloneDX SBOM | `.npmrc`、CI（`security` 和 `sbom` 任务） |
| 滥用 AI | 试图写入数据的提示词 | AI 默认关闭，只提议命令，读取都是只读的 | `modules/ai.ts`（第 7 阶段） |
| 暴力破解 | 猜密码 | scrypt、5 次失败后锁定、按 IP 限流、笼统的错误消息 | `http/app.ts` |
| CSRF / 点击劫持 | 别的网站借着 cookie 触发操作 | Cookie `SameSite=Strict` + 请求头 `x-almacen-csrf`、`frame-ancestors 'none'` | `http/app.ts` |

## 如果攻击者进来了：每一级访问权限上靠什么挡住他

负责人的问题：“很多仓库被勒索，甚至数据被删，即使系统跑在自己的服务器上；
这个系统怎么防？”简短的回答是：分层防御。攻击者每拿到一级访问权限，
就会撞上一道不同的防线，而最后一道（放在服务器之外、加密且删不掉的备份）
即使攻击者拿到 root 也挡得住。

各列：**现在靠什么挡住**（附上证明它的文件）、**还缺什么**
（实话实说）和 **第 4 轮**（这一轮新增的内容）。

| 攻击者 | 现在靠什么挡住 | 还缺什么 | 第 4 轮 |
| --- | --- | --- | --- |
| **拿到某个用户的凭据**（被盗的操作员或主管账号） | 按命令检查权限，按仓库和货主检查范围（`core/authz.ts`、`core/bus.ts`）；破坏性操作需要另一个人审批；短时间内大量破坏性操作会被冻结（`core/bus.ts` › `checkDestructiveRate`）；输错 5 次密码后锁定，并按 IP 限流（`http/app.ts`、`http/security.ts`）；什么都不删除（触发器 `no_delete`/`no_truncate`，`001_core.sql`） | 被盗的会话在过期或被撤销之前一直有效；没有“新设备”检查 | 异常活动检测：短时间内大量调整、归档、权限变更、导出或登录失败，会留下提醒和 `security.anomaly` 事件（`core/anomalias.ts`、`170_seguridad_ataques.sql`）。每次登录失败和每次导出都记录在 `wms.security_event` 里 |
| **拿到应用的管理员权限** | `admin` 必须开启 MFA（`http/app.ts` › `enforceMfa`）；谁都不能审批自己提出的请求；审批破坏性操作要求登录时用过 MFA（`modules/security.ts` › `approval.decide`）；组织永远不会没有管理员；用哈希串成链的审计（`core/audit.ts`） | 管理员可以再建一个用户，用它审批自己的请求：这一点无法阻止，只能**检测**（权限变更提醒） | `security.mfa_required_roles` 支持 `"*"` = 任何拥有全部权限的角色，即使它不叫 `admin`（默认就是这样）；修改一个已在使用的 MFA 需要当前验证码，这样被盗的会话就换不掉它；权限变更提醒 |
| **用应用的连接访问数据库**（`DATABASE_URL` 被盗或 SQL 注入） | `wms_app` 角色没有 `DELETE` 和 `TRUNCATE`，也不是任何对象的所有者：不能 `DROP`、`ALTER`，也不能停用触发器；按组织的 RLS（`007_rls.sql`）；库存流水和失败记录不可变；审计记录只接受一次封存 | 它可以对应用需要修改的表（例如余额）执行 `UPDATE`：无法阻止，只能用 `check.js`（余额对照流水）和审计来**检测** | 还收回了它在各 schema 上的 `TRIGGER`、`REFERENCES` 和 `CREATE` 权限（`db/migrate.ts`）；`check.js` 和 `/api/doctor` 检查超级用户、表的所有者、`BYPASSRLS`、`CREATEROLE`/`CREATEDB` 和 `CREATE`（`core/privilegios-db.ts`）；有一个把这些全都试一遍的测试（`test/seguridad-ataques.test.ts`） |
| **拿到数据库所有者用户**（`MIGRATION_DATABASE_URL` 或 `postgres`） | 触发器挡住误操作的 `DELETE`；审计链会暴露被手动修改或删除的行（`verifyAudit`） | 所有者可以停用触发器并改写一切，甚至重算审计链（它不带密钥）。还缺把链头锚定在服务器之外 | 时间点恢复（PITR）：用基础备份和归档的 WAL，可以回到攻击发生前一分钟（`scripts/restaurar-a-un-instante.sh`，`pitr` 任务） |
| **拿到服务器的 root** | 服务器内部没有任何东西能抵挡 root：所以防线放在**外面** | — | 用 age 的**公钥**加密的备份（服务器无法解密），上传到启用 COMPLIANCE 模式 Object Lock 的 S3：到期之前，就算有账号的密钥也删不掉（`scripts/respaldo-externo.sh`，服务 `backup-externo`，`respaldo-externo` 任务会尝试删除并确认删不掉） |
| **加密磁盘的勒索软件** | 同 root | 检测加密行为本身不是应用的职责（由杀毒软件或服务器监控来做） | `docs/OPERACION.md` 第 8 节的逐步应对计划：隔离、在干净的服务器上从不可变备份恢复（或用 PITR 恢复到某个时间点）、校验审计链和余额 |
| **删除或篡改数据的内部员工** | 不存在删除：只能归档；错误用关联的反向流水纠正；大额调整需要审批；一切都记在审计里，包括谁和什么时候 | 有权限的人可以做很多笔低于审批阈值的小调整 | 检测器统计整个组织的调整和归档次数，不论每笔大小，并发出提醒；批量导出也一样 |
| **伪造的集成**（有人冒充 ERP 发订单） | 每个连接器一个最小权限的 API 密钥，并绑定到它的 endpoint；HMAC 签名用恒定时间比较（`security/crypto.ts` › `safeEqual`），时间窗为 5 分钟；按 `message_id` 幂等；映射不能指向破坏性命令（`modules/integrations.ts`） | 签名（v1）没有覆盖消息标识符：第 2 版签名应该把它包含进去 | 防重放：已经用过的签名不能配另一个标识符再用（列 `signature_sha256`，带唯一索引） |
| **被攻破的依赖** | 锁定精确版本的 lockfile、CI 中的 `pnpm audit`、semgrep、gitleaks | Docker 镜像的签名和来源证明 | CI 每次运行都生成 CycloneDX SBOM（构件 `sbom-cyclonedx`）：有了它，几分钟就能回答“我们装的是不是被攻破的那个版本？” |

### 异常活动检测

在 worker 里每分钟运行一次。按组织统计
`security.anomaly_window_minutes`（默认 15 分钟）窗口内的次数：

| 设置（阈值） | 默认值 | 统计什么 |
| --- | --- | --- |
| `security.anomaly_max_adjustments` | 40 | `inventory.adjust*`、`movement.correct`、`count.apply_variances` |
| `security.anomaly_max_archives` | 20 | 任何 `*.archive` 或 `*_archive` 命令 |
| `security.anomaly_max_permission_changes` | 10 | 用户、角色、范围、API 密钥和 `setting.*` |
| `security.anomaly_max_exports` | 15 | 报表导出（Excel/CSV） |
| `security.anomaly_max_failed_logins` | 20 | 登录失败（密码错误、用户不存在、已锁定、MFA 错误） |

超过阈值时，会在 **安全** 中生成一条提醒（写明谁做得最多），
并在 outbox 中生成 `security.anomaly` 事件。给这个事件订阅一个
webhook，让通知发到服务器之外（邮件、聊天工具、
SIEM）：这样即使攻击者控制了应用，通知也能送到。同类提醒还没关闭时，
不会重复提醒。设为 `0` 就关闭该项检查。查询
`view.security_activity` 显示当前计数及其阈值。

### 攻击者删不掉的备份

见 `docs/OPERACION.md` 的 1.4 节（外部备份）和 2.2 节（PITR）。3-2-1 规则：
三份副本，放在两种不同介质上，其中一份在异地；这里的异地副本还是不可变的，
并且用服务器上没有的密钥加密。

## 各层的控制措施

**数据库**
- 两个角色：schema 的所有者（只做迁移）和 `wms_app`（应用），后者没有 `DELETE`、`TRUNCATE`、`TRIGGER`、`REFERENCES` 和 `CREATE`，也不是任何对象的所有者（不能 `DROP`、`ALTER`，也不能停用触发器）。
- 所有表上都有 `no_delete` 和 `no_truncate` 触发器：即使是所有者，不故意停用它们也删不了。
- `inventory_movement` 和 `command_failure` 拒绝 `UPDATE`；`audit_log` 只接受一次封存。
- 余额带 `CHECK (qty >= 0)` 和 `allocated_qty <= qty` 约束。

**应用**
- 授权集中在总线：没有任何 endpoint 能绕过它写入。
- 四眼原则：`approval_request` 不允许提出请求的人自己审批。
- 如果一个用户在 `SECURITY_DESTRUCTIVE_WINDOW_MINUTES` 内做了超过 `SECURITY_DESTRUCTIVE_MAX` 次破坏性操作，就自动冻结。
- `security.mfa_required_roles` 中的角色必须开启 MFA（TOTP）（默认是 `admin` 和 `*`，即任何拥有全部权限的角色）。
- 除突发冻结外，还有异常活动提醒（见上文）。
- 会话使用随机 token，以哈希形式保存；会过期，修改密码时会被撤销。
  时长由组织设定（`security.session_hours`，1 到 24 小时），用户可以在到期提示出现时
  延长自己的会话（无障碍，WCAG 2.2.1），但从登录起最长不超过 7 天；
  每次延长都会被审计（`auth.session_extend`）。

**HTTP**
- 严格的 CSP、`X-Frame-Options: DENY`、`nosniff`、`Referrer-Policy: no-referrer`，生产环境启用 HSTS。
- 限制请求体大小和每个 IP 的请求数；登录有专门的限制。

**CI**
- 权限被拒的反向测试（`apps/server/test`）。
- `pnpm audit --prod --audit-level high`。
- gitleaks（密钥）和 semgrep（TypeScript、Node、SQL 注入、密钥）。
- CycloneDX SBOM（`sbom` 任务）、启用 Object Lock 并尝试删除自身的外部备份（`respaldo-externo`），以及时间点恢复（`pitr`）。

## 给安装者的加固指南

1. 在 `.env` 中为 `POSTGRES_PASSWORD` 和 `WMS_APP_PASSWORD` 使用又长又互不相同的密码。
2. 应用必须以 `wms_app` 身份连接。在 **安全 → 系统诊断**（`GET /api/doctor`）里确认它显示无法删除。
3. 通过命令行创建组织（`pnpm org:create`）；让 `SETUP_TOKEN` 保持为空。
4. 把应用放在 HTTPS 后面（Caddy、Nginx 或你的托管平台的代理），只有在这种情况下才开启 `TRUST_PROXY=true`。
5. 开启启用 Object Lock 的加密外部备份（`--profile backup-externo`），可以的话再开启 PITR（`docker-compose.pitr.yml`）。每月在另一台机器上验证一次恢复（`scripts/verificar-respaldo-externo.sh`）。
6. 为所有拥有主管权限的人员开启 MFA。
7. 每周查看安全提醒，并给 `security.anomaly` 订阅一个 webhook，在服务器之外接收它们。
8. 如果希望应用提醒你有新版本（包含安全补丁），就把 `UPDATE_CHECK_URL` 设为一个发布最新版本号的 https 地址；提醒会出现在 **安全** 中。默认关闭：没有这个变量，服务器不会访问互联网。
