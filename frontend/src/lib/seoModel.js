// Everything search engines read about SendMyBeat's public pages: titles, descriptions,
// page copy, tag sets, FAQs and structured data. The React pages render from this file,
// and scripts/prerender-seo.js turns the same data into static HTML and the sitemap at
// build time, so what Google reads matches what visitors see.
//
// Keep this file free of imports: the build script loads it outside webpack.

export const SITE = "https://www.sendmybeat.com";
/**
 * Optional static fallback only. The Contact page loads the live address from /api/contact,
 * which is SMTP_FROM — the same business mailbox Beat of the Week emails send from.
 */
export const CONTACT_EMAIL = "";

// Titles and copy can say "{year}"; it's filled in with the current year when shown.
export const withYear = (text, year) => String(text).split("{year}").join(String(year));

export const TAG_HUB_PATH = "/type-beat-tags";
export const tagSetPath = (slug) => `${TAG_HUB_PATH}/${slug}`;
export const freeTagLink = (query) => `/free-tag-generator?q=${encodeURIComponent(query)}`;

export const STATIC_PAGES = {
  "/": {
    title: "SendMyBeat: Upload Beats to YouTube Free | Tags, Visualizer, No Card",
    description:
      "Free beat uploader for YouTube: generate type beat tags, render a visualizer video, and publish to your own channel. A clean TunesToTube alternative — try it free, no card needed.",
    priority: "1.0",
    changefreq: "weekly",
  },
  "/spotlight": {
    title: "Producer Spotlight: trending type-beat producers | SendMyBeat",
    description: "See which beat producers are trending on SendMyBeat this week, who's new, and who's featured.",
    priority: "0.6",
    changefreq: "daily",
  },
  "/about": {
    title: "About SendMyBeat: YouTube tools for beat producers",
    description: "Why SendMyBeat exists and what it does: YouTube tags, descriptions, visualizer videos and uploads for type-beat producers.",
    priority: "0.5",
    changefreq: "monthly",
  },
  "/contact": {
    title: "Contact SendMyBeat",
    description: "Email the SendMyBeat team about the free tools, your account, privacy requests, or partnership questions.",
    priority: "0.5",
    changefreq: "yearly",
  },
  "/privacy-policy": {
    title: "Privacy Policy | SendMyBeat",
    description: "How SendMyBeat collects, uses and protects your data.",
    priority: "0.2",
    changefreq: "yearly",
  },
  "/terms": {
    title: "Terms and Conditions | SendMyBeat",
    description: "The terms for using SendMyBeat.",
    priority: "0.2",
    changefreq: "yearly",
  },
};

// The homepage's copy. LandingPage.js renders its steps, features, plans and FAQ from
// here, and scripts/prerender-seo.js writes the same copy into build/index.html, so the
// homepage's HTML has real words in it before JavaScript runs.
export const HOME = {
  eyebrow: "For beat producers on YouTube",
  h1: "SendMyBeat generates tags, renders your beat video and uploads to YouTube.",
  lede: "Start with your beat and artwork. Generate tags, write a description, pick a layout and add a visualizer. Preview the video, publish to your own YouTube channel, then see what to fix next.",
  ticks: ["No card to start", "Uploads to your own channel", "Works on your phone too"],
  // High-intent paths producers search for; shown as plain links under the hero CTAs.
  intentLinks: [
    ["/upload-mp3-to-youtube", "Free MP3 to YouTube uploader"],
    ["/upload-beats-to-youtube", "Upload beats to YouTube"],
    ["/free-beat-uploader", "Free beat uploader"],
  ],
  // Public prose a reviewer (or crawler) can read without logging in.
  publicValue: {
    eyebrow: "What you get in public",
    title: "Useful without an account",
    body: "SendMyBeat is a working studio for type-beat producers, not a directory of empty pages. Anyone can try the free tag generator, title tools and guides below. Signing up unlocks Upload Studio and channel analytics — the free tools stay free either way.",
    points: [
      {
        title: "Free tools that do real work",
        body: "Generate YouTube tags from live searches, build titles and descriptions, count characters, and upload an MP3 to your channel. Limits are written on each page so you know what is free.",
      },
      {
        title: "Guides written for producers",
        body: "Tag sets, blog posts and how-to pages explain titles, tags, thumbnails and upload habits with examples you can copy — not filler paragraphs around a widget.",
      },
      {
        title: "How the free tools stay free",
        body: "Ads may show on free tool pages for visitors who are not on a paid plan. Paid plans remove those ads and raise your generation and upload limits. Privacy and contact details are linked in the footer.",
      },
    ],
  },
  steps: [
    { id: "generate", title: "Generate tags", body: "Type an artist or a vibe. Get tag suggestions from YouTube videos, then use the meter to stay under YouTube's 500-character limit." },
    { id: "review", title: "Review the ranking", body: "Every tag gets a score from real search demand and competition. See them best to worst, open one to read why, and cut the weak ones." },
    { id: "upload", title: "Upload from the studio", body: "Drop in your beat and cover art. Upload Studio renders the video and publishes it to your channel with the title, tags and description filled in." },
    { id: "grow", title: "See what's working", body: "Analytics compares each upload with your own average and suggests better titles. Pros shows how the biggest producers grew, with moves you can copy." },
  ],
  features: [
    { id: "studio", title: "Upload Studio", body: "Beat plus artwork becomes a video. Pick the layout, add a visualizer, preview it and publish to your channel without leaving the page." },
    { id: "tags", title: "Tags that rank", body: "A scored tag set that fills YouTube's 500 characters: up to 50 tags per run, each ranked on search demand and competition." },
    { id: "descriptions", title: "Descriptions", body: "Start from a template for type beats, beat sales or free-for-profit, then save your own to reuse on every upload." },
    { id: "analytics", title: "Channel analytics", pro: true, body: "Views per upload against your average, the title patterns that win and lose, and a better title for each weak upload." },
    { id: "pros", title: "Pros", pro: true, body: "Why the biggest type-beat producers blew up, how their channels work, how close your style is, and a 14-day plan to close the gap." },
    { id: "spotlight", title: "Spotlight", body: "A public profile with your top beat, a leaderboard driven by upload streaks, and other producers to follow." },
  ],
  plans: [
    { id: "trial", name: "Free", price: "$0", per: "no card", limit: 5, unit: "a day", lines: ["5 AI tag generations a day, free forever", "3 Upload Studio videos to try it", "Free MP3 uploader, 3 a day (watermarked)", "Need more? Plus at $5/mo. Cancel anytime"] },
    { id: "plus", name: "Plus", price: "$5", per: "/mo", limit: 50, unit: "a month", lines: ["50 AI generations a month", "50 YouTube uploads a month", "Tags, descriptions and Upload Studio", "No watermark"] },
    { id: "pro", name: "Pro", price: "$10", per: "/mo", limit: 100, unit: "a month", lines: ["100 AI generations a month", "100 YouTube uploads a month", "Copy a pro producer's style", "Pro breakdowns and channel analytics", "Run several jobs at once"] },
  ],
  faq: [
    ["Do I need a card to try it?", "No. A free account gets 5 AI tag generations a day, free forever (they reset at midnight UTC), plus 3 Upload Studio videos to try it and the free MP3 uploader at 3 uploads a day. No card needed. Plus and Pro add more generations and uploads every month."],
    ["Is this a free TunesToTube alternative?", "Yes, for beat producers. The free uploader turns an MP3 and a still image or GIF into a YouTube video on your channel. Upload Studio adds visualizers, layouts and AI-scored tags. Plus removes the watermark."],
    ["Where do the tags come from?", "From YouTube itself: what people type into search, and the tags on videos that already rank for your artist. AI adds variations, then every tag is scored."],
    ["Does it upload to my own channel?", "Yes. You connect your Google account once, and uploads go to that YouTube channel as public, unlisted or private videos."],
    ["What can I do without a plan?", "Generate tags 5 times a day, make your 3 free Upload Studio videos, upload with the free MP3 uploader 3 times a day (with a small watermark), browse Spotlight and read the Pros stories. More Upload Studio videos, no watermark and analytics need a plan."],
    ["Is there a phone app?", "An Android app with the same account and features is on the way."],
  ],
};

export const FREE_TAG_PAGE = {
  path: "/free-tag-generator",
  title: "Free Type Beat Tag Generator for YouTube ({year}) | SendMyBeat",
  description:
    "Free YouTube tag generator for type beats, no sign-up. Type an artist and get tags from live YouTube searches, sized for the 500-character limit. Copy and paste.",
  h1: "Free YouTube tag generator for type beats",
  lede:
    'Type an artist or a vibe, like "future type beat" or "dark trap". You get YouTube tags pulled from what people search and the tags on videos that already rank, sized for YouTube\'s 500-character limit. 3 free runs a day, no sign-up.',
  how: [
    [
      "How the tags are picked",
      "SendMyBeat reads YouTube's own search suggestions and the tags on type beats that already rank for your artist. AI adds close variations, then every tag is scored on search demand and competition, and the weakest are cut so the set fits in YouTube's tag box.",
    ],
    [
      "Why it beats a generic tag generator",
      "General tag tools are built for vlogs and gaming. Type beat buyers search differently: the artist's name, the year, \"free\", the style and common misspellings. This generator is built around those searches and leaves out broad one-word tags that put your beat up against millions of videos.",
    ],
    [
      "What a solid type beat tag list looks like",
      "Lead with one clear focus phrase (\"gunna type beat\"), add close variants people actually type (\"gunna type beat {year}\", \"melodic gunna type beat\"), then a short style cluster (\"trap type beat\", \"melodic trap\"). Skip random big-name artists that do not match the sound — mismatched tags bring viewers who leave fast.",
    ],
    [
      "Limits, ads and your rights",
      "You get 3 full tag runs a day without an account; a free account raises that to 5 a day. Ad banners may appear for free visitors on this page; paid plans remove those ads and unlock Upload Studio, visualizers and channel insights. The tags you generate are yours to paste into YouTube Studio — we do not claim rights to them. Questions? Open the Contact page.",
    ],
  ],
  featured: ["drake", "ken-carson", "travis-scott", "future", "playboi-carti", "central-cee"],
  // Quick picks from the underground wave (UNDERGROUND_TAG_SETS), most searched first.
  underground: ["nettspend", "osamason", "xaviersobased", "fakemink", "esdeekid", "glokk40spaz", "ice-spice", "pinkpantheress", "che", "2hollis", "nine-vicious", "homixide-gang", "snow-strippers"],
  faq: [
    [
      "Is the tag generator really free?",
      "Yes. You get 3 full runs a day without an account. Sign up free for 5 tag generations a day, plus 3 Upload Studio videos, no card needed. Need more? Plus is $5 a month for 50 of each.",
    ],
    [
      "How many tags should a type beat have?",
      "YouTube gives you 500 characters of tags. Most type beats fit 15 to 30 focused tags in that space. Relevance matters more than count, so cut anything that doesn't describe your beat.",
    ],
    [
      "Do YouTube tags still matter?",
      "YouTube says tags play a small role next to your title, thumbnail and description, and mostly help with misspellings. Type beats are the exception where that small role counts: buyers search exact artist names, years and spellings, and tags cover the variations your title can't.",
    ],
    [
      "Should I put the year in my type beat tags?",
      "Yes. Buyers often search \"type beat {year}\", so add the year to your main artist tag and update it each January.",
    ],
    [
      "Where do I paste the tags?",
      "In YouTube Studio, open your video's details, scroll to Tags (under Show more) and paste. The tags here are already comma-separated, so they split into separate tags on paste.",
    ],
    [
      "Is this a producer tag maker?",
      "No. These are YouTube search tags, the keywords that help buyers find your upload. A producer tag is the voice drop inside your beat. The Tag my beat page explains the difference.",
    ],
    [
      "Who do I contact if a result looks wrong?",
      "Open the Contact page with the search you used and what looked off. Privacy and Terms are linked in the site footer.",
    ],
  ],
};

// ---- Free tool pages ----------------------------------------------------------------
// One page per tool producers search for. "tool" picks the widget (pages/tools/). "tags"
// is the AI tag generator (3 free runs a day, shared with /free-tag-generator); the rest run in
// the browser from lib/seoTools.js, with no sign-up and no limit. "example" fills the tool
// before a visitor types and is what the prerendered page shows as sample output; "cta" is
// the prerendered button that leads to the tool.
export const TOOL_PAGES = {
  "/tag-my-beat": {
    tool: "tags",
    cta: "Generate my tags",
    nav: "Tag my beat",
    appName: "SendMyBeat Tag My Beat",
    eyebrow: "Free tool, no account",
    title: "Tag My Beat: Free YouTube Tag Generator for Your Beat ({year}) | SendMyBeat",
    description:
      "Tag your beat for YouTube free, no sign-up: type the artist it sounds like and get scored search tags that fit the 500-character limit. Not a voice tag maker.",
    h1: "Tag my beat: free YouTube tags in one click",
    lede: 'Type the artist or sound your beat goes for, like "travis scott type beat". You get YouTube tags from live searches, each with a score so you can see which ones pull their weight. 3 free runs a day, no sign-up.',
    how: [
      [
        "How to tag a beat for YouTube",
        'Lead with the artist plus "type beat" and the year, add the style and mood, then the spellings buyers use. Keep the whole set under YouTube\'s 500 characters, then paste it into the Tags box in YouTube Studio.',
      ],
      [
        "What the colours mean",
        "Each tag gets a score out of 100 from search demand, competition and how close it is to your search. Green is 60 or more, amber 45 to 59, red under 45. Swap red tags for something closer to your beat.",
      ],
    ],
    extra: [
      [
        "Looking for a producer voice tag?",
        "A producer tag, or voice tag, is the short audio drop inside your beat, like \"you're now listening to...\". SendMyBeat doesn't make those. It makes YouTube search tags, the keywords that decide which searches your upload shows up in. Record your drop or use a voice tag tool, put it in the first bars, bounce the beat, then tag the upload here.",
      ],
      [
        "Worked example",
        'Search "travis scott type beat". Expect a shortlist led by that phrase plus year and style variants, each with a colour score. Keep greens, rethink reds, paste into YouTube Studio under Tags. Pair the same focus phrase in your title and the first line of the description so title, tags and description agree.',
      ],
    ],
    faq: [
      [
        "Is it free to tag my beat here?",
        "Yes. You get 3 full tag runs a day without an account. Sign up free for 5 tag generations a day, plus 3 Upload Studio videos, no card needed. The title, description, hashtag and tag counter tools on this site run in your browser and are free with no limit.",
      ],
      [
        "Does this make a producer tag or voice tag?",
        "No. This makes YouTube search tags, the keywords you paste into YouTube Studio. A producer tag is a voice drop in the audio, which you record yourself or make with a voice tag tool.",
      ],
      [
        "How many tags should I put on a beat?",
        "As many focused tags as fit in YouTube's 500 characters, usually 15 to 30 for a type beat. Cut anything that doesn't describe the beat: relevance counts more than the number of tags.",
      ],
      [
        "Why does each tag have a score?",
        "So you can see which tags are worth the space. The score weighs how much a tag is searched against how many videos already compete for it, and how close it is to what you typed.",
      ],
      [
        "Should I tag other artists?",
        "Only artists your beat really sounds like. Tags for unrelated big names bring viewers who leave quickly, which does your video no good.",
      ],
    ],
  },
  "/type-beat-title-generator": {
    tool: "title",
    cta: "Make my titles",
    nav: "Title generator",
    appName: "SendMyBeat Type Beat Title Generator",
    eyebrow: "Free tool, no sign-up, no limit",
    title: "Type Beat Title Generator for YouTube ({year}), free | SendMyBeat",
    description:
      "Free type beat title generator: enter the artist, beat name, style and BPM and get YouTube titles in the formats that rank, each with a character count. No sign-up.",
    h1: "Type beat title generator",
    lede: 'Enter the artist your beat is for, the beat name and the sound. You get YouTube titles in the formats type beat buyers search, like Drake Type Beat {year} - "Name" | Dark R&B Instrumental, each with a character count and a copy button. Free, with no sign-up and no limit.',
    how: [
      [
        "What makes a type beat title work",
        'Buyers search the artist\'s name with "type beat", so the title starts with exactly that. The beat name goes in quotes so it reads as a name. The rest of the space goes to the year, a second artist or the sound, the searches next to the obvious one.',
      ],
      [
        "Keep it short enough to read",
        "YouTube allows 100 characters, but search results and phones often cut a title after about 70. Every title here shows its length and is flagged when the end may get cut off.",
      ],
      [
        "Collabs and free beats",
        'Type two artists with an "x", like "Drake x Future", for crossover titles. Turn on [FREE] if anyone can use the beat for free, since many buyers search for "free type beat".',
      ],
      [
        "Limits on this page",
        "The title generator runs entirely in your browser: no account, no daily quota, no upload. Copy a title into YouTube Studio or into Upload Studio after you sign up. Ads may show for free visitors elsewhere on SendMyBeat; this tool itself does not spend generation credits.",
      ],
    ],
    faq: [
      [
        "What is the best title format for a type beat?",
        'Artist plus "Type Beat" first, then the year or the beat name in quotes, then a second keyword such as the style: Drake Type Beat {year} - "Name" | Dark R&B Instrumental. Searchers see the artist straight away, and the title still reads as yours.',
      ],
      [
        "How long can a YouTube title be?",
        "100 characters. Aim for about 70 or less so the important part shows in search results and on phones.",
      ],
      [
        "Should I put [FREE] in my type beat title?",
        'Only if the beat really is free to use. "Free type beat" is a big search, but putting [FREE] on a beat you sell brings in people who won\'t buy and makes for awkward messages.',
      ],
      [
        "Should the year be in the title?",
        "It helps: buyers often search \"type beat {year}\". Update it on your best uploads each January.",
      ],
      [
        "What do the scores mean?",
        "They're the same title checks SendMyBeat runs in the app: the artist and \"type beat\" lead the title, it fits 100 characters, it uses your style keyword, the beat name is in quotes, and it has no characters YouTube rejects.",
      ],
    ],
    example: { artists: "Drake x Future", beatName: "Midnight", style: "dark r&b", bpm: "140" },
  },
  "/beat-description-generator": {
    tool: "description",
    cta: "Write my description",
    nav: "Description generator",
    appName: "SendMyBeat Beat Description Generator",
    eyebrow: "Free tool, no sign-up, no limit",
    title: "YouTube Description Generator for Beats ({year}), free | SendMyBeat",
    description:
      "Free YouTube description generator for type beats: purchase link on top, BPM and key, credits, contact and 3 to 5 hashtags, ready to copy. No sign-up, no limit.",
    h1: "YouTube description generator for beats",
    lede: "Fill in the beat's details and get a description ready to paste into YouTube: a keyword line and your purchase link at the top, BPM and key, credits and contact, and hashtags at the end. Free, with no sign-up and no limit.",
    how: [
      [
        "What goes at the top",
        'YouTube shows the first lines above "...more". The description opens with a keyword line that matches your title, then the link to buy or download, so buyers see it without tapping.',
      ],
      [
        "Credits and terms",
        "Add your producer name and say whether the beat is free for profit. Clear terms save you messages asking whether someone can use the beat.",
      ],
      [
        "Hashtags at the end",
        "3 to 5 hashtags, starting with the artist's type beat tag. YouTube shows the first three above your title. Over 15 and YouTube ignores all of them.",
      ],
      [
        "Limits on this page",
        "Descriptions are built in your browser from the fields you fill in — no account and no daily cap. Paste the result into YouTube Studio, or sign up so Upload Studio can attach a saved template on every upload.",
      ],
    ],
    faq: [
      [
        "What should a type beat description include?",
        "How to get the beat (a purchase or download link), BPM and key, credits and terms, a way to reach you, and a few hashtags. Put the link near the top, where people see it.",
      ],
      [
        "Do keywords in the description help?",
        'A little. YouTube reads the description for context, so one natural line with "artist type beat" and the style helps. Repeating keywords over and over can get the video flagged as spam.',
      ],
      [
        "How long can a YouTube description be?",
        "5,000 bytes, which is about 5,000 characters of plain English text. YouTube also rejects the < and > characters, so this tool leaves them out.",
      ],
      [
        "Is this the same description the app writes?",
        "Yes, it uses the same layout. With an account, SendMyBeat also fills in the keywords from your tag run, saves your contact block as a template and puts the description into the upload for you.",
      ],
    ],
    example: {
      beatName: "Midnight",
      artist: "Drake",
      style: "dark r&b",
      bpm: "140",
      musicKey: "C minor",
      buyLink: "https://your-store.example/midnight",
      producer: "Your Name",
      email: "",
      instagram: "@yourname",
    },
  },
  "/youtube-hashtag-generator": {
    tool: "hashtags",
    cta: "Get my hashtags",
    nav: "Hashtag generator",
    appName: "SendMyBeat YouTube Hashtag Generator for Beats",
    eyebrow: "Free tool, no sign-up, no limit",
    title: "YouTube Hashtag Generator for Beats and Type Beats ({year}) | SendMyBeat",
    description:
      "Free YouTube hashtag generator for beats: enter the artist and style and get 3 to 5 hashtags for your description, in the right order. No sign-up, no limit.",
    h1: "YouTube hashtag generator for beats",
    lede: "Enter the artist your beat is for and its style. You get 3 to 5 hashtags for the end of your description, in the order that matters, with a copy button. Free, with no sign-up and no limit.",
    how: [
      [
        "Why only 3 to 5",
        "YouTube shows the first three hashtags from your description above the title. A few focused ones do the job. More than 15 and YouTube ignores every hashtag in the description.",
      ],
      [
        "The order matters",
        "The artist's type beat hashtag comes first, since that's what buyers search, then the artist, then the style. Those first three are the ones people see.",
      ],
      [
        "Limits on this page",
        "Hashtag generation is free in the browser with no sign-up and no daily limit. Hashtags are not the same as Studio tags — use the free tag generator for the Tags box.",
      ],
    ],
    faq: [
      [
        "How many hashtags should a YouTube video have?",
        "3 to 5 is plenty for a beat. YouTube shows the first three above the title, and ignores all of them if there are more than 15.",
      ],
      [
        "Where do I put hashtags on YouTube?",
        "At the end of the description. You can put them in the title too, but they take space the artist and beat name need.",
      ],
      [
        "Are hashtags the same as tags?",
        "No. Hashtags sit in the description and show above the title. Tags go in the Tags box in YouTube Studio and viewers don't see them. Use both: generate tags with the free tag generator.",
      ],
      [
        "Why don't hashtags have spaces?",
        "A hashtag ends at the first space, so #drake type beat would only tag \"drake\". The tool joins the words: #draketypebeat.",
      ],
    ],
    example: { artists: "Drake", style: "dark r&b" },
  },
  "/youtube-tag-counter": {
    tool: "counter",
    cta: "Count my tags",
    nav: "Tag counter",
    appName: "SendMyBeat YouTube Tag Counter",
    eyebrow: "Free tool, no sign-up, no limit",
    title: "YouTube Tag Counter: check the 500-character limit, free | SendMyBeat",
    description:
      "Paste your YouTube tags and see the count YouTube uses against its 500-character limit, quote marks included. Finds repeats and long tags and trims the list to fit.",
    h1: "YouTube tag counter",
    lede: "Paste your tags, separated by commas. You see the count YouTube uses against its 500-character limit, the length of each tag, repeats and over-long tags, and you can trim the list to fit in one tap. Free, with no sign-up and no limit.",
    how: [
      [
        "How YouTube counts tags",
        'YouTube counts every character of every tag plus the commas between them, and a tag with a space in it costs two more for the quote marks YouTube puts around it. So "drake type beat" costs 17, not 15. That\'s why a list that looks short can still be rejected.',
      ],
      [
        "What trim to fit does",
        "It keeps your tags in order, drops repeats and tags over 100 characters, and skips any tag that would push the list over 500. Put your most important tags first.",
      ],
      [
        "Limits on this page",
        "Counting and trimming run in your browser with no account and no daily quota. Paste a cleaned list into YouTube Studio, or generate a fresh scored set with the free tag generator when you want new suggestions.",
      ],
    ],
    faq: [
      [
        "What is the YouTube tag limit?",
        "500 characters in total. Commas count, and a tag with spaces counts two extra characters for the quote marks around it.",
      ],
      [
        "Why does YouTube say my tags are too long when they're under 500?",
        "Most likely the quote marks. Every tag with a space costs two extra characters, and a set of 25 multi-word tags adds 50 characters you can't see.",
      ],
      [
        "Do repeated tags help?",
        "No. A repeat, even with different capitals, only uses up space. The counter flags them and trim to fit removes them.",
      ],
      [
        "Can I use < or > in tags?",
        "No, YouTube doesn't accept them. The counter takes them out of the cleaned list.",
      ],
    ],
    example: {
      tags: "drake type beat, drake type beat {year}, free drake type beat, Drake Type Beat, drake instrumental, dark r&b type beat, future type beat, drake x future type beat",
    },
  },
  // The free MP3 to YouTube uploader. Unlike the tools above it needs a free account, since
  // the video goes to the producer's own channel ("account: true" keeps it out of the
  // "no sign-up" lists). Both pages embed the same tool (pages/tools/Mp3UploadTool.js).
  "/upload-mp3-to-youtube": {
    tool: "upload",
    account: true,
    cta: "Upload my MP3",
    nav: "MP3 to YouTube uploader",
    appName: "SendMyBeat Free MP3 to YouTube Uploader",
    eyebrow: "Free tool, free account",
    title: "Upload MP3 to YouTube Free, with an Image or GIF | SendMyBeat",
    description:
      "Free MP3 to YouTube uploader: add a cover image or animated GIF, a title, tags and a description, and we upload the video to your YouTube channel. 3 free a day.",
    h1: "Upload MP3 to YouTube, free",
    lede: "YouTube doesn't take MP3 files, only videos. Pick your MP3 and a cover image or animated GIF, and SendMyBeat turns them into a video and uploads it to your own YouTube channel with your title, tags and description. Free with a SendMyBeat account: 3 uploads a day.",
    steps: [
      ["Sign in with Google", "One click. It creates your free SendMyBeat account and connects the YouTube channel your video goes to."],
      ["Add your MP3 and a picture", "MP3, WAV, M4A, FLAC or OGG audio, plus a JPG, PNG or WEBP cover or an animated GIF."],
      ["Fill in the details", "Type a title, pick a ready-made type beat tag set and edit the tags, write your description and choose public, unlisted or private."],
      ["Upload", "We render the video and upload it to your channel. You get the YouTube link when it's done."],
    ],
    how: [
      [
        "How to upload an MP3 to YouTube",
        "YouTube only accepts video files, so an MP3 needs a picture to go with it. This tool does the converting for you: the picture becomes a 16:9 video as long as your track, and it goes up to your channel with the title, tags, description and privacy you chose. You don't need video editing software, and nothing to install.",
      ],
      [
        "A still image or an animated GIF",
        "Use a JPG, PNG or WEBP cover for a still video, or an animated GIF, which keeps playing on a loop for the whole track. There's no audio visualizer here: what you upload is what viewers see.",
      ],
      [
        "Tags without retyping them",
        "Instead of typing tags every time, pick an artist or style from our type beat tag sets, like Drake or dark trap, and the tags fill in. Remove the ones that don't fit, add your own, and the counter keeps you under YouTube's 500-character limit.",
      ],
    ],
    extra: [
      [
        "What the free uploader includes",
        "3 uploads a day, to your own channel, with a small SendMyBeat watermark on the video. Free uploads don't use the 3 Upload Studio videos that come with your account. Plus ($5 a month) and Pro ($10 a month) remove the watermark and add 50 or 100 Upload Studio uploads a month, with layouts, visualizers and AI-scored tags.",
      ],
    ],
    faq: [
      [
        "Is this MP3 to YouTube uploader really free?",
        "Yes. With a free SendMyBeat account you get 3 uploads a day at no cost and no card. The count resets every day at midnight Pacific time.",
      ],
      [
        "Do I need an account?",
        "Yes, a free one. The video goes to your own YouTube channel, so you sign in with Google and allow uploads to that channel. Signing in with Google creates your SendMyBeat account and connects YouTube in one step.",
      ],
      [
        "Is there a watermark?",
        "On the free plan, yes: a small SendMyBeat watermark on the video. The Plus ($5 a month) and Pro ($10 a month) plans remove it.",
      ],
      [
        "Can I use an animated GIF?",
        "Yes. Upload a GIF and it plays on a loop for the whole track. You can also use a still JPG, PNG or WEBP image. Video clips and visualizers aren't part of the free uploader.",
      ],
      [
        "Which audio files can I upload?",
        "MP3, WAV, M4A, FLAC and OGG.",
      ],
      [
        "Where do the tags come from?",
        "From SendMyBeat's ready-made type beat tag sets for 150 artists and 21 styles. They aren't generated for your beat: you pick a set and edit it. For tags scored on live YouTube searches, use the tag generator in the app.",
      ],
      [
        "Does it upload to my channel or yours?",
        "Yours. The video is published on the YouTube channel you connect, as public, unlisted or private, and you can edit or delete it in YouTube Studio like any other upload.",
      ],
    ],
  },
  // A producer page for "type beat video maker": the free uploader is the tool on the page,
  // and the copy covers Upload Studio's visualizer videos for when you want more.
  "/type-beat-video-maker": {
    tool: "upload",
    account: true,
    cta: "Make my video",
    nav: "Type beat video maker",
    appName: "SendMyBeat Type Beat Video Maker",
    eyebrow: "Free video maker, free account",
    title: "Type Beat Video Maker: Beat and Cover Art to a YouTube Video | SendMyBeat",
    description:
      "Make a type beat video free: your beat plus cover art or a GIF becomes a YouTube video on your channel. With an account, add a visualizer in Upload Studio.",
    h1: "Type beat video maker",
    lede: "A type beat video is your beat with something to look at. Add your audio and cover art, and SendMyBeat turns them into a video and uploads it to your YouTube channel with your title, tags and description. Free with a SendMyBeat account: 3 videos a day with a still image or animated GIF.",
    steps: [
      ["Sign in with Google", "Creates your free SendMyBeat account and connects the YouTube channel your video goes to."],
      ["Add your beat and cover art", "MP3, WAV, M4A, FLAC or OGG audio, plus a JPG, PNG or WEBP cover or an animated GIF."],
      ["Add the title, tags and description", "Type your title, pick a type beat tag set for your artist and edit it, then write the description."],
      ["Upload", "We render the video and put it on your channel as public, unlisted or private."],
    ],
    how: [
      [
        "What a type beat video needs",
        "YouTube only takes video files, so a beat needs a picture to go with it. Most type beat videos are the beat over one piece of cover art, with a title that starts with the artist and \"type beat\", tags for the searches buyers make and a description with your contact and purchase details. You don't need editing software for any of it.",
      ],
      [
        "Free: a still image or an animated GIF",
        "The video maker on this page is SendMyBeat's free uploader. Your cover becomes a 16:9 video as long as your beat, or an animated GIF plays on a loop for the whole track. You get 3 uploads a day with a free account, with a small SendMyBeat watermark on the video. There's no visualizer in the free uploader.",
      ],
      [
        "With an account: Upload Studio and visualizers",
        "Upload Studio is the full video maker inside SendMyBeat. Pick the shape (16:9 for YouTube, 9:16 for Shorts, square or 4:5 portrait), the background behind your art (black, white or a blurred copy of it) and an audio visualizer that moves with the beat. Preview the video, then publish it to your channel with the title, tags and description filled in.",
      ],
    ],
    extra: [
      [
        "Which visualizer styles you get",
        "Eight styles work on any account: NCS, Monstercat, Spectrum, Proximity, Trap, Wave, Mirror and Dots. Plus and Pro add 13 premium styles, such as Ridgeline, Waterfall, Terrain and Turntable. You can set the colours and how strongly it reacts, and on the styles built around a centre, put your cover art or logo in the middle.",
      ],
    ],
    related: [
      {
        heading: "More on beat videos",
        body: "Read how audio visualizers work for type beats, or go straight to the free MP3 uploader if all you need is your beat and a picture.",
        links: [
          ["/audio-visualizer-for-beats", "Audio visualizer for beats"],
          ["/upload-mp3-to-youtube", "Free MP3 to YouTube uploader"],
          ["/upload-beats-to-youtube", "Upload beats to YouTube"],
        ],
      },
    ],
    faq: [
      [
        "Is the type beat video maker free?",
        "Yes. With a free SendMyBeat account you can make and upload 3 videos a day with a still image or animated GIF, no card needed. The count resets every day at midnight Pacific time.",
      ],
      [
        "Is there a watermark?",
        "Free videos have a small SendMyBeat watermark. Plus ($5 a month) and Pro ($10 a month) remove it.",
      ],
      [
        "Can I add an audio visualizer?",
        "Yes, in Upload Studio with a SendMyBeat account. Eight visualizer styles work on any account, including the 3 Upload Studio videos a free account starts with. The 13 premium styles need Plus or Pro. The free uploader on this page doesn't have a visualizer.",
      ],
      [
        "Can I make a video for YouTube Shorts?",
        "Upload Studio can render a 9:16 video for Shorts, as well as 16:9, square and 4:5. The free uploader makes 16:9 videos.",
      ],
      [
        "Which files can I use?",
        "MP3, WAV, M4A, FLAC or OGG for the beat, and a JPG, PNG or WEBP image or an animated GIF for the picture.",
      ],
      [
        "Does it upload the video for me?",
        "Yes. You sign in with Google and the video goes to your own YouTube channel as public, unlisted or private. You can edit or delete it in YouTube Studio like any other upload.",
      ],
    ],
  },
  "/free-beat-uploader": {
    tool: "upload",
    account: true,
    cta: "Upload a beat free",
    nav: "Free beat uploader",
    appName: "SendMyBeat Free Beat Uploader",
    eyebrow: "Free beat to YouTube uploader",
    title: "Free Beat Uploader for YouTube | MP3 + Cover to Video | SendMyBeat",
    description:
      "Free beat uploader: turn your MP3 and cover art or GIF into a YouTube video on your own channel. Ready-made type beat tags, 3 free uploads a day, no card needed.",
    h1: "Free beat uploader for YouTube",
    lede: "YouTube needs a video, not an MP3. This free beat uploader turns your beat and a still image or animated GIF into a video and publishes it to your channel, with a ready-made type beat tag set so you're not starting from a blank tags box.",
    steps: [
      ["Sign in with Google", "Creates your free SendMyBeat account and connects your YouTube channel in one step."],
      ["Add your beat and a picture", "MP3, WAV, M4A, FLAC or OGG, plus a still image or an animated GIF."],
      ["Pick a tag set", "Choose an artist or style, keep the tags that fit and add your own."],
      ["Upload", "The video goes to your channel as public, unlisted or private."],
    ],
    how: [
      [
        "What a free beat uploader does",
        "It converts your audio and a picture into a 16:9 video long enough for the track, then uploads that video to your YouTube channel with the title, tags and description you chose. You don't need video editing software.",
      ],
      [
        "Built for type beat producers",
        "Instead of typing tags from scratch every time, pick a ready-made type beat set for an artist or style, edit it, and stay under YouTube's 500-character limit. Free accounts get 3 uploads a day; Plus and Pro remove the small watermark and unlock Upload Studio visualizers.",
      ],
      [
        "Want a visualizer instead of a still?",
        "Use Upload Studio after you sign in: same beat and artwork, with layouts and audio visualizers rendered into the video before it goes to your channel.",
      ],
    ],
    extra: [
      [
        "Related tools",
        "If you already have tags and just need the upload step, the MP3 to YouTube uploader is the same free tool with a more general title.",
      ],
    ],
    related: [
      {
        heading: "More ways to get on YouTube",
        body: "Open Upload Studio for visualizers and full layouts, or upload just an MP3 and a picture.",
        links: [
          ["/upload-beats-to-youtube", "Upload beats to YouTube"],
          ["/upload-mp3-to-youtube", "Free MP3 to YouTube uploader"],
          ["/type-beat-video-maker", "Type beat video maker"],
        ],
      },
    ],
    faq: [
      [
        "Is the beat uploader really free?",
        "Yes. You get 3 uploads a day with a free SendMyBeat account, no card needed. Plus ($5 a month) and Pro ($10 a month) remove the watermark and add more uploads.",
      ],
      [
        "Can I use a GIF?",
        "Yes. An animated GIF loops for the length of your beat. Still JPG, PNG and WEBP covers work too.",
      ],
      [
        "Does it include a visualizer?",
        "Not this free uploader. Visualizers are in Upload Studio after you sign in.",
      ],
      [
        "Where does the video go?",
        "To your own YouTube channel. You sign in with Google and choose public, unlisted or private.",
      ],
    ],
  },
};
export const TOOL_PATHS = Object.keys(TOOL_PAGES);

