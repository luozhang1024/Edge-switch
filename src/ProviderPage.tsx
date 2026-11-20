import { t } from "./i18n";
import React, { useEffect, useRef } from "react";
import { detectProvider } from "./catalog";
import { Service, ToolId } from "./types";
import { cliPresets } from "./providerConfig";
import { ProviderIconUpload } from "./ProviderIconUpload";

export function ProviderPage({
  tool,
  service,
  icon,
  editing,
  close,
  onSelect,
  onIcon,
  children,
}: {
  tool: ToolId;
  service?: Service;
  icon?: string;
  editing?: boolean;
  close: () => void;
  onSelect: (service: Service) => void;
  onIcon: (icon: string) => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = editing ? "编辑卡密" : "添加卡密";
  useEffect(() => {
    const node = dialog.current!;
    const trigger = document.activeElement as HTMLElement | null;
    if (node.showModal) node.showModal();
    else node.setAttribute("open", "");
    return () => {
      node.close?.();
      queueMicrotask(() => {
        if (trigger?.isConnected) trigger.focus();
      });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="provider-page"
      aria-label={t(title)}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header className="provider-page-header">
        <button
          type="button"
          aria-label={t("返回")}
          title={t("返回供应商列表")}
          onClick={close}
        >
          ←
        </button>
        <h2>{t(title)}</h2>
      </header>
      <div className="provider-page-body">
        <section className="provider-form-panel">
          <div className="preset-chips" aria-label={t("配置方式")}>
            {cliPresets(tool).map((preset) => (
              <button
                type="button"
                key={preset.id}
                aria-pressed={(service?.preset || "custom") === preset.id}
                onClick={() => onSelect({ ...preset.entry, preset: preset.id })}
              >
                {t(preset.name)}
              </button>
            ))}
          </div>
          <ProviderIconUpload
            icon={icon}
            fallback={service ? detectProvider(service).icon : undefined}
            onChange={onIcon}
          />
          {children}
        </section>
      </div>
    </dialog>
  );
}
