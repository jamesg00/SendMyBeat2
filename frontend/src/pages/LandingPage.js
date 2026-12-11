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
import { HOME } from "@/lib/seoModel";
import { useI18n } from "@/lib/i18n";
import LanguagePicker from "@/components/LanguagePicker";
import { resolvePalette, useTheme } from "@/lib/ThemeContext";
import "@/pages/LandingPage.css";
import RenderPreview from "@/pages/landing/RenderPreview";
import BrandLogo from "@/components/BrandLogo";
import FreePlusOffer from "@/components/FreePlusOffer";

// The page before signing in. It explains the app by letting you use small working copies of it:
// a tag run you can start, the four steps you can click through, a style-match slider, a plan
// picker and the theme gallery. Everything here runs on sample data; nothing is sent anywhere.

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// ---- sample data for the demos

// Keys in the "landing" namespace, translated at render.
const LOG_STEPS = ["logReading", "logSearching", "logPulling", "logAsking", "logScoring"];

// Sample runs for the suggestions: tags a real run would surface for each search, built from the
// artist's own eras, albums, collaborators and nicknames, the way the generator mines YouTube.
// [tag, score, demand, competition, why] where why is a key in the "landing" namespace.
const SAMPLE_RUNS = {
  future: [
    ["future type beat", 88, "high", "medium", "whyFuture1"],
    ["future x metro boomin type beat", 84, "high", "low", "whyFuture2"],
    ["ds2 type beat", 79, "medium", "low", "whyFuture3"],
    ["dirty sprite 2 type beat", 74, "medium", "low", "whyFuture4"],
    ["pluto type beat", 71, "medium", "low", "whyFuture5"],
    ["future type beat 2026", 69, "high", "high", "whyFuture6"],
    ["purple reign type beat", 63, "medium", "low", "whyFuture7"],
    ["future young thug type beat", 58, "medium", "medium", "whyFuture8"],
    ["future mask off type beat", 54, "medium", "high", "whyFuture9"],
    ["future instrumental", 41, "low", "high", "whyFuture10"],
  ],
  "travis scott": [
    ["travis scott type beat", 89, "high", "high", "whyTravis1"],
    ["utopia type beat", 83, "high", "low", "whyTravis2"],
    ["astroworld type beat", 80, "high", "medium", "whyTravis3"],
    ["travis scott x don toliver type beat", 76, "medium", "low", "whyTravis4"],
    ["la flame type beat", 70, "medium", "low", "whyTravis5"],
    ["rodeo type beat", 66, "medium", "low", "whyTravis6"],
    ["cactus jack type beat", 62, "medium", "low", "whyTravis7"],
    ["travis scott type beat 2026", 57, "high", "high", "whyTravis8"],
    ["psychedelic trap beat", 49, "low", "low", "whyTravis9"],
    ["sicko mode type beat", 44, "medium", "high", "whyTravis10"],
  ],
  "ken carson": [
    ["ken carson type beat", 88, "high", "medium", "whyKen1"],
    ["a great chaos type beat", 84, "high", "low", "whyKen2"],
    ["project x type beat", 79, "medium", "low", "whyKen3"],
    ["ken carson x destroy lonely type beat", 77, "medium", "low", "whyKen4"],
    ["opium type beat", 72, "medium", "medium", "whyKen5"],
    ["rage type beat", 68, "high", "high", "whyKen6"],
    ["x type beat ken carson", 61, "medium", "low", "whyKen7"],
    ["ken carson type beat 2026", 56, "high", "high", "whyKen8"],
    ["distorted 808 beat", 48, "low", "low", "whyKen9"],
    ["ken carson instrumental", 40, "low", "high", "whyKen10"],
  ],
  "dark trap": [
    ["dark trap beat", 86, "high", "medium", "whyDark1"],
    ["dark trap type beat", 82, "high", "medium", "whyDark2"],
    ["evil trap beat", 77, "medium", "low", "whyDark3"],
    ["scary trap beat", 73, "medium", "low", "whyDark4"],
    ["21 savage type beat dark", 70, "high", "medium", "whyDark5"],
    ["dark piano trap beat", 66, "medium", "low", "whyDark6"],
    ["metro boomin type beat dark", 62, "high", "high", "whyDark7"],
    ["horror trap beat", 57, "medium", "low", "whyDark8"],
    ["hard dark trap instrumental", 51, "medium", "medium", "whyDark9"],
    ["trap beat", 38, "high", "high", "whyDark10"],
  ],
  pluggnb: [
    ["pluggnb type beat", 87, "high", "low", "whyPlugg1"],
    ["pluggnb beat", 81, "high", "low", "whyPlugg2"],
    ["summrs type beat", 78, "medium", "low", "whyPlugg3"],
    ["autumn! type beat", 75, "medium", "low", "whyPlugg4"],
    ["kankan type beat", 71, "medium", "low", "whyPlugg5"],
    ["plugg type beat", 68, "high", "medium", "whyPlugg6"],
    ["r&b plugg beat", 62, "medium", "low", "whyPlugg7"],
    ["melodic plugg beat", 57, "medium", "low", "whyPlugg8"],
    ["pluggnb type beat 2026", 52, "medium", "medium", "whyPlugg9"],
    ["chill trap beat", 42, "medium", "high", "whyPlugg10"],
  ],
};
// For anything else you type: the patterns a run tries first. {a} is your search.
const FALLBACK_SHAPES = [
  ["{a} type beat", 85, "high", "medium", "whyAny1"],
  ["{a} type beat 2026", 76, "high", "high", "whyAny2"],
  ["free {a} type beat", 72, "high", "high", "whyAny3"],
  ["{a} instrumental", 66, "medium", "low", "whyAny4"],
  ["hard {a} type beat", 63, "medium", "medium", "whyAny5"],
  ["dark {a} type beat", 60, "medium", "low", "whyAny6"],
  ["{a} type beat with hook", 52, "low", "low", "whyAny7"],
  ["{a} beat", 44, "low", "high", "whyAny8"],
];
const runFor = (query) =>
  SAMPLE_RUNS[query] || FALLBACK_SHAPES.map(([shape, ...rest]) => [shape.replace("{a}", query), ...rest]);
