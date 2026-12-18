import fs from "fs";
import path from "path";
import en from "@/locales/en";
import first from "@/locales/en/first";
import rest from "@/locales/en/rest";

// Only en/first.js ships with the page; en/rest.js loads with the other pages (lib/lazyPage.js).
// Anything the first screen shows must read its English from first.js, or a phone would see raw
// keys on the homepage.
const FIRST_SCREEN = [
  "App.js",
  "pages/LandingPage.js",
  "pages/landing/RenderPreview.js",
  "components/Footer.js",
  "components/LanguagePicker.js",
  "components/FreePlusOffer.js",
  "components/PlansHost.js",
  "components/UpgradeModal.js",
  "lib/utils.js",
];

describe("English split between first load and the rest", () => {
  it("covers every namespace exactly once", () => {
    const names = [...Object.keys(first), ...Object.keys(rest)].sort();
    expect(names).toEqual(Object.keys(en).sort());
  });

  it("ships every namespace the first screen uses", () => {
    const root = path.join(__dirname, "..", "..", "..");
    const missing = [];
    for (const file of FIRST_SCREEN) {
      const src = fs.readFileSync(path.join(root, file), "utf8");
      for (const m of src.matchAll(/\bt(?:ranslateNow)?\(\s*[`"']([a-z]+)\./g)) {
        if (!(m[1] in first)) missing.push(`${file}: ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
