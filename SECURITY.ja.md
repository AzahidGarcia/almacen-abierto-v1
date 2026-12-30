<!-- fuente: SECURITY.md 50efaf0fcedb -->
# セキュリティポリシー

[Español](SECURITY.md) · [English](SECURITY.en.md) · [简体中文](SECURITY.zh-CN.md) · **日本語** · [Português](SECURITY.pt-BR.md) · [Deutsch](SECURITY.de.md)

## 脆弱性の報告

公開のissueは作らないでください。プロジェクトのメンテナーに非公開の経路
（GitHubのSecurityタブ →「Report a vulnerability」）で、次の内容を連絡してください。

- 見つけた内容と、そのバージョン
- 再現の手順
- 想定される影響

5営業日以内に返信し、修正ができた時点で、公開日をあなたと相談して決めます。

## このプロジェクトが保証すること

- アプリケーションは業務データを削除できません。データベースのロールには
  `DELETE`も`TRUNCATE`もなく、さらに各テーブルにはそれを防ぐトリガーがあります。
- 書き込みはすべてコマンドバスを通り、そこで権限と範囲を確認します。
- 破壊的な操作や一括の操作には、別の人の承認が必要です。
- 監査ログはSHA-256でチェーン化されており、いつでも検証できます。
- シークレットはリポジトリに一切置きません。CIはプッシュのたびにシークレットをスキャンします。

脅威モデルの全体とハードニングのガイドは
[docs/seguridad.md](docs/ja/seguridad.md)にあります。