// A page's "related" links: one block or a list of blocks, { heading, body, links: [[path, label], ...] }.
export const relatedBlocks = (related) => (related ? [].concat(related) : []);

// The pitch on the free uploader pages: what a SendMyBeat account adds, in the homepage's
// own feature names and plans (HOME above), so the two never disagree.
export const UPLOAD_PITCH = {
  heading: "Want a visualizer and AI-scored tags next time?",
  body: "The free uploader is the simple version. SendMyBeat is built for type beat producers on YouTube: one search gives you a scored tag set, Upload Studio turns your beat into a video with a layout and visualizer, and analytics show what to fix next. Plus and Pro also take the watermark off your uploads.",
  features: HOME.features,
  plans: HOME.plans,
  signup: ["/?signup=1", "Sign up free"],
  home: ["/", "See everything SendMyBeat does"],
};

// Guide pages, one per thing producers search for. Each answers it and points to the
// free tag generator or sign-up.
export const GUIDES = {
  "/youtube-tag-generator": {
    title: "YouTube Tag Generator for Beat Producers | SendMyBeat",
    description: "Generate YouTube tags for your type beats from real search data, scored on demand and competition and sized for the 500-character limit.",
    h1: "YouTube tag generator for beat producers",
    lede: "Tags decide which searches your beat shows up in. SendMyBeat builds them from what people actually type into YouTube, not a generic keyword list.",
    sections: [
      ["Where the tags come from", "YouTube's own search suggestions for your artist, plus the tags on type beats that already rank. AI adds close variations, then each tag is scored on search demand and competition."],
      ["Why fewer, better tags win", "YouTube's tag box holds 500 characters. Filling it with broad tags like \"beat\" or \"rap\" puts you up against millions of videos. A tight set of artist and style tags gives your upload a real chance."],
      ["How to use them", "Copy the tags into YouTube Studio, or connect your channel and SendMyBeat fills them in when it uploads your beat for you."],
    ],
  },
  "/type-beat-tags": {
    title: "Type Beat Tags ({year}): copy-paste YouTube tags by artist | SendMyBeat",
    description: "Copy-paste YouTube tags for type beats by artist and style, plus how to build your own set and a free generator that pulls tags from live YouTube searches.",
    h1: "Type beat tags that people actually search",
    lede: "A good type beat tag set mixes the artist, the style and the way buyers phrase their search. Pick an artist or style below for a ready set, or read how to build one.",
    sections: [
      ["Start with the artist", "Use the artist's name with \"type beat\", the year, and the common spellings. These are the searches buyers type first."],
      ["Add the sound", "Add the genre and mood, like dark trap, pluggnb or melodic drill, together with the artist, so you show up in the searches next to the obvious one."],
      ["Skip what hurts", "Leave out other artists your beat doesn't sound like and one-word tags that compete with the artist's own songs. They bring the wrong viewers or none."],
    ],
  },
  "/upload-beats-to-youtube": {
    title: "Upload Beats to YouTube Free | Video, Tags and Description | SendMyBeat",
    description: "Upload beats to YouTube free: turn a beat and cover art into a video with a visualizer, then publish to your channel with tags and a description filled in.",
    h1: "Upload beats to YouTube free",
    lede: "YouTube needs a video, not an MP3. SendMyBeat turns your beat and cover art into one and uploads it to your own channel — free to try, no card needed.",
    sections: [
      ["Beat plus artwork becomes a video", "Pick a layout, add an audio visualizer and preview it before anything goes live."],
      ["Tags and description filled in", "Generate tags and write a description from a template, and they go into the upload with your title."],
      ["Your channel, your settings", "Connect your Google account once. Uploads go to your channel as public, unlisted or private videos."],
    ],
    related: {
      heading: "Only need your MP3 and a picture?",
      body: "The free uploader skips the visualizer: an MP3 plus a still image or animated GIF, with a ready-made tag set, uploaded to your channel. 3 free uploads a day with a free account.",
      links: [
        ["/upload-mp3-to-youtube", "Free MP3 to YouTube uploader"],
      ],
    },
  },
  // Guides can also carry "faq" (shown on the page and as FAQPage structured data) and "cta"
  // (the box near the end: heading, body, links; the first link is the main button).
  "/audio-visualizer-for-beats": {
    title: "Audio Visualizer for Beats: Visualizer Videos for YouTube | SendMyBeat",
    description:
      "What an audio visualizer video is, why it suits a type beat upload, and how SendMyBeat's visualizer turns your beat and cover art into one for YouTube.",
    h1: "Audio visualizer for beats",
    lede: "An audio visualizer is the moving shape, usually bars or a ring, that reacts to your beat on screen. Here's what it adds to a type beat video and how to make one with SendMyBeat, without video editing software.",
    sections: [
      [
        "What an audio visualizer video is",
        "A visualizer video is your beat over your cover art with an animation that follows the music: bars that jump on the kick, a ring around your logo that pulses, lines that bend with the 808. The animation is drawn from the audio itself, so it moves in time with every hit.",
      ],
      [
        "Why use one on a type beat",
        "Plenty of producers upload with a still picture, and that works. A visualizer gives viewers something that moves with the beat while they listen, can carry your logo or cover art in the middle, and gives your uploads a look people recognise from one video to the next.",
      ],
      [
        "How SendMyBeat's visualizer works",
        "In Upload Studio, add your beat and cover art, turn on Visualizer and pick a style. Eight styles work on any account: NCS, Monstercat, Spectrum, Proximity, Trap, Wave, Mirror and Dots. Plus and Pro add 13 premium styles, including Ridgeline, Ring Ridges, Waterfall, Terrain, Groove and Turntable. Set the colour or turn on rainbow colours that follow the loudness, choose how strongly it reacts, and on the styles built around a centre, put your cover art, a logo or a plain colour in the middle.",
      ],
      [
        "Rendered into the video, in time with the beat",
        "SendMyBeat draws the visualizer frame by frame for the whole beat and records it into the video, so it stays in sync from start to finish. Pick 16:9 for YouTube, 9:16 for Shorts, square or 4:5, and 30 or 60 frames a second for smooth motion. Preview it, then upload to your channel with the title, tags and description filled in.",
      ],
      [
        "Just need a still image?",
        "If you don't want a visualizer, the free MP3 to YouTube uploader turns your beat and a still image or animated GIF into a video on your channel, 3 times a day with a free account.",
      ],
    ],
    related: {
      heading: "Make the rest of the video",
      body: "Start from the video maker, or use the free uploader for a beat and a picture.",
      links: [
        ["/type-beat-video-maker", "Type beat video maker"],
        ["/upload-mp3-to-youtube", "Free MP3 to YouTube uploader"],
        ["/upload-beats-to-youtube", "Upload beats to YouTube"],
      ],
    },
    cta: {
      heading: "Make your first visualizer video",
      body: "Sign up free for 3 Upload Studio videos and 5 AI generations a day, no card needed. The eight standard visualizer styles work on the free uploads; Plus ($5 a month) and Pro ($10 a month) add the premium styles and remove the watermark.",
      links: [
        ["/?signup=1", "Sign up free"],
        ["/upload-mp3-to-youtube", "Free still-image uploader"],
      ],
    },
    faq: [
      [
        "Is SendMyBeat's visualizer free?",
        "The eight standard styles work on any account, so you can use them on the 3 free uploads a new account starts with, no card needed. The 13 premium styles need Plus ($5 a month) or Pro ($10 a month). You can try a premium style in the preview before you decide.",
      ],
      [
        "Do I need video editing software?",
        "No. You add your beat and cover art, pick a style, preview it and upload, all in SendMyBeat.",
      ],
      [
        "Can I make a visualizer video for YouTube Shorts?",
        "Yes. Pick the 9:16 shape in Upload Studio. Square and 4:5 portrait are there too.",
      ],
      [
        "Is there a watermark?",
        "Uploads on a free account have a small SendMyBeat watermark. Plus and Pro remove it.",
      ],
      [
        "Does the free MP3 uploader have a visualizer?",
        "No. The free uploader makes a video from a still image or animated GIF. Visualizers are in Upload Studio.",
      ],
    ],
  },
};

