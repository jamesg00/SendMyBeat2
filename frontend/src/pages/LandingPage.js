import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { ArrowRight, BarChart3, Check, FileText, Sparkles, Star, Tags, Upload, Users } from "lucide-react";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { track } from "@/lib/analytics";
import { setAuthToken, takeReturnTo } from "@/lib/auth";
import { maybeShowLaunchWeekToast } from "@/lib/compPlan";
import { HOME } from "@/lib/seoModel";
import { resolvePalette, useTheme } from "@/lib/ThemeContext";
import "@/pages/LandingPage.css";
import RenderPreview from "@/pages/landing/RenderPreview";
import BrandLogo from "@/components/BrandLogo";

// The page before signing in. It explains the app by letting you use small working copies of it:
// a tag run you can start, the four steps you can click through, a style-match slider, a plan
// picker and the theme gallery. Everything here runs on sample data; nothing is sent anywhere.

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// ---- sample data for the demos

const LOG_STEPS = ["Reading your search…", "Searching YouTube for top type beats…", "Pulling tags from similar videos…", "Asking AI for type beat variations…", "Scoring and ranking tags…"];

// Sample runs for the suggestions: tags a real run would surface for each search, built from the
// artist's own eras, albums, collaborators and nicknames, the way the generator mines YouTube.
// [tag, score, demand, competition, why]
const SAMPLE_RUNS = {
  future: [
    ["future type beat", 88, "high", "medium", "The core search for this lane. Steady demand all year, so every upload needs it."],
    ["future x metro boomin type beat", 84, "high", "low", "Their joint albums made this pairing its own search, and few beats are titled for it."],
    ["ds2 type beat", 79, "medium", "low", "Fans search the album by name for that dark, codeine-trap sound."],
    ["dirty sprite 2 type beat", 74, "medium", "low", "The long form of DS2 catches people who type it out in full."],
    ["pluto type beat", 71, "medium", "low", "Future's nickname. Smaller, but almost nobody tags it."],
    ["future type beat 2026", 69, "high", "high", "The year draws people looking for something new, but lots of uploads already use it."],
    ["purple reign type beat", 63, "medium", "low", "Mixtape-era search for slower, melodic beats."],
    ["future young thug type beat", 58, "medium", "medium", "Super Slimey-style searches for a two-artist sound."],
    ["future mask off type beat", 54, "medium", "high", "Huge song, but the search is full of remakes and covers."],
    ["future instrumental", 41, "low", "high", "Too broad: it competes with official instrumentals of his songs."],
  ],
  "travis scott": [
    ["travis scott type beat", 89, "high", "high", "The biggest search in this lane. You need it, but it alone won't rank a new channel."],
    ["utopia type beat", 83, "high", "low", "The newest album has its own search and few beats are named for it yet."],
    ["astroworld type beat", 80, "high", "medium", "Album-era search for psychedelic, bouncy trap."],
    ["travis scott x don toliver type beat", 76, "medium", "low", "A collab pairing listeners search for melodic, airy beats."],
    ["la flame type beat", 70, "medium", "low", "His nickname. Fewer searches, almost no competition."],
    ["rodeo type beat", 66, "medium", "low", "Older-era search for darker, spacey production."],
    ["cactus jack type beat", 62, "medium", "low", "Label-name search that also pulls in fans of the whole crew."],
    ["travis scott type beat 2026", 57, "high", "high", "The year helps, but this exact phrase is crowded."],
    ["psychedelic trap beat", 49, "low", "low", "A sound word that brings in people who don't search by artist."],
    ["sicko mode type beat", 44, "medium", "high", "Hit-song search packed with remakes."],
  ],
  "ken carson": [
    ["ken carson type beat", 88, "high", "medium", "The main search for this lane, still growing."],
    ["a great chaos type beat", 84, "high", "low", "His latest album has its own search and few beats are titled for it."],
    ["project x type beat", 79, "medium", "low", "Debut-album search for raw, distorted rage beats."],
    ["ken carson x destroy lonely type beat", 77, "medium", "low", "Opium labelmates searched together for the same dark sound."],
    ["opium type beat", 72, "medium", "medium", "Label search that pulls in fans of Playboi Carti's whole roster."],
    ["rage type beat", 68, "high", "high", "Big sound search, but very crowded."],
    ["x type beat ken carson", 61, "medium", "low", "The album X, searched with his name to avoid unrelated results."],
    ["ken carson type beat 2026", 56, "high", "high", "Year searches help reach new listeners but are crowded."],
    ["distorted 808 beat", 48, "low", "low", "A sound word for producers' listeners who search by texture."],
    ["ken carson instrumental", 40, "low", "high", "Competes with official instrumentals of his songs."],
  ],
  "dark trap": [
    ["dark trap beat", 86, "high", "medium", "The core search for this mood. Fits almost any dark upload."],
    ["dark trap type beat", 82, "high", "medium", "Adds the type-beat phrasing people use when shopping for beats."],
    ["evil trap beat", 77, "medium", "low", "A mood word with steady searches and few uploads targeting it."],
    ["scary trap beat", 73, "medium", "low", "Halloween spikes this every year; good to have in the back catalogue."],
    ["21 savage type beat dark", 70, "high", "medium", "Pairs the mood with the artist most searched for it."],
    ["dark piano trap beat", 66, "medium", "low", "An instrument word narrows it to listeners who want melodies."],
    ["metro boomin type beat dark", 62, "high", "high", "A huge producer search, but crowded."],
    ["horror trap beat", 57, "medium", "low", "Small but loyal search for cinematic, eerie beats."],
    ["hard dark trap instrumental", 51, "medium", "medium", "Long-tail phrasing that rappers type when they want something to write to."],
    ["trap beat", 38, "high", "high", "Too broad: millions of uploads compete for it."],
  ],
  pluggnb: [
    ["pluggnb type beat", 87, "high", "low", "The main search for this sound, and still underserved."],
    ["pluggnb beat", 81, "high", "low", "Shorter phrasing many listeners use."],
    ["summrs type beat", 78, "medium", "low", "One of the artists who defined pluggnb; few beats name him."],
    ["autumn! type beat", 75, "medium", "low", "Another core pluggnb artist with a dedicated fanbase."],
    ["kankan type beat", 71, "medium", "low", "Searched for the bright, bouncy pluggnb sound."],
    ["plugg type beat", 68, "high", "medium", "The parent genre. Bigger, but more crowded."],
    ["r&b plugg beat", 62, "medium", "low", "Spelled-out phrasing for listeners who don't know the genre name."],
    ["melodic plugg beat", 57, "medium", "low", "A mood word for the softer side of the sound."],
    ["pluggnb type beat 2026", 52, "medium", "medium", "Year searches help, but the genre is young enough that the base tag matters more."],
    ["chill trap beat", 42, "medium", "high", "Broad mood search with heavy competition."],
  ],
};
// For anything else you type: the patterns a run tries first. {a} is your search.
const FALLBACK_SHAPES = [
  ["{a} type beat", 85, "high", "medium", "The exact phrase people search. Every upload in this lane needs it."],
  ["{a} type beat 2026", 76, "high", "high", "The year catches people looking for new beats, but many uploads already use it."],
  ["free {a} type beat", 72, "high", "high", "Lots of searches from rappers looking for free beats, and lots of competition."],
  ["{a} instrumental", 66, "medium", "low", "Fewer searches, but very little competition."],
  ["hard {a} type beat", 63, "medium", "medium", "A mood word narrows the search to listeners who want this energy."],
  ["dark {a} type beat", 60, "medium", "low", "Pairs your search with a mood people add."],
  ["{a} type beat with hook", 52, "low", "low", "Small search, but people typing it are ready to buy."],
  ["{a} beat", 44, "low", "high", "Too broad: it competes with the artist's own songs."],
];
const runFor = (query) =>
  SAMPLE_RUNS[query] || FALLBACK_SHAPES.map(([shape, ...rest]) => [shape.replace("{a}", query), ...rest]);
