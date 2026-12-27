import { useTranslation } from "react-i18next";
import { APP_LANGUAGES, resolveAppLanguage } from "@/i18n/languages";
import { ChevronDown, Globe2 } from "lucide-react";

export function LanguageSwitch() {
  const { i18n, t } = useTranslation();
  const selected = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  return (
    <label className="language-switch">
      <Globe2 aria-hidden size={16} />
      <span>{selected.nativeName}</span>
      <ChevronDown aria-hidden size={14} />
      <select
        aria-label={t("common.language")}
        value={selected.code}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
      >
        {APP_LANGUAGES.map(({ code, nativeName }) => (
          <option key={code} value={code} lang={code}>
            {nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}
