import React, { useMemo, useRef, useState } from "react";
import { CheckCircle2, Circle, Cloud, ImagePlus, Link2, Loader2, Music, Plus, Star, Trash2, Upload, X, Youtube } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DialogClose, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SpotlightCard from "@/components/profile/SpotlightCard";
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
import "@/components/profile/profileEditor.css";

const InstagramGlyph = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
  </svg>
);

const PLATFORM_ICONS = { youtube: Youtube, instagram: InstagramGlyph, tiktok: Music, beatstars: Star, soundcloud: Cloud };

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
      username: baseProducer?.username || "you",
      avatar_url: form.avatar_url || DEFAULT_AVATAR_URL,
      bio: form.bio,
      tags: form.tags,
      social_links: { youtube },
      top_beat_url: beatUrl,
      top_beat: beat.kind === "audio" ? topBeat : null,
    };
  }, [baseProducer, form.avatar_url, form.bio, form.tags, links.youtube, beat.kind, beat.url, topBeat]);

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
    if (beat.kind === "invalid") problems.push({ target: "pe-beat", message: `Top beat: ${beat.error}` });
    if (problems.length) {
      toast.error(problems[0].message);
      jumpToField(problems[0].target);
      return;
    }
    onSave();
  };

  const placementText = placement?.listed
    ? `You're showing in ${placement.sections.join(", ")}${placement.networkRank ? ` · #${placement.networkRank} in the network` : ""}.`
    : "You're not on the list yet. It rebuilds about once a minute and shows the 12 newest producers plus the top 120 by score.";

  return (
    <div className="pe-shell">
      <DialogHeader className="pe-head">
        <DialogTitle>Your Spotlight profile</DialogTitle>
        <DialogDescription>
          Every producer with a profile is listed in Spotlight, so nothing here is required. These are what make people open your card.
        </DialogDescription>
      </DialogHeader>

      <div className="pe-body">

        <div className="pe-form">
          {!isAuthenticated && (
            <div className="pe-notice">
              <p className="pe-notice-title">Sign in first</p>
              <p>Public visitors can browse Producer Spotlight, but only signed-in users can create or edit a profile.</p>
              <button type="button" className="smb-btn smb-btn--pri smb-btn--sm pe-btn" onClick={onSignIn}>Go to Sign In</button>
            </div>
          )}
          {isAuthenticated && !youtubeConnected && (
            <div className="pe-notice">
              <p className="pe-notice-title">Connect Google / YouTube</p>
              <p>Your profile can exist without Google, but connecting YouTube improves identity and stats coverage.</p>
              <button type="button" className="smb-btn smb-btn--sec smb-btn--sm pe-btn" onClick={onConnectYouTube} disabled={connectingYouTube}>
                {connectingYouTube ? "Connecting..." : "Connect Google Account"}
              </button>
            </div>
          )}

          <Section id="pe-sec-look" title="Photo and banner" hint="Uploads save as soon as they finish.">
            <div className="pe-field">
              <span className="pe-label" id="pe-avatar-label">Profile photo</span>
              <div className={`pe-drop pe-drop--avatar${avatarOver ? " is-over" : ""}`} {...avatarDrop}>
                <img src={form.avatar_url || DEFAULT_AVATAR_URL} alt="Your profile photo" className="pe-avatar-img" />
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
                    {uploading.avatar ? "Uploading…" : isCustomPhoto(form.avatar_url) ? "Change photo" : "Upload photo"}
                  </button>
                  <p id="pe-avatar-help" className="pe-help">Drop an image here or choose one. JPG, PNG or WEBP, up to {formatBytes(AVATAR_MAX_BYTES)}.</p>
                </div>
                <HiddenFileInput inputRef={avatarInput} accept={IMAGE_TYPES.join(",")} onFile={onAvatarFile} />
              </div>
              <div className="pe-swatches" role="radiogroup" aria-label="Or use a color avatar">
                <span className="pe-help">Or a color:</span>
                {AVATAR_CHOICES.map((avatar) => {
                  const selected = form.avatar_url === avatar.url;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={`${avatar.label} avatar`}
                      title={avatar.label}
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
              <span className="pe-label">Banner</span>
              <div className={`pe-drop pe-drop--banner${bannerOver ? " is-over" : ""}`} {...bannerDrop}>
                <div className="pe-banner-frame">
                  {form.banner_url ? (
                    <img src={form.banner_url} alt="Your banner" className="pe-banner-img" />
                  ) : (
                    <span className="pe-banner-empty"><ImagePlus className="h-5 w-5" aria-hidden="true" />No banner yet</span>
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
                    {uploading.banner ? "Uploading…" : form.banner_url ? "Change banner" : "Upload banner"}
                  </button>
                  {form.banner_url ? (
                    <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm pe-btn" onClick={() => set({ banner_url: "" })}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />Remove
                    </button>
                  ) : null}
                </div>
                <p id="pe-banner-help" className="pe-help">
                  Shows at the top of your profile in the SendMyBeat app. Wide images (about 4:1) work best. JPG, PNG or WEBP, up to {formatBytes(BANNER_MAX_BYTES)}.
                </p>
                <HiddenFileInput inputRef={bannerInput} accept={IMAGE_TYPES.join(",")} onFile={onBannerFile} />
              </div>
            </div>
          </Section>

          <Section id="pe-sec-about" title="About you">
            <div className="pe-field">
              <div className="pe-label-row">
                <label className="pe-label" htmlFor="pe-bio">Bio</label>
                <span className="pe-count" aria-live="polite">{(form.bio || "").length}/{BIO_MAX}</span>
              </div>
              <Textarea
                id="pe-bio"
                rows={3}
                maxLength={BIO_MAX}
                placeholder="Dark trap and pluggnb. New beats every other day."
                value={form.bio}
                onChange={(e) => set({ bio: e.target.value })}
                aria-describedby="pe-bio-help"
              />
              <p id="pe-bio-help" className="pe-help">The first two lines show on your card. Say what you make and how often.</p>
            </div>

            <div className="pe-field">
              <div className="pe-label-row">
                <label className="pe-label" htmlFor="pe-tags">Tags</label>
                <span className="pe-count">{form.tags.length}/{TAG_MAX_COUNT}</span>
              </div>
              <div className="pe-tags" onClick={(e) => { if (e.target === e.currentTarget) tagInput.current?.focus(); }}>
                {form.tags.map((tag) => (
                  <span key={tag} className="pe-chip">
                    {tag}
                    <button type="button" className="pe-chip-x" aria-label={`Remove tag ${tag}`} onClick={() => set({ tags: removeTag(form.tags, tag) })}>
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                <input
                  ref={tagInput}
                  id="pe-tags"
                  className="pe-tags-input"
                  value={tagDraft}
                  placeholder={form.tags.length ? "Add another" : "Type a genre, press Enter"}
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
                {tagError || "Press Enter or a comma to add. Your first three show on your card."}
              </p>
              {form.tags.length < TAG_MAX_COUNT ? (
                <div className="pe-suggest" aria-label="Suggested tags">
                  {SUGGESTED_TAGS.filter((t) => !hasTag(form.tags, t)).slice(0, 8).map((t) => (
                    <button key={t} type="button" className="pe-suggest-chip" onClick={() => commitTags(t)} aria-label={`Add tag ${t}`}>
                      <Plus className="h-3 w-3" aria-hidden="true" />{t}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </Section>

          <Section id="pe-sec-beat" title="Top beat" hint="Adds a Top beat button to your card.">
            <div className="pe-seg" role="group" aria-label="Top beat source">
              <button type="button" aria-pressed={beatMode === "link"} className={beatMode === "link" ? "is-on" : ""} onClick={() => setBeatMode("link")}>
                <Link2 className="h-4 w-4" aria-hidden="true" />Paste a link
              </button>
              <button type="button" aria-pressed={beatMode === "audio"} className={beatMode === "audio" ? "is-on" : ""} onClick={() => setBeatMode("audio")}>
                <Upload className="h-4 w-4" aria-hidden="true" />Upload audio
              </button>
            </div>

            {beatMode === "link" ? (
              <div className="pe-field">
                <label className="pe-label" htmlFor="pe-beat">Beat link</label>
                <div className="pe-input-row">
                  <Input
                    id="pe-beat"
                    inputMode="url"
                    autoComplete="off"
                    placeholder="youtube.com/watch?v=… or a BeatStars / SoundCloud link"
                    value={beat.kind === "audio" ? "" : form.top_beat_url}
                    onChange={(e) => set({ top_beat_url: e.target.value })}
                    aria-invalid={beat.kind === "invalid" || undefined}
                    aria-describedby="pe-beat-help"
                  />
                  {form.top_beat_url && beat.kind !== "audio" ? (
                    <button type="button" className="pe-icon-btn" aria-label="Clear beat link" onClick={() => set({ top_beat_url: "" })}>
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
                <div id="pe-beat-help" aria-live="polite">
                  {beat.kind === "youtube" ? (
                    <div className="pe-beat-found">
                      <img src={beat.thumbnail} alt="" className="pe-beat-thumb" loading="lazy" />
                      <p className="pe-help pe-help--ok">YouTube video found. It opens from your card.</p>
                    </div>
                  ) : beat.kind === "link" ? (
                    <p className={`pe-help${beat.warning ? " pe-help--warn" : ""}`}>{beat.warning || "This page opens in a new tab from your card."}</p>
                  ) : beat.kind === "audio-link" ? (
                    <p className="pe-help pe-help--ok">Direct audio link. It plays right on your card.</p>
                  ) : beat.kind === "invalid" ? (
                    <p className="pe-help pe-help--bad">{beat.error}</p>
                  ) : beat.kind === "audio" ? (
                    <p className="pe-help">Your uploaded beat “{beat.title}” stays unless you paste a link here.</p>
                  ) : (
                    <p className="pe-help">A YouTube video works best. Saved when you press Save.</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="pe-field">
                <span className="pe-label">Audio file</span>
                <div className={`pe-drop pe-drop--beat${beatOver ? " is-over" : ""}`} {...beatDrop}>
                  {beat.kind === "audio" ? (
                    <div className="pe-beat-file">
                      <Music className="h-5 w-5" aria-hidden="true" />
                      <span className="pe-beat-title">{beat.title}</span>
                      <span className="pe-help pe-help--ok">Plays right on your card</span>
                    </div>
                  ) : topBeat?.kind === "audio" && !form.top_beat_url ? (
                    <p className="pe-help pe-help--warn">Your uploaded beat will be removed when you press Save.</p>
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
                      {uploading.beat ? "Uploading…" : beat.kind === "audio" ? "Replace file" : "Choose audio"}
                    </button>
                    {beat.kind === "audio" ? (
                      <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm pe-btn" onClick={() => set({ top_beat_url: "" })}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />Remove
                      </button>
                    ) : null}
                  </div>
                  <p id="pe-beat-audio-help" className="pe-help">
                    Drop a file here or choose one. {TOP_BEAT_EXTENSIONS.map((x) => x.toUpperCase()).join(", ")}, up to {formatBytes(TOP_BEAT_MAX_BYTES)}. Uploads save right away.
                  </p>
                  <HiddenFileInput inputRef={beatInput} accept={TOP_BEAT_EXTENSIONS.map((x) => `.${x}`).join(",") + ",audio/*"} onFile={onBeatFile} />
                </div>
              </div>
            )}
          </Section>

          <Section
            id="pe-sec-links"
            title="Links"
            hint="Type a handle like @you or paste a link. YouTube shows on your card and counts toward Trending; the others show on your profile in the app."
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
                      ? { text: `Saves as ${result.url}`, tone: "" }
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
                <span>Verification</span>
                <span className="pe-help">{verificationStatus}</span>
              </summary>
              <div className="pe-details-body">{verification}</div>
            </details>
          ) : null}
        </div>
        <aside className="pe-aside" aria-label="Preview and checklist">
          <div className="pe-aside-inner">
            <p className="pe-kicker">Live preview</p>
            <div className="pe-preview" role="group" aria-label="Your Spotlight card as it will look">
              <SpotlightCard producer={preview} preview />
            </div>
            {isAuthenticated ? <p className="pe-help pe-placement">{placementText}</p> : null}

            <div className="pe-check">
              <div className="pe-check-head">
                <span className="pe-check-title">Make it stand out</span>
                <span className="pe-check-count">{doneCount}/{checklist.length}</span>
              </div>
              <div className="pe-meter" role="progressbar" aria-valuemin={0} aria-valuemax={checklist.length} aria-valuenow={doneCount} aria-label="Profile checklist">
                <span style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
              </div>
              <ul className="pe-check-list">
                {checklist.map((item) => (
                  <li key={item.id}>
                    <button type="button" className={`pe-check-item${item.done ? " is-done" : ""}`} onClick={() => jumpToField(item.target)}>
                      {item.done ? <CheckCircle2 className="pe-check-ico" aria-hidden="true" /> : <Circle className="pe-check-ico" aria-hidden="true" />}
                      <span className="pe-check-text">
                        <span className="pe-check-label">{item.label}<span className="sr-only">{item.done ? " (done)" : " (not yet)"}</span></span>
                        {!item.done ? <span className="pe-check-hint">{item.hint}</span> : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="pe-help">
                Ranking comes from activity, not this form: your daily streak, YouTube views and likes, hearts and followers. Featured spots are hand-picked.
              </p>
            </div>
          </div>
        </aside>
      </div>

      <div className="pe-foot">
        <p className="pe-foot-note" aria-live="polite">
          {dirty ? "You have unsaved changes." : "Photo, banner and audio uploads save right away."}
        </p>
        <div className="pe-foot-actions">
          <DialogClose asChild>
            <button type="button" className="smb-btn smb-btn--sec pe-btn">Close</button>
          </DialogClose>
          <button type="button" className="smb-btn smb-btn--pri pe-btn" onClick={save} disabled={saving || !isAuthenticated}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {saving ? "Saving..." : "Save profile"}
          </button>
        </div>
      </div>
    </div>
  );
}
