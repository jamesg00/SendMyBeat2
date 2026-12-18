import React from "react";
import { Globe } from "lucide-react";
import { LANGUAGES, useI18n } from "@/lib/i18n";

// A small native select so it works the same on phones, keyboards and screen readers.
// `variant="compact"` is the smaller one for headers and footers. It also carries the language
// code ("EN") in a span that a page can show in place of the full name where space is tight
// (the landing nav on phones does): the select then sits invisibly over it, so tapping still
// opens the phone's own language list.
const LanguagePicker = ({ variant = "full", className = "" }) => {
  const { lang, setLang, t } = useI18n();
  const compact = variant === "compact";
  return (
    <label className={`smb-lang-picker ${compact ? "smb-lang-picker--compact" : ""} ${className}`.trim()}>
      <Globe className="smb-lang-icon" aria-hidden="true" />
      <span className="sr-only">{t("common.chooseLanguage")}</span>
      {compact ? (
        <span className="smb-lang-code" aria-hidden="true">
          {lang.toUpperCase()}
        </span>
      ) : null}
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value)}
        aria-label={t("common.chooseLanguage")}
        data-testid="language-picker"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
};

export default LanguagePicker;
