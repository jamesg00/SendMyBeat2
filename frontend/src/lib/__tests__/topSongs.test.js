import { ARTISTS, TOP_SONGS, moreTagsFor, songTag, songTagsFor, tagsFor, youtubeTagChars } from "@/lib/seoModel";

describe("top song tags", () => {
  it("writes them like the landing page examples", () => {
    expect(songTag("Travis Scott", "SICKO MODE")).toBe("sicko mode type beat");
    expect(songTag("Travis Scott", "FE!N")).toBe("travis scott fein type beat");
    expect(songTag("Drake", "Passionfruit")).toBe("drake passionfruit type beat");
    expect(songTag("Drake", "God's Plan")).toBe("gods plan type beat");
    expect(songTag("Bad Bunny", "DÁKITI")).toBe("bad bunny dakiti type beat");
    expect(songTag("Aitch", "RMB (Ring My Bell)")).toBe("aitch rmb type beat");
  });

  it("covers every artist", () => {
    Object.keys(ARTISTS).forEach((slug) => expect(songTagsFor(slug).length).toBeGreaterThan(0));
    expect(Object.keys(TOP_SONGS).every((slug) => ARTISTS[slug])).toBe(true);
  });

  it("puts the top 3 in each artist's set within 500 characters and offers the rest as swaps", () => {
    const year = 2026;
    Object.keys(ARTISTS).forEach((slug) => {
      const set = tagsFor(slug, year);
      expect(youtubeTagChars(set)).toBeLessThanOrEqual(500);
    });
    const travis = tagsFor("travis-scott", year);
    expect(travis).toEqual(expect.arrayContaining(["sicko mode type beat", "highest in the room type beat"]));
    const all = [...travis, ...moreTagsFor("travis-scott", year)];
    expect(all).toContain("travis scott antidote type beat");
  });
});
