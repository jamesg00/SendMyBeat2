import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Check, ExternalLink, ImageIcon, Music, Pause, Play, Search, Upload, X, Youtube } from "lucide-react";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { track, trackOnce } from "@/lib/analytics";
import FirstUploadPlusPrompt, { maybeShowFirstUploadPlusPrompt } from "@/components/FirstUploadPlusPrompt";
import { getAuthToken, setReturnTo, takeReturnTo } from "@/lib/auth";
import { ARTISTS, FREE_TAG_PAGE, STYLES, TAG_HUB_PATH, TAG_SETS, tagSetLink, tagsFor } from "@/lib/seoModel";
import { TAG_MAX_LENGTH, YOUTUBE_TAG_LIMIT, YOUTUBE_TITLE_LIMIT, charLength, parseTags, tagListChars } from "@/lib/seoTools";
import { t as tNow, useI18n } from "@/lib/i18n";
import { Field, richText } from "@/pages/tools/toolKit";
import { MAX_TAG_SETS, mixTagSets } from "@/pages/tools/tagMix";
import { AUTO_HASHTAG_STATES, applyAutoHashtags, isDescriptionEmpty, readAutoHashtags, saveAutoHashtags } from "@/pages/tools/autoHashtags";

// The free MP3 to YouTube uploader (TOOL_PAGES "upload" in lib/seoModel.js): an audio file
// plus a still image or animated GIF becomes a video on the producer's own channel. No
// visualizer, and no AI tags: the tags come from our ready-made type beat tag sets.
// Backend: GET /api/free-upload/status, POST /api/free-upload/youtube, then the job is
// polled at GET /api/youtube/upload-jobs/{id}.

const YEAR = new Date().getFullYear();
const AUDIO_EXTENSIONS = [".mp3", ".wav", ".m4a", ".flac", ".ogg"];
const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const AUDIO_ACCEPT = "audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/flac,audio/ogg,.mp3,.wav,.m4a,.flac,.ogg";
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif";
const MAX_AUDIO_MB = 200;
const MAX_IMAGE_MB = 20;
const DESCRIPTION_LIMIT = 5000;
const POLL_MS = 3000;
const ACTIVE_STATUSES = ["queued", "running", "processing"];
// [value sent to the API, translation key of its label]
const PRIVACY = [
  ["public", "tools.privacyPublic"],
  ["unlisted", "tools.privacyUnlisted"],
  ["private", "tools.privacyPrivate"],
];
const KIND_LABELS = { artist: "tools.kindArtist", style: "tools.kindStyle" };
// GIF frame rates the server takes (FREE_UPLOADER_GIF_FPS_CHOICES); 15 is the default.
const GIF_FPS = [
  ["15", "tools.gifFps15"],
  ["10", "tools.gifFps10"],
];
const WATERMARK_TEXT = "Upload your beats online: https://sendmybeat.com";
// What the "Add top 3 tags as hashtags" hint says for each state (see autoHashtags.js).
const AUTO_HASHTAG_HINTS = {
  [AUTO_HASHTAG_STATES.added]: "tools.autoHashtagsAdded",
  [AUTO_HASHTAG_STATES.noTags]: "tools.autoHashtagsNoTags",
  [AUTO_HASHTAG_STATES.present]: "tools.autoHashtagsPresent",
  [AUTO_HASHTAG_STATES.full]: "tools.autoHashtagsFull",
  [AUTO_HASHTAG_STATES.tooLong]: "tools.autoHashtagsTooLong",
};

// Every tag set, artists first, for the searchable picker.
const TAG_SET_OPTIONS = [
  ...Object.entries(ARTISTS).map(([slug, a]) => ({ slug, name: a.name, kind: "artist", search: [a.name, slug, ...(a.aliases || [])].join(" ").toLowerCase() })),
  ...Object.entries(STYLES).map(([slug, s]) => ({ slug, name: s.name, kind: "style", search: [s.name, slug].join(" ").toLowerCase() })),
];

const hasExtension = (name, list) => list.some((ext) => String(name || "").toLowerCase().endsWith(ext));
// YouTube rejects < and > in titles, descriptions and tags.
const noAngles = (text) => String(text || "").replace(/[<>]/g, "");
// "my_beat-final (prod. me).mp3" -> "my beat final (prod. me)"
const titleFromFile = (name) =>
  noAngles(String(name || "").replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim()).slice(0, YOUTUBE_TITLE_LIMIT);

const errorText = (error, fallback) => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (detail && typeof detail.message === "string") return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
  return fallback;
};

// A local preview URL for a picked file, freed when the file changes or the tool closes.
const useObjectUrl = (file) => {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) {
      setUrl("");
      return undefined;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
};

