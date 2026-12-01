import React, { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useI18n, t as tNow } from "@/lib/i18n";

// The detail the app shows for a tag run: how full YouTube's tag limit is, every tag ranked best
// to worst, and why one tag got its score (mobile/src/components/editors.tsx).

// YouTube rejects tag lists longer than this. It joins tags with commas and wraps a tag that has a
// space in quotes, which count too (the server counts the same way).
export const TAG_CHAR_LIMIT = 500;
const tagCost = (tag) => tag.length + (tag.includes(" ") ? 2 : 0);
export const tagChars = (tags) => (tags.length ? tags.reduce((n, t) => n + tagCost(t), 0) + tags.length - 1 : 0);

// Translation keys (workflow namespace); looked up at render so a language switch shows at once.
const DEMAND = { high: "workflow.demandHigh", medium: "workflow.demandMedium", low: "workflow.demandLow" };
const COMPETITION = { low: "workflow.competitionLow", medium: "workflow.competitionMedium", high: "workflow.competitionHigh" };
const LEVEL_WORD = { high: "workflow.levelHigh", medium: "workflow.levelMedium", low: "workflow.levelLow" };
const LEGEND = { high: "workflow.legendHigh", medium: "workflow.legendMedium", low: "workflow.legendLow" };

const recordText = (entry, t) => {
  const n = entry?.signals?.record_videos || 0;
  if (entry?.signals?.record === "proven") return t("workflow.recordProven", { count: n });
  if (entry?.signals?.record === "weak") return t("workflow.recordWeak", { count: n });
  return "";
};
const levelsText = (entry, t) => {
  const demand = DEMAND[entry?.signals?.demand];
  const competition = COMPETITION[entry?.signals?.competition];
  return [demand && t(demand), competition && t(competition), recordText(entry, t)].filter(Boolean).join(" · ");
};
export const verdictFor = (score, t = tNow) =>
  t(score >= 80 ? "workflow.verdictStrong" : score >= 60 ? "workflow.verdictGood" : score >= 40 ? "workflow.verdictOkay" : "workflow.verdictWeak");

/** How much of YouTube's 500 characters the tags use. */
export const TagLimitMeter = ({ tags }) => {
  const { t } = useI18n();
  const chars = tagChars(tags);
  const over = chars > TAG_CHAR_LIMIT;
  return (
    <div className="smb-meter" data-testid="tag-limit-meter">
      <div className="smb-meter-row">
        <span className={over ? "smb-warn" : "smb-meter-label"}>{over ? t("workflow.overTagLimit") : t("workflow.tagLimit")}</span>
        <span className={`smb-meter-value ${over ? "smb-warn" : ""}`}>
          {chars} / {TAG_CHAR_LIMIT}
        </span>
      </div>
      <span className="smb-bar">
        <span className={`smb-bar-fill ${over ? "smb-bar-fill--warn" : ""}`} style={{ width: `${Math.min(100, (chars / TAG_CHAR_LIMIT) * 100)}%` }} />
      </span>
    </div>
  );
};

