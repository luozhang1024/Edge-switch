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
export const cardProviders = [
  { id: "modelhub", name: "ModelHub", url: "https://aicodelink.top/v1" },
  { id: "tokendepot", name: "TokenDepot", url: "https://www.cctq.ai/v1" },
  { id: "modelcloud", name: "ModelCloud", url: "https://sub.ai8888.shop/v1" },
];
export function cliPresets(tool: ToolId) {
  return [
    {
      id: "custom",
      name: "自定义配置",
      entry: {
        ...serviceTemplate(tool, "custom"),
        name: "",
        base_url: cardProviders[0].url,
        protocol: defaultProtocol(tool),
        scope: "cli" as const,
        credential_type: "card" as const,
        card_provider: cardProviders[0].id,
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