// Tag set pages: one per artist or style that producers make type beats for.
// "sound" and "bpm" are what buyers expect from that type beat; keep them short and honest.
export const ARTISTS = {
  drake: { name: "Drake", aliases: ["drizzy"], styles: ["r&b", "melodic trap"], related: ["future", "21-savage", "the-weeknd", "travis-scott"], sound: "Moody R&B and melodic trap: filtered samples, soft pads, sparse drums and plenty of space for vocals.", bpm: "often slow, around 70 to 90 BPM, with faster drill and Jersey club flips too" },
  "travis-scott": { name: "Travis Scott", aliases: ["travis"], styles: ["dark trap", "psychedelic trap"], related: ["don-toliver", "metro-boomin", "playboi-carti", "kanye-west"], sound: "Dark, atmospheric trap: wide reverb-soaked synths, distorted 808s and beat switches.", bpm: "usually 130 to 160 BPM" },
  future: { name: "Future", aliases: [], styles: ["dark trap", "trap"], related: ["metro-boomin", "young-thug", "21-savage", "lil-baby"], sound: "Hard, dark trap with heavy 808s, eerie melodies and fast hi-hats.", bpm: "usually 130 to 150 BPM" },
  "ken-carson": { name: "Ken Carson", aliases: [], styles: ["rage", "hyperpop"], related: ["destroy-lonely", "playboi-carti", "yeat", "osamason"], sound: "Rage: loud distorted synth leads, blown-out 808s and punchy drums.", bpm: "usually 140 to 170 BPM" },
  "playboi-carti": { name: "Playboi Carti", aliases: ["carti"], styles: ["rage", "plugg"], related: ["ken-carson", "destroy-lonely", "lil-uzi-vert", "travis-scott"], sound: "Rage and minimal trap: bright or distorted synth loops over booming 808s.", bpm: "usually 140 to 170 BPM" },
  "lil-uzi-vert": { name: "Lil Uzi Vert", aliases: ["uzi"], styles: ["melodic trap", "rage"], related: ["playboi-carti", "juice-wrld", "nettspend", "future"], sound: "Bouncy, melodic trap with bright synth leads and energetic drums.", bpm: "usually 140 to 160 BPM" },
  "destroy-lonely": { name: "Destroy Lonely", aliases: [], styles: ["rage", "dark trap"], related: ["ken-carson", "playboi-carti", "osamason", "yeat"], sound: "Hazy rage and dark trap: washed-out synths, pitched vocal chops and heavy 808s.", bpm: "usually 140 to 165 BPM" },
  yeat: { name: "Yeat", aliases: [], styles: ["rage", "bells"], related: ["ken-carson", "playboi-carti", "osamason", "destroy-lonely"], sound: "Rage with bells, glossy synths and booming 808s.", bpm: "usually 140 to 170 BPM" },
  gunna: { name: "Gunna", aliases: [], styles: ["melodic trap", "guitar"], related: ["young-thug", "lil-baby", "future", "travis-scott"], sound: "Smooth, melodic trap: guitars, flutes and airy pads over bouncing 808s.", bpm: "usually 130 to 160 BPM" },
  "young-thug": { name: "Young Thug", aliases: ["thugger"], styles: ["melodic trap", "trap"], related: ["gunna", "future", "lil-baby", "lil-uzi-vert"], sound: "Playful, melodic trap with quirky melodies and bouncy drums.", bpm: "usually 130 to 160 BPM" },
  "lil-baby": { name: "Lil Baby", aliases: [], styles: ["melodic trap", "piano"], related: ["gunna", "lil-durk", "future", "21-savage"], sound: "Melodic street trap: piano or guitar melodies, rolling hi-hats and steady 808s.", bpm: "usually 140 to 160 BPM" },
  "21-savage": { name: "21 Savage", aliases: [], styles: ["dark trap", "trap"], related: ["metro-boomin", "drake", "future", "lil-baby"], sound: "Dark, minimal trap: eerie melodies, sparse drums and deep 808s.", bpm: "usually 130 to 150 BPM" },
  "metro-boomin": { name: "Metro Boomin", aliases: ["metro"], styles: ["dark trap", "orchestral"], related: ["future", "21-savage", "travis-scott", "young-thug"], sound: "Cinematic dark trap: orchestral or horror-film melodies with big 808s.", bpm: "usually 130 to 150 BPM" },
  "nba-youngboy": { name: "NBA YoungBoy", aliases: ["youngboy", "yb"], styles: ["pain", "piano"], related: ["rod-wave", "lil-durk", "lil-baby", "juice-wrld"], sound: "Emotional, aggressive Southern trap: pianos and strings over hard 808s.", bpm: "usually 140 to 160 BPM" },
  "juice-wrld": { name: "Juice WRLD", aliases: ["juice world"], styles: ["emo", "guitar"], related: ["lil-uzi-vert", "rod-wave", "nettspend", "the-weeknd"], sound: "Emo rap: guitar loops and soft keys over melodic trap drums.", bpm: "usually 140 to 170 BPM, often felt in half time" },
  "pop-smoke": { name: "Pop Smoke", aliases: [], styles: ["brooklyn drill", "ny drill"], related: ["central-cee", "lil-durk", "21-savage", "future"], sound: "Brooklyn drill: sliding 808s, hard snares and dark melodies.", bpm: "usually 140 to 145 BPM" },
  "central-cee": { name: "Central Cee", aliases: ["cench"], styles: ["uk drill", "melodic drill"], related: ["pop-smoke", "drake", "lil-durk", "21-savage"], sound: "UK drill and melodic UK rap, often over flipped R&B or pop samples.", bpm: "usually 140 to 145 BPM" },
  "don-toliver": { name: "Don Toliver", aliases: [], styles: ["psychedelic trap", "melodic trap"], related: ["travis-scott", "the-weeknd", "gunna", "metro-boomin"], sound: "Psychedelic, melodic trap with spacey synths and smooth grooves.", bpm: "usually 120 to 150 BPM" },
  "kanye-west": { name: "Kanye West", aliases: ["kanye", "ye"], styles: ["soul sample", "experimental"], related: ["j-cole", "kendrick-lamar", "travis-scott", "metro-boomin"], sound: "Chopped soul samples, big drums and gospel or synth-heavy production, depending on the era.", bpm: "anywhere from 80 to 150 BPM depending on the era" },
  "j-cole": { name: "J. Cole", aliases: ["j cole", "cole"], styles: ["boom bap", "soul sample"], related: ["kendrick-lamar", "kanye-west", "drake", "21-savage"], sound: "Soulful, sample-based hip hop with warm keys and boom-bap or laid-back trap drums.", bpm: "usually 80 to 95 BPM" },
  "kendrick-lamar": { name: "Kendrick Lamar", aliases: ["kendrick"], styles: ["west coast", "jazz"], related: ["j-cole", "kanye-west", "21-savage", "metro-boomin"], sound: "West Coast and jazz-tinged hip hop, from soulful samples to minimal bounce.", bpm: "usually 80 to 100 BPM" },
  "rod-wave": { name: "Rod Wave", aliases: [], styles: ["soul trap", "guitar"], related: ["nba-youngboy", "lil-durk", "juice-wrld", "lil-baby"], sound: "Soul trap: emotional piano and guitar melodies with trap drums.", bpm: "usually 70 to 90 BPM in half time" },
  "lil-durk": { name: "Lil Durk", aliases: ["durk"], styles: ["melodic drill", "chicago drill"], related: ["lil-baby", "nba-youngboy", "rod-wave", "pop-smoke"], sound: "Chicago melodic drill and street trap: dark keys and sliding 808s.", bpm: "usually 130 to 160 BPM" },
  nettspend: { name: "Nettspend", aliases: ["nett spend"], styles: ["rage", "jerk"], related: ["osamason", "xaviersobased", "che", "yhapojj"], sound: "Distorted, saturated 808s under bright shimmering synths or loose piano riffs, busy hi-hats and claps, short and chaotic.", bpm: "usually 145 to 165 BPM" },
  osamason: { name: "OsamaSon", aliases: ["osama son"], styles: ["rage", "dark plugg"], related: ["nettspend", "glokk40spaz", "xaviersobased", "che"], sound: "Maximalist rage: crushing, distorted bass and layered, woozy synths that feel almost suffocating, with hard-hitting drums.", bpm: "usually 150 to 170 BPM" },
  "the-weeknd": { name: "The Weeknd", aliases: ["weeknd"], styles: ["r&b", "synthwave"], related: ["drake", "don-toliver", "juice-wrld", "travis-scott"], sound: "Dark R&B and synth-pop: 80s synths, big reverb and moody chords.", bpm: "from slow R&B up to about 120 BPM for the synth-pop side" },

  // US trap, Atlanta, Memphis and the South
  "lil-wayne": { name: "Lil Wayne", aliases: ["weezy"], styles: ["trap", "southern rap"], related: ["drake", "nicki-minaj", "gucci-mane", "kanye-west"], sound: "Southern rap and trap, from bouncy 808 beats to big piano and guitar loops.", bpm: "anywhere from 70 to 160 BPM depending on the era" },
  "gucci-mane": { name: "Gucci Mane", aliases: ["guwop"], styles: ["trap", "southern trap"], related: ["young-dolph", "future", "lil-wayne", "migos"], sound: "Classic Atlanta trap: hard 808s, simple synth or bell melodies and rolling hi-hats.", bpm: "usually 130 to 150 BPM" },
  migos: { name: "Migos", aliases: [], styles: ["trap", "bouncy trap"], related: ["offset", "young-thug", "future", "gucci-mane"], sound: "Bouncy Atlanta trap: punchy 808s, catchy synth loops and hi-hats that leave room for triplet flows.", bpm: "usually 130 to 150 BPM" },
  offset: { name: "Offset", aliases: [], styles: ["trap", "dark trap"], related: ["migos", "metro-boomin", "21-savage", "cardi-b"], sound: "Hard Atlanta trap with dark melodies, heavy 808s and fast hi-hats.", bpm: "usually 130 to 150 BPM" },
  "lil-yachty": { name: "Lil Yachty", aliases: ["yachty", "lil boat"], styles: ["melodic trap", "psychedelic"], related: ["playboi-carti", "lil-uzi-vert", "young-thug", "drake"], sound: "Bright, playful melodic trap, and spacier, live-band sounds on later work.", bpm: "usually 130 to 160 BPM" },
  "young-nudy": { name: "Young Nudy", aliases: ["nudy"], styles: ["trap", "plugg"], related: ["pierre-bourne", "21-savage", "young-thug", "key-glock"], sound: "Laid-back Atlanta trap with quirky, bouncy melodies and heavy 808s.", bpm: "usually 130 to 160 BPM" },
  "moneybagg-yo": { name: "Moneybagg Yo", aliases: ["bagg"], styles: ["memphis", "trap"], related: ["key-glock", "nba-youngboy", "lil-baby", "young-dolph"], sound: "Memphis street trap: dark piano or synth loops, heavy 808s and steady hi-hats.", bpm: "usually 130 to 160 BPM" },
  "key-glock": { name: "Key Glock", aliases: ["glock"], styles: ["memphis", "trap"], related: ["young-dolph", "moneybagg-yo", "est-gee", "gucci-mane"], sound: "Memphis trap: dark, bass-heavy beats with simple, menacing melodies.", bpm: "usually 130 to 160 BPM" },
  "young-dolph": { name: "Young Dolph", aliases: ["dolph"], styles: ["memphis", "trap"], related: ["key-glock", "gucci-mane", "moneybagg-yo", "est-gee"], sound: "Laid-back Memphis trap: smooth or eerie loops over heavy 808s.", bpm: "usually 130 to 160 BPM" },
  "est-gee": { name: "EST Gee", aliases: [], styles: ["trap", "dark trap"], related: ["moneybagg-yo", "key-glock", "lil-baby", "pooh-shiesty"], sound: "Dark, aggressive street trap with heavy 808s and grim melodies.", bpm: "usually 130 to 160 BPM" },
  "pooh-shiesty": { name: "Pooh Shiesty", aliases: ["shiesty"], styles: ["memphis", "trap"], related: ["moneybagg-yo", "key-glock", "lil-durk", "est-gee"], sound: "Memphis trap with dark, bouncy melodies and heavy bass.", bpm: "usually 130 to 160 BPM" },
  glorilla: { name: "GloRilla", aliases: [], styles: ["memphis", "trap"], related: ["moneybagg-yo", "sexyy-red", "latto", "megan-thee-stallion"], sound: "Loud Memphis trap with punchy drums, heavy 808s and room for chant-style hooks.", bpm: "usually 130 to 160 BPM" },
  "sexyy-red": { name: "Sexyy Red", aliases: ["sexy red"], styles: ["trap", "bouncy trap"], related: ["glorilla", "nicki-minaj", "latto", "cardi-b"], sound: "Bouncy, minimal trap with heavy 808s and short, catchy loops.", bpm: "usually 130 to 160 BPM" },
  latto: { name: "Latto", aliases: [], styles: ["trap", "pop rap"], related: ["glorilla", "megan-thee-stallion", "cardi-b", "nicki-minaj"], sound: "Bouncy trap and pop rap with hard 808s.", bpm: "usually 120 to 160 BPM" },
  "cardi-b": { name: "Cardi B", aliases: ["cardi"], styles: ["trap", "pop rap"], related: ["megan-thee-stallion", "nicki-minaj", "offset", "latto"], sound: "Hard, bouncy trap and pop rap, sometimes with Latin touches.", bpm: "usually 120 to 160 BPM" },
  "megan-thee-stallion": { name: "Megan Thee Stallion", aliases: ["megan", "meg thee stallion"], styles: ["southern trap", "houston"], related: ["cardi-b", "glorilla", "latto", "nicki-minaj"], sound: "Hard Houston-style trap: booming 808s, punchy drums and bouncy grooves.", bpm: "usually 120 to 160 BPM" },
  "nicki-minaj": { name: "Nicki Minaj", aliases: ["nicki"], styles: ["pop rap", "trap"], related: ["cardi-b", "lil-wayne", "drake", "megan-thee-stallion"], sound: "Anything from hard trap to bright pop rap, with big hooks and heavy 808s.", bpm: "usually 120 to 160 BPM" },
  "doja-cat": { name: "Doja Cat", aliases: ["doja"], styles: ["pop rap", "r&b"], related: ["sza", "megan-thee-stallion", "the-weeknd", "nicki-minaj"], sound: "Pop rap and R&B: groovy basslines, disco and funk touches, or hard trap drums.", bpm: "anywhere from 90 to 160 BPM" },
  "kodak-black": { name: "Kodak Black", aliases: ["kodak"], styles: ["florida", "piano"], related: ["nba-youngboy", "lil-baby", "rod-wave", "kevin-gates"], sound: "Florida street rap: emotional piano or guitar loops over trap drums.", bpm: "usually 130 to 160 BPM" },
  "bossman-dlow": { name: "BossMan Dlow", aliases: [], styles: ["florida", "trap"], related: ["kodak-black", "lil-baby", "moneybagg-yo"], sound: "Florida street rap: simple, bouncy loops and hard 808s.", bpm: "usually 130 to 160 BPM" },
  "kevin-gates": { name: "Kevin Gates", aliases: [], styles: ["southern rap", "r&b"], related: ["kodak-black", "nba-youngboy", "rod-wave", "lil-durk"], sound: "Emotional Southern rap with melodic keys and hard trap drums.", bpm: "usually 130 to 160 BPM" },
  "nle-choppa": { name: "NLE Choppa", aliases: ["choppa"], styles: ["drill", "trap"], related: ["nba-youngboy", "pooh-shiesty", "pop-smoke", "kodak-black"], sound: "High-energy Memphis trap and drill with aggressive 808s.", bpm: "usually 130 to 160 BPM" },
  dababy: { name: "DaBaby", aliases: ["da baby"], styles: ["trap", "bouncy trap"], related: ["megan-thee-stallion", "roddy-ricch", "lil-baby", "jack-harlow"], sound: "Punchy, bouncy trap with hard kicks and short, catchy loops.", bpm: "usually 130 to 170 BPM" },

  // Melodic rap, emo and pop rap
  "lil-tecca": { name: "Lil Tecca", aliases: ["tecca"], styles: ["melodic trap", "pluggnb"], related: ["lil-tjay", "lil-uzi-vert", "polo-g", "juice-wrld"], sound: "Bright, melodic trap with bouncy plucks and light 808s.", bpm: "usually 140 to 170 BPM" },
  "polo-g": { name: "Polo G", aliases: [], styles: ["piano", "melodic drill"], related: ["lil-tjay", "lil-durk", "rod-wave", "juice-wrld"], sound: "Emotional melodic rap: piano and guitar melodies over trap or drill drums.", bpm: "usually 130 to 160 BPM" },
  "lil-tjay": { name: "Lil Tjay", aliases: ["tjay"], styles: ["melodic drill", "r&b"], related: ["polo-g", "a-boogie", "lil-tecca", "pop-smoke"], sound: "Melodic New York rap: R&B-leaning melodies over drill or trap drums.", bpm: "usually 130 to 150 BPM" },
  "a-boogie": { name: "A Boogie wit da Hoodie", aliases: ["a boogie"], styles: ["melodic trap", "r&b"], related: ["lil-tjay", "don-toliver", "roddy-ricch", "pop-smoke"], sound: "Melodic trap and R&B: smooth guitar or keys over bouncy 808s.", bpm: "usually 120 to 150 BPM" },
  "roddy-ricch": { name: "Roddy Ricch", aliases: ["roddy"], styles: ["melodic trap", "west coast"], related: ["a-boogie", "gunna", "nba-youngboy", "lil-baby"], sound: "Melodic trap with piano or synth melodies and smooth, bouncing 808s.", bpm: "usually 130 to 160 BPM" },
  "jack-harlow": { name: "Jack Harlow", aliases: [], styles: ["pop rap", "sample"], related: ["drake", "dababy", "j-cole", "post-malone"], sound: "Smooth pop rap over sampled loops, soft keys and laid-back drums.", bpm: "usually 80 to 100 BPM, with faster bouncy trap too" },
  "post-malone": { name: "Post Malone", aliases: ["posty"], styles: ["pop rap", "guitar"], related: ["swae-lee", "the-weeknd", "juice-wrld", "travis-scott"], sound: "Pop rap and melodic trap with guitar, airy pads and big hooks.", bpm: "anywhere from 70 to 160 BPM" },
  "swae-lee": { name: "Swae Lee", aliases: ["swae"], styles: ["melodic trap", "r&b"], related: ["post-malone", "travis-scott", "don-toliver", "a-boogie"], sound: "Airy, melodic trap and R&B with soft synths and spacey pads.", bpm: "usually 120 to 150 BPM" },
  "trippie-redd": { name: "Trippie Redd", aliases: ["trippie"], styles: ["melodic trap", "rage"], related: ["juice-wrld", "lil-uzi-vert", "xxxtentacion", "playboi-carti"], sound: "Melodic, emotional trap and rock-leaning rage, with big synths and heavy 808s.", bpm: "usually 130 to 170 BPM" },
  xxxtentacion: { name: "XXXTentacion", aliases: ["xxx"], styles: ["emo", "sad piano"], related: ["ski-mask", "juice-wrld", "lil-peep", "trippie-redd"], sound: "From soft, sad piano and guitar to distorted, aggressive trap.", bpm: "anywhere from 70 to 160 BPM" },
  "ski-mask": { name: "Ski Mask the Slump God", aliases: ["ski mask"], styles: ["trap", "underground"], related: ["xxxtentacion", "denzel-curry", "trippie-redd", "juice-wrld"], sound: "Hyper, bass-heavy trap with quirky melodies and fast hi-hats.", bpm: "usually 140 to 170 BPM" },
  "lil-peep": { name: "Lil Peep", aliases: ["peep"], styles: ["emo", "guitar"], related: ["juice-wrld", "xxxtentacion", "suicideboys", "trippie-redd"], sound: "Emo rap: sad guitar loops and lo-fi textures over trap drums.", bpm: "usually 130 to 160 BPM, often felt in half time" },
  "the-kid-laroi": { name: "The Kid LAROI", aliases: ["kid laroi", "laroi"], styles: ["melodic trap", "pop"], related: ["juice-wrld", "lil-tecca", "post-malone"], sound: "Pop-leaning melodic trap and emo rap with guitar and synth melodies.", bpm: "usually 130 to 170 BPM" },
  toosii: { name: "Toosii", aliases: [], styles: ["r&b", "melodic trap"], related: ["rod-wave", "lil-tjay", "kevin-gates"], sound: "Heartfelt R&B and melodic rap: soft guitar or piano over trap drums.", bpm: "usually 120 to 160 BPM" },

  // Dark, underground and phonk-adjacent
  suicideboys: { name: "$uicideboy$", aliases: ["suicideboys", "suicide boys"], styles: ["dark trap", "phonk"], related: ["ghostemane", "denzel-curry", "lil-peep", "ski-mask"], sound: "Dark Southern underground rap: Memphis-style samples, eerie loops and distorted 808s.", bpm: "usually 120 to 160 BPM" },
  ghostemane: { name: "Ghostemane", aliases: [], styles: ["dark trap", "metal"], related: ["suicideboys", "denzel-curry", "ski-mask", "xxxtentacion"], sound: "Dark, heavy trap that can lean into metal and industrial sounds.", bpm: "usually 130 to 170 BPM" },
  "denzel-curry": { name: "Denzel Curry", aliases: [], styles: ["trap", "boom bap"], related: ["jid", "ski-mask", "kendrick-lamar", "suicideboys"], sound: "Aggressive trap and harder hip hop, from dark 808 beats to sample-based boom bap.", bpm: "anywhere from 80 to 150 BPM" },

  // Rage, plugg, cloud rap and the underground
  "lancey-foux": { name: "Lancey Foux", aliases: [], styles: ["rage", "uk"], related: ["ken-carson", "destroy-lonely", "playboi-carti"], sound: "Dark, distorted rage with heavy synths and a UK edge.", bpm: "usually 140 to 170 BPM" },
  summrs: { name: "Summrs", aliases: [], styles: ["pluggnb", "plugg"], related: ["autumn", "kankan", "nettspend", "lucki"], sound: "Pluggnb: airy R&B chords, soft bells and light plugg drums.", bpm: "usually 140 to 160 BPM" },
  autumn: { name: "Autumn!", aliases: ["autumn"], styles: ["pluggnb", "plugg"], related: ["summrs", "kankan", "lucki", "nettspend"], sound: "Pluggnb with soft, glossy synths, bells and light 808s.", bpm: "usually 140 to 160 BPM" },
  kankan: { name: "Kankan", aliases: [], styles: ["plugg", "pluggnb"], related: ["summrs", "autumn", "pierre-bourne", "nettspend"], sound: "Bright, bouncy plugg with glossy synths and light 808s.", bpm: "usually 140 to 160 BPM" },
  lucki: { name: "Lucki", aliases: [], styles: ["dark plugg", "plugg"], related: ["summrs", "future", "autumn", "kankan"], sound: "Dark plugg: hazy, washed-out loops over plugg drums.", bpm: "usually 140 to 160 BPM" },
  "pierre-bourne": { name: "Pi'erre Bourne", aliases: ["pierre bourne"], styles: ["plugg", "melodic trap"], related: ["playboi-carti", "lil-uzi-vert", "kankan", "young-nudy"], sound: "Bright, bouncy plugg-style trap: catchy synth loops and big, simple 808s.", bpm: "usually 140 to 160 BPM" },
  sofaygo: { name: "SoFaygo", aliases: [], styles: ["melodic trap", "pluggnb"], related: ["travis-scott", "don-toliver", "lil-tecca", "nettspend"], sound: "Bright, melodic trap with airy synths and bouncy drums.", bpm: "usually 140 to 160 BPM" },
  bladee: { name: "Bladee", aliases: [], styles: ["cloud rap", "drain"], related: ["yung-lean", "lil-peep", "nettspend"], sound: "Cloud rap and drain: dreamy, glossy synths and soft trap drums.", bpm: "anywhere from 120 to 160 BPM" },
  "yung-lean": { name: "Yung Lean", aliases: [], styles: ["cloud rap", "sad boy"], related: ["bladee", "lil-peep", "asap-rocky"], sound: "Cloud rap: dreamy synths, washed-out pads and slow trap drums.", bpm: "usually 120 to 150 BPM" },
  "earl-sweatshirt": { name: "Earl Sweatshirt", aliases: [], styles: ["lofi", "abstract"], related: ["tyler-the-creator", "mf-doom", "mac-miller"], sound: "Abstract, lo-fi hip hop: dusty, off-kilter samples and loose drums.", bpm: "usually 70 to 90 BPM" },

  // The new underground: jerk, rage, dark plugg, sigilkore, UK underground and alt pop
  glokk40spaz: { name: "Glokk40Spaz", aliases: ["glokk40spazz", "glokk 40 spaz"], styles: ["dark plugg", "rage"], related: ["osamason", "nettspend", "lazer-dim-700"], sound: "Dark plugg: murky, eerie melodies over booming, distorted 808s with a menacing Atlanta street edge.", bpm: "usually 140 to 160 BPM" },
  xaviersobased: { name: "xaviersobased", aliases: ["xavier sobased"], styles: ["jerk", "underground"], related: ["nettspend", "yhapojj", "osamason", "che"], sound: "Fast jerk: bouncy, stuttering hi-hats and snares with chopped samples or airy synths, hoodtrap energy and a playful, hazy feel.", bpm: "usually 170 to 190 BPM" },
  fakemink: { name: "fakemink", aliases: ["fake mink"], styles: ["jerk", "hyperpop"], related: ["esdeekid", "xaviersobased", "nettspend"], sound: "UK underground jerk and hyperpop: glossy, sugary synths, heavy pitch play on vocals and quick, bouncy drums.", bpm: "usually 130 to 160 BPM" },
  esdeekid: { name: "EsDeeKid", aliases: ["esdee kid", "es dee kid"], styles: ["cloud rap", "jerk"], related: ["fakemink", "fimiguerrero"], sound: "Dark, reverb-soaked cloud rap with synths and heavy 808s, trap and jerk drums, and a cold Liverpool menace.", bpm: "usually 150 to 180 BPM" },
  pinkpantheress: { name: "PinkPantheress", aliases: ["pink pantheress"], styles: ["uk garage", "drum and bass"], related: ["ice-spice"], sound: "Airy, Y2K-flavoured alt pop over shuffling 2-step UK garage drums or fast jungle and liquid drum and bass breaks, often built on a nostalgic sample.", bpm: "usually 130 to 175 BPM" },
  che: { name: "Che", aliases: ["che rapper"], styles: ["rage", "experimental"], related: ["prettifun", "osamason", "xaviersobased", "nettspend"], sound: "Hyper-maximalist rage with glitchy, fast-paced sound design, blown-out bass and chopped, stuttering synths.", bpm: "usually 150 to 170 BPM" },
  "2hollis": { name: "2hollis", aliases: ["2 hollis"], styles: ["hyperpop", "electronic"], related: ["ken-carson", "skaiwater", "che"], sound: "Blown-out electronic rap: clipping trance and club synths, heavy distortion and euphoric drops, with some slower, brooding moments.", bpm: "usually 130 to 160 BPM" },
  prettifun: { name: "prettifun", aliases: ["pretti fun"], styles: ["rage", "hyperpop"], related: ["che", "skaiwater", "rich-amiri"], sound: "Melodic rage and hyperpop with bright, bubbly synths, punchy 808s and a playful, video-game feel.", bpm: "usually 140 to 170 BPM" },
  "nine-vicious": { name: "Nine Vicious", aliases: ["9 vicious"], styles: ["trap", "underground"], related: ["tana", "ken-carson"], sound: "Sample-based underground trap: emotional soul or pop samples with hard 808s and bouncy drums, sometimes switching into rage.", bpm: "usually 140 to 170 BPM" },
  tana: { name: "tana", aliases: ["babysantana"], styles: ["rage", "melodic trap"], related: ["che", "nine-vicious"], sound: "Melodic rage with bright, distorted synths, punchy 808s and catchy, hook-heavy energy.", bpm: "usually 150 to 170 BPM" },
  "rich-amiri": { name: "Rich Amiri", aliases: [], styles: ["pluggnb", "rage"], related: ["sofaygo", "tana", "jaydes"], sound: "Bouncy melodic pluggnb or light rage beats with bright synths or guitar, punchy 808s and room for catchy, half-sung flows.", bpm: "usually 140 to 160 BPM" },
  "homixide-gang": { name: "Homixide Gang", aliases: ["hxg", "homixide"], styles: ["rage", "dark trap"], related: ["ken-carson", "destroy-lonely", "playboi-carti", "osamason"], sound: "Chaotic, hard-hitting Opium-style rage with blown-out 808s, aggressive synths and fast, energetic bounce.", bpm: "usually 140 to 170 BPM" },
  jaydes: { name: "Jaydes", aliases: ["evvls"], styles: ["pluggnb", "emo"], related: ["rich-amiri", "summrs"], sound: "Soft, jazzy pluggnb with dreamy keys and light 808s, or lately raw punk and indie guitar loops with an emo feel.", bpm: "usually 140 to 160 BPM" },
  bktherula: { name: "Bktherula", aliases: ["bk the rula"], styles: ["plugg", "rage"], related: ["lucki"], sound: "Spacey, genre-bending plugg and rage beats with hazy ambient synths, heavy 808s and plenty of room for switching between sung and rapped flows.", bpm: "usually 140 to 165 BPM" },
  skaiwater: { name: "skaiwater", aliases: ["skai water"], styles: ["jersey club", "experimental"], related: ["nine-vicious", "lil-uzi-vert"], sound: "Fast, dance-leaning rap beats mixing jersey club and bounce drums with bright, catchy synth melodies and chopped samples.", bpm: "usually 140 to 160 BPM" },
  fimiguerrero: { name: "Fimiguerrero", aliases: ["fimi guerrero"], styles: ["jerk", "rage"], related: ["fakemink", "esdeekid", "lancey-foux"], sound: "Dark, anxious UK underground beats mixing jerk and rage: tense synths, bouncy drums and hard 808s.", bpm: "usually 140 to 165 BPM" },
  "lucy-bedroque": { name: "Lucy Bedroque", aliases: ["lostrushi"], styles: ["rage", "digicore"], related: ["jane-remover", "prettifun"], sound: "Noisy, glitchy rage and digicore with blown-out 808s, distorted synths and some metal-style aggression.", bpm: "usually 150 to 175 BPM" },
  ian: { name: "ian", aliases: [], styles: ["trap", "underground"], related: ["chief-keef", "lil-yachty", "rich-amiri"], sound: "Glo-style trap with bells or bright piano melodies, simple bouncy drums and heavy 808s, with a 2000s rap feel.", bpm: "usually 140 to 160 BPM" },
  "jordan-adetunji": { name: "Jordan Adetunji", aliases: [], styles: ["jersey club", "r&b"], related: ["cash-cobain", "partynextdoor", "don-toliver"], sound: "Smooth R&B samples over bouncy jersey club or sexy drill drums, made for melodic, flirty vocals.", bpm: "usually 135 to 150 BPM" },
  "jane-remover": { name: "Jane Remover", aliases: ["dltzk"], styles: ["hyperpop", "digicore"], related: ["lucy-bedroque", "2hollis"], sound: "Loud, glitchy hyperpop and digicore with distorted supersaws, techno-style kicks and emotional, bright melodies.", bpm: "usually 140 to 170 BPM" },
  "lazer-dim-700": { name: "LAZER DIM 700", aliases: ["lazer dim", "ld7"], styles: ["dark plugg", "jerk"], related: ["glokk40spaz", "bktherula", "yhapojj"], sound: "Chaotic, low-end-heavy beats with distorted 808s and rumbling bass, from dark plugg to jerk hoodtrap and pluggnb.", bpm: "usually 140 to 170 BPM" },
  "1oneam": { name: "1oneam", aliases: [], styles: ["pluggnb", "dark plugg"], related: ["yhapojj"], sound: "Woozy, layered pluggnb that can drift from dreamy to dark, with soft plugg melodies and quirky sound effects.", bpm: "usually 140 to 160 BPM" },
  yhapojj: { name: "Yhapojj", aliases: ["yhapo jj", "yhapo"], styles: ["jerk", "cloud rap"], related: ["xaviersobased", "nettspend", "lazer-dim-700"], sound: "Ghostly, brooding piano-led trap with an angelic, airy feel and room for a warbly, auto-tuned offbeat flow.", bpm: "usually 130 to 160 BPM" },
  "snow-strippers": { name: "Snow Strippers", aliases: ["snow stripper"], styles: ["electronic", "hyperpop"], related: ["2hollis", "fakemink", "lil-uzi-vert"], sound: "Dark, hazy electroclash and witch house: driving four-on-the-floor kicks, buzzy synths and washed-out, dreamy vocals.", bpm: "usually 130 to 160 BPM" },

  // Lyrical and alternative
  jid: { name: "JID", aliases: ["j.i.d"], styles: ["boom bap", "jazz"], related: ["j-cole", "kendrick-lamar", "denzel-curry", "baby-keem"], sound: "Lyrical hip hop: soulful or jazzy samples with bouncy, off-kilter drums.", bpm: "usually 80 to 100 BPM, with faster trap tracks too" },
  "baby-keem": { name: "Baby Keem", aliases: ["keem"], styles: ["experimental", "trap"], related: ["kendrick-lamar", "travis-scott", "tyler-the-creator", "jid"], sound: "Playful, experimental trap with odd melodies and beat switches.", bpm: "anywhere from 70 to 160 BPM" },
  "tyler-the-creator": { name: "Tyler the Creator", aliases: ["tyler"], styles: ["neo soul", "experimental"], related: ["frank-ocean", "asap-rocky", "kanye-west", "baby-keem"], sound: "Lush synth chords with jazz and soul touches, or loud, distorted drums, depending on the album.", bpm: "anywhere from 70 to 150 BPM" },
  "asap-rocky": { name: "A$AP Rocky", aliases: ["asap rocky", "asap"], styles: ["cloud rap", "trap"], related: ["tyler-the-creator", "travis-scott", "playboi-carti", "kanye-west"], sound: "Hazy cloud rap and trap: dreamy samples, deep bass and slowed textures.", bpm: "anywhere from 70 to 150 BPM" },
  "mac-miller": { name: "Mac Miller", aliases: [], styles: ["jazz", "soul"], related: ["kid-cudi", "earl-sweatshirt", "j-cole"], sound: "Mellow hip hop: jazzy keys, a live-band feel and soft drums.", bpm: "usually 70 to 95 BPM" },
  "kid-cudi": { name: "Kid Cudi", aliases: ["cudi"], styles: ["psychedelic", "alternative"], related: ["kanye-west", "travis-scott", "mac-miller"], sound: "Spacey, moody hip hop: hums, big synth pads and slow drums.", bpm: "usually 70 to 140 BPM" },
  logic: { name: "Logic", aliases: [], styles: ["boom bap", "lyrical"], related: ["nf", "j-cole", "eminem"], sound: "Lyrical hip hop: soulful samples or big, cinematic beats.", bpm: "usually 80 to 100 BPM" },
  nf: { name: "NF", aliases: [], styles: ["dark piano", "cinematic"], related: ["eminem", "logic"], sound: "Dark, cinematic hip hop: piano, strings and big, hard drums.", bpm: "usually 80 to 100 BPM" },

  // Chicago and New York drill, Jersey club and jerk
  "chief-keef": { name: "Chief Keef", aliases: ["sosa"], styles: ["chicago drill", "drill"], related: ["king-von", "g-herbo", "lil-durk"], sound: "Original Chicago drill: brassy or bell melodies, hard 808s and simple, menacing loops.", bpm: "usually 130 to 150 BPM" },
  "king-von": { name: "King Von", aliases: ["von"], styles: ["chicago drill", "drill"], related: ["lil-durk", "chief-keef", "g-herbo", "polo-g"], sound: "Chicago drill with dark piano or string melodies and hard 808s.", bpm: "usually 130 to 150 BPM" },
  "g-herbo": { name: "G Herbo", aliases: ["herbo"], styles: ["chicago drill", "drill"], related: ["lil-durk", "king-von", "chief-keef", "polo-g"], sound: "Chicago drill and street rap: dark, emotional loops and hard drums.", bpm: "usually 130 to 150 BPM" },
  "fivio-foreign": { name: "Fivio Foreign", aliases: ["fivio"], styles: ["ny drill", "brooklyn drill"], related: ["pop-smoke", "kay-flock", "dd-osama", "central-cee"], sound: "Brooklyn drill: sliding 808s, choppy drums and big, dark melodies.", bpm: "usually 140 to 145 BPM" },
  "kay-flock": { name: "Kay Flock", aliases: [], styles: ["ny drill", "bronx drill"], related: ["dd-osama", "fivio-foreign", "pop-smoke", "sleepy-hallow"], sound: "Bronx drill, often over flipped R&B or pop samples with sliding 808s.", bpm: "usually 140 to 145 BPM" },
  "dd-osama": { name: "DD Osama", aliases: [], styles: ["ny drill", "melodic drill"], related: ["kay-flock", "sleepy-hallow", "ice-spice", "fivio-foreign"], sound: "Melodic New York drill: sampled melodies over sliding 808s and choppy drums.", bpm: "usually 140 to 145 BPM" },
  "sleepy-hallow": { name: "Sleepy Hallow", aliases: [], styles: ["ny drill", "melodic drill"], related: ["kay-flock", "pop-smoke", "dd-osama", "fivio-foreign"], sound: "Melodic Brooklyn drill: moody guitar or piano over sliding 808s.", bpm: "usually 140 to 145 BPM" },
  "ice-spice": { name: "Ice Spice", aliases: ["icespice"], styles: ["ny drill", "jersey club"], related: ["kyle-richh", "cash-cobain", "pinkpantheress"], sound: "Bouncy Bronx drill or jersey club drums with sliding 808s, a catchy sampled or vocal-chop melody and lots of space for a laid-back, conversational flow.", bpm: "usually 140 to 150 BPM" },
  "cash-cobain": { name: "Cash Cobain", aliases: [], styles: ["sexy drill", "ny drill"], related: ["ice-spice", "kay-flock", "bandmanrill", "central-cee"], sound: "Sexy drill: chopped R&B samples over bouncy drill drums.", bpm: "usually 140 to 150 BPM" },
  bandmanrill: { name: "Bandmanrill", aliases: [], styles: ["jersey club", "drill"], related: ["cash-cobain", "ice-spice", "kay-flock", "dd-osama"], sound: "Jersey club drill: fast club kicks and bed-squeak sounds mixed with drill 808s.", bpm: "usually 140 to 150 BPM" },
  "kyle-richh": { name: "Kyle Richh", aliases: [], styles: ["jerk", "ny drill"], related: ["cash-cobain", "bandmanrill", "ice-spice", "dd-osama"], sound: "New York jerk and drill: fast, bright synths, bouncy drums and chant-style hooks.", bpm: "usually fast, 140 BPM and up" },

  // Detroit
  babytron: { name: "BabyTron", aliases: ["baby tron"], styles: ["detroit", "scam rap"], related: ["veeze", "sada-baby", "tee-grizzley"], sound: "Detroit rap: punchy, offbeat drums, sampled melodies and heavy bass.", bpm: "often fast and bouncy" },
  veeze: { name: "Veeze", aliases: [], styles: ["detroit", "underground"], related: ["babytron", "sada-baby", "tee-grizzley"], sound: "Detroit rap with spacey, laid-back loops and minimal drums.", bpm: "varies, often laid-back" },
  "sada-baby": { name: "Sada Baby", aliases: [], styles: ["detroit", "trap"], related: ["babytron", "tee-grizzley", "veeze"], sound: "Detroit trap: bouncy, offbeat piano or synth loops over hard bass.", bpm: "often fast and bouncy" },
  "tee-grizzley": { name: "Tee Grizzley", aliases: [], styles: ["detroit", "trap"], related: ["sada-baby", "babytron", "veeze"], sound: "Detroit street rap with piano or orchestral loops and hard drums.", bpm: "usually 130 to 160 BPM" },

  // R&B
  sza: { name: "SZA", aliases: [], styles: ["r&b", "alt r&b"], related: ["summer-walker", "brent-faiyaz", "frank-ocean", "doja-cat"], sound: "Alt R&B: warm chords, lo-fi textures and loose, laid-back drums.", bpm: "usually 60 to 100 BPM" },
  "brent-faiyaz": { name: "Brent Faiyaz", aliases: [], styles: ["r&b", "alt r&b"], related: ["partynextdoor", "giveon", "bryson-tiller", "sza"], sound: "Moody, minimal R&B with soft keys, deep bass and lots of space.", bpm: "usually 60 to 100 BPM" },
  "bryson-tiller": { name: "Bryson Tiller", aliases: [], styles: ["trapsoul", "r&b"], related: ["partynextdoor", "drake", "brent-faiyaz", "summer-walker"], sound: "Trapsoul: R&B samples and chords over slow trap drums.", bpm: "usually 60 to 90 BPM" },
  partynextdoor: { name: "PartyNextDoor", aliases: ["party next door", "pnd"], styles: ["r&b", "dancehall"], related: ["drake", "bryson-tiller", "brent-faiyaz", "the-weeknd"], sound: "Dark, moody R&B with atmospheric pads and some dancehall bounce.", bpm: "usually 60 to 110 BPM" },
  "summer-walker": { name: "Summer Walker", aliases: [], styles: ["r&b", "trapsoul"], related: ["sza", "bryson-tiller", "brent-faiyaz", "chris-brown"], sound: "Soft, soulful R&B over slow trap-influenced drums.", bpm: "usually 60 to 90 BPM" },
  "frank-ocean": { name: "Frank Ocean", aliases: [], styles: ["alt r&b", "neo soul"], related: ["tyler-the-creator", "sza", "brent-faiyaz", "giveon"], sound: "Alt R&B: warm keys, guitar and sparse, soft drums.", bpm: "usually 60 to 100 BPM" },
  "chris-brown": { name: "Chris Brown", aliases: ["breezy"], styles: ["r&b", "dance"], related: ["the-weeknd", "drake", "summer-walker"], sound: "R&B from smooth slow jams to upbeat dance and afro-leaning grooves.", bpm: "anywhere from 60 to 120 BPM" },
  giveon: { name: "Giveon", aliases: [], styles: ["r&b", "soul"], related: ["brent-faiyaz", "frank-ocean", "sza"], sound: "Soulful, slow R&B with lush chords and soft drums.", bpm: "usually 60 to 90 BPM" },

  // UK rap, drill and grime
  dave: { name: "Dave", aliases: ["santan dave"], styles: ["uk rap", "piano"], related: ["central-cee", "stormzy", "j-hus", "headie-one"], sound: "UK rap with emotional piano and strings over drill or trap drums.", bpm: "anywhere from 70 to 145 BPM" },
  stormzy: { name: "Stormzy", aliases: [], styles: ["grime", "uk rap"], related: ["dave", "skepta", "aitch", "j-hus"], sound: "Grime and UK rap: punchy, synth-heavy beats with gospel touches.", bpm: "grime is usually around 140 BPM" },
  skepta: { name: "Skepta", aliases: [], styles: ["grime", "uk rap"], related: ["stormzy", "dave", "central-cee"], sound: "Grime: raw, square-wave synths and punchy, sparse drums.", bpm: "usually around 140 BPM" },
  "digga-d": { name: "Digga D", aliases: [], styles: ["uk drill", "drill"], related: ["headie-one", "central-cee", "dave"], sound: "UK drill: sliding 808s, skippy hi-hats and dark melodies.", bpm: "usually 140 to 145 BPM" },
  "headie-one": { name: "Headie One", aliases: [], styles: ["uk drill", "melodic drill"], related: ["digga-d", "central-cee", "dave"], sound: "UK drill with melodic, sometimes guitar-led loops over sliding 808s.", bpm: "usually 140 to 145 BPM" },
  aitch: { name: "Aitch", aliases: [], styles: ["uk rap", "bouncy"], related: ["central-cee", "stormzy", "dave"], sound: "Bouncy UK rap with catchy, upbeat loops.", bpm: "usually 90 to 145 BPM" },
  "j-hus": { name: "J Hus", aliases: [], styles: ["afroswing", "uk rap"], related: ["burna-boy", "dave", "stormzy"], sound: "Afroswing: afro-leaning percussion and warm chords with a UK rap edge.", bpm: "usually 95 to 110 BPM" },

  // Afrobeats
  "burna-boy": { name: "Burna Boy", aliases: ["burna"], styles: ["afrobeats", "afrofusion"], related: ["wizkid", "davido", "rema", "asake"], sound: "Afrofusion: afrobeats percussion with reggae, dancehall and R&B touches.", bpm: "usually 95 to 115 BPM" },
  wizkid: { name: "Wizkid", aliases: [], styles: ["afrobeats", "afro r&b"], related: ["burna-boy", "tems", "davido", "rema"], sound: "Smooth afrobeats with warm chords, light percussion and a relaxed groove.", bpm: "usually 95 to 115 BPM" },
  rema: { name: "Rema", aliases: [], styles: ["afrobeats", "afro rave"], related: ["burna-boy", "wizkid", "asake"], sound: "Melodic afrobeats with bouncy percussion and catchy synth or guitar lines.", bpm: "usually 95 to 115 BPM" },
  asake: { name: "Asake", aliases: [], styles: ["amapiano", "afrobeats"], related: ["burna-boy", "rema", "davido"], sound: "Afrobeats and amapiano: log drums, chants and percussion-heavy grooves.", bpm: "usually 105 to 115 BPM" },
  davido: { name: "Davido", aliases: [], styles: ["afrobeats", "afropop"], related: ["burna-boy", "wizkid", "asake"], sound: "Upbeat afropop: bright percussion, catchy hooks and a danceable groove.", bpm: "usually 95 to 115 BPM" },
  tems: { name: "Tems", aliases: [], styles: ["afro r&b", "r&b"], related: ["wizkid", "sza", "burna-boy"], sound: "Soulful afro R&B with deep, warm grooves.", bpm: "usually 80 to 105 BPM" },

  // West Coast
  "snoop-dogg": { name: "Snoop Dogg", aliases: ["snoop"], styles: ["west coast", "g-funk"], related: ["dr-dre", "nipsey-hussle", "2pac"], sound: "West Coast G-funk: smooth synth leads, funky basslines and laid-back drums.", bpm: "usually 85 to 100 BPM" },
  "dr-dre": { name: "Dr. Dre", aliases: ["dr dre", "dre"], styles: ["west coast", "g-funk"], related: ["snoop-dogg", "eminem", "2pac"], sound: "West Coast hip hop: hard drums, piano or synth leads and a big, clean low end.", bpm: "usually 85 to 100 BPM" },
  "2pac": { name: "2Pac", aliases: ["tupac"], styles: ["west coast", "g-funk"], related: ["dr-dre", "snoop-dogg", "the-notorious-big", "nas"], sound: "90s West Coast: soulful samples, G-funk synths and boom-bap drums.", bpm: "usually 85 to 100 BPM" },
  "nipsey-hussle": { name: "Nipsey Hussle", aliases: ["nipsey"], styles: ["west coast", "soulful"], related: ["snoop-dogg", "kendrick-lamar", "blxst", "yg"], sound: "Soulful West Coast rap: smooth keys, funk basslines and laid-back bounce.", bpm: "usually 85 to 100 BPM" },
  yg: { name: "YG", aliases: [], styles: ["west coast", "ratchet"], related: ["nipsey-hussle", "blxst", "kendrick-lamar"], sound: "West Coast bounce: snappy claps, deep bass and simple synth riffs.", bpm: "usually 90 to 105 BPM" },
  blxst: { name: "Blxst", aliases: [], styles: ["west coast", "r&b"], related: ["nipsey-hussle", "yg", "roddy-ricch"], sound: "Smooth West Coast R&B and rap with soft keys and bouncy drums.", bpm: "usually 85 to 105 BPM" },
  "larry-june": { name: "Larry June", aliases: [], styles: ["west coast", "soul sample"], related: ["nipsey-hussle", "blxst", "freddie-gibbs"], sound: "Laid-back West Coast rap over smooth soul and jazz samples.", bpm: "usually 80 to 95 BPM" },

  // Latin trap, reggaeton and corridos
  "bad-bunny": { name: "Bad Bunny", aliases: ["benito"], styles: ["reggaeton", "latin trap"], related: ["anuel-aa", "feid", "rauw-alejandro", "eladio-carrion"], sound: "Reggaeton and Latin trap: dembow rhythms, dark trap 808s and moody synths.", bpm: "around 90 BPM for reggaeton, 130 to 150 for trap" },
  "anuel-aa": { name: "Anuel AA", aliases: ["anuel"], styles: ["latin trap", "reggaeton"], related: ["bad-bunny", "eladio-carrion", "ozuna", "myke-towers"], sound: "Dark Latin trap with heavy 808s, plus reggaeton.", bpm: "130 to 150 BPM for trap, around 90 for reggaeton" },
  "eladio-carrion": { name: "Eladio Carrion", aliases: ["eladio"], styles: ["latin trap", "trap"], related: ["bad-bunny", "anuel-aa", "myke-towers", "quevedo"], sound: "Latin trap with hard 808s and US trap influences.", bpm: "usually 130 to 150 BPM" },
  "myke-towers": { name: "Myke Towers", aliases: [], styles: ["latin trap", "reggaeton"], related: ["anuel-aa", "rauw-alejandro", "eladio-carrion"], sound: "Latin trap and reggaeton with smooth melodies and heavy bass.", bpm: "around 90 BPM for reggaeton, 130 to 150 for trap" },
  ozuna: { name: "Ozuna", aliases: [], styles: ["reggaeton", "latin trap"], related: ["anuel-aa", "bad-bunny", "j-balvin"], sound: "Melodic reggaeton and Latin trap with smooth, romantic melodies.", bpm: "usually 85 to 100 BPM" },
  feid: { name: "Feid", aliases: ["ferxxo"], styles: ["reggaeton", "latin pop"], related: ["karol-g", "bad-bunny", "rauw-alejandro", "j-balvin"], sound: "Smooth, melodic reggaeton with soft synths.", bpm: "usually 85 to 100 BPM" },
  "karol-g": { name: "Karol G", aliases: [], styles: ["reggaeton", "latin pop"], related: ["feid", "bad-bunny", "j-balvin"], sound: "Reggaeton and Latin pop: dembow drums, bright melodies and big hooks.", bpm: "usually 85 to 100 BPM" },
  "rauw-alejandro": { name: "Rauw Alejandro", aliases: ["rauw"], styles: ["reggaeton", "latin r&b"], related: ["bad-bunny", "feid", "myke-towers"], sound: "Reggaeton with R&B and dance-pop touches.", bpm: "usually 85 to 110 BPM" },
  "j-balvin": { name: "J Balvin", aliases: ["balvin"], styles: ["reggaeton", "latin pop"], related: ["bad-bunny", "karol-g", "feid", "ozuna"], sound: "Colorful reggaeton: dembow drums, catchy synths and a clean, poppy mix.", bpm: "usually 85 to 100 BPM" },
  quevedo: { name: "Quevedo", aliases: [], styles: ["reggaeton", "latin pop"], related: ["bad-bunny", "feid", "eladio-carrion"], sound: "Moody reggaeton and Latin pop with synth-heavy production.", bpm: "usually 85 to 110 BPM" },
  "peso-pluma": { name: "Peso Pluma", aliases: [], styles: ["corridos tumbados", "regional mexican"], related: ["natanael-cano", "junior-h"], sound: "Corridos tumbados: acoustic guitars and tuba or bass with a trap attitude.", bpm: "varies with the guitar strumming pattern" },
  "natanael-cano": { name: "Natanael Cano", aliases: [], styles: ["corridos tumbados", "regional mexican"], related: ["peso-pluma", "junior-h"], sound: "Corridos tumbados: acoustic guitars and bass with trap influences.", bpm: "varies with the guitar strumming pattern" },
  "junior-h": { name: "Junior H", aliases: [], styles: ["corridos tumbados", "regional mexican"], related: ["natanael-cano", "peso-pluma"], sound: "Moody corridos tumbados: acoustic guitars, bass and a sad, laid-back feel.", bpm: "varies with the guitar strumming pattern" },

  // Classic and boom bap
  eminem: { name: "Eminem", aliases: ["slim shady"], styles: ["hard", "boom bap"], related: ["dr-dre", "nf", "50-cent", "logic"], sound: "Hard-hitting hip hop: dramatic piano or strings, big drums and dark, intense loops.", bpm: "usually 80 to 100 BPM, with faster tracks too" },
  "jay-z": { name: "Jay-Z", aliases: ["jay z", "hov"], styles: ["soul sample", "boom bap"], related: ["kanye-west", "nas", "the-notorious-big"], sound: "Soul-sample hip hop with punchy drums, from classic boom bap to polished, big-room production.", bpm: "usually 85 to 100 BPM" },
  nas: { name: "Nas", aliases: [], styles: ["boom bap", "soul sample"], related: ["jay-z", "the-notorious-big", "mobb-deep", "2pac"], sound: "Classic East Coast boom bap: dusty samples, jazzy loops and hard drums.", bpm: "usually 85 to 95 BPM" },
  "the-notorious-big": { name: "The Notorious B.I.G.", aliases: ["biggie", "biggie smalls"], styles: ["boom bap", "90s"], related: ["2pac", "nas", "jay-z", "mobb-deep"], sound: "90s East Coast: soulful samples and boom-bap drums, from gritty to smooth.", bpm: "usually 85 to 100 BPM" },
  "mobb-deep": { name: "Mobb Deep", aliases: [], styles: ["boom bap", "dark"], related: ["nas", "the-notorious-big", "jay-z"], sound: "Dark East Coast boom bap: eerie piano samples and hard drums.", bpm: "usually 85 to 95 BPM" },
  "50-cent": { name: "50 Cent", aliases: [], styles: ["east coast", "hard"], related: ["eminem", "dr-dre", "jay-z"], sound: "2000s East Coast rap: hard drums, simple piano or synth hooks and heavy bass.", bpm: "usually 85 to 100 BPM" },
  "mf-doom": { name: "MF DOOM", aliases: [], styles: ["boom bap", "lofi"], related: ["j-dilla", "earl-sweatshirt", "westside-gunn"], sound: "Quirky, sample-heavy boom bap: odd loops and dusty, swung drums.", bpm: "usually 85 to 95 BPM" },
  "j-dilla": { name: "J Dilla", aliases: ["dilla"], styles: ["boom bap", "lofi"], related: ["mf-doom", "kanye-west", "earl-sweatshirt"], sound: "Soulful, swung hip hop: off-grid drums and warm, chopped samples.", bpm: "usually 80 to 95 BPM" },
  "westside-gunn": { name: "Westside Gunn", aliases: [], styles: ["griselda", "boom bap"], related: ["mf-doom", "mobb-deep", "nas"], sound: "Griselda-style boom bap: dark, dusty loops, sometimes with barely any drums.", bpm: "usually 80 to 95 BPM" },
  "freddie-gibbs": { name: "Freddie Gibbs", aliases: [], styles: ["soul sample", "boom bap"], related: ["larry-june", "westside-gunn", "kendrick-lamar"], sound: "Gritty street rap over soul samples, from boom bap to slower trap.", bpm: "usually 80 to 100 BPM" },
};