const SUGGESTIONS = ["future", "travis scott", "ken carson", "dark trap", "pluggnb"];
const LEVEL = { high: "High", medium: "Medium", low: "Low" };
const tagChars = (tags) => (tags.length ? tags.reduce((n, t) => n + t.length + (t.includes(" ") ? 2 : 0), 0) + tags.length - 1 : 0);

// Steps, features, plans and FAQ come from HOME in lib/seoModel.js, the same copy the build
// writes into the homepage's HTML (and its FAQ structured data), so the two can't drift.
const STEP_ICONS = { generate: Tags, review: Sparkles, upload: Upload, grow: BarChart3 };
const STEPS = HOME.steps.map((s) => ({ ...s, icon: STEP_ICONS[s.id] }));

const FEATURE_ICONS = { studio: Upload, tags: Tags, descriptions: FileText, analytics: BarChart3, pros: Star, spotlight: Users };
const FEATURES = HOME.features.map((f) => ({ ...f, icon: FEATURE_ICONS[f.id] }));

const PLANS = HOME.plans;

const FAQ = HOME.faq;

/** Google's "G", for the sign-in button. */
const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

// ---- small hooks

/** Fades sections in as they scroll into view. */
function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const items = root.querySelectorAll("[data-reveal]");
    if (reducedMotion() || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-in"));
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return ref;
}

