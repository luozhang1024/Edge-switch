import { cardArt } from "./cardArt";
import { t } from "./i18n";

export function EnvironmentArtPicker({
  value = 1,
  onChange,
}: {
  value?: number;
  onChange: (value: number) => void;
}) {
  return (
    <fieldset className="card-art-picker environment-art-picker">
      <legend>{t("环境卡片展示图")}</legend>
      {cardArt.map((src, index) => (
        <button
          type="button"
          key={src}
          aria-label={`${t("环境展示图")} ${index + 1}`}
          aria-pressed={value === index + 1}
          onClick={() => onChange(index + 1)}
        >
          <img src={src} alt="" />
        </button>
      ))}
    </fieldset>
  );
}