const SUGGESTIONS = ["future", "travis scott", "ken carson", "dark trap", "pluggnb"];
// "landing" keys for each level, so word order works in every language.
const DEMAND = { high: "landing.demandHigh", medium: "landing.demandMedium", low: "landing.demandLow" };
const COMPETITION = { high: "landing.competitionHigh", medium: "landing.competitionMedium", low: "landing.competitionLow" };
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

// A line with one [marked part] split into [before, marked, after], so a link or highlight can sit
// anywhere in the sentence and every language keeps its own word order.
const splitMarked = (text) => {
  const m = /^(.*?)\[(.*?)\](.*)$/s.exec(text);
  return m ? [m[1], m[2], m[3]] : [text, "", ""];
};

// ---- small hooks

/**
 * HOME copy from lib/seoModel.js. The prerendered homepage stays English for search engines, so in
 * English the seoModel text shows exactly as written; other languages swap in "landing" keys named
 * by the item (step_<id>_title, faq_<n>_q, ...). Prices, plan names and links are never translated.
 */
function useHomeText() {
  const { t, lang } = useI18n();
  return (key, english) => (lang === "en" ? english : t(`landing.${key}`));
}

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
  const { t } = useI18n();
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
  const chars = tagChars(tags.map((x) => x.tag));
  const detail = open == null ? null : tags[open];
  const pct = run.phase === "done" ? 100 : Math.round(((run.step + 0.5) / LOG_STEPS.length) * 100);

  return (
    <div className="lp-lab" onMouseMove={followPointer}>
      <div className="lp-lab-bar">
        <span className="lp-lab-title">{t("landing.labTitle")}</span>
      </div>

      <form
        className="lp-lab-form"
        onSubmit={(e) => {
          e.preventDefault();
          start(query);
        }}
      >
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("landing.labPlaceholder")} aria-label={t("landing.labAria")} maxLength={28} />
        <Button type="submit" className="smb-btn smb-btn--pri" disabled={run.phase === "running"}>
          <Sparkles className="h-4 w-4" />
          {t("landing.labTry")}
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
                {t(`landing.${line}`)}
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p className="lp-sample">{t("landing.sampleScores")}</p>
            <div className="lp-lab-tags" role="list">
              {tags.map((x, i) => (
                <button key={x.tag} type="button" role="listitem" className={`lp-tag ${open === i ? "is-active" : ""}`} style={{ animationDelay: `${i * 45}ms` }} onClick={() => setOpen(open === i ? null : i)}>
                  <i className={`tag-dot tag-dot--${x.demand}`} />
                  {x.tag}
                  <span>{x.score}</span>
                </button>
              ))}
            </div>
            {detail ? (
              <div className="lp-lab-detail" key={detail.tag}>
                <span className={`lp-lab-score ${detail.score >= 60 ? "smb-acc" : ""}`}>{detail.score}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap gap-2">
                    <span className={`smb-pill ${detail.demand === "high" ? "smb-pill--ok" : detail.demand === "low" ? "smb-pill--bad" : ""}`}>{t(DEMAND[detail.demand])}</span>
                    <span className={`smb-pill ${detail.competition === "low" ? "smb-pill--ok" : detail.competition === "high" ? "smb-pill--bad" : ""}`}>{t(COMPETITION[detail.competition])}</span>
                  </div>
                  <p>{t(`landing.${detail.why}`)}</p>
                </div>
              </div>
            ) : (
              <p className="smb-t3 text-xs">{t("landing.clickTag")}</p>
            )}
            <div className="smb-meter-row">
              <span className="smb-meter-label">{t("landing.tagLimit")}</span>
              <span className="smb-meter-value">{chars} / 500</span>
            </div>
          </>
        )}
      </div>
      <p className="lp-lab-note">{t("landing.labNote")}</p>
    </div>
  );
}

