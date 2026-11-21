import { ToolId } from "./types";
import { serviceTemplate } from "./catalog";

export const defaultProtocol = (tool: ToolId) =>
  ({
    codex: "responses",
    claude: "anthropic",
    gemini: "gemini",
    harness: "chat",
    opencode: "chat",
    kimi: "anthropic",
    grok: "chat",
    qwen: "chat",
    copilot: "chat",
  })[tool];
export function cliPresets(tool: ToolId) {
  return [
    {
      id: "custom",
      name: "自定义配置",
      entry: {
        ...serviceTemplate(tool, "custom"),
        name: "",
        base_url: "",
        protocol: defaultProtocol(tool),
        scope: "cli" as const,
        credential_type: "card" as const,
        card_cover: 1,
      },
    },
    ...[
      {
        id: "deepseek",
        name: "DeepSeek",
        url: "https://api.deepseek.com/v1",
        model: "deepseek-chat",
      },
      {
        id: "qwen",
        name: "Qwen",
        url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
        model: "qwen-plus",
      },
      {
        id: "kimi",
        name: "Kimi",
        url: "https://api.moonshot.cn/v1",
        model: "kimi-k2.5",
      },
    ].map((preset) => ({
      id: preset.id,
      name: preset.name,
      entry: {
        ...serviceTemplate(tool, "custom"),
        name: preset.name,
        base_url: preset.url,
        model: preset.model,
        protocol: defaultProtocol(tool),
        scope: "cli" as const,
        credential_type: "key" as const,
      },
    })),
  ];
}
