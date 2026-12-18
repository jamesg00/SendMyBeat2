import { handoffCanOpenStudio } from "../studioHandoff";

const file = { name: "x" };

describe("handoffCanOpenStudio", () => {
  test("opens with both files from the card", () => {
    expect(handoffCanOpenStudio({ audioFile: file, audioFileId: "a", imageFile: file, imageFileId: "i" })).toBe(true);
  });
  test("stays closed with no files at all", () => {
    expect(handoffCanOpenStudio({ title: "beat" })).toBe(false);
    expect(handoffCanOpenStudio(null)).toBe(false);
  });
  test("stays closed with only one file", () => {
    expect(handoffCanOpenStudio({ audioFile: file, audioFileId: "a" })).toBe(false);
    expect(handoffCanOpenStudio({ imageFile: file, imageFileId: "i" })).toBe(false);
  });
  test("a file still uploading (no id yet) doesn't count", () => {
    expect(handoffCanOpenStudio({ audioFile: file, audioFileId: "", imageFile: file, imageFileId: "i" })).toBe(false);
  });
  test("a file already picked in the Studio fills the gap", () => {
    expect(handoffCanOpenStudio({ imageFile: file, imageFileId: "i" }, { audioFileId: "a0" })).toBe(true);
  });
});
