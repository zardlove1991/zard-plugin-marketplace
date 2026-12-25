# 研控台（java-launcher）开发规范

## 前端组件与样式

- **UI 组件用 shadcn/ui 风格**：统一放在 `src/components/ui/`，基于 `radix-ui` 统一包封装（`Select`、`Dialog`、`Popover` 等），样式函数用 `src/lib/utils.ts` 的 `cn()`（clsx + tailwind-merge）。
- **不需要额外安装依赖**：`package.json` 已包含 `radix-ui`、`class-variance-authority`、`clsx`、`tailwind-merge`、`lucide-react`，`vite.config.ts` 与 `tsconfig.json` 已配 `@/*` 别名。不要 `npx shadcn add` 或单独装 `@radix-ui/react-*`。
- **禁止原生 `<select>` 和手搓遮罩弹窗**：下拉一律用 `Select`，弹窗一律用 `Dialog`（自带 Esc、点外部关闭、焦点管理），不要写 `fixed inset-0` 遮罩。
- **Radix Select 的 item value 不能为空字符串**：需要「全部 / 自动 / 默认」时用哨兵值（如 `__all__`、`__auto__`、`__default__`），在 `onValueChange` 里映射回业务值。
- **CSS 分层纪律**：`src/index.css` 中自定义组件类（`.btn`、`.field`、`.panel`、`.surface` 等）必须写在 `@layer components { ... }` 内，位于 `@import "tailwindcss"` 之后；这样 Tailwind 工具类才能覆盖它们。不要新增未分层的自定义类去抢工具类优先级，也不要用 `!` 前缀掩盖层叠问题。
- **主题色只用语义变量**：`--app-bg`、`--surface`、`--surface-raised`、`--surface-hover`、`--border`、`--text-secondary`、`--text-muted`、`--accent`、`--modal-shadow` 等；深色为默认，`[data-theme="light"]` 覆盖浅色。组件里不要写死颜色值，浅色/深色都要能看。

## 云效任务相关

- 令牌按多来源依次查找：研控台设置 → CodeBuddy / Claude Code / WorkBuddy / Cursor 的 MCP 配置 → cc-switch 的 `~/.cc-switch/cc-switch.db` → Codex `config.toml` → 环境变量 `YUNXIAO_ACCESS_TOKEN`（实现见 `src-tauri/src/yunxiao.rs`）。绝不写进仓库、日志或界面明文；调用走 `x-yunxiao-token` 请求头，不依赖网页登录。
- 云效写操作（改状态、记工时、评论）会改共享系统，需确认目标编号和改动内容。

## 构建与验证

- 本地 `pnpm` 需要 Node 22（系统默认 Node 14 会让 corepack 报 `??=` 语法错）：`export PATH="/Users/songyu/.nvm/versions/node/v22.22.2/bin:$PATH"`。
- 提交前跑 `pnpm typecheck`、`pnpm build:web`，后端跑 `cargo test`（在 `src-tauri/`）。
- 打 macOS 包：`pnpm tauri build --bundles dmg`；若 `/Volumes/研控台` 已被挂载，先 `hdiutil detach "/Volumes/研控台"`，否则卷名冲突导致 `bundle_dmg.sh` 失败。
