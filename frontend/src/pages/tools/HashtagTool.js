import { useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { HASHTAGS_ABOVE_TITLE, YOUTUBE_HASHTAG_LIMIT, beatHashtags } from "@/lib/seoTools";
import { useI18n } from "@/lib/i18n";
import { ExampleNote, Field, copyText } from "@/pages/tools/toolKit";

// 3 to 5 description hashtags for a beat, picked the way the app's description builder picks them.
const HashtagTool = ({ page }) => {
  const { t } = useI18n();
  const example = page.example || {};
  const [artists, setArtists] = useState("");
  const [style, setStyle] = useState("");
  const [existing, setExisting] = useState("");

  const isExample = !artists.trim() && !style.trim();
  const result = useMemo(
    () => beatHashtags({ ...(isExample ? example : { artists, style }), existing }),
    [isExample, example, artists, style, existing]
  );

  return (
    <>
      <form id="tool" className="ftg-form ftl-form" onSubmit={(e) => e.preventDefault()}>
        <div className="ftl-grid">
          <Field id="hsh-artist" label={t("tools.artist")} hint={t("tools.collabHint")}>
            <Input id="hsh-artist" value={artists} onChange={(e) => setArtists(e.target.value)} placeholder={example.artists} maxLength={80} />
          </Field>
          <Field id="hsh-style" label={t("tools.moodStyleOptional")}>
            <Input id="hsh-style" value={style} onChange={(e) => setStyle(e.target.value)} placeholder={example.style} maxLength={40} />
          </Field>
          <Field id="hsh-existing" label={t("tools.yourDescriptionOptional")} hint={t("tools.hashtagPasteHint")} wide>
            <Textarea id="hsh-existing" value={existing} onChange={(e) => setExisting(e.target.value)} rows={3} maxLength={5000} />
          </Field>
        </div>
      </form>

      <section className="ftg-result" aria-live="polite">
        <div className="ftg-result-head">
          <h2 className="policy-title">{t("tools.hashtagsToCopy")}</h2>
          <span className="smb-mono smb-t3 text-xs">{t("tools.hashtagCount", { count: result.hashtags.length })}</span>
        </div>
        <ul className="ftg-tags">
          {result.hashtags.map((tag, i) => (
            <li key={tag} className={i < HASHTAGS_ABOVE_TITLE ? "ftl-lead" : undefined}>{tag}</li>
          ))}
        </ul>
        <p className="ftl-hint">
          {t("tools.hashtagsLead", { count: HASHTAGS_ABOVE_TITLE })}
        </p>
        {existing.trim() ? (
          <p className={`ftl-hint ${result.over ? "smb-warn" : ""}`}>
            {t("tools.hashtagsAlready", { already: result.already, total: result.total })}
            {result.over ? ` ${t("tools.hashtagsOver", { limit: YOUTUBE_HASHTAG_LIMIT })}` : ""}
          </p>
        ) : null}
        <Button type="button" className="smb-btn smb-btn--sec" onClick={() => copyText(result.hashtags.join(" "), t("tools.hashtagsCopied"))}>
          <Copy className="h-4 w-4" aria-hidden="true" /> {t("tools.copyHashtags")}
        </Button>
        <ExampleNote show={isExample} />
      </section>
    </>
  );
};

export default HashtagTool;
