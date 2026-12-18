// Underground producers: profiles the admin makes for producers he found, which the real
// producer can claim. Pure helpers for the public page, the claim hand-off through sign-in,
// and the admin form. Limits mirror the API contract (backend services/underground.py).
import { DEFAULT_AVATAR_URL } from "@/components/profile/avatarChoices";
import { SOCIAL_PLATFORMS, buildSocialLinks, normalizeLink, tagsFromProfile } from "@/components/profile/spotlightProfile";

export const CLAIM_SLUG_KEY = "smb_claim_slug";
const CLAIM_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const CLAIM_MESSAGE_MIN = 10;
export const CLAIM_MESSAGE_MAX = 1000;
export const SAMPLES_MAX = 6;
export const NAME_MAX = 60;
/** Page path under /underground/… — not a social URL. */
export const SLUG_MAX = 80;

// Links the admin form offers beyond the profile editor's five.
export const EXTRA_LINKS = [
  { key: "spotify", label: "Spotify", placeholder: "open.spotify.com/artist/…" },
  { key: "x", label: "X / Twitter", placeholder: "x.com/handle" },
  { key: "website", label: "Website", placeholder: "yoursite.com" },
];
const LINK_KEYS = [...SOCIAL_PLATFORMS.map((p) => p.key), ...EXTRA_LINKS.map((p) => p.key)];

export const isUndergroundSlug = (slug) =>
  typeof slug === "string" && new RegExp(`^[a-z0-9-]{1,${SLUG_MAX}}$`).test(slug);

/** Turn free text into a short path slug (letters, digits, dashes). */
export function slugifyLinkName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
}

/**
 * When the admin pastes into Link name: keep short path text as-is, or pull a
 * handle out of a URL. YouTube channel URLs also return `youtube` so they can
 * land in the YouTube field instead of the path.
 */
export function slugInputFromValue(raw) {
  const text = String(raw || "").trim();
  if (!text) return { slug: "" };
  const withScheme = /^(https?:\/\/)/i.test(text) ? text : text.startsWith("www.") ? `https://${text}` : text;
  const looksLikeUrl = /^(https?:\/\/)/i.test(withScheme) || (/[./]/.test(text) && text.includes("/"));
  if (!looksLikeUrl) {
    return { slug: text.toLowerCase().slice(0, SLUG_MAX) };
  }
  let url;
  try {
    url = new URL(/^(https?:\/\/)/i.test(withScheme) ? withScheme : `https://${text}`);
  } catch {
    return { slug: slugifyLinkName(text), fromUrl: true };
  }
  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);
  let handle = "";
  const isYoutube = host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com");
  if (isYoutube) {
    if (parts[0]?.startsWith("@")) handle = parts[0].slice(1);
    else if (["channel", "c", "user"].includes(parts[0])) handle = parts[1] || "";
    else if (parts[0] && parts[0] !== "watch" && parts[0] !== "shorts") handle = parts[0].replace(/^@/, "");
  } else {
    handle = (parts[parts.length - 1] || "").replace(/^@/, "") || host.split(".")[0];
  }
  const out = { slug: slugifyLinkName(handle || text), fromUrl: true };
  if (isYoutube) out.youtube = url.href;
  return out;
}

export const undergroundPath = (profile) =>
  profile?.share_path || `/underground/${profile?.underground_slug || profile?.slug || ""}`;

export const undergroundShareUrl = (profile, origin = window.location.origin) => `${origin}${undergroundPath(profile)}`;

// Remember which profile someone wanted to claim while they sign up, for one day.
export function setClaimSlug(slug) {
  if (!isUndergroundSlug(slug)) return;
  try {
    localStorage.setItem(CLAIM_SLUG_KEY, JSON.stringify({ slug, at: Date.now() }));
  } catch {
    // Storage blocked: they can open the link again after signing in.
  }
}

// The slug, once, then forgotten. Null when there's none or it's stale.
export function takeClaimSlug(now = Date.now()) {
  try {
    const raw = localStorage.getItem(CLAIM_SLUG_KEY);
    localStorage.removeItem(CLAIM_SLUG_KEY);
    if (!raw) return null;
    let slug = raw;
    let at = now;
    if (raw.startsWith("{")) ({ slug, at } = JSON.parse(raw));
    if (!isUndergroundSlug(slug) || !(now - Number(at) < CLAIM_MAX_AGE_MS)) return null;
    return slug;
  } catch {
    return null;
  }
}

// What's wrong with a claim before it's sent, or null.
export function claimProblem(message, proofUrl) {
  const text = String(message || "").trim();
  if (text.length < CLAIM_MESSAGE_MIN) return `Tell us a bit more (at least ${CLAIM_MESSAGE_MIN} characters).`;
  if (text.length > CLAIM_MESSAGE_MAX) return `Keep it under ${CLAIM_MESSAGE_MAX} characters.`;
  if (String(proofUrl || "").trim()) {
    const link = normalizeLink(proofUrl);
    if (link.error) return `Proof link: ${link.error}`;
  }
  return null;
}

