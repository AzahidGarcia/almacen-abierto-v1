<!-- fuente: SECURITY.md 50efaf0fcedb -->
# 安全策略

[Español](SECURITY.md) · [English](SECURITY.en.md) · **简体中文** · [日本語](SECURITY.ja.md) · [Português](SECURITY.pt-BR.md) · [Deutsch](SECURITY.de.md)

## 报告漏洞

请不要开公开 issue。通过私密渠道联系项目维护者（GitHub 的 Security 标签页 → "Report a vulnerability"），并附上：

- 你发现了什么、在哪个版本，
- 复现步骤，
- 你认为它会造成什么影响。

我们最迟在 5 个工作日内回复，并在修复就绪后和你商定公开日期。

## 项目保证的事

- 应用无法删除业务数据：它的数据库角色没有 `DELETE` 和 `TRUNCATE` 权限，而且每张表都有阻止删除的触发器。
- 每一次写入都经过命令总线，由它检查权限和范围。
- 破坏性或批量操作需要第二个人审批。
- 审计记录用 SHA-256 串成链，随时可以校验。
- 仓库里不存放任何密钥；CI 在每次推送时都会扫描密钥。

完整的威胁模型和加固指南见
[docs/seguridad.md](docs/zh-CN/seguridad.md)。
