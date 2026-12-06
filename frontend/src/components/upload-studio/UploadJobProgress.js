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
 * Fixed-layout progress card for Upload Studio jobs.
 * Uses the same up-job / smb-meter / smb-bar look as the rest of Create, with reserved rows
 * so stage and encode text can change without shoving the details fields around.
 */
const UploadJobProgress = ({
  title,
  stageText,
  progress = 0,
  encodeProgress = null,
  showEncode = false,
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

  return (
    <div className="up-job us-job-progress" role="status" aria-live="polite">
      <div className="smb-meter-row">
        <b>{title}</b>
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

      <div className="smb-meter-row">
        <p className="us-job-stage smb-mono smb-t3 text-xs">{stageText || "\u00A0"}</p>
        <span className="smb-meter-value">{Math.round(pct)}%</span>
      </div>

      <span className="smb-bar" aria-hidden="true">
        <span className="smb-bar-fill smb-bar-fill--acc" style={{ width: `${pct}%` }} />
      </span>

      <div className="smb-meter-row us-job-sub">
        <span className="smb-mono smb-t3 text-xs">
          {elapsed ? t("studio.runningFor", { time: elapsed }) : "\u00A0"}
        </span>
        <span className="smb-mono smb-t3 text-xs">
          {showEncode ? t("studio.encodePercent", { percent: encodePct }) : "\u00A0"}
        </span>
      </div>

      <div className={`us-job-encode ${showEncode ? "" : "is-idle"}`} aria-hidden={!showEncode}>
        <div className="smb-meter-row">
          <span className="smb-mono smb-t3 text-xs">{t("studio.encodingProgress")}</span>
          <span className="smb-mono smb-t3 text-xs">{showEncode ? `${Math.round(encodePct)}%` : "\u00A0"}</span>
        </div>
        <span className="smb-bar" aria-hidden="true">
          <span className="smb-bar-fill smb-bar-fill--acc" style={{ width: `${showEncode ? encodePct : 0}%` }} />
        </span>
      </div>

      <ol className="us-job-pipe smb-mono smb-t3 text-xs" aria-label={t("studio.uploadJobProgress")}>
        {PIPE_STEPS.map((step, index) => (
          <React.Fragment key={step.key}>
            {index > 0 ? <li className="us-job-pipe-sep" aria-hidden="true">&gt;</li> : null}
            <li className={activeKey === step.key ? "is-active" : ""}>{t(step.labelKey)}</li>
          </React.Fragment>
        ))}
      </ol>
    </div>
  );
};

export default UploadJobProgress;
