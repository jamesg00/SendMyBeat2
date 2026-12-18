import React from "react";
import { Check } from "lucide-react";
import { useTheme } from "@/lib/ThemeContext";
import { useI18n } from "@/lib/i18n";

// Palette names stay as they are ("Console", "Mint"); only the plain words are translated.
const LABEL_KEYS = { auto: "settings.themeAuto", light: "settings.themeLight", graphite: "settings.themeDark" };

// Palette grid for Settings. Each swatch shows the palette's background, button and status colors.
const ThemePicker = () => {
  const { theme, setTheme, palettes } = useTheme();
  const { t } = useI18n();

  return (
    <div className="smb-theme-grid" role="radiogroup" aria-label={t("settings.theme")}>
      {palettes.map((palette) => {
        const selected = theme === palette.id;
        const [bg, fg, acc] = palette.swatch;
        return (
          <button
            key={palette.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`smb-theme-option ${selected ? "is-active" : ""}`}
            onClick={() => setTheme(palette.id)}
            data-testid={`theme-${palette.id}`}
          >
            <span
              className={`smb-theme-swatch ${palette.id === "auto" ? "smb-theme-swatch--auto" : ""}`}
              style={{ background: bg }}
              aria-hidden="true"
            >
              <i style={{ background: fg }} />
              <i style={{ background: acc }} />
            </span>
            <span className="smb-theme-name">{LABEL_KEYS[palette.id] ? t(LABEL_KEYS[palette.id]) : palette.label}</span>
            {selected ? <Check className="smb-theme-check" aria-hidden="true" /> : null}
          </button>
        );
      })}
    </div>
  );
};

export default ThemePicker;
