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
  it("Claude 未登录不默认显示使用中，显式选择也只标记登录待确认", async () => {
    await models();
    fireEvent.click(screen.getByRole("tab", { name: "Claude Code" }));
    expect(screen.queryByRole("button", { name: "使用中" })).toBeNull();
    expect(screen.getByRole("button", { name: "启用官方账号" })).toBeTruthy();
    data.profiles[0].tool_services = { claude: "official" };
    await refreshSnapshot();
    expect(
      screen.getByRole("button", { name: "已选择，登录状态未确认" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "使用中" })).toBeNull();
  });
  it("Harness 配置多个 API 后仍可从账号通道启用按钮切回", async () => {
    data.services[data.selected_profile] = [1, 2].map((n) => ({
      id: String(n).repeat(32),
      name: `API ${n}`,
      tool: "harness",
      base_url: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
      protocol: "chat",
    }));
    data.profiles[0].tool_services = { harness: "1".repeat(32) };
    await models();
    fireEvent.click(screen.getByRole("tab", { name: "DeepSeek Harness" }));
    fireEvent.click(screen.getByRole("button", { name: "启用 DeepSeek 账号" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith(
        "start_task",
        expect.objectContaining({ action: "harness_account_sync" }),
      ),
    );
    expect(
      screen.getByRole("button", { name: "打开账号 Harness" }),
    ).toBeTruthy();
    expect(screen.getAllByText(/API [12]/, { selector: "b" })).toHaveLength(2);
  });
  it("每个工具仅提供对应官方默认项，Harness 默认项可直接配置 API", async () => {
    data.services[data.selected_profile] = [];
    await models();
    expect(document.querySelectorAll(".service-card").length).toBe(1);
    expect(screen.getByText("OpenAI Official", { selector: "b" })).toBeTruthy();
    for (const [tool, name] of [
      ["Claude Code", "Claude Official"],
      ["Gemini CLI", "Gemini Official"],
      ["OpenCode", "OpenCode Zen"],
    ]) {
      fireEvent.click(screen.getByRole("tab", { name: tool }));
      expect(document.querySelectorAll(".service-card").length).toBe(1);
      expect(screen.getByText(name, { selector: "b" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "登录官方账号" })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("tab", { name: "DeepSeek Harness" }));
    expect(document.querySelectorAll(".service-card").length).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "配置 API" }));
    expect((screen.getByLabelText("请求地址") as HTMLInputElement).value).toBe(
      "https://api.deepseek.com/v1",
    );
  });
  it("未认证账号引导到侧边栏授权中心，登录不需要先启用官方账号", async () => {
    await models();
    expect(
      (
        screen.getByRole("button", {
          name: "启用官方账号",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "前往授权中心" }));
    expect(
      screen
        .getByRole("button", { name: "授权中心" })
        .getAttribute("aria-current"),
    ).toBe("page");
    fireEvent.change(
      screen.getByRole("combobox", { name: "ChatGPT 登录方式" }),
      { target: { value: "device" } },
    );
    fireEvent.click(
      within(screen.getByRole("region", { name: "ChatGPT" })).getByRole(
        "button",
        { name: "添加账号" },
      ),
    );
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "login",
        payload: {},
      }),
    );
    expect(
      mocks.invoke.mock.calls.some(([name]) => name === "activate_service"),
    ).toBe(false);
  });
  it("授权中心按工具打开终端授权并跳转对应模型列表", async () => {
    await models();
    fireEvent.click(screen.getByRole("button", { name: "前往授权中心" }));
    const claude = screen.getByRole("region", { name: "Claude Code" });
    fireEvent.click(within(claude).getByRole("button", { name: "添加账号" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "tool_login",
        payload: { tool: "claude" },
      }),
    );
    expect(within(claude).queryByText("已确认登录")).toBeNull();
    fireEvent.click(within(claude).getByRole("button", { name: "管理接入" }));
    expect(
      screen
        .getByRole("tab", { name: "Claude Code" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });
  it("ChatGPT 默认浏览器登录，导入凭据保留在独立管理入口", async () => {
    await models();
    fireEvent.click(screen.getByRole("button", { name: "前往授权中心" }));
    fireEvent.click(screen.getByRole("button", { name: "全部刷新" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "auth_status",
        payload: {},
      }),
    );
    const method = screen.getByRole("combobox", {
      name: "ChatGPT 登录方式",
    }) as HTMLSelectElement;
    expect(method.value).toBe("browser");
    expect(Array.from(method.options).map((o) => o.value)).toEqual([
      "browser",
      "device",
    ]);
    fireEvent.click(
      within(screen.getByRole("region", { name: "ChatGPT" })).getByRole(
        "button",
        { name: "添加账号" },
      ),
    );
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "login_browser",
        payload: {},
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "导入 / 管理 auth.json" }),
    );
    expect(screen.getByRole("button", { name: "选择 auth.json" })).toBeTruthy();
    expect(
      mocks.invoke.mock.calls.some(
        ([name, args]) => name === "start_task" && args.action === "login",
      ),
    ).toBe(false);
  });
  it("自动识别本机 Harness 账号和余额，同步使用原生账号通道", async () => {
    const original = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name, args) =>
      name === "local_harness_account"
        ? {
            signed_in: true,
            name: "Harness 用户",
            contact: "191****96",
            wallets: [{ currency: "CNY", balance: "11.08" }],
            bonus_wallets: [],
            checked_at: 1800000000,
          }
        : original(name, args),
    );
    await models();
    fireEvent.click(screen.getByRole("button", { name: "前往授权中心" }));
    expect(await screen.findByText("Harness 用户")).toBeTruthy();
    expect(screen.getByText("11.08 CNY")).toBeTruthy();
    const harness = screen.getByRole("region", { name: "DeepSeek Harness" });
    expect(within(harness).queryByRole("combobox")).toBeNull();
    fireEvent.click(within(harness).getByRole("button", { name: "添加账号" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "harness_login",
        payload: {},
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "同步账号到当前板卡并启用" }),
    );
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("start_task", {
        profileId: data.selected_profile,
        action: "harness_account_sync",
        payload: {},
      }),
    );
    expect(
      mocks.invoke.mock.calls.some(([name]) => name === "save_service"),
    ).toBe(false);
  });
  it("失效的 Harness 授权不能同步到板卡", async () => {
    const original = mocks.invoke.getMockImplementation()!;
    mocks.invoke.mockImplementation(async (name, args) =>
      name === "local_harness_account"
        ? {
            signed_in: true,
            expired: true,
            error: "账号授权已失效，请重新登录",
          }
        : original(name, args),
    );
    await models();
    fireEvent.click(screen.getByRole("button", { name: "前往授权中心" }));
    expect(await screen.findByText("授权已失效")).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: "同步账号到当前板卡并启用",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
  it("认证状态刷新后可在模型列表启用官方账号", async () => {
    await models();
    data.official[data.selected_profile] = {
      name: "官方账号",
      remote_authenticated: true,
    };
    await refreshSnapshot();
    const enable = screen.getByRole("button", { name: "启用官方账号" });
    await waitFor(() =>
      expect((enable as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(enable);
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("activate_service", {
        profileId: data.selected_profile,
        serviceId: "official",
        tool: "codex",
      }),
    );
  });
  it("添加页展示预设与表单，OpenAI Official 是首个供应商", async () => {
    await models();
    const add = screen.getByRole("button", { name: "添加服务" });
    expect(
      decodeURIComponent(add.querySelector("img")!.getAttribute("src")!),
    ).toContain("加.png");
    expect(
      decodeURIComponent(
        screen
          .getByRole("img", { name: "OpenAI Official" })
          .getAttribute("src")!,
      ),
    ).toContain("OpenAI");
    fireEvent.click(add);
    const dialog = screen.getByRole("dialog", { name: "添加新供应商" });
    expect(within(dialog).getByLabelText("服务名称")).toBeTruthy();
    const choices = within(dialog)
      .getByLabelText("预设供应商")
      .querySelectorAll("button");
    expect(choices[0].textContent).toBe("自定义配置");
    expect(choices[1].textContent).toBe("OpenAI Official");
    fireEvent.click(choices[1]);
    expect(screen.getByText("保存账号")).toBeTruthy();
    expect(screen.queryByText("保存服务")).toBeNull();
  });
  it("预设可填入网关地址，返回不保存，工具标签仅切换列表", async () => {
    await models();
    fireEvent.click(screen.getByRole("tab", { name: "Codex" }));
    expect(screen.queryByRole("dialog", { name: "添加新供应商" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "添加服务" }));
    fireEvent.click(screen.getByRole("button", { name: "OpenRouter" }));
    expect((screen.getByLabelText("请求地址") as HTMLInputElement).value).toBe(
      "https://openrouter.ai/api/v1",
    );
    expect(screen.queryByLabelText("协议")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "返回" }));
    expect(screen.queryByRole("dialog", { name: "添加新供应商" })).toBeNull();
    expect(
      mocks.invoke.mock.calls.some(
        ([n]) => n === "save_service" || n === "activate_service",
      ),
    ).toBe(false);
  });
  it("官方凭据通过选择的文件路径导入", async () => {
    await models();
    fireEvent.click(screen.getByText("编辑 / 导入 auth.json"));
    mocks.open.mockResolvedValue("C:\\test\\auth.json");
    fireEvent.click(screen.getByText("选择 auth.json"));
    await screen.findByText("C:\\test\\auth.json");
    fireEvent.submit(screen.getByText("保存账号").closest("form")!);
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("official_provider", {
        profileId: data.selected_profile,
        tool: "codex",
        action: "save",
        payload: expect.objectContaining({
          name: "OpenAI Official",
          auth_path: "C:\\test\\auth.json",
        }),
      }),
    );
  });
  it("Harness 官方预设自动保存 Chat 格式", async () => {
    await models();
    fireEvent.click(screen.getByRole("tab", { name: "DeepSeek Harness" }));
    fireEvent.click(screen.getByRole("button", { name: "添加服务" }));
    fireEvent.click(screen.getByRole("button", { name: "DeepSeek Official" }));
    fireEvent.change(screen.getByLabelText("模型名称"), {
      target: { value: "deepseek-test" },
    });
    fireEvent.submit(screen.getByText("保存服务").closest("form")!);
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith(
        "save_service",
        expect.objectContaining({
          entry: expect.objectContaining({
            tool: "harness",
            provider: "deepseek",
            protocol: "chat",
            base_url: "https://api.deepseek.com/v1",
          }),
        }),
      ),
    );
  });
  it("Claude 和 Gemini 自动保存各自原生请求格式", async () => {
    await models();
    for (const [name, official, protocol] of [
      ["Claude Code", "Anthropic API", "anthropic"],
      ["Gemini CLI", "Gemini Official", "gemini"],
    ]) {
      fireEvent.click(screen.getByRole("tab", { name }));
      fireEvent.click(screen.getByRole("button", { name: "添加服务" }));
      fireEvent.click(screen.getByRole("button", { name: official }));
      fireEvent.change(screen.getByLabelText("模型名称"), {
        target: { value: "test-model" },
      });
      fireEvent.submit(screen.getByText("保存服务").closest("form")!);
      await waitFor(() =>
        expect(mocks.invoke).toHaveBeenCalledWith(
          "save_service",
          expect.objectContaining({
            entry: expect.objectContaining({ protocol }),
          }),
        ),
      );
      await waitFor(() =>
        expect(
          screen.queryByRole("dialog", { name: "添加新供应商" }),
        ).toBeNull(),
      );
    }
  });
  it("New API 可切换并保存为统一供应商，在其他工具列表复用", async () => {
    await models();
    fireEvent.click(screen.getByRole("button", { name: "添加服务" }));
    fireEvent.click(screen.getByRole("tab", { name: "统一供应商 · New API" }));
    fireEvent.change(screen.getByLabelText("请求地址"), {
      target: { value: "https://newapi.example/v1" },
    });
    fireEvent.change(screen.getByLabelText("模型名称"), {
      target: { value: "test-model" },
    });
    fireEvent.submit(screen.getByText("保存服务").closest("form")!);
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith(
        "save_service",
        expect.objectContaining({
          entry: expect.objectContaining({
            scope: "universal",
            preset: "newapi",
            name: "New API",
          }),
        }),
      ),
    );
    const call = mocks.invoke.mock.calls.find(
      ([name]) => name === "save_service",
    )!;
    data.services[data.selected_profile].push(call[1].entry);
    await refreshSnapshot();
    await screen.findByText("New API · 统一");
    fireEvent.click(screen.getByRole("tab", { name: "Claude Code" }));
    expect(screen.getByText("New API · 统一")).toBeTruthy();
    expect(screen.queryByText("测试 API", { selector: "b" })).toBeNull();
  });
});
