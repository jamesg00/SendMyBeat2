import React from "react";
import { act, render, screen } from "@testing-library/react";
import { LanguageProvider, translate, useI18n, LANGUAGE_CODES } from "@/lib/i18n";
import { LOADED } from "@/locales";
import en from "@/locales/en";
import es from "@/locales/es";
import pt from "@/locales/pt";
import fr from "@/locales/fr";
import de from "@/locales/de";
import hi from "@/locales/hi";
import ko from "@/locales/ko";
import ja from "@/locales/ja";

// Every language, loaded up front here (the site loads them on demand).
const ALL = { en, es, pt, fr, de, hi, ko, ja };
Object.assign(LOADED, ALL);

describe("translate", () => {
  it("uses the language, falls back to English, then to the key", () => {
    expect(translate("es", "common.language")).toBe("Idioma");
    expect(translate("ko", "common.nope")).toBe("common.nope");
    expect(translate("xx", "common.language")).toBe("Language");
  });

  it("fills placeholders and leaves unknown ones", () => {
    en.common.__test = "{count} runs, {who}";
    expect(translate("ja", "common.__test", { count: 3 })).toBe("3 runs, {who}");
    delete en.common.__test;
  });
});

describe("dictionaries", () => {
  it("every language has the same keys as English in every namespace", () => {
    const problems = [];
    for (const code of LANGUAGE_CODES) {
      expect(Object.keys(ALL[code]).sort()).toEqual(Object.keys(en).sort());
    }
    for (const ns of Object.keys(en)) {
      const enKeys = Object.keys(en[ns]);
      for (const code of LANGUAGE_CODES) {
        const keys = new Set(Object.keys(ALL[code][ns] || {}));
        const missing = enKeys.filter((k) => !keys.has(k));
        const extra = [...keys].filter((k) => !(k in en[ns]));
        if (missing.length) problems.push(`${ns}.${code} missing ${missing.join(", ")}`);
        if (extra.length) problems.push(`${ns}.${code} extra ${extra.join(", ")}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("translations keep the same placeholders as English", () => {
    const problems = [];
    const holes = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(",");
    for (const ns of Object.keys(en)) {
      for (const [k, v] of Object.entries(en[ns])) {
        for (const code of LANGUAGE_CODES) {
          const tr = ALL[code][ns]?.[k];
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

describe("code uses only keys that exist", () => {
  it("every literal t(\"ns.key\") in src has an English line", () => {
    const fs = require("fs");
    const path = require("path");
    const root = path.resolve(__dirname, "../../..");
    const walk = (d) =>
      fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
        if (e.name === "locales" || e.name === "__tests__" || e.name === "node_modules") return [];
        const p = path.join(d, e.name);
        return e.isDirectory() ? walk(p) : /\.jsx?$/.test(e.name) ? [p] : [];
      });
    const missing = [];
    for (const file of walk(root)) {
      const src = fs.readFileSync(file, "utf8");
      for (const m of src.matchAll(/\b(?:t|translateNow|tNow)\(\s*["']([a-zA-Z]+)\.([A-Za-z0-9_]+)["']/g)) {
        if (!en[m[1]] || !(m[2] in en[m[1]])) missing.push(`${path.relative(root, file)}: ${m[1]}.${m[2]}`);
      }
    }
    expect(missing.filter((m) => !m.startsWith("lib/i18n/index.js"))).toEqual([]);
  });
});

const KoProbe = () => {
  const { t, setLang, lang } = useI18n();
  return (
    <button type="button" onClick={() => setLang("ko")}>
      {lang}:{t("common.language")}
    </button>
  );
};

describe("loading on demand", () => {
  it("loads a language the first time it's picked, then shows it", async () => {
    delete LOADED.ko;
    render(
      <LanguageProvider>
        <KoProbe />
      </LanguageProvider>,
    );
    act(() => screen.getByRole("button").click());
    expect(await screen.findByText("ko:언어")).toBeTruthy();
    expect(LOADED.ko).toBeTruthy();
  });
});
