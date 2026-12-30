<!-- fuente: docs/manuales/temas.md e05f99157811 -->
# 修改外观而不破坏任何东西（主题和主题包）

[Español](../../manuales/temas.md) · [English](../../en/manuales/temas.md) · **简体中文** · [日本語](../../ja/manuales/temas.md) · [Português](../../pt-BR/manuales/temas.md) · [Deutsch](../../de/manuales/temas.md)

写给不编程的人（第 2 节），也写给编程的人或把修改交给 AI 的人（第 3 到 7 节）。如果只想要简短的答案，读第 1 节即可。

## 1. 修改外观会影响系统吗？

取决于**怎样**修改：

| 怎样修改 | 会影响流程、无障碍或测试吗？ | 为什么 |
|---|---|---|
| 个性化设置 → 外观（颜色、字体、徽标、圆角、疏密） | 不会 | 只改变 CSS 变量。服务器会拒绝看不清的颜色（`ui.theme`，对比度 4.5:1）。 |
| 由设计师或 AI 做的**主题包**（.json），在同一页面加载 | 通过检查就不会 | 主题包只能修改变量和受限的 CSS。校验器（`lib/themePackage.ts`，服务器、应用和 `pnpm tema:validar` 用的是同一个）会拒绝破坏对比度、焦点、扫码枪尺寸或提示的内容。 |
| 开发人员或 AI **编辑应用的代码**（组件、`styles.css`） | 可能会 | 可能删掉标签或角色、把按钮缩小、隐藏提示，或用对比度不足的颜色。安全网是测试（第 6 节）；最好优先用主题包。 |

黄金法则：**主题改变的是应用的样子，永远不是它做什么**。流程（每个页面要求什么、运行哪条命令、校验什么）存在于服务器和扫码枪引擎中；主题碰不到它们。

依据（第 6 轮）：

- **原先与样式耦合、已经修正的地方。** 测试过去查找 CSS 类（`.tiles .tile`、`.prompt`、`.rf-head h1`、`.rf .actions`）：一次重命名了类的改版就会让测试失败，而功能其实并没有坏。现在测试查找的是角色和名称：现场菜单是一个“现场流程”组，扫码枪的当前步骤是一个标题，步骤的按钮是“步骤操作”组（`apps/e2e/tests/helpers.ts`）。截图的遍历脚本也一样。
- **去掉的固定颜色。** 容器页面用了一个不存在的变量（`--line`，结果落成固定的灰色），还有手写的绿色和红色；托盘示意图、装车单的单据预览、命令列表的选中行，以及 `styles.css` 中的提示和状态标签都有零散的颜色。现在全部来自变量（`styles.css`，`:root` 块）。
- **证明激进主题不会破坏任何东西。** `accesibilidad.spec.ts` › “tema radical”（激进主题）加载 `docs/temas/radical.json`（深色、打字机字体、直角、虚线边框和自定义 CSS），在 14 个管理页面、现场菜单和完整的移库流程上运行 axe，并测量扫码枪的 44 × 44 px。能通过，是因为测试不依赖类名或颜色。
- **带测试的校验器。** `apps/server/test/temas.test.ts`（8 个测试）和 `apps/web/src/lib/themes.test.ts`：11 个现成主题和示例都能通过；隐藏警报、去掉焦点、缩小扫码枪或加载其他网站文件的内容会被拒绝，并用西班牙语说明原因。

换主题后**确实**会变的：手册里的截图是用各行业的主题截的，所以会和你的屏幕不一样。另外，如果开发人员在自己的副本里改了组件，项目每次更新合并代码时都可能产生冲突：用主题包就没有什么需要合并的。

## 2. 写给不编程的人

### 修改颜色和徽标

