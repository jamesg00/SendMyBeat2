import { MAX_TAG_SETS, mixTagSets } from "@/pages/tools/tagMix";
import { tagsFor } from "@/lib/seoModel";
import { YOUTUBE_TAG_LIMIT, tagListChars } from "@/lib/seoTools";


describe("mixTagSets (free uploader artist picker)", () => {
  test("one artist gives that artist's tag set", () => {
    expect(mixTagSets(["drake"], [], new Set(), 2026)).toEqual(tagsFor("drake", 2026));
  });

  test("two artists take turns so both lead tags make it in, inside YouTube's limit", () => {
    const tags = mixTagSets(["drake", "future"], [], new Set(), 2026);
    expect(tags.slice(0, 2)).toEqual(["drake type beat", "future type beat"]);
    expect(tagListChars(tags)).toBeLessThanOrEqual(YOUTUBE_TAG_LIMIT);
    expect(new Set(tags.map((t) => t.toLowerCase())).size).toBe(tags.length);
  });

  test("the producer's own tags stay and removed set tags don't come back", () => {
    const tags = mixTagSets(["drake"], ["my own tag"], new Set(["free drake type beat"]), 2026);
    expect(tags).toContain("my own tag");
    expect(tags).not.toContain("free drake type beat");
  });

  test("allows up to three sets", () => {
    expect(MAX_TAG_SETS).toBe(3);
    const tags = mixTagSets(["drake", "future", "trap"], [], new Set(), 2026);
    expect(tags).toEqual(expect.arrayContaining(["drake type beat", "future type beat", "trap type beat"]));
    expect(tagListChars(tags)).toBeLessThanOrEqual(YOUTUBE_TAG_LIMIT);
  });
});
