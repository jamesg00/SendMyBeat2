// Pure helpers for the Spotlight profile editor: tags, links, the top beat, the
// "stand out" checklist and where a producer currently shows up in Spotlight.
// The limits mirror the server (backend/models_spotlight.py and the upload routes).

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const BANNER_MAX_BYTES = 10 * 1024 * 1024;
export const UNDERGROUND_AVATAR_MAX_BYTES = 4 * 1024 * 1024;
export const TOP_BEAT_MAX_BYTES = 25 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const TOP_BEAT_EXTENSIONS = ["mp3", "m4a", "wav", "ogg", "flac"];
export const BIO_MAX = 500;
export const TAG_MAX_COUNT = 15;
export const TAG_MAX_LENGTH = 40;

export const SUGGESTED_TAGS = ["trap", "drill", "r&b", "pluggnb", "boom bap", "lo-fi", "afrobeats", "rage", "melodic", "dark"];

// Links the profile editor offers (keys must stay in backend SOCIAL_LINK_KEYS).
export const SOCIAL_PLATFORMS = [
  { key: "youtube", label: "YouTube", placeholder: "@yourchannel or youtube.com/@yourchannel", hosts: ["youtube.com", "youtu.be"], handleUrl: (h) => `https://www.youtube.com/@${h}` },
  { key: "instagram", label: "Instagram", placeholder: "@you or instagram.com/you", hosts: ["instagram.com", "instagr.am"], handleUrl: (h) => `https://www.instagram.com/${h}` },
  { key: "tiktok", label: "TikTok", placeholder: "@you or tiktok.com/@you", hosts: ["tiktok.com"], handleUrl: (h) => `https://www.tiktok.com/@${h}` },
  { key: "beatstars", label: "BeatStars", placeholder: "you or beatstars.com/you", hosts: ["beatstars.com", "bsta.rs"], handleUrl: (h) => `https://www.beatstars.com/${h}` },
  { key: "traktrain", label: "Traktrain", placeholder: "you or traktrain.com/you", hosts: ["traktrain.com"], handleUrl: (h) => `https://traktrain.com/${h}` },
  { key: "soundcloud", label: "SoundCloud", placeholder: "you or soundcloud.com/you", hosts: ["soundcloud.com", "on.soundcloud.com"], handleUrl: (h) => `https://soundcloud.com/${h}` },
];

const tagKey = (t) => t.toLowerCase();

