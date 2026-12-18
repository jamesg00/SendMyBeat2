import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API } from "@/App";
import AppShell from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle, Copy, Crop, ExternalLink, Eye, EyeOff, Loader2, Pencil, Plus, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import SpotlightCard from "@/components/profile/SpotlightCard";
import { appendBannerCrop, canReposition, fileFromDataUrl, useBannerCrop } from "@/components/profile/BannerCropper";
import { DEFAULT_AVATAR_URL } from "@/components/profile/avatarChoices";
import {
  BANNER_MAX_BYTES,
  UNDERGROUND_AVATAR_MAX_BYTES,
  BIO_MAX,
  IMAGE_TYPES,
  SOCIAL_PLATFORMS,
  TAG_MAX_COUNT,
  addTags,
  fileProblem,
  normalizeLink,
  normalizeSocialLink,
  removeTag,
} from "@/components/profile/spotlightProfile";
import {
  EXTRA_LINKS,
  NAME_MAX,
  SAMPLES_MAX,
  SLUG_MAX,
  buildProfilePayload,
  formFromAdminProfile,
  positionValue,
  previewFromForm,
  slugInputFromValue,
  undergroundShareUrl,
} from "@/lib/underground";
import "@/components/profile/profileEditor.css";
import "@/styles/underground.css";

// Admin: Underground producers. Make profiles for producers you found (no account needed),
// share their page, and approve or reject claims from the real producers.

const CLAIM_FILTERS = [
  { id: "pending", label: "Waiting" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "all", label: "All" },
];
const STATUS_PILL = { pending: "smb-pill--warn", approved: "smb-pill--ok", rejected: "smb-pill--bad" };
const STATUS_LABEL = { pending: "Waiting", approved: "Approved", rejected: "Rejected" };

const errorText = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, "");
  if (detail?.message) return detail.message;
  return fallback;
};

const formatDate = (value) => {
  if (!value) return "–";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
};

// Producers type proof links themselves, so only real web links become clickable.
const safeWebUrl = (value) => {
  const text = String(value || "").trim();
  if (!text) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
};

const copyLink = (profile) => {
  navigator.clipboard?.writeText(undergroundShareUrl(profile)).then(() => toast.success("Link copied"), () => {});
};

function HiddenFileInput({ inputRef, onFile }) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept={IMAGE_TYPES.join(",")}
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