export const STYLES = {
  trap: { name: "Trap", related: ["future", "lil-baby", "21-savage"], sound: "Rolling hi-hats, heavy 808s and dark or melodic loops.", bpm: "usually 130 to 160 BPM" },
  "dark-trap": { name: "Dark Trap", related: ["metro-boomin", "21-savage", "travis-scott"], sound: "Minor-key, cinematic loops with eerie melodies and deep 808s.", bpm: "usually 130 to 150 BPM" },
  drill: { name: "Drill", related: ["pop-smoke", "lil-durk", "central-cee"], sound: "Sliding 808s, syncopated hi-hats and dark melodies, from Chicago to New York.", bpm: "usually 140 to 145 BPM" },
  "uk-drill": { name: "UK Drill", related: ["central-cee", "digga-d", "headie-one"], sound: "Sliding 808s, offbeat snares and skippy hi-hats, often over sampled melodies.", bpm: "usually 140 to 145 BPM" },
  rage: { name: "Rage", related: ["ken-carson", "playboi-carti", "yeat", "destroy-lonely"], sound: "Loud distorted synth leads, blown-out 808s and punchy drums.", bpm: "usually 140 to 170 BPM" },
  pluggnb: { name: "Pluggnb", related: ["nettspend", "lil-uzi-vert"], sound: "Plugg drums under R&B chords: soft bells, airy pads and light 808s.", bpm: "usually 140 to 160 BPM" },
  rnb: { name: "R&B", related: ["the-weeknd", "drake", "sza"], sound: "Smooth chords, soft drums and room for vocals.", bpm: "usually 60 to 100 BPM" },
  "boom-bap": { name: "Boom Bap", related: ["j-cole", "kendrick-lamar", "kanye-west"], sound: "Dusty sampled loops with hard-hitting kicks and snares.", bpm: "usually 85 to 95 BPM" },
  "jersey-club": { name: "Jersey Club", related: ["bandmanrill", "ice-spice", "drake"], sound: "Fast, bouncy kick patterns, bed-squeak sounds and chopped vocals.", bpm: "usually 130 to 145 BPM" },
  afrobeats: { name: "Afrobeats", related: ["burna-boy", "wizkid", "rema"], sound: "Syncopated percussion, warm chords and a bouncy, danceable groove.", bpm: "usually 95 to 115 BPM" },
  lofi: { name: "Lofi", related: ["j-dilla", "mf-doom", "earl-sweatshirt"], sound: "Mellow, dusty keys and soft swung drums.", bpm: "usually 70 to 90 BPM" },
  plugg: { name: "Plugg", related: ["pierre-bourne", "kankan", "nettspend"], sound: "Bright, bouncy synth loops, simple 808s and light, airy drums.", bpm: "usually 140 to 160 BPM" },
  "ny-drill": { name: "NY Drill", related: ["pop-smoke", "fivio-foreign", "kay-flock"], sound: "Sliding 808s, choppy drums and dark or sampled melodies, from Brooklyn to the Bronx.", bpm: "usually 140 to 145 BPM" },
  jerk: { name: "Jerk", related: ["kyle-richh", "cash-cobain", "ice-spice"], sound: "Fast, bouncy beats with bright synths and punchy, club-style drums.", bpm: "usually fast, 140 BPM and up" },
  memphis: { name: "Memphis", related: ["key-glock", "moneybagg-yo", "young-dolph"], sound: "Dark, bass-heavy trap with eerie melodies and hard-hitting drums.", bpm: "usually 130 to 160 BPM" },
  detroit: { name: "Detroit", related: ["babytron", "sada-baby", "tee-grizzley"], sound: "Punchy, offbeat drums, sampled or piano melodies and heavy bass.", bpm: "often fast and bouncy" },
  "west-coast": { name: "West Coast", related: ["snoop-dogg", "nipsey-hussle", "yg"], sound: "Funky basslines, smooth synth leads and laid-back, bouncy drums.", bpm: "usually 85 to 105 BPM" },
  phonk: { name: "Phonk", related: ["suicideboys", "ghostemane", "denzel-curry"], sound: "Memphis rap samples, cowbells and distorted 808s.", bpm: "usually 120 to 160 BPM" },
  "emo-rap": { name: "Emo Rap", related: ["juice-wrld", "lil-peep", "xxxtentacion"], sound: "Sad guitar or piano loops over trap drums, with room for melodic vocals.", bpm: "usually 130 to 160 BPM, often felt in half time" },
  "latin-trap": { name: "Latin Trap", related: ["bad-bunny", "anuel-aa", "eladio-carrion"], sound: "Dark trap 808s and hi-hats with Latin melodies.", bpm: "usually 130 to 150 BPM" },
  reggaeton: { name: "Reggaeton", related: ["bad-bunny", "feid", "j-balvin"], sound: "The dembow rhythm under smooth synths and deep bass.", bpm: "usually 85 to 100 BPM" },
};

export const TAG_SETS = {
  ...Object.fromEntries(Object.entries(ARTISTS).map(([slug, a]) => [slug, { ...a, kind: "artist" }])),
  ...Object.fromEntries(Object.entries(STYLES).map(([slug, s]) => [slug, { ...s, kind: "style" }])),
};
export const TAG_SET_SLUGS = Object.keys(TAG_SETS);

// ---- Indexed tag sets ----------------------------------------------------------------
// Only these tag set pages go in the sitemap and get indexed. Every other artist or style
// page still works for anyone with a link, but stays out of search (RouteMeta marks it
// noindex) and links to it point at the free generator instead. Thin, near-identical pages
// get a site filtered by Google and turned down by AdSense, so each page here carries real
// search data below rather than only the shared template.
// The underground wave: Nettspend, OsamaSon, fakemink, Ice Spice, PinkPantheress and the artists
// around them. Smaller searches with fewer videos competing, so new uploads (and these pages) can
// rank. Each has researched tags and YouTube search suggestions in SEARCH_DATA. Upload Studio
// groups these templates, and the free uploader offers the first few as quick picks.
export const UNDERGROUND_TAG_SETS = [
  "nettspend", "osamason", "ice-spice", "glokk40spaz", "xaviersobased", "fakemink", "esdeekid", "pinkpantheress",
  "che", "2hollis", "prettifun", "nine-vicious", "tana", "rich-amiri", "homixide-gang", "jaydes",
  "bktherula", "skaiwater", "fimiguerrero", "lucy-bedroque", "ian", "jordan-adetunji", "jane-remover", "lazer-dim-700",
  "1oneam", "yhapojj",
];

// Underground sets that Upload Studio and the free uploader offer, but that have no YouTube search
// data yet, so their pages stay out of search and the sitemap.
export const UNDERGROUND_UNINDEXED = ["snow-strippers"];
export const UNDERGROUND_TEMPLATE_SETS = [...UNDERGROUND_TAG_SETS, ...UNDERGROUND_UNINDEXED];

export const FEATURED_TAG_SETS = [
  "drake", "travis-scott", "future", "ken-carson", "playboi-carti", "lil-uzi-vert", "yeat", "gunna",
  "lil-baby", "21-savage", "nba-youngboy", "juice-wrld", "pop-smoke", "central-cee", "j-cole", "kendrick-lamar",
  ...UNDERGROUND_TAG_SETS,
  "trap", "drill", "rage", "boom-bap",
];
const FEATURED = new Set(FEATURED_TAG_SETS);
export const isIndexedTagSet = (slug) => FEATURED.has(slug);

// Where a link to a tag set should go: its page when that page is indexed, otherwise the
// free generator with the search filled in.
export const tagSetLink = (slug) => {
  const set = TAG_SETS[slug];
  if (!set) return freeTagLink(String(slug).replace(/-/g, " "));
  return isIndexedTagSet(slug) ? tagSetPath(slug) : freeTagLink(`${set.name.toLowerCase()} type beat`);
};

