import React, { useMemo, useRef, useState } from "react";
import { AudioLines, CheckCircle2, Circle, Cloud, Crop, ImagePlus, Link2, Loader2, Music, Plus, Star, Trash2, Upload, X, Youtube } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DialogClose, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SpotlightCard from "@/components/profile/SpotlightCard";
import { canReposition, fileFromDataUrl } from "@/components/profile/BannerCropper";
import { AVATAR_CHOICES, DEFAULT_AVATAR_URL } from "@/components/profile/avatarChoices";
import {
  AVATAR_MAX_BYTES,
  BANNER_MAX_BYTES,
  BIO_MAX,
  IMAGE_TYPES,
  SOCIAL_PLATFORMS,
  SUGGESTED_TAGS,
  TAG_MAX_COUNT,
  TOP_BEAT_EXTENSIONS,
  TOP_BEAT_MAX_BYTES,
  addTags,
  formatBytes,
  hasTag,
  isCustomPhoto,
  normalizeSocialLink,
  removeTag,
  spotlightChecklist,
  topBeatStatus,
} from "@/components/profile/spotlightProfile";
import { useI18n } from "@/lib/i18n";
import "@/components/profile/profileEditor.css";

const InstagramGlyph = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
  </svg>
);

// Text that comes from spotlightProfile / avatarChoices in English, translated here by id.
const CHECK_TEXT = {
  photo: ["spotlight.checkPhotoLabel", "spotlight.checkPhotoHint"],
  bio: ["spotlight.checkBioLabel", "spotlight.checkBioHint"],
  beat: ["spotlight.checkBeatLabel", "spotlight.checkBeatHint"],
  tags: ["spotlight.checkTagsLabel", "spotlight.checkTagsHint"],
  youtube: ["spotlight.checkYoutubeLabel", "spotlight.checkYoutubeHint"],
};
const SECTION_TEXT = {
  Underground: "spotlight.sectionUnderground",
  Featured: "spotlight.sectionFeatured",
  Trending: "spotlight.sectionTrending",
  New: "spotlight.sectionNew",
  Network: "spotlight.sectionNetwork",
};
const AVATAR_TEXT = {
  Blue: "spotlight.colorBlue",
  Red: "spotlight.colorRed",
  Green: "spotlight.colorGreen",
  Orange: "spotlight.colorOrange",
  Gold: "spotlight.colorGold",
  Purple: "spotlight.colorPurple",
};

const PLATFORM_ICONS = {
  youtube: Youtube,
  instagram: InstagramGlyph,
  tiktok: Music,
  beatstars: Star,
  traktrain: AudioLines,
  soundcloud: Cloud,
};

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Scroll a field into view inside the dialog and put the cursor in it.
export function jumpToField(id) {
  const el = typeof document !== "undefined" ? document.getElementById(id) : null;
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
}

// A picture or audio target: drop a file on it, or use its button.
function useDropZone(onFile, disabled) {
  const [over, setOver] = useState(false);
  const handlers = {
    onDragEnter: (e) => { e.preventDefault(); if (!disabled) setOver(true); },
    onDragOver: (e) => { e.preventDefault(); },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); },
    onDrop: (e) => {
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer?.files?.[0];
      if (file && !disabled) onFile(file);
    },
  };
  return [over, handlers];
}

function HiddenFileInput({ inputRef, accept, onFile }) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      tabIndex={-1}
      aria-hidden="true"
      style={{ display: "none" }}
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) onFile(file);
      }}
    />
  );
}