// Create or edit one profile. A claimed profile belongs to the producer: only hidden and order change here.
function ProfileEditor({ profile, onSaved }) {
  const isNew = !profile;
  const locked = Boolean(profile?.claimed);
  const [form, setForm] = useState(() => formFromAdminProfile(profile));
  const [tagDraft, setTagDraft] = useState("");
  const [tagError, setTagError] = useState(null);
  const [uploading, setUploading] = useState(null);
  const [saving, setSaving] = useState(false);
  const avatarInput = useRef(null);
  const bannerInput = useRef(null);
  const { cropDialog, cropBanner } = useBannerCrop();
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const setLink = (key, value) => setForm((prev) => ({ ...prev, social_links: { ...prev.social_links, [key]: value } }));
  const setSample = (index, patch) => setForm((prev) => ({ ...prev, samples: prev.samples.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
  const preview = useMemo(() => previewFromForm(form), [form]);

  const commitTags = (raw) => {
    const { tags, error } = addTags(form.tags, raw);
    set({ tags });
    setTagError(error);
    setTagDraft("");
  };

  const upload = async (file, kind) => {
    const maxBytes = kind === "avatar" ? UNDERGROUND_AVATAR_MAX_BYTES : BANNER_MAX_BYTES;
    const problem = fileProblem(file, { types: IMAGE_TYPES, maxBytes, label: kind === "avatar" ? "photo" : "banner" });
    if (problem) {
      toast.error(problem);
      return;
    }
    // Banners: pick which part of the picture shows, then the server crops it.
    const crop = kind === "banner" ? await cropBanner(file) : null;
    if (kind === "banner" && !crop) return;
    setUploading(kind);
    try {
      const data = new FormData();
      data.append("file", file);
      data.append("kind", kind);
      appendBannerCrop(data, crop);
      const response = await axios.post(`${API}/admin/underground/image`, data, { headers: { "Content-Type": "multipart/form-data" } });
      set(kind === "avatar" ? { avatar_url: response.data?.url || "" } : { banner_url: response.data?.url || "" });
    } catch (err) {
      toast.error(errorText(err, "Couldn't upload that image."));
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    let body;
    if (locked) {
      const position = positionValue(form.position);
      if (position.error) {
        toast.error(position.error);
        return;
      }
      body = { hidden: form.hidden, ...(position.value === undefined ? {} : { position: position.value }) };
    } else {
      const { payload, error } = buildProfilePayload(form);
      if (error) {
        toast.error(error);
        return;
      }
      body = payload;
    }
    setSaving(true);
    try {
      const response = isNew
        ? await axios.post(`${API}/admin/underground`, body)
        : await axios.patch(`${API}/admin/underground/${encodeURIComponent(profile.id)}`, body);
      toast.success(isNew ? `${body.username} added` : "Saved");
      onSaved(response.data);
    } catch (err) {
      toast.error(errorText(err, "Couldn't save this profile."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pe-shell">
      <DialogHeader className="pe-head">
        <DialogTitle>{isNew ? "New Underground producer" : `Edit ${profile.username}`}</DialogTitle>
        <DialogDescription>
          {locked
            ? `Claimed by ${profile.claimed_by_username || "the producer"}. They edit this profile now; you can only hide it or change its order.`
            : "Shows at the top of Spotlight with a verified check. The producer can sign up and claim it."}
        </DialogDescription>
      </DialogHeader>

      <div className="pe-body">
        <div className="pe-form">
          <fieldset disabled={locked} className="contents">
            <section className="pe-sec">
              <div className="pe-sec-head"><h3 className="pe-sec-title">Who</h3></div>
              <div className="pe-field">
                <label className="pe-label" htmlFor="ug-name">Producer name</label>
                <Input id="ug-name" maxLength={NAME_MAX} value={form.username} onChange={(e) => set({ username: e.target.value })} placeholder="Stage name" />
              </div>
              <div className="pe-field">
                <label className="pe-label" htmlFor="ug-slug">Link name (optional)</label>
                <Input
                  id="ug-slug"
                  maxLength={SLUG_MAX}
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form.slug}
                  onChange={(e) => {
                    const next = slugInputFromValue(e.target.value);
                    const patch = { slug: next.slug };
                    if (next.youtube && !String(form.social_links?.youtube || "").trim()) {
                      patch.social_links = { ...form.social_links, youtube: next.youtube };
                    }
                    set(patch);
                  }}
                  onPaste={(e) => {
                    const text = e.clipboardData?.getData("text") || "";
                    if (!text.trim()) return;
                    e.preventDefault();
                    const next = slugInputFromValue(text);
                    const patch = { slug: next.slug };
                    if (next.youtube && !String(form.social_links?.youtube || "").trim()) {
                      patch.social_links = { ...form.social_links, youtube: next.youtube };
                    }
                    set(patch);
                  }}
                  placeholder="made from the name if empty"
                />
                <p className="pe-help">
                  sendmybeat.com/underground/{form.slug.trim() || "…"} · short path only (a-z, 0-9, dashes, up to {SLUG_MAX}).
                  Paste a YouTube channel URL here and we&apos;ll pull the handle; put full links in YouTube / Top beat.
                </p>
              </div>
              <div className="pe-field">
                <span className="pe-label">Photo</span>
                <div className="pe-drop pe-drop--avatar">
                  <img src={form.avatar_url || DEFAULT_AVATAR_URL} alt="" className="pe-avatar-img" />
                  <div className="pe-drop-copy">
                    <div className="pe-drop-row">
                      <button type="button" className="smb-btn smb-btn--sec smb-btn--sm pe-btn" onClick={() => avatarInput.current?.click()} disabled={uploading === "avatar"}>
                        {uploading === "avatar" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                        {uploading === "avatar" ? "Uploading…" : form.avatar_url ? "Change photo" : "Upload photo"}
                      </button>
                      {form.avatar_url ? (
                        <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm pe-btn" onClick={() => set({ avatar_url: "" })}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />Remove
                        </button>
                      ) : null}
                    </div>
                    <p className="pe-help">JPG, PNG or WEBP, up to 4MB. Saved when you press Save.</p>
                  </div>
                  <HiddenFileInput inputRef={avatarInput} onFile={(file) => upload(file, "avatar")} />
                </div>
              </div>
              <div className="pe-field">
                <span className="pe-label">Banner</span>
                <div className="pe-drop pe-drop--banner">
                  <div className="pe-banner-frame">
                    {form.banner_url ? <img src={form.banner_url} alt="Banner" className="pe-banner-img" /> : <span className="pe-banner-empty">No banner yet</span>}
                  </div>
                  <div className="pe-drop-row">
                    <button type="button" className="smb-btn smb-btn--sec smb-btn--sm pe-btn" onClick={() => bannerInput.current?.click()} disabled={uploading === "banner"}>
                      {uploading === "banner" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                      {uploading === "banner" ? "Uploading…" : form.banner_url ? "Change banner" : "Upload banner"}
                    </button>
                    {canReposition(form.banner_url) ? (
                      <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm pe-btn" onClick={() => upload(fileFromDataUrl(form.banner_url), "banner")} disabled={uploading === "banner"}>
                        <Crop className="h-4 w-4" aria-hidden="true" />Reposition
                      </button>
                    ) : null}
                    {form.banner_url ? (
                      <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm pe-btn" onClick={() => set({ banner_url: "" })}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />Remove
                      </button>
                    ) : null}
                  </div>
                  <HiddenFileInput inputRef={bannerInput} onFile={(file) => upload(file, "banner")} />
                  {cropDialog}
                </div>
              </div>
            </section>

            <section className="pe-sec">
              <div className="pe-sec-head"><h3 className="pe-sec-title">About</h3></div>
              <div className="pe-field">
                <div className="pe-label-row">
                  <label className="pe-label" htmlFor="ug-bio">Bio</label>
                  <span className="pe-count">{form.bio.length}/{BIO_MAX}</span>
                </div>
                <Textarea id="ug-bio" rows={3} maxLength={BIO_MAX} value={form.bio} onChange={(e) => set({ bio: e.target.value })} placeholder="What they make and why you picked them." />
              </div>
              <div className="pe-field">
                <div className="pe-label-row">
                  <label className="pe-label" htmlFor="ug-tags">Tags</label>
                  <span className="pe-count">{form.tags.length}/{TAG_MAX_COUNT}</span>
                </div>
                <div className="pe-tags">
                  {form.tags.map((tag) => (
                    <span key={tag} className="pe-chip">
                      {tag}
                      <button type="button" className="pe-chip-x" aria-label={`Remove tag ${tag}`} onClick={() => set({ tags: removeTag(form.tags, tag) })}>
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                  <input
                    id="ug-tags"
                    className="pe-tags-input"
                    value={tagDraft}
                    placeholder={form.tags.length ? "Add another" : "Type a genre, press Enter"}
                    autoComplete="off"
                    onChange={(e) => (e.target.value.includes(",") ? commitTags(e.target.value) : setTagDraft(e.target.value))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (tagDraft.trim()) commitTags(tagDraft);
                      }
                    }}
                    onBlur={() => { if (tagDraft.trim()) commitTags(tagDraft); }}
                  />
                </div>
                {tagError ? <p className="pe-help pe-help--bad">{tagError}</p> : null}
              </div>
            </section>

            <section className="pe-sec">
              <div className="pe-sec-head">
                <h3 className="pe-sec-title">Beats <span className="smb-badge smb-badge--sm">Optional</span></h3>
                <p className="pe-help">
                  Skip this for industry producers with no public uploads — name, bio, photo and socials are enough.
                  Add links only when you have a YouTube / SoundCloud / BeatStars cut to feature.
                </p>
              </div>
              <div className="pe-field">
                <label className="pe-label" htmlFor="ug-beat">Top beat link</label>
                <Input id="ug-beat" inputMode="url" autoComplete="off" value={form.top_beat_url} onChange={(e) => set({ top_beat_url: e.target.value })} placeholder="optional · youtube.com/watch?v=…" />
                {normalizeLink(form.top_beat_url).error ? <p className="pe-help pe-help--bad">{normalizeLink(form.top_beat_url).error}</p> : (
                  <p className="pe-help">Opens from their name on the public page when set.</p>
                )}
              </div>
              <div className="ug-samples">
                {form.samples.map((sample, index) => (
                  <div key={index} className="ug-sample">
                    <Input aria-label={`Sample ${index + 1} title`} value={sample.title} onChange={(e) => setSample(index, { title: e.target.value })} placeholder="Title" maxLength={120} />
                    <Input aria-label={`Sample ${index + 1} link`} inputMode="url" autoComplete="off" value={sample.url} onChange={(e) => setSample(index, { url: e.target.value })} placeholder="https://…" />
                    <button type="button" className="pe-icon-btn" aria-label={`Remove sample ${index + 1}`} onClick={() => set({ samples: form.samples.filter((_, i) => i !== index) })}>
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {form.samples.length < SAMPLES_MAX ? (
                  <div>
                    <button type="button" className="smb-btn smb-btn--sec smb-btn--sm pe-btn" onClick={() => set({ samples: [...form.samples, { title: "", url: "" }] })}>
                      <Plus className="h-4 w-4" aria-hidden="true" />Add sample beat
                    </button>
                  </div>
                ) : null}
              </div>
            </section>

            <section className="pe-sec">
              <div className="pe-sec-head">
                <h3 className="pe-sec-title">Links</h3>
                <p className="pe-help">A handle like @them or a full link.</p>
              </div>
              <div className="pe-social">
                {[...SOCIAL_PLATFORMS, ...EXTRA_LINKS].map((p) => {
                  const known = SOCIAL_PLATFORMS.some((s) => s.key === p.key);
                  const result = known ? normalizeSocialLink(p.key, form.social_links[p.key]) : normalizeLink(form.social_links[p.key]);
                  const note = result.error ? { text: result.error, tone: "bad" } : result.warning ? { text: result.warning, tone: "warn" } : result.fromHandle ? { text: `Saves as ${result.url}`, tone: "" } : null;
                  return (
                    <div key={p.key} className="pe-social-row">
                      <label htmlFor={`ug-social-${p.key}`} className="pe-social-label">{p.label}</label>
                      <div className="pe-social-input">
                        <Input
                          id={`ug-social-${p.key}`}
                          inputMode="url"
                          autoComplete="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          placeholder={p.placeholder}
                          value={form.social_links[p.key] || ""}
                          onChange={(e) => setLink(p.key, e.target.value)}
                          aria-invalid={Boolean(result.error) || undefined}
                        />
                        {note ? <p className={`pe-help${note.tone ? ` pe-help--${note.tone}` : ""}`}>{note.text}</p> : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </fieldset>

          <section className="pe-sec">
            <div className="pe-sec-head"><h3 className="pe-sec-title">On Spotlight</h3></div>
            <label className="ug-adm-check">
              <input type="checkbox" checked={form.hidden} onChange={(e) => set({ hidden: e.target.checked })} />
              Hidden (off Spotlight, and its page shows not found)
            </label>
            <div className="pe-field">
              <label className="pe-label" htmlFor="ug-position">Order (optional)</label>
              <Input id="ug-position" inputMode="numeric" value={form.position} onChange={(e) => set({ position: e.target.value })} placeholder="Lower shows first" />
            </div>
          </section>
        </div>

        <aside className="pe-aside" aria-label="Preview">
          <div className="pe-aside-inner">
            <p className="pe-kicker">Live preview</p>
            <div className="pe-preview" role="group" aria-label="The Spotlight card as it will look">
              <SpotlightCard producer={preview} preview layout="card" />
            </div>
          </div>
        </aside>
      </div>

      <div className="pe-foot">
        <p className="pe-foot-note">{locked ? "The producer edits everything else from their own profile." : "Images save with the profile."}</p>
        <div className="pe-foot-actions">
          <DialogClose asChild>
            <button type="button" className="smb-btn smb-btn--sec pe-btn">Close</button>
          </DialogClose>
          <button type="button" className="smb-btn smb-btn--pri pe-btn" onClick={save} disabled={saving || Boolean(uploading)}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {saving ? "Saving..." : isNew ? "Add producer" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ClaimsList({ onChanged, reloadKey }) {
  const [filter, setFilter] = useState("pending");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [review, setReview] = useState(null);
  const [note, setNote] = useState("");
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/admin/underground/claims`, { params: { status: filter } });
      setItems(response.data?.claims || []);
      setError(null);
    } catch (err) {
      setError(errorText(err, "Couldn't load claims."));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const submitReview = async () => {
    if (!review) return;
    setActing(true);
    try {
      await axios.post(`${API}/admin/underground/claims/${encodeURIComponent(review.item.id)}/review`, { action: review.action, note: note.trim() || undefined });
      toast.success(review.action === "approve" ? `${review.item.profile_username} now belongs to ${review.item.username || "them"}` : "Claim rejected");
      setReview(null);
      onChanged();
      await load();
    } catch (err) {
      toast.error(errorText(err, "That didn't work."));
    } finally {
      setActing(false);
    }
  };

  const approving = review?.action === "approve";
  return (
    <section className="smb-card">
      <div className="smb-card-head adm-inbox-head">
        <h2 className="smb-card-title">Claims</h2>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="pro-seg" role="tablist" aria-label="Claim status">
            {CLAIM_FILTERS.map((option) => (
              <button key={option.id} type="button" role="tab" aria-selected={filter === option.id} className={filter === option.id ? "is-active" : ""} onClick={() => setFilter(option.id)}>
                {option.label}
              </button>
            ))}
          </div>
          <button type="button" className="smb-btn smb-btn--sec smb-btn--sm adm-icon-btn" onClick={load} disabled={loading} aria-label="Refresh claims" title="Refresh">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>
      <p className="smb-t3 text-xs">Producers claim from the profile's public page after signing in. Check the proof before you approve.</p>

      {error ? (
        <div className="adm-error-inline" role="alert">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" /> {error}
        </div>
      ) : null}

      <div className="adm-inbox-list">
        {items.map((item) => {
          const proof = safeWebUrl(item.proof_url);
          return (
            <article key={item.id} className="adm-inbox-item">
              <div className="adm-inbox-meta">
                <span className="adm-inbox-who">
                  <b>{item.username || "Unknown user"}</b>
                  <span className="smb-t3 text-xs">{item.email || "no email"}</span>
                </span>
                <span className={`smb-pill ${STATUS_PILL[item.status] || ""}`}>{STATUS_LABEL[item.status] || item.status}</span>
              </div>
              <dl className="adm-inbox-fields">
                <dt>Claims</dt>
                <dd>
                  <a href={`/underground/${item.slug}`} target="_blank" rel="noreferrer" className="adm-inbox-link">
                    {item.profile_username || item.slug} <ExternalLink className="h-3 w-3 inline" aria-hidden="true" />
                  </a>
                </dd>
                <dt>Message</dt>
                <dd>{item.message || "–"}</dd>
                {item.proof_url ? (
                  <>
                    <dt>Proof</dt>
                    <dd>
                      {proof ? (
                        <a href={proof} target="_blank" rel="noreferrer" className="adm-inbox-link">
                          {item.proof_url} <ExternalLink className="h-3 w-3 inline" aria-hidden="true" />
                        </a>
                      ) : item.proof_url}
                    </dd>
                  </>
                ) : null}
                {item.status !== "pending" && item.note ? (
                  <>
                    <dt>Note</dt>
                    <dd>{item.note}</dd>
                  </>
                ) : null}
              </dl>
              <div className="adm-inbox-foot">
                <span className="smb-mono smb-t3 text-xs">
                  Sent {formatDate(item.created_at)}
                  {item.reviewed_at ? ` · reviewed ${formatDate(item.reviewed_at)}` : ""}
                </span>
                {item.status === "pending" ? (
                  <div className="adm-actions">
                    <button type="button" className="smb-btn smb-btn--sm adm-btn-danger" onClick={() => { setNote(""); setReview({ item, action: "reject" }); }}>Reject</button>
                    <button type="button" className="smb-btn smb-btn--pri smb-btn--sm" onClick={() => { setNote(""); setReview({ item, action: "approve" }); }}>Approve</button>
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
        {!loading && !error && items.length === 0 ? <p className="smb-t3 text-sm adm-empty">{filter === "pending" ? "No claims waiting." : "Nothing here yet."}</p> : null}
        {loading && items.length === 0 ? <p className="smb-t3 text-sm adm-empty">Loading…</p> : null}
      </div>

      <Dialog open={Boolean(review)} onOpenChange={(open) => !open && !acting && setReview(null)}>
        <DialogContent className="bg-[var(--card-bg)] border border-[var(--border-color)]">
          <DialogHeader>
            <DialogTitle>{approving ? "Approve this claim?" : "Reject this claim?"}</DialogTitle>
            <DialogDescription>
              {approving
                ? "The profile becomes theirs: it's linked to their account, its picture, bio, links and tags fill in their own Spotlight profile where empty, they get the verified badge, and other waiting claims on it are rejected."
                : "They see the note on the profile's page and can send a new claim."}
            </DialogDescription>
          </DialogHeader>
          <div className="adm-confirm-who">
            <b>{review?.item?.username || "Unknown user"} → {review?.item?.profile_username || review?.item?.slug}</b>
            <span className="smb-mono smb-t3 text-xs">{review?.item?.email}</span>
          </div>
          <label htmlFor="ug-claim-note" className="smb-eyebrow block">Note (optional)</label>
          <Textarea id="ug-claim-note" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder={approving ? "Welcome aboard" : "Couldn't confirm it's you"} />
          <DialogFooter>
            <Button className="smb-btn smb-btn--sec" onClick={() => setReview(null)} disabled={acting}>Cancel</Button>
            <Button className={`smb-btn ${approving ? "smb-btn--pri" : "adm-btn-danger"}`} onClick={submitReview} disabled={acting}>
              {acting ? "Working…" : approving ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export default function AdminUnderground() {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState([]);
  const [claimsPending, setClaimsPending] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // { profile } (null profile = new)
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [acting, setActing] = useState(false);
  const [claimsReload, setClaimsReload] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/admin/underground`);
      setProfiles(response.data?.profiles || []);
      setClaimsPending(Number(response.data?.claims_pending) || 0);
      setError(null);
    } catch (err) {
      setError(err?.response?.status === 403 ? "This page is only for admin accounts." : errorText(err, "Couldn't load Underground producers."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleHidden = async (profile) => {
    try {
      await axios.patch(`${API}/admin/underground/${encodeURIComponent(profile.id)}`, { hidden: !profile.hidden });
      toast.success(profile.hidden ? `${profile.username} is on Spotlight` : `${profile.username} hidden`);
      await load();
    } catch (err) {
      toast.error(errorText(err, "Couldn't change that."));
    }
  };

  const runDelete = async () => {
    if (!confirmDelete) return;
    setActing(true);
    try {
      await axios.delete(`${API}/admin/underground/${encodeURIComponent(confirmDelete.id)}`);
      toast.success(`${confirmDelete.username} deleted`);
      setConfirmDelete(null);
      await load();
      setClaimsReload((n) => n + 1);
    } catch (err) {
      toast.error(errorText(err, "Couldn't delete this profile."));
    } finally {
      setActing(false);
    }
  };

  const handleShellSelect = (tab) => {
    if (tab === "spotlight") navigate("/spotlight");
    else navigate(`/dashboard?tab=${tab}`);
  };

  const claimedCount = profiles.filter((p) => p.claimed).length;

  return (
    <div className="min-h-screen dashboard-parallax-bg">
      <AppShell
        active="admin-underground"
        onSelect={handleShellSelect}
        title="Underground"
        crumb="Admin · Producers you found, and claims on them"
        isAdmin
        onAdmin={(path) => navigate(path)}
        actions={
          <>
            <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={() => { load(); setClaimsReload((n) => n + 1); }} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
            <button type="button" className="smb-btn smb-btn--pri smb-btn--sm" onClick={() => setEditing({ profile: null })}>
              <Plus className="h-4 w-4" /> New producer
            </button>
          </>
        }
      >
        <div className="adm">
          {error ? (
            <div className="smb-card adm-error" role="alert">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span className="flex-1">{error}</span>
            </div>
          ) : null}

          <div className="adm-tiles adm-tiles--3">
            <div className="smb-card adm-tile">
              <span className="smb-eyebrow">Profiles</span>
              <b>{profiles.length}</b>
              <span className="smb-t3 text-xs">{profiles.filter((p) => p.hidden).length} hidden</span>
            </div>
            <div className="smb-card adm-tile adm-tile--ok">
              <span className="smb-eyebrow">Claimed</span>
              <b>{claimedCount}</b>
              <span className="smb-t3 text-xs">linked to an account</span>
            </div>
            <div className={`smb-card adm-tile ${claimsPending ? "adm-tile--warn" : ""}`}>
              <span className="smb-eyebrow">Claims</span>
              <b>{claimsPending}</b>
              <span className="smb-t3 text-xs">waiting for review</span>
            </div>
          </div>

          <section className="smb-card">
            <h2 className="smb-card-title">Producers</h2>
            <p className="smb-t3 text-xs">Visible profiles show first on Spotlight, in order, with a verified check. Share a profile's link so the producer can find and claim it.</p>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Producer</th>
                    <th>Status</th>
                    <th>Claims</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {profiles.map((profile) => (
                    <tr key={profile.id}>
                      <td>
                        <div className="adm-user">
                          <img src={profile.avatar_url || DEFAULT_AVATAR_URL} alt="" className="ug-adm-avatar" />
                          <span className="min-w-0">
                            <b className="block truncate">{profile.username}</b>
                            <a href={profile.share_path || `/underground/${profile.slug}`} target="_blank" rel="noreferrer" className="adm-id">
                              <span className="truncate">/underground/{profile.slug}</span>
                            </a>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="ug-adm-pills">
                          {profile.claimed
                            ? <span className="smb-pill smb-pill--ok">Claimed{profile.claimed_by_username ? ` by ${profile.claimed_by_username}` : ""}</span>
                            : <span className="smb-pill">Unclaimed</span>}
                          {profile.hidden ? <span className="smb-pill smb-pill--bad">Hidden</span> : null}
                        </div>
                      </td>
                      <td>
                        {profile.pending_claims ? <span className="smb-pill smb-pill--warn">{profile.pending_claims} waiting</span> : <span className="smb-t3">–</span>}
                      </td>
                      <td>
                        <div className="adm-actions">
                          <button type="button" className="smb-btn smb-btn--sec smb-btn--sm adm-icon-btn" onClick={() => copyLink(profile)} aria-label={`Copy link to ${profile.username}`} title="Copy link">
                            <Copy className="h-4 w-4" />
                          </button>
                          <button type="button" className="smb-btn smb-btn--sec smb-btn--sm adm-icon-btn" onClick={() => setEditing({ profile })} aria-label={`Edit ${profile.username}`} title="Edit">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" className="smb-btn smb-btn--sec smb-btn--sm adm-icon-btn" onClick={() => toggleHidden(profile)} aria-label={profile.hidden ? `Show ${profile.username}` : `Hide ${profile.username}`} title={profile.hidden ? "Show" : "Hide"}>
                            {profile.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                          </button>
                          <button type="button" className="smb-btn smb-btn--sm adm-btn-danger adm-icon-btn" onClick={() => setConfirmDelete(profile)} aria-label={`Delete ${profile.username}`} title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!loading && profiles.length === 0 ? <p className="smb-t3 text-sm adm-empty">No Underground producers yet. Add the first one.</p> : null}
              {loading && profiles.length === 0 ? <p className="smb-t3 text-sm adm-empty">Loading…</p> : null}
            </div>
          </section>

          <ClaimsList reloadKey={claimsReload} onChanged={load} />
        </div>
      </AppShell>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="pe-dialog bg-[var(--card-bg)] border border-[var(--border-color)]">
          {editing ? (
            <ProfileEditor
              key={editing.profile?.id || "new"}
              profile={editing.profile}
              onSaved={() => {
                setEditing(null);
                load();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(confirmDelete)} onOpenChange={(open) => !open && !acting && setConfirmDelete(null)}>
        <DialogContent className="bg-[var(--card-bg)] border border-[var(--border-color)]">
          <DialogHeader>
            <DialogTitle>Delete this profile for good?</DialogTitle>
            <DialogDescription>
              {confirmDelete?.claimed
                ? "It's claimed: it leaves the Underground section and its link stops working. Hiding it may be enough. It can't be undone."
                : "It leaves Spotlight, its link stops working and its claims are dropped. It can't be undone."}
            </DialogDescription>
          </DialogHeader>
          <div className="adm-confirm-who">
            <b>{confirmDelete?.username}</b>
            <span className="smb-mono smb-t3 text-xs">/underground/{confirmDelete?.slug}</span>
          </div>
          <DialogFooter>
            <Button className="smb-btn smb-btn--sec" onClick={() => setConfirmDelete(null)} disabled={acting}>Cancel</Button>
            <Button className="smb-btn adm-btn-danger" onClick={runDelete} disabled={acting}>{acting ? "Working…" : "Delete profile"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
