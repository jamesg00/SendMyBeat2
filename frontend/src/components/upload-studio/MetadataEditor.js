import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { Eye, EyeOff, Globe, Link2, Tags, Type, Wand2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import StudioSection, { StudioSeg, StudioSwitch } from "@/components/upload-studio/StudioSection";
import TitleHelper from "@/components/workflow/TitleHelper";
import PublishOptions from "@/components/upload-studio/PublishOptions";
import TagSetPicker from "@/components/upload-studio/TagSetPicker";
import DescriptionTemplateSelect from "@/components/upload-studio/DescriptionTemplateSelect";
import { savedDescriptionId } from "@/lib/descriptionChoices";
import { useI18n } from "@/lib/i18n";
import { syncHashtagLine, topHashtags } from "@/lib/descriptionHashtags";

// Details: what YouTube shows for the video. Title, description template, tags and privacy.
// While a video renders, `locked` turns off visibility and the publishing options; the title,
// description and tags stay editable until `detailsLocked` (the video is going to YouTube).

const TITLE_LIMIT = 100; // YouTube's title limit

// "Add top 3 tags as hashtags": the picked tag run's 3 best tags go on the last line of the
// description. On by default, remembered per browser.
const AUTO_HASHTAGS_KEY = "smb.studio.autoHashtags";
const readAutoHashtagsPref = () => {
  try {
    return window.localStorage.getItem(AUTO_HASHTAGS_KEY) !== "off";
  } catch {
    return true;
  }
};
const saveAutoHashtagsPref = (on) => {
  try {
    window.localStorage.setItem(AUTO_HASHTAGS_KEY, on ? "on" : "off");
  } catch {
    // Storage blocked (private window): the choice lasts for this visit only.
  }
};

/**
 * Keeps the top 3 hashtags of the picked tag run on the last line of the description.
 * It runs when the tag run (or its tags) or the switch changes, never on a keystroke, so a
 * hand edit of the line stays; `syncHashtagLine` only replaces the exact line added last time.
 * Text that replaces the whole description (a template, a build from tags) goes through
 * `withHashtags` so the line comes back. Nothing changes while `locked`.
 * The state lives with the caller (Upload Studio), because this editor unmounts with the phone drawer.
 */
export const useAutoHashtags = ({ tagHistory = [], selectedTagsId = "", description = "", setDescription, locked = false }) => {
  const [enabled, setEnabledState] = useState(readAutoHashtagsPref);
  const [line, setLine] = useState("");
  const entry = selectedTagsId ? (tagHistory || []).find((run) => run.id === selectedTagsId) : null;
  const hashtagKey = entry ? topHashtags(entry.tags, entry.scored_tags).join(" ") : "";
  const hashtags = hashtagKey ? hashtagKey.split(" ") : [];

  // Read by the effect and by withHashtags, which may run from an older render (an async build).
  const latest = useRef({});
  latest.current = { hashtags, enabled, locked, description, setDescription };
  const lineRef = useRef("");

  const place = (text, previousLine) => {
    const { hashtags: tags, enabled: on } = latest.current;
    const result = syncHashtagLine(text, on ? tags : [], previousLine);
    lineRef.current = result.line;
    setLine(result.line);
    return result.text;
  };

  // New text with none of our line in it yet.
  const withHashtags = (text) => place(text, "");

  // Before paint, so the hint never flashes a stale state for a frame.
  useLayoutEffect(() => {
    const { locked: isLocked, description: current, setDescription: write } = latest.current;
    if (isLocked) return;
    const next = place(current, lineRef.current);
    latest.current.description = next;
    if (next !== current) write?.(next);
    // Only the tag run's hashtags and the switch start this; the text is read from the ref.
  }, [hashtagKey, enabled]);

  const setEnabled = (on) => {
    if (latest.current.locked) return;
    saveAutoHashtagsPref(on);
    setEnabledState(Boolean(on));
  };

  const shown = Boolean(line) && String(description || "").includes(line);
  return {
    enabled,
    setEnabled,
    withHashtags,
    hashtags,
    added: shown ? line.split(" ") : [],
    edited: Boolean(line) && !shown,
  };
};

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
  autoHashtags = null,
  typedTags = [], // tags typed on the quick upload card; sent when no tag run is picked
  onClearTypedTags,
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
  const selectedDescription = descriptions.find((d) => d.id === savedDescriptionId(selectedDescriptionId));
  // Picking a description (saved, built-in or blank) opens the box so it can be edited right away.
  const pickDescription = (value) => {
    setSelectedDescriptionId(value);
    setShowDescription(true);
  };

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
          <DescriptionTemplateSelect
            value={selectedDescriptionId}
            onChange={pickDescription}
            descriptions={descriptions}
            disabled={detailsLocked}
          />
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

      {selectedDescriptionId || selectedTagList.length || uploadDescriptionText ? (
        <div className="us-pills">
          {selectedDescriptionId || uploadDescriptionText ? (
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

      {typedTags.length ? (
        <div className="us-pills" role="status">
          <span className="us-pill-btn">
            <Tags className="h-3.5 w-3.5" />
            {t("studio.quickTypedTagsInStudio", { count: typedTags.length })}
          </span>
          {onClearTypedTags ? (
            <button type="button" className="us-pill-btn" onClick={onClearTypedTags} disabled={detailsLocked}>
              {t("studio.quickClearTypedTags")}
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

      {autoHashtags ? (
        <div className="us-row us-hashtag-row">
          <div className="us-row-text">
            <b>{t("studio.autoHashtags")}</b>
            <span role="status" aria-live="polite">
              {!autoHashtags.enabled
                ? t("studio.autoHashtagsOff")
                : autoHashtags.added.length
                  ? t("studio.autoHashtagsAdded", { hashtags: autoHashtags.added.join(" ") })
                  : autoHashtags.edited
                    ? t("studio.autoHashtagsEdited")
                    : autoHashtags.hashtags.length
                      ? t("studio.autoHashtagsAlready")
                      : t("studio.autoHashtagsPick")}
            </span>
          </div>
          <StudioSwitch checked={autoHashtags.enabled} onChange={autoHashtags.setEnabled} label={t("studio.autoHashtags")} disabled={detailsLocked} />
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
