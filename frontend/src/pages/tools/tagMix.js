// Mixing artist and style tag sets for the free uploader's picker.
import { tagsFor } from "@/lib/seoModel";
import { YOUTUBE_TAG_LIMIT, tagListChars } from "@/lib/seoTools";

// How many artists or styles can be mixed into one upload's tags.
export const MAX_TAG_SETS = 3;

// Tags for the picked sets, taking one from each set in turn so every artist keeps its
// strongest tags, then the producer's own tags, all inside YouTube's tag limit. Tags the
// producer removed stay out.
export const mixTagSets = (slugs, extras = [], removed = new Set(), year = new Date().getFullYear()) => {
  const lists = slugs.map((slug) => tagsFor(slug, year));
  const order = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i += 1) lists.forEach((l) => l[i] && order.push(l[i]));
  const out = [];
  const seen = new Set();
  [...order, ...extras].forEach((tag) => {
    const key = tag.toLowerCase();
    if (seen.has(key) || removed.has(key)) return;
    if (tagListChars([...out, tag]) > YOUTUBE_TAG_LIMIT) return;
    seen.add(key);
    out.push(tag);
  });
  return out;
};
