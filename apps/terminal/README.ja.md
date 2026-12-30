<!-- fuente: apps/terminal/README.md b8f420f74dae -->
# ターミナルモード（apps/terminal）

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

ハンディターミナルと同じRFフローを、SSH（またはtelnet。既定ではオフ）で提供します。VT100/VT220エミュレーターを持つ古いハンディターミナル向けで、ブラウザーは使いません。Webのハンディターミナル画面と同じエンジン、同じコマンドを使います。

## 動かし方

WMSのサーバーが動いている必要があります。設定はすべて環境変数で行います（一覧は`src/config.ts`）。リポジトリにシークレットは置きません。

```bash
TERMINAL_API_URL=http://localhost:8080 pnpm --filter @almacen/terminal start   # ポート2222でSSH
ssh -p 2222 20x16@localhost    # SSHのユーザー名で画面プロファイルを選ぶ。作業者はWMSのユーザーでログインする
```

Docker Composeでは、プロファイル`terminal`（`docker/terminal/Dockerfile`）を使います。telnetは`TERMINAL_TELNET=true`のときだけ、隔離したネットワークで使ってください。暗号化されずに流れます。

## 入口となるファイル

| ファイル | 役割 |
|---|---|
| `src/cli.ts` | 環境の設定でサーバーを起動する |
| `src/servidor.ts` | SSH（`servidor-ssh.ts`）と、有効ならtelnet（`servidor-telnet.ts`）を待ち受ける |
| `src/sesion.ts` | ハンディターミナルを使う1人の作業者：ログイン、フローの選択、各ステップの入力、コマンドの送信（エンジンは`apps/server/src/modules/rf-engine.ts`） |
| `src/pantalla.ts` | 20x16、16x8、40x8、80x24のプロファイルで画面を描く |
| `src/textos.ts`、`src/idiomas/` | ハンディターミナルごとの言語（F7）とそのカタログ。中国語と日本語の全角幅は`src/pantalla.ts`で扱う |
| `src/teclas.ts` | キーマップ（F1ヘルプ、F3戻る…）。`TERMINAL_TECLAS`で変更できる |
| `src/registro.ts` | ハンディターミナルの電波が切れても、作業中のタスクを再開する |
| `src/api.ts` | WMSのクライアント。コマンドごとに冪等キーをつける |

## テスト

```bash
pnpm --filter @almacen/terminal test    # 画面、キー、フロー、再開、telnet（vitest）
pnpm --filter @almacen/terminal bench   # Webのハンディターミナル画面と比べて、各画面にどれだけ上乗せされるか
```

`test/flujos.test.ts`はローカルのPostgresとサーバーのヘルパー（`TEST_DATABASE_NAME`）を使います。ベンチマークは`BENCH_DATABASE_NAME`を使います。

## さらに読む

- [技術マニュアル 13.10 ターミナルモード](../../docs/ja/manuales/tecnico/estandar.md#1310-ターミナルモードブラウザーなしのvt100vt220ハンディターミナル)：設計、セキュリティ、計測。
- [管理マニュアル 13.5](../../docs/ja/manuales/administracion/estandar.md#135-ターミナルモードvt100vt220エミュレーターのハンディターミナルsshまたはtelnet)：ハンディターミナルの設定。