// ---- how it works: four steps you can click through

const VIEWS = [820, 1060, 740, 1290, 1010, 1180, 1590, 2100];

function StepPreview({ id }) {
  const { t } = useI18n();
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
              {t(`landing.${line}`)}
            </li>
          ))}
        </ul>
        <p className="smb-mono smb-t3 text-xs">{t("landing.generateMeta")}</p>
      </div>
    );
  }
  if (id === "review") {
    // [tag, score, demand key, competition key or null]
    const rows = [
      ["ken carson type beat", 91, "landing.demandHigh", "landing.competitionLow"],
      ["opium type beat", 84, "landing.demandHigh", "landing.competitionMedium"],
      ["destroy lonely type beat", 79, "landing.demandHigh", null],
      ["rage beat 2026", 66, "landing.demandSome", "landing.competitionLow"],
      ["free trap beat", 44, "landing.demandLow", "landing.competitionHigh"],
    ];
    return (
      <div className="lp-prev">
        <p className="lp-sample">{t("landing.sampleScores")}</p>
        {rows.map(([tag, score, demand, competition], i) => (
          <div key={tag} className="lp-rank" style={{ animationDelay: `${i * 90}ms` }}>
            <span className="smb-mono smb-t3">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="smb-meter-row">
                <span className="smb-mono truncate">{tag}</span>
                <span className="smb-mono lp-score">{score}</span>
              </span>
              <span className="smb-bar"><span className={`smb-bar-fill ${score >= 60 ? "smb-bar-fill--acc" : ""}`} style={{ width: `${score}%` }} /></span>
              <span className="smb-t3 text-xs">{competition ? `${t(demand)} · ${t(competition)}` : t(demand)}</span>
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
      <p className="lp-sample">{t("landing.exampleChannel")}</p>
      <div className="flex items-baseline gap-2">
        <span className="lp-big">{VIEWS[picked].toLocaleString()}</span>
        <span className="smb-t2 text-sm">{t("landing.views")}</span>
        <span className={`smb-mono ml-auto text-sm ${diff >= 0 ? "smb-acc" : "smb-danger"}`}>{t("landing.vsAverage", { diff: `${diff >= 0 ? "+" : "−"}${Math.abs(diff)}%` })}</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="lp-chart" role="img" aria-label={t("landing.chartAria")}>
        <line x1="10" x2={w - 10} y1={y(avg)} y2={y(avg)} stroke="var(--c-t3)" strokeDasharray="4 4" />
        <polyline points={VIEWS.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="var(--c-text)" strokeWidth="1.75" strokeLinejoin="round" />
        {VIEWS.map((v, i) => (
          <g key={i} onMouseEnter={() => setPicked(i)} onClick={() => setPicked(i)} style={{ cursor: "pointer" }}>
            <rect x={x(i) - 20} y="0" width="40" height={h} fill="transparent" />
            <circle cx={x(i)} cy={y(v)} r={i === picked ? 6 : 3.5} fill={i === picked ? "var(--c-bg)" : v >= avg ? "var(--c-text)" : "var(--c-danger)"} stroke={v >= avg ? "var(--c-text)" : "var(--c-danger)"} strokeWidth={i === picked ? 2.5 : 0} />
          </g>
        ))}
      </svg>
      <p className="smb-t3 text-xs">{t("landing.chartHint")}</p>
    </div>
  );
}

function HowItWorks() {
  const home = useHomeText();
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
              <b>{home(`step_${s.id}_title`, s.title)}</b>
              <span className="lp-how-body">{home(`step_${s.id}_body`, s.body)}</span>
            </span>
            {active === i && auto ? <i className="lp-how-timer" aria-hidden="true" /> : null}
          </button>
        )).flatMap((btn, i) => (i === active ? [btn, <div key="inline" className="lp-how-inline"><StepPreview id={step.id} /></div>] : [btn]))}
      </div>
      <div className="lp-how-stage" key={step.id} onMouseMove={followPointer}>
        <div className="lp-how-stage-head">
          <step.icon className="h-4 w-4" aria-hidden="true" />
          <span className="smb-mono">{home(`step_${step.id}_title`, step.title)}</span>
        </div>
        <StepPreview id={step.id} />
      </div>
    </div>
  );
}

