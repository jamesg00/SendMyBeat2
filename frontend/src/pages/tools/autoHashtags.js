// The free uploader's "Add top 3 tags as hashtags": the picked tags' top 3 go at the end of the
// description as a hashtag line (lib/descriptionHashtags.js does the line itself). This adds the
// uploader's own rules on top: the on/off choice, the description's character limit, and what
// to tell the producer about it.
import { syncHashtagLine, topHashtags } from "@/lib/descriptionHashtags";
import { YOUTUBE_HASHTAG_LIMIT, charLength, countHashtags } from "@/lib/seoTools";

export const AUTO_HASHTAGS_KEY = "smb_mup_auto_hashtags";

// Why no line was added, or "added". The page shows a hint for each.
export const AUTO_HASHTAG_STATES = {
  off: "off",
  added: "added",
  noTags: "noTags", // no tags picked yet
  present: "present", // the description already has these hashtags
  full: "full", // the description already has YouTube's 15 hashtags
  tooLong: "tooLong", // the line would push the description past its limit
};

/**
 * Puts (or swaps, or takes out) the auto hashtag line at the end of `description`.
 * `previousLine` is the `line` this returned last time. Returns
 * { text, line, hashtags: ['#a', ...] (what was added), state }.
 */
export const applyAutoHashtags = ({ description = "", tags = [], enabled = true, previousLine = "", limit = Infinity }) => {
  const wanted = enabled ? topHashtags(tags) : [];
  const result = syncHashtagLine(description, wanted, previousLine);
  const done = (text, line, state) => ({ text, line, hashtags: line ? line.split(" ") : [], state });
  if (!enabled) return done(result.text, "", AUTO_HASHTAG_STATES.off);
  if (!wanted.length) return done(result.text, "", AUTO_HASHTAG_STATES.noTags);
  if (result.line && charLength(result.text) > limit) {
    // Leave the description as the producer had it, minus the line we added before.
    return done(syncHashtagLine(description, [], previousLine).text, "", AUTO_HASHTAG_STATES.tooLong);
  }
  if (result.line) return done(result.text, result.line, AUTO_HASHTAG_STATES.added);
  const full = countHashtags(result.text) >= YOUTUBE_HASHTAG_LIMIT;
  return done(result.text, "", full ? AUTO_HASHTAG_STATES.full : AUTO_HASHTAG_STATES.present);
};

/** The description without the auto hashtag line: what the producer wrote themselves. */
export const ownDescription = (description = "", line = "") => syncHashtagLine(description, [], line).text;

/** True when the description holds nothing but the auto hashtag line (or nothing at all). */
export const isDescriptionEmpty = (description = "", line = "") => !ownDescription(description, line).trim();

// The on/off choice, remembered in this browser. On unless the producer turned it off.
export const readAutoHashtags = (storage) => {
  try {
    const store = storage === undefined ? window.localStorage : storage;
    return store?.getItem(AUTO_HASHTAGS_KEY) !== "0";
  } catch {
    return true;
  }
};

export const saveAutoHashtags = (on, storage) => {
  try {
    const store = storage === undefined ? window.localStorage : storage;
    store?.setItem(AUTO_HASHTAGS_KEY, on ? "1" : "0");
  } catch {
    // Private windows and blocked storage: the choice just isn't remembered.
  }
};
