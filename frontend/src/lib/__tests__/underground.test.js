import {
  CLAIM_SLUG_KEY,
  SLUG_MAX,
  buildProfilePayload,
  claimProblem,
  formFromAdminProfile,
  isUndergroundSlug,
  positionValue,
  previewFromForm,
  profileLinks,
  setClaimSlug,
  slugInputFromValue,
  slugifyLinkName,
  takeClaimSlug,
  undergroundShareUrl,
} from "@/lib/underground";

describe("claim hand-off through sign-up", () => {
  beforeEach(() => localStorage.clear());

  it("gives the slug back once", () => {
    setClaimSlug("lil-beats");
    expect(takeClaimSlug()).toBe("lil-beats");
    expect(takeClaimSlug()).toBeNull();
  });

  it("drops stale or odd values", () => {
    setClaimSlug("lil-beats");
    expect(takeClaimSlug(Date.now() + 2 * 24 * 60 * 60 * 1000)).toBeNull();
    localStorage.setItem(CLAIM_SLUG_KEY, "../admin");
    expect(takeClaimSlug()).toBeNull();
    setClaimSlug("Not A Slug");
    expect(localStorage.getItem(CLAIM_SLUG_KEY)).toBeNull();
  });

  it("accepts a bare slug too", () => {
    localStorage.setItem(CLAIM_SLUG_KEY, "abc-123");
    expect(takeClaimSlug()).toBe("abc-123");
  });
});

describe("public page helpers", () => {
  it("checks slugs and builds share links", () => {
    expect(isUndergroundSlug("a-b-1")).toBe(true);
    expect(isUndergroundSlug("A_b")).toBe(false);
    expect(isUndergroundSlug("a".repeat(SLUG_MAX))).toBe(true);
    expect(isUndergroundSlug("a".repeat(SLUG_MAX + 1))).toBe(false);
    expect(undergroundShareUrl({ share_path: "/underground/x" }, "https://sendmybeat.com")).toBe("https://sendmybeat.com/underground/x");
    expect(undergroundShareUrl({ underground_slug: "y" }, "https://a.b")).toBe("https://a.b/underground/y");
  });

  it("turns a pasted channel URL into a short link name", () => {
    expect(slugifyLinkName("  Lil Ghost!! Beats ")).toBe("lil-ghost-beats");
    const yt = slugInputFromValue("https://www.youtube.com/@longproducernamebeats");
    expect(yt.slug).toBe("longproducernamebeats");
    expect(yt.youtube).toMatch(/youtube\.com\/@longproducernamebeats/);
    expect(slugInputFromValue("producer-with-a-much-longer-link-name-than-forty-chars-allowed-before").slug.length).toBeGreaterThan(40);
    expect(slugInputFromValue("just-a-path").slug).toBe("just-a-path");
  });

  it("validates a claim", () => {
    expect(claimProblem("short")).toMatch(/at least 10/);
    expect(claimProblem("x".repeat(1001))).toMatch(/1000/);
    expect(claimProblem("It's me, check my IG", "ftp://example.com/x")).toMatch(/Proof link/);
    expect(claimProblem("It's me, check my IG", "instagram.com/p/abc")).toBeNull();
  });

  it("lists only https links, known ones first", () => {
    const links = profileLinks({ website: "https://me.com", youtube: "https://youtube.com/@me", tiktok: "", other: "http://plain.example" });
    expect(links.map((l) => l.key)).toEqual(["youtube", "website"]);
    expect(links[0].label).toBe("YouTube");
  });
});

describe("admin form", () => {
  it("round-trips a profile into a payload", () => {
    const form = formFromAdminProfile({
      username: "Lil Beats",
      slug: "lil-beats",
      tags: ["trap"],
      social_links: { youtube: "https://www.youtube.com/@lil" },
      samples: [{ title: "One", url: "https://soundcloud.com/lil/one" }],
      position: 2,
    });
    const { payload, error } = buildProfilePayload({ ...form, social_links: { ...form.social_links, instagram: "@lil" } });
    expect(error).toBeUndefined();
    expect(payload).toMatchObject({
      username: "Lil Beats",
      slug: "lil-beats",
      tags: ["trap"],
      samples: [{ title: "One", url: "https://soundcloud.com/lil/one" }],
      position: 2,
      hidden: false,
    });
    expect(payload.social_links.instagram).toBe("https://www.instagram.com/lil");
  });

  it("explains what's wrong", () => {
    const base = formFromAdminProfile(null);
    expect(buildProfilePayload(base).error).toMatch(/name/);
    expect(buildProfilePayload({ ...base, username: "x", slug: "Bad Slug!" }).error).toMatch(/Link name/);
    expect(buildProfilePayload({ ...base, username: "x", slug: "https://youtube.com/@x" }).error).toMatch(/short page path/);
    expect(buildProfilePayload({ ...base, username: "x", slug: "a".repeat(SLUG_MAX) }).error).toBeUndefined();
    expect(buildProfilePayload({ ...base, username: "x", samples: [{ title: "t", url: "" }] }).error).toMatch(/Sample/);
    expect(buildProfilePayload({ ...base, username: "x", position: "1.5" }).error).toMatch(/whole number/);
  });

  it("skips empty sample rows, leaves blank order to the server and previews as verified", () => {
    const { payload } = buildProfilePayload({ ...formFromAdminProfile(null), username: "x", samples: [{ title: "", url: "" }] });
    expect(payload.samples).toEqual([]);
    expect("position" in payload).toBe(false);
    expect(positionValue(" 3 ")).toEqual({ value: 3 });
    const preview = previewFromForm({ ...formFromAdminProfile(null), social_links: { youtube: "@me" } });
    expect(preview).toMatchObject({ underground: true, verification_status: "approved", username: "Producer name" });
    expect(preview.social_links.youtube).toBe("https://www.youtube.com/@me");
  });

  it("allows industry producers with no top beat or samples", () => {
    const { payload, error } = buildProfilePayload({
      ...formFromAdminProfile(null),
      username: "ok",
      bio: "Charlotte producer",
      top_beat_url: "",
      samples: [],
      social_links: { ...formFromAdminProfile(null).social_links, instagram: "@ok" },
    });
    expect(error).toBeUndefined();
    expect(payload.top_beat_url).toBe("");
    expect(payload.samples).toEqual([]);
    expect(payload.social_links.instagram).toMatch(/instagram\.com/);
  });

  it("saves a Traktrain link on underground profiles", () => {
    const form = formFromAdminProfile(null);
    const { payload, error } = buildProfilePayload({
      ...form,
      username: "ok",
      social_links: { ...form.social_links, traktrain: "ok" },
    });
    expect(error).toBeUndefined();
    expect(payload.social_links.traktrain).toBe("https://traktrain.com/ok");
  });
});
