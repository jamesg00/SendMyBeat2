// The starter description templates every account gets, shown beside the producer's own saved
// ones (the dashboard's Descriptions section, Upload Studio and the quick upload card).
// Names and blurbs are translated at render (workflow.tpl<i18n>Name / Blurb); the text stays as written.
export const DESCRIPTION_TEMPLATES = [
  {
    id: "basic-type-beat",
    i18n: "Basic", // name and blurb are translated at render: workflow.tpl<i18n>Name / Blurb
    name: "Basic Type Beat",
    blurb: "Simple SEO-friendly layout for standard YouTube beat uploads.",
    content: `🔥 Purchase / Download:

🎵 BPM:
🎹 Key:
🎧 Genre:

📩 Contact:
Email:

📺 YouTube:

⚠️ Usage:
Free for non-profit use only.
Credit: Prod. by [Your Name]

🏷️ Tags:
#typebeat #[artistname]typebeat #[genre]beat`,
  },
  {
    id: "beat-sales",
    i18n: "Sales",
    name: "Beat Sales",
    blurb: "Built to drive traffic to your beat store and license page.",
    content: `🛒 Buy / Lease This Beat:

💰 Licensing:
Basic Lease -
Premium Lease -
Exclusive -

📧 Business Email:

📺 YouTube:

🎧 More Beats / Playlist:

🏷️ Tags:
#beatsforsale #typebeat #[genre]beat`,
  },
  {
    id: "seo-discovery",
    i18n: "Seo",
    name: "SEO Discovery",
    blurb: "Keyword-first structure for artist, subgenre, and discovery terms.",
    content: `🎤 Artist / Style:
🔥 Mood / Subgenre:

🎵 BPM:
🎹 Key:

🛒 Buy / Lease:

📩 Custom Beat Contact:
Email:

📺 YouTube:

🏷️ Search Tags:
#[artistname]typebeat
#[subgenre]typebeat
#[year]typebeat
#freestylebeat`,
  },
  {
    id: "free-profit",
    i18n: "FreeProfit",
    name: "Free for Profit",
    blurb: "Clear rules for downloads, credits, and commercial upgrades.",
    content: `🔥 FREE FOR PROFIT 🔥

🎧 Free Download:

📌 Rules:
1. Credit: Prod. by [Your Name]
2. Lease required for Spotify / Apple Music / DSP release
3. Contact for exclusive rights

📩 Email:

📺 YouTube:

🎵 Beat Details:
BPM:
Key:

🏷️ Tags:
#freeforprofit #typebeat #freerapbeat`,
  },
  {
    id: "channel-conversion",
    i18n: "Channel",
    name: "Channel Conversion",
    blurb: "For producers pushing repeat listeners into playlists, socials, and store clicks.",
    content: `🛒 Buy / Lease:

🎵 BPM:
🎹 Key:

🔥 More Beats:
Playlist:

📧 Business Contact:
Email:

📺 YouTube:

⚠️ Rights:
All rights reserved unless licensed.

🏷️ Tags:
#typebeat #beatsforsale #[artistname]typebeat`,
  },
];

/** The templates with their names and blurbs in the current language. */
export const localizedDescriptionTemplates = (t) =>
  DESCRIPTION_TEMPLATES.map((tpl) => ({
    ...tpl,
    name: t(`workflow.tpl${tpl.i18n}Name`),
    blurb: t(`workflow.tpl${tpl.i18n}Blurb`),
  }));
