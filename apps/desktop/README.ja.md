<!-- fuente: apps/desktop/README.md fc7a8ef19a53 -->
# デスクトップアプリ（apps/desktop）

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

同じPWAを、Windows、macOS、Linux向けにTauri 2でネイティブにくるんだものです。ウィンドウはあなたのサーバーが配信するPWAを読み込むので、自動で更新され、セッションもブラウザーと同じように動きます。

状態：最小構成で、**まだどのプラットフォームでもビルドしていません**（書いたマシンにGTKもWebKitもないため）。Rustの依存関係は解決済みです（`src-tauri/Cargo.lock`）。決定とコスト：[ADR 0009](../../docs/ja/adr/0009-rust-rutas-calientes.md)、パート2。

現在できること：サーバーのアドレスを一度だけ尋ねて覚えます（`https://`のみ。テスト用には`http://localhost`も可）。「ログイン時に開く」オプション。インスタンスは1つだけ。サーバーのページはネイティブ機能にアクセスできません。ブラウザーと同じく、システムが認めない証明書は拒否します。

## 動かし方

Rust（https://rustup.rs）、`cargo install tauri-cli --version "^2" --locked`、そして https://v2.tauri.app/start/prerequisites/ にあるシステムの依存関係が必要です（Debian/Ubuntuでは`sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`、macOSでは`xcode-select --install`、WindowsではC++ Build ToolsとWebView2）。

```bash
cd apps/desktop/src-tauri
cargo tauri dev      # テスト用にアプリを開く
cargo tauri build    # インストーラーは src-tauri/target/release/bundle/ に出力（.msi/.exe、.app/.dmg、.deb/.rpm/.AppImage）
```

各インストーラーはそれぞれのシステムでビルドします。macOS向けの実用的なクロスビルドはありません。アイコン：`cargo tauri icon ../../web/public/icon-512.png`。

## 入口となるファイル

| ファイル | 役割 |
|---|---|
| `ui/index.html`、`ui/app.js` | ローカルの接続画面（サーバーのアドレスと自動起動） |
| `src-tauri/tauri.conf.json` | ウィンドウ、識別子、インストーラー |
| `src-tauri/capabilities/default.json` | ネイティブの権限：ローカルの画面専用 |
| `src-tauri/src/` | Rustのコード：シングルインスタンスとautostartのプラグイン |

## テスト

自動テストはまだありません。テスト用のサーバーに対して`cargo tauri dev`で手動で確認します。

## さらに読む

配布する前に：`tauri.conf.json`の仮の識別子`org.almacenabierto.escritorio`を自社ドメインのものに変えてください（後からだと設定を失わずには変えられません）。また、コードに署名してください（署名がないと、WindowsはSmartScreenを表示し、macOSはブロックします）。Tauriのアップデーターを加える場合、その署名鍵はCIの環境変数で渡し、リポジトリには決して置きません。コストと選択肢：[ADR 0009](../../docs/ja/adr/0009-rust-rutas-calientes.md)、パート2。技術マニュアル：[13.6 デスクトップアプリ](../../docs/ja/manuales/tecnico/estandar.md#136-デスクトップアプリ任意)。
