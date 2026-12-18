import {
  TAG_MAX_COUNT,
  addTags,
  buildSocialLinks,
  fileProblem,
  isCustomPhoto,
  normalizeLink,
  normalizeSocialLink,
  parseTagInput,
  removeTag,
  spotlightChecklist,
  spotlightPlacement,
  tagsFromProfile,
  topBeatStatus,
  youtubeVideoId,
} from "../spotlightProfile";

describe("tags", () => {
  it("splits on commas, drops # and blanks", () => {
    expect(parseTagInput("#Trap, dark ,,  plugg   nb")).toEqual(["Trap", "dark", "plugg nb"]);
  });

  it("skips duplicates whatever the case", () => {
    expect(addTags(["trap"], "Trap, drill").tags).toEqual(["trap", "drill"]);
  });

  it("stops at the server's limits and says why", () => {
    const many = Array.from({ length: TAG_MAX_COUNT }, (_, i) => `t${i}`);
    const full = addTags(many, "one more");
    expect(full.tags).toHaveLength(TAG_MAX_COUNT);
    expect(full.error).toMatch(/up to 15/);
    const long = addTags([], "x".repeat(41));
    expect(long.tags).toEqual([]);
    expect(long.error).toMatch(/40/);
  });

  it("reads stored lists and old comma strings, and removes by name", () => {
    expect(tagsFromProfile(["a", " b ", ""])).toEqual(["a", "b"]);
    expect(tagsFromProfile("a, b")).toEqual(["a", "b"]);
    expect(removeTag(["Trap", "dark"], "trap")).toEqual(["dark"]);
  });
});

describe("links", () => {
  it("matches the server: https added or upgraded, other schemes refused", () => {
    expect(normalizeLink("")).toEqual({ url: "" });
    expect(normalizeLink("beatstars.com/me").url).toBe("https://beatstars.com/me");
    expect(normalizeLink("http://site.com").url).toBe("https://site.com");
    expect(normalizeLink("javascript:alert(1)").error).toBeTruthy();
    expect(normalizeLink("localhost").error).toBeTruthy();
  });

  it("turns a handle into the platform's link", () => {
    expect(normalizeSocialLink("youtube", "@jamesbeats").url).toBe("https://www.youtube.com/@jamesbeats");
    expect(normalizeSocialLink("instagram", "@james.beats").url).toBe("https://www.instagram.com/james.beats");
    expect(normalizeSocialLink("tiktok", "jamesbeats").url).toBe("https://www.tiktok.com/@jamesbeats");
    expect(normalizeSocialLink("soundcloud", "soundcloud.com/me").url).toBe("https://soundcloud.com/me");
    expect(normalizeSocialLink("traktrain", "@alx.made").url).toBe("https://traktrain.com/alx.made");
    expect(normalizeSocialLink("traktrain", "producerok").url).toBe("https://traktrain.com/producerok");
    expect(normalizeSocialLink("traktrain", "traktrain.com/alx.made").url).toBe("https://traktrain.com/alx.made");
  });

  it("warns, without refusing, when a link is for another site", () => {
    const r = normalizeSocialLink("youtube", "https://instagram.com/me");
    expect(r.url).toBe("https://instagram.com/me");
    expect(r.warning).toMatch(/YouTube/);
  });

  it("keeps links it has no row for and reports bad ones", () => {
    const { payload, errors } = buildSocialLinks({ youtube: "@me", twitter: "x.com/me", instagram: "", tiktok: "ftp://nope" });
    expect(payload).toEqual({ youtube: "https://www.youtube.com/@me", twitter: "https://x.com/me", instagram: "" });
    expect(Object.keys(errors)).toEqual(["tiktok"]);
  });
});

describe("top beat", () => {
  it("recognises YouTube videos the way the server does", () => {
    expect(youtubeVideoId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeVideoId("https://www.youtube.com/watch?list=x&v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(topBeatStatus("youtube.com/shorts/dQw4w9WgXcQ").kind).toBe("youtube");
  });

  it("tells uploads, pages, channel links and junk apart", () => {
    const audio = { kind: "audio", url: "https://api.x.com/api/producers/u/top-beat/audio?v=1", title: "night" };
    expect(topBeatStatus(audio.url, audio)).toMatchObject({ kind: "audio", title: "night" });
    expect(topBeatStatus("beatstars.com/beat/1").kind).toBe("link");
    expect(topBeatStatus("youtube.com/@me").warning).toBeTruthy();
    expect(topBeatStatus("not a link").kind).toBe("invalid");
    expect(topBeatStatus("").kind).toBe("empty");
  });
});

describe("files", () => {
  it("checks type and size before uploading", () => {
    const img = { name: "a.png", type: "image/png", size: 1000 };
    expect(fileProblem(img, { types: ["image/png"], maxBytes: 2000, label: "photo" })).toBeNull();
    expect(fileProblem({ ...img, size: 3000 }, { types: ["image/png"], maxBytes: 2000, label: "photo" })).toMatch(/under/);
    expect(fileProblem({ name: "a.gif", type: "image/gif", size: 1 }, { types: ["image/png"], maxBytes: 2000, label: "photo" })).toMatch(/JPG/);
    expect(fileProblem({ name: "beat.MP3", type: "audio/mpeg", size: 1 }, { extensions: ["mp3"], maxBytes: 9, label: "beat" })).toBeNull();
  });
});

describe("checklist and placement", () => {
  it("only counts a real photo, and ticks what the card shows", () => {
    expect(isCustomPhoto("data:image/svg+xml;utf8,<svg/>")).toBe(false);
    expect(isCustomPhoto("data:image/webp;base64,AAA")).toBe(true);
    const items = spotlightChecklist({ avatar_url: "data:image/webp;base64,AAA", bio: " hi ", tags: [], top_beat_url: "", social_links: { youtube: "@me" } });
    expect(items.filter((i) => i.done).map((i) => i.id)).toEqual(["photo", "bio", "youtube"]);
  });

  it("finds which lists a producer is in", () => {
    const data = {
      featured_producers: [],
      trending_producers: [{ user_id: "a" }],
      new_producers: [{ user_id: "b" }],
      all_producers: [{ user_id: "a" }, { user_id: "b" }],
    };
    expect(spotlightPlacement(data, "b")).toEqual({ listed: true, sections: ["New", "Network"], networkRank: 2 });
    expect(spotlightPlacement(data, "z").listed).toBe(false);
  });

  it("names the Underground section for a claimed producer", () => {
    const data = { underground_producers: [{ user_id: "u", underground: true }], all_producers: [{ user_id: "u" }] };
    expect(spotlightPlacement(data, "u").sections).toEqual(["Underground", "Network"]);
  });
});