/** A soft light that follows the pointer across an element. */
const followPointer = (e) => {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
};

// ---- the tag run you can start

function TagLab() {
  const [query, setQuery] = useState("future");
  const [run, setRun] = useState({ artist: "future", phase: "done", step: LOG_STEPS.length });
  const [open, setOpen] = useState(0);
  const timer = useRef(null);

  useEffect(() => () => clearInterval(timer.current), []);

  const start = (artist) => {
    const name = artist.trim().toLowerCase().slice(0, 28);
    if (!name) return;
    clearInterval(timer.current);
    setQuery(name);
    setOpen(null);
    if (reducedMotion()) {
      setRun({ artist: name, phase: "done", step: LOG_STEPS.length });
      setOpen(0);
      return;
    }
    setRun({ artist: name, phase: "running", step: 0 });
    timer.current = setInterval(() => {
      setRun((cur) => {
        if (cur.step + 1 >= LOG_STEPS.length) {
          clearInterval(timer.current);
          setOpen(0);
          return { ...cur, phase: "done", step: LOG_STEPS.length };
        }
        return { ...cur, step: cur.step + 1 };
      });
    }, 520);
  };

  const tags = useMemo(() => runFor(run.artist).map(([tag, score, demand, competition, why]) => ({ tag, score, demand, competition, why })), [run.artist]);
  const chars = tagChars(tags.map((t) => t.tag));
  const detail = open == null ? null : tags[open];
  const pct = run.phase === "done" ? 100 : Math.round(((run.step + 0.5) / LOG_STEPS.length) * 100);

  return (
    <div className="lp-lab" onMouseMove={followPointer}>
      <div className="lp-lab-bar">
        <span className="lp-lab-title">Tag demo</span>
      </div>

      <form
        className="lp-lab-form"
        onSubmit={(e) => {
          e.preventDefault();
          start(query);
        }}
      >
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type an artist or a vibe" aria-label="Artist or vibe" maxLength={28} />
        <Button type="submit" className="smb-btn smb-btn--pri" disabled={run.phase === "running"}>
          <Sparkles className="h-4 w-4" />
          Try the tag demo
        </Button>
      </form>
      <div className="lp-lab-suggest">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" onClick={() => start(s)} className={run.artist === s ? "is-active" : ""}>
            {s}
          </button>
        ))}
      </div>

      <div className="lp-lab-run">
        <div className="smb-meter-row">
          <b className="truncate">{run.artist}</b>
          <span className="smb-meter-value">{pct}%</span>
        </div>
        <span className="smb-bar"><span className="smb-bar-fill smb-bar-fill--acc" style={{ width: `${pct}%`, animation: "none" }} /></span>
        {run.phase === "running" ? (
          <ul className="lp-log" aria-live="polite">
            {LOG_STEPS.slice(0, run.step + 1).map((line, i) => (
              <li key={line} className={i < run.step ? "is-done" : "is-now"}>
                <span>{i < run.step ? "✓" : "●"}</span>
                {line}
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p className="lp-sample">Sample scores</p>
            <div className="lp-lab-tags" role="list">
              {tags.map((t, i) => (
                <button key={t.tag} type="button" role="listitem" className={`lp-tag ${open === i ? "is-active" : ""}`} style={{ animationDelay: `${i * 45}ms` }} onClick={() => setOpen(open === i ? null : i)}>
                  <i className={`tag-dot tag-dot--${t.demand}`} />
                  {t.tag}
                  <span>{t.score}</span>
                </button>
              ))}
            </div>
            {detail ? (
              <div className="lp-lab-detail" key={detail.tag}>
                <span className={`lp-lab-score ${detail.score >= 60 ? "smb-acc" : ""}`}>{detail.score}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap gap-2">
                    <span className={`smb-pill ${detail.demand === "high" ? "smb-pill--ok" : detail.demand === "low" ? "smb-pill--bad" : ""}`}>{LEVEL[detail.demand]} demand</span>
                    <span className={`smb-pill ${detail.competition === "low" ? "smb-pill--ok" : detail.competition === "high" ? "smb-pill--bad" : ""}`}>{LEVEL[detail.competition]} competition</span>
                  </div>
                  <p>{detail.why}</p>
                </div>
              </div>
            ) : (
              <p className="smb-t3 text-xs">Click a tag to see why it got its score.</p>
            )}
            <div className="smb-meter-row">
              <span className="smb-meter-label">YouTube tag limit</span>
              <span className="smb-meter-value">{chars} / 500</span>
            </div>
          </>
        )}
      </div>
      <p className="lp-lab-note">Real runs score up to 50 tags from live YouTube data and fill YouTube's 500 characters.</p>
    </div>
  );
}

// ---- how it works: four steps you can click through

const VIEWS = [820, 1060, 740, 1290, 1010, 1180, 1590, 2100];

function StepPreview({ id }) {
  const [picked, setPicked] = useState(VIEWS.length - 1);

  if (id === "generate") {
    return (
      <div className="lp-prev">
        <div className="lp-prev-search">
          <span>ken carson</span>
          <span className="lp-prev-key">return</span>
        </div>
        <ul className="lp-log lp-log--loop">
          {LOG_STEPS.map((line, i) => (
            <li key={line} style={{ animationDelay: `${i * 0.7}s` }}>
              <span>✓</span>
              {line}
            </li>
          ))}
        </ul>
        <p className="smb-mono smb-t3 text-xs">Up to 50 tags · about 45 seconds · 1 credit</p>
      </div>
    );
  }
  if (id === "review") {
    const rows = [["ken carson type beat", 91, "High demand · Low competition"], ["opium type beat", 84, "High demand · Medium competition"], ["destroy lonely type beat", 79, "High demand"], ["rage beat 2026", 66, "Some demand · Low competition"], ["free trap beat", 44, "Low demand · High competition"]];
    return (
      <div className="lp-prev">
        <p className="lp-sample">Sample scores</p>
        {rows.map(([tag, score, levels], i) => (
          <div key={tag} className="lp-rank" style={{ animationDelay: `${i * 90}ms` }}>
            <span className="smb-mono smb-t3">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="smb-meter-row">
                <span className="smb-mono truncate">{tag}</span>
                <span className="smb-mono lp-score">{score}</span>
              </span>
              <span className="smb-bar"><span className={`smb-bar-fill ${score >= 60 ? "smb-bar-fill--acc" : ""}`} style={{ width: `${score}%` }} /></span>
              <span className="smb-t3 text-xs">{levels}</span>
            </span>
          </div>
        ))}
      </div>
    );
  }
  if (id === "upload") return <RenderPreview />;
  const max = 2400;
  const avg = VIEWS.reduce((a, b) => a + b, 0) / VIEWS.length;
  const w = 360;
  const h = 150;
  const x = (i) => 10 + (i / (VIEWS.length - 1)) * (w - 20);
  const y = (v) => h - 22 - (v / max) * (h - 36);
  const diff = Math.round(((VIEWS[picked] - avg) / avg) * 100);
  return (
    <div className="lp-prev">
      <p className="lp-sample">Example channel</p>
      <div className="flex items-baseline gap-2">
        <span className="lp-big">{VIEWS[picked].toLocaleString()}</span>
        <span className="smb-t2 text-sm">views</span>
        <span className={`smb-mono ml-auto text-sm ${diff >= 0 ? "smb-acc" : "smb-danger"}`}>{diff >= 0 ? "+" : "−"}{Math.abs(diff)}% vs your average</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="lp-chart" role="img" aria-label="Example chart of views per upload; hover a point to pick an upload">
        <line x1="10" x2={w - 10} y1={y(avg)} y2={y(avg)} stroke="var(--c-t3)" strokeDasharray="4 4" />
        <polyline points={VIEWS.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="var(--c-text)" strokeWidth="1.75" strokeLinejoin="round" />
        {VIEWS.map((v, i) => (
          <g key={i} onMouseEnter={() => setPicked(i)} onClick={() => setPicked(i)} style={{ cursor: "pointer" }}>
            <rect x={x(i) - 20} y="0" width="40" height={h} fill="transparent" />
            <circle cx={x(i)} cy={y(v)} r={i === picked ? 6 : 3.5} fill={i === picked ? "var(--c-bg)" : v >= avg ? "var(--c-text)" : "var(--c-danger)"} stroke={v >= avg ? "var(--c-text)" : "var(--c-danger)"} strokeWidth={i === picked ? 2.5 : 0} />
          </g>
        ))}
      </svg>
      <p className="smb-t3 text-xs">Hover the chart: red uploads are below the average, and each gets a suggested title.</p>
    </div>
  );
}

function HowItWorks() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || reducedMotion()) return undefined;
    const t = setInterval(() => setActive((i) => (i + 1) % STEPS.length), 6000);
    return () => clearInterval(t);
  }, [auto]);
  const step = STEPS[active];
  return (
    <div className="lp-how" onMouseEnter={() => setAuto(false)}>
      <div className="lp-how-steps">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={active === i}
            className={`lp-how-step ${active === i ? "is-active" : ""}`}
            onClick={() => {
              setActive(i);
              setAuto(false);
            }}
          >
            <span className="lp-how-num">{i + 1}</span>
            <span className="min-w-0">
              <b>{s.title}</b>
              <span className="lp-how-body">{s.body}</span>
            </span>
            {active === i && auto ? <i className="lp-how-timer" aria-hidden="true" /> : null}
          </button>
        )).flatMap((btn, i) => (i === active ? [btn, <div key="inline" className="lp-how-inline"><StepPreview id={step.id} /></div>] : [btn]))}
      </div>
      <div className="lp-how-stage" key={step.id} onMouseMove={followPointer}>
        <div className="lp-how-stage-head">
          <step.icon className="h-4 w-4" aria-hidden="true" />
          <span className="smb-mono">{step.title}</span>
        </div>
        <StepPreview id={step.id} />
      </div>
    </div>
  );
}

