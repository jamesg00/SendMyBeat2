import {
  AUTO_HASHTAGS_KEY,
  AUTO_HASHTAG_STATES as S,
  applyAutoHashtags,
  isDescriptionEmpty,
  ownDescription,
  readAutoHashtags,
  saveAutoHashtags,
} from "@/pages/tools/autoHashtags";
import { mixTagSets } from "@/pages/tools/tagMix";

const TAGS = ["drake type beat", "future type beat", "trap beat", "dark trap"];

describe("applyAutoHashtags (free uploader)", () => {
  test("adds the top 3 tags as a hashtag line at the end", () => {
    const r = applyAutoHashtags({ description: "Buy: link\nBPM 140", tags: TAGS });
    expect(r.state).toBe(S.added);
    expect(r.hashtags).toEqual(["#draketypebeat", "#futuretypebeat", "#trapbeat"]);
    expect(r.text).toBe("Buy: link\nBPM 140\n\n#draketypebeat #futuretypebeat #trapbeat");
    expect(r.line).toBe("#draketypebeat #futuretypebeat #trapbeat");
  });

  test("changing tags swaps the line instead of piling up", () => {
    const first = applyAutoHashtags({ description: "My beat", tags: TAGS });
    const second = applyAutoHashtags({ description: first.text, tags: ["trap", "808 beat", "hard beat"], previousLine: first.line });
    expect(second.text).toBe("My beat\n\n#trap #808beat #hardbeat");
  });

  test("works with the picker's mixed tag sets", () => {
    const tags = mixTagSets(["drake", "future"], [], new Set(), 2026);
    const r = applyAutoHashtags({ description: "", tags });
    expect(r.hashtags.slice(0, 2)).toEqual(["#draketypebeat", "#futuretypebeat"]);
    expect(r.text).toBe(r.line);
  });

  test("no tags removes the line it added", () => {
    const first = applyAutoHashtags({ description: "My beat", tags: TAGS });
    const r = applyAutoHashtags({ description: first.text, tags: [], previousLine: first.line });
    expect(r).toMatchObject({ text: "My beat", line: "", state: S.noTags });
  });

  test("turning it off removes the line, turning it on adds it back", () => {
    const first = applyAutoHashtags({ description: "My beat", tags: TAGS });
    const off = applyAutoHashtags({ description: first.text, tags: TAGS, enabled: false, previousLine: first.line });
    expect(off).toMatchObject({ text: "My beat", line: "", state: S.off });
    const on = applyAutoHashtags({ description: off.text, tags: TAGS, previousLine: off.line });
    expect(on.text).toBe(first.text);
  });

  test("hand edits above the line are kept when tags change", () => {
    const first = applyAutoHashtags({ description: "My beat", tags: TAGS });
    const edited = first.text.replace("My beat", "My beat\nContact: me");
    const r = applyAutoHashtags({ description: edited, tags: ["trap"], previousLine: first.line });
    expect(r.text).toBe("My beat\nContact: me\n\n#trap");
  });

  test("skips the line when it would pass the description limit", () => {
    const long = "x".repeat(4990);
    const r = applyAutoHashtags({ description: long, tags: TAGS, limit: 5000 });
    expect(r).toMatchObject({ text: long, line: "", hashtags: [], state: S.tooLong });
  });

  test("going over the limit also takes out the old line", () => {
    const first = applyAutoHashtags({ description: "x".repeat(4960), tags: ["trap"], limit: 5000 });
    expect(first.state).toBe(S.added);
    const r = applyAutoHashtags({ description: first.text, tags: TAGS, previousLine: first.line, limit: 5000 });
    expect(r.state).toBe(S.tooLong);
    expect(r.text).toBe("x".repeat(4960));
  });

  test("hashtags already in the description are replaced by the picked tags' ones", () => {
    const r = applyAutoHashtags({ description: "My beat #oldtag\n#typebeat #freebeat", tags: TAGS });
    expect(r).toMatchObject({ text: "My beat\n\n#draketypebeat #futuretypebeat #trapbeat", state: S.added });
  });

  test("15 saved hashtags make way for the picked ones", () => {
    const desc = Array.from({ length: 15 }, (_, i) => `#tag${i}`).join(" ");
    const r = applyAutoHashtags({ description: desc, tags: TAGS });
    expect(r).toMatchObject({ text: "#draketypebeat #futuretypebeat #trapbeat", state: S.added });
  });
});

describe("Tab-fill with the hashtag line", () => {
  test("a description holding only the auto line counts as empty", () => {
    const r = applyAutoHashtags({ description: "", tags: TAGS });
    expect(isDescriptionEmpty(r.text, r.line)).toBe(true);
    expect(isDescriptionEmpty("My beat\n\n" + r.line, r.line)).toBe(false);
    expect(isDescriptionEmpty("", "")).toBe(true);
    expect(ownDescription("My beat\n\n" + r.line, r.line)).toBe("My beat");
  });

  test("filling the example keeps the hashtag line at the end", () => {
    const example = "Purchase / download link\nBPM and key\nContact\n#typebeat";
    const r = applyAutoHashtags({ description: example, tags: TAGS, limit: 5000 });
    expect(r.text.startsWith("Purchase / download link\nBPM and key\nContact")).toBe(true);
    expect(r.text).not.toContain("#typebeat");
    expect(r.text.endsWith(r.line)).toBe(true);
    expect(r.line).toBe("#draketypebeat #futuretypebeat #trapbeat");
  });
});

describe("remembering the switch", () => {
  const memory = () => {
    const data = {};
    return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => (data[k] = String(v)) };
  };

  test("on by default, remembers off and on", () => {
    const store = memory();
    expect(readAutoHashtags(store)).toBe(true);
    saveAutoHashtags(false, store);
    expect(store.getItem(AUTO_HASHTAGS_KEY)).toBe("0");
    expect(readAutoHashtags(store)).toBe(false);
    saveAutoHashtags(true, store);
    expect(readAutoHashtags(store)).toBe(true);
  });

  test("blocked storage doesn't throw and stays on", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readAutoHashtags(broken)).toBe(true);
    expect(() => saveAutoHashtags(false, broken)).not.toThrow();
  });

  test("uses localStorage when no store is given", () => {
    window.localStorage.removeItem(AUTO_HASHTAGS_KEY);
    expect(readAutoHashtags()).toBe(true);
    saveAutoHashtags(false);
    expect(readAutoHashtags()).toBe(false);
    window.localStorage.removeItem(AUTO_HASHTAGS_KEY);
  });
});
