import {
  NEW_DESCRIPTION,
  builtinDescriptionValue,
  descriptionContentFor,
  isBuiltinDescription,
  savedDescriptionId,
} from "@/lib/descriptionChoices";
import { DESCRIPTION_TEMPLATES } from "@/lib/descriptionTemplates";

const saved = [{ id: "d1", title: "My links", content: "Buy: my store" }];

describe("description choices", () => {
  test("only a saved id goes to the server", () => {
    expect(savedDescriptionId("d1")).toBe("d1");
    expect(savedDescriptionId(builtinDescriptionValue("beat-sales"))).toBe("");
    expect(savedDescriptionId(NEW_DESCRIPTION)).toBe("");
    expect(savedDescriptionId("")).toBe("");
    expect(savedDescriptionId(undefined)).toBe("");
  });

  test("each choice gives its text", () => {
    const tpl = DESCRIPTION_TEMPLATES[1];
    expect(isBuiltinDescription(builtinDescriptionValue(tpl.id))).toBe(true);
    expect(descriptionContentFor(builtinDescriptionValue(tpl.id), saved)).toBe(tpl.content);
    expect(descriptionContentFor("d1", saved)).toBe("Buy: my store");
    expect(descriptionContentFor(NEW_DESCRIPTION, saved)).toBe("");
    expect(descriptionContentFor("missing", saved)).toBe("");
    expect(descriptionContentFor(builtinDescriptionValue("nope"), saved)).toBe("");
  });

  test("all five built-in templates are there for a new account", () => {
    expect(DESCRIPTION_TEMPLATES.map((tpl) => tpl.id)).toEqual([
      "basic-type-beat",
      "beat-sales",
      "seo-discovery",
      "free-profit",
      "channel-conversion",
    ]);
  });
});