const clockTime = (seconds) => {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// ---- the video preview: the picture in the 16:9 frame the server renders (fit inside, black
// behind it), the watermark where the server draws it, and the beat playing under it.

const VideoPreview = ({ imageUrl, audioUrl, isGif, watermark }) => {
  const { t } = useI18n();
  const frameRef = useRef(null);
  const audioRef = useRef(null);
  const [width, setWidth] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    const measure = () => setWidth(frame.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // A new beat starts from the top, paused.
  useEffect(() => {
    setPlaying(false);
    setTime(0);
    setDuration(0);
  }, [audioUrl]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => setPlaying(false));
    else audio.pause();
  };

  // Free MP3→YouTube: same dark box as Upload Studio, but the text stays still (no marquee).
  // Geometry matches services/watermark.py (20px text on a 1280-wide frame, 8px pad, 20px inset).
  const k = width / 1280;
  const fontSize = 20 * k;
  const pad = 8 * k;
  const inset = 20 * k - pad;

  return (
    <div className="mup-video">
      <div className="mup-video-frame" ref={frameRef}>
        {imageUrl ? <img src={imageUrl} alt={t("tools.imageAlt")} /> : <span className="mup-video-empty">{t("tools.previewEmpty")}</span>}
        {watermark && width > 0 ? (
          <div
            className="upload-watermark-marquee upload-watermark-marquee--still mup-video-wm"
            aria-hidden="true"
            style={{
              left: inset,
              top: inset,
              width: Math.min(fontSize * 28.7 + pad * 2, width - inset * 2),
              padding: pad,
              fontSize,
            }}
          >
            <div className="upload-watermark-track">
              <span className="upload-watermark-text">{WATERMARK_TEXT}</span>
            </div>
          </div>
        ) : null}
        {audioUrl ? (
          <button
            id="mup-preview-play"
            type="button"
            className="mup-video-play"
            onClick={toggle}
            aria-label={playing ? t("tools.previewPause") : t("tools.previewPlay")}
          >
            {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
          </button>
        ) : null}
      </div>
      {audioUrl ? (
        <div className="mup-video-bar">
          <span className="smb-mono smb-t3 text-xs">{clockTime(time)}</span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(time, duration || 0)}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (audioRef.current) audioRef.current.currentTime = next;
              setTime(next);
            }}
            aria-label={t("tools.previewLabel")}
            disabled={!duration}
          />
          <span className="smb-mono smb-t3 text-xs">{clockTime(duration)}</span>
          <audio
            ref={audioRef}
            src={audioUrl}
            preload="metadata"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
          />
        </div>
      ) : null}
      <p className="ftl-hint">
        {audioUrl ? (imageUrl ? (isGif ? t("tools.gifLoops") : t("tools.frame169")) : "") : t("tools.previewNoAudio")}
      </p>
    </div>
  );
};

// ---- signed out: what it does, and the way in

const SignedOut = ({ page, returnPath }) => {
  const { t } = useI18n();
  const [opening, setOpening] = useState(false);
  const continueWithGoogle = async () => {
    setOpening(true);
    setReturnTo(returnPath);
    try {
      const response = await axios.get(`${API}/auth/google/url`);
      window.location.assign(response.data.auth_url);
    } catch (error) {
      toast.error(errorText(error, t("tools.googleSignInFailed")));
      setOpening(false);
    }
  };

  return (
    <section id="tool" className="ftg-result mup">
      <div className="ftg-result-head">
        <h2 className="policy-title">{t("tools.uploadFourSteps")}</h2>
        <span className="smb-mono smb-t3 text-xs">{t("tools.freeUploadsPerDay")}</span>
      </div>
      <ol className="mup-steps">
        {(page.steps || []).map(([title, body]) => (
          <li key={title}>
            <strong>{title}</strong>
            <span>{body}</span>
          </li>
        ))}
      </ol>
      <div className="mup-actions">
        <Button type="button" className="smb-btn smb-btn--pri smb-btn--lg" onClick={continueWithGoogle} disabled={opening}>
          <Youtube className="h-4 w-4" aria-hidden="true" />
          {opening ? t("tools.openingGoogle") : t("tools.continueWithGoogle")}
        </Button>
        <Link to="/?signup=1" className="smb-btn smb-btn--sec smb-btn--lg" onClick={() => setReturnTo(returnPath)}>
          {t("tools.signUpUsername")}
        </Link>
      </div>
      <p className="ftl-hint">
        {t("tools.signedOutHint")}{" "}
        {richText(t("tools.haveAccount"), {
          link: (
            <Link to="/?login=1" onClick={() => setReturnTo(returnPath)}>
              {t("tools.logIn")}
            </Link>
          ),
        })}{" "}
        {richText(t("tools.newToSmb"), { link: <Link to="/">{t("tools.seeWhatItDoes")}</Link> })}
      </p>
    </section>
  );
};

