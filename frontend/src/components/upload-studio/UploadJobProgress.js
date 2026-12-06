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
 * Rows keep a reserved height so stage / encode / elapsed text can change without shifting the panel.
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
    <div className="us-job" role="status" aria-live="polite">
      <div className="us-job-top">
        <div className="us-job-copy">
          <p className="us-job-title">{title}</p>
          <p className="us-job-stage">{stageText || "\u00A0"}</p>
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
        <span className="us-job-pct" aria-hidden="true">
          {Math.round(pct)}%
        </span>
        <div className="us-job-bar" aria-hidden="true">
          <i className="us-job-bar-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="us-job-sub">
        <span>{elapsed ? t("studio.runningFor", { time: elapsed }) : "\u00A0"}</span>
        <span>{showEncode ? t("studio.encodePercent", { percent: encodePct }) : "\u00A0"}</span>
      </div>

      <div className={`us-job-encode ${showEncode ? "" : "is-idle"}`} aria-hidden={!showEncode}>
        <div className="us-job-encode-row">
          <span>{t("studio.encodingProgress")}</span>
          <span>{showEncode ? `${Math.round(encodePct)}%` : "\u00A0"}</span>
        </div>
        <div className="us-job-bar us-job-bar--sm" aria-hidden="true">
          <i className="us-job-bar-fill" style={{ width: `${showEncode ? encodePct : 0}%` }} />
        </div>
      </div>

      <ol className="us-job-pipe" aria-label={t("studio.uploadJobProgress")}>
        {PIPE_STEPS.map((step) => (
          <li key={step.key} className={activeKey === step.key ? "is-active" : ""}>
            {t(step.labelKey)}
          </li>
        ))}
      </ol>
    </div>
  );
};

export default UploadJobProgress;
