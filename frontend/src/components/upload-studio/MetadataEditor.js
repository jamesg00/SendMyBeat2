import React, { useId, useState } from "react";
import { Eye, EyeOff, Globe, Link2, Tags, Type, Wand2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import StudioSection, { StudioSeg } from "@/components/upload-studio/StudioSection";
import TitleHelper from "@/components/workflow/TitleHelper";
import PublishOptions from "@/components/upload-studio/PublishOptions";
import TagSetPicker from "@/components/upload-studio/TagSetPicker";
import { useI18n } from "@/lib/i18n";

// Details: what YouTube shows for the video. Title, description template, tags and privacy.
// While a video renders, `locked` turns off visibility and the publishing options; the title,
// description and tags stay editable until `detailsLocked` (the video is going to YouTube).

const TITLE_LIMIT = 100; // YouTube's title limit

const MetadataEditor = ({
  uploadTitle,
  setUploadTitle,
  descriptions,
  selectedDescriptionId,
  setSelectedDescriptionId,
  tagHistory,
  selectedTagsId,
  setSelectedTagsId,
  onTagRunAdded,
  api = "",
  uploadDescriptionText,
  setUploadDescriptionText,
  privacyStatus,
  setPrivacyStatus,
  beatName = "",
  onBuildDescription,
  publishOptions = null,
  locked = false,
  detailsLocked = false,
  notice = null,
}) => {
  const { t } = useI18n();
  const tagsLabelId = useId();
  const [tagsPreviewOpen, setTagsPreviewOpen] = useState(false);
  const [showDescription, setShowDescription] = useState(false);
  const [building, setBuilding] = useState(false);
  const [buildNotes, setBuildNotes] = useState(null); // {hashtags, bytes, warnings} from the last build
  const buildDescription = async () => {
    if (!onBuildDescription || !selectedTagsId || building || detailsLocked) return;
    setBuilding(true);
    try {
      const result = await onBuildDescription();
      if (result) {
        setBuildNotes(result);
        setShowDescription(true);
      }
    } finally {
      setBuilding(false);
    }
  };
  const formatTagHistoryLabel = (query = "") => {
    if (!query) return t("studio.untitled");
    return query.replace(/\([^)]*\)/g, "").trim() || query;
  };

  const selectedTagEntry = tagHistory.find((entry) => entry.id === selectedTagsId);
  const selectedTagList = (selectedTagEntry?.tags || []).filter(Boolean);
  const titleLength = (uploadTitle || "").length;
  const selectedDescription = descriptions.find((d) => d.id === selectedDescriptionId);

  return (
    <StudioSection icon={Type} tone="blue" title={t("studio.details")} summary={t("studio.detailsSummary")}>
      {notice}
      <label className="us-field">
        <span className="us-label">
          {t("studio.title")}
          <span className={`us-count ${titleLength > TITLE_LIMIT ? "is-over" : ""}`}>
            {titleLength}/{TITLE_LIMIT}
          </span>
        </span>
        <Input value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} placeholder={t("studio.titlePlaceholder")} className="us-input us-input--lg" disabled={detailsLocked} />
      </label>
      <fieldset className="us-lock" disabled={detailsLocked}>
        <TitleHelper tagRunId={selectedTagsId} beatName={beatName} title={uploadTitle} onPickTitle={setUploadTitle} />
      </fieldset>

      <div className="us-grid2">
        <div className="us-field">
          <span className="us-label">{t("studio.description")}</span>
          <Select value={selectedDescriptionId} onValueChange={setSelectedDescriptionId} disabled={detailsLocked}>
            <SelectTrigger className="us-input">
              <SelectValue placeholder={t("studio.pickTemplate")} />
            </SelectTrigger>
            <SelectContent>
              {descriptions.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="us-field">
          <span className="us-label" id={tagsLabelId}>{t("studio.tags")}</span>
          <TagSetPicker
            labelId={tagsLabelId}
            tagHistory={tagHistory}
            selectedTagsId={selectedTagsId}
            onSelect={setSelectedTagsId}
            onTagRunAdded={onTagRunAdded}
            api={api}
            uploadTitle={uploadTitle}
            beatName={beatName}
            disabled={detailsLocked}
            formatLabel={formatTagHistoryLabel}
          />
        </div>
      </div>

      {selectedDescription || selectedTagList.length || uploadDescriptionText ? (
        <div className="us-pills">
          {selectedDescription || uploadDescriptionText ? (
            <button type="button" className="us-pill-btn" onClick={() => setShowDescription((v) => !v)} aria-expanded={showDescription}>
              {showDescription ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showDescription ? t("studio.hideDescription") : t("studio.editDescription")}
            </button>
          ) : null}
          {selectedTagList.length ? (
            <button type="button" className="us-pill-btn" onClick={() => setTagsPreviewOpen(true)}>
              <Tags className="h-3.5 w-3.5" />
              {t("studio.tagCount", { count: selectedTagList.length })}
            </button>
          ) : null}
        </div>
      ) : null}

      {onBuildDescription ? (
        <div className="db-build">
          <button type="button" className="us-pill-btn" onClick={buildDescription} disabled={!selectedTagsId || building || detailsLocked}>
            <Wand2 className="h-3.5 w-3.5" />
            {building ? t("studio.building") : t("studio.buildFromTags")}
          </button>
          <span className="db-hint">
            {selectedTagsId
              ? selectedDescription
                ? t("studio.buildHintWithTemplate", { template: selectedDescription.title })
                : t("studio.buildHint")
              : t("studio.pickTagRunFirst")}
          </span>
        </div>
      ) : null}

      {buildNotes ? (
        <div className="db-notes" role="status">
          <span>
            {t("studio.buildNotes", { hashtags: buildNotes.hashtags?.length || 0, bytes: buildNotes.bytes })}
          </span>
          {(buildNotes.warnings || []).map((w) => (
            <span key={w} className="db-warn">{w}</span>
          ))}
        </div>
      ) : null}

      {(selectedDescriptionId || uploadDescriptionText) && showDescription ? (
        <Textarea value={uploadDescriptionText} onChange={(e) => setUploadDescriptionText(e.target.value)} rows={8} className="us-input us-textarea" aria-label={t("studio.description")} disabled={detailsLocked} />
      ) : null}

      <div className="us-job-collapse" aria-hidden={locked}>
        <div className="us-job-collapse-inner">
          <fieldset className="us-field us-lock" disabled={locked}>
            <span className="us-label">{t("studio.visibility")}</span>
            <StudioSeg
              label={t("studio.visibility")}
              value={privacyStatus}
              onChange={setPrivacyStatus}
              options={[
                { value: "public", label: t("studio.privacyPublic"), icon: Globe, hint: t("studio.privacyPublicHint") },
                { value: "unlisted", label: t("studio.privacyUnlisted"), icon: Link2, hint: t("studio.privacyUnlistedHint") },
                { value: "private", label: t("studio.privacyPrivate"), icon: EyeOff, hint: t("studio.privacyPrivateHint") },
              ]}
            />
          </fieldset>

          {publishOptions ? <PublishOptions {...publishOptions} hasTagRun={Boolean(selectedTagsId)} locked={locked} /> : null}
        </div>
      </div>

      <Dialog open={tagsPreviewOpen} onOpenChange={setTagsPreviewOpen}>
        <DialogContent className="max-w-lg bg-[var(--card-bg)] border border-[var(--border-color)]">
          <DialogHeader>
            <DialogTitle className="us-tagpick-title">
              {formatTagHistoryLabel(selectedTagEntry?.query)}
              {selectedTagEntry?.template_slug ? <span className="us-tagpick-badge">{t("studio.templateBadge")}</span> : null}
            </DialogTitle>
            <DialogDescription>{t("studio.tagsGoOnUpload", { count: selectedTagList.length })}</DialogDescription>
          </DialogHeader>
          <div className="us-tag-list">
            {selectedTagList.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </StudioSection>
  );
};

export default MetadataEditor;
