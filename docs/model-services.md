# 模型服务与 CLI 工具

2.1.0 的模型服务顶部选择 CLI 工具，下面显示用户添加的卡密或 Key 服务。授权中心和各工具的官方账号默认项已移除。

点击加号打开“添加卡密”。默认的“自定义配置”填写卡密名称、卡密供应商、模型名称和卡密；供应商只可选择 ModelHub、TokenDepot、ModelCloud，对应请求地址以只读文本显示。没有 CLI/统一供应商的范围选择，也不显示 TOML 或 JSON 配置预览。

“自定义配置”旁保留 DeepSeek、Qwen、Kimi 直接 Key 预设，显示服务名称、请求地址、模型名称与 Key。Codex 使用这三个预设时，需要把普通接口地址替换为供应商实际支持的 Responses 兼容地址。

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

模型名称可手填或通过“获取模型列表”选择。获取列表由 Windows 控制端使用当前环境的代理设置发出；失败不会覆盖手填模型。供应商地址变更会清空凭据输入并要求重新填写。

保存、编辑、复制、启用、测试、删除及拖动排序均针对当前工作环境。测试单条记录不会切换活动服务；推理验证仍需确认额度消耗。API Key 在后端还原，持久保存使用 Windows DPAPI，卡密编辑只回显编码后的卡密。

SSH 环境点击“同步到板卡”写入当前环境专属配置，再从首页启动工具。本机 Codex、Claude Code、Gemini CLI 使用所选服务更新配置并保留备份；Harness 和 OpenCode 使用专用配置文件，启动时通过环境变量传递 Key。Kimi、Grok、Qwen 沿用对应本机配置适配。

旧账号凭据、既有服务和原生配置不会因界面入口移除而自动删除；新建表单不再提供统一供应商分类，既有统一记录仍可读取。

卡密供应商地址、完整使用步骤、编码规则和保存方式见[卡密说明](access-cards.md)。历史 v2.0.1 行为可在已发布标签的源码文档中查看。
