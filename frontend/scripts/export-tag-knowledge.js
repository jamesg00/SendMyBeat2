#!/usr/bin/env node
/*
 * Copies the artist and style knowledge the tag set pages use (src/lib/seoModel.js) into
 * backend/services/data/tag_knowledge.json, so the live tag generator starts from the same
 * researched tags, spellings, styles and close artists as the free pages.
 *
 *   node frontend/scripts/export-tag-knowledge.js
 *
 * Run it after changing ARTISTS, STYLES, SEARCH_DATA or TOP_SONGS. backend/test_tag_mix.py fails when the
 * JSON is out of date with seoModel.js.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { pathToFileURL } = require("url");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "..", "backend", "services", "data", "tag_knowledge.json");

async function loadModel() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "smb-tags-"));
  const file = path.join(tmp, "seoModel.mjs");
  fs.copyFileSync(path.join(ROOT, "src/lib/seoModel.js"), file);
  try {
    return await import(pathToFileURL(file).href);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function build(model) {
  const { ARTISTS, STYLES, SEARCH_DATA, TOP_SONGS, tagsFor } = model;
  const nameOf = (slug) => (ARTISTS[slug] ? ARTISTS[slug].name : STYLES[slug] ? STYLES[slug].name : "");
  const entry = (slug, set, kind) => {
    const data = SEARCH_DATA[slug] || {};
    return {
      name: set.name,
      kind,
      aliases: set.aliases || [],
      styles: set.styles || [],
      related: (set.related || []).map(nameOf).filter(Boolean),
      curated_tags: data.tags || [],
      searches: data.searches || [],
      // The artist's most popular songs, best first, for "<song> type beat" tags.
      top_songs: (TOP_SONGS && TOP_SONGS[slug]) || [],
      // The ready-made set the tag set page shows, offered as a template in Upload Studio.
      // "{year}" stays a placeholder; the backend fills in the current year.
      template_tags: tagsFor(slug, "{year}"),
    };
  };
  const out = { artists: {}, styles: {} };
  Object.entries(ARTISTS).forEach(([slug, set]) => { out.artists[slug] = entry(slug, set, "artist"); });
  Object.entries(STYLES).forEach(([slug, set]) => { out.styles[slug] = entry(slug, set, "style"); });
  return out;
}

async function main() {
  const json = JSON.stringify(build(await loadModel()), null, 1) + "\n";
  if (process.argv.includes("--print")) {
    process.stdout.write(json);
    return;
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, json);
  console.log(`Wrote ${path.relative(process.cwd(), OUT)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