// ---- Pros: drag your habits and watch the match change

function MatchDemo() {
  const { t } = useI18n();
  const [perWeek, setPerWeek] = useState(2);
  const [artistFirst, setArtistFirst] = useState(true);
  const [quotes, setQuotes] = useState(false);
  const match = Math.round(Math.min(1, perWeek / 6) * 50 + (artistFirst ? 28 : 0) + (quotes ? 22 : 0));
  const verdict = t(match >= 85 ? "landing.verdictSame" : match >= 60 ? "landing.verdictClose" : match >= 35 ? "landing.verdictHalf" : "landing.verdictFar");
  return (
    <div className="lp-match">
      <div className="lp-match-ring" style={{ "--p": match }}>
        <b>{match}%</b>
        <span>{t("landing.matchWord")}</span>
      </div>
      <div className="lp-match-controls">
        <b className="lp-match-verdict">{verdict}</b>
        <label className="lp-slider">
          <span className="smb-meter-row">
            <span>{t("landing.uploadsAWeek")}</span>
            <span className="smb-mono">{t("landing.youVsThem", { you: perWeek, them: 6 })}</span>
          </span>
          <input type="range" min="0" max="7" step="1" value={perWeek} onChange={(e) => setPerWeek(Number(e.target.value))} />
        </label>
        <button type="button" role="switch" aria-checked={artistFirst} className={`lp-toggle ${artistFirst ? "is-on" : ""}`} onClick={() => setArtistFirst((v) => !v)}>
          <i /> {t("landing.artistFirst")}
        </button>
        <button type="button" role="switch" aria-checked={quotes} className={`lp-toggle ${quotes ? "is-on" : ""}`} onClick={() => setQuotes((v) => !v)}>
          <i /> {t("landing.beatQuotes")}
        </button>
        <p className="smb-t3 text-xs">{t("landing.matchNote")}</p>
      </div>
    </div>
  );
}

// ---- pricing: say how much you upload, see the plan

function Pricing({ onStart }) {
  const { t } = useI18n();
  const home = useHomeText();
  const [uploads, setUploads] = useState(20);
  const [wantPro, setWantPro] = useState(false);
  const pick = wantPro || uploads > 50 ? "pro" : "plus";
  return (
    <>
      <div className="lp-calc">
        <label className="lp-slider">
          <span className="smb-meter-row">
            <span>{t("landing.uploadsPerMonth")}</span>
            <span className="smb-mono">{uploads >= 100 ? "100" : uploads}</span>
          </span>
          <input type="range" min="1" max="100" value={uploads} onChange={(e) => setUploads(Number(e.target.value))} />
        </label>
        <button type="button" role="switch" aria-checked={wantPro} className={`lp-toggle ${wantPro ? "is-on" : ""}`} onClick={() => setWantPro((v) => !v)}>
          <i /> {t("landing.wantPro")}
        </button>
        <p className="lp-calc-out">
          {t(pick === "pro" ? "landing.proFits" : "landing.plusFits")} {t("landing.stayFree")}
        </p>
      </div>
      <div className="lp-plans">
        {PLANS.map((plan) => (
          <div key={plan.id} className={`lp-plan ${plan.id === pick ? "is-pick" : "is-dim"}`} aria-current={plan.id === pick ? "true" : undefined} onMouseMove={followPointer}>
            {plan.id === pick ? (
              <div className="lp-plan-ribbon">
                <Check aria-hidden="true" />
                {t("landing.fitsYou")}
              </div>
            ) : null}
            <div className="lp-plan-head">
              <b>{plan.name}</b>
              {plan.id === "trial" ? <span className="smb-pill">{t("landing.startHere")}</span> : null}
            </div>
            <p className="lp-plan-price">
              {plan.price}
              <span>{home(`plan_${plan.id}_per`, plan.per)}</span>
            </p>
            <ul className="smb-checklist">
              {plan.lines.map((line, i) => (
                <li key={line}>
                  <Check aria-hidden="true" />
                  {home(`plan_${plan.id}_line${i + 1}`, line)}
                </li>
              ))}
            </ul>
            <Button onClick={onStart} variant={plan.id === pick ? "default" : "outline"} className={`smb-btn smb-btn--full ${plan.id === pick ? "smb-btn--pri" : "smb-btn--sec"}`}>
              {plan.id === "trial" ? t("landing.startFree") : t("landing.startWithPlan", { plan: plan.name })}
            </Button>
          </div>
        ))}
      </div>
    </>
  );
}

