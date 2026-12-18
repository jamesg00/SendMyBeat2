import { rankedTags, stripHashtags, syncHashtagLine, topHashtags } from "@/lib/descriptionHashtags";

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

  it("replaces hashtags a saved description already has with the picked tags' ones", () => {
    const saved = "Beat #DrakeTypeBeat #oldtag\nBuy: link\n\n#typebeat #freebeat";
    const res = syncHashtagLine(saved, ["#draketypebeat", "#trap"]);
    expect(res.text).toBe("Beat\nBuy: link\n\n#draketypebeat #trap");
    expect(res.line).toBe("#draketypebeat #trap");
  });

  it("keeps the producer's own hashtags when no tags are picked", () => {
    expect(syncHashtagLine("Beat #mytag", []).text).toBe("Beat #mytag");
    const first = syncHashtagLine("Beat", ["#aaa"]);
    expect(syncHashtagLine(first.text, [], first.line).text).toBe("Beat");
  });

  it("swaps 15 saved hashtags for the picked ones", () => {
    const many = Array.from({ length: 15 }, (_, i) => `#tag${i}x`).join(" ");
    expect(syncHashtagLine(`Intro\n${many}`, ["#one", "#two", "#three"]).text).toBe("Intro\n\n#one #two #three");
  });

  it("leaves links and numbers alone", () => {
    expect(stripHashtags("Track #2 out now\nsite.com/#top\nC# minor #dark")).toBe("Track #2 out now\nsite.com/#top\nC# minor");
  });

  it("works on an empty description", () => {
    expect(syncHashtagLine("", ["#aaa", "#bbb"]).text).toBe("#aaa #bbb");
  });
});