1. 以管理员身份登录，打开 **个性化设置**（系统管理菜单）。
2. 在 **应用到** 中选择整个组织，或仅当前仓库。
3. 在 **现成主题** 中选一个作为起点（石墨、森林、海洋、沙色、夜间，以及各行业的主题）。
4. 调整 **颜色**、**字体和形状**，并上传你的 **徽标**（PNG、JPEG 或 WebP，小于 150 KB）。所有改动立即可见，但只在你的屏幕上。
5. 如果某个颜色看不清，会出现红字“对比度……至少需要 4.5:1”，**保存外观** 按钮会变为不可用。换掉那个颜色。
6. **保存外观**：从这一刻起，整个团队都能看到。**撤销更改** 会回到已保存的状态。

### 使用别人发给你的主题包

1. 在 **个性化设置** 中，往下找到 **主题包（文件）**。
2. 在 **主题包文件（.json）** 中选择文件。
3. 系统会立刻检查：
   - “已通过无障碍检查”：可以使用；
   - “无法使用这个主题包”加一份列表：每一项都说明要修什么（把它发给制作主题包的人）；
   - “也请检查”：不妨碍使用的提醒。
4. **仅在本设备上测试**：只有你能看到，别人看不到。每个页面顶部会出现“你正在预览测试主题……”，并带有 **移除测试主题** 按钮。
5. 满意的话，点 **为所有人保存主题包**。要撤回，点 **为所有人移除主题包**。
6. **把当前主题下载为主题包** 会给你一个带有你们颜色的文件，可以交给设计师或 AI 作为起点。

如果有人开启了 **高对比度**（个人资料 → 无障碍），即使有主题包，这个人看到的也是高对比度：个人的需要优先于品牌。

```mermaid
flowchart TD
  A[设计师或 AI 做的 .json 文件] --> B[个性化设置 → 主题包]
  B --> C{通过检查了吗？}
  C -- 否 --> D[需要修正的列表] --> A
  C -- 是 --> E[仅在本设备上测试]
  E --> F{满意吗？}
  F -- 否 --> G[移除测试主题]
  F -- 是 --> H[为所有人保存主题包]
  H --> I[每个页面通过 view.theme 获取]
  I --> J{此人使用高对比度吗？}
  J -- 是 --> K[看到高对比度]
  J -- 否 --> L[看到主题包]
```

## 3. 外观的分层（写给编程的人）

从下往上；每一层都覆盖前一层：

1. **令牌**（`apps/web/src/styles.css`，`:root` 块）：颜色、字体、间距、圆角、阴影和最小尺寸的全部变量。下面的规则只使用 `var(--...)`。
2. **主题**（设置 `ui.theme`，外观编辑器，`lib/theme.ts`）：六种基础颜色、字体、圆角、疏密、字号和徽标。派生颜色由它们计算得出（`--muted` 保证 4.5:1、`--border`、`--soft`、`--on-primary`……）。
3. **主题包**（设置 `ui.theme_package`，或设备上的测试主题包 `localStorage["tema-prueba"]`）：可自由修改的变量和受限的 CSS。
4. **个人偏好**（个人资料 → 无障碍）：高对比度会替换颜色并关闭主题包；个人字号（`--user-scale`）会让一切按比例放大。

```mermaid
flowchart LR
  T[styles.css :root<br/>令牌] --> U[ui.theme<br/>颜色和字体]
  U --> P[ui.theme_package<br/>变量和 CSS]
  P --> R[个人偏好<br/>高对比度、字号]
  R --> V[最终看到的样子]
```

无需重新编译：主题和主题包作为组织或仓库的设置保存（用 `setting.set`，有审计），应用在登录时读取（`view.theme`）。不需要重新构建或部署应用。

## 4. 主题包

一个 JSON 文件。现成示例在 [docs/temas/](../../temas/)：`plantilla.json`（所有字段，取出厂值）和 `radical.json`（测试用的那个）。

