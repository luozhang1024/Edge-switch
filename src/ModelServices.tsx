import { t } from "./i18n";
import React, { useEffect, useState } from "react";
import { ActionIcon } from "./ActionIcon";
import { ScrollList } from "./ScrollList";
import { ordered, moveItem } from "./listOrder";
import { cliPresets } from "./providerConfig";
import addIcon from "../image/加.png";
import { Profile, Service, Snapshot, ToolId } from "./types";
import { detectProvider, protocolNames, tools } from "./catalog";
import { cardImage } from "./cardArt";
import "./access-cards.css";

type Props = {
  data: Snapshot;
  current: Profile;
  tool: ToolId;
  busy: boolean;
  onTool: (tool: ToolId) => void;
  onEdit: (service: Service) => void;
  command: (name: string, args?: Record<string, unknown>) => Promise<boolean>;
  run: (action: string, payload?: Record<string, unknown>) => Promise<void>;
  remove: (
    name: string,
    args: Record<string, unknown>,
    warning: string,
  ) => Promise<void>;
};
export function ModelServices({
  data,
  current,
  tool,
  busy,
  onTool,
  onEdit,
  command,
  run,
  remove,
}: Props) {
  const [dragged, setDragged] = useState<string | null>(null);
  const selected = tools.find((t) => t.id === tool)!;
  const visibleTools = tools.filter(
    (item) => current.tool_visibility?.[item.id] !== false,
  );
  useEffect(() => {
    if (current.tool_visibility?.[tool] === false && visibleTools[0])
      onTool(visibleTools[0].id);
  }, [current.id, current.tool_visibility, tool]);
  const activeId =
    tool === "codex" ? current.active_api : current.tool_services?.[tool];
  const services = (data.services[current.id] || []).filter(
    (s) =>
      tool !== "copilot" &&
      (s.scope === "universal" || (s.tool || "codex") === tool),
  );
  const rows = ordered(
    services,
    data.list_order?.services?.[current.id]?.[tool],
  );
  function dragProps(id: string) {
    return {
      draggable: !busy,
      onDragStart: (e: React.DragEvent) => {
        setDragged(id);
        e.dataTransfer.setData("text/plain", id);
        e.dataTransfer.effectAllowed = "move";
      },
      onDragOver: (e: React.DragEvent) => {
        if (dragged) e.preventDefault();
      },
      onDragEnd: () => setDragged(null),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        if (dragged)
          void command("reorder_items", {
            kind: "services",
            profileId: current.id,
            tool,
            ids: moveItem(
              rows.map((r) => r.id),
              dragged,
              id,
            ),
          });
        setDragged(null);
      },
    };
  }
  const active = services.find((s) => s.id === activeId);
  const currentTask = data.tasks
    .filter((t) => t.profile_id === current.id)
    .at(-1);
  async function activate(serviceId: string) {
    await command("activate_service", {
      profileId: current.id,
      serviceId,
      tool,
    });
  }
  if (!visibleTools.length)
    return (
      <section className="model-workspace">
        <h2>{t("模型服务")}</h2>
        <p>{t("尚未显示 AI 工具，请到工具安装中开启“在模型服务中显示”。")}</p>
      </section>
    );
  return (
    <section className="model-workspace">
      <div className="model-toolbar">
        <h2>{selected.name}</h2>
        <div
          className="tool-switcher"
          role="tablist"
          aria-label={t("板卡 AI 工具")}
        >
          {visibleTools.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tool === t.id}
              title={t.name}
              aria-label={t.name}
              onClick={() => onTool(t.id)}
            >
              <img src={t.icon} alt="" />
              <span className="sr-only">{t.name}</span>
            </button>
          ))}
        </div>
        <button
          className="add-service"
          aria-label={t("添加服务")}
          title={t("添加卡密")}
          disabled={busy || tool === "copilot"}
          onClick={() =>
            onEdit({
              ...cliPresets(tool)[0].entry,
              preset: "custom",
            })
          }
        >
          <img src={addIcon} alt="" />
          <span className="sr-only">{t("添加服务")}</span>
        </button>
      </div>
      <ScrollList className="service-list card-grid" label={t("卡密列表")}>
        {rows.map((s) => {
          const provider = detectProvider(s);
          const isActive =
            activeId === s.id &&
            !(tool === "codex" && current.codex_auth === "chatgpt");
          if (s.credential_type === "card")
            return (
              <article
                key={s.id}
                {...dragProps(s.id)}
                className={`access-card service-card ${isActive ? "selected" : ""}`}
              >
                <img
                  className="access-card-art"
                  src={cardImage(s.card_cover)}
                  alt=""
                />
                <button
                  className="access-card-select"
                  aria-label={`${t("选中卡密")} ${t(s.name)}`}
                  aria-pressed={isActive}
                  disabled={busy}
                  onClick={() => void activate(s.id)}
                >
                  <span className="card-check" aria-hidden="true">
                    {isActive ? "✓" : ""}
                  </span>
                  <span className="card-title">{t(s.name)}</span>
                  <span className="card-model">{s.model}</span>
                </button>
                <div className="card-bottom">
                  <div className="card-actions">
                    <button
                      title={t("更新 / 查看卡密")}
                      aria-label={`${t("更新 / 查看卡密")} ${t(s.name)}`}
                      disabled={busy}
                      onClick={() => onEdit({ ...s })}
                    >
                      <ActionIcon name="edit" />
                    </button>
                    <button
                      title={t("删除")}
                      aria-label={`${t("删除卡密")} ${t(s.name)}`}
                      disabled={busy}
                      onClick={() =>
                        void remove(
                          "delete_service",
                          { profileId: current.id, serviceId: s.id },
                          `删除卡密「${t(s.name)}」及其本地密钥？`,
                        )
                      }
                    >
                      <ActionIcon name="delete" />
                    </button>
                  </div>
                  <small className="card-quota">
                    {t("额度")} {s.card_quota ?? "—"}
                  </small>
                </div>
              </article>
            );
          return (
            <article
              key={s.id}
              {...dragProps(s.id)}
              className={`service-card ${isActive ? "selected" : ""}`}
            >
              <div className="provider-avatar">
                {s.icon || provider.icon ? (
                  <img src={s.icon || provider.icon} alt={provider.name} />
                ) : (
                  <span>{s.name.slice(0, 1).toUpperCase()}</span>
                )}
              </div>
              <div className="service-info">
                <b>{t(s.name)}</b>
                <span className="service-url" title={t(s.base_url)}>
                  {t(s.base_url)}
                </span>
                <small>
                  {s.model || t("未设置模型")} ·{" "}
                  {protocolNames[s.protocol] || s.protocol} ·{" "}
                  {data.saved_keys.includes(s.id)
                    ? t("已加密保存密钥")
                    : t("未持久保存密钥")}
                </small>
              </div>
              <div className="service-actions">
                <button
                  title={isActive ? t("使用中") : t("启用")}
                  aria-label={isActive ? t("使用中") : t("启用")}
                  className="primary activate-service"
                  disabled={busy || isActive}
                  onClick={() => void activate(s.id)}
                >
                  {isActive ? (
                    <span className="active-badge">{t("使用中")}</span>
                  ) : (
                    <ActionIcon name="activate" />
                  )}
                </button>
                <button
                  title={t("编辑")}
                  disabled={busy}
                  onClick={() =>
                    onEdit({
                      ...s,
                      tool: s.scope === "universal" ? s.tool : tool,
                    })
                  }
                >
                  <ActionIcon name="edit" />
                  <span className="sr-only">{t("编辑")}</span>
                </button>
                <button
                  title={t("复制")}
                  aria-label={t("复制")}
                  disabled={busy}
                  onClick={() =>
                    void command("duplicate_service", {
                      profileId: current.id,
                      serviceId: s.id,
                    })
                  }
                >
                  <ActionIcon name="copy" />
                </button>
                <button
                  title={t("测试")}
                  aria-label={t("测试")}
                  disabled={busy}
                  onClick={() =>
                    void run("api_test", {
                      tool,
                      service_id: s.id,
                      infer: false,
                    })
                  }
                >
                  <ActionIcon name="test" />
                </button>
                <button
                  className="danger-text"
                  title={t("删除")}
                  disabled={busy}
                  onClick={() =>
                    void remove(
                      "delete_service",
                      { profileId: current.id, serviceId: s.id },
                      `删除服务「${t(s.name)}」及其本地密钥？`,
                    )
                  }
                >
                  <ActionIcon name="delete" />
                  <span className="sr-only">{t("删除")}</span>
                </button>
              </div>
            </article>
          );
        })}
      </ScrollList>
      <details className="panel sync-panel">
        <summary>
          {t("验证与同步 ·")}
          {selected.name}
        </summary>
        <div>
          <h2>
            {t("验证与同步 ·")}
            {selected.name}
          </h2>
          <p>
            {t("当前：")}
            {active?.name || t("尚未选择服务")}
            {t("。保存和使用仅更新本地配置，同步后才写入板卡。")}
          </p>
        </div>
        <div className="buttons">
          <button
            disabled={busy || !active}
            onClick={() => void run("sync_api", { tool })}
          >
            {t(current.kind === "local" ? "同步到本机" : "同步到板卡")}
          </button>
          <button
            disabled={busy || !active}
            onClick={() =>
              void run("api_test", {
                tool,
                service_id: active?.id,
                infer: false,
              })
            }
          >
            {t("连通性检查")}
          </button>
          <button
            disabled={busy || !active}
            onClick={() =>
              void run("api_test", {
                tool,
                service_id: active?.id,
                infer: true,
              })
            }
          >
            {t("推理验证（消耗额度）")}
          </button>
          <button
            className="primary"
            disabled={busy || !active}
            onClick={() => void run(tool)}
          >
            {t("打开 ")}
            {selected.name}
          </button>
        </div>
        {currentTask && (
          <p className="last-result">
            {t("最近任务：")}
            {t(currentTask.label)} · {t(currentTask.state)}{" "}
            {t(currentTask.message)}
          </p>
        )}
      </details>
    </section>
  );
}
