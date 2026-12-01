import React from "react";
import { act, render, screen } from "@testing-library/react";
import { LanguageProvider, translate, useI18n, LANGUAGE_CODES } from "@/lib/i18n";
import { DICTIONARIES } from "@/locales";

describe("translate", () => {
  it("uses the language, falls back to English, then to the key", () => {
    expect(translate("es", "common.language")).toBe("Idioma");
    expect(translate("ko", "common.nope")).toBe("common.nope");
    expect(translate("xx", "common.language")).toBe("Language");
  });

  it("fills placeholders and leaves unknown ones", () => {
    DICTIONARIES.common.en.__test = "{count} runs, {who}";
    expect(translate("ja", "common.__test", { count: 3 })).toBe("3 runs, {who}");
    delete DICTIONARIES.common.en.__test;
  });
});

describe("dictionaries", () => {
  it("every language has the same keys as English in every namespace", () => {
    const problems = [];
    for (const [ns, dict] of Object.entries(DICTIONARIES)) {
      const en = Object.keys(dict.en || {});
      for (const code of LANGUAGE_CODES) {
        const keys = new Set(Object.keys(dict[code] || {}));
        const missing = en.filter((k) => !keys.has(k));
        const extra = [...keys].filter((k) => !(k in dict.en));
        if (missing.length) problems.push(`${ns}.${code} missing ${missing.join(", ")}`);
        if (extra.length) problems.push(`${ns}.${code} extra ${extra.join(", ")}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("translations keep the same placeholders as English", () => {
    const problems = [];
    const holes = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(",");
    for (const [ns, dict] of Object.entries(DICTIONARIES)) {
      for (const [k, v] of Object.entries(dict.en || {})) {
        for (const code of LANGUAGE_CODES) {
          const tr = dict[code]?.[k];
          if (tr !== undefined && holes(tr) !== holes(v)) problems.push(`${ns}.${k} (${code})`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});

const Probe = () => {
  const { t, setLang, lang } = useI18n();
  return (
    <button type="button" onClick={() => setLang("de")}>
      {lang}:{t("common.language")}
    </button>
  );
};

describe("LanguageProvider", () => {
  it("switches language, remembers it and sets <html lang>", () => {
    localStorage.clear();
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>,
    );
    act(() => screen.getByRole("button").click());
    expect(screen.getByRole("button").textContent).toBe("de:Sprache");
    expect(localStorage.getItem("smb_lang")).toBe("de");
    expect(document.documentElement.lang).toBe("de");
  });
});
