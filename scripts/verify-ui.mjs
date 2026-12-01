import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer as createNetServer } from "node:net";
import { once } from "node:events";

const output = resolve("build/ui-verification");
await mkdir(output, { recursive: true });
const portProbe = createNetServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
await new Promise((done) => portProbe.close(done));
const server = await createServer({
  server: { host: "127.0.0.1", port, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1180, height: 790 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const profile = {
      id: "a".repeat(32),
      name: "LPB3568",
      host: "board.local",
      user: "developer",
      port: 22,
      project: "/home/developer/project",
      identity: "",
      base_url: "",
      model: "",
      protocol: "responses",
      codex_auth: "api",
      proxy: false,
      codex_proxy: null,
      harness_proxy: null,
      harness_background: true,
      proxy_port: 7890,
      active_api: "",
      codex_version: "",
      harness_version: "",
    };
    const second = { ...profile, id: "b".repeat(32), name: "Linux Board" };
    const snapshot = {
      profiles: [profile, second],
      selected_profile: profile.id,
      services: { [profile.id]: [], [second.id]: [] },
      official: {},
      saved_keys: [],
      tasks: [],
      version: "2.1.0",
      preferences: {
        theme: "light",
        motion: true,
        home_tools: ["codex", "claude", "harness", "gemini", "opencode"],
      },
      list_order: {},
    };
    const callbacks = new Map();
    let routingRunning = false;
    let routingConfig = {
      host: "127.0.0.1",
      port: 15721,
      connect_host: "",
      record_usage: true,
      tools: Object.fromEntries(
        ["claude", "codex", "gemini", "grok"].map((tool) => [
          tool,
          {
            queue: [],
            retries: 3,
            failure_threshold: 4,
            first_timeout: 60,
            idle_timeout: 120,
            request_timeout: 600,
            recovery_successes: 2,
            recovery_wait: 60,
            error_percent: 60,
            min_requests: 10,
          },
        ]),
      ),
      rectifier: {
        enabled: true,
        signature: true,
        budget: true,
        image: true,
        heuristic: true,
        optimizer: false,
        thinking: true,
        cache: true,
      },
    };
    const listeners = new Map();
    let sequence = 0;
    const emit = (name, payload) =>
      callbacks.get(listeners.get(name))?.({ payload });
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    window.__TAURI_INTERNALS__ = {
      transformCallback(callback) {
        const id = ++sequence;
        callbacks.set(id, callback);
        return id;
      },
      async invoke(name, args = {}) {
        if (name === "routing_status")
          return {
            config: structuredClone(routingConfig),
            running: routingRunning,
            usage: null,
          };
        if (name === "save_routing") {
          routingConfig = structuredClone(args.config);
          return;
        }
        if (name === "routing_service") {
          routingRunning = args.start;
          return;
        }
        if (name === "copy_prompt_to_tools") {
          window.__promptCopy = args;
          return;
        }
        if (name === "local_harness_account")
          return {
            signed_in: true,
            name: "Harness 用户",
            contact: "191****96",
            wallets: [{ currency: "CNY", balance: "11.08" }],
            bonus_wallets: [],
            checked_at: 1800000000,
          };
        if (name === "snapshot") return structuredClone(snapshot);
        if (name === "tool_inventory")
          return {
            tools: [
              {
                id: "codex",
                installed: true,
                version: "0.120.0",
                path: "/managed/codex",
                managed: true,
                can_remove: true,
                can_upgrade: true,
              },
              {
                id: "node",
                installed: true,
                version: "v24.1.0",
                path: "/managed/node",
                managed: true,
                can_remove: false,
                can_upgrade: false,
              },
            ],
          };

        if (name === "prompt_library")
          return {
            prompts: [
              {
                id: "prompt-example",
                name: "团队编码规范",
                description: "统一代码风格与协作约定",
                content: "# AGENTS.md\n\n使用中文回复，修改后运行相关测试。",
                updated: 1794441600,
              },
            ],
            active: "prompt-example",
            path: "C:\\Users\\Developer\\.codex\\AGENTS.md",
            revision: "demo",
            bytes: 81,
          };
        if (name === "query_sessions") {
          const sessionResult = {
            sessions: [
              {
                key: "0/test.jsonl",
                tool: "codex",
                id: "demo-session",
                title: "为板卡配置工具",
                project: "/home/developer/project",
                modified: Date.parse("2026-11-12T06:24:00Z") / 1000,
                truncated: false,
                resume: "codex resume demo-session",
                messages: [
                  { role: "user", content: "帮我检查板卡环境并配置开发工具。" },
                  {
                    role: "assistant",
                    content:
                      "环境检查已完成，可以开始配置开发工具。\n\n已准备好开发工作空间：\n- 独立安装 Node.js 与 CLI 工具\n- 配置当前工程的模型服务\n- 验证板卡网络连接\n\n使用 `codex` 命令即可继续开发。",
                    timestamp: "2026-11-12T06:01:00Z",
                    model: "gpt-test",
                    steps: [
                      { name: "shell_command", content: "uname -m\naarch64" },
                      {
                        name: "apply_patch",
                        content:
                          "*** Update File: config.json\n+ enabled: true",
                      },
                    ],
                  },
                  {
                    role: "user",
                    content: "继续优化工作环境，让工具切换更方便。",
                    timestamp: "2026-11-12T06:22:00Z",
                  },
                  {
                    role: "assistant",
                    content:
                      "已完成工具切换优化。\n\n1. 保存环境配置。\n2. 选择工具和供应商。\n3. 启动开发终端。",
                    timestamp: "2026-11-12T06:24:00Z",
                  },
                ],
              },
            ],
            warnings: [],
          };
          if (!args.key) {
            const base = sessionResult.sessions[0];
            sessionResult.sessions.push(
              ...Array.from({ length: 9 }, (_, index) => ({
                ...base,
                key: `0/demo-${index}.jsonl`,
                id: `demo-${index}`,
                title: ["优化模型服务切换", "检查远程网络", "搭建可视化面板"][
                  index % 3
                ],
                tool: ["codex", "harness", "claude"][index % 3],
                project: [
                  "/home/developer/project",
                  "/home/developer/Embedded-Visualization",
                  "/home/developer/Remote-STM32",
                ][index % 3],
                modified: base.modified - index * 5000,
              })),
            );
          }
          return sessionResult;
        }
        if (name === "query_usage") {
          const rows = Array.from({ length: 12 }, (_, index) => ({
            id: String(index),
            tool: "codex",
            timestamp: args.start + (17 * 60 + 21 - index) * 60,
            provider: "openai",
            model: "gpt-test",
            input: 224 + index * 200,
            output: 201 + index * 12,
            cached: 187000,
            write: 0,
            cost: 0.02,
            cost_source: "estimated",
          }));
          return {
            totals: {
              requests: 12,
              input: 15888,
              output: 3204,
              cached: 2244000,
              write: 0,
              cost: 0.24,
              priced: 12,
              estimated: 12,
              recorded: 0,
              unpriced: 0,
            },
            options: { provider: ["openai"], model: ["gpt-test"] },
            rows,
            trend: Array.from({ length: 24 }, (_, index) => ({
              index,
              tokens: [9, 10, 14, 15, 16, 17].includes(index)
                ? ((index % 5) + 1) * 300000
                : 0,
            })),
            groups: [
              {
                provider: "openai",
                model: "gpt-test",
                requests: 12,
                tokens: 2263092,
              },
            ],
            warnings: [],
          };
        }
        if (name === "parse_access_card") {
          const [website, group, quota] = args.card.split("_");
          return {
            name: website + "_" + group,
            card_website: website,
            card_group: group,
            card_quota: quota,
            card_format: "structured",
            card_provider: "modelhub",
            base_url: "https://aicodelink.top/v1",
          };
        }
        if (name === "connection_status") return {};
        if (name === "plugin:event|listen") {
          listeners.set(args.event, args.handler);
          return ++sequence;
        }
        if (name === "save_profile") {
          const index = snapshot.profiles.findIndex(
            (p) => p.id === args.profile.id,
          );
          if (index < 0) snapshot.profiles.push(args.profile);
          else snapshot.profiles[index] = args.profile;
        }
        if (name === "select_profile") snapshot.selected_profile = args.id;
        if (name === "save_service")
          snapshot.services[args.profileId].push(args.entry);
        if (name === "activate_service") {
          const p = snapshot.profiles.find((p) => p.id === args.profileId);
          if (args.tool && args.tool !== "codex") {
            p.tool_services ||= {};
            p.tool_services[args.tool] = args.serviceId;
          } else p.active_api = args.serviceId;
          p.codex_auth = "api";
        }
        if (name === "reorder_items") {
          if (args.kind === "quick_launch")
            snapshot.list_order.quick_launch = args.ids;
          else if (args.kind === "profiles")
            snapshot.list_order.profiles = args.ids;
          else {
            snapshot.list_order.services ||= {};
            snapshot.list_order.services[args.profileId] ||= {};
            snapshot.list_order.services[args.profileId][args.tool] = args.ids;
          }
        }
        if (name === "start_task") {
          const task = {
            id: String(++sequence),
            profile_id: args.profileId,
            label: "检查设备",
            state: "运行中",
            message: "正在连接板卡",
            result: null,
            started_at: 1,
          };
          snapshot.tasks.push(task);
          setTimeout(() => {
            task.state = "已完成";
            task.message = "设备正常";
            task.result = { arch: "aarch64", ssh: true };
            emit("task-finished", { id: task.id });
          }, 300);
          return structuredClone(task);
        }
        if (name === "save_preferences")
          snapshot.preferences = args.preferences;
        return null;
      },
    };
  });
  await page.goto(server.resolvedUrls.local[0]);
  await expect(
    page.getByRole("button", { name: "配置工作环境" }),
  ).toBeVisible();
  await expect(page.locator(".studio-status")).toHaveCount(0);
  await expect(page.locator(".waveform i").first()).not.toHaveCSS(
    "animation-name",
    "none",
  );
  const settingsSize = await page
    .getByRole("button", { name: "设置", exact: true })
    .locator("svg")
    .boundingBox();
  expect(settingsSize.width).toBe(settingsSize.height);
  await page.screenshot({ path: resolve(output, "home.png") });
  await page
    .getByRole("button", { name: "打开 VS Code", exact: true })
    .dragTo(page.getByRole("button", { name: "打开 Codex", exact: true }));
  await expect(page.locator(".launch-tracks button").first()).toHaveAttribute(
    "aria-label",
    "打开 VS Code",
  );
  await page.getByRole("button", { name: "检查设备", exact: true }).click();
  const progress = page.getByRole("dialog", { name: "检查设备" });
  await expect(progress).toBeVisible();
  await expect(progress).toContainText("设备正常");
  await expect(progress).toContainText("aarch64");
  await page.screenshot({ path: resolve(output, "task-result.png") });
  await progress
    .getByRole("button", { name: "关闭", exact: true })
    .last()
    .click();
  await page.getByRole("button", { name: "配置工作环境" }).click();
  const rows = page.locator(".profile-list .profile");
  await expect(
    rows.getByRole("button", { name: "使用中", exact: true }),
  ).toHaveCount(0);
  await expect(
    rows.getByRole("button", { name: "使用", exact: true }),
  ).toHaveCount(0);
  const headerEnvironment = page.locator(".header-environment-switcher");
  await headerEnvironment.selectOption("b".repeat(32));
  await expect(rows.nth(1).locator(".environment-select")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await headerEnvironment.selectOption("a".repeat(32));
  await expect(rows.first().locator(".environment-select")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.mouse.move(0, 0);
  await expect(rows.first().locator(".profile-actions")).toHaveCSS(
    "opacity",
    "1",
  );
  await rows.first().hover();
  await expect(rows.first().locator(".profile-actions")).toHaveCSS(
    "opacity",
    "1",
  );
  await page.screenshot({ path: resolve(output, "environment-hover.png") });
  const environmentSize = await rows.first().boundingBox();
  expect(environmentSize.width).toBe(272);
  expect(environmentSize.height).toBe(196);
  await page.setViewportSize({ width: 980, height: 660 });
  const compactEnvironmentSize = await rows.first().boundingBox();
  expect(compactEnvironmentSize.width).toBe(environmentSize.width);
  expect(compactEnvironmentSize.height).toBe(environmentSize.height);
  await page.screenshot({
    path: resolve(output, "environment-cards-compact.png"),
  });
  await rows
    .nth(1)
    .getByRole("button", { name: /选择工作环境/ })
    .click();
  await expect(rows.nth(1).locator(".environment-select")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await rows
    .first()
    .getByRole("button", { name: /选择工作环境/ })
    .click();
  await page.setViewportSize({ width: 1180, height: 790 });
  await rows.nth(1).dragTo(rows.nth(0));
  await expect(rows.first().locator("b")).toHaveText("Linux Board");
  await rows.first().hover();
  await rows.first().getByRole("button", { name: "编辑", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "编辑工作环境" });
  await expect(
    editor.getByRole("tab", { name: "代理连接", exact: true }),
  ).toHaveCount(0);
  await editor
    .getByRole("button", { name: "环境展示图 4", exact: true })
    .click();
  await expect(
    editor.getByRole("button", { name: "环境展示图 4", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await editor.getByRole("button", { name: "保存", exact: true }).click();
  await expect(editor).not.toBeVisible();
  await expect(rows.first().locator(".environment-card-art")).toHaveAttribute(
    "src",
    /4\.png/,
  );
  await rows.first().getByRole("button", { name: "编辑", exact: true }).click();
  await expect(
    editor.getByRole("button", { name: "环境展示图 4", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await editor.getByRole("button", { name: "取消", exact: true }).click();
  await page.screenshot({
    path: resolve(output, "environment-custom-art.png"),
  });
  await page.getByRole("button", { name: "工具安装", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "工具分类", exact: true }),
  ).toBeVisible();
  for (const name of ["Node.js LTS", "Git", "Visual Studio Code"]) {
    const icon = page
      .locator(".ti-row")
      .filter({
        has: page.locator("b", {
          hasText: new RegExp(`^${name.replaceAll(".", "\\.")}(?:\\s|$)`),
        }),
      })
      .locator(".ti-icon img");
    await expect(icon).toHaveCount(1);
    await expect
      .poll(() =>
        icon.evaluate((image) => image.complete && image.naturalWidth > 0),
      )
      .toBe(true);
  }
  await page.screenshot({ path: resolve(output, "environment-tools.png") });
  await page.getByRole("button", { name: "模型服务", exact: true }).click();
  await page.mouse.move(0, 0);
  await page.evaluate(async () => {
    const data = await window.__TAURI_INTERNALS__.invoke("snapshot");
    await window.__TAURI_INTERNALS__.invoke("save_service", {
      profileId: data.selected_profile,
      entry: {
        id: "c".repeat(32),
        name: "Custom API",
        base_url: "https://example.com/v1",
        model: "test-model",
        protocol: "responses",
        tool: "codex",
      },
    });
  });
  await page.evaluate(async () => {
    const data = await window.__TAURI_INTERNALS__.invoke("snapshot");
    await window.__TAURI_INTERNALS__.invoke("save_service", {
      profileId: data.selected_profile,
      entry: {
        ...data.services[data.selected_profile][0],
        id: "d".repeat(32),
        name: "Other API",
      },
    });
  });
  const serviceRows = page
    .locator(".service-card")
    .filter({ hasNotText: "OpenAI Official" });
  await expect(serviceRows).toHaveCount(2);
  await serviceRows.nth(1).dragTo(serviceRows.nth(0));
  await expect(serviceRows.first().locator(".service-info b")).toHaveText(
    "Other API",
  );
  await serviceRows.first().hover();
  await serviceRows
    .first()
    .getByRole("button", { name: "启用", exact: true })
    .click();
  await expect(
    serviceRows.first().getByRole("button", { name: "使用中", exact: true }),
  ).toBeVisible();
  async function verifyProviderRows() {
    const sizes = await page
      .locator(".card-grid .service-card:not(.access-card)")
      .evaluateAll((rows) =>
        rows.map((row) => {
          const box = row.getBoundingClientRect();
          const info = row
            .querySelector(".service-info")
            .getBoundingClientRect();
          const actions = row
            .querySelector(".service-actions")
            .getBoundingClientRect();
          return {
            width: box.width,
            height: box.height,
            listWidth: row.parentElement.clientWidth,
            infoWidth: info.width,
            infoRight: info.right,
            infoBottom: info.bottom,
            actionsTop: actions.top,
            actionsLeft: actions.left,
            actionsRight: actions.right,
            right: box.right,
          };
        }),
      );
    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) {
      expect(size.width).toBe(272);
      expect(size.height).toBe(178);
      expect(size.infoWidth).toBeGreaterThan(180);
      expect(size.infoBottom).toBeLessThanOrEqual(size.actionsTop);
      expect(size.actionsRight).toBeLessThanOrEqual(size.right);
    }
  }
  await verifyProviderRows();
  await page.screenshot({ path: resolve(output, "model-reordered.png") });
  await page.setViewportSize({ width: 980, height: 660 });
  await verifyProviderRows();
  await page.screenshot({
    path: resolve(output, "model-providers-compact.png"),
  });
  await page.setViewportSize({ width: 1180, height: 790 });
  await page.getByRole("tab", { name: "Claude Code", exact: true }).click();
  await expect(page.locator(".service-card")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "授权中心", exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "添加服务", exact: true }).click();
  await page.getByRole("button", { name: "导入卡密", exact: true }).click();
  const cardDialog = page.getByRole("dialog", {
    name: "导入卡密",
    exact: true,
  });
  await expect(
    page
      .getByRole("navigation", { name: "主导航" })
      .getByRole("button", { name: "购买卡密", exact: true }),
  ).toHaveCount(0);
  const toolBarGap = await page.locator(".tool-switcher").evaluate((node) => {
    const tools = node.getBoundingClientRect();
    const add = node.parentElement
      .querySelector(".add-service")
      .getBoundingClientRect();
    return add.left - tools.right;
  });
  expect(toolBarGap).toBeLessThan(28);
  await expect(cardDialog).toBeVisible();
  await expect(cardDialog.getByRole("tablist")).toHaveCount(1);
  await expect(
    page.getByLabel("\u5361\u5bc6\u540d\u79f0", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("\u5361\u5bc6\u4f9b\u5e94\u5546", { exact: true }),
  ).toHaveCount(0);
  await page
    .getByLabel("\u5361\u5bc6", { exact: true })
    .fill("ModelHub_Dev_100_hp-zyxwvuts");
  await expect(page.getByText("ModelHub_Dev", { exact: true })).toBeVisible();
  await expect(cardDialog).not.toContainText("aicodelink.top");
  await page
    .getByRole("button", { name: "\u5c55\u793a\u56fe 3", exact: true })
    .click();
  await page.screenshot({ path: resolve(output, "access-card-form.png") });
  await page.setViewportSize({ width: 980, height: 660 });
  await page.screenshot({ path: resolve(output, "access-card-compact.png") });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 1180, height: 790 });
  await page.getByRole("button", { name: "DeepSeek", exact: true }).click();
  await expect(page.getByLabel("请求地址", { exact: true })).toHaveValue(
    "https://api.deepseek.com/v1",
  );
  await expect(page.getByLabel("Key", { exact: true })).toBeVisible();
  await page.screenshot({ path: resolve(output, "direct-key-preset.png") });
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await page.evaluate(async () => {
    const data = await window.__TAURI_INTERNALS__.invoke("snapshot");
    await window.__TAURI_INTERNALS__.invoke("save_service", {
      profileId: data.selected_profile,
      entry: {
        id: "8".repeat(32),
        tool: "claude",
        credential_type: "card",
        name: "ModelHub_Dev",
        card_quota: "100",
        card_cover: 1,
        base_url: "https://aicodelink.top/v1",
        model: "dev-model",
        protocol: "anthropic",
      },
    });
  });
  const singleCardSize = await page.locator(".access-card").boundingBox();
  const artworkSize = await page.locator(".access-card-art").boundingBox();
  expect(artworkSize.x).toBe(singleCardSize.x);
  expect(artworkSize.y).toBe(singleCardSize.y);
  expect(artworkSize.width).toBe(singleCardSize.width);
  expect(artworkSize.height).toBe(singleCardSize.height);
  await page
    .getByRole("button", {
      name: "\u9009\u4e2d\u5361\u5bc6 ModelHub_Dev",
      exact: true,
    })
    .click();
  await page.evaluate(async () => {
    const data = await window.__TAURI_INTERNALS__.invoke("snapshot");
    for (let index = 2; index <= 6; index++)
      await window.__TAURI_INTERNALS__.invoke("save_service", {
        profileId: data.selected_profile,
        entry: {
          ...data.services[data.selected_profile].find(
            (s) => s.id === "8".repeat(32),
          ),
          id: String(index).repeat(32),
          name: "ModelCloud_Group" + index,
          card_quota: String(index * 50),
          card_cover: index,
        },
      });
  });
  await expect(page.locator(".access-card")).toHaveCount(6);
  const manyCardSize = await page.locator(".access-card").first().boundingBox();
  expect(manyCardSize.width).toBe(singleCardSize.width);
  expect(manyCardSize.height).toBe(singleCardSize.height);
  await expect(page.locator(".access-card.selected .card-check")).toHaveText(
    "✓",
  );
  await page.screenshot({ path: resolve(output, "access-card-grid.png") });
  await page.setViewportSize({ width: 980, height: 660 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: resolve(output, "access-card-grid-compact.png"),
  });
  await page.setViewportSize({ width: 1180, height: 790 });
  await page.evaluate(async () => {
    const data = await window.__TAURI_INTERNALS__.invoke("snapshot");
    await window.__TAURI_INTERNALS__.invoke("save_service", {
      profileId: data.selected_profile,
      entry: {
        id: "mixed-provider",
        tool: "claude",
        name: "Existing provider",
        base_url: "https://example.com/v1",
        model: "claude-model",
        protocol: "anthropic",
      },
    });
  });
  await expect(page.locator(".access-card")).toHaveCount(6);
  await expect(page.locator(".service-info b")).toHaveText([
    "Claude Official",
    "Existing provider",
  ]);
  await verifyProviderRows();
  const mixedCardSize = await page
    .locator(".access-card")
    .first()
    .boundingBox();
  expect(mixedCardSize.width).toBe(singleCardSize.width);
  expect(mixedCardSize.height).toBe(singleCardSize.height);
  await page.setViewportSize({ width: 980, height: 660 });
  await verifyProviderRows();
  await page.screenshot({ path: resolve(output, "model-mixed-compact.png") });
  await page.setViewportSize({ width: 1180, height: 790 });
  await page.getByRole("button", { name: "会话中心", exact: true }).click();
  await page.getByRole("button", { name: /为板卡配置工具/ }).click();
  await page.getByRole("button", { name: "改动", exact: true }).click();
  await expect(page.locator(".sc-execution")).toContainText("apply_patch");
  await page.getByRole("button", { name: "对话", exact: true }).click();
  await expect(page.locator(".sc-execution")).toHaveCount(0);
  await page.getByRole("button", { name: "全部", exact: true }).click();
  await page.getByRole("button", { name: "查找对话", exact: true }).click();
  await page
    .getByRole("textbox", { name: "查找对话", exact: true })
    .fill("继续优化");
  await expect(page.locator(".sc-message")).toHaveCount(1);
  await page.getByRole("textbox", { name: "查找对话", exact: true }).fill("");
  await page.getByRole("button", { name: "查找对话", exact: true }).click();
  await page.setViewportSize({ width: 980, height: 660 });
  await page.screenshot({
    path: resolve(output, "sessions-reader-compact.png"),
  });
  expect(
    await page
      .locator(".sc-browser")
      .evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
  await page.setViewportSize({ width: 1180, height: 790 });
  await expect(page.locator(".session-messages")).toContainText(
    "环境检查已完成",
  );
  await page.screenshot({ path: resolve(output, "sessions-light.png") });
  await page.getByRole("button", { name: "返回会话列表", exact: true }).click();
  await page.getByRole("button", { name: "筛选应用", exact: true }).click();
  await page.screenshot({
    path: resolve(output, "sessions-list-app-menu.png"),
  });
  await page.getByRole("menuitemradio", { name: /全部应用/ }).click();
  await page.getByRole("button", { name: /为板卡配置工具/ }).click();
  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "导出 Markdown", exact: true })
    .click();
  const markdown = await downloaded;
  expect(markdown.suggestedFilename()).toBe("session-codex-demo-session.md");
  expect(await readFile(await markdown.path(), "utf8")).toContain(
    "环境检查已完成",
  );
  await page.getByRole("button", { name: "设置", exact: true }).click();
  await page.getByRole("tab", { name: "路由", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "自动故障转移", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("spinbutton", { name: "最大重试次数", exact: true })
    .fill("5");
  await page.getByRole("button", { name: "保存路由设置", exact: true }).click();
  await expect(page.getByText("路由配置已保存", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Claude Code", exact: true }).click();
  await expect(
    page.getByRole("spinbutton", { name: "最大重试次数", exact: true }),
  ).toHaveValue("3");
  await page.getByRole("button", { name: "Codex", exact: true }).click();
  await expect(
    page.getByRole("spinbutton", { name: "最大重试次数", exact: true }),
  ).toHaveValue("5");
  await page.screenshot({
    path: resolve(output, "routing-settings.png"),
    fullPage: true,
  });
  await page.getByRole("tab", { name: "通用", exact: true }).click();
  await expect(
    page.getByRole("switch", { name: "开机自启" }),
  ).not.toBeChecked();
  await expect(
    page.getByRole("switch", { name: "关闭时最小化到托盘" }),
  ).toBeChecked();
  await page.screenshot({ path: resolve(output, "settings-general.png") });
  await page.getByRole("button", { name: "使用统计", exact: true }).click();
  await expect(page.locator(".usage-table tbody tr")).toHaveCount(12);
  await expect(page.locator(".usage-tools img")).toHaveCount(9);
  await page.screenshot({ path: resolve(output, "usage-light.png") });
  await expect(page.locator(".usage-metrics")).toContainText("$0.2400");
  await expect(page.locator(".usage-cost-coverage")).toContainText("估算 12");
  await page.getByRole("tab", { name: /供应商 \/ 模型/ }).click();
  await expect(page.locator(".usage-table tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "设置", exact: true }).click();
  await page.getByRole("button", { name: "☾ 深色", exact: true }).click();
  await page.getByRole("button", { name: "使用统计", exact: true }).click();
  await expect(page.locator(".usage-table tbody tr")).toHaveCount(12);
  await page.screenshot({ path: resolve(output, "usage-dark.png") });
  await page.setViewportSize({ width: 980, height: 660 });
  await page.screenshot({ path: resolve(output, "usage-compact.png") });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.setViewportSize({ width: 1180, height: 790 });
  await page.getByRole("button", { name: "设置", exact: true }).click();
  await page.getByRole("button", { name: "☼ 浅色", exact: true }).click();
  await page.getByRole("button", { name: "☾ 深色", exact: true }).click();
  await page.getByRole("button", { name: "会话中心", exact: true }).click();
  await page.screenshot({ path: resolve(output, "sessions-list-dark.png") });
  await page.getByRole("button", { name: /为板卡配置工具/ }).click();
  await page
    .getByRole("navigation", { name: "对话目录", exact: true })
    .getByRole("button")
    .nth(1)
    .click();
  await expect(page.locator(".sc-outline button").nth(1)).toHaveClass(/active/);
  await page.screenshot({ path: resolve(output, "sessions-reader-dark.png") });
  await page.getByRole("button", { name: "提示词组", exact: true }).click();
  await expect(page.locator(".pg-row")).toContainText("团队编码规范");
  await page.screenshot({ path: resolve(output, "prompts-list-dark.png") });
  await page
    .getByRole("button", { name: "更多操作 团队编码规范", exact: true })
    .click();
  await expect(
    page.getByRole("menuitem", { name: "删除提示词", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText("启用中的提示词不能删除，请先停用。", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("menuitem", { name: "复制到其他工具", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("checkbox")).toHaveCount(8);
  await page.screenshot({
    path: resolve(output, "prompts-copy-tools-dark.png"),
  });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "复制到 8 个工具", exact: true })
    .click();
  await expect(page.locator(".pg-copy-dialog")).toHaveCount(0);
  expect(await page.evaluate(() => window.__promptCopy.targets.length)).toBe(8);
  await page
    .getByRole("button", { name: "＋ 添加提示词", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "提示词名称", exact: true })
    .fill("团队编码规范");
  await page
    .getByRole("textbox", { name: "提示词正文", exact: true })
    .fill("# AGENTS.md\n\n使用中文回复，修改后运行相关测试。");
  await page.screenshot({ path: resolve(output, "prompts-editor-dark.png") });
  await page.setViewportSize({ width: 980, height: 660 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: resolve(output, "prompts-editor-compact.png"),
  });
  await page.setViewportSize({ width: 1180, height: 790 });
  await page.getByRole("button", { name: "设置", exact: true }).click();
  await page.getByRole("button", { name: "☼ 浅色", exact: true }).click();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "General", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Start at login" }),
  ).toBeVisible();
  await page.screenshot({ path: resolve(output, "settings-english.png") });
  await page
    .getByRole("button", { name: "← Back to studio", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Switch workspace" }).click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("combobox", { name: "Switch workspace" }),
  ).toHaveCSS("border-radius", "0px");
  await expect(
    page.getByRole("combobox", { name: "Switch workspace" }),
  ).toHaveCSS("outline-style", "none");
  await page.screenshot({ path: resolve(output, "home-english.png") });
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await page.getByRole("tab", { name: "日志", exact: true }).click();
  await expect(page.locator(".task-history")).toContainText("检查设备");
  await page.setViewportSize({ width: 980, height: 660 });
  await page.screenshot({ path: resolve(output, "settings-compact.png") });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  expect(errors).toEqual([]);
  console.log(`UI verification passed. Screenshots: ${output}`);
} catch (error) {
  const failedPage = browser.contexts()[0]?.pages()[0];
  if (failedPage)
    await failedPage.screenshot({ path: resolve(output, "failure.png") });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
