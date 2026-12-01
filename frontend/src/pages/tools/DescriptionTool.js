import { useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DESCRIPTION_MAX_BYTES, beatDescription } from "@/lib/seoTools";
import { useI18n } from "@/lib/i18n";
import { ExampleNote, Field, ToggleField, copyText } from "@/pages/tools/toolKit";

const YEAR = new Date().getFullYear();
const TEXT_FIELDS = ["beatName", "artist", "style", "bpm", "musicKey", "buyLink", "producer", "email", "instagram"];
const EMPTY = Object.fromEntries(TEXT_FIELDS.map((k) => [k, ""]));

// A ready YouTube description, laid out the way the app's description builder lays it out.
const DescriptionTool = ({ page }) => {
  const { t } = useI18n();
  const example = page.example || {};
  const [values, setValues] = useState(EMPTY);
  const [free, setFree] = useState(false);
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const isExample = TEXT_FIELDS.every((k) => !values[k].trim());
  const result = useMemo(
    () => beatDescription({ ...(isExample ? example : values), free, year: YEAR }),
    [isExample, example, values, free]
  );

  const input = (k, label, props = {}) => (
    <Field id={`dsc-${k}`} label={label} wide={props.wide}>
      <Input id={`dsc-${k}`} value={values[k]} onChange={set(k)} placeholder={example[k] || props.placeholder} maxLength={props.maxLength || 80} inputMode={props.inputMode} />
    </Field>
  );

  return (
    <>
      <form id="tool" className="ftg-form ftl-form" onSubmit={(e) => e.preventDefault()}>
        <div className="ftl-grid">
          {input("beatName", t("tools.beatName"), { maxLength: 40 })}
          {input("artist", t("tools.typeBeatFor"), { maxLength: 60 })}
          {input("style", t("tools.moodStyle"), { maxLength: 40 })}
          {input("bpm", t("tools.bpm"), { maxLength: 5, inputMode: "numeric" })}
          {input("musicKey", t("tools.musicKey"), { maxLength: 20 })}
          {input("producer", t("tools.producerName"), { maxLength: 40 })}
          {input("buyLink", t("tools.buyLink"), { wide: true, maxLength: 300 })}
          {input("email", t("tools.contactEmail"), { maxLength: 120, placeholder: "you@example.com" })}
          {input("instagram", t("tools.instagram"), { maxLength: 120 })}
          <ToggleField
            id="dsc-free"
            label={t("tools.freeForProfit")}
            hint={t("tools.freeForProfitHint")}
            checked={free}
            onChange={setFree}
          />
        </div>
      </form>

      <section className="ftg-result" aria-live="polite">
        <div className="ftg-result-head">
          <h2 className="policy-title">{t("tools.yourDescription")}</h2>
          <span className={`smb-mono text-xs ${result.bytes > DESCRIPTION_MAX_BYTES ? "smb-warn" : "smb-t3"}`}>
            {t("tools.descMeta", { bytes: result.bytes, limit: DESCRIPTION_MAX_BYTES, count: result.hashtags.length })}
          </span>
        </div>
        <pre className="ftl-pre">{result.content}</pre>
        {result.warnings.map((w) => (
          <p key={w} className="ftl-hint smb-warn">{w}</p>
        ))}
        <Button type="button" className="smb-btn smb-btn--sec" onClick={() => copyText(result.content, t("tools.descriptionCopied"))}>
          <Copy className="h-4 w-4" aria-hidden="true" /> {t("tools.copyDescription")}
        </Button>
        <ExampleNote show={isExample} />
      </section>
    </>
  );
};

export default DescriptionTool;
