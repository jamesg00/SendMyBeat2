import { rankedTags, syncHashtagLine, topHashtags } from "@/lib/descriptionHashtags";

describe("topHashtags", () => {
  it("takes the highest scored tags first", () => {
    const tags = ["trap beat", "drake type beat", "drake", "dark trap"];
    const scored = [
      { tag: "trap beat", score: 40 },
      { tag: "drake type beat", score: 90 },
      { tag: "drake", score: 70 },
      { tag: "dark trap", score: 10 },
    ];
    expect(rankedTags(tags, scored)).toEqual(["drake type beat", "drake", "trap beat", "dark trap"]);
    expect(topHashtags(tags, scored)).toEqual(["#draketypebeat", "#drake", "#trapbeat"]);
  });

  it("keeps the list order without scores and skips long or repeated tags", () => {
    const tags = ["Ken Carson type beat", "ken carson type beat", "a really long tag that rambles on", "rage", "x", "opium"];
    expect(topHashtags(tags)).toEqual(["#kencarsontypebeat", "#rage", "#opium"]);
  });
});

describe("syncHashtagLine", () => {
  it("adds the line at the end and swaps it when the tags change", () => {
    const first = syncHashtagLine("Buy the beat: link\nBPM 140", ["#a1a", "#b2b", "#c3c"]);
    expect(first.text).toBe("Buy the beat: link\nBPM 140\n\n#a1a #b2b #c3c");
    const second = syncHashtagLine(first.text, ["#ddd", "#eee"], first.line);
    expect(second.text).toBe("Buy the beat: link\nBPM 140\n\n#ddd #eee");
    const cleared = syncHashtagLine(second.text, [], second.line);
    expect(cleared.text).toBe("Buy the beat: link\nBPM 140");
    expect(cleared.line).toBe("");
  });

  it("keeps text the producer wrote after the line", () => {
    const first = syncHashtagLine("Intro", ["#aaa"]);
    const edited = `${first.text}\nThanks for listening`;
    expect(syncHashtagLine(edited, ["#bbb"], first.line).text).toBe("Intro\nThanks for listening\n\n#bbb");
  });

  it("doesn't repeat hashtags the description already has", () => {
    const res = syncHashtagLine("Beat #DrakeTypeBeat", ["#draketypebeat", "#trap"]);
    expect(res.text).toBe("Beat #DrakeTypeBeat\n\n#trap");
  });

  it("stays under YouTube's 15 hashtag limit", () => {
    const many = Array.from({ length: 14 }, (_, i) => `#tag${i}x`).join(" ");
    const res = syncHashtagLine(many, ["#one", "#two", "#three"]);
    expect(res.line).toBe("#one");
  });

  it("works on an empty description", () => {
    expect(syncHashtagLine("", ["#aaa", "#bbb"]).text).toBe("#aaa #bbb");
  });
});