// ---- Pros: drag your habits and watch the match change

function MatchDemo() {
  const [perWeek, setPerWeek] = useState(2);
  const [artistFirst, setArtistFirst] = useState(true);
  const [quotes, setQuotes] = useState(false);
  const match = Math.round(Math.min(1, perWeek / 6) * 50 + (artistFirst ? 28 : 0) + (quotes ? 22 : 0));
  const verdict = match >= 85 ? "You already upload like them" : match >= 60 ? "You're close to their style" : match >= 35 ? "You're halfway there" : "They work very differently";
  return (
    <div className="lp-match">
      <div className="lp-match-ring" style={{ "--p": match }}>
        <b>{match}%</b>
        <span>match</span>
      </div>
      <div className="lp-match-controls">
        <b className="lp-match-verdict">{verdict}</b>
        <label className="lp-slider">
          <span className="smb-meter-row">
            <span>Uploads a week</span>
            <span className="smb-mono">{perWeek} vs 6</span>
          </span>
          <input type="range" min="0" max="7" step="1" value={perWeek} onChange={(e) => setPerWeek(Number(e.target.value))} />
        </label>
        <button type="button" role="switch" aria-checked={artistFirst} className={`lp-toggle ${artistFirst ? "is-on" : ""}`} onClick={() => setArtistFirst((v) => !v)}>
          <i /> Artist's name first in the title
        </button>
        <button type="button" role="switch" aria-checked={quotes} className={`lp-toggle ${quotes ? "is-on" : ""}`} onClick={() => setQuotes((v) => !v)}>
          <i /> Beat name in quotes
        </button>
        <p className="smb-t3 text-xs">An example of You vs them. In the app the numbers come from your real uploads and the pro's last 50.</p>
      </div>
    </div>
  );
}

