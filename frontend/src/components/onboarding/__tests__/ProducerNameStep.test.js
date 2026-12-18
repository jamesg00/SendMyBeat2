import {
  PRODUCER_NAME_MAX,
  hasDroppedChars,
  normalizeProducerName,
  producerNameErrorMessage,
  validateProducerName,
} from "../producerName";

describe("normalizeProducerName", () => {
  it("lowercases and removes spaces", () => {
    expect(normalizeProducerName("Metro Boomin")).toBe("metroboomin");
    expect(normalizeProducerName("  DJ  Mustard \t")).toBe("djmustard");
  });

  it("keeps letters, numbers, _ . - and drops anything else", () => {
    expect(normalizeProducerName("prod_by.Kay-9")).toBe("prod_by.kay-9");
    expect(normalizeProducerName("Beats!!@#🔥é")).toBe("beats");
  });

  it("handles empty input", () => {
    expect(normalizeProducerName("")).toBe("");
    expect(normalizeProducerName(undefined)).toBe("");
    expect(normalizeProducerName(null)).toBe("");
  });
});

describe("hasDroppedChars", () => {
  it("only flags characters other than spaces and capitals", () => {
    expect(hasDroppedChars("Metro Boomin")).toBe(false);
    expect(hasDroppedChars("metro!")).toBe(true);
  });
});

describe("validateProducerName", () => {
  it("needs 3 to 32 characters after normalizing", () => {
    expect(validateProducerName("").ok).toBe(false);
    expect(validateProducerName("a b").ok).toBe(false);
    expect(validateProducerName("abc")).toEqual({ ok: true, name: "abc", message: "" });
    expect(validateProducerName("x".repeat(PRODUCER_NAME_MAX)).ok).toBe(true);
    expect(validateProducerName("x".repeat(PRODUCER_NAME_MAX + 1)).ok).toBe(false);
  });

  it("checks the normalized form", () => {
    expect(validateProducerName("A !").ok).toBe(false);
    expect(validateProducerName("Metro Boomin").name).toBe("metroboomin");
  });
});

describe("producerNameErrorMessage", () => {
  it("shows the server's detail when it's a string", () => {
    const error = { response: { status: 409, data: { detail: "That name is taken. Try another." } } };
    expect(producerNameErrorMessage(error)).toBe("That name is taken. Try another.");
  });

  it("falls back to a general line otherwise", () => {
    expect(producerNameErrorMessage({ response: { data: { detail: [{ msg: "x" }] } } })).toMatch(/Couldn't save/);
    expect(producerNameErrorMessage(new Error("Network Error"))).toMatch(/Couldn't save/);
  });
});
