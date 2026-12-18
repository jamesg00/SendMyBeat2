import { Button } from "@/components/ui/button";
import { AlertCircle, AudioLines, Image as ImageIcon, Sparkles, Youtube } from "lucide-react";
import TagsSection from "@/components/workflow/TagsSection";
import DescriptionsSection from "@/components/workflow/DescriptionsSection";
import { useEffect, useRef, useState } from "react";
import UploadStudio from "@/components/UploadStudio";
import QuickUpload from "@/components/upload-studio/QuickUpload";
import { useI18n } from "@/lib/i18n";
import { readUploadKind, saveUploadKind } from "@/lib/uploadKind";

const PublishWorkflow = ({
  focusQuickUpload = false,
  subscriptionStatus,
  youtubeConnected,
  youtubeProfilePicture,
  youtubeName,
  youtubeEmail,
  onConnectYouTube,
  onDisconnectYouTube,
  onOpenAnalytics,
  onOpenUpgrade,
  hasPaidAnalyticsAccess,
  tagsSectionProps,
  descriptionsSectionProps,
  uploadStudioProps,
  onDescriptionSaved,
}) => {
  const { t } = useI18n();
  // "Make it move" on the quick card: its files and details go to Upload Studio below.
  const [studioHandoff, setStudioHandoff] = useState(null);
  const uploadAreaRef = useRef(null);
  // "What are you posting?": a still picture (quick upload) or a moving video (Upload Studio).
  // Only the picked one shows; both stay mounted so switching keeps what was filled in.
  const [uploadKind, setUploadKind] = useState(readUploadKind);
  const pickUploadKind = (kind) => {
    setUploadKind(kind);
    saveUploadKind(kind);
  };
  // A new account's first visit: open quick upload (unless a pick was already made) and bring
  // it into view, so the first beat can go up straight away.
  useEffect(() => {
    if (!focusQuickUpload) return;
    if (!readUploadKind()) {
      setUploadKind("still");
      saveUploadKind("still");
    }
    window.requestAnimationFrame(() => {
      const area = uploadAreaRef.current;
      // Only scroll when it sits low on the screen; near the top it is already in view.
      if (area && area.getBoundingClientRect().top > window.innerHeight * 0.5) {
        area.scrollIntoView?.({ behavior: "smooth", block: "start" });
      }
    });
  }, [focusQuickUpload]);
  const openStudioWith = (handoff) => {
    pickUploadKind("moving");
    setStudioHandoff(handoff);
    window.requestAnimationFrame(() => uploadAreaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  return (
    <div className="space-y-5">
      <div className="workflow-toolbar-strip">
        <div className="workflow-step-strip ucr-rise">
          <span className="workflow-step-pill workflow-step-pill--done">{t("workflow.step1")}</span>
          <span className="workflow-step-pill">{t("workflow.step2")}</span>
          <span className="workflow-step-pill">{t("workflow.step3")}</span>
        </div>
        <div className="workflow-toolbar-actions">
          <Button
            variant="outline"
            onClick={onOpenAnalytics}
            className="smb-btn smb-btn--sec smb-btn--sm"
            title={hasPaidAnalyticsAccess ? t("workflow.openAnalytics") : t("workflow.unlockAnalytics")}
          >
            <Sparkles className="h-4 w-4" />
            {t("workflow.analytics")}
            {hasPaidAnalyticsAccess ? null : <span className="smb-nav-tag">Pro</span>}
          </Button>
          {!subscriptionStatus?.is_subscribed && (
            <Button onClick={onOpenUpgrade} className="smb-btn smb-btn--pri smb-btn--sm">
              <Sparkles className="h-4 w-4" />
              {t("workflow.upgrade")}
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-4 sm:space-y-6">
        <div className="uc-area" data-tour="upload" ref={uploadAreaRef}>
          {uploadKind ? (
            <div className="uc-bar">
              <p className="uc-bar-label">
                {uploadKind === "still" ? t("workflow.postingStill") : t("workflow.postingMoving")}
              </p>
              <button
                type="button"
                className="uc-switch"
                onClick={() => pickUploadKind(uploadKind === "still" ? "moving" : "still")}
              >
                {uploadKind === "still" ? t("workflow.switchToMoving") : t("workflow.switchToStill")}
              </button>
            </div>
          ) : (
            <div className="uc-choose">
              <div className="uc-choose-head">
                <h2 className="uc-choose-title">{t("workflow.chooseHeading")}</h2>
                <p className="uc-muted">{t("workflow.chooseSub")}</p>
              </div>
              <div className="uc-cards">
                <button type="button" className="uc-card" onClick={() => pickUploadKind("still")}>
                  <span className="uc-art uc-art--still" aria-hidden="true">
                    <ImageIcon className="h-7 w-7" />
                  </span>
                  <span className="uc-card-title">{t("workflow.chooseStill")}</span>
                  <span className="uc-muted">{t("workflow.chooseStillBody")}</span>
                  <span className="uc-card-foot">
                    <span>{t("workflow.quickName")}</span>
                    <b className="uc-free">{t("workflow.chooseStillCost")}</b>
                  </span>
                </button>
                <button type="button" className="uc-card" onClick={() => pickUploadKind("moving")}>
                  <span className="uc-art uc-art--moving" aria-hidden="true">
                    <AudioLines className="h-7 w-7" />
                  </span>
                  <span className="uc-card-title">{t("workflow.chooseMoving")}</span>
                  <span className="uc-muted">{t("workflow.chooseMovingBody")}</span>
                  <span className="uc-card-foot">
                    <span>{t("workflow.studioName")}</span>
                    <b>{t("workflow.chooseMovingCost")}</b>
                  </span>
                </button>
              </div>
            </div>
          )}

          <div hidden={uploadKind !== "still"}>
            <QuickUpload
              API={uploadStudioProps?.API}
              youtubeConnected={youtubeConnected}
              descriptions={uploadStudioProps?.descriptions || []}
              tagHistory={uploadStudioProps?.tagHistory || []}
              onTagRunAdded={uploadStudioProps?.onTagRunAdded}
              onDescriptionSaved={onDescriptionSaved}
              onConnectYouTube={onConnectYouTube}
              onUpgrade={onOpenUpgrade}
              onOpenStudio={openStudioWith}
            />
          </div>

          <div hidden={uploadKind !== "moving"}>
            <section className="workflow-results-shell up-shell">
            <div className="workflow-results-shell__header up-head">
              <div className="min-w-0">
                <p className="workflow-section-kicker">{t("workflow.upload")}</p>
                <p className="smb-t3 text-xs">{t("workflow.uploadHint")}</p>
              </div>
              <div className={`up-account ${youtubeConnected ? "is-connected" : ""}`}>
                {youtubeConnected && youtubeProfilePicture ? (
                  <img src={youtubeProfilePicture} alt="" className="up-account-pic" />
                ) : (
                  <span className="up-account-pic">{youtubeConnected ? <Youtube className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}</span>
                )}
                <span className="min-w-0">
                  <b className="block truncate text-sm">{youtubeConnected ? youtubeName || t("workflow.youtubeConnected") : t("workflow.youtubeNotConnected")}</b>
                  <span className="block truncate smb-t3 text-xs">{youtubeConnected ? youtubeEmail || t("workflow.readyToPublish") : t("workflow.neededToUpload")}</span>
                </span>
                {youtubeConnected ? (
                  <Button variant="outline" onClick={onDisconnectYouTube} className="smb-btn smb-btn--sec smb-btn--sm whitespace-nowrap">
                    {t("workflow.switchAccount")}
                  </Button>
                ) : (
                  <Button onClick={onConnectYouTube} className="smb-btn smb-btn--pri smb-btn--sm whitespace-nowrap">
                    <Youtube className="h-4 w-4" />
                    {t("workflow.connectYoutube")}
                  </Button>
                )}
              </div>
            </div>

            <div className="up-shell-body">
              <UploadStudio {...uploadStudioProps} handoff={studioHandoff} />
            </div>
            </section>
          </div>
        </div>

        <div className="terminal-workflow-grid ucr-rise">
          <div className="terminal-workflow-column" data-tour="tags">
            <TagsSection {...tagsSectionProps} mode="editor" showInlineOutput={false} />
          </div>
          <div className="terminal-workflow-column" data-tour="descriptions">
            <DescriptionsSection {...descriptionsSectionProps} mode="editor" showInlineOutput={false} />
          </div>
        </div>

        <div className="workflow-results-shell" data-tour="review">
          <div className="workflow-results-shell__header">
            <p className="workflow-section-kicker">{t("workflow.reviewOutputs")}</p>
          </div>
          <div className="workflow-results-shell__grid">
            <div className="workflow-results-shell__column">
              <TagsSection {...tagsSectionProps} mode="results" />
            </div>
            <div className="workflow-results-shell__column">
              <DescriptionsSection {...descriptionsSectionProps} mode="results" />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default PublishWorkflow;