function Section({ id, title, hint, children }) {
  return (
    <section className="pe-sec" aria-labelledby={id}>
      <div className="pe-sec-head">
        <h3 id={id} className="pe-sec-title">{title}</h3>
        {hint ? <p className="pe-help">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export default function SpotlightProfileEditor({
  isAuthenticated,
  youtubeConnected,
  connectingYouTube,
  onConnectYouTube,
  onSignIn,
  form,
  setForm,
  baseProducer,
  placement,
  topBeat,
  uploading = {},
  onAvatarFile,
  onBannerFile,
  onBeatFile,
  saving,
  dirty,
  onSave,
  verification,
  verificationStatus,
}) {
  const { t } = useI18n();
  const textFor = (map, value) => (map[value] ? t(map[value]) : value);
  const avatarInput = useRef(null);
  const bannerInput = useRef(null);
  const beatInput = useRef(null);
  const tagInput = useRef(null);
  const [tagDraft, setTagDraft] = useState("");
  const [tagError, setTagError] = useState(null);
  const beat = topBeatStatus(form.top_beat_url, topBeat);
  const [beatMode, setBeatMode] = useState(beat.kind === "audio" ? "audio" : "link");
  const [avatarOver, avatarDrop] = useDropZone(onAvatarFile, uploading.avatar || !isAuthenticated);
  const [bannerOver, bannerDrop] = useDropZone(onBannerFile, uploading.banner || !isAuthenticated);
  const [beatOver, beatDrop] = useDropZone(onBeatFile, uploading.beat || !isAuthenticated);

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const setLink = (key, value) => setForm((prev) => ({ ...prev, social_links: { ...(prev.social_links || {}), [key]: value } }));

  const links = useMemo(
    () => Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [p.key, normalizeSocialLink(p.key, form.social_links?.[p.key])])),
    [form.social_links]
  );
  const checklist = useMemo(() => spotlightChecklist(form, topBeat), [form, topBeat]);
  const doneCount = checklist.filter((i) => i.done).length;

  // The card exactly as Spotlight draws it, with what's typed here in place of what's saved.
  const preview = useMemo(() => {
    const youtube = links.youtube?.error ? "" : links.youtube?.url || "";
    const beatUrl = ["empty", "invalid"].includes(beat.kind) ? "" : beat.url;
    return {
      ...(baseProducer || {}),
      username: baseProducer?.username || t("spotlight.previewYou"),
      avatar_url: form.avatar_url || DEFAULT_AVATAR_URL,
      bio: form.bio,
      tags: form.tags,
      social_links: { youtube },
      top_beat_url: beatUrl,
      top_beat: beat.kind === "audio" ? topBeat : null,
    };
  }, [baseProducer, form.avatar_url, form.bio, form.tags, links.youtube, beat.kind, beat.url, topBeat, t]);

  const commitTags = (raw) => {
    const { tags, error } = addTags(form.tags, raw);
    set({ tags });
    setTagError(error);
    setTagDraft("");
  };

  const save = () => {
    const problems = [];
    SOCIAL_PLATFORMS.forEach((p) => {
      if (links[p.key]?.error) problems.push({ target: `pe-social-${p.key}`, message: `${p.label}: ${links[p.key].error}` });
    });
    if (beat.kind === "invalid") problems.push({ target: "pe-beat", message: t("spotlight.topBeatProblem", { error: beat.error }) });
    if (problems.length) {
      toast.error(problems[0].message);
      jumpToField(problems[0].target);
      return;
    }
    onSave();
  };

  const placementSections = placement?.listed ? placement.sections.map((name) => textFor(SECTION_TEXT, name)).join(", ") : "";
  const placementText = placement?.listed
    ? placement.networkRank
      ? t("spotlight.placementRanked", { sections: placementSections, rank: placement.networkRank })
      : t("spotlight.placementListed", { sections: placementSections })
    : t("spotlight.placementNotListed");

  return (
    <div className="pe-shell">
      <DialogHeader className="pe-head">
        <DialogTitle>{t("spotlight.editorTitle")}</DialogTitle>
        <DialogDescription>
          {t("spotlight.editorDesc")}
        </DialogDescription>
      </DialogHeader>

      <div className="pe-body">

        <div className="pe-form">
          {!isAuthenticated && (
            <div className="pe-notice">
              <p className="pe-notice-title">{t("spotlight.signInFirst")}</p>
              <p>{t("spotlight.signInFirstDesc")}</p>
              <button type="button" className="smb-btn smb-btn--pri smb-btn--sm pe-btn" onClick={onSignIn}>{t("spotlight.goToSignIn")}</button>
            </div>
          )}
          {isAuthenticated && !youtubeConnected && (
            <div className="pe-notice">
              <p className="pe-notice-title">{t("spotlight.connectGoogleYouTube")}</p>
              <p>{t("spotlight.connectGoogleYouTubeDesc")}</p>
              <button type="button" className="smb-btn smb-btn--sec smb-btn--sm pe-btn" onClick={onConnectYouTube} disabled={connectingYouTube}>
                {connectingYouTube ? t("spotlight.connecting") : t("spotlight.connectGoogleAccount")}
              </button>
            </div>
          )}

          <Section id="pe-sec-look" title={t("spotlight.photoAndBanner")} hint={t("spotlight.photoAndBannerHint")}>
            <div className="pe-field">
              <span className="pe-label" id="pe-avatar-label">{t("spotlight.profilePhoto")}</span>
              <div className={`pe-drop pe-drop--avatar${avatarOver ? " is-over" : ""}`} {...avatarDrop}>
                <img src={form.avatar_url || DEFAULT_AVATAR_URL} alt={t("spotlight.yourProfilePhoto")} className="pe-avatar-img" />
                <div className="pe-drop-copy">
                  <button
                    id="pe-avatar-upload"
                    type="button"
                    className="smb-btn smb-btn--sec smb-btn--sm pe-btn"
                    onClick={() => avatarInput.current?.click()}
                    disabled={uploading.avatar || !isAuthenticated}
                    aria-describedby="pe-avatar-help"
                  >
                    {uploading.avatar ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                    {uploading.avatar ? t("spotlight.uploading") : isCustomPhoto(form.avatar_url) ? t("spotlight.changePhoto") : t("spotlight.uploadPhoto")}
                  </button>
                  <p id="pe-avatar-help" className="pe-help">{t("spotlight.avatarHelp", { size: formatBytes(AVATAR_MAX_BYTES) })}</p>
                </div>
                <HiddenFileInput inputRef={avatarInput} accept={IMAGE_TYPES.join(",")} onFile={onAvatarFile} />
              </div>
              <div className="pe-swatches" role="radiogroup" aria-label={t("spotlight.orColorAvatar")}>
                <span className="pe-help">{t("spotlight.orAColor")}</span>
                {AVATAR_CHOICES.map((avatar) => {
                  const selected = form.avatar_url === avatar.url;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={t("spotlight.colorAvatar", { color: textFor(AVATAR_TEXT, avatar.label) })}
                      title={textFor(AVATAR_TEXT, avatar.label)}
                      className={`pe-swatch${selected ? " is-on" : ""}`}
                      onClick={() => set({ avatar_url: avatar.url })}
                    >
                      <img src={avatar.url} alt="" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pe-field">
              <span className="pe-label">{t("spotlight.banner")}</span>
              <div className={`pe-drop pe-drop--banner${bannerOver ? " is-over" : ""}`} {...bannerDrop}>
                <div className="pe-banner-frame">
                  {form.banner_url ? (
                    <img src={form.banner_url} alt={t("spotlight.yourBanner")} className="pe-banner-img" />
                  ) : (
                    <span className="pe-banner-empty"><ImagePlus className="h-5 w-5" aria-hidden="true" />{t("spotlight.noBanner")}</span>
                  )}
                </div>
                <div className="pe-drop-row">
                  <button
                    id="pe-banner-upload"
                    type="button"
                    className="smb-btn smb-btn--sec smb-btn--sm pe-btn"
                    onClick={() => bannerInput.current?.click()}
                    disabled={uploading.banner || !isAuthenticated}
                    aria-describedby="pe-banner-help"
                  >
                    {uploading.banner ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                    {uploading.banner ? t("spotlight.uploading") : form.banner_url ? t("spotlight.changeBanner") : t("spotlight.uploadBanner")}
                  </button>
                  {canReposition(form.banner_url) ? (
                    <button
                      type="button"
                      className="smb-btn smb-btn--ghost smb-btn--sm pe-btn"
                      onClick={() => onBannerFile(fileFromDataUrl(form.banner_url))}
                      disabled={uploading.banner || !isAuthenticated}
                    >
                      <Crop className="h-4 w-4" aria-hidden="true" />{t("spotlight.cropReposition")}
                    </button>
                  ) : null}
                  {form.banner_url ? (
                    <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm pe-btn" onClick={() => set({ banner_url: "" })}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />{t("spotlight.remove")}
                    </button>
                  ) : null}
                </div>
                <p id="pe-banner-help" className="pe-help">
                  {t("spotlight.bannerHelp", { size: formatBytes(BANNER_MAX_BYTES) })}
                </p>
                <HiddenFileInput inputRef={bannerInput} accept={IMAGE_TYPES.join(",")} onFile={onBannerFile} />
              </div>
            </div>
          </Section>

          <Section id="pe-sec-about" title={t("spotlight.aboutYou")}>
            <div className="pe-field">
              <div className="pe-label-row">
                <label className="pe-label" htmlFor="pe-bio">{t("spotlight.bio")}</label>
                <span className="pe-count" aria-live="polite">{(form.bio || "").length}/{BIO_MAX}</span>
              </div>
              <Textarea
                id="pe-bio"
                rows={3}
                maxLength={BIO_MAX}
                placeholder={t("spotlight.bioPlaceholder")}
                value={form.bio}
                onChange={(e) => set({ bio: e.target.value })}
                aria-describedby="pe-bio-help"
              />
              <p id="pe-bio-help" className="pe-help">{t("spotlight.bioHelp")}</p>
            </div>

            <div className="pe-field">
              <div className="pe-label-row">
                <label className="pe-label" htmlFor="pe-tags">{t("spotlight.tags")}</label>
                <span className="pe-count">{form.tags.length}/{TAG_MAX_COUNT}</span>
              </div>
              <div className="pe-tags" onClick={(e) => { if (e.target === e.currentTarget) tagInput.current?.focus(); }}>
                {form.tags.map((tag) => (
                  <span key={tag} className="pe-chip">
                    {tag}
                    <button type="button" className="pe-chip-x" aria-label={t("spotlight.removeTag", { tag })} onClick={() => set({ tags: removeTag(form.tags, tag) })}>
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                <input
                  ref={tagInput}
                  id="pe-tags"
                  className="pe-tags-input"
                  value={tagDraft}
                  placeholder={form.tags.length ? t("spotlight.addAnother") : t("spotlight.typeGenre")}
                  aria-describedby="pe-tags-help"
                  enterKeyHint="done"
                  autoComplete="off"
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.includes(",")) commitTags(value);
                    else setTagDraft(value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (tagDraft.trim()) commitTags(tagDraft);
                    } else if (e.key === "Backspace" && !tagDraft && form.tags.length) {
                      set({ tags: form.tags.slice(0, -1) });
                    }
                  }}
                  onBlur={() => { if (tagDraft.trim()) commitTags(tagDraft); }}
                />
              </div>
              <p id="pe-tags-help" className={`pe-help${tagError ? " pe-help--bad" : ""}`} aria-live="polite">
                {tagError || t("spotlight.tagsHelp")}
              </p>
              {form.tags.length < TAG_MAX_COUNT ? (
                <div className="pe-suggest" aria-label={t("spotlight.suggestedTags")}>
                  {SUGGESTED_TAGS.filter((tag) => !hasTag(form.tags, tag)).slice(0, 8).map((tag) => (
                    <button key={tag} type="button" className="pe-suggest-chip" onClick={() => commitTags(tag)} aria-label={t("spotlight.addTag", { tag })}>
                      <Plus className="h-3 w-3" aria-hidden="true" />{tag}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </Section>

          <Section id="pe-sec-beat" title={t("spotlight.topBeat")} hint={t("spotlight.topBeatSectionHint")}>
            <div className="pe-seg" role="group" aria-label={t("spotlight.topBeatSource")}>
              <button type="button" aria-pressed={beatMode === "link"} className={beatMode === "link" ? "is-on" : ""} onClick={() => setBeatMode("link")}>
                <Link2 className="h-4 w-4" aria-hidden="true" />{t("spotlight.pasteLink")}
              </button>
              <button type="button" aria-pressed={beatMode === "audio"} className={beatMode === "audio" ? "is-on" : ""} onClick={() => setBeatMode("audio")}>
                <Upload className="h-4 w-4" aria-hidden="true" />{t("spotlight.uploadAudio")}
              </button>
            </div>

            {beatMode === "link" ? (
              <div className="pe-field">
                <label className="pe-label" htmlFor="pe-beat">{t("spotlight.beatLink")}</label>
                <div className="pe-input-row">
                  <Input
                    id="pe-beat"
                    inputMode="url"
                    autoComplete="off"
                    placeholder={t("spotlight.beatLinkPlaceholder")}
                    value={beat.kind === "audio" ? "" : form.top_beat_url}
                    onChange={(e) => set({ top_beat_url: e.target.value })}
                    aria-invalid={beat.kind === "invalid" || undefined}
                    aria-describedby="pe-beat-help"
                  />
                  {form.top_beat_url && beat.kind !== "audio" ? (
                    <button type="button" className="pe-icon-btn" aria-label={t("spotlight.clearBeatLink")} onClick={() => set({ top_beat_url: "" })}>
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
                <div id="pe-beat-help" aria-live="polite">
                  {beat.kind === "youtube" ? (
                    <div className="pe-beat-found">
                      <img src={beat.thumbnail} alt="" className="pe-beat-thumb" loading="lazy" />
                      <p className="pe-help pe-help--ok">{t("spotlight.ytFound")}</p>
                    </div>
                  ) : beat.kind === "link" ? (
                    <p className={`pe-help${beat.warning ? " pe-help--warn" : ""}`}>{beat.warning || t("spotlight.linkOpensNewTab")}</p>
                  ) : beat.kind === "audio-link" ? (
                    <p className="pe-help pe-help--ok">{t("spotlight.directAudio")}</p>
                  ) : beat.kind === "invalid" ? (
                    <p className="pe-help pe-help--bad">{beat.error}</p>
                  ) : beat.kind === "audio" ? (
                    <p className="pe-help">{t("spotlight.uploadedBeatStays", { title: beat.title })}</p>
                  ) : (
                    <p className="pe-help">{t("spotlight.ytWorksBest")}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="pe-field">
                <span className="pe-label">{t("spotlight.audioFile")}</span>
                <div className={`pe-drop pe-drop--beat${beatOver ? " is-over" : ""}`} {...beatDrop}>
                  {beat.kind === "audio" ? (
                    <div className="pe-beat-file">
                      <Music className="h-5 w-5" aria-hidden="true" />
                      <span className="pe-beat-title">{beat.title}</span>
                      <span className="pe-help pe-help--ok">{t("spotlight.playsOnCard")}</span>
                    </div>
                  ) : topBeat?.kind === "audio" && !form.top_beat_url ? (
                    <p className="pe-help pe-help--warn">{t("spotlight.beatWillBeRemoved")}</p>
                  ) : null}
                  <div className="pe-drop-row">
                    <button
                      id="pe-beat"
                      type="button"
                      className="smb-btn smb-btn--sec smb-btn--sm pe-btn"
                      onClick={() => beatInput.current?.click()}
                      disabled={uploading.beat || !isAuthenticated}
                      aria-describedby="pe-beat-audio-help"
                    >
                      {uploading.beat ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                      {uploading.beat ? t("spotlight.uploading") : beat.kind === "audio" ? t("spotlight.replaceFile") : t("spotlight.chooseAudio")}
                    </button>
                    {beat.kind === "audio" ? (
                      <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm pe-btn" onClick={() => set({ top_beat_url: "" })}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />{t("spotlight.remove")}
                      </button>
                    ) : null}
                  </div>
                  <p id="pe-beat-audio-help" className="pe-help">
                    {t("spotlight.beatFileHelp", { formats: TOP_BEAT_EXTENSIONS.map((x) => x.toUpperCase()).join(", "), size: formatBytes(TOP_BEAT_MAX_BYTES) })}
                  </p>
                  <HiddenFileInput inputRef={beatInput} accept={TOP_BEAT_EXTENSIONS.map((x) => `.${x}`).join(",") + ",audio/*"} onFile={onBeatFile} />
                </div>
              </div>
            )}
          </Section>

          <Section
            id="pe-sec-links"
            title={t("spotlight.links")}
            hint={t("spotlight.linksHint")}
          >
            <div className="pe-social">
              {SOCIAL_PLATFORMS.map((p) => {
                const Icon = PLATFORM_ICONS[p.key];
                const result = links[p.key] || {};
                const helpId = `pe-social-${p.key}-help`;
                const note = result.error
                  ? { text: result.error, tone: "bad" }
                  : result.warning
                    ? { text: result.warning, tone: "warn" }
                    : result.fromHandle
                      ? { text: t("spotlight.savesAs", { url: result.url }), tone: "" }
                      : null;
                return (
                  <div key={p.key} className="pe-social-row">
                    <label htmlFor={`pe-social-${p.key}`} className={`pe-social-label pe-social-label--${p.key}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {p.label}
                    </label>
                    <div className="pe-social-input">
                      <Input
                        id={`pe-social-${p.key}`}
                        inputMode="url"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder={p.placeholder}
                        value={form.social_links?.[p.key] || ""}
                        onChange={(e) => setLink(p.key, e.target.value)}
                        aria-invalid={Boolean(result.error) || undefined}
                        aria-describedby={note ? helpId : undefined}
                      />
                      {note ? <p id={helpId} className={`pe-help${note.tone ? ` pe-help--${note.tone}` : ""}`}>{note.text}</p> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>

          {verification ? (
            <details className="pe-details">
              <summary>
                <span>{t("spotlight.verification")}</span>
                <span className="pe-help">{verificationStatus}</span>
              </summary>
              <div className="pe-details-body">{verification}</div>
            </details>
          ) : null}
        </div>
        <aside className="pe-aside" aria-label={t("spotlight.previewAndChecklist")}>
          <div className="pe-aside-inner">
            <p className="pe-kicker">{t("spotlight.livePreview")}</p>
            <div className="pe-preview" role="group" aria-label={t("spotlight.cardAsItWillLook")}>
              <SpotlightCard producer={preview} preview layout="card" />
            </div>
            {isAuthenticated ? <p className="pe-help pe-placement">{placementText}</p> : null}

            <div className="pe-check">
              <div className="pe-check-head">
                <span className="pe-check-title">{t("spotlight.makeItStandOut")}</span>
                <span className="pe-check-count">{doneCount}/{checklist.length}</span>
              </div>
              <div className="pe-meter" role="progressbar" aria-valuemin={0} aria-valuemax={checklist.length} aria-valuenow={doneCount} aria-label={t("spotlight.profileChecklist")}>
                <span style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
              </div>
              <ul className="pe-check-list">
                {checklist.map((item) => (
                  <li key={item.id}>
                    <button type="button" className={`pe-check-item${item.done ? " is-done" : ""}`} onClick={() => jumpToField(item.target)}>
                      {item.done ? <CheckCircle2 className="pe-check-ico" aria-hidden="true" /> : <Circle className="pe-check-ico" aria-hidden="true" />}
                      <span className="pe-check-text">
                        <span className="pe-check-label">{CHECK_TEXT[item.id] ? t(CHECK_TEXT[item.id][0]) : item.label}<span className="sr-only">{item.done ? ` ${t("spotlight.checkDone")}` : ` ${t("spotlight.checkNotYet")}`}</span></span>
                        {!item.done ? <span className="pe-check-hint">{CHECK_TEXT[item.id] ? t(CHECK_TEXT[item.id][1]) : item.hint}</span> : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="pe-help">
                {t("spotlight.rankingNote")}
              </p>
            </div>
          </div>
        </aside>
      </div>

      <div className="pe-foot">
        <p className="pe-foot-note" aria-live="polite">
          {dirty ? t("spotlight.unsavedChanges") : t("spotlight.uploadsSaveRightAway")}
        </p>
        <div className="pe-foot-actions">
          <DialogClose asChild>
            <button type="button" className="smb-btn smb-btn--sec pe-btn">{t("spotlight.close")}</button>
          </DialogClose>
          <button type="button" className="smb-btn smb-btn--pri pe-btn" onClick={save} disabled={saving || !isAuthenticated}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {saving ? t("spotlight.saving") : t("spotlight.saveProfile")}
          </button>
        </div>
      </div>
    </div>
  );
}