/** Tags or Ranking, as a small segmented control. */
export const TagViewToggle = ({ value, onChange }) => {
  const { t } = useI18n();
  return (
    <div className="pro-seg" role="tablist" aria-label={t("workflow.tagsOrRanking")}>
      {[
        ["tags", t("workflow.viewTags")],
        ["ranking", t("workflow.viewRanking")],
      ].map(([id, label]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} className={value === id ? "is-active" : ""} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
};

/** How many of the tags have high, some and low search demand. */
export const DemandLegend = ({ tags, scoreFor }) => {
  const { t } = useI18n();
  const counts = ["high", "medium", "low"].map((level) => [level, tags.filter((tag) => scoreFor(tag)?.signals?.demand === level).length]).filter(([, n]) => n > 0);
  if (!counts.length) return null;
  return (
    <div className="tag-legend">
      {counts.map(([level, n]) => (
        <span key={level}>
          <i className={`tag-dot tag-dot--${level}`} /> {t(LEGEND[level], { count: n })}
        </span>
      ))}
      <span>{t("workflow.clickTagWhy")}</span>
    </div>
  );
};

const RANK_VISIBLE = 10;

/** Every tag best to worst: rank, score bar and what the score is made of. */
export const TagRanking = ({ tags, scoreFor, onOpen }) => {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const rows = tags.map((tag) => ({ tag, entry: scoreFor(tag) })).sort((a, b) => (b.entry?.score ?? -1) - (a.entry?.score ?? -1));
  const more = rows.length > RANK_VISIBLE;
  return (
    <div className="space-y-2" data-testid="tag-ranking">
      {more ? (
        <p className="smb-t3 text-xs">
          {all ? t("workflow.rankAllShown", { count: rows.length }) : t("workflow.rankTopShown", { count: rows.length, top: RANK_VISIBLE })}
        </p>
      ) : null}
      <div className="tag-rank">
        {(all ? rows : rows.slice(0, RANK_VISIBLE)).map(({ tag, entry }, i) => (
          <button key={tag} type="button" className="tag-rank-row" onClick={() => entry && onOpen(entry, i + 1)} disabled={!entry}>
            <span className="smb-mono smb-t2 tag-rank-num">{entry?.score ? i + 1 : "–"}</span>
            <span className="min-w-0 flex-1 space-y-1">
              <span className="smb-meter-row">
                <span className="smb-mono truncate">{tag}</span>
                <span className="smb-mono">{entry?.score || "–"}</span>
              </span>
              {entry?.score ? (
                <span className="smb-bar">
                  <span className={`smb-bar-fill ${entry.signals?.demand === "high" ? "smb-bar-fill--acc" : ""}`} style={{ width: `${entry.score}%` }} />
                </span>
              ) : null}
              <span className="smb-t3 text-xs block truncate">{entry ? levelsText(entry, t) || entry.reason || t("workflow.scoredOnRelevance") : t("workflow.notScoredYet")}</span>
            </span>
          </button>
        ))}
      </div>
      {more ? (
        <Button type="button" variant="ghost" size="sm" onClick={() => setAll((v) => !v)} className="w-full">
          {all ? t("workflow.showTop", { count: RANK_VISIBLE }) : t("workflow.showAll", { count: rows.length })}
        </Button>
      ) : null}
    </div>
  );
};

const Signal = ({ label, hint, value, good, bad }) => (
  <div className="tag-signal">
    <span className="min-w-0">
      <b>{label}</b>
      <span className="smb-t3 text-xs block">{hint}</span>
    </span>
    <span className={`smb-pill ${good ? "smb-pill--ok" : bad ? "smb-pill--bad" : ""}`}>{value}</span>
  </div>
);

/** One tag's score, what it is made of, and why. */
export const TagDetailDialog = ({ detail, onClose, onCopy, onRemove }) => {
  const { t } = useI18n();
  const entry = detail?.entry;
  const demand = entry?.signals?.demand;
  const competition = entry?.signals?.competition;
  const breakdown = entry?.breakdown || {};
  const strong = (entry?.score || 0) >= 60;
  return (
    <Dialog open={!!entry} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="smb-sheet max-w-md">
        {entry ? (
          <>
            <DialogHeader>
              <DialogDescription className="smb-eyebrow">{detail.rank ? t("workflow.rankInRun", { rank: detail.rank }) : t("workflow.tagLabel")}</DialogDescription>
              <DialogTitle className="smb-mono text-xl break-words">{entry.tag}</DialogTitle>
            </DialogHeader>

            <div className="flex items-center gap-4">
              <span className={`tag-score ${strong ? "smb-acc" : ""}`}>{entry.score}</span>
              <div className="flex-1 space-y-2">
                <div className="smb-meter-row">
                  <b>{verdictFor(entry.score, t)}</b>
                  <span className="smb-mono smb-t3">/100</span>
                </div>
                <span className="smb-bar">
                  <span className={`smb-bar-fill ${strong ? "smb-bar-fill--acc" : ""}`} style={{ width: `${entry.score}%` }} />
                </span>
              </div>
            </div>

            <div className="tag-signals">
              <Signal
                label={t("workflow.searchDemand")}
                hint={t("workflow.searchDemandHint")}
                value={LEVEL_WORD[demand] ? t(LEVEL_WORD[demand]) : breakdown.demand != null ? String(breakdown.demand) : t("workflow.notMeasured")}
                good={demand === "high"}
                bad={demand === "low"}
              />
              <Signal
                label={t("workflow.competition")}
                hint={t("workflow.competitionHint")}
                value={LEVEL_WORD[competition] ? t(LEVEL_WORD[competition]) : breakdown.competition != null ? String(breakdown.competition) : t("workflow.notMeasured")}
                good={competition === "low"}
                bad={competition === "high"}
              />
              <Signal
                label={t("workflow.onRealUploads")}
                hint={t("workflow.onRealUploadsHint")}
                value={recordText(entry, t) || t("workflow.notEnoughUploads")}
                good={entry.signals?.record === "proven"}
                bad={entry.signals?.record === "weak"}
              />
            </div>

            {entry.reason ? (
              <div className="space-y-1">
                <p className="smb-eyebrow">{t("workflow.whyThisScore")}</p>
                <p className="smb-t2 text-sm">{entry.reason}</p>
              </div>
            ) : null}

            <div className="smb-row-2">
              <Button type="button" className="smb-btn smb-btn--sec" onClick={() => onCopy(entry.tag)}>
                {t("workflow.copyTag")}
              </Button>
              <Button type="button" className="smb-btn smb-btn--sec" onClick={() => onRemove(entry.tag)}>
                {t("workflow.removeTag")}
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};