// ---- pricing: say how much you upload, see the plan

function Pricing({ onStart }) {
  const [uploads, setUploads] = useState(20);
  const [wantPro, setWantPro] = useState(false);
  const pick = wantPro || uploads > 50 ? "pro" : "plus";
  return (
    <>
      <div className="lp-calc">
        <label className="lp-slider">
          <span className="smb-meter-row">
            <span>How many beats do you upload a month?</span>
            <span className="smb-mono">{uploads >= 100 ? "100" : uploads}</span>
          </span>
          <input type="range" min="1" max="100" value={uploads} onChange={(e) => setUploads(Number(e.target.value))} />
        </label>
        <button type="button" role="switch" aria-checked={wantPro} className={`lp-toggle ${wantPro ? "is-on" : ""}`} onClick={() => setWantPro((v) => !v)}>
          <i /> I want analytics and to copy a pro's style
        </button>
        <p className="lp-calc-out">
          {pick === "pro" ? "Pro fits: 100 uploads a month, plus analytics and Pros." : "Plus fits: 50 uploads a month covers you."} Or stay free: 5 AI generations a day, plus 3 Upload Studio videos to try it.
        </p>
      </div>
      <div className="lp-plans">
        {PLANS.map((plan) => (
          <div key={plan.id} className={`lp-plan ${plan.id === pick ? "is-pick" : ""}`} onMouseMove={followPointer}>
            <div className="lp-plan-head">
              <b>{plan.name}</b>
              {plan.id === pick ? <span className="smb-pill smb-pill--ok">Fits you</span> : plan.id === "trial" ? <span className="smb-pill">Start here</span> : null}
            </div>
            <p className="lp-plan-price">
              {plan.price}
              <span>{plan.per}</span>
            </p>
            <ul className="smb-checklist">
              {plan.lines.map((line) => (
                <li key={line}>
                  <Check aria-hidden="true" />
                  {line}
                </li>
              ))}
            </ul>
            <Button onClick={onStart} className={`smb-btn smb-btn--full ${plan.id === pick || plan.id === "trial" ? "smb-btn--pri" : "smb-btn--sec"}`}>
              {plan.id === "trial" ? "Start free" : `Start with ${plan.name}`}
            </Button>
          </div>
        ))}
      </div>
    </>
  );
}

