// Picking tags puts their top 3 into the description as hashtags, so producers don't have to
// type them out on every upload. YouTube shows the first 3 hashtags of a description above the
// title, and ignores every hashtag once a description has more than 15.
import { countHashtags, hashtagWord, YOUTUBE_HASHTAG_LIMIT } from "@/lib/seoTools";

export const AUTO_HASHTAG_COUNT = 3;
const MAX_WORDS = 4; // longer phrases make unreadable hashtags
const MIN_LEN = 3;
const MAX_LEN = 40;

const hashtagsIn = (text) =>
  new Set(
    (String(text ?? "").match(/(^|[^\w#])#([^\s#]+)/g) || []).map((m) => hashtagWord(m.slice(m.indexOf("#") + 1)))
  );

/**
 * The tags ranked best first. A tag run's `scored_tags` carry the server's score; without
 * scores the list's own order counts (template sets are already in ranked order).
 */
export const rankedTags = (tags = [], scoredTags = []) => {
  const scores = new Map();
  (scoredTags || []).forEach((entry) => {
    if (entry && entry.tag) scores.set(String(entry.tag).toLowerCase(), Number(entry.score) || 0);
  });
  const list = (tags || []).filter(Boolean).map((tag, i) => ({ tag: String(tag), i }));
  if (scores.size) {
    list.sort((a, b) => {
      const diff = (scores.get(b.tag.toLowerCase()) ?? -Infinity) - (scores.get(a.tag.toLowerCase()) ?? -Infinity);
      return diff || a.i - b.i;
    });
  }
  return list.map((x) => x.tag);
};

/** Up to `count` hashtags ('#draketypebeat') from the best tags, skipping long or duplicate ones. */
export const topHashtags = (tags = [], scoredTags = [], count = AUTO_HASHTAG_COUNT) => {
  const picked = [];
  rankedTags(tags, scoredTags).forEach((tag) => {
    if (picked.length >= count) return;
    if (tag.trim().split(/\s+/).length > MAX_WORDS) return;
    const word = hashtagWord(tag);
    if (word.length >= MIN_LEN && word.length <= MAX_LEN && !picked.includes(word)) picked.push(word);
  });
  return picked.map((w) => `#${w}`);
};

const removeLine = (text, line) => {
  if (!line) return text;
  const at = text.lastIndexOf(line);
  if (at < 0) return text;
  const before = text.slice(0, at).replace(/\s+$/, "");
  const after = text.slice(at + line.length).replace(/^[ \t]*\n?/, "");
  if (!after.trim()) return before;
  return before ? `${before}\n${after}` : after;
};

// A hashtag the producer typed: a # at the start of a line or after a space, with at least one
// letter ("#2" in "Track #2" is a number, and "site.com/#top" is part of a link).
const TYPED_HASHTAG = /(^|[ \t])#\S*[A-Za-z\u00C0-\uFFFF]\S*/g;

/** The description without the hashtags in it; lines that held only hashtags go too. */
export const stripHashtags = (text) =>
  text
    .split("\n")
    .map((row) => {
      const cleaned = row.replace(TYPED_HASHTAG, "$1");
      if (cleaned === row) return row;
      return cleaned.trim() ? cleaned.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+$/, "") : null;
    })
    .filter((row) => row !== null)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\s*\n/, "")
    .replace(/\s+$/, "");

/**
 * Puts the hashtag line for the picked tags at the end of the description.
 * `previousLine` is the line this added last time: it is replaced (or removed when no tags are
 * picked) if it is still there, so switching tag sets doesn't pile up hashtags. When tags are
 * picked, hashtags already in the description (from a saved description, say) are replaced by
 * theirs, so the description's hashtags always match its tags. With none picked, the
 * producer's own hashtags stay. None are added past YouTube's limit of 15.
 * Returns { text, line } where `line` is what to pass as `previousLine` next time.
 */
export const syncHashtagLine = (description, hashtags = [], previousLine = "") => {
  const own = removeLine(String(description ?? ""), previousLine);
  const base = (hashtags || []).length ? stripHashtags(own) : own;
  const present = hashtagsIn(base);
  const room = Math.max(0, YOUTUBE_HASHTAG_LIMIT - countHashtags(base));
  const fresh = (hashtags || []).filter((h) => !present.has(hashtagWord(h))).slice(0, room);
  if (!fresh.length) return { text: base, line: "" };
  const line = fresh.join(" ");
  const trimmed = base.replace(/\s+$/, "");
  return { text: trimmed ? `${trimmed}\n\n${line}` : line, line };
};
