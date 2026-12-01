import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { withYear } from "@/lib/seoModel";
import { TAG_MAX_LENGTH, YOUTUBE_TAG_LIMIT, analyzeTags, parseTags, trimToFit } from "@/lib/seoTools";
import { useI18n } from "@/lib/i18n";
import { ExampleNote, Field, copyText } from "@/pages/tools/toolKit";

const YEAR = new Date().getFullYear();

// Counts tags the way YouTube does against its 500-character limit, and trims a list to fit.
const TagCounterTool = ({ page }) => {
  const { t } = useI18n();
  const exampleTags = withYear((page.example || {}).tags || "", YEAR);
  const [text, setText] = useState("");

  const isExample = !text.trim();
  const source = isExample ? exampleTags : text;
  const report = useMemo(() => analyzeTags(source), [source]);
  const cleaned = useMemo(() => trimToFit(parseTags(source), Infinity).kept, [source]);
  const pct = Math.min(100, (report.chars / YOUTUBE_TAG_LIMIT) * 100);

  const trim = () => {
    const { kept, dropped } = trimToFit(parseTags(source));
    setText(kept.join(", "));
    toast.success(
      dropped.length
        ? t(dropped.length === 1 ? "tools.removedOne" : "tools.removedOther", { count: dropped.length })
        : t("tools.alreadyFits")
    );
  };

  return (
    <>
      <form id="tool" className="ftg-form ftl-form" onSubmit={(e) => e.preventDefault()}>
        <Field id="cnt-tags" label={t("tools.yourTagsLabel")} wide>
          <Textarea id="cnt-tags" value={text} onChange={(e) => setText(e.target.value)} placeholder={exampleTags} rows={5} />
        </Field>
      </form>

      <section className="ftg-result" aria-live="polite">
        <div className="smb-meter">
          <div className="smb-meter-row">
            <span className={report.over ? "smb-warn" : "smb-meter-label"}>
              {report.over
                ? t("tools.overLimitTrim")
                : t(report.count === 1 ? "tools.tagCountOne" : "tools.tagCountOther", { count: report.count })}
            </span>
            <span className={`smb-meter-value ${report.over ? "smb-warn" : ""}`}>
              {t("tools.charsOfLimit", { count: report.chars, limit: YOUTUBE_TAG_LIMIT })}
            </span>
          </div>
          <span className="smb-bar">
            <span className={`smb-bar-fill ${report.over ? "smb-bar-fill--warn" : ""}`} style={{ width: `${pct}%` }} />
          </span>
        </div>

        {report.duplicates.length ? (
          <p className="ftl-hint smb-warn">
            {t(report.duplicates.length === 1 ? "tools.repeatsOne" : "tools.repeatsOther", {
              count: report.duplicates.length,
              list: report.duplicates.join(", "),
            })}
          </p>
        ) : null}
        {report.tooLong.length ? (
          <p className="ftl-hint smb-warn">
            {t(report.tooLong.length === 1 ? "tools.tooLongOne" : "tools.tooLongOther", { count: report.tooLong.length, max: TAG_MAX_LENGTH })}
          </p>
        ) : null}
        {report.hadAngleBrackets ? <p className="ftl-hint">{t("tools.angleBrackets")}</p> : null}

        {report.rows.length ? (
          <ul className="ftl-rows ftl-rows--tight">
            {report.rows.map((row, i) => (
              <li key={`${row.tag}-${i}`} className="ftl-row">
                <span className="ftl-row-text">{row.tag}</span>
                <span className={`ftl-row-meta smb-mono ${row.duplicate || row.tooLong ? "smb-warn" : ""}`}>
                  {row.duplicate ? `${t("tools.rowRepeat")} · ` : ""}
                  {row.tooLong ? `${t("tools.rowTooLong")} · ` : ""}
                  {t(row.cost === 1 ? "tools.charsOne" : "tools.charsOther", { count: row.cost })}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ftl-hint">{t("tools.pasteToCount")}</p>
        )}

        <div className="flex flex-wrap gap-3">
          <Button type="button" className="smb-btn smb-btn--pri" onClick={trim} disabled={!report.rows.length}>
            <Wand2 className="h-4 w-4" aria-hidden="true" /> {t("tools.trimToFit")}
          </Button>
          <Button
            type="button"
            className="smb-btn smb-btn--sec"
            onClick={() => copyText(cleaned.join(", "), t("tools.tagsCopied"))}
            disabled={!cleaned.length}
          >
            <Copy className="h-4 w-4" aria-hidden="true" /> {t("tools.copyCleaned")}
          </Button>
        </div>
        <p className="ftl-hint">{t("tools.cleanedHint", { limit: YOUTUBE_TAG_LIMIT })}</p>
        <ExampleNote show={isExample} />
      </section>
    </>
  );
};

export default TagCounterTool;