| 字段 | 必填 | 是什么 |
|---|---|---|
| `formato` | 是 | 始终为 `1` |
| `nombre` | 是 | 最多 60 个字符 |
| `descripcion` | 否 | 最多 300 个字符 |
| `tema` | 否 | 与编辑器相同：`primary`、`accent`、`background`、`surface`、`text`、`nav`（`#rrggbb`）、`brandName`、`font`（`sistema`、`humanista`、`geometrica`、`condensada`、`serif`）、`radius`（0 到 24）、`density`（`comfortable` 或 `compact`）、`fontScale`（0.85 到 1.6） |
| `variables` | 否 | 只能是可自由修改的变量（见下表） |
| `css` | 否 | 装饰用 CSS，最多 20 000 个字符，遵守第 5 节的规则 |

### 可以自由修改的

| 变量 | 取值 | 用途 |
|---|---|---|
| `--font`、`--mono` | 字体列表（`Georgia, serif`） | 正文字体和代码字体 |
| `--shadow` | CSS 阴影或 `none` | 卡片阴影 |
| `--weight-strong` | 400 到 900 | 标题字重 |
| `--ok`、`--err`、`--warn`、`--on-danger` | `#rrggbb` | 状态颜色和危险按钮的文字颜色 |
| `--ok-soft`/`--ok-ink`、`--err-soft`/`--err-ink`、`--warn-soft`/`--warn-ink` | `#rrggbb` | 提示和标签的背景与文字 |
| `--brand-mark-bg` | `#rrggbb` | 徽标背后的背景 |

在 `css` 中还可以改：边框、阴影、卡片和标题的间距、下划线、标签的大写、用 `var(--...)` 的背景……凡是装饰性的都行。

### 不能修改的（校验器会拒绝）

- **最小尺寸**：`--target-min`、`--target-touch`（44 px）、`--rf-target`、`--rf-input`、`--check-size`；按钮、字段、链接、磁贴或扫码枪（`.rf`）上也不能设 `height`、`width`、`min-*`、`max-*`、`padding`、`font-size` 或 `line-height`。字号用 `tema.fontScale` 调整。
- **焦点**：`--focus-*`，以及 `:focus` 上的 `outline: none` 或 `box-shadow: none`。
- **提示、警报和状态**：不能隐藏（`display: none`、`visibility: hidden`、`opacity: 0`、`clip`……）`[role=alert]`、`[role=status]`、`aria-live`、`.notice`、`.badge`、`.sr-only`、“跳到正文”链接或会话提醒。隐藏其他东西只会提醒。
- **用变量改基础颜色和派生颜色**（`--primary`、`--text`、`--muted`……）：它们放在 `tema` 里，那里会测量对比度。
- **基础字号**：`html` 或 `:root` 上的 `font-size`（会破坏每个人自己的字号）。
- **不能引外部资源，不能有代码**：`@import`、`url(...)`、`@font-face`、`expression(`、`javascript:`、`<` 符号、用 `\` 的转义序列。徽标在外观里上传；设备上没装的字体，会用列表中的下一个字体显示。
- **对比度**：文字与背景和卡片之间、按钮、菜单、强调色、链接和状态颜色都要达到 4.5:1（WCAG 1.4.3）。如果某条 CSS 规则同时带有 `#rrggbb` 形式的 `color` 和 `background`，也会测量。强调色在卡片上低于 3:1 时只会提醒（WCAG 1.4.11）。

## 5. 检查、测试和加载

检查一个文件（被拒绝时以代码 1 退出）：

```bash
pnpm tema:validar docs/temas/radical.json mi-tema.json
# OK    docs/temas/radical.json («Radical (ejemplo de prueba)»)
# FALLA mi-tema.json («Mi tema»)
#   error: CSS：“.rf button”改变了可点击元素的尺寸（“min-height: 30px”）……
#   aviso: CSS：有直接写死的颜色……
```

加载：

- **页面**：个性化设置 → 主题包（第 2 节）。
- **API**（与页面做的一样）：颜色和字体用 `setting.set` `{ "key": "ui.theme", "scopeKind": "org", "value": { ...tema, "preset": "personalizado" } }`，其余部分（不含 `tema`）用 `setting.set` `{ "key": "ui.theme_package", "scopeKind": "org", "value": { "formato": 1, "nombre": "...", "variables": {...}, "css": "..." } }`。要移除，用同一个键执行 `setting.clear`。也可以按仓库设置（`"scopeKind": "warehouse", "scopeCode": "MX1"`）。
- 保存时，服务器会检查主题包；下发时（`view.theme`），会再按该仓库当前的主题重新测量一次。如果与当前主题搭配已看不清，就不下发，应用只用主题本身显示。