// Each artist's most popular songs right now, best first, from streaming and chart rankings
// checked on the date below. They become "<song> type beat" tags, the way producers tag
// "sicko mode type beat" or "mask off type beat", because buyers search the songs they love.
// A one-word title keeps the artist's name ("drake passionfruit type beat") so it can't be
// mistaken for a plain word. Refresh by hand every few months.
export const TOP_SONGS_CHECKED = "2026-12-06";
export const TOP_SONGS = {
  drake: ["God's Plan", "One Dance", "Hotline Bling", "Passionfruit", "Rich Flex"],
  "travis-scott": ["SICKO MODE", "goosebumps", "HIGHEST IN THE ROOM", "FE!N", "Antidote"],
  future: ["Mask Off", "Life Is Good", "WAIT FOR U", "Like That", "March Madness"],
  "ken-carson": ["Yale", "Fighting My Demons", "overseas", "Rock N Roll", "Jennifer's Body"],
  "playboi-carti": ["Magnolia", "Sky", "Shoota", "Stop Breathing", "EVILJORDAN"],
  "lil-uzi-vert": ["XO Tour Llif3", "Just Wanna Rock", "20 Min", "Money Longer", "The Way Life Goes"],
  "destroy-lonely": ["if looks could kill", "VTMNTSCOAT", "NOSTYLIST", "JETLGGD", "how u feel?"],
  yeat: ["Monëy so big", "Out thë way", "If We Being Rëal", "Flawlëss", "Talk"],
  gunna: ["fukumean", "Pushin P", "One Call", "Sold Out Dates", "Drip Too Hard"],
  "young-thug": ["Hot", "Best Friend", "Digits", "Ski", "Wyclef Jean"],
  "lil-baby": ["Drip Too Hard", "Yes Indeed", "Freestyle", "Woah", "The Bigger Picture"],
  "21-savage": ["redrum", "a lot", "Bank Account", "No Heart", "Glock In My Lap"],
  "metro-boomin": ["Creepin'", "Superhero", "Too Many Nights", "Like That", "Trance"],
  "nba-youngboy": ["Outside Today", "Make No Sense", "No Smoke", "Untouchable", "Genie"],
  "juice-wrld": ["Lucid Dreams", "All Girls Are The Same", "Robbery", "Legends", "Wishing Well"],
  "pop-smoke": ["Dior", "Welcome To The Party", "Mood Swings", "For The Night", "What You Know Bout Love"],
  "central-cee": ["Sprinter", "Doja", "BAND4BAND", "Let Go", "Obsessed With You"],
  "don-toliver": ["No Idea", "After Party", "No Pole", "Bandit", "Lose My Mind"],
  "kanye-west": ["CARNIVAL", "Flashing Lights", "Heartless", "Stronger", "Gold Digger"],
  "j-cole": ["No Role Modelz", "Middle Child", "Wet Dreamz", "First Person Shooter", "Love Yourz"],
  "kendrick-lamar": ["Not Like Us", "HUMBLE.", "Money Trees", "luther", "tv off"],
  "rod-wave": ["Heart On Ice", "Street Runner", "Tombstone", "Rags2Riches", "Great Gatsby"],
  "lil-durk": ["All My Life", "Broadway Girls", "The Voice", "Ahhh Ha", "3 Headed Goat"],
  nettspend: ["Nothing like uuu", "We Not Like You", "Tommy", "Shut Up", "same language"],
  osamason: ["Made Sum Plans", "Blonde", "Habits", "Kills", "Get Away"],
  "the-weeknd": ["Blinding Lights", "Starboy", "Save Your Tears", "The Hills", "Die For You"],
  "lil-wayne": ["Lollipop", "A Milli", "6 Foot 7 Foot", "Mirror", "How To Love"],
  "gucci-mane": ["Wake Up in the Sky", "I Get the Bag", "Lemonade", "Both", "Black Beatles"],
  migos: ["Bad and Boujee", "Walk It Talk It", "Stir Fry", "T-Shirt", "MotorSport"],
  offset: ["Ric Flair Drip", "Clout", "Fan", "Worth It", "Style Rare"],
  "lil-yachty": ["Poland", "Minnesota", "1Night", "Strike", "Broccoli"],
  "young-nudy": ["EA", "Peaches & Eggplants", "Hell Shell"],
  "moneybagg-yo": ["Time Today", "Me Vs Me", "Said Sum", "Wockesha", "U Played"],
  "key-glock": ["Ambition For Cash", "Gang Shit No Lame Shit", "Russian Cream", "Mr. Glock", "Let's Go"],
  "young-dolph": ["Major", "RNB", "Preach", "Bagg", "100 Shots"],
  "est-gee": ["5500 Degrees", "Lick Back", "Backstage Passes", "Thump Shit", "Real As It Gets"],
  "pooh-shiesty": ["Back In Blood", "SUVs", "Switch It Up", "Shiesty Summer", "Hell Night"],
  glorilla: ["Tomorrow 2", "F.N.F.", "Yeah Glo!", "TGIF", "Wanna Be"],
  "sexyy-red": ["SkeeYee", "Pound Town", "Get It Sexyy", "U My Everything", "Looking for the Hoes"],
  latto: ["Big Energy", "Put It On Da Floor", "Sunday Service", "Lottery", "Muwop"],
  "cardi-b": ["Bodak Yellow", "WAP", "I Like It", "Up", "Money"],
  "megan-thee-stallion": ["Savage", "Hiss", "Mamushi", "Body", "Thot Shit"],
  "nicki-minaj": ["Super Bass", "Starships", "Anaconda", "Super Freaky Girl", "Chun-Li"],
  "doja-cat": ["Say So", "Paint The Town Red", "Kiss Me More", "Woman", "Streets"],
  "kodak-black": ["Super Gremlin", "ZEZE", "Tunnel Vision", "Roll In Peace", "No Flockin"],
  "bossman-dlow": ["Get In With Me", "Motion Party", "Mr Pot Scraper", "Mo Chicken", "Shake Dat Ass"],
  "kevin-gates": ["2 Phones", "Really Really", "I Don't Get Tired", "Satellites", "Out The Mud"],
  "nle-choppa": ["Shotta Flow", "Camelot", "Walk Em Down", "Slut Me Out", "Capo"],
  dababy: ["Rockstar", "Suge", "Bop", "Vibez", "Ball If I Want To"],
  "lil-tecca": ["Ransom", "500lbs", "Dark Thoughts", "Lot of Me", "Never Left"],
  "polo-g": ["Rapstar", "Pop Out", "Martin & Gina", "Heartless", "Go Stupid"],
  "lil-tjay": ["Calling My Phone", "F.N", "Leaked", "Ruthless", "Headshot"],
  "a-boogie": ["Drowning", "Look Back at It", "Swervin", "Startender", "Jungle"],
  "roddy-ricch": ["The Box", "High Fashion", "Down Below", "Late at Night", "Every Season"],
  "jack-harlow": ["Lovin On Me", "First Class", "WHATS POPPIN", "Tyler Herro", "Churchill Downs"],
  "post-malone": ["rockstar", "Sunflower", "Circles", "Congratulations", "Better Now"],
  "swae-lee": ["Sunflower", "Unforgettable", "Black Beatles", "Won't Be Late", "Guatemala"],
  "trippie-redd": ["Miss The Rage", "Love Scars", "Taking a Walk", "Dark Knight Dummo", "Topanga"],
  xxxtentacion: ["SAD!", "Moonlight", "Jocelyn Flores", "Look At Me!", "changes"],
  "ski-mask": ["Faucet Failure", "Catch Me Outside", "BabyWipe", "Nuketown", "Take a Step Back"],
  "lil-peep": ["Star Shopping", "Falling Down", "Awful Things", "Save That Shit", "Benz Truck"],
  "the-kid-laroi": ["Stay", "Without You", "Thousand Miles", "Girls", "So Done"],
  toosii: ["Favorite Song", "Love Is...", "Meet Me Outside", "Truth Be Told", "Love Cycle"],
  suicideboys: ["Paris", "Antarctica", "Carrollton"],
  ghostemane: ["Mercury: Retrograde", "Flesh", "Lazaretto", "AI", "Kybalion"],
  "denzel-curry": ["Ultimate", "Walkin", "Clout Cobain", "Ricky", "Sumo"],
  "lancey-foux": ["LANCEY OR LANCEY", "25WAGG3DOU2", "MMM HMM", "Black & Tan", "India"],
  summrs: ["Marble Floors", "FREEZER", "Countup", "just cant", "Back 2 Da Basics"],
  autumn: ["Nina!", "One Way!", "Still The Same!", "Talk Is Cheap!", "Want It All!"],
  kankan: ["Wokeup", "Fuk Tha Clout", "Not Da Same", "Goin' To Hell", "AP Skelly"],
  lucki: ["Randomly", "Sunset", "RIP", "Roundtripski", "Slow Down"],
  "pierre-bourne": ["Drunk And Nasty", "Poof", "Switching Lanes", "Sunflower Seeds", "Guillotine"],
  sofaygo: ["Knock Knock", "Everyday", "Hell Yeah", "Off The Map", "Let's Lose Our Minds"],
  bladee: ["Be Nice 2 Me", "Girls just want to have fun", "Reality Surf", "Obedient", "Western Union"],
  "yung-lean": ["Ginseng Strip 2002", "Kyoto", "Hurt", "Agony", "Red Bottom Sky"],
  "earl-sweatshirt": ["Chum", "Earl", "Grief", "Hive", "Whoa"],
  jid: ["Surround Sound", "NEVER", "Off Deez", "151 Rum", "Dance Now"],
  "baby-keem": ["family ties", "ORANGE SODA", "range brothers", "trademark usa", "gorgeous"],
  "tyler-the-creator": ["See You Again", "EARFQUAKE", "NEW MAGIC WAND", "Sticky", "Yonkers"],
  "asap-rocky": ["Praise The Lord", "Sundress", "Fashion Killa", "L$D"],
  "mac-miller": ["Self Care", "Good News", "Dang!", "The Spins", "Ladders"],
  "kid-cudi": ["Pursuit Of Happiness", "Day 'N' Nite", "Soundtrack 2 My Life", "Memories", "Erase Me"],
  logic: ["1-800-273-8255", "Homicide", "Everyday", "Under Pressure", "Gang Related"],
  nf: ["Let You Down", "The Search", "When I Grow Up", "Time", "Paralyzed"],
  "chief-keef": ["Love Sosa", "I Don't Like", "Faneto", "Hate Being Sober", "3Hunna"],
  "king-von": ["Took Her To The O", "Crazy Story", "Armed & Dangerous", "Crazy Story 2.0", "I Am What I Am"],
  "g-herbo": ["PTSD", "Went Legit", "Who Run It", "Kill Shit", "Lord Knows"],
  "fivio-foreign": ["Big Drip", "City of Gods", "Paris to Tokyo", "Magic City"],
  "kay-flock": ["Shake It", "Being Honest", "PSA", "Is Ya Ready", "FTO"],
  "dd-osama": ["Upnow", "Letter 2 Notti", "Fun", "Pelle", "Let's Do It"],
  "sleepy-hallow": ["2055", "Deep End Freestyle", "Die Young", "Molly", "Weight On Me"],
  "ice-spice": ["Princess Diana", "Munch (Feelin' U)", "Deli", "In Ha Mood", "Did It First"],
  "cash-cobain": ["Fisherrr", "Hoes Be Mad", "SOMEBODY LOVES ME PT. 2", "SWAG"],
  bandmanrill: ["Heartbroken", "Real Hips", "Tonight's Da Night Freestyle", "WHO YOU TOUCH", "JIGGY IN JERSEY Pt2"],
  "kyle-richh": ["Or What", "Bent", "Notti Bop", "Creep", "Beckham"],
  babytron: ["Jesus Shuttlesworth", "#Certified", "Out on Bond", "Prince of the Mitten", "Emperor of the Universe"],
  veeze: ["Safe 2", "Sorry Not Sorry", "Get Lucki", "guillermoandrade"],
  "sada-baby": ["Whole Lotta Choppas", "Bloxk Party", "Pressin", "Aktivated", "Free Joe Exotic"],
  "tee-grizzley": ["First Day Out", "From The D To The A", "IKYFL", "IDGAF", "Freddy Krueger"],
  sza: ["Kill Bill", "Snooze", "Saturn", "Good Days", "Love Galore"],
  "brent-faiyaz": ["Dead Man Walking", "Clouded", "ALL MINE", "Trust", "Gravity"],
  "bryson-tiller": ["Don't", "Exchange", "Sorry Not Sorry", "Whatever She Wants", "Right My Wrongs"],
  partynextdoor: ["Come And See Me", "Recognize", "Break From Toronto", "Belong To The City", "Loyal"],
  "summer-walker": ["Girls Need Love", "Playing Games", "Body", "No Love", "Come Thru"],
  "frank-ocean": ["Pink + White", "Lost", "Nights", "Thinkin Bout You", "Ivy"],
  "chris-brown": ["Under The Influence", "With You", "No Guidance", "Loyal", "Residuals"],
  giveon: ["Heartbreak Anniversary", "Like I Want You", "For Tonight", "Stuck On You", "Lie Again"],
  dave: ["Sprinter", "Funky Friday", "Starlight", "Location", "Thiago Silva"],
  stormzy: ["Vossi Bop", "Shut Up", "Big For Your Boots", "Own It", "Crown"],
  skepta: ["Shutdown", "That's Not Me", "Energy", "Greaze Mode", "Man"],
  "digga-d": ["Woi", "Pump 101", "Girls All Around The World", "Bringing It Back", "Who?"],
  "headie-one": ["Ain't It Different", "Only You Freestyle", "18HUNNA", "Both", "Princess Cuts"],
  aitch: ["RMB", "Taste", "Rain", "Baby", "UFO"],
  "j-hus": ["Did You See", "Who Told You", "Bouff Daddy", "Dem Boy Paigon", "Spirit"],
  "burna-boy": ["Last Last", "Ye", "On The Low", "City Boys", "Anybody"],
  wizkid: ["Essence", "Come Closer", "Ojuelegba", "Joro", "Ginger"],
  rema: ["Calm Down", "Dumebi", "Charm", "Ozeba", "Woman"],
  asake: ["Lonely At The Top", "Remember", "Joha", "Sungba", "Terminator"],
  davido: ["Fall", "Unavailable", "If", "Feel", "Assurance"],
  tems: ["Free Mind", "Love Me JeJe", "Me & U", "Higher", "Crazy Tings"],
  "snoop-dogg": ["Drop It Like It's Hot", "Gin and Juice", "Young, Wild & Free", "Beautiful", "Sensual Seduction"],
  "dr-dre": ["Still D.R.E.", "The Next Episode", "Forgot About Dre", "I Need A Doctor", "What's The Difference"],
  "2pac": ["Hit 'Em Up", "Ambitionz Az A Ridah", "California Love", "Changes", "All Eyez On Me"],
  "nipsey-hussle": ["Racks in the Middle", "Hussle & Motivate", "Double Up", "Grinding All My Life", "Last Time That I Checc'd"],
  yg: ["Big Bank", "Go Loko", "Toot It And Boot It", "Left, Right", "Who Do You Love?"],
  blxst: ["Chosen", "Overrated", "Be Alone", "About You", "Keep Calling"],
  "larry-june": ["Smoothies In 1991", "Watering My Plants", "Let's Drive To Vegas", "Private Valet", "89 Earthquake"],
  "bad-bunny": ["DtMF", "Tití Me Preguntó", "Me Porto Bonito", "BAILE INoLVIDABLE", "DÁKITI"],
  "anuel-aa": ["China", "Secreto", "Ella Quiere Beber", "Hasta Que Dios Diga", "Brindemos"],
  "eladio-carrion": ["Coco Chanel", "Kemba Walker", "Mbappe", "Si La Calle Llama"],
  "myke-towers": ["LALA", "Bandido", "Diosa", "Girl", "La Curiosidad"],
  ozuna: ["Se Preparó", "Hey Mor", "Baila Baila Baila", "Caramelo", "Taki Taki"],
  feid: ["LUNA", "Classy 101", "Normal", "FELIZ CUMPLEAÑOS FERXXO", "PORFA"],
  "karol-g": ["TQG", "Provenza", "Si Antes Te Hubiera Conocido", "BICHOTA", "Tusa"],
  "rauw-alejandro": ["Todo de Ti", "Desesperados", "Lokera", "Baby Hello", "Punto 40"],
  "j-balvin": ["Mi Gente", "Ginza", "Safari", "Rojo", "In Da Getto"],
  quevedo: ["Quevedo: Bzrp Music Sessions, Vol. 52", "Columbia", "Playa del Inglés", "Punto G", "Vista al Mar"],
  "peso-pluma": ["Ella Baila Sola", "LADY GAGA", "PRC", "Por las Noches", "QLONA"],
  "natanael-cano": ["AMG", "Madonna", "PRC", "Amor Tumbado", "Mi Bello Angel"],
  "junior-h": ["El Azul", "Fin de Semana", "Y LLORO", "LADY GAGA", "Los Botones Azules"],
  eminem: ["Lose Yourself", "Mockingbird", "Without Me", "Till I Collapse", "The Real Slim Shady"],
  "jay-z": ["Empire State Of Mind", "99 Problems", "Run This Town", "Big Pimpin'", "Dirt Off Your Shoulder"],
  nas: ["N.Y. State Of Mind", "If I Ruled The World", "The World Is Yours", "One Mic", "Hate Me Now"],
  "the-notorious-big": ["Juicy", "Hypnotize", "Big Poppa", "Mo Money Mo Problems", "Notorious Thugs"],
  "mobb-deep": ["Shook Ones, Pt. II", "Survival of the Fittest", "Quiet Storm", "Hell On Earth", "Got It Twisted"],
  "50-cent": ["In Da Club", "Many Men", "Candy Shop", "P.I.M.P.", "21 Questions"],
  "mf-doom": ["Rapp Snitch Knishes", "All Caps", "Accordion", "Doomsday", "One Beer"],
  "j-dilla": ["Don't Cry", "So Far to Go", "Workinonit", "Time: The Donut of the Heart", "Last Donut of the Night"],
  "westside-gunn": ["Brossface Brippler", "327", "Michael Irvin", "Steve Behr", "Bubba Chuck"],
  "freddie-gibbs": ["Thuggin'", "Crime Pays", "Shame", "Scottie Beam", "Gang Signs"],
  glokk40spaz: ["Turbo", "Thug's In My House", "Nun 4 No Schmuck", "Backdoor", "Home Alone"],
  xaviersobased: ["Patchmade", "Love Hate", "Party At My Place", "uncomfy", "Special"],
  fakemink: ["Fever", "LV Sandals", "Night, Blooming Jasmine.", "Chiltern Firehouse.", "Easter Pink"],
  esdeekid: ["4 Raws", "Phantom", "Mist", "Century", "LV Sandals"],
  pinkpantheress: ["Stateside", "Illegal", "Boy's a liar Pt. 2", "Girl Like Me", "Pain"],
  che: ["CUTTHROAT", "MANNEQUIN", "DIRTY SPRITE", "Pizza Time", "DIE HARD"],
  "2hollis": ["Daisy", "jeans", "poster boy", "crush", "The Lady In Red"],
  prettifun: ["Moon and the Stars", "Rollacoasta", "switch my swag", "Light", "Ice Cream"],
  "nine-vicious": ["24Hrs", "Casino", "Racks Blue", "The End"],
  tana: ["Antisocial", "off the leash!", "Living Lavish", "Decatur", "fear no man"],
  "rich-amiri": ["ONE CALL", "KEEP IT COOL", "Codeine Crazy", "AINT NOTHING", "OUTTA THERE"],
  "homixide-gang": ["Ssn", "NoEvi", "Puttem On", "R50", "Uzi Work"],
  jaydes: ["rose", "hysteric", "migraine", "misery", "laylow"],
  bktherula: ["BIG FEELING", "Tweakin' Together", "CRAZY GIRL P2", "Coupe", "IDK WHAT TO TELL YOU"],
  skaiwater: ["#Miles", "rain", "real feel", "wna torture me tn?"],
  fimiguerrero: ["Tartan", "Vogue", "MVP", "5am"],
  "lucy-bedroque": ["2010 Justin Bieber", "Yes, You May", "SPEED DEMON"],
  ian: ["Magic Johnson", "AirBnb", "Never Stop", "Hate Me"],
  "jordan-adetunji": ["KEHLANI", "305", "Options", "Too Many Women"],
  "jane-remover": ["How To Teleport", "goldfish", "Dreamflasher", "might be crazy", "your clothes"],
  "lazer-dim-700": ["STILL IN THE PAINT", "BLAMMER", "WTM", "Injoyable", "Asian Rock"],
  "1oneam": ["Vogue", "Penthouse", "lotta time", "What You Said", "Want To"],
  yhapojj: ["You Lookin Gud", "JJETLAGG", "Tummy Ache", "1o"],
  "snow-strippers": ["Under Your Spell", "Just Your Doll", "You Could Be the One", "It's A Dream"],
};

