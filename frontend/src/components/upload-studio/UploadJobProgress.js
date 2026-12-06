import React from "react";
import { useI18n } from "@/lib/i18n";

const PIPE_STEPS = [
  { key: "queued", labelKey: "studio.pipeQueued", match: (stage) => stage === "queued" },
  {
    key: "oauth_refresh",
    labelKey: "studio.pipeTokenRefresh",
    match: (stage) => stage === "oauth_refresh" || stage === "validate",
  },
  {
    key: "encode",
    labelKey: "studio.pipeEncode",
    match: (stage) => stage === "ffmpeg_render" || stage === "gif_transcode" || stage === "encoding",
  },
  {
    key: "upload",
    labelKey: "studio.pipeUpload",
    match: (stage) => stage === "youtube_upload" || stage === "cleanup",
  },
];

/**
 * Compact progress card for Upload Studio.
 * Local visualizer bakes stay short (title, one line, bar). Server jobs add encode + pipe only
 * when those rows have something to show, so the card does not sit on a huge empty box.
 */
const UploadJobProgress = ({
  title,
  stageText,
  progress = 0,
  encodeProgress = null,
  showEncode = false,
  showPipe = true,
  elapsed = null,
  stageKey = "",
  onCancel,
  cancelling = false,
  cancelLabel,
  cancellingLabel,
}) => {
  const { t } = useI18n();
  const pct = Math.max(0, Math.min(100, Number(progress) || 0));
  const encodePct = Math.max(0, Math.min(100, Number(encodeProgress) || 0));
  const activeKey = PIPE_STEPS.find((step) => step.match(String(stageKey || "").trim()))?.key || "";
  const compact = !showPipe && !showEncode;

  return (
    <div
      className={`up-job us-job-progress${compact ? " is-compact" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="us-job-top">
        <div className="us-job-copy">
          <p className="us-job-title">{title}</p>
          {stageText ? <p className="us-job-stage">{stageText}</p> : null}
        </div>
        {onCancel ? (
          <button
            type="button"
            className="smb-btn smb-btn--sm us-cancel-btn"
            onClick={onCancel}
            disabled={cancelling}
          >
            {cancelling ? cancellingLabel || t("studio.cancelling") : cancelLabel || t("studio.cancelUpload")}
          </button>
        ) : null}
      </div>

      <div className="us-job-meter">
        <span className="us-job-pct">{Math.round(pct)}%</span>
        <span className="smb-bar" aria-hidden="true">
          <span className="smb-bar-fill smb-bar-fill--acc" style={{ width: `${pct}%` }} />
        </span>
      </div>

      {elapsed || showEncode ? (
        <div className="smb-meter-row us-job-sub">
          <span className="us-job-meta">{elapsed ? t("studio.runningFor", { time: elapsed }) : "\u00A0"}</span>
          <span className="us-job-meta">{showEncode ? t("studio.encodePercent", { percent: encodePct }) : "\u00A0"}</span>
        </div>
      ) : null}

      {showEncode ? (
        <div className="us-job-encode">
          <div className="smb-meter-row">
            <span className="us-job-meta">{t("studio.encodingProgress")}</span>
            <span className="us-job-meta">{`${Math.round(encodePct)}%`}</span>
          </div>
          <span className="smb-bar" aria-hidden="true">
            <span className="smb-bar-fill smb-bar-fill--acc" style={{ width: `${encodePct}%` }} />
          </span>
        </div>
      ) : null}

      {showPipe ? (
        <ol className="us-job-pipe" aria-label={t("studio.uploadJobProgress")}>
          {PIPE_STEPS.map((step, index) => (
            <React.Fragment key={step.key}>
              {index > 0 ? (
                <li className="us-job-pipe-sep" aria-hidden="true">
                  &gt;
                </li>
              ) : null}
              <li className={activeKey === step.key ? "is-active" : ""}>{t(step.labelKey)}</li>
            </React.Fragment>
          ))}
        </ol>
      ) : null}
    </div>
  );
};

export default UploadJobProgress;
