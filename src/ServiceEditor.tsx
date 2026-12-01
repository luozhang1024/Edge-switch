import { t } from "./i18n";
import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Service } from "./types";
import { ActionIcon } from "./ActionIcon";
import { cardArt } from "./cardArt";
import { configPreview } from "./providerConfig";

export function ServiceEditor({
  service,
  original,
  profileId,
  saved,
  busy,
  onChange,
  onSave,
  close,
}: {
  service: Service;
  original?: Service;
  profileId: string;
  saved: boolean;
  busy: boolean;
  onChange: (entry: Service) => void;
  onSave: (key: string | null, remember: boolean) => Promise<boolean>;
  close: () => void;
}) {
  const isCard = service.credential_type === "card";

  const [key, setKey] = useState("");
  const [visible, setVisible] = useState(false);
  const [remember, setRemember] = useState(original ? saved : true);
  const [loadingKey, setLoadingKey] = useState(!!original);
  const [error, setError] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [fetching, setFetching] = useState(false);
  const revision = useRef(0);
  const queryRevision = useRef(0);
  const previous = useRef({
    url: service.base_url,
    preset: service.preset,
    scope: service.scope,
  });
  useEffect(() => {
    let cancelled = false;
    const before = revision.current;
    if (!original) {
      setLoadingKey(false);
      return;
    }
    invoke<string>("get_service_key", { profileId, serviceId: original.id })
      .then((value) => {
        if (!cancelled && revision.current === before) setKey(value || "");
      })
      .catch(() => {
        if (!cancelled)
          setError("读取已有密钥失败，可重新填写；留空仍保留已有值。");
      })
      .finally(() => {
        if (!cancelled) setLoadingKey(false);
      });
    return () => {
      cancelled = true;
      queryRevision.current++;
    };
  }, [profileId, service.id]);
  useEffect(() => {
    const before = previous.current;
    if (
      (!isCard && before.url !== service.base_url) ||
      before.preset !== service.preset ||
      before.scope !== service.scope
    ) {
      revision.current++;
      queryRevision.current++;
      setKey("");
      setVisible(false);
      setModels([]);
      setFetching(false);
      setError("");
    }
    previous.current = {
      url: service.base_url,
      preset: service.preset,
      scope: service.scope,
    };
  }, [service.base_url, service.preset, service.scope]);
  const parseRevision = useRef(0);
  async function updateCredential(value: string) {
    setKey(value);
    if (!isCard) return;
    const request = ++parseRevision.current;
    setParsing(true);
    try {
      const metadata = await invoke<Partial<Service>>("parse_access_card", {
        card: value,
      });
      if (request === parseRevision.current) {
        onChange({ ...service, ...metadata });
        setError("");
        setCardValid(true);
      }
    } catch (error) {
      if (request === parseRevision.current) {
        onChange({
          ...service,
          name: "",
          base_url: "",
          card_provider: "",
          card_format: "",
          card_quota: "",
          card_group: "",
          card_website: "",
        });
        setCardValid(false);
        setError(value.trim() ? String(error) : "");
      }
    } finally {
      if (request === parseRevision.current) setParsing(false);
    }
  }
  const [parsing, setParsing] = useState(false);
  const [cardValid, setCardValid] = useState(!!original);
  useEffect(
    () => () => {
      parseRevision.current++;
    },
    [service.id, service.preset],
  );
  async function fetchModels() {
    const request = ++queryRevision.current;
    setFetching(true);
    setError("");
    setModels([]);
    try {
      const list = await invoke<string[]>("fetch_models", {
        profileId,
        serviceId: original?.id || null,
        baseUrl: service.base_url,
        protocol:
          isCard || service.scope === "universal" ? "chat" : service.protocol,
        key: key || null,
        credentialType: service.credential_type || "key",
        cardProvider: service.card_provider || null,
      });
      if (queryRevision.current === request) setModels(list);
    } catch (e) {
      if (queryRevision.current === request) setError(String(e));
    } finally {
      if (queryRevision.current === request) setFetching(false);
    }
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (isCard && (parsing || !cardValid)) return;
        if (await onSave(key || null, remember)) close();
        else
          setError(
            "保存未完成：此卡密可能已添加，请选择已有卡片；否则请检查卡密或 Key、请求地址和模型名称。",
          );
      }}
    >
      <div className="form">
        {!isCard && (
          <>
            <label>
              {t("服务名称")}
              <input
                required
                value={service.name}
                onChange={(e) => onChange({ ...service, name: e.target.value })}
              />
            </label>
            {
              <label>
                {t("请求地址")}
                <input
                  required
                  type="url"
                  value={service.base_url}
                  onChange={(e) =>
                    onChange({ ...service, base_url: e.target.value })
                  }
                />
              </label>
            }
          </>
        )}
        {isCard && (
          <section className="wide card-summary" aria-label={t("卡密信息")}>
            <strong>
              {service.card_format === "structured"
                ? t(service.name)
                : t("输入卡密后自动识别网站、分组与额度")}
            </strong>
            {service.card_format === "structured" && (
              <>
                <span>
                  {t("卡密额度")}：{service.card_quota}
                </span>
              </>
            )}
          </section>
        )}
        <div className="wide model-field">
          <div className="field-heading">
            <label htmlFor="model-name">{t("模型名称")}</label>
            <button
              type="button"
              className="text-button"
              disabled={fetching || loadingKey || !service.base_url}
              onClick={() => void fetchModels()}
            >
              {fetching ? t("正在获取…") : t("获取模型列表")}
            </button>
          </div>
          <input
            id="model-name"
            required
            value={service.model}
            placeholder={t("填写或选择供应商提供的模型名称")}
            onChange={(e) => onChange({ ...service, model: e.target.value })}
          />
          {models.length > 0 && (
            <select
              aria-label={t("选择模型")}
              value={models.includes(service.model) ? service.model : ""}
              onChange={(e) => onChange({ ...service, model: e.target.value })}
            >
              <option value="" disabled>
                {t("选择模型（")}
                {models.length}
                {t(" 个）")}
              </option>
              {models.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          )}
        </div>
        <div className="wide">
          <label htmlFor="api-key">{isCard ? t("卡密") : "Key"}</label>
          <div className="secret-field">
            <input
              id="api-key"
              type={visible ? "text" : "password"}
              autoComplete="off"
              value={key}
              disabled={loadingKey}
              placeholder={
                loadingKey
                  ? t("正在读取已保存密钥…")
                  : isCard
                    ? t("网站名称_分组名称_额度_镜像后的API密钥")
                    : t("填写 Key")
              }
              onChange={(e) => {
                revision.current++;
                queryRevision.current++;
                setModels([]);
                setFetching(false);
                updateCredential(e.target.value);
              }}
            />
            <button
              type="button"
              title={visible ? t("隐藏凭据") : t("显示凭据")}
              aria-label={visible ? t("隐藏凭据") : t("显示凭据")}
              onClick={() => setVisible(!visible)}
            >
              <ActionIcon name={visible ? "hidden" : "eye"} />
            </button>
          </div>
          <small className="provider-help">
            {isCard
              ? t(
                  "名称、网站和额度由卡密自动解析。点击眼睛查看卡密，粘贴新卡密后保存即可更新。",
                )
              : original
                ? t(
                    "已保存的密钥在此处遮罩显示；留空保留原密钥，更换请求地址需填写对应密钥。",
                  )
                : t("默认遮罩显示，点击眼睛查看明文。")}
          </small>
        </div>
        {isCard && (
          <fieldset className="wide card-art-picker">
            <legend>{t("卡片展示图")}</legend>
            {cardArt.map((src, index) => (
              <button
                type="button"
                key={src}
                aria-label={t("展示图") + ` ${index + 1}`}
                aria-pressed={(service.card_cover || 1) === index + 1}
                onClick={() => onChange({ ...service, card_cover: index + 1 })}
              >
                <img src={src} alt="" />
              </button>
            ))}
          </fieldset>
        )}
        <p className="wide provider-help">
          {t(
            "模型列表由本机查询，使用设置中的全局出站代理，与远程环境代理开关无关；也可手动填写模型名称后保存。",
          )}
        </p>
        <label className="check wide">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          {t("使用 Windows DPAPI 加密保存")}
        </label>
        {error && (
          <p className="wide form-error" role="alert">
            {t(error)}
          </p>
        )}
      </div>
      {!isCard && (
        <section className="config-previews" aria-label={t("生成配置预览")}>
          <p className="provider-help">
            {t("以下配置由表单自动生成；同步到远程设备后生效。")}
          </p>
          {configPreview(service, visible ? key : key ? "••••••••" : "").map(
            (config) => (
              <label key={config.name}>
                {config.name}
                <textarea
                  readOnly
                  spellCheck={false}
                  aria-label={config.name}
                  value={config.text}
                  rows={config.name.startsWith("config.toml") ? 11 : 4}
                />
              </label>
            ),
          )}
        </section>
      )}
      {service.tool === "codex" && !isCard && (
        <p className="provider-help" role="note">
          {t(
            "Codex 仅支持 Responses 接口；请使用该供应商提供的 Responses 兼容地址，普通 Chat Completions 地址不能直接使用。",
          )}
        </p>
      )}
      <div className="actions">
        <button type="button" onClick={close}>
          {t("取消")}
        </button>
        <button
          disabled={busy || loadingKey || (isCard && (parsing || !cardValid))}
          className="primary"
        >
          {t(isCard ? "保存卡密" : "保存服务")}
        </button>
      </div>
    </form>
  );
}