const plainSong = (song) =>
  String(song ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s*[([].*$/, "")
    .replace(/([a-z])!([a-z])/g, "$1i$2") // "FE!N" -> "fein"
    .replace(/['\u2019!.?]/g, "")
    .replace(/[^a-z0-9&$]+/g, " ")
    .trim();

/** "Sicko Mode" -> "sicko mode type beat"; "Passionfruit" by Drake -> "drake passionfruit type beat". */
export const songTag = (artistName, song) => {
  const clean = plainSong(song);
  if (!clean || clean.length > 40) return "";
  return clean.includes(" ") ? `${clean} type beat` : `${String(artistName).toLowerCase()} ${clean} type beat`;
};

/** The artist's top songs as tags, best first. */
export const songTagsFor = (slug) => {
  const artist = ARTISTS[slug];
  if (!artist) return [];
  const out = [];
  (TOP_SONGS[slug] || []).forEach((song) => {
    const tag = songTag(artist.name, song);
    if (tag && !out.includes(tag)) out.push(tag);
  });
  return out;
};

// How many song tags go in the 500-character set; the rest are offered as swaps.
const SONG_TAGS_IN_SET = 3;

// What buyers type into YouTube search for each indexed tag set, from YouTube's search
// suggestions on the date below, cleaned of video ids, producer names and song titles.
// "{year}" stands for the current year. "results" is YouTube's own count of videos for
// "<name> type beat" where we had it (the API stops counting at 1,000,000).
// "tags" is the ready-made tag set for the page, researched by hand from producer guides,
// sample-loop titles, album and credit pages: album eras, pairings, producers, sound words and
// spellings, best first. The page shows what fits in 500 characters and offers the rest as swaps.
// Refresh these by hand every few months; the live page also loads this week's searches.
export const SEARCH_DATA_CHECKED = "2026-12-01";
export const SEARCH_DATA = {
  drake: {
    searches: ["drake type beat", "drake type beat {year}", "drake type beat free for profit", "drake type beat hard", "drake type beat rnb", "drake type beat sample", "free drake type beat", "free drake type beat no tags"],
    tags: ["drake type beat", "free drake type beat", "drake type beat {year}", "drake type beat free for profit", "drake iceman type beat", "drake rnb type beat", "drake sample type beat", "drake x 21 savage type beat", "drake x future type beat", "drake x partynextdoor type beat", "drake piano type beat", "drake beat switch type beat", "40 type beat", "boi1da type beat", "drake jersey club type beat", "drake uk drill type beat", "drake x central cee type beat", "drake dancehall type beat", "drake for all the dogs type beat", "drake her loss type beat", "drake take care type beat", "drake views type beat", "drake nothing was the same type beat", "drake honestly nevermind type beat", "drake x travis scott type beat", "drizzy type beat", "southside type beat", "tay keith type beat"],
    insight: "Drake buyers lean R&B: \"rnb\" and \"sample\" are among the top words they add, next to \"hard\" for his rap side. Free searches also ask for beats with \"no tags\", meaning no producer tag in the audio.",
  },
  "travis-scott": {
    searches: ["travis scott type beat", "travis scott type beat free for profit", "travis scott type beat free", "travis scott type beat {year}", "travis scott type beat hard", "free travis scott type beat beat switch", "free travis scott type beat astroworld", "free travis scott type beat no tags"],
    tags: ["travis scott type beat", "free travis scott type beat", "travis scott type beat {year}", "travis scott type beat free for profit", "travis scott utopia type beat", "travis scott astroworld type beat", "travis scott beat switch type beat", "travis scott x don toliver type beat", "travis scott psychedelic type beat", "travis scott rodeo type beat", "travis scott jackboys 2 type beat", "mike dean type beat", "travis scott x playboi carti type beat", "travis scott ambient type beat", "travis scott dark type beat", "travis scott guitar type beat", "travis scott birds in the trap type beat", "metro boomin x travis scott type beat", "travis scott x future type beat", "travis scott x drake type beat", "travis scott x kanye west type beat", "wondagurl type beat", "travis scott rage type beat", "cactus jack type beat", "la flame type beat", "travis scot type beat"],
    insight: "Buyers name albums like Astroworld and ask for a beat switch, which fits his songs that change halfway. The titles that rank often pair him with Don Toliver or Drake.",
    results: 1000000,
  },
  future: {
    searches: ["future type beat", "future type beat {year}", "future type beat melodic", "future type beat free for profit", "free future type beat", "free future type beat money"],
    tags: ["future type beat", "free future type beat", "future type beat {year}", "future type beat free for profit", "future melodic type beat", "future the real me type beat", "future x metro boomin type beat", "future we dont trust you type beat", "future dark type beat", "future ds2 type beat", "future x young thug type beat", "future x lil uzi vert type beat", "future x drake type beat", "future x 21 savage type beat", "southside type beat", "wheezy type beat", "zaytoven type beat", "atl jacob type beat", "future hndrxx type beat", "future i never liked you type beat", "future dirty sprite 2 type beat", "future atlanta trap type beat", "future piano type beat", "future guitar type beat", "future toxic type beat", "pluto type beat"],
    insight: "\"Melodic\" is the word buyers add most. The titles that rank often pair Future with Metro Boomin or Drake, then add \"trap type beat\" or \"hard rap beat\" after the name.",
    results: 1000000,
  },
  "ken-carson": {
    searches: ["ken carson type beat", "ken carson type beat free for profit", "ken carson type beat melodic", "ken carson type beat beat switch", "ken carson type beat {year}", "ken carson type beat sample", "free melodic ken carson type beat", "free ken carson trap type beat"],
    tags: ["ken carson type beat", "free ken carson type beat", "ken carson type beat {year}", "ken carson type beat free for profit", "ken carson xperiment type beat", "ken carson melodic type beat", "ken carson beat switch type beat", "ken carson rage type beat", "ken carson x destroy lonely type beat", "ken carson x playboi carti type beat", "f1lthy type beat", "outtatown type beat", "opium type beat", "ken carson a great chaos type beat", "ken carson more chaos type beat", "ken carson distorted type beat", "ken carson dark rage type beat", "ken carson x 2hollis type beat", "ken carson x lil uzi vert type beat", "ken carson x yeat type beat", "ken carson project x type beat", "ken carson synth type beat", "ken carson hyperpop type beat", "ken carson experimental type beat", "ken carson x homixide gang type beat", "ken carsen type beat"],
    insight: "Buyers want melodic and beat switch versions, and his album name Xperiment shows up too. Many of the titles that rank are written in lower case, like \"[free] ken carson type beat\", which fits the scene.",
    results: 447021,
  },
  "playboi-carti": {
    searches: ["playboi carti type beat", "playboi carti type beat {year}", "playboi carti type beat free for profit", "playboi carti type beat hard", "free playboi carti type beat", "free playboi carti type beat hard"],
    tags: ["playboi carti type beat", "free playboi carti type beat", "playboi carti type beat {year}", "playboi carti type beat free for profit", "playboi carti hard type beat", "playboi carti music type beat", "playboi carti rage type beat", "playboi carti whole lotta red type beat", "playboi carti x ken carson type beat", "playboi carti vamp type beat", "f1lthy type beat", "pierre bourne type beat", "ojivolta type beat", "playboi carti baby voice type beat", "playboi carti die lit type beat", "playboi carti x travis scott type beat", "playboi carti x destroy lonely type beat", "playboi carti x lil uzi vert type beat", "playboi carti x kanye west type beat", "playboi carti x the weeknd type beat", "playboi carti x future type beat", "playboi carti opium type beat", "playboi carti bouncy type beat", "playboi carti self titled type beat", "carti type beat", "playboy carti type beat", "wlr type beat"],
    insight: "\"Hard\" is the mood buyers add most. Rage searches also name him directly (\"rage type beat playboi carti\"), so a Carti beat can carry rage tags too.",
  },
  "lil-uzi-vert": {
    searches: ["lil uzi vert type beat", "lil uzi vert type beat {year}", "lil uzi vert type beat free for profit", "lil uzi vert type beat hard", "lil uzi vert type beat melodic", "lil uzi vert type beat sample", "free lil uzi vert type beat melodic", "free lil uzi type beats"],
    tags: ["lil uzi vert type beat", "free lil uzi vert type beat", "lil uzi vert type beat {year}", "lil uzi vert type beat free for profit", "lil uzi type beat", "lil uzi vert melodic type beat", "lil uzi vert hard type beat", "lil uzi vert rage type beat", "lil uzi vert eternal atake type beat", "eternal atake 2 type beat", "lil uzi vert pink tape type beat", "luv is rage 2 type beat", "lil uzi vert jersey club type beat", "lil uzi vert x playboi carti type beat", "pluto x baby pluto type beat", "lil uzi vert synth type beat", "lil uzi vert bouncy type beat", "lil uzi vert happy type beat", "lil uzi vert space type beat", "old lil uzi vert type beat", "maaly raw type beat", "tm88 type beat", "lil uzi vert x yeat type beat", "lil uzi vert x lil baby type beat", "lil uzi vert x metro boomin type beat", "lil uzi vert rock type beat", "lil uzi vert emo rap type beat", "uzi type beat"],
    insight: "Buyers split between \"hard\" and \"melodic\", and some still search 2016 and 2018 for his early sound. \"Lil Uzi\" without \"Vert\" is a real search, so tag both spellings.",
  },
  yeat: {
    searches: ["yeat type beat", "yeat type beat free for profit", "yeat type beat {year}", "yeat type beat hard", "yeat type beat tiktok", "free yeat type beat", "free yeat type beat hard"],
    tags: ["yeat type beat", "free yeat type beat", "yeat type beat {year}", "yeat type beat free for profit", "yeat hard type beat", "yeat tiktok type beat", "yeat rage type beat", "yeat bells type beat", "bnyx type beat", "yeat x bnyx type beat", "yeat adl type beat", "yeat 2093 type beat", "yeat lyfestyle type beat", "yeat x ken carson type beat", "yeat x playboi carti type beat", "yeat dangerous summer type beat", "yeat afterlyfe type beat", "yeat 2 alive type beat", "yeat up 2 me type beat", "yeat dark type beat", "yeat synth type beat", "yeat distorted 808 type beat", "yeat electronic type beat", "yeat x destroy lonely type beat", "yeat x lil uzi vert type beat", "yeat x young thug type beat", "yeat x don toliver type beat", "yeet type beat"],
    insight: "\"TikTok\" is one of the top words buyers add, so short, catchy loops do well. Rage searches name Yeat as well.",
  },
  gunna: {
    searches: ["gunna type beat", "gunna type beat {year}", "gunna type beat free for profit", "gunna type beat hard", "gunna type beat melodic", "gunna type beat classic", "free gunna type beat"],
    tags: ["gunna type beat", "free gunna type beat", "gunna type beat {year}", "gunna type beat free for profit", "gunna guitar type beat", "gunna melodic type beat", "gunna classic type beat", "turbo type beat", "gunna x turbo type beat", "gunna x wheezy type beat", "gunna x young thug type beat", "gunna x lil baby type beat", "gunna the last wun type beat", "drip harder type beat", "gunna one of wun type beat", "gunna a gift and a curse type beat", "gunna ds4ever type beat", "gunna wunna type beat", "gunna drip season type beat", "gunna acoustic guitar type beat", "gunna flute type beat", "gunna smooth type beat", "gunna bouncy type beat", "gunna afrobeat type beat", "gunna x wizkid type beat", "gunna x burna boy type beat", "gunna x future type beat", "gunna x offset type beat", "ysl type beat", "wheezy type beat", "guna type beat"],
    insight: "Next to \"hard\" and \"melodic\", buyers ask for \"classic\" Gunna, which means his earlier smooth guitar and flute sound.",
  },
  "lil-baby": {
    searches: ["lil baby type beat", "lil baby type beat {year}", "lil baby type beat hard", "lil baby type beat free for profit", "lil baby type beat sample", "lil baby type beat melodic", "free lil baby type beat hard"],
    tags: ["lil baby type beat", "free lil baby type beat", "lil baby type beat {year}", "lil baby type beat free for profit", "lil baby hard type beat", "lil baby sample type beat", "lil baby melodic type beat", "lil baby piano type beat", "lil baby pain type beat", "lil baby emotional type beat", "lil baby the leaks type beat", "lil baby wham type beat", "lil baby x gunna type beat", "lil baby x lil durk type beat", "voice of the heroes type beat", "quay global type beat", "lil baby guitar type beat", "lil baby dark type beat", "lil baby motivational type beat", "lil baby my turn type beat", "lil baby its only me type beat", "lil baby harder than ever type beat", "drip harder type beat", "lil baby x 42 dugg type beat", "lil baby x rylo rodriguez type beat", "lil baby x future type beat", "lil baby x young thug type beat", "lil baby x drake type beat", "lil baby x 21 savage type beat", "turbo type beat"],
    insight: "Buyers mostly add \"hard\", \"sample\" and \"melodic\". Searches for 2023 and 2024 still show up, so his older sound still sells.",
  },
  "21-savage": {
    searches: ["21 savage type beat", "21 savage type beat {year}", "21 savage type beat hard", "21 savage type beat sample", "free 21 savage type beat", "free drake x 21 savage type beat", "free 21 savage sample type beat"],
    tags: ["21 savage type beat", "free 21 savage type beat", "21 savage type beat {year}", "21 savage type beat free for profit", "21 savage x metro boomin type beat", "21 savage x drake type beat", "21 savage sample type beat", "21 savage hard type beat", "21 savage dark type beat", "savage mode 2 type beat", "21 savage what happened to the streets type beat", "21 savage american dream type beat", "her loss type beat", "metro boomin type beat", "21 savage piano type beat", "21 savage bells type beat", "21 savage sinister type beat", "21 savage minimal type beat", "savage mode type beat", "without warning type beat", "21 savage x offset type beat", "21 savage x future type beat", "21 savage x lil baby type beat", "21 savage x young nudy type beat", "21 savage x lil durk type beat", "southside type beat", "zaytoven type beat", "tay keith type beat", "21savage type beat"],
    insight: "Drake x 21 Savage is one of the pairings buyers search most, from their joint album. \"Sample\" and \"hard\" are the top moods.",
  },
  "nba-youngboy": {
    searches: ["nba youngboy type beat", "nba youngboy type beat {year}", "nba youngboy type beat melodic", "nba youngboy type beat pain", "nba youngboy type beat hard", "nba youngboy type beat guitar", "nba youngboy type beat sad", "free nba youngboy type beat aggressive"],
    tags: ["nba youngboy type beat", "free nba youngboy type beat", "nba youngboy type beat {year}", "nba youngboy type beat free for profit", "nba youngboy pain type beat", "nba youngboy melodic type beat", "nba youngboy sad type beat", "nba youngboy guitar type beat", "nba youngboy piano type beat", "nba youngboy aggressive type beat", "nba young boy type beat", "yb type beat", "nba youngboy x rod wave type beat", "nba youngboy slime cry type beat", "nba youngboy masa type beat", "nba youngboy x quando rondo type beat", "nba youngboy x kevin gates type beat", "nba youngboy x boosie type beat", "nba youngboy emotional type beat", "nba youngboy x lil tjay type beat", "nba youngboy x polo g type beat", "nba youngboy x juice wrld type beat", "nba youngboy richest opp type beat", "nba youngboy last slimeto type beat", "nba youngboy 38 baby type beat", "nba youngboy ai youngboy type beat", "nba youngboy decided 2 type beat", "baton rouge type beat", "youngboy never broke again type beat"],
    insight: "YoungBoy buyers search by feeling more than most: \"pain\", \"sad\", \"melodic\" and \"aggressive\" all show up, plus \"guitar\".",
  },
  "juice-wrld": {
    searches: ["juice wrld type beat", "juice wrld type beat hard", "juice wrld type beat free", "juice wrld type beat free for profit", "juice wrld type beat sad", "juice wrld type beat {year}", "free juice wrld type beat guitar", "free juice wrld type beat melodic"],
    tags: ["juice wrld type beat", "free juice wrld type beat", "juice wrld type beat {year}", "juice wrld type beat free for profit", "juice wrld sad type beat", "juice wrld guitar type beat", "juice wrld melodic type beat", "juice wrld hard type beat", "juice world type beat", "juice wrld emo type beat", "nick mira type beat", "nick mira x juice wrld type beat", "juice wrld pop punk type beat", "juice wrld x lil peep type beat", "juice wrld x xxxtentacion type beat", "juice wrld x the kid laroi type beat", "juice wrld emo trap type beat", "juice wrld rock type beat", "juice wrld freestyle type beat", "juice wrld love type beat", "juice wrld x future type beat", "juice wrld x iann dior type beat", "juice wrld x trippie redd type beat", "juice wrld goodbye and good riddance type beat", "juice wrld death race for love type beat", "juice wrld legends never die type beat", "juice wrld fighting demons type beat", "juice wrld the party never ends type beat", "999 type beat"],
    insight: "\"Sad\", \"guitar\" and \"melodic\" are the top words buyers add. The titles that rank stack genres after the name, like \"Melodic Type Beat | Guitar Type Beat\".",
    results: 1000000,
  },
  "pop-smoke": {
    searches: ["pop smoke type beat", "pop smoke type beat {year}", "pop smoke type beat drill", "pop smoke type beat free for profit", "pop smoke type beat melodic", "pop smoke type beat sample", "pop smoke type beat love", "free pop smoke fivio foreign type beat"],
    tags: ["pop smoke type beat", "free pop smoke type beat", "pop smoke type beat {year}", "pop smoke type beat free for profit", "pop smoke drill type beat", "pop smoke x fivio foreign type beat", "pop smoke choir type beat", "pop smoke melodic type beat", "pop smoke love type beat", "pop smoke sample type beat", "brooklyn drill type beat", "808melo type beat", "808melo x pop smoke type beat", "axl beats type beat", "pop smoke dark type beat", "pop smoke woo type beat", "pop smoke meet the woo type beat", "pop smoke meet the woo 2 type beat", "pop smoke shoot for the stars type beat", "pop smoke faith type beat", "pop smoke x sheff g type beat", "pop smoke x 22gz type beat", "pop smoke x lil tjay type beat", "pop smoke x 50 cent type beat", "pop smoke x sleepy hallow type beat", "pop smoke x central cee type beat", "pop smoke uk drill type beat", "fivio foreign type beat", "ny drill type beat", "popsmoke type beat"],
    insight: "Buyers add \"drill\" to his name more than anything else, and pair him with Fivio Foreign. \"Love\", for his softer side, is a top search too.",
  },
  "central-cee": {
    searches: ["central cee type beat", "central cee type beat drill", "central cee type beat {year}", "central cee type beat melodic", "central cee type beat free for profit", "central cee type beat sample", "central cee type beat hard", "free central cee type beat melodic drill"],
    tags: ["central cee type beat", "free central cee type beat", "central cee type beat {year}", "central cee type beat free for profit", "central cee melodic drill type beat", "central cee sample drill type beat", "central cee guitar drill type beat", "central cee uk drill type beat", "central cee x dave type beat", "central cee all roads lead home type beat", "central cee cant rush greatness type beat", "central cee sad drill type beat", "central cee love drill type beat", "central c type beat", "cench type beat", "central cee x lil baby type beat", "central cee x 21 savage type beat", "central cee x headie one type beat", "central cee x drake type beat", "central cee x pop smoke type beat", "central cee x fivio foreign type beat", "central cee x j hus type beat", "central cee x skepta type beat", "central cee x ice spice type beat", "central cee 23 type beat", "central cee wild west type beat", "london drill type beat", "central see type beat"],
    insight: "\"Drill\", \"melodic\" and \"sample\" lead. Free searches ask for melodic drill and sample drill, the flipped R&B and pop samples he's known for.",
  },
  "j-cole": {
    searches: ["j cole type beat", "j cole type beat {year}", "j cole type beat free for profit", "j cole type beat hard", "j cole type beat sample", "j cole type beat instrumental", "j cole type instrumental", "free j cole type beat boom bap"],
    tags: ["j cole type beat", "free j cole type beat", "j cole type beat {year}", "j cole type beat free for profit", "j cole type instrumental", "j cole soul sample type beat", "j cole boom bap type beat", "j cole the fall off type beat", "j cole jazz type beat", "j cole piano type beat", "j cole x kendrick lamar type beat", "j cole x drake type beat", "j cole storytelling type beat", "j cole the off season type beat", "j cole 2014 forest hills drive type beat", "t minus type beat", "boi1da type beat", "the alchemist type beat", "j cole kod type beat", "j cole born sinner type beat", "j cole 4 your eyez only type beat", "j cole might delete later type beat", "j cole x 21 savage type beat", "j cole x lil baby type beat", "j cole x future type beat", "j cole x bas type beat", "dreamville type beat", "j cole lofi type beat", "j cole chill type beat", "j cole old school type beat", "jcole type beat"],
    insight: "Buyers ask for \"sample\" and \"boom bap\", and many type \"j cole type instrumental\" instead of \"beat\", so put \"instrumental\" in your tags too.",
  },
  "kendrick-lamar": {
    searches: ["kendrick lamar type beat", "kendrick lamar type beat {year}", "kendrick lamar type beat free for profit", "kendrick lamar type beat hard", "kendrick lamar type beat beat switch", "kendrick lamar type beat gnx", "kendrick lamar type beat jazz", "free kendrick lamar type beat x baby keem"],
    tags: ["kendrick lamar type beat", "free kendrick lamar type beat", "kendrick lamar type beat {year}", "kendrick lamar type beat free for profit", "kendrick lamar gnx type beat", "kendrick lamar x baby keem type beat", "kendrick lamar beat switch type beat", "kendrick lamar jazz type beat", "kendrick lamar west coast type beat", "kendrick type beat", "mustard type beat", "mustard x kendrick lamar type beat", "kendrick lamar mr morale type beat", "kendrick lamar damn type beat", "kendrick lamar tpab type beat", "kendrick lamar to pimp a butterfly type beat", "kendrick lamar gkmc type beat", "kendrick lamar x sza type beat", "kendrick lamar x j cole type beat", "kendrick lamar x schoolboy q type beat", "sounwave type beat", "hit boy type beat", "kendrick lamar horns type beat", "kendrick lamar boom bap type beat", "kendrick lamar soulful type beat", "kendrick lamar dark type beat", "kendrick lamar diss type beat", "kendrick lamar section 80 type beat", "tde type beat", "kdot type beat"],
    insight: "His album GNX shows up in searches, along with \"beat switch\" and \"jazz\". Kendrick x Baby Keem is a pairing buyers search.",
  },
  nettspend: {
    searches: ["nettspend type beat", "nettspend type beat free for profit", "nettspend type beat free", "nettspend type beat sample", "nettspend type beat melodic", "nettspend type beat hard", "nettspend type beat {year}", "nettspend type beat jerk", "free nettspend type beat", "free nettspend type beat sample", "free old nettspend type beat", "free nettspend jerk type beat"],
    tags: ["nettspend type beat", "free nettspend type beat", "nettspend type beat {year}", "nettspend type beat free for profit", "nettspend sample type beat", "nettspend melodic type beat", "nettspend hard type beat", "nettspend jerk type beat", "nettspend x osamason type beat", "nettspend x xaviersobased type beat", "nettspend rage type beat", "nettspend distorted type beat", "nettspend early life crisis type beat", "nettspend virginia creeper type beat", "nettspend x che type beat", "nettspend x yhapojj type beat", "nettspend x ken carson type beat", "nettspend piano type beat", "nettspend synth type beat", "nettspend underground type beat", "ok type beat", "cxo type beat", "netspend type beat", "nettspend typebeat", "rage type beat", "jerk type beat"],
    insight: "Buyers add \"sample\", \"melodic\", \"hard\" and \"jerk\", and \"old nettspend\" is a search of its own for the earlier, softer plugg sound. The newer songs want loud, blown-out 808s under a bright synth or loose piano, and OsamaSon is the pairing buyers type most.",
  },
  osamason: {
    searches: ["osamason type beat", "osamason type beat free for profit", "osamason type beat melodic", "osamason type beat hard", "osamason type beat {year}", "osamason type beat free", "osamason type beat sample", "free osamason type beat", "free nettspend x osamason type beat"],
    tags: ["osamason type beat", "free osamason type beat", "osamason type beat {year}", "osamason type beat free for profit", "osamason melodic type beat", "osamason hard type beat", "osamason sample type beat", "osamason x nettspend type beat", "osamason x glokk40spaz type beat", "osamason rage type beat", "osamason dark rage type beat", "osamason distorted type beat", "osamason psykotic type beat", "osamason jump out type beat", "osamason flex musix type beat", "osamason x ken carson type beat", "osamason x xaviersobased type beat", "osamason x che type beat", "osamason dark plugg type beat", "osamason synth type beat", "osamason bass type beat", "osamason underground type beat", "osamason 3vil reflection type beat", "osama son type beat", "osamasson type beat", "rage type beat", "osamason x f1lthy type beat", "osamason x kankan type beat"],
    insight: "\"Melodic\", \"hard\" and \"sample\" are the words buyers add, and the album name psykotic shows up in searches too. The sound is overloaded, distorted rage with heavy bass, and Nettspend and Glokk40Spaz are the pairings buyers search.",
  },
  "ice-spice": {
    searches: ["ice spice type beat", "ice spice type beat {year}", "ice spice type beat drill", "ice spice type beat free", "ice spice type beat sample", "ice spice type beat jersey club", "free ice spice type beat", "free ice spice type beat {year}"],
    tags: ["ice spice type beat", "free ice spice type beat", "ice spice type beat {year}", "ice spice type beat free for profit", "ice spice drill type beat", "ice spice sample type beat", "ice spice jersey club type beat", "ice spice x pinkpantheress type beat", "ice spice x cash cobain type beat", "ice spice bronx drill type beat", "ice spice sample drill type beat", "ice spice y2k type beat", "ice spice bouncy type beat", "ice spice melodic drill type beat", "ice spice uk garage type beat", "ice spice club type beat", "ice spice x kyle richh type beat", "ice spice x nicki minaj type beat", "ice spice x central cee type beat", "ice spice x sdot go type beat", "riotusa type beat", "sexy drill type beat", "bronx drill type beat", "ny drill type beat", "female rap type beat", "ice spyce type beat", "icespice type beat"],
    insight: "Buyers ask for \"drill\", \"jersey club\" and \"sample\", and older years still get searched. Short, bouncy Bronx drill or jersey club loops with a hook-ready sample sell best, often paired with Cash Cobain or Kyle Richh.",
  },
  glokk40spaz: {
    searches: ["glokk40spaz type beat", "glokk40spaz type beat hard", "glokk40spaz type beat melodic", "glokk40spaz type beat sample", "glokk40spaz type beat free", "glokk40spaz type beat {year}", "glokk40spaz type beat trap", "glokk40spaz type beat dark plugg", "glokk40spaz type beat hard 808", "free glokk40spaz type beat", "free glokk40spaz pluggnb type beat"],
    tags: ["glokk40spaz type beat", "free glokk40spaz type beat", "glokk40spaz type beat {year}", "glokk40spaz type beat free for profit", "glokk40spaz hard type beat", "glokk40spaz melodic type beat", "glokk40spaz sample type beat", "glokk40spaz trap type beat", "glokk40spaz x osamason type beat", "glokk40spaz x nettspend type beat", "glokk40spaz dark plugg type beat", "glokk40spaz hard 808 type beat", "glokk40spaz rage type beat", "glokk40spaz baby whoa 2 type beat", "glokk40spaz da real oso type beat", "glokk40spaz took the biggest risk type beat", "glokk40spaz x lazer dim 700 type beat", "glokk40spaz x young nudy type beat", "glokk40spaz 3vil reflection type beat", "glokk40spaz dark type beat", "glokk40spaz evil type beat", "glokk40spaz underground type beat", "glokk40spaz atlanta type beat", "glokk40spazz type beat", "glock40spaz type beat", "dark plugg type beat", "glokk40spaz menacing type beat", "glokk40spaz 808 type beat", "glokk40spaz x babysolid type beat", "glokk40spaz slaughter house recordz type beat"],
    insight: "Buyers add \"hard\", \"melodic\", \"dark plugg\" and even \"hard 808\", and many spell the name with two z's, so tag both spellings. Dark, menacing plugg with distorted 808s fits, and OsamaSon is the pairing that shows up most.",
  },
  xaviersobased: {
    searches: ["xaviersobased type beat", "xaviersobased type beat free for profit", "xaviersobased type beat free", "xaviersobased type beat sample", "xaviersobased type beat hard", "xaviersobased type beat {year}", "xaviersobased type beat emotional", "xaviersobased type beat old", "free xaviersobased type beat", "free xaviersobased type beat jerk", "free old xaviersobased type beat", "free for profit xaviersobased type beat"],
    tags: ["xaviersobased type beat", "free xaviersobased type beat", "xaviersobased type beat {year}", "xaviersobased type beat free for profit", "xaviersobased sample type beat", "xaviersobased hard type beat", "xaviersobased emotional type beat", "xaviersobased x nettspend type beat", "xaviersobased x yhapojj type beat", "xaviersobased jerk type beat", "xaviersobased hoodtrap type beat", "xaviersobased plugg type beat", "xaviersobased keep it goin xav type beat", "xaviersobased once more type beat", "xaviersobased x osamason type beat", "xaviersobased x che type beat", "xaviersobased x 1c34 type beat", "kashpaint type beat", "evilgiane type beat", "xaviersobased bouncy type beat", "xaviersobased underground type beat", "xavier sobased type beat", "xaviersobase type beat", "jerk type beat"],
    insight: "\"Jerk\", \"emotional\", \"sample\" and \"old xaviersobased\" are what buyers add. Fast, bouncy jerk drums with a chopped sample or a dreamy synth fit, often paired with Nettspend or Yhapojj.",
  },
  fakemink: {
    searches: ["fakemink type beat", "fakemink type beat free for profit", "fakemink type beat free", "fakemink type beat sample", "free fakemink type beat", "free for profit fakemink type beat"],
    tags: ["fakemink type beat", "free fakemink type beat", "fakemink type beat {year}", "fakemink type beat free for profit", "fakemink sample type beat", "fakemink x esdeekid type beat", "fakemink x xaviersobased type beat", "fakemink jerk type beat", "fakemink hyperpop type beat", "fakemink uk underground type beat", "fakemink melodic type beat", "fakemink terrified type beat", "fakemink londons saviour type beat", "fakemink x nettspend type beat", "fakemink x rico ace type beat", "fakemink x fimiguerrero type beat", "fakemink synth type beat", "fakemink glitchy type beat", "fakemink electronic type beat", "fakemink crystal castles type beat", "fake mink type beat", "fakemnk type beat", "uk underground type beat", "jerk type beat"],
    insight: "Buyers mostly add \"free for profit\" and \"sample\", and Nettspend shows up as a pairing. Bright, sugary jerk with glossy synths and room for pitched vocals fits, next to EsDeeKid and the rest of the UK underground.",
  },
  esdeekid: {
    searches: ["esdeekid type beat", "esdeekid type beat free for profit", "esdeekid type beat free", "esdeekid type beat hard", "esdeekid type beat jerk", "free esdeekid type beat"],
    tags: ["esdeekid type beat", "free esdeekid type beat", "esdeekid type beat {year}", "esdeekid type beat free for profit", "esdeekid hard type beat", "esdeekid jerk type beat", "esdeekid x rico ace type beat", "esdeekid x fakemink type beat", "esdeekid dark type beat", "esdeekid uk underground type beat", "esdeekid cloud type beat", "esdeekid rebel type beat", "esdeekid x fimiguerrero type beat", "esdeekid x mazza l20 type beat", "wraith9 type beat", "esdeekid synth type beat", "esdeekid scouse type beat", "esdeekid liverpool type beat", "esdeekid reverb type beat", "esdee kid type beat", "esdeekidd type beat", "uk underground type beat", "esdeekid trap type beat", "esdeekid ambient type beat", "esdeekid melodic type beat", "esdeekid x sinn6r type beat", "esdeekid fast type beat", "esdeekid goth type beat"],
    insight: "Buyers add \"hard\" and \"jerk\", and many titles pair the name with Fakemink and Rico Ace. Cold, reverb-heavy synths over booming 808s with UK underground grit is the sound they want.",
  },
  pinkpantheress: {
    searches: ["pinkpantheress type beat", "pinkpantheress type beat free", "pinkpantheress type beat {year}", "pinkpantheress type beat sample", "pinkpantheress type beat sad", "pinkpantheress type beat jersey club", "pinkpantheress type beat rnb", "pinkpantheress type beat rap", "free pinkpantheress type beat"],
    tags: ["pinkpantheress type beat", "free pinkpantheress type beat", "pinkpantheress type beat {year}", "pinkpantheress type beat free for profit", "pinkpantheress uk garage type beat", "pinkpantheress jungle type beat", "pinkpantheress sample type beat", "pinkpantheress x ice spice type beat", "pinkpantheress drum and bass type beat", "pinkpantheress sad type beat", "pinkpantheress rnb type beat", "pinkpantheress jersey club type beat", "pinkpantheress x zara larsson type beat", "pinkpantheress rap type beat", "pinkpantheress dnb type beat", "pinkpantheress liquid dnb type beat", "pinkpantheress 2 step type beat", "pinkpantheress breakbeat type beat", "pinkpantheress fancy that type beat", "pinkpantheress heaven knows type beat", "pinkpantheress to hell with it type beat", "pinkpantheress y2k type beat", "pinkpantheress alt pop type beat", "pinkpantheress x nia archives type beat", "pinkpantheress x newjeans type beat", "pinkpantheress x kaytranada type beat", "mura masa type beat", "uk garage type beat", "jungle type beat", "pink pantheress type beat", "pinkpanthress type beat"],
    insight: "Buyers add \"sample\", \"sad\", \"rnb\" and \"jersey club\", and NewJeans comes up as a pairing. Short, nostalgic pop beats work best: 2-step UK garage around 130 BPM or jungle and drum and bass breaks around 170 BPM.",
  },
  che: {
    searches: ["che type beat", "che type beat free for profit", "che type beat hard", "che type beat free", "che type beat sample", "free che type beat {year}"],
    tags: ["che type beat", "free che type beat", "che type beat {year}", "che type beat free for profit", "che hard type beat", "che sample type beat", "che x prettifun type beat", "che x osamason type beat", "che rage type beat", "che glitch type beat", "che experimental type beat", "che rest in bass type beat", "che sayso says type beat", "che closed captions type beat", "che x xaviersobased type beat", "che x nettspend type beat", "che x tana type beat", "che x skaiwater type beat", "cxo type beat", "prettifun type beat", "che rapper type beat", "che bass type beat", "che dark type beat", "chee type beat", "rage type beat"],
    insight: "Buyers add \"hard\" and \"sample\", and the album name Rest In Bass shows up in searches. Glitchy, maximal rage with stuttering synths, huge bass and sudden switches fits, often paired with prettifun.",
  },
  "2hollis": {
    searches: ["2hollis type beat", "2hollis type beat free for profit", "2hollis type beat free", "2hollis type beat hard", "2hollis type beat sample", "2hollis type beat sad", "2hollis type beat edm", "free 2hollis type beat"],
    tags: ["2hollis type beat", "free 2hollis type beat", "2hollis type beat {year}", "2hollis type beat free for profit", "2hollis hard type beat", "2hollis sample type beat", "2hollis sad type beat", "2hollis edm type beat", "2hollis x ken carson type beat", "2hollis x skaiwater type beat", "2hollis electronic type beat", "2hollis hyperpop type beat", "2hollis trance type beat", "2hollis club type beat", "2hollis pirouette type beat", "2hollis star type beat", "2hollis boy type beat", "2hollis x che type beat", "2hollis x nettspend type beat", "2hollis distorted type beat", "2hollis synth type beat", "2hollis rage type beat", "2hollis experimental type beat", "ginseng type beat", "2 hollis type beat", "2holis type beat", "hyperpop type beat"],
    insight: "Buyers add \"hard\", \"sad\", \"sample\" and \"edm\", and Ken Carson comes up as a pairing. Euphoric, distorted trance and club synths over hard rap drums with big drops is the sound.",
  },
  prettifun: {
    searches: ["prettifun type beat", "prettifun type beat free", "prettifun type beat hard", "prettifun type beat sample", "prettifun type beat melodic", "free prettifun type beat", "free for profit prettifun type beat", "free che x prettifun type beat", "free prettifun + lucy bedroque type beat"],
    tags: ["prettifun type beat", "free prettifun type beat", "prettifun type beat {year}", "prettifun type beat free for profit", "prettifun hard type beat", "prettifun sample type beat", "prettifun melodic type beat", "prettifun x che type beat", "prettifun x skaiwater type beat", "prettifun rage type beat", "prettifun hyperpop type beat", "prettifun bouncy type beat", "prettifun funhouse type beat", "prettifun hi-fi type beat", "prettifun x rich amiri type beat", "prettifun x 4ersona type beat", "4ersona type beat", "prettifun synth type beat", "prettifun plugg type beat", "prettifun happy type beat", "prettifun underground type beat", "pretti fun type beat", "pretifun type beat", "rage type beat", "prettifun pluggnb type beat", "prettifun video game type beat", "prettifun x ginseng type beat", "prettifun funhouse deluxe type beat"],
    insight: "Buyers add \"hard\", \"melodic\" and \"sample\", and pairings with Che and Lucy Bedroque show up. Bright, bouncy melodic rage with colorful, video-game synths and room for sung hooks fits.",
  },
  "nine-vicious": {
    searches: ["nine vicious type beat", "nine vicious type beat sample", "nine vicious type beat {year}", "nine vicious type beat hard", "nine vicious type beat free for profit", "nine vicious type beat free", "nine vicious type beat melodic", "free nine vicious type beat", "free nine vicious type beat sample", "free nine vicious type beat hard"],
    tags: ["nine vicious type beat", "free nine vicious type beat", "nine vicious type beat {year}", "nine vicious type beat free for profit", "nine vicious sample type beat", "nine vicious hard type beat", "nine vicious melodic type beat", "nine vicious x tana type beat", "nine vicious x young thug type beat", "nine vicious emotional type beat", "nine vicious rage type beat", "nine vicious sedition type beat", "nine vicious emotions type beat", "nine vicious for nothing type beat", "nine vicious studio addict type beat", "nine vicious x ken carson type beat", "nine vicious x iayze type beat", "406ahmad type beat", "nine vicious soul sample type beat", "nine vicious underground type beat", "9 vicious type beat", "nine vicous type beat", "sample type beat", "nine vicious b4em type beat", "nine vicious mj sample type beat", "nine vicious x kanye west type beat", "nine vicious ysl type beat"],
    insight: "\"Sample\" leads every other word buyers add, next to \"hard\" and \"melodic\". An emotional chopped soul or pop sample over hard 808s is what they want, and 406ahmad tags reach the same buyers.",
  },
  tana: {
    searches: ["tana type beat", "tana type beat melodic", "tana type beat hard", "tana type beat sample", "tana type beat free", "tana type beat sad", "tana type beat rnb", "tana type beat {year}", "free tana type beat", "free tana type beat {year}", "free nine vicious x tana type beat"],
    tags: ["tana type beat", "free tana type beat", "tana type beat {year}", "tana type beat free for profit", "tana melodic type beat", "tana hard type beat", "tana sample type beat", "tana sad type beat", "tana x che type beat", "tana x nine vicious type beat", "tana rnb type beat", "tana rage type beat", "tana synth type beat", "tana gaultier type beat", "tana x kashdami type beat", "tana x yung fazo type beat", "tana x yvngxchris type beat", "tana x slump6s type beat", "babysantana type beat", "tana distorted type beat", "tana underground type beat", "tana rapper type beat", "tanna type beat", "rage type beat", "tana pluggnb type beat", "tana bouncy type beat", "tana x lil tecca type beat", "tana atlanta type beat", "tana x midwxst type beat"],
    insight: "Buyers add \"melodic\", \"hard\", \"sad\" and \"rnb\", and Nine Vicious shows up as a pairing. Bright, melodic rage with distorted synth leads and bouncy 808s that leave room for catchy hooks fits.",
  },
  "rich-amiri": {
    searches: ["rich amiri type beat", "rich amiri type beat hard", "rich amiri type beat melodic", "rich amiri type beat {year}", "rich amiri type beat free", "rich amiri type beat sample", "rich amiri type beat pluggnb", "free rich amiri type beat"],
    tags: ["rich amiri type beat", "free rich amiri type beat", "rich amiri type beat {year}", "rich amiri type beat free for profit", "rich amiri hard type beat", "rich amiri melodic type beat", "rich amiri sample type beat", "rich amiri pluggnb type beat", "rich amiri x ssgkobe type beat", "rich amiri x sofaygo type beat", "rich amiri rage type beat", "rich amiri bouncy type beat", "rich amiri guitar type beat", "rich amiri r&b type beat", "rich amiri war ready type beat", "rich amiri ghetto fabulous type beat", "rich amiri grit and grace type beat", "rich amiri x ian type beat", "rich amiri x yeat type beat", "rich amiri x ken carson type beat", "rich amiri x jaydes type beat", "rich amiri x tana type beat", "internet money type beat", "pluggnb type beat", "rich amari type beat"],
    insight: "Buyers add \"hard\", \"melodic\", \"sample\" and \"pluggnb\". Catchy, upbeat beats between pluggnb and light rage with a clear melody for sing-song hooks fit, paired with SoFaygo or Yeat.",
  },
  "homixide-gang": {
    searches: ["homixide gang type beat {year}", "homixide gang type beat", "homixide gang type beat sample", "homixide gang type beat guitar", "homixide gang type beat rage", "homixide gang type beat metal", "free homixide gang type beat"],
    tags: ["homixide gang type beat", "free homixide gang type beat", "homixide gang type beat {year}", "homixide gang type beat free for profit", "homixide gang sample type beat", "homixide gang guitar type beat", "homixide gang rage type beat", "homixide gang metal type beat", "homixide gang x ken carson type beat", "homixide gang x destroy lonely type beat", "homixide gang opium type beat", "homixide gang dark type beat", "homixide gang hard type beat", "homixide gang distorted type beat", "homixide gang homixide lifestyle 2 type beat", "homixide gang i5u5we5 type beat", "homixide gang snot or not type beat", "homixide gang x playboi carti type beat", "homixide gang x osamason type beat", "homixide gang x nettspend type beat", "hxg type beat", "homixide type beat", "f1lthy type beat", "maaly raw type beat", "pierre bourne type beat", "opium type beat", "homicide gang type beat"],
    insight: "Buyers add \"rage\", \"guitar\", \"sample\" and even \"metal\". Loud, chaotic rage with hard 808s and aggressive synths fits, and Ken Carson, Destroy Lonely and OsamaSon are the pairings to tag.",
  },
  jaydes: {
    searches: ["jaydes type beat", "jaydes type beat free for profit", "jaydes type beat pluggnb", "jaydes type beat sad", "jaydes type beat guitar", "jaydes type beat hard", "jaydes type beat rock", "jaydes type beat free", "free jaydes type beat", "free jaydes pluggnb type beat", "free jaydes guitar type beat", "free jaydes punk type beat", "free jaydes rock type beat", "free for profit jaydes type beat"],
    tags: ["jaydes type beat", "free jaydes type beat", "jaydes type beat {year}", "jaydes type beat free for profit", "jaydes pluggnb type beat", "jaydes sad type beat", "jaydes guitar type beat", "jaydes hard type beat", "jaydes x riovaz type beat", "jaydes x rich amiri type beat", "jaydes rock type beat", "jaydes jazzy plugg type beat", "jaydes punk type beat", "jaydes indie type beat", "jaydes emo type beat", "jaydes acoustic type beat", "jaydes house type beat", "jaydes ghetto cupid type beat", "jaydes count up dracula type beat", "jaydes heartpacing type beat", "jaydes x summrs type beat", "jaydes x wifiskeleton type beat", "jaydes x yung fazo type beat", "pluggnb type beat", "jazzy pluggnb type beat", "jaydez type beat"],
    insight: "Buyers split two ways: \"pluggnb\" for the soft, jazzy side, and \"guitar\", \"rock\" and \"punk\" for the newer raw sound. Both should feel moody and a little lo-fi.",
  },
  bktherula: {
    searches: ["bktherula type beat", "bktherula type beat hard", "bktherula type beat free", "bktherula type beat melodic", "bktherula type beat sample", "bktherula type beat chill", "bktherula type beat aggressive", "bktherula type beat sad", "bktherula type beat spaced out", "free bktherula type beat"],
    tags: ["bktherula type beat", "free bktherula type beat", "bktherula type beat {year}", "bktherula type beat free for profit", "bktherula hard type beat", "bktherula melodic type beat", "bktherula sample type beat", "bktherula chill type beat", "bktherula x duwap kaine type beat", "bktherula x lucki type beat", "bktherula aggressive type beat", "bktherula sad type beat", "bktherula spaced out type beat", "bktherula plugg type beat", "bktherula rage type beat", "bktherula dark plugg type beat", "bktherula ambient type beat", "bktherula experimental type beat", "bktherula spacey type beat", "bktherula n5on type beat", "bktherula lucy type beat", "bktherula lvl5 type beat", "bktherula x molly santana type beat", "bktherula x rico nasty type beat", "bktherula x destroy lonely type beat", "bktherula x denzel curry type beat", "female rap type beat", "plugg type beat", "bk the rula type beat", "bktherula atlanta type beat"],
    insight: "Buyers add \"hard\", \"melodic\", \"chill\", \"aggressive\" and \"spaced out\", which fits a sound that moves between hazy plugg and rage. Leave room to switch between singing and rapping.",
  },
  skaiwater: {
    searches: ["skaiwater type beat", "skaiwater type beat free for profit", "skaiwater type beat sample", "skaiwater type beat free", "skaiwater type beat jersey club", "skaiwater type beat hard", "free skaiwater type beat", "free skaiwater sample type beat", "free skaiwater jersey club type beat"],
    tags: ["skaiwater type beat", "free skaiwater type beat", "skaiwater type beat {year}", "skaiwater type beat free for profit", "skaiwater sample type beat", "skaiwater jersey club type beat", "skaiwater hard type beat", "skaiwater x lil uzi vert type beat", "skaiwater x ssgkobe type beat", "skaiwater bounce type beat", "skaiwater rage type beat", "skaiwater hyperpop type beat", "skaiwater experimental type beat", "skaiwater club type beat", "skaiwater dance type beat", "skaiwater melodic type beat", "skaiwater femme fatale type beat", "skaiwater gigi type beat", "skaiwater mia type beat", "skaiwater x nine vicious type beat", "skaiwater x ginseng type beat", "skaiwater x osamason type beat", "jersey club type beat", "new orleans bounce type beat", "skai water type beat", "skywater type beat"],
    insight: "Buyers add \"jersey club\", \"sample\" and \"hard\". Energetic, danceable beats with jersey club or bounce drums and a catchy synth or vocal chop fit, paired with Lil Uzi Vert or ssgkobe.",
  },
  fimiguerrero: {
    searches: ["fimiguerrero type beat", "fimiguerrero type beat jerk", "fimiguerrero type beat hard", "fimiguerrero type beat free", "fimiguerrero type beat {year}", "fimiguerrero type beat sample", "fimiguerrero type beat afro"],
    tags: ["fimiguerrero type beat", "free fimiguerrero type beat", "fimiguerrero type beat {year}", "fimiguerrero type beat free for profit", "fimiguerrero jerk type beat", "fimiguerrero hard type beat", "fimiguerrero sample type beat", "fimiguerrero afro type beat", "fimiguerrero x fakemink type beat", "fimiguerrero x esdeekid type beat", "fimiguerrero rage type beat", "fimiguerrero uk rage type beat", "fimiguerrero evil jerk type beat", "fimiguerrero underground type beat", "fimiguerrero dark type beat", "fimiguerrero bouncy type beat", "fimiguerrero lost city type beat", "fimiguerrero immigrant type beat", "fimiguerrero x lancey foux type beat", "fimiguerrero x yt type beat", "fimiguerrero x rico ace type beat", "fimiguerrero x len type beat", "fimiguerrero x xaviersobased type beat", "uk jerk type beat", "evil jerk type beat", "fimi guerrero type beat", "fimiguerero type beat"],
    insight: "Buyers add \"jerk\", \"hard\", \"sample\" and \"afro\". Dark, tense UK underground beats between jerk and rage fit, paired with Fakemink, EsDeeKid or Lancey Foux.",
  },
  "lucy-bedroque": {
    searches: ["lucy bedroque type beat", "lucy bedroque type beat free", "lucy bedroque type beat sample", "free lucy bedroque type beat", "free prettifun + lucy bedroque type beat"],
    tags: ["lucy bedroque type beat", "free lucy bedroque type beat", "lucy bedroque type beat {year}", "lucy bedroque type beat free for profit", "lucy bedroque sample type beat", "lucy bedroque x jane remover type beat", "lucy bedroque x slayr type beat", "lucy bedroque rage type beat", "lucy bedroque digicore type beat", "lucy bedroque hyperpop type beat", "lucy bedroque sigilkore type beat", "lucy bedroque distorted type beat", "lucy bedroque experimental type beat", "lucy bedroque glitch type beat", "lucy bedroque metal type beat", "lucy bedroque emo type beat", "lucy bedroque unmusique type beat", "lucy bedroque x prettifun type beat", "lucy bedroque x kuru type beat", "lucy bedroque x 2hollis type beat", "egobreak type beat", "digicore type beat", "lostrushi type beat", "lucy bedrock type beat", "lucy bedroque underground type beat"],
    insight: "Buyers add \"sample\", and prettifun shows up as a pairing. Loud, glitchy, distorted beats with blown-out 808s fit: the noisier and more experimental, the better, next to Jane Remover and 2hollis.",
  },
  ian: {
    searches: ["ian type beat", "ian type beat hard", "ian type beat melodic", "ian type beat sample", "ian type beat free", "ian type beat {year}", "ian type beat beat switch", "free ian type beat", "free lil yachty x ian type beat"],
    tags: ["ian type beat", "free ian type beat", "ian type beat {year}", "ian type beat free for profit", "ian hard type beat", "ian melodic type beat", "ian sample type beat", "ian beat switch type beat", "ian x chief keef type beat", "ian x lil yachty type beat", "ian glo type beat", "ian bell type beat", "ian piano type beat", "ian 2000s type beat", "ian trap type beat", "ian underground type beat", "ian valedictorian type beat", "ian goodbye horses type beat", "ian 2005 type beat", "ian x nino paid type beat", "ian x rich amiri type beat", "ian x lazer dim 700 type beat", "ian x zukenee type beat", "glo gang type beat"],
    insight: "Buyers add \"hard\", \"melodic\", \"sample\" and \"beat switch\", and Lil Yachty shows up as a pairing. Glo-style beats with bells or simple piano and a bouncy, 2000s feel fit, next to Chief Keef.",
  },
  "jordan-adetunji": {
    searches: ["jordan adetunji type beat", "jordan adetunji type beat free for profit", "jordan adetunji type beat {year}", "jordan adetunji type beat rnb", "jordan adetunji type beat free", "jordan adetunji type beat drill", "jordan adetunji type beat sample"],
    tags: ["jordan adetunji type beat", "free jordan adetunji type beat", "jordan adetunji type beat {year}", "jordan adetunji type beat free for profit", "jordan adetunji rnb type beat", "jordan adetunji drill type beat", "jordan adetunji sample type beat", "jordan adetunji x cash cobain type beat", "jordan adetunji x partynextdoor type beat", "jordan adetunji jersey club type beat", "jordan adetunji sexy drill type beat", "jordan adetunji r&b type beat", "jordan adetunji melodic type beat", "jordan adetunji a jaguars dream type beat", "jordan adetunji x don toliver type beat", "jordan adetunji x bryson tiller type beat", "jordan adetunji x wolfacejoeyy type beat", "jordan adetunji x kehlani type beat", "sexy drill type beat", "jersey club type beat", "r&b jersey club type beat", "jordan adetunji kehlani type beat", "jordan adetunji alt rnb type beat", "jordan adetunji bouncy type beat"],
    insight: "Buyers add \"rnb\", \"drill\" and \"sample\", and the Kehlani hit shows up in searches. R&B-sampled jersey club or sexy drill beats with a smooth melody fit, paired with Cash Cobain or PartyNextDoor.",
  },
  "jane-remover": {
    searches: ["jane remover type beat", "jane remover type beat free", "jane remover type beat hard", "jane remover type beat guitar", "jane remover type beat indie rock", "jane remover type beat sad", "jane remover type beat shoegaze", "jane remover type beat edm", "free jane remover type beat"],
    tags: ["jane remover type beat", "free jane remover type beat", "jane remover type beat {year}", "jane remover type beat free for profit", "jane remover hard type beat", "jane remover guitar type beat", "jane remover indie rock type beat", "jane remover sad type beat", "jane remover x lucy bedroque type beat", "jane remover x 2hollis type beat", "jane remover shoegaze type beat", "jane remover edm type beat", "jane remover hyperpop type beat", "jane remover digicore type beat", "jane remover rage type beat", "jane remover distorted type beat", "jane remover glitch type beat", "jane remover techno type beat", "jane remover emotional type beat", "jane remover revengeseekerz type beat", "jane remover frailty type beat", "jane remover census designated type beat", "jane remover x kuru type beat", "jane remover x slayr type beat", "jane remover x ginseng type beat", "dltzk type beat", "hyperpop type beat", "digicore type beat", "jane remover breakcore type beat", "jane remover underground type beat", "jane remove type beat"],
    insight: "Buyers add \"guitar\", \"indie rock\", \"shoegaze\", \"sad\" and \"edm\", so the sound runs from glitchy hyperpop to loud, emotional guitar. Lucy Bedroque and 2hollis are the pairings to tag.",
  },
  "lazer-dim-700": {
    searches: ["lazer dim 700 type beat", "lazer dim 700 type beat 808", "lazer dim 700 type beat hard", "lazer dim 700 type beat sample", "lazer dim 700 type beat {year}", "lazer dim 700 type beat jerk", "lazer dim 700 type beat free", "lazer dim 700 type beat plug", "free lazer dim 700 type beat {year}", "free lazer dim 700 type beat"],
    tags: ["lazer dim 700 type beat", "free lazer dim 700 type beat", "lazer dim 700 type beat {year}", "lazer dim 700 type beat free for profit", "lazer dim 700 808 type beat", "lazer dim 700 hard type beat", "lazer dim 700 sample type beat", "lazer dim 700 jerk type beat", "lazer dim 700 x bktherula type beat", "lazer dim 700 x glokk40spaz type beat", "lazer dim 700 plug type beat", "lazer dim 700 dark plugg type beat", "lazer dim 700 hoodtrap type beat", "lazer dim 700 pluggnb type beat", "lazer dim 700 ld7 type beat", "lazer dim 700 keepin it cloudy type beat", "lazer dim 700 injoy type beat", "lazer dim 700 x young nudy type beat", "lazer dim 700 x plaqueboymax type beat", "lazer dim 700 x yhapojj type beat", "lazer dim 700 chaotic type beat", "lazer dim type beat", "lazerdim700 type beat", "dark plugg type beat", "lazer dim 700 rage type beat", "lazer dim 700 underground type beat", "lazer dim 700 sins aloud type beat", "lazer dim 700 atlanta type beat"],
    insight: "Buyers add \"808\", \"hard\", \"jerk\" and \"plug\", and Glokk40Spaz is the pairing that shows up. Rough, chaotic beats with distorted 808s and rumbling bass, from dark plugg to jerk, fit.",
  },
  "1oneam": {
    searches: ["1oneam type beat", "1oneam type beat free for profit", "1oneam type beat free", "1oneam type beat sample", "1oneam type beat hard", "1oneam type beat melodic", "1oneam type beat ambient", "free 1oneam type beat"],
    tags: ["1oneam type beat", "free 1oneam type beat", "1oneam type beat {year}", "1oneam type beat free for profit", "1oneam sample type beat", "1oneam hard type beat", "1oneam melodic type beat", "1oneam ambient type beat", "1oneam x smokingskul type beat", "1oneam x okaymar type beat", "1oneam pluggnb type beat", "1oneam plugg type beat", "1oneam dark plugg type beat", "1oneam sin ever after type beat", "1oneam one life type beat", "1oneam x yhapojj type beat", "1oneam x summrs type beat", "1oneam dreamy type beat", "1oneam ethereal type beat", "1oneam underground type beat", "1oneam rnb type beat", "1 oneam type beat", "1onea type beat", "pluggnb type beat", "1oneam sin plus type beat", "1oneam one death type beat", "1oneam woozy type beat", "1oneam x tdf type beat", "1oneam smooth type beat", "1oneam x pierre bourne type beat", "1oneam chill type beat", "dark plugg type beat"],
    insight: "Buyers add \"melodic\", \"ambient\", \"hard\" and \"sample\". Woozy, layered pluggnb that drifts from dreamy to dark fits, with room for melodic flows.",
  },
  yhapojj: {
    searches: ["yhapojj type beat", "yhapojj type beat emotional", "yhapojj type beat sample", "yhapojj type beat jerk", "yhapojj type beat {year}", "yhapojj type beat free", "yhapojj type beat hard", "yhapojj type beat ambient", "yhapojj type beat melodic", "free yhapojj type beat"],
    tags: ["yhapojj type beat", "free yhapojj type beat", "yhapojj type beat {year}", "yhapojj type beat free for profit", "yhapojj emotional type beat", "yhapojj sample type beat", "yhapojj jerk type beat", "yhapojj hard type beat", "yhapojj x xaviersobased type beat", "yhapojj x nettspend type beat", "yhapojj ambient type beat", "yhapojj melodic type beat", "yhapojj piano type beat", "yhapojj a new genre type beat", "yhapojj no ceiling type beat", "yhapojj x ilovemakonnen type beat", "yhapojj x lazer dim 700 type beat", "yhaposobased type beat", "yhapojj dark type beat", "yhapojj angelic type beat", "yhapojj underground type beat", "yhapo jj type beat", "yhapoj type beat", "jerk type beat", "yhapojj cloud type beat", "yhapojj sad type beat", "yhapojj before tly type beat", "yhapojj autotune type beat", "yhapojj x lil tony type beat", "yhapojj trap type beat", "cloud rap type beat"],
    insight: "Buyers add \"emotional\", \"ambient\", \"jerk\" and \"melodic\". Ghostly, piano-led beats with an airy feel and room for offbeat auto-tune fit, paired with xaviersobased or Nettspend.",
  },
  // No YouTube suggestions for "snow strippers type beat" yet (checked 2026-12-08), so no searches
  // and the page stays out of search; the tags lean on the sound and the pairings fans use.
  "snow-strippers": {
    searches: [],
    tags: ["snow strippers type beat", "free snow strippers type beat", "snow strippers type beat {year}", "snow strippers type beat free for profit", "snow strippers electroclash type beat", "snow strippers witch house type beat", "snow strippers synth type beat", "snow strippers x 2hollis type beat", "snow strippers x fakemink type beat", "snow strippers x lil uzi vert type beat", "snow strippers x crystal castles type beat", "snow strippers dark type beat", "snow strippers hyperpop type beat", "snow strippers electronic type beat", "snow strippers rave type beat", "snow strippers club type beat", "snow strippers dreamy type beat", "snow strippers x frost children type beat", "snow strippers night killaz type beat", "snow stripper type beat", "electroclash type beat", "witch house type beat"],
    insight: "Dark, hazy electroclash or witch house with steady club kicks, buzzy synths and room for washed-out vocals fits, paired with 2hollis, fakemink or Crystal Castles.",
  },
  trap: {
    searches: ["trap type beat", "trap type beat {year}", "trap type beat free for profit", "free trap type beat", "free trap type beat instrumental", "free trap type beat no copyright"],
    tags: ["trap type beat", "free trap type beat", "trap type beat {year}", "trap type beat free for profit", "atlanta trap type beat", "dark trap type beat", "melodic trap type beat", "metro boomin type beat", "future x metro boomin type beat", "21 savage x metro boomin type beat", "southside type beat", "808 mafia type beat", "wheezy type beat", "zaytoven type beat", "tay keith type beat", "lex luger type beat", "memphis trap type beat", "piano trap type beat", "trap type beat with bells", "trap type beat hard 808", "trap type beat with hook", "future type beat", "21 savage type beat", "young thug type beat", "lil baby type beat", "gunna type beat", "travis scott type beat", "gucci mane type beat", "young dolph type beat", "migos type beat", "plugg type beat"],
    insight: "Plain trap searches lean on \"free\", \"free for profit\" and \"no copyright\". The word is so broad that an artist name in your title does more for a trap beat than the genre alone.",
  },
  drill: {
    searches: ["drill type beat", "drill type beat sample", "drill type beat nyc", "drill type beat chicago", "drill type beat uk", "drill type beat {year}", "drill type beat fast", "free drill type beat with hook"],
    tags: ["drill type beat", "free drill type beat", "drill type beat {year}", "drill type beat free for profit", "uk drill type beat", "ny drill type beat", "chicago drill type beat", "sample drill type beat", "brooklyn drill type beat", "jersey drill type beat", "bronx drill type beat", "melodic drill type beat", "drill type beat sliding 808", "drill type beat with hook", "pop smoke type beat", "central cee type beat", "kay flock type beat", "sheff g type beat", "ice spice type beat", "b lovee type beat", "headie one type beat", "digga d type beat", "chief keef type beat", "king von type beat", "onefour type beat", "808melo type beat", "axl beats type beat", "m1onthebeat type beat", "cash cobain type beat", "young chop type beat", "sexy drill type beat", "soul drill type beat", "dark drill type beat"],
    insight: "Drill buyers say which city they want: NYC, Chicago or UK. \"Sample\" is the top word they add, and some want a beat \"with hook\".",
  },
  rage: {
    searches: ["rage type beat", "rage type beat free for profit", "rage type beat hard", "rage type beat ken carson", "rage type beat playboi carti", "rage type beat yeat", "rage type beat trippie redd", "free melodic rage type beat"],
    tags: ["rage type beat", "free rage type beat", "rage type beat {year}", "rage type beat free for profit", "rage type beat ken carson", "rage type beat playboi carti", "rage type beat yeat", "rage type beat trippie redd", "melodic rage type beat", "hard rage type beat", "opium type beat", "f1lthy type beat", "pierre bourne type beat", "ken carson x destroy lonely type beat", "playboi carti x ken carson type beat", "yeat x ken carson type beat", "destroy lonely type beat", "ambient rage type beat", "dark rage type beat", "underground rage type beat", "rage type beat synth", "rage type beat distorted 808", "yeat type beat bells", "osamason type beat", "nettspend type beat", "homixide gang type beat", "sofaygo type beat", "lancey foux type beat", "lil uzi vert rage type beat", "jerk type beat"],
    insight: "Rage searches name artists directly: Ken Carson, Playboi Carti, Yeat and Trippie Redd. Moods like melodic, dark and ambient show up after them.",
  },
  "boom-bap": {
    searches: ["boom bap type beat", "boom bap type beat free for profit", "boom bap type beat 90s", "boom bap type beat jazz", "boom bap type beat old school", "boom bap type beat hard", "boom bap type beat sample", "free boom bap type beat with hook"],
    tags: ["boom bap type beat", "free boom bap type beat", "boom bap type beat {year}", "boom bap type beat free for profit", "90s boom bap type beat", "old school boom bap type beat", "jazzy boom bap type beat", "boom bap type beat 90 bpm", "east coast boom bap type beat", "ny boom bap type beat", "dj premier type beat", "pete rock type beat", "j dilla type beat", "madlib type beat", "the alchemist type beat", "griselda type beat", "westside gunn type beat", "conway the machine type beat", "benny the butcher type beat", "joey badass type beat", "j cole boom bap type beat", "nas type beat", "mf doom type beat", "wu tang type beat", "mobb deep type beat", "gang starr type beat", "big l type beat", "boom bap type beat with hook", "boom bap type beat with scratches", "sample boom bap type beat", "dark boom bap type beat", "lofi boom bap type beat", "underground boom bap type beat"],
    insight: "Buyers want the 90s, old school sound, often with jazz or samples. \"90 bpm\" is a real search, so a BPM in your title helps.",
  },
};

// The searches for a tag set with the year filled in, or [] when we have none.
export const searchesFor = (slug, year) =>
  ((SEARCH_DATA[slug] && SEARCH_DATA[slug].searches) || []).map((s) => withYear(s, year));

// Other indexed tag sets to link from a tag set page, capped so a page doesn't list every artist.
// Sets that share a style come first; the rest start right after this one in the list,
// so every page gets links from some of its neighbours.
export const moreTagSets = (slug, limit = 24) => {
  const set = TAG_SETS[slug];
  if (!set) return [];
  const skip = new Set([slug, ...(set.related || [])]);
  const mine = new Set((set.styles || []).map((s) => s.toLowerCase()));
  const keys = TAG_SET_SLUGS.filter((s) => TAG_SETS[s].kind === set.kind && isIndexedTagSet(s));
  const at = keys.indexOf(slug);
  return keys
    .map((s, i) => ({
      s,
      shared: (TAG_SETS[s].styles || []).filter((st) => mine.has(st.toLowerCase())).length,
      order: (i - at + keys.length) % keys.length,
    }))
    .filter(({ s }) => !skip.has(s))
    .sort((a, b) => b.shared - a.shared || a.order - b.order)
    .slice(0, limit)
    .map(({ s }) => [s, TAG_SETS[s]]);
};

// Artists grouped by first letter for the type beat tags hub: [["A", [[slug, name], ...]], ...].
// A name is filed under its first letter or digit ("$uicideboy$" under U); digits go under "#".
const sortName = (name) => name.replace(/^[^a-z0-9]+/i, "");
export const artistsByLetter = () => {
  const groups = {};
  Object.entries(ARTISTS)
    .map(([slug, a]) => [slug, a.name])
    .sort((x, y) => sortName(x[1]).localeCompare(sortName(y[1]), "en", { sensitivity: "base" }))
    .forEach(([slug, name]) => {
      const first = sortName(name).charAt(0).toUpperCase() || "#";
      const key = /[A-Z]/.test(first) ? first : "#";
      (groups[key] = groups[key] || []).push([slug, name]);
    });
  return Object.keys(groups)
    .sort((x, y) => (x === "#" ? -1 : y === "#" ? 1 : x.localeCompare(y)))
    .map((k) => [k, groups[k]]);
};

// YouTube counts the characters of every tag, a comma between tags, and two quote marks
// around any tag with a space in it, against a 500-character limit.
export const youtubeTagChars = (tags) =>
  tags.reduce((sum, t) => sum + t.length + (t.includes(" ") ? 2 : 0), 0) + Math.max(0, tags.length - 1);

const TAG_LIMIT = 470;

const fitTags = (candidates) => {
  const out = [];
  candidates.forEach((raw) => {
    const t = raw.toLowerCase().replace(/\s+/g, " ").trim();
    if (!t || out.includes(t)) return;
    if (youtubeTagChars([...out, t]) > TAG_LIMIT) return;
    out.push(t);
  });
  return out;
};

// Hand-picked tags for an indexed tag set ("tags" in SEARCH_DATA), with the year filled in.
const curatedTags = (slug, year) => ((SEARCH_DATA[slug] && SEARCH_DATA[slug].tags) || []).map((t) => withYear(t, year));

// A starting tag set for a type beat page. Indexed sets use their researched tags; every
// other set is built from the artist's name, spellings, styles and close artists. The live
// generator goes further with today's search data.
export const tagsFor = (slug, year) => {
  const set = TAG_SETS[slug];
  if (!set) return [];
  const n = set.name.toLowerCase();
  const curated = curatedTags(slug, year);
  const songs = songTagsFor(slug).slice(0, SONG_TAGS_IN_SET);
  // The artist's own core tags first (name, free, year), then their top songs, then the rest.
  if (curated.length) return fitTags([`${n} type beat`, ...curated.slice(0, 4), ...songs, ...curated.slice(4)]);
  const rel = (set.related || []).map((r) => (ARTISTS[r] ? ARTISTS[r].name.toLowerCase() : "")).filter(Boolean);
  // What buyers actually search comes first; "no tags" and "no copyright" describe the audio,
  // not the beat, so they stay out of the tag box.
  const searched = searchesFor(slug, year).filter((q) => !/\bno (tags|copyright)\b/.test(q));
  if (set.kind === "artist") {
    return fitTags([
      `${n} type beat`,
      ...searched.slice(0, 3),
      ...songs,
      ...searched.slice(3),
      `${n} type beat ${year}`,
      `free ${n} type beat`,
      `${n} type beat free`,
      `${n} instrumental`,
      ...set.aliases.map((a) => `${a} type beat`),
      `${n} type instrumental`,
      `${n} x ${rel[0]} type beat`,
      ...set.styles.map((s) => `${n} ${s} type beat`),
      ...set.styles.map((s) => `${s} type beat`),
      `${n} beat`,
      ...rel.slice(0, 3).map((r) => `${r} type beat`),
      `free type beat ${year}`,
      `type beat ${year}`,
      `${n} x ${rel[1]} type beat`,
      ...set.styles.map((s) => `free ${s} type beat`),
    ]);
  }
  return fitTags([
    `${n} type beat`,
    ...searched,
    `${n} type beat ${year}`,
    `free ${n} type beat`,
    `${n} beat`,
    `${n} instrumental`,
    `${n} beats`,
    `hard ${n} beat`,
    `dark ${n} type beat`,
    ...rel.slice(0, 3).map((r) => `${r} ${n} type beat`),
    ...rel.slice(0, 3).map((r) => `${r} type beat`),
    `free type beat ${year}`,
    `type beat ${year}`,
    `${n} type beat free for profit`,
    `melodic ${n} type beat`,
  ]);
};

// Researched tags and top songs that didn't fit in the 500-character set: swaps for a beat
// that leans another way. Empty for sets with neither.
export const moreTagsFor = (slug, year) => {
  const used = new Set(tagsFor(slug, year));
  const out = [];
  [...curatedTags(slug, year), ...songTagsFor(slug)].forEach((raw) => {
    const t = raw.toLowerCase().replace(/\s+/g, " ").trim();
    if (t && !used.has(t) && !out.includes(t)) out.push(t);
  });
  return out;
};

export const tagSetPage = (slug) => {
  const set = TAG_SETS[slug];
  if (!set) return null;
  const n = set.name;
  const artist = set.kind === "artist";
  const query = `${n.toLowerCase()} type beat`;
  const data = SEARCH_DATA[slug] || null;
  const style = (set.styles && set.styles[0]) || (artist ? "trap" : n.toLowerCase());
  const styleName = style.replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\bR&b\b/, "R&B");
  const faqExtra = [];
  if (data) {
    const asked = data.searches
      .filter((q) => q !== query && q.startsWith(query))
      .map((q) => q.slice(query.length).trim())
      .filter(Boolean)
      .slice(0, 5);
    if (asked.length) {
      faqExtra.push([
        `What do buyers add when they search "${query}"?`,
        `YouTube's suggestions for "${query}" add ${asked.map((w) => `"${w}"`).join(", ")}. ${data.insight}`,
      ]);
    }
    if (data.results) {
      faqExtra.push([
        `How many ${query}s are on YouTube?`,
        data.results >= 1000000
          ? `More than a million videos come up for "${query}", so your title, thumbnail and first tags have to be specific. Add a mood or a second artist that fits the beat.`
          : `About ${(Math.round(data.results / 1000) * 1000).toLocaleString("en-US")} videos come up for "${query}". It's a busy search, so a mood or a second artist in your title helps you stand out.`,
      ]);
    }
  }
  return {
    slug,
    kind: set.kind,
    indexed: isIndexedTagSet(slug),
    insight: data ? data.insight : "",
    searchedOn: data ? postDate(SEARCH_DATA_CHECKED) : "",
    titleExample: artist
      ? `[FREE] ${n} Type Beat {year} - "Your Title" | ${styleName} Type Beat`
      : `[FREE] ${(ARTISTS[(set.related || [])[0]] || { name: "Hard" }).name} Type Beat {year} - "Your Title" | ${n} Type Beat`,
    name: n,
    query,
    path: tagSetPath(slug),
    title: `${n} Type Beat Tags ({year}): copy-paste YouTube tags | SendMyBeat`,
    description: `Free YouTube tags for ${artist ? `${n} type beats` : `${n.toLowerCase()} type beats`}, ready to copy and paste and sized for the 500-character limit. Or generate a fresh set from live YouTube searches.`,
    h1: `${n} type beat tags`,
    lede: `Copy these tags into YouTube Studio for your next ${query}. They're sized for YouTube's 500-character tag limit. For tags pulled from today's YouTube searches for your exact beat, run the free generator.`,
    sound: set.sound,
    bpm: set.bpm,
    howTo: `Paste them into the Tags box in YouTube Studio. Keep the ${artist ? "artist" : "style"} tags, then swap a few for what makes your beat different, like the mood, the key or a second artist it sounds like. Put "${n} type beat" in your title too, since the title counts more than tags.`,
    related: (set.related || []).filter((r) => TAG_SETS[r]),
    faq: [
      ...faqExtra,
      [
        `How many tags should a ${query} have?`,
        `Use the 500 characters YouTube gives you, but only with tags that fit the beat. A ${query} usually needs the artist with "type beat" and the year, ${artist ? "the spellings buyers use, " : ""}the style, and two or three close ${artist ? "artists" : "artists who use the sound"}.`,
      ],
      [
        `What should a ${query} sound like?`,
        `${set.sound} Tempo is ${set.bpm}. Tag the sound you actually made: if your beat leans another way, tag that style too.`,
      ],
      [
        "Can I use these tags on every upload?",
        "Use them as a starting point, then change a few for each beat: the key, the mood, a second artist. Uploading many videos with the exact same tags makes them compete with each other.",
      ],
    ],
  };
};

// ---- Trending type beats ------------------------------------------------------------
// /trending-type-beats ranks artists by how strongly YouTube's search suggestions push
// "<artist> type beat" (GET /api/seo/trending). The ranking loads in the browser, so this
// copy, the FAQ and the popular artist links are what the prerendered page carries.
// "score" is a relative 0-100 signal, never a search count: keep the copy saying so.
export const TRENDING_PAGE = {
  path: "/trending-type-beats",
  nav: "Trending type beats",
  title: "Trending Type Beats This Week: Most In-Demand Artists | SendMyBeat",
  description:
    "Which artists' type beats are most in demand on YouTube this week, ranked from YouTube search suggestions and refreshed twice a day. Free tags for every artist.",
  h1: "Trending type beats this week",
  lede: 'Which artists buyers are looking for right now, ranked by how strongly YouTube suggests "[artist] type beat" as people type. Refreshed twice a day, with a free tag set for every artist on the list.',
  how: [
    [
      "How the ranking works",
      'Twice a day SendMyBeat looks at YouTube\'s search suggestions for "[artist] type beat" across 150 artists. An artist ranks higher when YouTube suggests their type beat search sooner and higher up while it\'s being typed, and when it suggests more longer searches under it.',
    ],
    [
      "What the demand score means",
      "Each artist gets a demand score from 0 to 100. It compares artists with each other; it isn't a count of searches or views, and YouTube doesn't publish those. Treat it as a guide to which type beats buyers are looking for, then check the artist's searches before you make the beat.",
    ],
    [
      "How to use it",
      "Pick an artist your style fits, open their tag page for a ready-made set, or run the free tag generator for tags from today's searches. A rising artist is a good bet for your next upload, as long as the beat really sounds like them.",
    ],
  ],
  faq: [
    [
      "How often is the trending list updated?",
      "Twice a day. The suggestion data behind it is never more than a few days old.",
    ],
    [
      "Is the demand score the number of searches?",
      "No. It's a relative score from 0 to 100 based on how YouTube's search suggestions treat \"[artist] type beat\". It shows which artists buyers look for more than others, not how many people searched.",
    ],
    [
      "What does \"vs last week\" mean?",
      "Once there's a list from about a week earlier, each artist shows how many points their score moved since then, and the list ranks artists by how much they rose. In the first week the list is ranked by demand alone.",
    ],
    [
      "Why isn't my favourite artist on the list?",
      "The list follows the 150 artists that have tag pages on SendMyBeat and shows the top 30. An artist can also be missing for a refresh when YouTube's suggestion data for them isn't in yet.",
    ],
    [
      "Should I only make beats for trending artists?",
      "No. Trending artists bring more buyers but also more producers. Make beats that sound like the artist you tag, and use the list to pick between artists your style already fits.",
    ],
  ],
};

// The artists the trending page links to before (or without) live data: the indexed artist
// pages, which are the most-searched artists.
export const trendingFallbackArtists = (limit = 20) =>
  FEATURED_TAG_SETS.filter((slug) => ARTISTS[slug])
    .slice(0, limit)
    .map((slug) => [slug, ARTISTS[slug].name]);

// ---- Producer blog ------------------------------------------------------------------
// /blog lists the posts; each post renders with the guide template (pages/TypeBeatSeoPage.js),
// so a post has the same fields as a guide plus "date" (YYYY-MM-DD) and "summary" for the
// list. "tagSet" shows that artist's ready-made tag set on the post.
export const BLOG = {
  path: "/blog",
  title: "Producer Blog: YouTube Tips for Type Beat Producers | SendMyBeat",
  description:
    "Practical guides for type beat producers on YouTube: growing a channel, titling beats, choosing tags that buyers search, and getting every upload right.",
  h1: "The SendMyBeat producer blog",
  lede: "Short, practical guides for producers who sell or share type beats on YouTube: how to title, tag and describe a beat, and how to grow the channel around it.",
};

export const BLOG_POSTS = {
  "/blog/grow-a-type-beat-channel": {
    date: "2026-11-26",
    title: "How to Grow a Type Beat Channel on YouTube | SendMyBeat Blog",
    description:
      "A practical plan to grow a type beat channel on YouTube: steady uploads, clear titles, tags from real searches, thumbnails, descriptions, Shorts and analytics.",
    h1: "How to grow a type beat channel on YouTube",
    summary: "Steady uploads, a title format buyers recognise, tags from real searches, and the habits that keep a channel moving.",
    lede: "There's no trick that grows a type beat channel overnight. What works is doing the basics on every upload, for months: beats people search for, packaged so buyers can find them and buy them. Here's the checklist.",
    sections: [
      [
        "Upload on a schedule you can keep",
        "Pick a pace you can hold, whether that's one beat a day or two a week, and stick to it. A steady channel gives YouTube and returning viewers a reason to come back, and gives you more uploads to learn from. A backlog of finished beats helps you keep the schedule through busy weeks.",
      ],
      [
        "Title every beat the same way",
        'Buyers search the artist\'s name with "type beat", so lead with exactly that: [Artist] Type Beat - "Beat Name". Add the year or the style after it if there\'s room. Using one format on every upload makes your channel easy to scan and keeps the search words at the front, where they show even when the title gets cut off.',
      ],
      [
        "Tag from what buyers actually search",
        "Build tags from real searches for your artist: the artist plus \"type beat\", the year, \"free\" if the beat is free, the style and a couple of close artists your beat really sounds like. Stay inside YouTube's 500 characters and change a few tags for each beat so your uploads don't all compete for the same searches.",
      ],
      [
        "Thumbnails and descriptions that sell",
        "Use cover art that still reads as a small thumbnail on a phone: one clear image, strong contrast, little or no small text. In the description, put what a buyer needs near the top: where to buy or lease the beat, how to contact you, the BPM and key, and how to credit you if the beat is free for non-profit use.",
      ],
      [
        "Use Shorts and work with others",
        "A 9:16 clip of the best part of a beat can reach people who would never search for it, and point them to the full upload. Collaborating helps too: co-produce with other producers, send beats to artists, and share each other's uploads so each channel reaches the other's audience.",
      ],
      [
        "Check your analytics, then adjust",
        "Every few weeks, look at which uploads did better than your usual and what they have in common: the artist, the style, the title or the thumbnail. Make more of what works, and retitle or retag the uploads that stalled instead of deleting them.",
      ],
    ],
    related: [
      {
        heading: "Tools for each step",
        body: "Free tools for titles, tags, descriptions and hashtags, and the type beat video maker for your next upload.",
        links: [
          ["/type-beat-title-generator", "Type beat title generator"],
          ["/free-tag-generator", "Free tag generator"],
          ["/type-beat-tags", "Type beat tags by artist"],
          ["/beat-description-generator", "Beat description generator"],
          ["/youtube-hashtag-generator", "YouTube hashtag generator"],
          ["/type-beat-video-maker", "Type beat video maker"],
          ["/upload-mp3-to-youtube", "Free MP3 to YouTube uploader"],
        ],
      },
    ],
    cta: {
      heading: "Do the basics on every upload, faster",
      body: "SendMyBeat gives you scored tags, titles and a description from one search, turns your beat into a video with a visualizer, and uploads it to your channel. Sign up free for 5 generations a day and 3 Upload Studio videos, no card needed.",
      links: [
        ["/?signup=1", "Sign up free"],
        ["/free-tag-generator", "Try the free tag generator"],
      ],
    },
    faq: [
      [
        "How often should I upload type beats?",
        "As often as you can keep up for months, not weeks. A steady pace you can hold beats a burst of uploads followed by silence.",
      ],
      [
        "What's the best title format for a type beat?",
        'Lead with the artist and "type beat", then the beat name in quotes: [Artist] Type Beat - "Beat Name". Add the year or style after it if there\'s room.',
      ],
      [
        "Should I post type beats as Shorts?",
        "Shorts are a good way to show the best part of a beat to people who aren't searching for it. Treat them as a way to point viewers to the full upload, not a replacement for it.",
      ],
      [
        "What should go in a type beat description?",
        "Where to buy or lease the beat, how to contact you, the BPM and key, and your credit terms if the beat is free to use. Put the purchase link near the top.",
      ],
    ],
  },
  "/blog/best-youtube-tags-for-drake-type-beat": {
    date: "2026-11-26",
    title: "Best YouTube Tags for a Drake Type Beat ({year}) | SendMyBeat Blog",
    description:
      "A copy-paste tag set for a Drake type beat, plus how to choose and order the tags and fit them in YouTube's 500-character tag limit.",
    h1: "Best YouTube tags for a Drake type beat",
    summary: "A ready tag set for Drake type beats, and how to pick, order and trim tags to fit YouTube's 500 characters.",
    lede: "Lots of producers upload Drake type beats, so tags that match how buyers actually search make a difference. Below is a starting set you can copy, then how to adjust it for your beat.",
    tagSet: "drake",
    sections: [
      [
        "Start with the main search",
        'The searches buyers type first are "drake type beat", the same with the year, and "free drake type beat" if your beat is free. Add "drake instrumental" and the nickname spelling "drizzy type beat". These go at the top of your list.',
      ],
      [
        "Add Drake's sound, then close artists",
        "Next, the style your beat actually has, like R&B or melodic trap, both with Drake's name and on its own. Then one or two artists your beat genuinely sounds like, such as Future, 21 Savage or The Weeknd, alone or as \"drake x future type beat\". Leave out artists your beat doesn't sound like: they bring viewers who leave.",
      ],
      [
        "Order the tags from most to least important",
        "Put your main artist tags first, then the style tags, then the close artists, then broad tags like \"type beat\" with the year. When you need to trim, cut from the bottom, so the searches that matter most always stay in the set.",
      ],
      [
        "Fit the 500-character limit",
        'YouTube allows 500 characters of tags. It counts every character, the commas between tags, and two extra for the quote marks around a tag with a space in it, so "drake type beat" costs 17, not 15. The set above leaves a little room for one or two tags of your own.',
      ],
      [
        "Change a few tags for every beat",
        "Use the set as a base, then swap a few tags for what makes each beat different: the mood, a second artist, the style. Uploading many beats with identical tags makes them compete with each other. Keep the title in step too: Drake Type Beat - \"Name\" belongs at the front of the title, since the title counts more than tags.",
      ],
    ],
    related: [
      {
        heading: "Tags for Drake and close artists",
        body: "Ready-made sets to copy, each sized for the 500-character limit.",
        links: [
          [tagSetPath("drake"), "Drake type beat tags"],
          ...ARTISTS.drake.related.filter(isIndexedTagSet).map((s) => [tagSetPath(s), `${ARTISTS[s].name} type beat tags`]),
          [TAG_HUB_PATH, "All type beat tags"],
        ],
      },
      {
        heading: "Check and refresh your tags",
        body: "Count your own list the way YouTube does, or pull a fresh set from today's searches.",
        links: [
          ["/youtube-tag-counter", "YouTube tag counter"],
          [freeTagLink("drake type beat"), "Generate fresh Drake tags free"],
          ["/blog/how-to-title-a-type-beat", "How to title a type beat"],
        ],
      },
    ],
    cta: {
      heading: "Get tags scored on live searches",
      body: "The tag generator reads today's YouTube searches for your artist and scores every tag on demand and competition. You get 3 free runs a day with no account; sign up free for 5 a day and 3 Upload Studio videos, no card needed.",
      links: [
        [freeTagLink("drake type beat"), "Generate Drake tags"],
        ["/?signup=1", "Sign up free"],
      ],
    },
    faq: [
      [
        "How many tags should a Drake type beat have?",
        "As many focused tags as fit in YouTube's 500 characters, usually 15 to 30. Relevance matters more than the count, so cut anything that doesn't describe your beat.",
      ],
      [
        "Should I put the year in my Drake type beat tags?",
        'Yes. Buyers often search "drake type beat {year}", so add the year to your main tag and update it each January.',
      ],
      [
        "Does the order of tags matter?",
        "Put your most important tags first. It keeps your main searches in the set when you trim to fit, and makes the list easy to check.",
      ],
      [
        "Can I use the same tags on every Drake type beat?",
        "Use them as a starting point and change a few for each beat. Identical tags on many uploads make your own videos compete with each other.",
      ],
    ],
  },
  "/blog/how-to-title-a-type-beat": {
    date: "2026-11-26",
    title: "How to Title a Type Beat on YouTube, with Examples | SendMyBeat Blog",
    description:
      'How to title a type beat on YouTube: the [Artist] Type Beat - "Name" format, what to add after it, how long a title should be and when to use [FREE].',
    h1: "How to title a type beat on YouTube",
    summary: 'The [Artist] Type Beat - "Name" format, what to add after it, length, and when to use [FREE].',
    lede: "Your title is the first thing a buyer reads and the strongest signal of what your beat is. A good type beat title is simple, consistent and starts with the search.",
    sections: [
      [
        "Use the format buyers recognise",
        'Lead with the artist and "type beat", then the beat name in quotes: Drake Type Beat - "Midnight". Buyers searching for that artist see the match straight away, and the name in quotes makes the beat yours and easy to ask for.',
      ],
      [
        "What to add after the name",
        'If there\'s room, add the year, a second artist your beat sounds like, or the style: Drake x Future Type Beat {year} - "Midnight" | Dark R&B Instrumental. Each extra keyword is a search next to the obvious one. Join two artists with an "x" for a crossover title.',
      ],
      [
        "Keep it short enough to read",
        "YouTube allows 100 characters, but search results and phones often cut a title after about 70. Keep the artist, \"type beat\" and the name at the front so the important part always shows.",
      ],
      [
        "Use [FREE] only when the beat is free",
        '"Free type beat" is a big search, but putting [FREE] on a beat you sell brings in people who won\'t buy and leads to awkward messages. Use it only when anyone can use the beat for free, and say the terms in the description.',
      ],
      [
        "Stay consistent, and update the year",
        "Use the same format on every upload so your channel reads cleanly. Each January, update the year on your best uploads, and retitle beats that stalled rather than deleting them.",
      ],
    ],
    related: [
      {
        heading: "Make titles and tags for your next beat",
        body: "The title generator writes titles in these formats with a character count. Tags should match the title, so start from your artist's tag set.",
        links: [
          ["/type-beat-title-generator", "Type beat title generator"],
          [TAG_HUB_PATH, "Type beat tags by artist"],
          [tagSetPath("drake"), "Drake type beat tags"],
          [tagSetPath("travis-scott"), "Travis Scott type beat tags"],
          ["/blog/best-youtube-tags-for-drake-type-beat", "Best tags for a Drake type beat"],
        ],
      },
    ],
    cta: {
      heading: "Write your titles in seconds",
      body: "The type beat title generator is free with no sign-up and no limit. With a SendMyBeat account, titles come with your scored tags and description, ready to upload.",
      links: [
        ["/type-beat-title-generator", "Title generator"],
        ["/?signup=1", "Sign up free"],
      ],
    },
    faq: [
      [
        "What is the best title format for a type beat?",
        'Artist plus "Type Beat" first, then the beat name in quotes: Drake Type Beat - "Midnight". Add the year, a second artist or the style after it if there\'s room.',
      ],
      [
        "How long should a type beat title be?",
        "YouTube allows 100 characters. Aim for about 70 or less so the important part shows in search results and on phones.",
      ],
      [
        "Should the beat name be in quotes?",
        "Yes. Quotes show where the search words end and the name begins, and make the beat easy for a buyer to ask for by name.",
      ],
      [
        "Can I change a title after uploading?",
        "Yes, in YouTube Studio at any time. Retitling a beat that stalled is often better than deleting and uploading it again.",
      ],
    ],
  },
  "/blog/type-beat-youtube-checklist": {
    date: "2026-12-06",
    title: "Type Beat YouTube Checklist: Title, Tags, Description, Thumbnail | SendMyBeat",
    description:
      "A practical checklist before you upload a type beat: title format, 500-character tags, description with a buy link, hashtags, thumbnail and when to use Shorts.",
    h1: "Type beat YouTube checklist before you hit upload",
    summary: "Title, tags, description, hashtags and thumbnail — the packaging buyers and YouTube both need.",
    lede: "A strong beat still fails if the package is vague. Use this checklist on every upload so title, tags and description say the same thing, buyers can find the lease link, and YouTube has a clear signal of what the video is.",
    sections: [
      [
        "1. Title: artist first, then the beat name",
        'Lead with the search: [Artist] Type Beat - "Beat Name". Add the year or style if there is room under about 70 characters so phones do not cut the important part. Keep one format across the channel so returning buyers recognise your uploads.',
      ],
      [
        "2. Tags: fill 500 characters with relevance, not noise",
        "Build from real searches for that artist: the main type-beat phrase, the year, style, a free variant only if the beat is free, and close artists your beat actually sounds like. Stay inside YouTube's 500-character budget. Cut repeats and unrelated big names.",
      ],
      [
        "3. Description: buy link above the fold",
        "YouTube hides everything after the first lines behind \"...more\". Put a keyword line that matches the title, then the lease or download link, then BPM, key, credits and how to contact you. End with 3 to 5 hashtags; more than 15 and YouTube ignores all of them.",
      ],
      [
        "4. Thumbnail that reads on a phone",
        "One clear image, strong contrast, little or no tiny text. The same artwork you use in Upload Studio should still work as a 16:9 thumbnail at phone size. If two beats look identical in the feed, change the art before you change the tags.",
      ],
      [
        "5. After upload: watch retention, then retitle",
        "Give the video a few days. If click-through is fine but people leave early, the beat or the thumbnail promise may be off. If nobody clicks, retitle or retag rather than deleting. Check which artists and styles beat your channel average, then make more of those.",
      ],
    ],
    related: [
      {
        heading: "Run the checklist with free tools",
        body: "Each step has a free SendMyBeat tool. No card needed for titles, descriptions, hashtags and the tag counter; the tag generator gives 3 free runs a day without an account.",
        links: [
          ["/type-beat-title-generator", "Type beat title generator"],
          ["/free-tag-generator", "Free tag generator"],
          ["/beat-description-generator", "Beat description generator"],
          ["/youtube-hashtag-generator", "YouTube hashtag generator"],
          ["/youtube-tag-counter", "YouTube tag counter"],
          ["/upload-mp3-to-youtube", "Free MP3 to YouTube uploader"],
          ["/blog/grow-a-type-beat-channel", "How to grow a type beat channel"],
        ],
      },
    ],
    cta: {
      heading: "Package the next beat in one pass",
      body: "SendMyBeat scores tags, drafts a title and description, turns your beat and artwork into a video, and uploads to your channel. Sign up free for 5 generations a day and 3 Upload Studio videos, no card needed.",
      links: [
        ["/?signup=1", "Sign up free"],
        ["/free-tag-generator", "Try the free tag generator"],
      ],
    },
    faq: [
      [
        "What should I check before uploading a type beat?",
        "Title with the artist first, tags under 500 characters that match the beat, a description with the buy link near the top, 3 to 5 hashtags, and a thumbnail that reads on a phone.",
      ],
      [
        "Do title, tags and description need to match?",
        "Yes. When they disagree, YouTube and buyers get mixed signals. Use the same focus phrase (\"artist type beat\") in the title lead, the first tags and the first description line.",
      ],
      [
        "Where does the purchase link go?",
        "Near the top of the description, right after a short keyword line, so it shows before \"...more\".",
      ],
      [
        "Is this checklist only for free beats?",
        "No. Use it for lease and exclusive beats too — only add [FREE] or free tags when the beat is actually free to use.",
      ],
    ],
  },
};
export const BLOG_PATHS = Object.keys(BLOG_POSTS);

// "2026-11-26" -> "November 26, 2026" (no Date, so the build and the browser agree).
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const postDate = (iso) => {
  const [y, m, d] = String(iso).split("-").map(Number);
  return MONTHS[m - 1] ? `${MONTHS[m - 1]} ${d}, ${y}` : String(iso);
};

// Newest first, for the blog index.
export const blogPostList = () =>
  Object.entries(BLOG_POSTS).sort(([pa, a], [pb, b]) => b.date.localeCompare(a.date) || pa.localeCompare(pb));

const pageMeta = (path) => {
  if (STATIC_PAGES[path]) return STATIC_PAGES[path];
  if (path === FREE_TAG_PAGE.path) return { ...FREE_TAG_PAGE, priority: "0.9", changefreq: "weekly" };
  if (path === TRENDING_PAGE.path) return { ...TRENDING_PAGE, priority: "0.7", changefreq: "daily" };
  if (GUIDES[path]) return { ...GUIDES[path], priority: path === TAG_HUB_PATH ? "0.8" : "0.7", changefreq: "monthly" };
  if (TOOL_PAGES[path]) return { ...TOOL_PAGES[path], priority: "0.8", changefreq: "monthly" };
  if (path === BLOG.path) return { ...BLOG, priority: "0.6", changefreq: "weekly" };
  if (BLOG_POSTS[path]) return { ...BLOG_POSTS[path], priority: "0.6", changefreq: "monthly" };
  if (path.startsWith(`${TAG_HUB_PATH}/`)) {
    const page = tagSetPage(path.slice(TAG_HUB_PATH.length + 1));
    if (page) return { ...page, priority: "0.6", changefreq: "monthly" };
  }
  return null;
};

export const PUBLIC_PATHS = [
  ...Object.keys(STATIC_PAGES),
  FREE_TAG_PAGE.path,
  ...TOOL_PATHS,
  ...Object.keys(GUIDES),
  TRENDING_PAGE.path,
  BLOG.path,
  ...BLOG_PATHS,
  ...FEATURED_TAG_SETS.map(tagSetPath),
];

// Title and description for a public path, with the year filled in. Null for anything
// that isn't a public page (those stay out of search).
export const publicPage = (path, year) => {
  const meta = pageMeta(path);
  if (!meta) return null;
  return {
    path,
    title: withYear(meta.title, year),
    description: withYear(meta.description, year),
    priority: meta.priority,
    changefreq: meta.changefreq,
  };
};

const breadcrumbs = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: `${SITE}${path}`,
  })),
});