// ---- the page

const LandingPage = ({ setIsAuthenticated }) => {
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetSent, setResetSent] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { theme } = useTheme();
  const navigate = useNavigate();

  // The landing page always uses the dark Console look, whatever theme is saved for the app.
  // The saved theme comes back when you leave this page (after signing in, or to Spotlight).
  useEffect(() => {
    const root = document.documentElement;
    const paint = (palette) => {
      const dark = palette !== "light" && palette !== "paper";
      root.setAttribute("data-palette", palette);
      root.classList.toggle("dark", dark);
      document.body.classList.toggle("dark", dark);
      document.body.setAttribute("data-theme", dark ? "dark" : "light");
    };
    paint("console");
    // The theme provider paints the saved theme right after the first render; paint over it.
    const again = setTimeout(() => paint("console"), 0);
    return () => {
      clearTimeout(again);
      paint(resolvePalette(theme));
    };
  }, [theme]);
  const pageRef = useReveal();

  // Launch week: the first 50 producers to sign up get a free week of Plus. Public, no auth.
  const [launchWeek, setLaunchWeek] = useState(null);
  useEffect(() => {
    let cancelled = false;
    axios.get(`${API}/promo/launch-week`).then(
      (r) => {
        if (!cancelled) setLaunchWeek(r.data || null);
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, []);
  const launchSlotsLeft = Number(launchWeek?.slots_left) || 0;
  const launchLine =
    launchWeek?.active && launchSlotsLeft > 0
      ? `First ${launchWeek.slots_total || 50} producers get a free week of Plus. ${launchSlotsLeft} ${launchSlotsLeft === 1 ? "spot" : "spots"} left.`
      : null;

  const openAuth = (mode) => {
    setAuthMode(mode);
    setResetSent("");
    setIsLoginOpen(true);
  };

  // "Forgot password": the server emails a reset link if the account has an email on file.
  const handleForgot = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await axios.post(`${API}/auth/forgot-password`, { identifier: resetIdentifier.trim() });
      setResetSent(response.data?.message || "If that account has an email on file, a reset link is on its way.");
    } catch (error) {
      const detail = error.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Couldn't send the reset link. Try again in a bit.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      // Sign up takes an email and password; the producer name is picked inside the app afterwards.
      // Log in takes the email or, for older accounts, the username.
      const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";
      const body = authMode === "login" ? { username: username.trim(), password } : { email: email.trim(), password };
      const response = await axios.post(`${API}${endpoint}`, body);
      setAuthToken(response.data.access_token);
      track(authMode === "login" ? "logged_in" : "signed_up", { method: "email" });
      // Started from another page (like the free uploader)? Go back there instead of the dashboard.
      const returnTo = takeReturnTo();
      if (returnTo) navigate(returnTo, { replace: true });
      setIsAuthenticated(true);
      setPassword("");
      // A launch week gift gets its own welcome toast, shown once per account (here when the
      // response names the account, otherwise when the dashboard loads the plan).
      if (authMode === "register" && response.data?.launch_week?.granted) {
        if (response.data.user?.id) maybeShowLaunchWeekToast({ comp_source: "launch_week" }, response.data.user.id);
      } else {
        toast.success(authMode === "login" ? "Welcome back!" : "Welcome!");
      }
    } catch (error) {
      const detail = error.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Authentication failed");
    } finally {
      setIsLoading(false);
    }
  };

  // Links like /?signup=1 (from the free tag page) open the sign-up form; /?login=1 opens log in.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("signup") === "1") {
      setAuthMode("register");
      setIsLoginOpen(true);
    } else if (params.get("login") === "1") {
      setAuthMode("login");
      setIsLoginOpen(true);
    }
  }, []);

  const [googleLoading, setGoogleLoading] = useState(false);
  const continueWithGoogle = async () => {
    setGoogleLoading(true);
    try {
      const response = await axios.get(`${API}/auth/google/url`);
      window.location.assign(response.data.auth_url);
    } catch (error) {
      const detail = error.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Couldn't open Google sign-in");
      setGoogleLoading(false);
    }
  };

  const scrollTo = (id) => (event) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  };
  const start = () => openAuth("register");

  return (
    <div
      className="landing-page lp"
      ref={pageRef}
      onMouseMove={(e) => {
        // One glow for the whole page: it follows the pointer wherever it is.
        e.currentTarget.style.setProperty("--gx", `${e.clientX}px`);
        e.currentTarget.style.setProperty("--gy", `${e.clientY}px`);
      }}
    >
      <span className="lp-glow" aria-hidden="true" />
      <header className="lp-nav">
        <a href="/" className="smb-brand lp-wordmark" aria-label="SendMyBeat home"><BrandLogo /></a>
        <nav className="lp-links" aria-label="Sections">
          <a href="#how" onClick={scrollTo("how")}>How it works</a>
          <a href="#features" onClick={scrollTo("features")}>Features</a>
          <a href="#pros" onClick={scrollTo("pros")}>Pros</a>
          <a href="#pricing" onClick={scrollTo("pricing")}>Pricing</a>
          <Link to="/spotlight">Spotlight</Link>
          <Link to="/free-tag-generator">Free tags</Link>
          <Link to="/free-beat-uploader">Free uploader</Link>
        </nav>
        <div className="lp-nav-actions">
          <button type="button" className="lp-login" onClick={() => openAuth("login")}>Log in</button>
          <Button onClick={start} className="smb-btn smb-btn--pri smb-btn--sm" data-testid="landing-get-started">
            Get started
          </Button>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-copy">
          <p className="smb-eyebrow">For beat producers on YouTube</p>
          <h1 className="lp-h1">
            SendMyBeat generates tags, <span>renders your beat video</span> and uploads to YouTube.
          </h1>
          <p className="lp-lede">Start with your beat and artwork. Generate tags, write a description, pick a layout and add a visualizer. Preview the video, publish to your own YouTube channel, then see what to fix next.</p>
          <div className="lp-cta">
            <Button onClick={start} className="smb-btn smb-btn--pri smb-btn--lg">
              Start free <ArrowRight className="h-4 w-4" />
            </Button>
            <a href="#how" onClick={scrollTo("how")} className="smb-btn smb-btn--sec smb-btn--lg">See how it works</a>
          </div>
          {launchLine ? <p className="smb-t2 lp-free-link" data-testid="launch-week-line">{launchLine}</p> : null}
          <ul className="lp-ticks">
            <li><Check aria-hidden="true" /> No card to start</li>
            <li><Check aria-hidden="true" /> Uploads to your own channel</li>
            <li><Check aria-hidden="true" /> Works on your phone too</li>
          </ul>
          <p className="smb-t2 lp-free-link">No account yet? <Link to="/free-tag-generator">Try the free tag generator</Link>.</p>
          <ul className="lp-intent-links">
            {(HOME.intentLinks || []).map(([path, label]) => (
              <li key={path}><Link to={path}>{label}</Link></li>
            ))}
          </ul>
        </div>
        <TagLab />
      </section>

      <section className="lp-section" id="how" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">How it works</p>
          <h2 className="lp-h2">Take your finished beat from tags to YouTube.</h2>
          <p className="smb-t2">Click a step to try it. Each preview is a small working piece of the app.</p>
        </div>
        <HowItWorks />
      </section>

      <section className="lp-section" id="features" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">What's inside</p>
          <h2 className="lp-h2">Generate tags. Write descriptions. Turn beats into videos.</h2>
        </div>
        <div className="lp-features">
          {FEATURES.map((f) => (
            <article key={f.title} className="lp-feature" onMouseMove={followPointer}>
              <span className="lp-feature-ico"><f.icon className="h-5 w-5" aria-hidden="true" /></span>
              <h3>{f.title}{f.pro ? <span className="lp-pro">Pro</span> : null}</h3>
              <p>{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section lp-split" id="pros" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">Pros</p>
          <h2 className="lp-h2">See how close you are to the producers who blew up.</h2>
          <p className="smb-t2">
            Pros breaks down the biggest type-beat channels: their title formula, how often they upload, and which uploads carried the channel. You vs them compares your uploads with theirs and turns the gaps into a 14-day plan.
          </p>
          <ul className="lp-ticks lp-ticks--col">
            <li><Check aria-hidden="true" /> Stories are free to read</li>
            <li><Check aria-hidden="true" /> Breakdowns, your match and the plan are part of Pro</li>
          </ul>
        </div>
        <MatchDemo />
      </section>

      <section className="lp-section" id="pricing" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">Pricing</p>
          <h2 className="lp-h2">Try it free, no card needed.</h2>
        </div>
        <Pricing onStart={start} />
      </section>

      <section className="lp-section lp-faq-wrap" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">Questions</p>
          <h2 className="lp-h2">Before you start.</h2>
        </div>
        <div className="lp-faq">
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="lp-final" data-reveal>
        <h2 className="lp-h2">Your next upload, done in minutes.</h2>
        <p className="smb-t2">Tags, description, video and upload, from one page.</p>
        <Button onClick={start} className="smb-btn smb-btn--pri smb-btn--lg">
          Start free <ArrowRight className="h-4 w-4" />
        </Button>
        <button type="button" className="lp-login" onClick={() => openAuth("login")}>Have an account? Log in</button>
      </section>

      <Dialog open={isLoginOpen} onOpenChange={setIsLoginOpen}>
        <DialogContent className="lp-auth sm:max-w-md">
          <DialogHeader className="text-left">
            <span className="smb-wordmark lp-auth-mark">SENDMYBEAT</span>
            <DialogTitle className="lp-auth-title">
              {authMode === "login" ? "Welcome back" : authMode === "forgot" ? "Reset your password" : "Create your account"}
            </DialogTitle>
            <DialogDescription className="smb-t2">
              {authMode === "login"
                ? "Log in to manage your beat uploads and metadata."
                : authMode === "forgot"
                  ? "Enter the email on your account (or your username), and we'll email you a reset link."
                  : "Get 5 free tag generations every day and 3 free uploads. No card needed."}
            </DialogDescription>
          </DialogHeader>

          {authMode === "forgot" ? (
            <>
              {resetSent ? (
                <p className="lp-auth-note smb-t2" role="status">{resetSent}</p>
              ) : (
                <form onSubmit={handleForgot} className="lp-auth-form">
                  <div className="lp-field">
                    <Label htmlFor="auth-reset-id">Email or username</Label>
                    <Input
                      id="auth-reset-id"
                      value={resetIdentifier}
                      onChange={(e) => setResetIdentifier(e.target.value)}
                      placeholder="you@email.com"
                      autoComplete="username"
                      required
                    />
                  </div>
                  <Button type="submit" className="smb-btn smb-btn--pri smb-btn--lg smb-btn--full" disabled={isLoading}>
                    {isLoading ? "One moment..." : "Email me a reset link"}
                  </Button>
                </form>
              )}
              <p className="lp-auth-note smb-t2">
                Signed up with Google? Close this and use Continue with Google instead.
              </p>
              <p className="lp-auth-switch">
                <button type="button" onClick={() => { setAuthMode("login"); setResetSent(""); }}>Back to log in</button>
              </p>
            </>
          ) : (
          <>
          <Button type="button" onClick={continueWithGoogle} className="smb-btn smb-btn--pri smb-btn--lg smb-btn--full lp-google" disabled={googleLoading}>
            <GoogleMark />
            {googleLoading ? "Opening Google..." : "Continue with Google"}
          </Button>
          <p className="lp-auth-or smb-t2">
            {authMode === "login"
              ? "Or log in with your email:"
              : "The quickest way in, and it connects your YouTube channel too. Or sign up with your email:"}
          </p>

          <form onSubmit={handleAuth} className="lp-auth-form">
            {authMode === "login" ? (
              <div className="lp-field">
                <Label htmlFor="auth-username">Email or username</Label>
                <Input id="auth-username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="you@email.com" autoComplete="username" required />
              </div>
            ) : (
              <div className="lp-field">
                <Label htmlFor="auth-email">Email</Label>
                <Input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@email.com"
                  autoComplete="email"
                  required
                />
              </div>
            )}
            <div className="lp-field">
              <Label htmlFor="auth-password">Password</Label>
              <Input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={authMode === "login" ? "Password" : "At least 8 characters"}
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                minLength={authMode === "login" ? undefined : 8}
                required
              />
              {authMode === "register" ? (
                <span className="lp-field-hint smb-t2">You&apos;ll pick your producer name next.</span>
              ) : null}
            </div>
            {authMode === "login" && (
              <button type="button" className="lp-forgot" onClick={() => { setResetIdentifier(username); setResetSent(""); setAuthMode("forgot"); }}>
                Forgot password?
              </button>
            )}
            <Button type="submit" className="smb-btn smb-btn--pri smb-btn--lg smb-btn--full" disabled={isLoading}>
              {isLoading ? "One moment..." : authMode === "login" ? "Log in" : "Create account"}
            </Button>
            {authMode === "register" && launchLine ? (
              <span className="lp-field-hint smb-t2" data-testid="launch-week-signup-line">{launchLine}</span>
            ) : null}
          </form>

          <p className="lp-auth-switch">
            {authMode === "login" ? (
              <>
                Don&apos;t have an account? <button type="button" onClick={() => setAuthMode("register")}>Sign up</button>
              </>
            ) : (
              <>
                Already have an account? <button type="button" onClick={() => setAuthMode("login")}>Log in</button>
              </>
            )}
          </p>
          </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LandingPage;
