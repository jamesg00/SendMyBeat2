// Picking tags puts their top 3 into the description as hashtags, so producers don't have to
// type them out on every upload. YouTube shows the first 3 hashtags of a description above the
// title, and ignores every hashtag once a description has more than 15.
// A port of the website's frontend/src/lib/descriptionHashtags.js (and the two seoTools helpers
// it uses): keep them behaving the same.
import type { ScoredTag } from '@/api/endpoints';

export const AUTO_HASHTAG_COUNT = 3;
export const YOUTUBE_HASHTAG_LIMIT = 15; // more than this and YouTube ignores every hashtag
const MAX_WORDS = 4; // longer phrases make unreadable hashtags
const MIN_LEN = 3;
const MAX_LEN = 40;

/** A tag as one hashtag word: 'Drake Type Beat' -> 'draketypebeat'. */
export const hashtagWord = (text: unknown) =>
  String(text ?? '')
    .toLowerCase()
    .replace(/[^0-9a-z]+/g, '');

/** Hashtags in a block of text: a # not right after a letter, digit or another #. */
export const countHashtags = (text: unknown) => {
  const matches = String(text ?? '').match(/(^|[^\w#])#[^\s#]+/g);
  return matches ? matches.length : 0;
};

const hashtagsIn = (text: unknown) =>
  new Set((String(text ?? '').match(/(^|[^\w#])#([^\s#]+)/g) || []).map((m) => hashtagWord(m.slice(m.indexOf('#') + 1))));

/**
 * The tags ranked best first. A tag run's `scored_tags` carry the server's score; without
 * scores the list's own order counts (template sets are already in ranked order).
 */
export const rankedTags = (tags: readonly string[] | null | undefined = [], scoredTags: readonly ScoredTag[] | null | undefined = []) => {
  const scores = new Map<string, number>();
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
export const topHashtags = (
  tags: readonly string[] | null | undefined = [],
  scoredTags: readonly ScoredTag[] | null | undefined = [],
  count = AUTO_HASHTAG_COUNT,
) => {
  const picked: string[] = [];
  rankedTags(tags, scoredTags).forEach((tag) => {
    if (picked.length >= count) return;
    if (tag.trim().split(/\s+/).length > MAX_WORDS) return;
    const word = hashtagWord(tag);
    if (word.length >= MIN_LEN && word.length <= MAX_LEN && !picked.includes(word)) picked.push(word);
  });
  return picked.map((w) => `#${w}`);
};

const removeLine = (text: string, line: string) => {
  if (!line) return text;
  const at = text.lastIndexOf(line);
  if (at < 0) return text;
  const before = text.slice(0, at).replace(/\s+$/, '');
  const after = text.slice(at + line.length).replace(/^[ \t]*\n?/, '');
  if (!after.trim()) return before;
  return before ? `${before}\n${after}` : after;
};

/**
 * Puts the hashtag line for the picked tags at the end of the description.
 * `previousLine` is the line this added last time: it is replaced (or removed when no tags are
 * picked) if it is still there, so switching tag sets doesn't pile up hashtags. Hashtags already
 * in the description are not added again, and none are added past YouTube's limit of 15.
 * Returns { text, line } where `line` is what to pass as `previousLine` next time.
 */
export const syncHashtagLine = (description: string | null | undefined, hashtags: readonly string[] | null | undefined = [], previousLine = '') => {
  const base = removeLine(String(description ?? ''), previousLine);
  const present = hashtagsIn(base);
  const room = Math.max(0, YOUTUBE_HASHTAG_LIMIT - countHashtags(base));
  const fresh = (hashtags || []).filter((h) => !present.has(hashtagWord(h))).slice(0, room);
  if (!fresh.length) return { text: base, line: '' };
  const line = fresh.join(' ');
  const trimmed = base.replace(/\s+$/, '');
  return { text: trimmed ? `${trimmed}\n\n${line}` : line, line };
};
