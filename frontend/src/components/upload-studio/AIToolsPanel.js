import React from "react";
import { Wand2, Target, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import StudioSection from "@/components/upload-studio/StudioSection";
import { useI18n } from "@/lib/i18n";

const AIToolsPanel = ({
  showTools,
  setShowTools,
  analyzingBeat,
  handleAnalyzeBeat,
  canAnalyzeBeat,
  checkingThumbnail,
  handleThumbnailCheck,
  beatAnalysis,
  thumbnailCheckResult,
  onUpgrade,
  locked = false,
}) => {
  const { t } = useI18n();
  const actionButtonStyle = (accent) => ({
    color: accent,
    borderColor: `color-mix(in srgb, ${accent} 34%, var(--border-color))`,
    backgroundColor: "transparent",
  });

  return (
    <StudioSection
      icon={Wand2}
      tone="green"
      locked={locked}
      title={t("studio.aiChecks")}
      summary={t("studio.aiChecksSummary")}
      collapsible
      open={showTools}
      onToggle={setShowTools}
    >
      {showTools && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button
              variant="outline"
              onClick={canAnalyzeBeat ? handleAnalyzeBeat : onUpgrade}
              disabled={analyzingBeat}
              className="transition-colors hover:bg-secondary/70"
              style={actionButtonStyle("var(--accent-primary)")}
            >
              {analyzingBeat ? "..." : <><Target className="mr-2 h-4 w-4" />{canAnalyzeBeat ? t("studio.analyzeBeat") : t("studio.analyzeBeatPro")}</>}
            </Button>
            <Button
              variant="outline"
              onClick={handleThumbnailCheck}
              disabled={checkingThumbnail}
              className="transition-colors hover:bg-secondary/70"
              style={actionButtonStyle("var(--accent-secondary)")}
            >
              {checkingThumbnail ? "..." : <><Sparkles className="mr-2 h-4 w-4" /> {t("studio.checkThumb")}</>}
            </Button>
          </div>

          {!canAnalyzeBeat ? (
            <div className="rounded-md border border-border bg-secondary/20 p-3 text-xs text-muted-foreground">
              {t("studio.beatAnalysisPaidNote")}
            </div>
          ) : null}

          {beatAnalysis && (
            <div className="p-3 bg-secondary/50 rounded-md text-sm space-y-2">
              <div className="flex justify-between font-bold">
                <span>{t("studio.scoreOutOf100", { score: beatAnalysis.overall_score })}</span>
                <span>{beatAnalysis.predicted_performance}</span>
              </div>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                {beatAnalysis.channel_stage ? (
                  <div className="rounded border border-border bg-background/40 p-2">
                    <div className="font-semibold">{t("studio.channelStage")}</div>
                    <div className="text-muted-foreground">{beatAnalysis.channel_stage}</div>
                  </div>
                ) : null}
                {beatAnalysis.competition_level ? (
                  <div className="rounded border border-border bg-background/40 p-2">
                    <div className="font-semibold">{t("studio.competition")}</div>
                    <div className="text-muted-foreground">{beatAnalysis.competition_level}</div>
                  </div>
                ) : null}
                {beatAnalysis.packaging_priority ? (
                  <div className="rounded border border-border bg-background/40 p-2">
                    <div className="font-semibold">{t("studio.mainFix")}</div>
                    <div className="text-muted-foreground">{beatAnalysis.packaging_priority}</div>
                  </div>
                ) : null}
              </div>
              {beatAnalysis.title_diagnosis ? (
                <div className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{t("studio.titleDiagnosis")} </span>
                  {beatAnalysis.title_diagnosis}
                </div>
              ) : null}
              {beatAnalysis.channel_fit ? (
                <div className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{t("studio.channelFit")} </span>
                  {beatAnalysis.channel_fit}
                </div>
              ) : null}
              {beatAnalysis.small_channel_strategy ? (
                <div className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{t("studio.strategy")} </span>
                  {beatAnalysis.small_channel_strategy}
                </div>
              ) : null}
              {beatAnalysis.better_title_angles?.length > 0 ? (
                <div className="text-xs">
                  <div className="font-semibold">{t("studio.betterTitleAngles")}</div>
                  <ul className="list-disc pl-4 text-muted-foreground space-y-1">
                    {beatAnalysis.better_title_angles.slice(0, 3).map((angle, idx) => (
                      <li key={`angle-${idx}`}>{angle}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {beatAnalysis.tag_strategy ? (
                <div className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{t("studio.tagStrategy")} </span>
                  {beatAnalysis.tag_strategy}
                </div>
              ) : null}
              {beatAnalysis.suggestions?.length > 0 ? (
                <div className="text-xs">
                  <div className="font-semibold">{t("studio.bestNextMoves")}</div>
                  <ul className="list-disc pl-4 text-muted-foreground space-y-1">
                    {beatAnalysis.suggestions.slice(0, 3).map((suggestion, idx) => (
                      <li key={`beat-suggestion-${idx}`}>{suggestion}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
          {thumbnailCheckResult && (
            <div className="p-3 bg-secondary/50 rounded-md text-sm space-y-2">
              <div className="flex justify-between font-bold">
                <span>{t("studio.scoreOutOf100", { score: thumbnailCheckResult.score })}</span>
                <span>{thumbnailCheckResult.verdict}</span>
              </div>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                {thumbnailCheckResult.ctr_risk ? (
                  <div className="rounded border border-border bg-background/40 p-2">
                    <div className="font-semibold">{t("studio.ctrRisk")}</div>
                    <div className="text-muted-foreground">{thumbnailCheckResult.ctr_risk}</div>
                  </div>
                ) : null}
                {thumbnailCheckResult.packaging_priority ? (
                  <div className="rounded border border-border bg-background/40 p-2">
                    <div className="font-semibold">{t("studio.mainFix")}</div>
                    <div className="text-muted-foreground">{thumbnailCheckResult.packaging_priority}</div>
                  </div>
                ) : null}
              </div>
              {thumbnailCheckResult.small_size ? (
                <div className="ts-small">
                  <img src={thumbnailCheckResult.small_size.preview} alt={t("studio.thumbPhoneAlt")} width={168} height={94} />
                  <div className="ts-small-body">
                    <div className="font-semibold">{t("studio.atPhoneSize", { size: thumbnailCheckResult.small_size.size })}</div>
                    <ul>
                      {(thumbnailCheckResult.small_size.checks || []).map((check) => (
                        <li key={check.id} className={check.ok ? "is-ok" : "is-miss"}>
                          {check.ok ? "✓" : "·"} {check.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : null}
              {thumbnailCheckResult.hook_alignment ? (
                <div className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{t("studio.hookAlignment")} </span>
                  {thumbnailCheckResult.hook_alignment}
                </div>
              ) : null}
              {thumbnailCheckResult.issues?.length > 0 && (
                <div className="text-xs">
                  <div className="font-semibold">{t("studio.mainIssues")}</div>
                  <ul className="list-disc pl-4 text-muted-foreground space-y-1">
                    {thumbnailCheckResult.issues.slice(0, 2).map((issue, idx) => (
                      <li key={`issue-${idx}`}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
              {thumbnailCheckResult.suggestions?.length > 0 && (
                <div className="text-xs">
                  <div className="font-semibold">{t("studio.bestNextFixes")}</div>
                  <ul className="list-disc pl-4 text-muted-foreground space-y-1">
                    {thumbnailCheckResult.suggestions.slice(0, 3).map((tip, idx) => (
                      <li key={`tip-${idx}`}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
              {(thumbnailCheckResult.text_overlay_suggestion || thumbnailCheckResult.branding_suggestion) && (
                <div className="text-xs text-muted-foreground space-y-1">
                  {thumbnailCheckResult.text_overlay_suggestion && (
                    <div>
                      <span className="font-semibold">{t("studio.textOverlay")} </span>
                      {thumbnailCheckResult.text_overlay_suggestion}
                    </div>
                  )}
                  {thumbnailCheckResult.branding_suggestion && (
                    <div>
                      <span className="font-semibold">{t("studio.branding")} </span>
                      {thumbnailCheckResult.branding_suggestion}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </StudioSection>
  );
};

export default AIToolsPanel;