// ---- the page

const LandingPage = ({ setIsAuthenticated, onAuthOpen }) => {
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetSent, setResetSent] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { theme } = useTheme();
  const { t } = useI18n();
  const home = useHomeText();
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

  const openAuth = (mode) => {
    onAuthOpen?.(); // start fetching the Dashboard while they sign in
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
      setResetSent(response.data?.message || t("auth.resetSentDefault"));
    } catch (error) {
      const detail = error.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : t("auth.resetSendFailed"));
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
      toast.success(t(authMode === "login" ? "auth.welcomeBack" : "auth.welcomeNew"));
    } catch (error) {
      const detail = error.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : t("auth.authFailed"));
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
      toast.error(typeof detail === "string" ? detail : t("auth.googleOpenFailed"));
      setGoogleLoading(false);
    }
  };

  const scrollTo = (id) => (event) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  };
  const start = () => openAuth("register");
  const heroTitle = splitMarked(t("landing.heroTitle"));
  const freeLink = splitMarked(t("landing.noAccountFreeTags"));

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
        <a href="/" className="smb-brand lp-wordmark" aria-label={t("landing.homeAria")}><BrandLogo /></a>
        <nav className="lp-links" aria-label={t("landing.sectionsAria")}>
          <a href="#how" onClick={scrollTo("how")}>{t("landing.navHow")}</a>
          <a href="#features" onClick={scrollTo("features")}>{t("landing.navFeatures")}</a>
          <a href="#pros" onClick={scrollTo("pros")}>{t("landing.navPros")}</a>
          <a href="#pricing" onClick={scrollTo("pricing")}>{t("landing.navPricing")}</a>
          <Link to="/spotlight">{t("landing.navSpotlight")}</Link>
          <Link to="/free-tag-generator">{t("landing.navFreeTags")}</Link>
          <Link to="/free-beat-uploader">{t("landing.navFreeUploader")}</Link>
        </nav>
        <div className="lp-nav-actions">
          <LanguagePicker variant="compact" className="lp-lang" />
          {/* Log in is its own button so returning producers never land on the sign-up form first. */}
          <Button type="button" onClick={() => openAuth("login")} className="smb-btn smb-btn--sec smb-btn--sm lp-nav-login" data-testid="landing-log-in">
            {t("landing.logIn")}
          </Button>
          <Button onClick={start} className="smb-btn smb-btn--pri smb-btn--sm" data-testid="landing-get-started">
            {t("landing.getStarted")}
          </Button>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-copy">
          <p className="smb-eyebrow">{t("landing.heroEyebrow")}</p>
          <h1 className="lp-h1">
            {heroTitle[0]}<span>{heroTitle[1]}</span>{heroTitle[2]}
          </h1>
          <p className="lp-lede">{t("landing.heroLede")}</p>
          <div className="lp-cta">
            <Button onClick={start} className="smb-btn smb-btn--pri smb-btn--lg">
              {t("landing.startFree")} <ArrowRight className="h-4 w-4" />
            </Button>
            <a href="#how" onClick={scrollTo("how")} className="smb-btn smb-btn--sec smb-btn--lg">{t("landing.seeHow")}</a>
          </div>
          <button type="button" className="lp-login lp-hero-login" onClick={() => openAuth("login")} data-testid="landing-hero-log-in">
            {t("landing.haveAccount")}
          </button>
          <FreePlusOffer variant="strip" show="launch" placement="landing_hero" onSignup={start} signedIn={false} />
          <ul className="lp-ticks">
            <li><Check aria-hidden="true" /> {t("landing.tickNoCard")}</li>
            <li><Check aria-hidden="true" /> {t("landing.tickOwnChannel")}</li>
            <li><Check aria-hidden="true" /> {t("landing.tickPhone")}</li>
          </ul>
          <p className="smb-t2 lp-free-link">{freeLink[0]}<Link to="/free-tag-generator">{freeLink[1]}</Link>{freeLink[2]}</p>
          <ul className="lp-intent-links">
            {(HOME.intentLinks || []).map(([path, label], i) => (
              <li key={path}><Link to={path}>{home(`intent_${i + 1}`, label)}</Link></li>
            ))}
          </ul>
        </div>
        <TagLab />
      </section>

      {HOME.publicValue ? (
        <section className="lp-section" id="public" data-reveal>
          <div className="lp-section-head">
            <p className="smb-eyebrow">{HOME.publicValue.eyebrow}</p>
            <h2 className="lp-h2">{HOME.publicValue.title}</h2>
            <p className="smb-t2">{HOME.publicValue.body}</p>
          </div>
          <div className="lp-features">
            {HOME.publicValue.points.map((p) => (
              <article key={p.title} className="lp-feature">
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </article>
            ))}
          </div>
          <p className="smb-t2 lp-free-link">
            Prefer email? <Link to="/contact">Contact SendMyBeat</Link>.
          </p>
        </section>
      ) : null}

      <section className="lp-section" id="how" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">{t("landing.navHow")}</p>
          <h2 className="lp-h2">{t("landing.howTitle")}</h2>
          <p className="smb-t2">{t("landing.howSub")}</p>
        </div>
        <HowItWorks />
      </section>

      <section className="lp-section" id="features" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">{t("landing.featuresEyebrow")}</p>
          <h2 className="lp-h2">{t("landing.featuresTitle")}</h2>
        </div>
        <div className="lp-features">
          {FEATURES.map((f) => (
            <article key={f.title} className="lp-feature" onMouseMove={followPointer}>
              <span className="lp-feature-ico"><f.icon className="h-5 w-5" aria-hidden="true" /></span>
              <h3>{home(`feature_${f.id}_title`, f.title)}{f.pro ? <span className="lp-pro">Pro</span> : null}</h3>
              <p>{home(`feature_${f.id}_body`, f.body)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section lp-split" id="pros" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">{t("landing.navPros")}</p>
          <h2 className="lp-h2">{t("landing.prosTitle")}</h2>
          <p className="smb-t2">
            {t("landing.prosBody")}
          </p>
          <ul className="lp-ticks lp-ticks--col">
            <li><Check aria-hidden="true" /> {t("landing.prosTickFree")}</li>
            <li><Check aria-hidden="true" /> {t("landing.prosTickPro")}</li>
          </ul>
        </div>
        <MatchDemo />
      </section>

      <section className="lp-section" id="pricing" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">{t("landing.navPricing")}</p>
          <h2 className="lp-h2">{t("landing.pricingTitle")}</h2>
        </div>
        <FreePlusOffer variant="card" placement="landing_pricing" onSignup={start} signedIn={false} />
        <Pricing onStart={start} />
      </section>

      <section className="lp-section lp-faq-wrap" data-reveal>
        <div className="lp-section-head">
          <p className="smb-eyebrow">{t("landing.faqEyebrow")}</p>
          <h2 className="lp-h2">{t("landing.faqTitle")}</h2>
        </div>
        <div className="lp-faq">
          {FAQ.map(([q, a], i) => (
            <details key={q}>
              <summary>{home(`faq_${i + 1}_q`, q)}</summary>
              <p>{home(`faq_${i + 1}_a`, a)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="lp-final" data-reveal>
        <h2 className="lp-h2">{t("landing.finalTitle")}</h2>
        <p className="smb-t2">{t("landing.finalSub")}</p>
        <Button onClick={start} className="smb-btn smb-btn--pri smb-btn--lg">
          {t("landing.startFree")} <ArrowRight className="h-4 w-4" />
        </Button>
        <button type="button" className="lp-login" onClick={() => openAuth("login")}>{t("landing.haveAccount")}</button>
      </section>

      <Dialog open={isLoginOpen} onOpenChange={setIsLoginOpen}>
        <DialogContent className="lp-auth sm:max-w-md">
          <DialogHeader className="text-left">
            <span className="smb-wordmark lp-auth-mark">SENDMYBEAT</span>
            <DialogTitle className="lp-auth-title">
              {t(authMode === "login" ? "auth.titleLogin" : authMode === "forgot" ? "auth.titleForgot" : "auth.titleRegister")}
            </DialogTitle>
            <DialogDescription className="smb-t2">
              {t(authMode === "login" ? "auth.descLogin" : authMode === "forgot" ? "auth.descForgot" : "auth.descRegister")}
            </DialogDescription>
          </DialogHeader>

          {authMode === "forgot" ? (
            <>
              {resetSent ? (
                <p className="lp-auth-note smb-t2" role="status">{resetSent}</p>
              ) : (
                <form onSubmit={handleForgot} className="lp-auth-form">
                  <div className="lp-field">
                    <Label htmlFor="auth-reset-id">{t("auth.emailOrUsername")}</Label>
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
                    {isLoading ? t("auth.oneMoment") : t("auth.sendResetLink")}
                  </Button>
                </form>
              )}
              <p className="lp-auth-note smb-t2">
                {t("auth.googleNote")}
              </p>
              <p className="lp-auth-switch">
                <button type="button" onClick={() => { setAuthMode("login"); setResetSent(""); }}>{t("auth.backToLogin")}</button>
              </p>
            </>
          ) : (
          <>
          {/* Log in / Sign up switch at the top, so you can see which form you're on before typing. */}
          <div className="lp-auth-tabs" role="tablist" aria-label={t("auth.logIn") + " / " + t("auth.signUp")}>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === "login"}
              className={authMode === "login" ? "is-on" : ""}
              onClick={() => setAuthMode("login")}
              data-testid="auth-tab-login"
            >
              {t("auth.logIn")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === "register"}
              className={authMode === "register" ? "is-on" : ""}
              onClick={() => setAuthMode("register")}
              data-testid="auth-tab-signup"
            >
              {t("auth.signUp")}
            </button>
          </div>
          <Button type="button" onClick={continueWithGoogle} className="smb-btn smb-btn--pri smb-btn--lg smb-btn--full lp-google" disabled={googleLoading}>
            <GoogleMark />
            {googleLoading ? t("auth.openingGoogle") : t("auth.continueGoogle")}
          </Button>
          <p className="lp-auth-or smb-t2">
            {t(authMode === "login" ? "auth.orLoginEmail" : "auth.orSignupEmail")}
          </p>

          <form onSubmit={handleAuth} className="lp-auth-form">
            {authMode === "login" ? (
              <div className="lp-field">
                <Label htmlFor="auth-username">{t("auth.emailOrUsername")}</Label>
                <Input id="auth-username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="you@email.com" autoComplete="username" required />
              </div>
            ) : (
              <div className="lp-field">
                <Label htmlFor="auth-email">{t("auth.email")}</Label>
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
              <Label htmlFor="auth-password">{t("auth.password")}</Label>
              <Input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={authMode === "login" ? t("auth.password") : t("auth.passwordMin")}
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                minLength={authMode === "login" ? undefined : 8}
                required
              />
              {authMode === "register" ? (
                <span className="lp-field-hint smb-t2">{t("auth.pickNameNext")}</span>
              ) : null}
            </div>
            {authMode === "login" && (
              <button type="button" className="lp-forgot" onClick={() => { setResetIdentifier(username); setResetSent(""); setAuthMode("forgot"); }}>
                {t("auth.forgotPassword")}
              </button>
            )}
            <Button type="submit" className="smb-btn smb-btn--pri smb-btn--lg smb-btn--full" disabled={isLoading}>
              {isLoading ? t("auth.oneMoment") : authMode === "login" ? t("auth.logIn") : t("auth.createAccount")}
            </Button>
          </form>

          <p className="lp-auth-switch">
            {authMode === "login" ? (
              <>
                {t("auth.noAccountPrompt")} <button type="button" onClick={() => setAuthMode("register")}>{t("auth.signUp")}</button>
              </>
            ) : (
              <>
                {t("auth.haveAccountPrompt")} <button type="button" onClick={() => setAuthMode("login")}>{t("auth.logIn")}</button>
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
