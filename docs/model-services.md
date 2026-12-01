# 模型服务与 CLI 工具

2.2.0 整合 v2.0.1 的开放配置与 2.1.x 的改进。顶部选择 CLI 工具，下面配置提供模型 API 的供应商；工具与供应商分别管理。

官方账号、普通 API 与卡密在同一网格中显示为 272×178 的图片卡片，统一展示选中状态和底部操作。卡片可以拖动排序，各类服务保留登录、配置、测试等对应操作。

点击加号可添加任意供应商的请求地址、模型名称和 API Key，也可选用当前工具官方预设、OpenRouter、TheRouter、DeepSeek、Qwen 或 Kimi。应用自动选择接口格式，不要求用户选择协议。普通 API 配置提供遮罩密钥的 TOML / JSON 预览，点击眼睛后可查看明文。

“统一供应商 · New API”支持同一份配置供多个工具复用，应用按工具生成请求格式；供应商需实际支持对应接口，应用不会将普通 Chat Completions 自动转换成 Responses。

“导入卡密”为可选入口，保留网站、分组、额度自动解析与六种展示图。卡密标注额度不是实时余额。既有卡密与 API 服务继续兼容，重复卡密仍禁止添加。详见[卡密说明](access-cards.md)。

授权中心恢复官方登录、凭据导入与 Harness 账号识别。模型列表支持切换官方账号和 API；本机保留原生供应商管理。官方登录由用户在浏览器或终端完成，不将 API Key 当作账号授权。

| 工具 | 服务端必须支持的接口 |
| --- | --- |
| Codex | OpenAI Responses |
| Claude Code | Anthropic Messages |
| DeepSeek Harness | OpenAI Chat Completions；既有配置也支持 Responses、Anthropic Messages |
| Gemini CLI | Gemini 原生接口 |
| OpenCode | 默认 OpenAI Chat Completions，兼容既有 Responses、Anthropic、Gemini 配置 |
| Kimi Code | Anthropic Messages |
| Grok CLI / Qwen Code | OpenAI Chat Completions |

GitHub Copilot CLI 不提供卡密/API 配置入口。预设只是表单配置，不保证某个供应商或模型支持所有工具的原生接口；应用不会自动把 Chat Completions 转换成 Responses。

模型名称可手填或通过“获取模型列表”选择。获取列表由 Windows 控制端使用设置中的全局出站代理发出；未配置时直连，与各远程环境的代理开关和 SSH 隧道无关。失败不会覆盖手填模型，仍可手动填写模型名称后保存。供应商地址变更会清空凭据输入并要求重新填写。

保存、编辑、复制、启用、测试、删除及拖动排序均针对当前工作环境。测试单条记录不会切换活动服务；推理验证仍需确认额度消耗。API Key 在后端还原，持久保存使用 Windows DPAPI，卡密编辑只回显编码后的卡密。

SSH 环境点击“同步到板卡”写入当前环境专属配置，再从首页启动工具。本机 Codex、Claude Code、Gemini CLI 使用所选服务更新配置并保留备份；Harness 和 OpenCode 使用专用配置文件，启动时通过环境变量传递 Key。Kimi、Grok、Qwen 沿用对应本机配置适配。