// Every non-empty link on a profile, in a stable order, for the public page.
export function profileLinks(socialLinks) {
  const links = socialLinks || {};
  const label = (key) => SOCIAL_PLATFORMS.find((p) => p.key === key)?.label || EXTRA_LINKS.find((p) => p.key === key)?.label
    || (key === "twitter" ? "Twitter" : key.charAt(0).toUpperCase() + key.slice(1));
  const keys = [...LINK_KEYS, ...Object.keys(links).filter((k) => !LINK_KEYS.includes(k))];
  return keys
    .filter((key) => typeof links[key] === "string" && /^https:\/\//i.test(links[key].trim()))
    .map((key) => ({ key, label: label(key), url: links[key].trim() }));
}

const EMPTY_LINKS = Object.fromEntries(LINK_KEYS.map((k) => [k, ""]));

export function formFromAdminProfile(profile) {
  const links = Object.fromEntries(Object.entries(profile?.social_links || {}).filter(([, v]) => typeof v === "string"));
  return {
    username: profile?.username || "",
    slug: profile?.slug || "",
    avatar_url: profile?.avatar_url || "",
    banner_url: profile?.banner_url || "",
    bio: profile?.bio || "",
    social_links: { ...EMPTY_LINKS, ...links },
    tags: tagsFromProfile(profile?.tags),
    top_beat_url: profile?.top_beat_url || "",
    samples: (profile?.samples || []).slice(0, SAMPLES_MAX).map((s) => ({ title: s?.title || "", url: s?.url || "" })),
    hidden: Boolean(profile?.hidden),
    position: Number.isInteger(profile?.position) ? String(profile.position) : "",
  };
}

// Order on Spotlight (lower shows first). Blank leaves it to the server.
export function positionValue(value) {
  const text = String(value ?? "").trim();
  if (!text) return { value: undefined };
  if (!/^-?\d{1,6}$/.test(text)) return { error: "Order must be a whole number." };
  return { value: Number(text) };
}

// The body for POST/PATCH /admin/underground, or the first problem to show.
export function buildProfilePayload(form) {
  const username = String(form?.username || "").trim();
  if (!username) return { error: "Add the producer's name." };
  if (username.length > NAME_MAX) return { error: `Keep the name under ${NAME_MAX} characters.` };
  const slug = String(form?.slug || "").trim().toLowerCase();
  if (slug && (slug.includes("/") || slug.includes(".") || slug.includes(":"))) {
    return { error: "Link name is the short page path (a-z, 0-9, dashes). Put full URLs in YouTube, Top beat, or Social." };
  }
  if (slug && (slug.length > SLUG_MAX || !/^[a-z0-9-]+$/.test(slug))) {
    return { error: `Link name: use only a-z, 0-9 and dashes, up to ${SLUG_MAX} characters.` };
  }
  const { payload: socialLinks, errors } = buildSocialLinks(form?.social_links);
  const badLink = Object.keys(errors)[0];
  if (badLink) return { error: `${badLink}: ${errors[badLink]}` };
  const beat = normalizeLink(form?.top_beat_url);
  if (beat.error) return { error: `Top beat: ${beat.error}` };
  const samples = [];
  for (const row of form?.samples || []) {
    const title = String(row?.title || "").trim();
    const raw = String(row?.url || "").trim();
    if (!title && !raw) continue;
    const link = normalizeLink(raw);
    if (!raw || link.error) return { error: `Sample "${title || raw}": ${link.error || "add a link."}` };
    samples.push({ title: title || "Beat", url: link.url });
  }
  if (samples.length > SAMPLES_MAX) return { error: `Up to ${SAMPLES_MAX} sample beats.` };
  const position = positionValue(form?.position);
  if (position.error) return { error: position.error };
  return {
    payload: {
      username,
      ...(slug ? { slug } : {}),
      avatar_url: form?.avatar_url || "",
      banner_url: form?.banner_url || "",
      bio: String(form?.bio || "").trim(),
      social_links: socialLinks,
      tags: (form?.tags || []).map((t) => t.trim()).filter(Boolean),
      top_beat_url: beat.url || "",
      samples,
      hidden: Boolean(form?.hidden),
      ...(position.value === undefined ? {} : { position: position.value }),
    },
  };
}

// The admin form drawn as the Spotlight card the public will see.
export function previewFromForm(form) {
  const youtube = buildSocialLinks({ youtube: form?.social_links?.youtube || "" }).payload.youtube || "";
  const beat = normalizeLink(form?.top_beat_url);
  return {
    underground: true,
    user_id: "underground:preview",
    username: String(form?.username || "").trim() || "Producer name",
    avatar_url: form?.avatar_url || DEFAULT_AVATAR_URL,
    bio: form?.bio || "",
    tags: form?.tags || [],
    social_links: { youtube },
    top_beat_url: beat.error ? "" : beat.url,
    samples: (form?.samples || []).filter((s) => String(s?.url || "").trim()),
    verification_status: "approved",
    role_tag: "Underground",
  };
}
