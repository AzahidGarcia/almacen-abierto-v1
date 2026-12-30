<!-- fuente: apps/desktop/README.md fc7a8ef19a53 -->
# 桌面应用（apps/desktop）

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

用 Tauri 2 为 Windows、macOS 和 Linux 做的同一个 PWA 的原生外壳：窗口加载你的服务器提供的 PWA，所以它会自动更新，会话也和在浏览器里一样。

状态：最小配置，**还没有在任何平台上编译过**（编写它的那台机器没有 GTK 和 WebKit）。Rust 依赖已经解析好了（`src-tauri/Cargo.lock`）。决策和成本：[ADR 0009](../../docs/zh-CN/adr/0009-rust-rutas-calientes.md)，第 2 部分。

目前能做的：只询问一次服务器地址（只接受 `https://`，测试时可用 `http://localhost`）并记住它；“登录时打开”选项；只运行一个实例；服务器的页面无权使用原生功能；和浏览器一样，拒绝系统不认可的证书。

## 怎样运行

你需要 Rust（https://rustup.rs）、`cargo install tauri-cli --version "^2" --locked`，以及 https://v2.tauri.app/start/prerequisites/ 上列出的系统依赖（Debian/Ubuntu 上：`sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`；macOS 上：`xcode-select --install`；Windows 上：C++ Build Tools 和 WebView2）。

```bash
cd apps/desktop/src-tauri
cargo tauri dev      # 打开应用进行测试
cargo tauri build    # 安装包输出到 src-tauri/target/release/bundle/（.msi/.exe、.app/.dmg、.deb/.rpm/.AppImage）
```

每个安装包都在各自的系统上编译；macOS 没有实用的交叉编译方法。图标：`cargo tauri icon ../../web/public/icon-512.png`。

## 入口文件

| 文件 | 作用 |
|---|---|
| `ui/index.html`、`ui/app.js` | 本地连接页面（服务器地址和自动启动） |
| `src-tauri/tauri.conf.json` | 窗口、标识符和安装包 |
| `src-tauri/capabilities/default.json` | 原生权限：只给本地页面 |
| `src-tauri/src/` | Rust 代码：单实例和 autostart 插件 |

## 测试

暂时没有自动化测试：用 `cargo tauri dev` 连接测试服务器手动测试。

## 延伸阅读

分发之前：把 `tauri.conf.json` 里的临时标识符 `org.almacenabierto.escritorio` 换成你自己域名下的标识符（以后再换就会丢失设置），并给代码签名（不签名的话，Windows 会弹出 SmartScreen，macOS 会拦截它）。如果加上 Tauri 的更新器，它的签名密钥要通过 CI 的环境变量提供，绝不放进仓库。成本和选项：[ADR 0009](../../docs/zh-CN/adr/0009-rust-rutas-calientes.md)，第 2 部分。技术手册：[13.6 桌面应用](../../docs/zh-CN/manuales/tecnico/estandar.md#136-桌面应用可选)。
