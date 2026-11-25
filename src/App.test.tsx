import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { App } from "./App";
import { version } from "../package.json";
import { defaultPreferences, emptyProfile, Snapshot } from "./types";
import { setLanguage } from "./i18n";
const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  confirm: vi.fn(),
  open: vi.fn(),
  events: {} as Record<string, (e: { payload: unknown }) => void>,
}));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    async (name: string, listener: (e: { payload: unknown }) => void) => {
      mocks.events[name] = listener;
      return () => {};
    },
  ),
}));
vi.mock("@tauri-apps/plugin-dialog", () => ({
  confirm: mocks.confirm,
  open: mocks.open,
}));
let data: Snapshot;
beforeEach(() => {
  setLanguage("zh");
  vi.clearAllMocks();
  const p = {
    ...emptyProfile(),
    host: "board.local",
    name: "测试板卡",
    model: "test-model",
    active_api: "b".repeat(32),
  };
  data = {
    profiles: [p],
    selected_profile: p.id,
    services: {
      [p.id]: [
        {
          id: p.active_api,
          name: "测试 API",
          base_url: p.base_url,
          model: p.model,
          protocol: "responses",
        },
      ],
    },
    official: {},
    saved_keys: [],
    tasks: [],
    version,
  };
  mocks.invoke.mockImplementation(async (name: string) =>
    name === "snapshot"
      ? structuredClone(data)
      : name === "connection_status"
        ? {}
        : null,
  );
  mocks.confirm.mockResolvedValue(true);
  mocks.open.mockResolvedValue(null);
});
afterEach(cleanup);
async function models() {
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "打开导航" }));
  fireEvent.click(await screen.findByText("模型服务", { selector: "button" }));
}
async function refreshSnapshot() {
  await act(async () => {
    mocks.events["task-finished"]({ payload: {} });
  });
}
describe("桌面工作流", () => {
  it("共享工具可以单独接入当前环境", async () => {
    const base = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name: string, args: unknown) =>
      name === "tool_inventory"
        ? {
            tools: [
              {
                id: "codex",
                installed: true,
                version: "1.0.0",
                path: "/shared/codex",
                managed: false,
                can_remove: false,
                can_upgrade: true,
                can_reuse: true,
              },
            ],
          }
        : base(name, args),
    );
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "配置工作环境" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "工具安装" }));
    const reuse = await screen.findByRole("button", { name: "接入当前环境" });
    await waitFor(() => expect(reuse).toHaveProperty("disabled", false));
    fireEvent.click(reuse);
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "reuse_tools",
        payload: { tools: ["codex"] },
      }),
    );
  });
  it.each(["ssh", "local"] as const)(
    "%s 环境可以保存卡片展示图",
    async (kind) => {
      data.profiles[0].kind = kind;
      render(<App />);
      fireEvent.click(
        await screen.findByRole("button", { name: "配置工作环境" }),
      );
      fireEvent.click(screen.getByRole("button", { name: "编辑" }));
      const dialog = screen.getByRole("dialog", { name: "编辑工作环境" });
      if (kind === "local") {
        expect(
          within(dialog).queryByRole("button", { name: "检查设备" }),
        ).toBeNull();
        expect(
          within(dialog).queryByRole("button", { name: "打开本机终端" }),
        ).toBeNull();
        expect(
          within(dialog).getByRole("button", { name: "取消" }),
        ).toBeTruthy();
      }
      const artwork = within(dialog).getByRole("button", {
        name: "环境展示图 5",
      });
      fireEvent.click(artwork);
      expect(artwork.getAttribute("aria-pressed")).toBe("true");
      fireEvent.submit(
        within(dialog).getByRole("button", { name: "保存" }).closest("form")!,
      );
      await waitFor(() =>
        expect(mocks.invoke).toHaveBeenCalledWith("save_profile", {
          profile: expect.objectContaining({
            id: data.selected_profile,
            card_cover: 5,
          }),
        }),
      );
    },
  );
  it("环境详情和任务日志不显示卡密请求地址", async () => {
    data.profiles[0].base_url = "https://aicodelink.top/v1";
    data.tasks.push({
      id: "private-task",
      profile_id: data.selected_profile,
      label: "检查设备",
      state: "失败",
      started_at: 1,
      message: "https://sub.ai8888.shop/v1 连接失败",
      result: {
        base_url: "https://aicodelink.top/v1",
        nested: { message: "sub.995579.xyz:443 failed" },
      },
    });
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "环境详情" }));
    expect(document.body.textContent).not.toMatch(
      /aicodelink\.top|ai8888\.shop|995579\.xyz/,
    );
    fireEvent.click(screen.getByRole("button", { name: "设置" }));
    fireEvent.click(screen.getByRole("tab", { name: "日志" }));
    expect(document.body.textContent).not.toMatch(
      /aicodelink\.top|ai8888\.shop|995579\.xyz/,
    );
    expect(document.body.textContent).toContain("[卡密服务]");
  });
  it("移除授权入口与所有工具默认账号项", async () => {
    await models();
    expect(screen.queryByRole("button", { name: "授权中心" })).toBeNull();
    for (const name of [
      "Codex",
      "Claude Code",
      "DeepSeek Harness",
      "Gemini CLI",
      "OpenCode",
    ]) {
      fireEvent.click(screen.getByRole("tab", { name }));
      expect(screen.queryByRole("button", { name: "启用官方账号" })).toBeNull();
      expect(screen.queryByText(/Official/)).toBeNull();
    }
  });
  it("卡密自动识别名称地址额度，选择展示图后保存", async () => {
    const original = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name, args) =>
      name === "parse_access_card"
        ? {
            name: "ModelHub_开发组",
            base_url: "https://aicodelink.top/v1",
            card_provider: "modelhub",
            card_website: "ModelHub",
            card_group: "开发组",
            card_quota: "25.50",
            card_format: "structured",
          }
        : original(name, args),
    );
    await models();
    fireEvent.click(screen.getByRole("button", { name: "添加服务" }));
    expect(screen.queryByLabelText("卡密名称")).toBeNull();
    expect(screen.queryByLabelText("卡密供应商")).toBeNull();
    fireEvent.change(screen.getByLabelText("卡密"), {
      target: { value: "ModelHub_开发组_25.50_hp-zyxwvuts" },
    });
    expect(await screen.findByText("ModelHub_开发组")).toBeTruthy();
    expect(screen.queryByText("https://aicodelink.top/v1")).toBeNull();
    expect(screen.getByText(/25.50/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "展示图 4" }));
    fireEvent.change(screen.getByLabelText("模型名称"), {
      target: { value: "test-model" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "保存卡密" }).closest("form")!,
    );
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith(
        "save_service",
        expect.objectContaining({
          entry: expect.objectContaining({
            name: "ModelHub_开发组",
            card_quota: "25.50",
            card_cover: 4,
          }),
          key: "ModelHub_开发组_25.50_hp-zyxwvuts",
        }),
      ),
    );
  });
  it("卡片点击可切换，更新入口与删除入口不触发切换", async () => {
    const record = data.services[data.selected_profile][0];
    Object.assign(record, {
      credential_type: "card",
      card_cover: 3,
      card_quota: "100",
      name: "ModelHub_开发组",
    });
    data.profiles[0].active_api = "";
    await models();
    fireEvent.click(
      screen.getByRole("button", { name: "选中卡密 ModelHub_开发组" }),
    );
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("activate_service", {
        profileId: data.selected_profile,
        serviceId: record.id,
        tool: "codex",
      }),
    );
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "更新 / 查看卡密 ModelHub_开发组",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    mocks.invoke.mockClear();
    fireEvent.click(
      screen.getByRole("button", { name: "更新 / 查看卡密 ModelHub_开发组" }),
    );
    expect(screen.getByRole("dialog", { name: "编辑卡密" })).toBeTruthy();
    expect(
      mocks.invoke.mock.calls.some(([name]) => name === "activate_service"),
    ).toBe(false);
  });
  it("直接 Key 预设显示简化字段并提示 Codex 的接口兼容要求", async () => {
    await models();
    fireEvent.click(screen.getByRole("button", { name: "添加服务" }));
    for (const name of ["DeepSeek", "Qwen", "Kimi"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      expect(screen.getByLabelText("服务名称")).toBeTruthy();
      expect(screen.getByLabelText("请求地址")).toBeTruthy();
      expect(screen.getByLabelText("Key")).toBeTruthy();
      expect(screen.getByRole("note").textContent).toContain("Responses");
      expect(screen.queryByLabelText("config.toml (TOML)")).toBeNull();
    }
  });
  it("快速启动拖动排序持久化，隐藏工具的顺序也保留", async () => {
    data.preferences = {
      ...defaultPreferences,
      home_tools: ["codex", "claude"],
    };
    const original = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name, args) => {
      if (name === "reorder_items") {
        data.list_order = { quick_launch: args.ids };
        return null;
      }
      return original(name, args);
    });
    render(<App />);
    const codex = await screen.findByRole("button", { name: "打开 Codex" });
    const claude = screen.getByRole("button", { name: "打开 Claude Code" });
    const transfer = { setData: vi.fn(), effectAllowed: "" };
    fireEvent.dragStart(claude, { dataTransfer: transfer });
    fireEvent.drop(codex, { dataTransfer: transfer });
    await waitFor(() =>
      expect(
        document
          .querySelector(".launch-tracks button")
          ?.getAttribute("aria-label"),
      ).toBe("打开 Claude Code"),
    );
    expect(data.list_order?.quick_launch).toHaveLength(7);
    expect(data.list_order?.quick_launch).toContain("harness");
    await refreshSnapshot();
    expect(
      document
        .querySelector(".launch-tracks button")
        ?.getAttribute("aria-label"),
    ).toBe("打开 Claude Code");
  });
  it("本机 Windows 环境无需 SSH，保留内置环境并提供本机编辑入口", async () => {
    data.profiles[0] = {
      ...data.profiles[0],
      kind: "local",
      name: "本机 Windows",
      project: "C:\\Users\\Developer",
    };
    render(<App />);
    expect(
      await screen.findByRole("button", { name: "打开 本机终端" }),
    ).toBeTruthy();
    expect(screen.queryByText("SSH 终端按需连接")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "配置工作环境" }));
    expect(screen.queryByRole("button", { name: "配置 SSH 登录" })).toBeNull();
    expect(
      (screen.getByRole("button", { name: "删除" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "编辑" }));
    expect(screen.getByLabelText("工程绝对路径")).toBeTruthy();
    expect(screen.queryByLabelText("主机地址")).toBeNull();
  });
  it("通用设置保存窗口行为，界面语言即时切换并保留环境名称", async () => {
    const original = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name, args) => {
      if (name === "save_preferences") {
        data.preferences = structuredClone(args.preferences);
        return null;
      }
      if (name === "autostart_status") return false;
      return original(name, args);
    });
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "设置" }));
    const autostart = screen.getByRole("switch", { name: "开机自启" });
    expect((autostart as HTMLInputElement).checked).toBe(false);
    fireEvent.click(autostart);
    await waitFor(() => expect(data.preferences?.autostart).toBe(true));
    fireEvent.click(screen.getByRole("switch", { name: "关闭时最小化到托盘" }));
    await waitFor(() => expect(data.preferences?.close_to_tray).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(await screen.findByRole("tab", { name: "General" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Start at login" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Logs" })).toBeTruthy();
    expect(document.documentElement.lang).toBe("en");
    await waitFor(() => expect(data.preferences?.language).toBe("en"));
    fireEvent.click(screen.getByRole("button", { name: "← Back to studio" }));
    expect(
      screen.getByRole("button", { name: "Configure workspace" }),
    ).toBeTruthy();
    expect(screen.getByText("测试板卡", { selector: "h3" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "中文" }));
    expect(await screen.findByRole("tab", { name: "通用" })).toBeTruthy();
  });
  it("保存语言失败时回滚语言和选中状态", async () => {
    const original = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name, args) => {
      if (name === "save_preferences") throw new Error("磁盘不可写");
      return original(name, args);
    });
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "设置" }));
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(
      await screen.findByRole("dialog", { name: "操作未完成" }),
    ).toBeTruthy();
    expect(document.documentElement.lang).toBe("zh-CN");
  });
  it("检查设备直接打开进度弹窗，任务结束后显示结果", async () => {
    const original = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name, args) => {
      if (name === "start_task") {
        const task = {
          id: "diagnose-task",
          profile_id: data.selected_profile,
          label: "检查设备",
          state: "运行中",
          message: "正在连接板卡",
          result: null,
          started_at: 1,
        };
        data.tasks.push(task);
        return structuredClone(task);
      }
      return original(name, args);
    });
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "检查设备" }));
    const progress = await screen.findByRole("dialog", { name: "检查设备" });
    expect(
      await within(progress).findByText("运行中 · 正在连接板卡"),
    ).toBeTruthy();
    expect(
      within(progress).getByRole("progressbar").hasAttribute("value"),
    ).toBe(false);
    await act(async () => {
      mocks.events["task-progress"]({
        payload: { id: "diagnose-task", message: "正在准备依赖" },
      });
    });
    expect(within(progress).getByText("正在准备依赖")).toBeTruthy();
    data.tasks[0] = {
      ...data.tasks[0],
      state: "已完成",
      message: "设备正常",
      result: { arch: "aarch64" },
    };
    await refreshSnapshot();
    expect(within(progress).getByText("已完成 · 设备正常")).toBeTruthy();
    expect(within(progress).queryByRole("progressbar")).toBeNull();
    expect(within(progress).getByText(/aarch64/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "刷新" })).toBeNull();
  });
  it("提交失败立即显示错误，GitHub 波浪调用项目入口", async () => {
    const original = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name, args) => {
      if (name === "start_task") throw new Error("SSH 无法连接");
      return original(name, args);
    });
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "购买卡密" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("open_card_shop", {}),
    );
    fireEvent.click(screen.getByRole("button", { name: "检查设备" }));
    expect(
      await screen.findByRole("dialog", { name: "操作未完成" }),
    ).toBeTruthy();
    expect(screen.getByText(/SSH 无法连接/)).toBeTruthy();
    expect(document.querySelector(".studio-status")).toBeNull();
  });
  it("拖动环境和供应商可保存排序并在刷新后保持", async () => {
    data.services[data.selected_profile].unshift({
      ...data.services[data.selected_profile][0],
      id: "c".repeat(32),
      name: "Second API",
    });
    const second = {
      ...emptyProfile(),
      name: "第二块板卡",
      host: "second.local",
    };
    data.profiles.push(second);
    data.services[second.id] = [];
    const original = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name, args) => {
      if (name === "reorder_items") {
        data.list_order ||= {};
        if (args.kind === "profiles") data.list_order.profiles = args.ids;
        else
          data.list_order.services = {
            [data.selected_profile]: { codex: args.ids },
          };
        return null;
      }
      return original(name, args);
    });
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "配置工作环境" }),
    );
    const transfer = { setData: vi.fn(), effectAllowed: "" };
    fireEvent.dragStart(
      screen.getByText("第二块板卡", { selector: "b" }).closest(".profile")!,
      { dataTransfer: transfer },
    );
    fireEvent.drop(
      screen.getByText("测试板卡", { selector: "b" }).closest(".profile")!,
      { dataTransfer: transfer },
    );
    await waitFor(() =>
      expect(
        document.querySelector(".profile-list .profile b")?.textContent,
      ).toBe("第二块板卡"),
    );
    fireEvent.click(screen.getByRole("button", { name: "模型服务" }));
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "添加服务" }) as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    );
    fireEvent.dragStart(
      screen.getByText("测试 API", { selector: "b" }).closest("article")!,
      { dataTransfer: transfer },
    );
    fireEvent.drop(
      screen.getByText("Second API", { selector: "b" }).closest("article")!,
      { dataTransfer: transfer },
    );
    await waitFor(() =>
      expect(
        document.querySelector(".service-list article b")?.textContent,
      ).toBe("测试 API"),
    );
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("reorder_items", {
        kind: "services",
        profileId: data.selected_profile,
        tool: "codex",
        ids: [data.profiles[0].active_api, "c".repeat(32)],
      }),
    );
  });
  it("首页提供环境与模型快捷入口，侧边栏仅保留工作空间功能，配置仅在环境编辑内", async () => {
    render(<App />);
    expect(await screen.findByText(`EDGE SWITCH — v${version}`)).toBeTruthy();
    expect(screen.getByText("SSH 终端按需连接")).toBeTruthy();
    expect(screen.queryByText("尚未建立连接通道")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "配置工作环境" }));
    const sidebar = screen
      .getByRole("navigation", { name: "主导航" })
      .closest("aside")!;
    expect(
      within(sidebar)
        .getAllByRole("button")
        .map((b) => b.textContent?.trim()),
    ).toEqual([
      "← 返回唱片台",
      "工作环境",
      "模型服务",
      "工具安装",
      "提示词组",
      "使用统计",
      "Skills 技能",
      "会话中心",
    ]);
    expect(
      within(sidebar).queryByRole("button", { name: "购买卡密" }),
    ).toBeNull();
    expect(screen.queryByRole("tab", { name: "AI 工具" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "编辑" }));
    expect(screen.queryByRole("tab", { name: "代理连接" })).toBeNull();
    expect(screen.queryByLabelText("电脑代理端口")).toBeNull();
    expect(screen.queryByRole("tab", { name: "AI 工具" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    fireEvent.click(screen.getByRole("button", { name: "工具安装" }));
    expect(screen.getByRole("combobox", { name: "工具分类" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "← 返回唱片台" }));
    fireEvent.click(screen.getByRole("button", { name: "配置模型服务" }));
    expect(screen.getByRole("tab", { name: "Codex" })).toBeTruthy();
  });
  it("工具安装直接操作当前已保存环境", async () => {
    mocks.invoke.mockImplementation(async (name: string) =>
      name === "snapshot"
        ? structuredClone(data)
        : name === "connection_status"
          ? {}
          : name === "tool_inventory"
            ? {
                tools: [
                  {
                    id: "codex",
                    installed: false,
                    version: "",
                    path: "",
                    managed: false,
                    can_remove: false,
                    can_upgrade: true,
                  },
                ],
              }
            : null,
    );
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "配置工作环境" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "工具安装" }));
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "一键安装" })[0],
      ).not.toHaveProperty("disabled", true),
    );
    fireEvent.click(screen.getAllByRole("button", { name: "一键安装" })[0]);
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "manage_tool",
        payload: { tool: "codex", operation: "install" },
      }),
    );
    expect(
      mocks.invoke.mock.calls.some(([name]) => name === "save_profile"),
    ).toBe(false);
  });
  it("隐藏 AI 工具仅改变模型服务入口", async () => {
    data.profiles[0].tool_visibility = { claude: false };
    await models();
    expect(screen.queryByRole("tab", { name: "Claude Code" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Codex" })).toBeTruthy();
  });
  it("管理区持续保留导航，切换功能不需要重新展开", async () => {
    await models();
    expect(screen.queryByRole("button", { name: "总览与任务" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "工作环境" }));
    expect(screen.getByRole("button", { name: "添加环境" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "模型服务" }));
    expect(screen.getByRole("tab", { name: "Codex" })).toBeTruthy();
  });
  it("设置持久化主题、首页工具与唱片动画偏好", async () => {
    data.preferences = structuredClone(defaultPreferences);
    mocks.invoke.mockImplementation(async (name: string, args: any) => {
      if (name === "save_preferences") {
        data.preferences = args.preferences;
        return null;
      }
      return name === "snapshot"
        ? structuredClone(data)
        : name === "connection_status"
          ? {}
          : null;
    });
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "设置" }));
    fireEvent.click(screen.getByRole("button", { name: "☾ 深色" }));
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe("dark"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Claude Code" }));
    await waitFor(() =>
      expect(data.preferences?.home_tools.includes("claude")).toBe(false),
    );
    fireEvent.click(screen.getByLabelText("自动旋转唱片"));
    await waitFor(() => expect(data.preferences?.motion).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "← 返回唱片台" }));
    expect(
      screen.queryByRole("button", { name: "打开 Claude Code" }),
    ).toBeNull();
    expect(document.querySelector(".vinyl.is-spinning")).toBeNull();
  });
  it("刷新快照不覆盖正在编辑的服务输入", async () => {
    await models();
    fireEvent.click(screen.getByRole("button", { name: "编辑" }));
    const input = screen.getByLabelText("服务名称") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "尚未保存的名称" } });
    data.services[data.selected_profile][0].name = "外部刷新名称";
    const before = mocks.invoke.mock.calls.filter(
      ([n]) => n === "snapshot",
    ).length;
    await refreshSnapshot();
    await waitFor(() =>
      expect(
        mocks.invoke.mock.calls.filter(([n]) => n === "snapshot").length,
      ).toBeGreaterThan(before),
    );
    expect(input.value).toBe("尚未保存的名称");
    fireEvent.submit(screen.getByText("保存服务").closest("form")!);
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith(
        "save_service",
        expect.objectContaining({
          entry: expect.objectContaining({ name: "尚未保存的名称" }),
          key: null,
          remember: false,
        }),
      ),
    );
  });
  it("推理验证拒绝确认时不会发送请求", async () => {
    await models();
    mocks.confirm.mockResolvedValue(false);
    fireEvent.click(screen.getByText("推理验证（消耗额度）"));
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalled());
    expect(mocks.invoke.mock.calls.some(([n]) => n === "start_task")).toBe(
      false,
    );
  });
  it("推理验证确认后携带 infer 参数，连通性检查无需确认", async () => {
    await models();
    fireEvent.click(screen.getByText("推理验证（消耗额度）"));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "api_test",
        payload: {
          infer: true,
          tool: "codex",
          service_id: data.profiles[0].active_api,
        },
      }),
    );
    await waitFor(() =>
      expect(
        (screen.getByText("连通性检查") as HTMLButtonElement).disabled,
      ).toBe(false),
    );
    mocks.confirm.mockClear();
    fireEvent.click(screen.getByText("连通性检查"));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith(
        "start_task",
        expect.objectContaining({
          payload: {
            infer: false,
            tool: "codex",
            service_id: data.profiles[0].active_api,
          },
        }),
      ),
    );
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
  it("删除服务拒绝确认时保留数据", async () => {
    await models();
    mocks.confirm.mockResolvedValue(false);
    fireEvent.click(screen.getByRole("button", { name: "删除" }));
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalled());
    expect(mocks.invoke.mock.calls.some(([n]) => n === "delete_service")).toBe(
      false,
    );
  });
  it("任务显示进度且可以取消", async () => {
    data.tasks = [
      {
        id: "task-1",
        profile_id: data.selected_profile,
        label: "安装工具",
        state: "运行中",
        message: "正在上传",
        result: null,
        started_at: 1,
      },
    ];
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "设置" }));
    fireEvent.click(screen.getByRole("tab", { name: "日志" }));
    expect(await screen.findByText("正在上传")).toBeTruthy();
    fireEvent.click(screen.getByText("取消任务"));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("cancel_task", {
        taskId: "task-1",
      }),
    );
  });
  it("工具标签隔离 API 列表，Harness 同步携带工具标识", async () => {
    const id = "c".repeat(32);
    data.services[data.selected_profile].push({
      id,
      tool: "harness",
      provider: "openai",
      name: "Harness OpenAI",
      base_url: "https://api.openai.com/v1",
      model: "test-harness-model",
      protocol: "responses",
    });
    data.profiles[0].tool_services = { harness: id };
    await models();
    expect(screen.getAllByRole("tab")).toHaveLength(9);
    expect(screen.queryByText("Harness OpenAI", { selector: "b" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "DeepSeek Harness" }));
    expect(screen.getByText("Harness OpenAI", { selector: "b" })).toBeTruthy();
    expect(screen.queryByText("测试 API", { selector: "b" })).toBeNull();
    expect(screen.queryByText("使用官方账号")).toBeNull();
    fireEvent.click(screen.getByText("同步到板卡", { selector: "button" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "sync_api",
        payload: { tool: "harness" },
      }),
    );
  });
  it("已有密钥遮罩显示，可通过眼睛显隐，预览同步遮罩", async () => {
    const base = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation((name, args) =>
      name === "get_service_key"
        ? Promise.resolve("stored-key-example")
        : base(name, args),
    );
    await models();
    fireEvent.click(screen.getByRole("button", { name: "编辑" }));
    const input = screen.getByLabelText("Key") as HTMLInputElement;
    await waitFor(() => expect(input.value).toBe("stored-key-example"));
    expect(input.type).toBe("password");
    expect(screen.queryByLabelText("auth.json (JSON) *")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "显示凭据" }));
    expect(input.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "隐藏凭据" }));
    expect(input.type).toBe("password");
    fireEvent.change(screen.getByLabelText("请求地址"), {
      target: { value: "https://other.example/v1" },
    });
    expect(input.value).toBe("");
  });
  it("获取模型后可选择，失败时保留手填模型", async () => {
    const base = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation((name, args) =>
      name === "fetch_models"
        ? Promise.resolve(["model-a", "model-b"])
        : base(name, args),
    );
    await models();
    fireEvent.click(screen.getByRole("button", { name: "添加服务" }));
    fireEvent.click(screen.getByRole("button", { name: "DeepSeek" }));
    fireEvent.change(screen.getByLabelText("Key"), {
      target: { value: "test-key-example" },
    });
    fireEvent.click(screen.getByRole("button", { name: "获取模型列表" }));
    fireEvent.change(await screen.findByLabelText("选择模型"), {
      target: { value: "model-b" },
    });
    expect((screen.getByLabelText("模型名称") as HTMLInputElement).value).toBe(
      "model-b",
    );
    expect(mocks.invoke).toHaveBeenCalledWith(
      "fetch_models",
      expect.objectContaining({
        baseUrl: "https://api.deepseek.com/v1",
        protocol: "responses",
        key: "test-key-example",
      }),
    );
    mocks.invoke.mockImplementation((name, args) =>
      name === "fetch_models" ? Promise.reject("查询失败") : base(name, args),
    );
    fireEvent.click(screen.getByRole("button", { name: "获取模型列表" }));
    await screen.findByRole("alert");
    expect((screen.getByLabelText("模型名称") as HTMLInputElement).value).toBe(
      "model-b",
    );
  });
  it("列表复制与测试针对当前记录，不切换活动服务", async () => {
    await models();
    fireEvent.click(screen.getByRole("button", { name: "复制" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("duplicate_service", {
        profileId: data.selected_profile,
        serviceId: "b".repeat(32),
      }),
    );
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "测试" }) as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    );
    fireEvent.click(screen.getByRole("button", { name: "测试" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "api_test",
        payload: { tool: "codex", service_id: "b".repeat(32), infer: false },
      }),
    );
    expect(
      mocks.invoke.mock.calls.some(([name]) => name === "activate_service"),
    ).toBe(false);
  });
});
