<!-- fuente: docs/adr/0005-framework-web.md 97d08d6afeda -->
# ADR 0005：服务端用 Hono，客户端用 React + Vite 做成 PWA

[Español](../../adr/0005-framework-web.md) · [English](../../en/adr/0005-framework-web.md) · **简体中文** · [日本語](../../ja/adr/0005-framework-web.md) · [Português](../../pt-BR/adr/0005-framework-web.md) · [Deutsch](../../de/adr/0005-framework-web.md)

日期：2026-12-19 · 状态：已采纳

## 背景
系统在现场用 Android 扫码枪、便宜的手机和平板来操作，
Wi-Fi 在金属货架之间和冷库里会断；主管则在桌面电脑上使用。
安装它的是中小企业，装在自己的服务器上，有时是一台迷你主机。
页面基本上就是调用一条命令并显示结果；逻辑都在服务端。

考虑过的方案：
- 在服务端生成页面的服务端框架（Next.js、Remix）。
- 每个平台一个原生应用（Android、iOS、Windows）。
- 小型 API + 可安装、断网也能用的 Web 应用（PWA）。

## 决定
- **服务端：Hono**，运行在 `@hono/node-server` 上。它很小，没有沉重的依赖，
  安全响应头、限流和会话的中间件都很简单。API 是通用的
  （`/api/commands/:nombre`、`/api/queries/:nombre`），
  因为命令能自我描述；不需要几百条路由。
- **校验：zod 4**，它提供结构定义、西班牙语消息，以及 JSON
  Schema；表单、OpenAPI、迁移模板和 AI 的目录都由它生成。
- **客户端：React 19 + Vite 6 + vite-plugin-pwa**，由同一个进程提供。
  它能作为应用安装在 Android、iOS、Windows、macOS 和 Linux 上，不经过应用商店，
  自动更新，并在 IndexedDB 中保存一个命令队列。
- **RF 页面即数据**（`BASE_FLOWS`），由同一个引擎（`RfRunner`）渲染，
  这样企业不用写代码就能做出变体。

## 后果
- 只有一个部署单元，从头到尾只用一种语言（TypeScript）。
- PWA 在任何现代浏览器里都能用，包括装 Android 的 Zebra 和 Honeywell 扫码枪
  （扫码枪像键盘一样输入）。
- 没有服务端渲染：首次加载依赖 JavaScript。对一个需要登录的工作工具来说可以接受；
  它不是公开网站。
- 无法使用浏览器不开放的硬件（USB 直连打印、非键盘模式的蓝牙读码器）。
  打印机通过网络使用（ZPL 发到 9100 端口），读码器用键盘模式。
