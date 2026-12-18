import { producerPath, producerShareUrl } from "@/lib/producerPage";

describe("producer page links", () => {
  it("uses the producer name", () => {
    expect(producerPath({ user_id: "u1", username: "alx.made" })).toBe("/producer/alx.made");
    expect(producerPath({ user_id: "u1", username: "lil ghost" })).toBe("/producer/lil%20ghost");
  });

  it("falls back to the account id", () => {
    expect(producerPath({ user_id: "u1", username: "" })).toBe("/producer/u1");
  });

  it("keeps unclaimed Underground producers on their Underground page", () => {
    expect(producerPath({ underground: true, claimed: false, underground_slug: "lil-ghost", user_id: "underground:p1", username: "Lil Ghost" })).toBe("/underground/lil-ghost");
  });

  it("sends claimed Underground producers to their own page", () => {
    expect(producerPath({ underground: true, claimed: true, user_id: "u1", username: "lilghost" })).toBe("/producer/lilghost");
  });

  it("builds a full share link", () => {
    expect(producerShareUrl({ username: "alx.made" }, "https://sendmybeat.com")).toBe("https://sendmybeat.com/producer/alx.made");
  });
});
