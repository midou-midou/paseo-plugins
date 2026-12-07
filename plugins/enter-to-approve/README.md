# Enter to Approve（回车同意批准）

一个轻量的 [Paseo](https://paseo.sh) 客户端插件，让你在桌面端或 Web 端看到 Agent 权限确认卡片时，无需移动鼠标点击，直接按 `Enter` 即可同意批准。

## 功能特性

- **纯 `Enter` 一键批准**：当前界面存在可见的权限确认卡片时，按回车自动触发主同意按钮。
- **按钮旁可视化提示**：在待批准卡片的主允许按钮旁自动显示「按下 `Enter` 继续」提示，跟随当前主题颜色并在审批或卸载后自动清理。
- **空输入框直接批准**：刚发送完指令、光标仍停留在**空聊天输入框**且没有待发送附件时，按 `Enter` 直接批准；只要输入框中有文字或附件，按 `Enter` 仍按 Paseo 默认行为发送消息。
- **多 Provider 兼容**：
  - 标准权限确认与计划执行卡片（`permission-request-accept`，适用于 Claude Code、Codex 等）
  - ACP 类 Provider 权限按钮（优先匹配 `Allow once` / `允许一次`，其次 `Allow` / `同意` / `批准` 等主允许动作，适用于 Antigravity 等）
- **多层防误触保护**：
  - 忽略带修饰键的回车（`Shift` / `Cmd` / `Ctrl` / `Alt` + `Enter`）和长按连发（`repeat`）；
  - 忽略中文/日文/韩文等输入法（IME）选词确认回车（含 `compositionend` 缓冲窗口）；
  - 光标位于终端（Terminal）、代码编辑器、重命名/搜索等其他输入框，或焦点在其他按钮（如拒绝按钮）时不拦截；
  - 打开 Command Center、弹窗、下拉菜单或 Popover 时不拦截；
  - 跳过多选问题卡片（`QuestionFormCard`）与多项选择题，避免误选；
  - 多分屏同时出现权限卡片时，仅批准当前聚焦或最近交互窗格中的卡片，无法确定目标时不触发；
  - 内置 350ms 防抖冷却，防止快速连按重复触发。
- **纯客户端实现**：不启动后台守护进程子进程，不读取敏感凭据，不向外部发送任何数据。

## 环境要求

- **Paseo 版本**：`>= 0.19.1`
- **支持平台**：Paseo Desktop（macOS / Windows / Linux）与 Paseo Web（移动端原生 App 保持点击操作，自动静默跳过）
- 已在 Paseo 中开启插件功能（`Settings → Plugins`）

## 安装方式

### 方式一：命令行安装（推荐）

```bash
paseo plugin install github:midou-midou/paseo-plugins:plugins/enter-to-approve
```

### 方式二：在 Paseo 桌面端界面安装

1. 打开 Paseo，进入 **Settings → Plugins**；
2. 确保已开启插件功能；
3. 在安装输入框中粘贴以下插件源并确认安装：

```text
github:midou-midou/paseo-plugins:plugins/enter-to-approve
```

> 首次在当前 Host 上运行新插件时，Paseo 可能会弹出一次客户端插件信任提示，确认允许后即可生效。

## 管理与卸载

```bash
# 查看插件运行状态
paseo plugin ls

# 更新到最新版本
paseo plugin update enter-to-approve

# 临时停用 / 重新启用
paseo plugin disable enter-to-approve
paseo plugin enable enter-to-approve

# 卸载插件
paseo plugin remove enter-to-approve
```

## 本地开发

```bash
git clone https://github.com/midou-midou/paseo-plugins.git
cd paseo-plugins/plugins/enter-to-approve
npm install
npm run typecheck

# 以本地目录方式安装，方便修改后热重载
paseo plugin install "$(pwd)"

# 修改代码后重载
paseo plugin reload enter-to-approve
```

## 目录结构

```text
plugins/enter-to-approve/
├── paseo-plugin.json   # 插件清单与最低 Paseo 版本声明
├── package.json        # 类型检查依赖配置
├── tsconfig.json       # TypeScript 配置（无 DOM 全局污染）
├── OVERVIEW.md         # Paseo 插件简介页文档
├── README.md           # 中文使用说明文档
├── index.client.tsx    # 客户端入口
└── client/
    └── web.ts          # 桌面端/Web 键盘监听与防误触核心实现
```

## 许可证

[MIT](../../LICENSE)