## 6. 交给 AI（或开发人员）来做

建议的提示词（复制后补全方括号里的内容）：

```text
请为 almacen-abierto（一个网页版 WMS）做一个主题包。我希望它看起来
[描述风格：品牌颜色、严肃/亲切、浅色/深色……]。

规则（不遵守的话系统会拒绝）：
- 只交付一个 JSON 文件，格式见 docs/temas/plantilla.json
  （formato 1、nombre、descripcion、tema、variables、css）。完整指南：
  docs/manuales/temas.md 第 4 和第 5 节。
- 基础颜色放在 "tema" 中，写成 #rrggbb；文字与背景和卡片之间、按钮、
  菜单、强调色和链接的对比度至少 4.5:1
  （深色主题中链接使用强调色）。
- "variables" 中只能有：--font、--mono、--shadow、--weight-strong、--ok、--err、
  --warn、--on-danger、--ok-soft、--ok-ink、--err-soft、--err-ink、--warn-soft、
  --warn-ink、--brand-mark-bg。
- "css" 中只能有装饰，颜色一律用 var(--...)。禁止：
  修改按钮、字段、链接或扫码枪（.rf）的尺寸，去掉焦点，
  隐藏提示/警报/状态，在 html 上设 font-size，@import、url()、
  @font-face、< 符号以及用 \ 的转义。
- 不要修改 HTML 或组件：只做主题包。
最后告诉我你改了什么、为什么改，并提醒我用
`pnpm tema:validar archivo.json` 检查它。
```

如果你不是做主题包，而是要**修改代码**（组件或 `styles.css`），还要要求：

- 只用 `var(--...)`（不用固定颜色，也不用 `style={{ color: ... }}`）；
- 保留角色、标签和文字（`aria-label`、标题、`role="group"` 的“现场流程”和“步骤操作”、`role="alert"` 和 `role="status"` 区域），因为屏幕阅读器和测试都依赖它们；
- 不碰受保护的令牌（`--target-*`、`--rf-*`、`--check-size`、`--focus-*`）；
- 交付前运行第 7 节的测试。

## 7. 要运行哪些测试

| 什么 | 命令 | 什么时候 |
|---|---|---|
| 检查主题包 | `pnpm tema:validar archivo.json` | 每次 |
| 校验器和现成主题 | `pnpm --filter @almacen/web test`，有 Postgres 时再运行 `cd apps/server && pnpm exec vitest run test/temas.test.ts` | 修改校验器或主题时 |
| 用**你的**主题包跑流程和 axe | `TEMA_ARCHIVO=../../mi-tema.json pnpm --filter @almacen/e2e e2e accesibilidad --project=desktop-chromium`（路径相对于 `apps/e2e`） | 为所有人保存之前，如果你能运行 Playwright |
| 全部（流程、页面、无障碍） | `pnpm --filter @almacen/e2e e2e` | 如果你改了应用代码 |

CI 中的“tema radical”（激进主题）测试用 `docs/temas/radical.json` 做同样的事：只在那个浏览器里加载主题包，在 14 个页面和扫码枪上运行 axe，走一遍完整的移库流程，并测量扫码枪上所有可点击的东西是否仍至少有 44 × 44 px。

代码：`apps/web/src/lib/themePackage.ts`（`apps/server/src/core/theme-package.ts` 的完全副本；`temas.test.ts` 检查两者是否一致）、`apps/web/src/lib/theme.ts`（应用主题和主题包）、`apps/web/src/pages/Appearance.tsx`（页面），设置 `ui.theme_package` 在 `apps/server/src/modules/ui.ts` 中。
