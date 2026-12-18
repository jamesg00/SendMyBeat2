import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { ChevronDown, ExternalLink, EyeOff, Globe, ImageIcon, Link2, Music, Play, Save, Sparkles, Upload, Youtube, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StudioSeg, StudioSwitch } from "@/components/upload-studio/StudioSection";
import TagSetPicker from "@/components/upload-studio/TagSetPicker";
import DescriptionTemplateSelect from "@/components/upload-studio/DescriptionTemplateSelect";
import UploadJobProgress from "@/components/upload-studio/UploadJobProgress";
import { descriptionContentFor, savedDescriptionId } from "@/lib/descriptionChoices";
import { parseTags } from "@/lib/seoTools";
import { track, trackOnce } from "@/lib/analytics";
import { t as tNow, useI18n } from "@/lib/i18n";
import "@/styles/quick-upload.css";

// The quick upload card: beat + picture + title -> YouTube, on one screen, like the simple
// uploaders producers already know. Everything else (visualizers, GIF timing, size and layout,
// scheduling) stays in Upload Studio; "Make it move" hands the files and details over to it.
//
// Which server path an upload takes:
// - a still image (JPG, PNG, WEBP) while the account has free image uploads left today goes to
//   POST /api/free-upload/youtube: no upload credit, still watermark (Plus and Max can switch it off), fast 2 fps render, MP3 copied;
// - a still image once those are used goes to POST /api/youtube/upload with quick_upload=true and
//   takes an upload credit (the watermark stays still there too). The job is then polled at
//   GET /api/youtube/upload-jobs/{id}.
// Quick upload takes still pictures only, so it stays fast. A GIF is turned away with a line that
// offers the moving video upload (Upload Studio), which encodes GIFs properly; the server refuses a
// GIF sent with quick_upload=true too.

// Same line the server draws on free and still uploads (backend/services/watermark.py).
const WATERMARK_TEXT = "Upload your beats online: https://sendmybeat.com";
const AUDIO_EXTENSIONS = [".mp3", ".wav", ".m4a", ".flac", ".ogg"];
const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const GIF_EXTENSIONS = [".gif"];
const AUDIO_ACCEPT = "audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/flac,audio/ogg,.mp3,.wav,.m4a,.flac,.ogg";
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";
const MAX_AUDIO_MB = 200;
const MAX_IMAGE_MB = 20;
const TITLE_LIMIT = 100;
const DESCRIPTION_LIMIT = 5000;
const POLL_MS = 2000;
const ACTIVE = ["queued", "running", "processing"];

const hasExtension = (name, list) => list.some((ext) => String(name || "").toLowerCase().endsWith(ext));
const noAngles = (text) => String(text || "").replace(/[<>]/g, "");
// "my_beat-final 140bpm.mp3" -> "my beat final 140bpm"
export const titleFromFileName = (name) =>
  noAngles(String(name || "").replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim()).slice(0, TITLE_LIMIT);

const errorText = (error, fallback) => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (detail && typeof detail.message === "string") return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
  return fallback;
};

// The server keeps a tag only if it has 30 characters or fewer, and counts each one as its
// length plus 2 against a 450-character total (a margin under YouTube's 500). Counting the
// same way here means the number on the card is the number that goes to YouTube.
const SERVER_TAG_MAX = 30;
const SERVER_TAG_TOTAL = 450;