const faqPage = (faq, year) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map(([q, a]) => ({
    "@type": "Question",
    name: withYear(q, year),
    acceptedAnswer: { "@type": "Answer", text: withYear(a, year) },
  })),
});

// Structured data for a public page: what the page is, where it sits, and its FAQ.
export const jsonLdFor = (path, year) => {
  if (path === "/") return [faqPage(HOME.faq, year)]; // index.html already has the SoftwareApplication block
  const meta = publicPage(path, year);
  if (!meta || STATIC_PAGES[path]) return [];
  if (path === FREE_TAG_PAGE.path) {
    return [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "SendMyBeat Free Type Beat Tag Generator",
        url: `${SITE}${path}`,
        description: meta.description,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        publisher: { "@type": "Organization", name: "SendMyBeat", url: SITE },
      },
      breadcrumbs([["SendMyBeat", "/"], ["Free tag generator", path]]),
      faqPage(FREE_TAG_PAGE.faq, year),
    ];
  }
  if (TOOL_PAGES[path]) {
    const tool = TOOL_PAGES[path];
    return [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: tool.appName,
        url: `${SITE}${path}`,
        description: meta.description,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        publisher: { "@type": "Organization", name: "SendMyBeat", url: SITE },
      },
      breadcrumbs([["SendMyBeat", "/"], [tool.nav, path]]),
      faqPage(tool.faq, year),
    ];
  }
  if (path === TRENDING_PAGE.path) {
    return [breadcrumbs([["SendMyBeat", "/"], [TRENDING_PAGE.nav, path]]), faqPage(TRENDING_PAGE.faq, year)];
  }
  if (GUIDES[path]) {
    const guide = GUIDES[path];
    return [breadcrumbs([["SendMyBeat", "/"], [guide.h1, path]]), ...(guide.faq ? [faqPage(guide.faq, year)] : [])];
  }
  if (path === BLOG.path) {
    return [
      {
        "@context": "https://schema.org",
        "@type": "Blog",
        name: "SendMyBeat producer blog",
        url: `${SITE}${path}`,
        description: meta.description,
        publisher: { "@type": "Organization", name: "SendMyBeat", url: SITE },
        blogPost: blogPostList().map(([p, post]) => ({
          "@type": "BlogPosting",
          headline: withYear(post.h1, year),
          url: `${SITE}${p}`,
          datePublished: post.date,
        })),
      },
      breadcrumbs([["SendMyBeat", "/"], ["Blog", path]]),
    ];
  }
  if (BLOG_POSTS[path]) {
    const post = BLOG_POSTS[path];
    return [
      {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: withYear(post.h1, year),
        description: meta.description,
        url: `${SITE}${path}`,
        mainEntityOfPage: `${SITE}${path}`,
        datePublished: post.date,
        dateModified: post.updated || post.date,
        author: { "@type": "Organization", name: "SendMyBeat", url: SITE },
        publisher: { "@type": "Organization", name: "SendMyBeat", url: SITE },
      },
      breadcrumbs([["SendMyBeat", "/"], ["Blog", BLOG.path], [withYear(post.h1, year), path]]),
      faqPage(post.faq, year),
    ];
  }
  const page = tagSetPage(path.slice(TAG_HUB_PATH.length + 1));
  return [
    breadcrumbs([["SendMyBeat", "/"], ["Type beat tags", TAG_HUB_PATH], [page.h1, path]]),
    faqPage(page.faq, year),
  ];
};