// ---- signed in, but no YouTube channel connected yet

const ConnectYouTube = ({ returnPath }) => {
  const { t } = useI18n();
  const [opening, setOpening] = useState(false);
  const connect = async () => {
    setOpening(true);
    setReturnTo(returnPath);
    try {
      const response = await axios.get(`${API}/youtube/auth-url`);
      window.location.assign(response.data.auth_url);
    } catch (error) {
      toast.error(errorText(error, t("tools.youtubeSignInFailed")));
      setOpening(false);
    }
  };
  return (
    <section id="tool" className="ftg-result mup">
      <div className="ftg-result-head">
        <h2 className="policy-title">{t("tools.connectTitle")}</h2>
      </div>
      <p className="mup-text">
        {t("tools.connectText")}
      </p>
      <div className="mup-actions">
        <Button type="button" className="smb-btn smb-btn--pri smb-btn--lg" onClick={connect} disabled={opening}>
          <Youtube className="h-4 w-4" aria-hidden="true" />
          {opening ? t("tools.openingGoogle") : t("tools.connectYouTube")}
        </Button>
      </div>
    </section>
  );
};

// ---- the tag set picker: search 150 artists and 21 styles, tap to tag (up to 3)

const TagSetPicker = ({ value = [], onToggle }) => {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const q = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!q) return [];
    const starts = TAG_SET_OPTIONS.filter((o) => o.name.toLowerCase().startsWith(q));
    const rest = TAG_SET_OPTIONS.filter((o) => !o.name.toLowerCase().startsWith(q) && o.search.includes(q));
    return [...starts, ...rest].slice(0, 8);
  }, [q]);

  useEffect(() => {
    const close = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const picked = new Set(value);
  const pick = (slug) => {
    onToggle(slug);
    setQuery("");
    setOpen(false);
  };

  return (
    <div className="mup-picker" ref={boxRef}>
      <div className="mup-search">
        <Search className="h-4 w-4" aria-hidden="true" />
        <Input
          id="mup-tagset"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (matches[0]) pick(matches[0].slug);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={t("tools.searchArtistStyle")}
          autoComplete="off"
          role="combobox"
          aria-expanded={open && matches.length > 0}
          aria-controls="mup-tagset-list"
          aria-autocomplete="list"
        />
      </div>
      {open && q ? (
        <ul id="mup-tagset-list" className="mup-options" role="listbox">
          {matches.length ? (
            matches.map((o) => (
              <li key={o.slug} role="option" aria-selected={picked.has(o.slug)}>
                <button type="button" className={picked.has(o.slug) ? "is-on" : ""} onClick={() => pick(o.slug)}>
                  <span>
                    {picked.has(o.slug) ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                    {o.name}
                  </span>
                  <span className="smb-mono smb-t3">{KIND_LABELS[o.kind] ? t(KIND_LABELS[o.kind]) : o.kind}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="mup-empty">{t("tools.noTagSet")}</li>
          )}
        </ul>
      ) : null}
      {value.length ? (
        <p className="mup-quick mup-picked" aria-live="polite">
          <span className="smb-t3">{t("tools.taggedSets")}</span>
          {value.map((slug) => (
            <button
              key={slug}
              type="button"
              className="is-on"
              onClick={() => onToggle(slug)}
              aria-label={t("tools.removeSetAria", { name: TAG_SETS[slug].name })}
            >
              {TAG_SETS[slug].name}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
        </p>
      ) : null}
      <p className="mup-quick">
        <span className="smb-t3">{t("tools.popular")}</span>
        {FREE_TAG_PAGE.featured.map((slug) => (
          <button key={slug} type="button" className={picked.has(slug) ? "is-on" : ""} aria-pressed={picked.has(slug)} onClick={() => pick(slug)}>
            {TAG_SETS[slug].name}
          </button>
        ))}
      </p>
      <p className="mup-quick">
        <span className="smb-t3">{t("tools.underground")}</span>
        {FREE_TAG_PAGE.underground.map((slug) => (
          <button key={slug} type="button" className={picked.has(slug) ? "is-on" : ""} aria-pressed={picked.has(slug)} onClick={() => pick(slug)}>
            {TAG_SETS[slug].name}
          </button>
        ))}
      </p>
    </div>
  );
};

// ---- the upload form, progress and result

const UploadForm = ({ status, refreshStatus }) => {
  const { t } = useI18n();
  const [audioFile, setAudioFile] = useState(null);
  const [audioFileId, setAudioFileId] = useState("");
  const [audioProgress, setAudioProgress] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imageFileId, setImageFileId] = useState("");
  const [imageProgress, setImageProgress] = useState(null);
  const [title, setTitle] = useState("");
  const [autoTitle, setAutoTitle] = useState("");
  const [tagSets, setTagSets] = useState([]);
  // Lowercased set tags the producer took out, so mixing in another artist doesn't bring them back.
  const [removedSetTags, setRemovedSetTags] = useState(() => new Set());
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState("");
  const [description, setDescription] = useState("");
  // The top 3 tags go at the end of the description as hashtags. autoLineRef is the line added
  // last time, so a tag change swaps it instead of adding another.
  const [autoHashtags, setAutoHashtags] = useState(() => readAutoHashtags());
  const [autoResult, setAutoResult] = useState({ line: "", hashtags: [], state: AUTO_HASHTAG_STATES.noTags });
  const autoLineRef = useRef("");
  const descriptionRef = useRef(description);
  const [privacy, setPrivacy] = useState("public");
  const [gifFps, setGifFps] = useState("15");
  const [submitting, setSubmitting] = useState(false);
  const [job, setJob] = useState(null);
  const [leftToday, setLeftToday] = useState(status.left_today);
  const [showFirstUploadPlus, setShowFirstUploadPlus] = useState(false);
  const audioInput = useRef(null);
  const imageInput = useRef(null);
  const audioUrl = useObjectUrl(audioFile);
  const imageUrl = useObjectUrl(imageFile);

  useEffect(() => setLeftToday(status.left_today), [status.left_today]);

  useEffect(() => {
    descriptionRef.current = description;
  }, [description]);

  // Only when the tags or the switch change, never while typing, so hand edits stay put.
  useEffect(() => {
    const next = applyAutoHashtags({
      description: descriptionRef.current,
      tags,
      enabled: autoHashtags,
      previousLine: autoLineRef.current,
      limit: DESCRIPTION_LIMIT,
    });
    autoLineRef.current = next.line;
    setAutoResult(next);
    if (next.text !== descriptionRef.current) setDescription(next.text);
  }, [tags, autoHashtags]);

  const toggleAutoHashtags = (on) => {
    setAutoHashtags(on);
    saveAutoHashtags(on);
  };

  // Tab in a description that holds nothing but the hashtag line fills in the example, with the
  // hashtag line kept at the end (toolKit's fillExampleOnTab only fills a box that's empty).
  const fillDescriptionExample = (event) => {
    if (event.key !== "Tab" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    const box = event.currentTarget;
    const example = noAngles(box.placeholder || "");
    if (!example || !isDescriptionEmpty(description, autoLineRef.current)) return;
    event.preventDefault();
    const next = applyAutoHashtags({ description: example, tags, enabled: autoHashtags, limit: DESCRIPTION_LIMIT });
    autoLineRef.current = next.line;
    setAutoResult(next);
    setDescription(next.text);
    window.requestAnimationFrame(() => box.setSelectionRange(example.length, example.length));
  };

  const isGif = Boolean(imageFile && (String(imageFile.type).toLowerCase() === "image/gif" || hasExtension(imageFile.name, [".gif"])));

  const tagChars = tagListChars(tags);
  const tagsOver = tagChars > YOUTUBE_TAG_LIMIT;
  const tagPct = Math.min(100, (tagChars / YOUTUBE_TAG_LIMIT) * 100);
  const descLength = charLength(description);
  const active = Boolean(job && ACTIVE_STATUSES.includes(job.status));
  const outOfUploads = Number(leftToday) <= 0;
  const blocked = outOfUploads || Boolean(status.slots_full);
  const filesBusy = audioProgress !== null || imageProgress !== null;
  const canUpload =
    !blocked && !filesBusy && !submitting && !active && audioFileId && imageFileId && title.trim() && !tagsOver && descLength <= DESCRIPTION_LIMIT;

  const pickAudio = async (file) => {
    if (!file) return;
    if (!hasExtension(file.name, AUDIO_EXTENSIONS)) {
      toast.error(t("tools.audioFormat"));
      return;
    }
    if (file.size > MAX_AUDIO_MB * 1024 * 1024) {
      toast.error(t("tools.audioTooBig", { mb: MAX_AUDIO_MB }));
      return;
    }
    setAudioFile(file);
    setAudioFileId("");
    const fromName = titleFromFile(file.name);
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
      toast.error(errorText(error, t("tools.audioUploadFailed")));
    } finally {
      setAudioProgress(null);
    }
  };

  const pickImage = async (file) => {
    if (!file) return;
    const type = String(file.type || "").toLowerCase();
    if (!hasExtension(file.name, IMAGE_EXTENSIONS) || (type && !IMAGE_MIME_TYPES.includes(type))) {
      toast.error(t("tools.imageFormat"));
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast.error(t("tools.imageTooBig", { mb: MAX_IMAGE_MB }));
      return;
    }
    setImageFile(file);
    setImageFileId("");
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
      toast.error(errorText(error, t("tools.imageUploadFailed")));
    } finally {
      setImageProgress(null);
    }
  };

  // Tap an artist or style to tag it, tap again to take it out. Tags the producer typed stay.
  const toggleTagSet = (slug) => {
    const next = tagSets.includes(slug) ? tagSets.filter((s) => s !== slug) : [...tagSets, slug];
    if (next.length > MAX_TAG_SETS) {
      toast.error(t("tools.maxSets", { count: MAX_TAG_SETS }));
      return;
    }
    const fromSets = new Set(tagSets.flatMap((s) => tagsFor(s, YEAR)).map((tag) => tag.toLowerCase()));
    const extras = tags.filter((tag) => !fromSets.has(tag.toLowerCase()));
    setTagSets(next);
    setTags(mixTagSets(next, extras, removedSetTags));
  };

  const addTags = (text) => {
    const incoming = parseTags(text).map((t) => t.slice(0, TAG_MAX_LENGTH));
    if (!incoming.length) return;
    setTags((current) => {
      const seen = new Set(current.map((t) => t.toLowerCase()));
      const next = [...current];
      incoming.forEach((t) => {
        if (!seen.has(t.toLowerCase())) {
          seen.add(t.toLowerCase());
          next.push(t);
        }
      });
      return next;
    });
    setTagInput("");
  };

  const removeTag = (tag) => {
    setTags((current) => current.filter((t) => t !== tag));
    if (tagSets.some((s) => tagsFor(s, YEAR).some((x) => x.toLowerCase() === tag.toLowerCase()))) {
      setRemovedSetTags((current) => new Set([...current, tag.toLowerCase()]));
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!canUpload) return;
    setSubmitting(true);
    const form = new FormData();
    form.append("title", title.trim());
    form.append("description", description);
    form.append("tags", JSON.stringify(tags));
    if (tagSets.length) form.append("tag_set", tagSets.join(",").slice(0, 80));
    form.append("privacy_status", privacy);
    form.append("audio_file_id", audioFileId);
    form.append("image_file_id", imageFileId);
    if (isGif) form.append("gif_fps", gifFps);
    track("upload_started", { source: "free_uploader" });
    try {
      const response = await axios.post(`${API}/free-upload/youtube`, form);
      const data = response.data || {};
      setJob({ status: "queued", progress: 0, ...(data.job || {}), id: data.job?.id || data.job_id });
      if (typeof data.left_today === "number") setLeftToday(data.left_today);
      toast.success(t("tools.uploadStarted"));
    } catch (error) {
      toast.error(errorText(error, t("tools.uploadStartFailed")));
      if (error?.response?.status === 429) refreshStatus();
    } finally {
      setSubmitting(false);
    }
  };

  // Follow the job until it's done.
  const jobId = job?.id || job?.job_id;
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
          toast.success(tNow("tools.videoOnYouTube"));
          track("upload_completed", { source: "free_uploader" });
          trackOnce("smb_first_upload", "first_upload", { source: "free_uploader" });
          // Free uploader still shows a watermark on free accounts.
          maybeShowFirstUploadPlusPrompt({
            isSubscribed: status?.watermark === false,
            onShow: () => setShowFirstUploadPlus(true),
          });
        }
        if (next.status === "failed" || next.status === "cancelled") refreshStatus();
      } catch (error) {
        failures += 1;
        const code = error?.response?.status;
        if (code === 401 || code === 403 || code === 404 || failures >= 4) {
          setJob((current) => ({ ...current, status: "failed", error: tNow("tools.lostTrack") }));
        }
      } finally {
        busy = false;
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [jobId, active, refreshStatus]);

  const startOver = () => {
    setJob(null);
    setAudioFile(null);
    setAudioFileId("");
    setImageFile(null);
    setImageFileId("");
    setTitle("");
    setAutoTitle("");
    if (audioInput.current) audioInput.current.value = "";
    if (imageInput.current) imageInput.current.value = "";
    refreshStatus();
  };

  if (job && (active || job.status === "succeeded" || job.status === "failed" || job.status === "cancelled")) {
    const progress = Math.max(0, Math.min(100, Number(job.progress) || 0));
    const videoUrl = job.result?.video_url;
    return (
      <section id="tool" className="ftg-result mup" aria-live="polite">
        {active ? (
          <>
            <div className="ftg-result-head">
              <h2 className="policy-title">{t("tools.makingVideo")}</h2>
              <span className="smb-mono smb-t3 text-xs">{progress}%</span>
            </div>
            <span className="smb-bar">
              <span className="smb-bar-fill smb-bar-fill--acc" style={{ width: `${Math.max(progress, 3)}%` }} />
            </span>
            <p className="ftl-hint">
              {job.message || (job.status === "queued" ? t("tools.waitingSpot") : t("tools.rendering"))} {t("tools.keepOpen")}
            </p>
          </>
        ) : job.status === "succeeded" ? (
          <>
            <div className="ftg-result-head">
              <h2 className="policy-title">{t("tools.videoOnYouTube")}</h2>
            </div>
            {videoUrl ? (
              <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="smb-btn smb-btn--pri smb-btn--lg mup-link">
                <ExternalLink className="h-4 w-4" aria-hidden="true" /> {t("tools.openOnYouTube")}
              </a>
            ) : null}
            <p className="ftl-hint">
              {t("tools.processingNote")}{" "}
              {t(Number(leftToday) === 1 ? "tools.uploadsLeftTodayOne" : "tools.uploadsLeftTodayOther", {
                count: Math.max(0, Number(leftToday) || 0),
              })}
            </p>
            <div className="mup-upsell">
              <h3 className="policy-title">{t("tools.upsellTitle")}</h3>
              <p>
                {t("tools.upsellBody")}
              </p>
              <div className="mup-actions">
                <Link to="/dashboard?plans=plus" className="smb-btn smb-btn--pri" onClick={() => track("upgrade_clicked", { plan: "plus", from: "free_uploader_success" })}>
                  Get Plus — $5/mo
                </Link>
                <Link to="/dashboard" className="smb-btn smb-btn--sec">{t("tools.openDashboard")}</Link>
              </div>
            </div>
            <Button type="button" className="smb-btn smb-btn--sec" onClick={startOver}>
              <Upload className="h-4 w-4" aria-hidden="true" /> {t("tools.uploadAnother")}
            </Button>
            <FirstUploadPlusPrompt
              open={showFirstUploadPlus}
              onOpenChange={setShowFirstUploadPlus}
              onUpgrade={() => {
                window.location.assign("/dashboard?plans=plus");
              }}
            />
          </>
        ) : (
          <>
            <div className="ftg-result-head">
              <h2 className="policy-title">{t("tools.uploadDidntGo")}</h2>
            </div>
            <p className="mup-text smb-warn">{job.error || job.message || t("tools.somethingWrong")}</p>
            <p className="ftl-hint">{t("tools.failedNoCount")}</p>
            <div className="mup-actions">
              <Button type="button" className="smb-btn smb-btn--pri" onClick={() => setJob(null)}>{t("tools.tryAgain")}</Button>
              <Button type="button" className="smb-btn smb-btn--sec" onClick={startOver}>{t("tools.startOver")}</Button>
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <form id="tool" className="ftg-form ftl-form mup" onSubmit={submit}>
      <div className="mup-status">
        <span className={outOfUploads ? "smb-pill smb-pill--warn" : "smb-pill smb-pill--ok"}>
          {t("tools.uploadsLeftOfLimit", { left: Math.max(0, Number(leftToday) || 0), limit: status.daily_limit })}
        </span>
        <span className="ftl-hint">
          {status.watermark !== false ? t("tools.watermarkNote") : t("tools.noWatermark")}
        </span>
      </div>
      {status.slots_full ? (
        <p className="mup-text smb-warn">{t("tools.slotsFull")}</p>
      ) : outOfUploads ? (
        <p className="mup-text smb-warn">
          {richText(t("tools.outOfUploads"), { link: <Link to="/">{t("tools.seePlans")}</Link> })}
        </p>
      ) : null}

      <div className="ftl-grid">
        <Field id="mup-audio" label={t("tools.audioLabel")}>
          <label className={`mup-drop ${audioFile ? "is-set" : ""}`} htmlFor="mup-audio">
            <Music className="h-5 w-5" aria-hidden="true" />
            <span className="mup-drop-text">
              {audioFile ? audioFile.name : t("tools.chooseBeat")}
              <small>
                {audioProgress !== null
                  ? t("tools.uploadingPct", { pct: audioProgress })
                  : audioFileId
                    ? t("tools.readyTapChange")
                    : t("tools.upToMb", { mb: MAX_AUDIO_MB })}
              </small>
            </span>
          </label>
          <input
            ref={audioInput}
            id="mup-audio"
            type="file"
            accept={AUDIO_ACCEPT}
            className="sr-only"
            disabled={audioProgress !== null}
            onChange={(e) => pickAudio(e.target.files?.[0])}
          />
        </Field>

        <Field id="mup-image" label={t("tools.imageLabel")}>
          <label className={`mup-drop ${imageFile ? "is-set" : ""}`} htmlFor="mup-image">
            <ImageIcon className="h-5 w-5" aria-hidden="true" />
            <span className="mup-drop-text">
              {imageFile ? imageFile.name : t("tools.chooseCover")}
              <small>
                {imageProgress !== null
                  ? t("tools.uploadingPct", { pct: imageProgress })
                  : imageFileId
                    ? t("tools.readyTapChange")
                    : t("tools.upToMb", { mb: MAX_IMAGE_MB })}
              </small>
            </span>
          </label>
          <input
            ref={imageInput}
            id="mup-image"
            type="file"
            accept={IMAGE_ACCEPT}
            className="sr-only"
            disabled={imageProgress !== null}
            onChange={(e) => pickImage(e.target.files?.[0])}
          />
        </Field>

        {audioUrl || imageUrl ? (
          <Field id="mup-preview-play" label={t("tools.previewLabel")} wide>
            <VideoPreview
              imageUrl={imageUrl}
              audioUrl={audioUrl}
              isGif={isGif}
              // Free plan keeps the watermark on stills and GIFs; only paid plans set watermark=false.
              watermark={status.watermark !== false}
            />
          </Field>
        ) : null}

        {isGif ? (
          <Field id="mup-gif-fps" label={t("tools.gifFpsLabel")} hint={t("tools.gifFpsHint")}>
            <Select value={gifFps} onValueChange={setGifFps}>
              <SelectTrigger id="mup-gif-fps" className="mup-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GIF_FPS.map(([value, label]) => (
                  <SelectItem key={value} value={value}>{t(label)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}

        <Field id="mup-title" label={t("tools.titleLabel")} wide hint={t("tools.charsOfLimit", { count: charLength(title), limit: YOUTUBE_TITLE_LIMIT })}>
          <Input
            id="mup-title"
            value={title}
            maxLength={YOUTUBE_TITLE_LIMIT}
            onChange={(e) => setTitle(noAngles(e.target.value))}
            placeholder={t("tools.placeholderExample", { example: `Drake Type Beat ${YEAR} - "Midnight"` })}
            required
          />
        </Field>

        <Field id="mup-tagset" label={t("tools.tagsFromSet")} wide>
          <TagSetPicker value={tagSets} onToggle={toggleTagSet} />
        </Field>

        <div className="ftl-field ftl-field--wide">
          {tagSets.length ? (
            <p className="ftl-hint">
              {richText(t("tools.fromTagSet", { count: MAX_TAG_SETS }), {
                link: (
                  <>
                    {tagSets.map((slug, i) => (
                      <span key={slug}>
                        {i ? ", " : ""}
                        <Link to={tagSetLink(slug)}>{t("tools.tagSetLinkText", { name: TAG_SETS[slug].name })}</Link>
                      </span>
                    ))}
                  </>
                ),
              })}
            </p>
          ) : (
            <p className="ftl-hint">
              {richText(t("tools.pickSetHint"), { link: <Link to={TAG_HUB_PATH}>{t("tools.typeBeatTagsLink")}</Link> })}
            </p>
          )}
          {tags.length ? (
            <ul className="ftg-tags mup-chips">
              {tags.map((tag) => (
                <li key={tag}>
                  <span>{tag}</span>
                  <button type="button" onClick={() => removeTag(tag)} aria-label={t("tools.removeTag", { tag })}>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mup-addtag">
            <Input
              id="mup-addtag"
              aria-label={t("tools.addTagAria")}
              value={tagInput}
              onChange={(e) => {
                const v = e.target.value;
                if (v.includes(",")) addTags(v);
                else setTagInput(v);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTags(tagInput);
                }
              }}
              placeholder={t("tools.addTagPlaceholder")}
            />
            <Button type="button" className="smb-btn smb-btn--sec" onClick={() => addTags(tagInput)} disabled={!tagInput.trim()}>
              {t("tools.add")}
            </Button>
          </div>
          <div className="smb-meter">
            <div className="smb-meter-row">
              <span className={tagsOver ? "smb-warn" : "smb-meter-label"}>
                {tagsOver
                  ? t("tools.overLimitRemove")
                  : t(tags.length === 1 ? "tools.tagCountOne" : "tools.tagCountOther", { count: tags.length })}
              </span>
              <span className={`smb-meter-value ${tagsOver ? "smb-warn" : ""}`}>
                {t("tools.charsOfLimit", { count: tagChars, limit: YOUTUBE_TAG_LIMIT })}
              </span>
            </div>
            <span className="smb-bar">
              <span className={`smb-bar-fill ${tagsOver ? "smb-bar-fill--warn" : ""}`} style={{ width: `${tagPct}%` }} />
            </span>
          </div>
          <p className="ftl-hint">{t("tools.youtubeCountsCommas")}</p>
        </div>

        <Field
          id="mup-description"
          label={t("tools.descriptionLabel")}
          wide
          hint={`${t("tools.descHint", { count: descLength, limit: DESCRIPTION_LIMIT })}${
            isDescriptionEmpty(description, autoResult.line) ? ` ${t("tools.tabFillsExample")}` : ""
          }`}
        >
          <Textarea
            id="mup-description"
            value={description}
            onChange={(e) => setDescription(noAngles(e.target.value))}
            onKeyDown={fillDescriptionExample}
            placeholder={t("tools.descPlaceholder")}
            rows={6}
          />
          <div className="mup-autotags">
            <label className="mup-check" htmlFor="mup-autotags">
              <input
                id="mup-autotags"
                type="checkbox"
                checked={autoHashtags}
                onChange={(e) => toggleAutoHashtags(e.target.checked)}
              />
              <span>{t("tools.autoHashtagsLabel")}</span>
            </label>
            {autoHashtags && AUTO_HASHTAG_HINTS[autoResult.state] ? (
              <p className="ftl-hint" aria-live="polite">
                {t(AUTO_HASHTAG_HINTS[autoResult.state], {
                  hashtags: autoResult.hashtags.join(" "),
                  limit: DESCRIPTION_LIMIT,
                })}
              </p>
            ) : null}
          </div>
        </Field>

        <Field id="mup-privacy" label={t("tools.whoCanSee")}>
          <Select value={privacy} onValueChange={setPrivacy}>
            <SelectTrigger id="mup-privacy" className="mup-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIVACY.map(([value, label]) => (
                <SelectItem key={value} value={value}>{t(label)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <Button type="submit" className="smb-btn smb-btn--pri smb-btn--lg mup-submit" disabled={!canUpload}>
        <Upload className="h-4 w-4" aria-hidden="true" />
        {submitting ? t("tools.starting") : t("tools.uploadToYouTube")}
      </Button>
      {!blocked && !canUpload && !submitting ? (
        <p className="ftl-hint">
          {filesBusy
            ? t("tools.waitFiles")
            : !audioFileId || !imageFileId
              ? t("tools.addAudioPicture")
              : !title.trim()
                ? t("tools.addTitle")
                : tagsOver
                  ? t("tools.trimTags")
                  : ""}
        </p>
      ) : null}
    </form>
  );
};

// ---- the tool: picks a state from the sign-in and the server's status

const Mp3UploadTool = ({ page }) => {
  const { pathname } = useLocation();
  const { t } = useI18n();
  const returnPath = pathname.replace(/\/+$/, "") || "/upload-mp3-to-youtube";
  const [signedIn] = useState(() => Boolean(getAuthToken()));
  const [status, setStatus] = useState(null);
  const [statusError, setStatusError] = useState("");

  const refreshStatus = useCallback(async () => {
    // If the saved sign-in has expired, the app sends you to the homepage to sign in again;
    // remember this page so you come back here. Forgotten again once the check succeeds.
    setReturnTo(returnPath);
    try {
      const response = await axios.get(`${API}/free-upload/status`);
      takeReturnTo();
      setStatus(response.data);
      setStatusError("");
    } catch (error) {
      const fallback = tNow("tools.uploaderUnavailable");
      setStatusError(error?.response?.status === 404 ? fallback : errorText(error, fallback));
    }
  }, [returnPath]);

  useEffect(() => {
    if (signedIn) refreshStatus();
  }, [signedIn, refreshStatus]);

  if (!signedIn) return <SignedOut page={page} returnPath={returnPath} />;
  if (!status) {
    return (
      <section id="tool" className="ftg-result mup" aria-live="polite">
        {statusError ? (
          <>
            <p className="mup-text smb-warn">{statusError}</p>
            <div className="mup-actions">
              <Button type="button" className="smb-btn smb-btn--sec" onClick={refreshStatus}>{t("tools.tryAgain")}</Button>
            </div>
          </>
        ) : (
          <p className="ftl-hint">{t("tools.checkingAccount")}</p>
        )}
      </section>
    );
  }
  if (!status.youtube_connected) return <ConnectYouTube returnPath={returnPath} />;
  return <UploadForm status={status} refreshStatus={refreshStatus} />;
};

export default Mp3UploadTool;