const quickTagList = (runTags = [], typed = "", limited = true) => {
  const out = [];
  const seen = new Set();
  let chars = 0;
  // Typed tags first: they're the ones the producer chose by hand, so they're kept if space runs out.
  for (const raw of [...parseTags(typed || ""), ...(runTags || [])]) {
    const tag = noAngles(String(raw || "")).replace(/["']/g, "").trim();
    const key = tag.toLowerCase();
    if (!tag || tag.length > SERVER_TAG_MAX || seen.has(key)) continue;
    const cost = tag.length + 2;
    if (limited && chars + cost > SERVER_TAG_TOTAL) break;
    seen.add(key);
    out.push(tag);
    chars += cost;
  }
  return out;
};

/** Tags to send: the typed ones, then the picked tag run's, no repeats, within the server's limits. */
export const mergeQuickTags = (runTags = [], typed = "") => quickTagList(runTags, typed, true);

/** How many different usable tags there are before the length limit, to say when some are left off. */
export const countQuickTags = (runTags = [], typed = "") => quickTagList(runTags, typed, false).length;

/** A GIF, by its type or its name. Quick upload doesn't take these; the moving upload does. */
export const isGifFile = (file) =>
  Boolean(file && (String(file.type || "").toLowerCase() === "image/gif" || hasExtension(file.name, GIF_EXTENSIONS)));

/**
 * Which path the upload takes, from today's free image uploads.
 * Returns "free" (no credit) or "credit".
 */
export const quickUploadPath = ({ freeStatus }) => {
  if (!freeStatus) return "credit";
  if (freeStatus.slots_full) return "credit";
  return Number(freeStatus.left_today) > 0 ? "free" : "credit";
};

const QuickUpload = ({
  API,
  youtubeConnected,
  descriptions = [],
  tagHistory = [],
  onTagRunAdded,
  onDescriptionSaved,
  onConnectYouTube,
  onUpgrade,
  onOpenStudio,
}) => {
  const { t } = useI18n();
  const audioInput = useRef(null);
  const imageInput = useRef(null);
  const moveGifRef = useRef(null);

  const [audioFile, setAudioFile] = useState(null);
  const [audioFileId, setAudioFileId] = useState("");
  const [audioProgress, setAudioProgress] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imageFileId, setImageFileId] = useState("");
  const [imageProgress, setImageProgress] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const [title, setTitle] = useState("");
  const [autoTitle, setAutoTitle] = useState("");
  const [descriptionChoice, setDescriptionChoice] = useState("");
  const [description, setDescription] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [templateNameOpen, setTemplateNameOpen] = useState(false);
  const [tagsId, setTagsId] = useState("");
  const [typedTags, setTypedTags] = useState("");
  const [privacy, setPrivacy] = useState("public");
  const [moveOpen, setMoveOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  // Same switch as Upload Studio: off keeps the watermark. Only plans the server lets remove it
  // (status.watermark === false: Plus and Max) can turn it on; anyone else is shown the upgrade.
  const [removeWatermark, setRemoveWatermark] = useState(false);

  const [freeStatus, setFreeStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [job, setJob] = useState(null);

  const path = quickUploadPath({ freeStatus });
  const canRemoveWatermark = freeStatus?.watermark === false;
  const showWatermark = !(removeWatermark && canRemoveWatermark);
  const toggleWatermark = (next) => {
    if (next && !canRemoveWatermark) {
      onUpgrade?.();
      return;
    }
    setRemoveWatermark(next);
  };
  const tagRun = tagsId ? tagHistory.find((run) => run.id === tagsId) : null;
  const tags = mergeQuickTags(tagRun?.tags || [], typedTags);
  const tagsAvailable = countQuickTags(tagRun?.tags || [], typedTags);
  const filesBusy = audioProgress !== null || imageProgress !== null;
  const active = Boolean(job && ACTIVE.includes(job.status));
  const canUpload =
    youtubeConnected && !filesBusy && !submitting && !active &&
    audioFileId && imageFileId && title.trim() && title.length <= TITLE_LIMIT && description.length <= DESCRIPTION_LIMIT;

  const refreshFreeStatus = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/free-upload/status`);
      setFreeStatus(response.data || null);
    } catch {
      setFreeStatus(null); // unknown: the credit path is used and the server decides
    }
  }, [API]);

  useEffect(() => {
    if (youtubeConnected) refreshFreeStatus();
  }, [youtubeConnected, refreshFreeStatus]);

  useEffect(() => () => imagePreview && URL.revokeObjectURL(imagePreview), [imagePreview]);

  // The beat, playable in the preview. Made only while the preview is open.
  const audioPreview = useMemo(() => (previewOpen && audioFile ? URL.createObjectURL(audioFile) : ""), [previewOpen, audioFile]);
  useEffect(() => () => audioPreview && URL.revokeObjectURL(audioPreview), [audioPreview]);

  const pickAudio = async (file) => {
    if (!file) return;
    if (!youtubeConnected) {
      onConnectYouTube?.();
      return;
    }
    if (!hasExtension(file.name, AUDIO_EXTENSIONS)) {
      toast.error(t("studio.errAudioType"));
      return;
    }
    if (file.size > MAX_AUDIO_MB * 1024 * 1024) {
      toast.error(t("studio.errFileTooLarge"));
      return;
    }
    setAudioFile(file);
    setAudioFileId("");
    const fromName = titleFromFileName(file.name);
    if (!title.trim() || title === autoTitle) setTitle(fromName);
    setAutoTitle(fromName);
    setAudioProgress(0);
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await axios.post(`${API}/upload/audio`, form, {
        onUploadProgress: (p) => p.total && setAudioProgress(Math.round((p.loaded * 100) / p.total)),
      });
      setAudioFileId(response.data.file_id);
    } catch (error) {
      setAudioFile(null);
      toast.error(errorText(error, t("studio.errUploadAudio")));
    } finally {
      setAudioProgress(null);
    }
  };

  const pickImage = async (file) => {
    if (!file) return;
    if (!youtubeConnected) {
      onConnectYouTube?.();
      return;
    }
    if (isGifFile(file)) {
      // Kept out of quick upload so it stays fast; the moving upload encodes GIFs properly.
      toast.info(t("studio.quickGifUseMoving"), {
        duration: 10000,
        action: { label: t("studio.quickGifOpenMoving"), onClick: () => moveGifRef.current?.(file) },
      });
      return;
    }
    if (!hasExtension(file.name, IMAGE_EXTENSIONS)) {
      toast.error(t("studio.quickImageType"));
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast.error(t("studio.quickImageTooBig", { mb: MAX_IMAGE_MB }));
      return;
    }
    setImageFile(file);
    setImageFileId("");
    setImagePreview(URL.createObjectURL(file));
    setImageProgress(0);
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await axios.post(`${API}/upload/image`, form, {
        onUploadProgress: (p) => p.total && setImageProgress(Math.round((p.loaded * 100) / p.total)),
      });
      setImageFileId(response.data.file_id);
    } catch (error) {
      setImageFile(null);
      setImagePreview("");
      toast.error(errorText(error, t("studio.errUploadImage")));
    } finally {
      setImageProgress(null);
    }
  };

  // Drop both files at once, or one at a time, anywhere on the card.
  const onDrop = (event) => {
    event.preventDefault();
    setDragOver(false);
    Array.from(event.dataTransfer?.files || []).forEach((file) => {
      if (hasExtension(file.name, AUDIO_EXTENSIONS)) pickAudio(file);
      else pickImage(file);
    });
  };

  const pickDescription = (value) => {
    // The picker can report an empty value for a moment (just after a new template is saved, before
    // the list has it). That isn't a choice, and taking it would wipe the description box.
    if (!value) return;
    setDescriptionChoice(value);
    setDescription(descriptionContentFor(value, descriptions));
    setTemplateNameOpen(false);
  };

  const saveTemplate = async () => {
    const name = templateName.trim() || title.trim() || t("studio.untitled");
    if (!description.trim()) return;
    setSavingTemplate(true);
    try {
      const response = await axios.post(`${API}/descriptions`, { title: name.slice(0, 100), content: description });
      toast.success(t("studio.quickTemplateSaved", { name }));
      setTemplateNameOpen(false);
      setTemplateName("");
      onDescriptionSaved?.(response?.data); // add it to the list first, so the picker can show it
      if (response?.data?.id) setDescriptionChoice(response.data.id);
    } catch (error) {
      toast.error(errorText(error, t("studio.quickTemplateSaveFailed")));
    } finally {
      setSavingTemplate(false);
    }
  };

  // A GIF picked here goes to the moving upload with the beat and details already filled in.
  const moveGifToStudio = async (file) => {
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast.error(t("studio.quickImageTooBig", { mb: MAX_IMAGE_MB }));
      return;
    }
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await axios.post(`${API}/upload/image`, form);
      onOpenStudio?.({
        key: Date.now(),
        audioFile,
        audioFileId,
        imageFile: file,
        imageFileId: response.data.file_id,
        isGif: true,
        title,
        descriptionChoice,
        description,
        tagsId,
        typedTags: mergeQuickTags([], typedTags),
      });
    } catch (error) {
      toast.error(errorText(error, t("studio.errUploadImage")));
    }
  };
  moveGifRef.current = moveGifToStudio; // the toast's button runs the latest one, with today's details

  const openStudio = () => {
    onOpenStudio?.({
      key: Date.now(),
      audioFile,
      audioFileId,
      imageFile,
      imageFileId,
      isGif: false,
      title,
      descriptionChoice,
      description,
      tagsId,
      typedTags: mergeQuickTags([], typedTags),
    });
  };

  const submit = async (event) => {
    event?.preventDefault?.();
    if (!canUpload) return;
    setSubmitting(true);
    const form = new FormData();
    form.append("title", noAngles(title).trim());
    form.append("privacy_status", privacy);
    form.append("audio_file_id", audioFileId);
    form.append("image_file_id", imageFileId);
    let url;
    if (path === "free") {
      url = `${API}/free-upload/youtube`;
      form.append("description", noAngles(description));
      form.append("tags", JSON.stringify(tags));
      form.append("remove_watermark", showWatermark ? "false" : "true");
    } else {
      url = `${API}/youtube/upload`;
      form.append("quick_upload", "true");
      form.append("description_override", noAngles(description));
      // The server reads the run's tags itself from tags_id, and puts any typed tags in front of them.
      if (tagsId) form.append("tags_id", tagsId);
      if (!tagsId || typedTags.trim()) form.append("tags", JSON.stringify(tagsId ? mergeQuickTags([], typedTags) : tags));
      form.append("remove_watermark", showWatermark ? "false" : "true");
      form.append("render_fps", "2"); // stills render at 2 fps
      form.append("aspect_ratio", "16:9");
      form.append("background_color", "black");
    }
    track("upload_started", { source: "quick_upload", path });
    try {
      const response = await axios.post(url, form);
      const data = response.data || {};
      const nextJob = data.job || {};
      setJob({ status: "queued", progress: 0, ...nextJob, id: nextJob.id || data.job_id });
      if (path === "free" && typeof data.left_today === "number") {
        setFreeStatus((current) => (current ? { ...current, left_today: data.left_today } : current));
      }
    } catch (error) {
      if (error?.response?.status === 402) {
        toast.error(errorText(error, t("studio.quickNeedCredit")));
        onUpgrade?.();
      } else {
        toast.error(errorText(error, t("studio.errUploadFailed")));
      }
      if (error?.response?.status === 429) refreshFreeStatus();
    } finally {
      setSubmitting(false);
    }
  };

  // Follow the job until it's done.
  const jobId = job?.id;
  useEffect(() => {
    if (!jobId || !active) return undefined;
    let failures = 0;
    let busy = false;
    const timer = window.setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const response = await axios.get(`${API}/youtube/upload-jobs/${jobId}`);
        const next = response?.data?.job;
        if (!next) return;
        failures = 0;
        setJob(next);
        if (next.status === "succeeded") {
          toast.success(next?.result?.message || tNow("studio.videoUploaded"));
          track("upload_completed", { source: "quick_upload" });
          trackOnce("smb_first_upload", "first_upload", { source: "quick_upload" });
        } else if (next.status === "failed" || next.status === "cancelled") {
          refreshFreeStatus();
        }
      } catch (error) {
        failures += 1;
        const code = error?.response?.status;
        if (code === 401 || code === 403 || code === 404 || failures >= 4) {
          setJob((current) => ({ ...current, status: "failed", error: tNow("studio.errLostJob") }));
        }
      } finally {
        busy = false;
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [API, jobId, active, refreshFreeStatus]);

  const startOver = () => {
    setJob(null);
    setAudioFile(null);
    setAudioFileId("");
    setImageFile(null);
    setImageFileId("");
    setImagePreview("");
    setPreviewOpen(false);
    setTitle("");
    setAutoTitle("");
    if (audioInput.current) audioInput.current.value = "";
    if (imageInput.current) imageInput.current.value = "";
    refreshFreeStatus();
  };

  const left = Number(freeStatus?.left_today ?? 0);
  const limit = Number(freeStatus?.daily_limit ?? 0);
  const costLine =
    path === "free"
      ? t("studio.quickFreeLeft", { left, limit })
      : freeStatus && !freeStatus.slots_full
        ? t("studio.quickFreeUsedUp", { limit })
        : t("studio.quickUsesCredit");

  if (job) {
    const progress = Math.max(0, Math.min(100, Number(job.progress) || 0));
    const videoUrl = job.result?.video_url;
    return (
      <section className="qu-card" aria-live="polite" data-tour="quick-upload">
        {active ? (
          <UploadJobProgress
            title={t("studio.quickMaking")}
            stageText={job.message || t("studio.quickRendering")}
            progress={progress}
            stageKey={job.stage || ""}
          />
        ) : job.status === "succeeded" ? (
          <div className="qu-done">
            <b>{t("studio.quickDone")}</b>
            <div className="qu-done-actions">
              {videoUrl ? (
                <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="smb-btn smb-btn--pri smb-btn--sm">
                  <Youtube className="h-4 w-4" />
                  {t("studio.quickWatch")}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
              <Button variant="outline" className="smb-btn smb-btn--sec smb-btn--sm" onClick={startOver}>
                {t("studio.quickAnother")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="qu-done">
            <b>{t("studio.quickFailed")}</b>
            <span className="qu-muted">{job.error || t("studio.errYouTubeUpload")}</span>
            <div className="qu-done-actions">
              <Button className="smb-btn smb-btn--pri smb-btn--sm" onClick={() => setJob(null)}>
                {t("studio.quickTryAgain")}
              </Button>
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <form
      className={`qu-card ${dragOver ? "is-drag" : ""}`}
      onSubmit={submit}
      onKeyDown={(e) => {
        // Enter in a text box would submit the form and start an upload. Only the Upload button does that.
        if (e.key === "Enter" && e.target?.tagName === "INPUT") e.preventDefault();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
      data-tour="quick-upload"
    >
      <div className="qu-head">
        <div className="min-w-0">
          <h2 className="qu-title">
            <Zap className="h-4 w-4" aria-hidden="true" />
            {t("studio.quickHeading")}
          </h2>
          <p className="qu-muted">{t("studio.quickSub")}</p>
        </div>
        {!youtubeConnected ? (
          <Button type="button" onClick={onConnectYouTube} className="smb-btn smb-btn--pri smb-btn--sm whitespace-nowrap">
            <Youtube className="h-4 w-4" />
            {t("workflow.connectYoutube")}
          </Button>
        ) : null}
      </div>

      <div className="qu-files">
        <button type="button" className={`qu-drop ${imageFile ? "has-file" : ""}`} onClick={() => imageInput.current?.click()}>
          {imagePreview ? <img src={imagePreview} alt="" className="qu-thumb" /> : <ImageIcon className="h-6 w-6" aria-hidden="true" />}
          <span className="qu-drop-text">
            <b>{imageFile ? imageFile.name : t("studio.quickPickImage")}</b>
            <span className="qu-muted">
              {imageProgress !== null ? `${imageProgress}%` : imageFile ? t("studio.quickTapToSwap") : t("studio.quickImageHint")}
            </span>
          </span>
        </button>
        <button type="button" className={`qu-drop ${audioFile ? "has-file" : ""}`} onClick={() => audioInput.current?.click()}>
          <Music className="h-6 w-6" aria-hidden="true" />
          <span className="qu-drop-text">
            <b>{audioFile ? audioFile.name : t("studio.quickPickBeat")}</b>
            <span className="qu-muted">
              {audioProgress !== null ? `${audioProgress}%` : audioFile ? t("studio.quickTapToSwap") : t("studio.quickBeatHint")}
            </span>
          </span>
        </button>
        <input ref={imageInput} type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => pickImage(e.target.files?.[0])} />
        <input ref={audioInput} type="file" accept={AUDIO_ACCEPT} hidden onChange={(e) => pickAudio(e.target.files?.[0])} />
      </div>

      {imagePreview ? (
        <div className="qu-preview">
          <div className="qu-row">
            <button type="button" className="us-pill-btn" onClick={() => setPreviewOpen((v) => !v)} aria-expanded={previewOpen}>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {previewOpen ? t("studio.quickPreviewHide") : t("studio.quickPreview")}
            </button>
          </div>
          {previewOpen ? (
            <div className="qu-preview-body">
              <div className="qu-frame" role="img" aria-label={t("studio.quickPreviewAria")}>
                <img src={imagePreview} alt="" />
                {!showWatermark ? null : (
                  <span className="qu-wm" aria-hidden="true">{WATERMARK_TEXT}</span>
                )}
              </div>
              {audioPreview ? (
                <audio src={audioPreview} controls preload="metadata" aria-label={t("studio.quickPreviewAudio")} />
              ) : (
                <span className="qu-muted">{t("studio.quickPreviewNoBeat")}</span>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      <label className="us-field">
        <span className="us-label">
          {t("studio.title")}
          <span className={`us-count ${title.length > TITLE_LIMIT ? "is-over" : ""}`}>
            {title.length}/{TITLE_LIMIT}
          </span>
        </span>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("studio.titlePlaceholder")} className="us-input us-input--lg" />
      </label>

      <div className="us-field">
        <span className="us-label">
          {t("studio.description")}
          <span className={`us-count ${description.length > DESCRIPTION_LIMIT ? "is-over" : ""}`}>
            {description.length}/{DESCRIPTION_LIMIT}
          </span>
        </span>
        <DescriptionTemplateSelect value={descriptionChoice} onChange={pickDescription} descriptions={descriptions} />
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={6}
          placeholder={t("studio.quickDescriptionPlaceholder")}
          className="us-input us-textarea"
          aria-label={t("studio.description")}
        />
        <div className="qu-row">
          <span className="qu-muted">{t("studio.quickEditFreely")}</span>
          {description.trim() && !savedDescriptionId(descriptionChoice) ? (
            templateNameOpen ? (
              <span className="qu-save">
                <Input
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder={t("studio.quickTemplateName")}
                  className="us-input qu-save-name"
                  aria-label={t("studio.quickTemplateName")}
                  autoFocus
                  maxLength={100}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (!savingTemplate) saveTemplate();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      setTemplateNameOpen(false);
                    }
                  }}
                />
                <Button type="button" className="smb-btn smb-btn--sec smb-btn--sm qu-save-btn" onClick={saveTemplate} disabled={savingTemplate}>
                  {t("studio.quickSave")}
                </Button>
              </span>
            ) : (
              <button type="button" className="us-pill-btn" onClick={() => setTemplateNameOpen(true)}>
                <Save className="h-3.5 w-3.5" />
                {t("studio.quickSaveTemplate")}
              </button>
            )
          ) : null}
        </div>
      </div>

      <div className="us-field">
        <span className="us-label" id="qu-tags-label">{t("studio.quickTagsOptional")}</span>
        <TagSetPicker
          labelId="qu-tags-label"
          tagHistory={tagHistory}
          selectedTagsId={tagsId}
          onSelect={setTagsId}
          onTagRunAdded={onTagRunAdded}
          api={API}
          uploadTitle={title}
          beatName={titleFromFileName(audioFile?.name || "")}
          formatLabel={(query) => (query ? query.replace(/\([^)]*\)/g, "").trim() || query : t("studio.untitled"))}
        />
        <Input
          value={typedTags}
          onChange={(e) => setTypedTags(e.target.value)}
          placeholder={t("studio.quickTypeTags")}
          className="us-input"
          aria-label={t("studio.quickTypeTags")}
        />
        {tags.length ? <span className="qu-muted">{t("studio.tagsGoOnUpload", { count: tags.length })}</span> : null}
        {tagsAvailable > tags.length ? (
          <span className="qu-muted" role="status">{t("studio.quickTagsCut", { used: tags.length, total: tagsAvailable })}</span>
        ) : null}
      </div>

      <div className="us-field">
        <span className="us-label">{t("studio.visibility")}</span>
        <StudioSeg
          label={t("studio.visibility")}
          value={privacy}
          onChange={setPrivacy}
          options={[
            { value: "public", label: t("studio.privacyPublic"), icon: Globe },
            { value: "unlisted", label: t("studio.privacyUnlisted"), icon: Link2 },
            { value: "private", label: t("studio.privacyPrivate"), icon: EyeOff },
          ]}
        />
      </div>

      <div className="us-row qu-watermark">
        <div className="us-row-text">
          <b>{t("studio.removeWatermark")}</b>
          <span>{canRemoveWatermark ? t("studio.watermarkPaid") : t("studio.quickWatermarkLocked")}</span>
        </div>
        <StudioSwitch checked={removeWatermark && canRemoveWatermark} onChange={toggleWatermark} label={t("studio.removeWatermark")} />
      </div>

      <div className={`qu-move ${moveOpen ? "is-open" : ""}`}>
        <button type="button" className="qu-move-head" onClick={() => setMoveOpen((v) => !v)} aria-expanded={moveOpen}>
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span className="min-w-0">
            <b>{t("studio.quickMakeItMove")}</b>
            <span className="qu-muted">{t("studio.quickMakeItMoveSub")}</span>
          </span>
          <ChevronDown className="h-4 w-4 qu-chev" aria-hidden="true" />
        </button>
        {moveOpen ? (
          <div className="qu-move-body">
            <p className="qu-muted">{t("studio.quickMoveBody")}</p>
            <Button type="button" variant="outline" className="smb-btn smb-btn--sec smb-btn--sm" onClick={openStudio} disabled={filesBusy}>
              {t("studio.quickOpenStudio")}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="qu-foot">
        <span className="qu-muted">{youtubeConnected ? costLine : t("studio.quickConnectFirst")}</span>
        <Button type="submit" className="smb-btn smb-btn--pri qu-upload" disabled={!canUpload}>
          <Upload className="h-4 w-4" />
          {submitting ? t("studio.quickStarting") : t("studio.quickUpload")}
        </Button>
      </div>
    </form>
  );
};

export default QuickUpload;
