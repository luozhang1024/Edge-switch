import { t, setLanguage } from "./i18n";
import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { tools } from "./catalog";
import { NetworkSettings } from "./NetworkSettings";
import { RoutingSettings } from "./RoutingSettings";
import {
  defaultPreferences,
  Preferences,
  Profile,
  Snapshot,
  ToolId,
} from "./types";

export type SettingsTab = "general" | "routing" | "advanced" | "logs" | "about";
const tabs: [SettingsTab, string][] = [
  ["general", "通用"],
  ["routing", "路由"],
  ["advanced", "高级"],
  ["logs", "日志"],
  ["about", "关于"],
];
type Props = {
  data: Snapshot;
  current: Profile;
  busy: boolean;
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
  command: (name: string, args?: Record<string, unknown>) => Promise<boolean>;
  run: (action: string, payload?: Record<string, unknown>) => Promise<void>;
  onEdit: () => void;
  onTasks: () => void;
  onModels: (tool?: ToolId) => void;
  checkOnOpen: boolean;
  logs: React.ReactNode;
};
export function SettingsPage({
  data,
  current,
  busy,
  tab,
  onTab,
  command,
  run,
  onEdit,
  onTasks,
  onModels,
  checkOnOpen,
  logs,
}: Props) {
  const [prefs, setPrefs] = useState({
    ...defaultPreferences,
    ...data.preferences,
  });
  const saving = useRef(false);
  useEffect(() => {
    if (!saving.current)
      setPrefs({ ...defaultPreferences, ...data.preferences });
  }, [data.preferences]);
  useEffect(() => {
    let active = true;
    void invoke<boolean>("autostart_status")
      .then((enabled) => {
        if (active && typeof enabled === "boolean")
          setPrefs((previous) => ({ ...previous, autostart: enabled }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [checking, setChecking] = useState(false);
  const [update, setUpdate] = useState<{
    available: boolean;
    version: string;
    message: string;
  } | null>(null);
  const [updateError, setUpdateError] = useState("");
  async function check() {
    setChecking(true);
    setUpdateError("");
    try {
      setUpdate(await invoke("check_update"));
    } catch (error) {
      setUpdateError(String(error));
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    if (checkOnOpen) void check();
  }, [checkOnOpen]);
  async function save(next: Preferences) {
    const previous = prefs;
    saving.current = true;
    setPrefs(next);
    setLanguage(next.language);
    try {
      if (!(await command("save_preferences", { preferences: next }))) {
        setPrefs(previous);
        setLanguage(previous.language);
      }
    } finally {
      saving.current = false;
    }
  }
  return (
    <section className="settings-page">
      {
        <div
          className="settings-tabs"
          role="tablist"
          aria-label={t("设置分类")}
        >
          {tabs.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => onTab(id)}
            >
              {t(label)}
            </button>
          ))}
        </div>
      }
      <div
        className="settings-content"
        role="tabpanel"
        aria-label={t(tabs.find(([id]) => id === tab)?.[1] || "")}
      >
        {tab === "logs" && logs}
        {tab === "general" && (
          <>
            <SettingsField
              title={t("窗口行为")}
              description={t("选择应用启动与关闭窗口时的行为。")}
            >
              <div className="window-behavior">
                <BehaviorSwitch
                  title={t("开机自启")}
                  description={t("登录 Windows 后自动运行 Edge Switch。")}
                  checked={prefs.autostart}
                  disabled={busy}
                  onChange={(autostart) => void save({ ...prefs, autostart })}
                />
                <BehaviorSwitch
                  title={t("关闭时最小化到托盘")}
                  description={t(
                    "开启后点击关闭按钮会隐藏到系统托盘，关闭此选项则退出应用。",
                  )}
                  checked={prefs.close_to_tray}
                  disabled={busy}
                  onChange={(close_to_tray) =>
                    void save({ ...prefs, close_to_tray })
                  }
                />
              </div>
            </SettingsField>
            <SettingsField
              title={t("界面语言")}
              description={t("切换后立即生效，保存后下次启动继续使用。")}
            >
              <div
                className="setting-segments language-picker"
                role="group"
                aria-label={t("界面语言")}
              >
                <button
                  aria-pressed={prefs.language === "zh"}
                  disabled={busy}
                  onClick={() => void save({ ...prefs, language: "zh" })}
                >
                  {t("中文")}
                </button>
                <button
                  aria-pressed={prefs.language === "en"}
                  disabled={busy}
                  onClick={() => void save({ ...prefs, language: "en" })}
                >
                  English
                </button>
              </div>
            </SettingsField>
            <SettingsField
              title={t("外观主题")}
              description={t("为唱片工作台选择配色，保存后下次启动继续使用。")}
            >
              <div className="setting-segments">
                {(
                  [
                    ["light", "☼ 浅色"],
                    ["dark", "☾ 深色"],
                    ["system", "▣ 跟随系统"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    aria-pressed={prefs.theme === value}
                    disabled={busy}
                    onClick={() => save({ ...prefs, theme: value })}
                  >
                    {t(label)}
                  </button>
                ))}
              </div>
            </SettingsField>
            <SettingsField
              title={t("主页显示")}
              description={t(
                "选择出现在首页滚动列表中的 AI 工具；VS Code 与 SSH 终端始终保留。",
              )}
            >
              <div className="setting-segments tool-visibility">
                {tools
                  .filter((tool) =>
                    [
                      "codex",
                      "claude",
                      "harness",
                      "gemini",
                      "opencode",
                    ].includes(tool.id),
                  )
                  .map((tool) => (
                    <button
                      key={tool.id}
                      aria-pressed={prefs.home_tools.includes(tool.id)}
                      disabled={
                        busy ||
                        (prefs.home_tools.length === 1 &&
                          prefs.home_tools.includes(tool.id))
                      }
                      onClick={() =>
                        save({
                          ...prefs,
                          home_tools: prefs.home_tools.includes(tool.id)
                            ? prefs.home_tools.filter((id) => id !== tool.id)
                            : [...prefs.home_tools, tool.id],
                        })
                      }
                    >
                      <img src={tool.icon} alt="" />
                      {tool.name}
                    </button>
                  ))}
              </div>
            </SettingsField>
            <SettingsField
              title={t("唱片动画")}
              description={t("系统启用减少动态效果时，唱片也会自动停止旋转。")}
            >
              <label className="setting-switch">
                <input
                  type="checkbox"
                  checked={prefs.motion}
                  disabled={busy}
                  onChange={(e) => save({ ...prefs, motion: e.target.checked })}
                />
                {t("自动旋转唱片")}
              </label>
            </SettingsField>
          </>
        )}
        {tab === "routing" && (
          <>
            <RoutingSettings
              key={current.id}
              current={current}
              services={data.services[current.id] || []}
              busy={busy}
            />
            <SettingsField
              title={t("当前环境的网络路由")}
              description={t(`为 ${current.name} 配置下载与工具访问网络。`)}
            >
              <div className="route-summary">
                <span>
                  {t("电脑下载")}
                  <b>
                    {current.proxy
                      ? t(`电脑代理 · 127.0.0.1:${current.proxy_port}`)
                      : t("直连")}
                  </b>
                </span>
                <span>
                  Codex
                  <b>
                    {(current.codex_proxy ?? current.proxy)
                      ? t("电脑代理")
                      : t("板卡直连")}
                  </b>
                </span>
                <span>
                  Harness
                  <b>
                    {(current.harness_proxy ?? current.proxy)
                      ? t("电脑代理")
                      : t("板卡直连")}
                  </b>
                </span>
              </div>
              <div className="buttons">
                <button disabled={busy} onClick={onEdit}>
                  {t("编辑网络设置")}
                </button>
                <button disabled={busy} onClick={() => void run("proxy_start")}>
                  {t("连接代理")}
                </button>
                <button disabled={busy} onClick={() => void run("disconnect")}>
                  {t("断开本地连接")}
                </button>
              </div>
            </SettingsField>
            <p className="settings-note">
              {t(
                "电脑代理通过 SSH 反向转发供板卡使用。修改路由前，请先断开当前环境的代理与网页连接。",
              )}
            </p>
          </>
        )}
        {tab === "advanced" && (
          <>
            <NetworkSettings />
            <SettingsField
              title={t("SSH 与工作目录")}
              description={t(
                "连接配置按环境保存；编辑操作不会修改板卡上的工程文件。",
              )}
            >
              <dl className="settings-details">
                <dt>{t("远程设备")}</dt>
                <dd>
                  {current.user}@{current.host}:{current.port}
                </dd>
                <dt>{t("工程目录")}</dt>
                <dd>{current.project}</dd>
                <dt>{t("SSH 身份")}</dt>
                <dd>{current.identity || t("系统默认身份")}</dd>
                <dt>{t("退出策略")}</dt>
                <dd>
                  {current.harness_background
                    ? t("保留 Harness 后台服务")
                    : t("退出时停止 Harness")}
                </dd>
              </dl>
              <button disabled={busy} onClick={onEdit}>
                {t("编辑环境配置")}
              </button>
            </SettingsField>
            <SettingsField
              title={t("安装与维护")}
              description={t("查看设备状态、安装工具或维护远程编辑器。")}
            >
              <div className="buttons">
                <button disabled={busy} onClick={() => void run("diagnose")}>
                  {t("检查设备")}
                </button>
                <button disabled={busy} onClick={() => void run("versions")}>
                  {t("查询工具版本")}
                </button>
              </div>
            </SettingsField>
          </>
        )}
        {tab === "about" && (
          <>
            <SettingsField
              title="Edge Switch"
              description={t("面向 Linux 板卡的远程 AI 开发工作台。")}
            >
              <p className="about-version">v{data.version}</p>
              <p className="settings-note">
                {t(
                  "通过 SSH 安装与启动开发工具，配置代理网络，管理和切换模型 API 供应商。",
                )}
              </p>
              <div className="buttons">
                <button
                  className="primary"
                  disabled={checking}
                  onClick={() => void check()}
                >
                  {checking ? t("正在检查…") : t("检查更新")}
                </button>
                <button onClick={() => void command("open_release_page")}>
                  {t("打开版本发布页")}
                </button>
              </div>
              {update && (
                <div className="update-result" role="status">
                  <b>{update.message}</b>
                  <p>
                    {update.available
                      ? t(`最新版本：v${update.version}`)
                      : t(`当前版本：v${data.version}`)}
                  </p>
                </div>
              )}
              {updateError && (
                <p className="form-error" role="alert">
                  {t(updateError)}
                </p>
              )}
              <p className="settings-note">
                {t(
                  "版本检查来自 GitHub Releases；下载与安装由你在发布页确认。",
                )}
              </p>
            </SettingsField>
          </>
        )}
      </div>
    </section>
  );
}
function BehaviorSwitch({
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <label className="behavior-switch">
      <span>
        <b>{t(title)}</b>
        <small>{t(description)}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={t(title)}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <i aria-hidden="true" />
    </label>
  );
}
function SettingsField({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="settings-field">
      <h3>{t(title)}</h3>
      <p>{t(description)}</p>
      {children}
    </section>
  );
}
