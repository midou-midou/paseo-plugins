# Paseo Plugins

面向 [Paseo](https://paseo.sh) 的个人实用插件集合仓库，聚焦桌面端交互提效与日常工作流增强。

## 插件目录

| 插件名称 | 插件 ID | 简介 | 支持平台 | 最低 Paseo 版本 | 安装源 | 文档 |
| --- | --- | --- | --- | --- | --- | --- |
| **Enter to Approve** | `enter-to-approve` | 权限确认弹窗按 `Enter` 一键同意批准，支持空输入框直接批准与多层防误触 | Desktop / Web | `>= 0.19.1` | `github:midou-midou/paseo-plugins:plugins/enter-to-approve` | [中文说明](./plugins/enter-to-approve/README.md) |

## 快速安装

### 前置条件

1. 已安装 Paseo（各插件具体最低版本见上方插件目录）；
2. 在 Paseo 的 **Settings → Plugins** 中已启用插件支持。

> **安全提示**：Paseo 插件属于受信任、无沙箱运行的代码。请在安装前先阅读对应插件源码并确认信任后再启用。

### 使用 CLI 安装

将下方路径中的 `<plugin-dir>` 替换为上方目录中对应的插件目录名即可：

```bash
paseo plugin install github:midou-midou/paseo-plugins:plugins/<plugin-dir>
```

例如安装 **Enter to Approve**：

```bash
paseo plugin install github:midou-midou/paseo-plugins:plugins/enter-to-approve
```

### 在 Paseo 设置界面安装

1. 打开 Paseo **Settings → Plugins**；
2. 粘贴插件目录表中的「安装源」地址（例如 `github:midou-midou/paseo-plugins:plugins/enter-to-approve`）并安装。

## 常用管理命令

```bash
# 查看已安装插件及状态
paseo plugin ls

# 更新指定插件
paseo plugin update <plugin-id>

# 启用 / 停用插件
paseo plugin enable <plugin-id>
paseo plugin disable <plugin-id>

# 查看插件日志
paseo plugin logs <plugin-id>

# 卸载插件
paseo plugin remove <plugin-id>
```

## 仓库结构

```text
paseo-plugins/
├── README.md                  # 仓库插件目录文档（本文件）
├── LICENSE                    # MIT 许可证
└── plugins/
    └── enter-to-approve/      # 回车同意批准插件
        ├── README.md          # 插件中文文档
        ├── OVERVIEW.md        # Paseo 插件简介
        ├── paseo-plugin.json  # 插件清单
        ├── index.client.tsx   # 客户端入口
        └── client/web.ts      # 桌面端/Web 核心实现
```

## 许可证

本项目采用 [MIT License](./LICENSE) 开源。