// "#Trap, dark ,, pluggnb" -> ["Trap", "dark", "pluggnb"]
export function parseTagInput(raw) {
  return String(raw || "")
    .split(/[,\n]/)
    .map((t) => t.replace(/^#+/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

// Tags from the profile as stored (a list), or from an older comma-separated string.
export function tagsFromProfile(value) {
  if (Array.isArray(value)) return addTags([], value.join(",")).tags;
  return addTags([], value || "").tags;
}

// Adds whatever was typed or picked, skipping duplicates. `error` says why something was left out.
export function addTags(existing, raw) {
  const tags = [...(existing || [])];
  const seen = new Set(tags.map(tagKey));
  let error = null;
  for (const tag of parseTagInput(raw)) {
    if (seen.has(tagKey(tag))) continue;
    if (tag.length > TAG_MAX_LENGTH) {
      error = `Keep each tag under ${TAG_MAX_LENGTH} characters.`;
      continue;
    }
    if (tags.length >= TAG_MAX_COUNT) {
      error = `You can add up to ${TAG_MAX_COUNT} tags.`;
      break;
    }
    tags.push(tag);
    seen.add(tagKey(tag));
  }
  return { tags, error };
}

export function removeTag(tags, tag) {
  return (tags || []).filter((t) => tagKey(t) !== tagKey(tag));
}

export function hasTag(tags, tag) {
  return (tags || []).some((t) => tagKey(t) === tagKey(tag));
}

// The server's clean_public_link: empty, or an https link with a dotted hostname.
// A bare "site.com/x" gets https://, http:// is upgraded, any other scheme is refused.
export function normalizeLink(value) {
  let url = String(value || "").trim();
  if (!url) return { url: "" };
  if (url.length > 500) return { url, error: "That link is too long." };
  if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = `https://${url}`;
  if (/^http:\/\//i.test(url)) url = `https://${url.slice("http://".length)}`;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { url, error: "That doesn't look like a link." };
  }
  if (parsed.protocol !== "https:" || !parsed.hostname || !parsed.hostname.includes(".") || /\s/.test(url)) {
    return { url, error: "Use a full https:// link." };
  }
  return { url };
}

const hostMatches = (hostname, hosts) => {
  const host = String(hostname || "").toLowerCase().replace(/^www\.|^m\./, "");
  return hosts.some((h) => host === h || host.endsWith(`.${h}`));
};

// A row accepts a handle ("@you", "you") or a link; either way the server gets a full https URL.
export function normalizeSocialLink(platformKey, value) {
  const raw = String(value || "").trim();
  if (!raw) return { url: "" };
  const platform = SOCIAL_PLATFORMS.find((p) => p.key === platformKey);
  const mentionsHost = platform && platform.hosts.some((h) => raw.toLowerCase().includes(h));
  const looksLikeHandle = /^@?[\w.-]{1,60}$/.test(raw) && !mentionsHost && (raw.startsWith("@") || !/\.[a-z]{2,}$/i.test(raw));
  if (platform && looksLikeHandle) {
    return { url: platform.handleUrl(raw.replace(/^@/, "")), fromHandle: true };
  }
  const result = normalizeLink(raw);
  if (result.error || !platform || !result.url) return result;
  const { hostname } = new URL(result.url);
  if (!hostMatches(hostname, platform.hosts)) {
    return { ...result, warning: `This isn't a ${platform.label} link. It will still be saved.` };
  }
  return result;
}

// Every link to send on save: the known rows plus any other link already on the profile
// (the server replaces social_links as a whole, so dropping one would delete it).
export function buildSocialLinks(links) {
  const payload = {};
  const errors = {};
  Object.entries(links || {}).forEach(([key, value]) => {
    if (typeof value !== "string") return;
    const known = SOCIAL_PLATFORMS.some((p) => p.key === key);
    const result = known ? normalizeSocialLink(key, value) : normalizeLink(value);
    if (result.error) errors[key] = result.error;
    else payload[key] = result.url;
  });
  return { payload, errors };
}

// Same pattern the server uses to recognise a YouTube video.
const YOUTUBE_VIDEO_RE = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

export function youtubeVideoId(url) {
  const match = YOUTUBE_VIDEO_RE.exec(String(url || "").trim());
  return match ? match[1] : null;
}

const AUDIO_URL_RE = /\.(mp3|m4a|wav|aac|ogg|flac)(\?|#|$)/i;

// What the top beat field holds right now: nothing, a YouTube video, an uploaded audio file,
// another page (opened in a new tab), or something the server would refuse.
export function topBeatStatus(value, topBeat) {
  const raw = String(value || "").trim();
  if (!raw) return { kind: "empty", url: "" };
  if ((topBeat?.kind === "audio" && topBeat.url === raw) || /\/top-beat\/audio/.test(raw)) {
    return { kind: "audio", url: raw, title: topBeat?.url === raw ? topBeat?.title || "Uploaded beat" : "Uploaded beat" };
  }
  const link = normalizeLink(raw);
  if (link.error) return { kind: "invalid", url: raw, error: link.error };
  const videoId = youtubeVideoId(link.url);
  if (videoId) return { kind: "youtube", url: link.url, videoId, thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` };
  if (AUDIO_URL_RE.test(link.url)) return { kind: "audio-link", url: link.url };
  if (hostMatches(new URL(link.url).hostname, ["youtube.com", "youtu.be"])) {
    return { kind: "link", url: link.url, warning: "That's a YouTube page, not a video. Paste a video link so it shows as your beat." };
  }
  return { kind: "link", url: link.url };
}

// A file the upload routes would refuse, as the message to show; null when it's fine.
export function fileProblem(file, { types, extensions, maxBytes, label }) {
  if (!file) return "No file chosen.";
  const ext = String(file.name || "").split(".").pop().toLowerCase();
  if (types && !types.includes(file.type)) return `Use a JPG, PNG or WEBP image for your ${label}.`;
  if (extensions && !extensions.includes(ext)) return `Use an ${extensions.map((e) => e.toUpperCase()).join(", ")} file for your ${label}.`;
  if (file.size > maxBytes) return `Your ${label} must be under ${Math.round(maxBytes / (1024 * 1024))}MB.`;
  return null;
}

export const formatBytes = (bytes) => `${Math.round(bytes / (1024 * 1024))}MB`;

// Color avatars and the server's default are SVG data URLs; anything else is the producer's photo.
export function isCustomPhoto(url) {
  return Boolean(url) && !/^data:image\/svg\+xml/i.test(String(url));
}

// None of these decide whether you're listed: the server lists every profile. They are what
// the Spotlight card shows (photo, bio, up to 3 tags, top beat) and the one link the ranking
// reads (YouTube channel views and likes count toward Trending).
export function spotlightChecklist(form, topBeat) {
  const beat = topBeatStatus(form?.top_beat_url, topBeat);
  const youtube = normalizeSocialLink("youtube", form?.social_links?.youtube);
  return [
    { id: "photo", label: "Your own photo", done: isCustomPhoto(form?.avatar_url), hint: "A real photo stands out next to the color avatars.", target: "pe-avatar-upload" },
    { id: "bio", label: "A short bio", done: Boolean(String(form?.bio || "").trim()), hint: "The first two lines show on your card.", target: "pe-bio" },
    { id: "beat", label: "A top beat", done: !["empty", "invalid"].includes(beat.kind), hint: "Adds a Top beat button people can play or open.", target: "pe-beat" },
    { id: "tags", label: "A few tags", done: (form?.tags || []).length > 0, hint: "Your first three tags show on your card.", target: "pe-tags" },
    { id: "youtube", label: "Your YouTube channel", done: Boolean(youtube.url) && !youtube.error, hint: "Your channel's views and likes count toward Trending.", target: "pe-social-youtube" },
  ];
}

// Which Spotlight lists the producer is in right now, from the /producers/spotlight payload.
export function spotlightPlacement(data, userId) {
  if (!data || !userId) return { listed: false, sections: [], networkRank: null };
  const has = (list) => (list || []).some((p) => p?.user_id === userId);
  const sections = [];
  if (has(data.underground_producers)) sections.push("Underground");
  if (has(data.featured_producers)) sections.push("Featured");
  if (has(data.trending_producers)) sections.push("Trending");
  if (has(data.new_producers)) sections.push("New");
  const index = (data.all_producers || []).findIndex((p) => p?.user_id === userId);
  if (index >= 0) sections.push("Network");
  return { listed: sections.length > 0, sections, networkRank: index >= 0 ? index + 1 : null };
}
