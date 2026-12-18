import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { API } from "@/App";
import AppShell from "@/components/AppShell";
import BrandLogo from "@/components/BrandLogo";
import SpotlightParticles from "@/components/SpotlightParticles";
import ProducerAvatar from "@/components/spotlight/ProducerAvatar";
import { playableBeatUrl, spotlightRoleLabel } from "@/components/profile/SpotlightCard";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  BadgeCheck,
  ExternalLink,
  Flame,
  Gem,
  Heart,
  Music,
  Pause,
  Play,
  Share2,
  Trophy,
  UserPlus,
  UserCheck,
  Users,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";
import { getAuthToken, setReturnTo } from "@/lib/auth";
import { t as translateNow, useI18n } from "@/lib/i18n";
import { profileLinks } from "@/lib/underground";
import { shareProducerPage } from "@/lib/producerPage";
import "@/styles/underground.css";
import "@/styles/spotlight-board.css";
import "@/styles/producer-page.css";

// Every producer's own public page (/producer/:name): who they are, their Spotlight standing,
// their top beat, and with a YouTube channel its public numbers and graphs. Works signed out,
// so producers can share it anywhere.

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en");
const shortDay = (iso, lang = "en") => {
  if (!iso) return "";
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00Z` : iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(lang, { month: "short", day: "numeric" });
};

const niceMax = (v) => {
  if (v <= 0) return 10;
  const mag = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * mag >= v) || 10;
  return step * mag;
};

const errorText = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
};

// Channel totals day by day: one line, a crosshair and tooltip on hover or arrow keys.
function GrowthChart({ history, metric }) {
  const { t, lang } = useI18n();
  const box = useRef(null);
  const [hover, setHover] = useState(null);
  const points = history.map((h) => ({ day: h.day, value: Number(h[metric] || 0) }));
  const w = 640;
  const h = 200;
  const left = 52;
  const right = w - 12;
  const top = 14;
  const bottom = h - 26;
  const lo = Math.min(...points.map((p) => p.value));
  const hi = Math.max(...points.map((p) => p.value));
  // Totals only climb, so start the axis near the lowest day instead of 0, or the line is flat.
  const span = Math.max(hi - lo, Math.max(1, hi * 0.02));
  const min = Math.max(0, Math.floor(lo - span * 0.15));
  const max = min + niceMax(hi - min + span * 0.1);
  const x = (i) => (points.length === 1 ? (left + right) / 2 : left + (i / (points.length - 1)) * (right - left));
  const y = (v) => bottom - ((v - min) / (max - min)) * (bottom - top);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${path} L${x(points.length - 1).toFixed(1)},${bottom} L${x(0).toFixed(1)},${bottom} Z`;
  const label = { fill: "var(--c-t3)", fontSize: 11, fontFamily: "var(--font-mono)" };
  const sel = hover == null ? points.length - 1 : hover;
  const pick = (e) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || points.length < 2) return;
    const px = ((e.clientX - rect.left) / rect.width) * w;
    setHover(Math.max(0, Math.min(points.length - 1, Math.round(((px - left) / (right - left)) * (points.length - 1)))));
  };
  const ticks = [min, min + (max - min) / 2, max];
  const selPoint = points[sel];
  const tipX = x(sel);
  const tipLeft = tipX > w * 0.7;
  return (
    <div className="pp-chart-wrap">
      <svg
        ref={box}
        viewBox={`0 0 ${w} ${h}`}
        className="pp-chart"
        role="slider"
        tabIndex={0}
        aria-label={t(metric === "subscribers" ? "spotlight.ppSubsOverTime" : "spotlight.ppViewsOverTime")}
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={sel + 1}
        aria-valuetext={`${shortDay(selPoint?.day, lang)}: ${full.format(selPoint?.value || 0)}`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setHover(Math.min(points.length - 1, sel + 1));
          if (e.key === "ArrowLeft") setHover(Math.max(0, sel - 1));
        }}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke="var(--c-line-soft)" strokeWidth="1" />
            <text x={left - 8} y={y(v) + 4} textAnchor="end" style={label}>{compact.format(v)}</text>
          </g>
        ))}
        <text x={left} y={h - 6} style={label}>{shortDay(points[0]?.day, lang)}</text>
        {points.length > 1 ? <text x={right} y={h - 6} textAnchor="end" style={label}>{shortDay(points[points.length - 1]?.day, lang)}</text> : null}
        <path d={area} fill="var(--c-acc)" opacity="0.12" />
        <path d={path} fill="none" stroke="var(--c-acc)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <line x1={tipX} x2={tipX} y1={top} y2={bottom} stroke="var(--c-line)" strokeWidth="1" strokeDasharray="3 3" />
        <circle cx={tipX} cy={y(selPoint?.value || 0)} r="5" fill="var(--c-acc)" stroke="var(--c-card)" strokeWidth="2" />
      </svg>
      <div className={`pp-tip${tipLeft ? " pp-tip--left" : ""}`} style={{ left: `${(tipX / w) * 100}%` }} aria-hidden="true">
        <b>{full.format(selPoint?.value || 0)}</b>
        <span>{shortDay(selPoint?.day, lang)}</span>
      </div>
    </div>
  );
}

// Views on the newest uploads, oldest on the left. Hover or tap a bar for its title.
function UploadsChart({ uploads }) {
  const { t, lang } = useI18n();
  const [hover, setHover] = useState(null);
  const items = [...uploads].reverse();
  const w = 640;
  const h = 200;
  const left = 52;
  const right = w - 12;
  const top = 14;
  const bottom = h - 26;
  const max = niceMax(Math.max(...items.map((u) => u.views)));
  const slot = (right - left) / items.length;
  const bw = Math.min(42, slot - 6);
  const y = (v) => bottom - (v / max) * (bottom - top);
  const label = { fill: "var(--c-t3)", fontSize: 11, fontFamily: "var(--font-mono)" };
  const sel = hover;
  return (
    <div className="pp-chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="pp-chart" role="img" aria-label={t("spotlight.ppViewsPerUpload")} onPointerLeave={() => setHover(null)}>
        {[0, max / 2, max].map((v) => (
          <g key={v}>
            <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke="var(--c-line-soft)" strokeWidth="1" />
            <text x={left - 8} y={y(v) + 4} textAnchor="end" style={label}>{compact.format(v)}</text>
          </g>
        ))}
        {items.map((u, i) => {
          const cx = left + slot * i + slot / 2;
          const top0 = y(u.views);
          const bh = Math.max(2, bottom - top0);
          const r = Math.min(4, bh / 2, bw / 2);
          // A bar with rounded top corners, square on the baseline.
          const d = `M${cx - bw / 2},${bottom} V${bottom - bh + r} Q${cx - bw / 2},${bottom - bh} ${cx - bw / 2 + r},${bottom - bh} H${cx + bw / 2 - r} Q${cx + bw / 2},${bottom - bh} ${cx + bw / 2},${bottom - bh + r} V${bottom} Z`;
          return (
            <g key={u.url || i} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
              <rect x={left + slot * i} y={top} width={slot} height={bottom - top} fill="transparent" />
              <path d={d} fill="var(--c-acc)" opacity={sel == null || sel === i ? 1 : 0.45} />
            </g>
          );
        })}
        <text x={left} y={h - 6} style={label}>{shortDay(items[0]?.published_at, lang)}</text>
        <text x={right} y={h - 6} textAnchor="end" style={label}>{shortDay(items[items.length - 1]?.published_at, lang)}</text>
      </svg>
      {sel != null ? (
        <div
          className={`pp-tip${sel > items.length * 0.6 ? " pp-tip--left" : ""}`}
          style={{ left: `${((left + slot * sel + slot / 2) / w) * 100}%` }}
          aria-hidden="true"
        >
          <b>{t("spotlight.ppViewsN", { views: full.format(items[sel].views) })}</b>
          <span className="pp-tip-title">{items[sel].title}</span>
        </div>
      ) : null}
    </div>
  );
}

function YouTubeCard({ youtube }) {
  const { t, lang } = useI18n();
  const [metric, setMetric] = useState("subscribers");
  const history = youtube.history || [];
  const uploads = (youtube.uploads || []).filter((u) => u.url);
  return (
    <section className="smb-card pp-yt" aria-labelledby="pp-yt-title">
      <div className="smb-card-head">
        <h2 id="pp-yt-title" className="smb-card-title pp-yt-title">
          <Youtube className="h-5 w-5" aria-hidden="true" />
          {youtube.title || t("spotlight.ppYoutubeChannel")}
        </h2>
        {youtube.url ? (
          <a className="smb-btn smb-btn--sec smb-btn--sm" href={youtube.url} target="_blank" rel="noopener noreferrer nofollow">
            {t("spotlight.ppOpenChannel")} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : null}
      </div>
      <div className="pp-tiles pp-tiles--3">
        {[
          [t("spotlight.ppSubscribers"), youtube.subscribers],
          [t("spotlight.ppTotalViews"), youtube.views],
          [t("spotlight.ppVideos"), youtube.videos],
        ].map(([k, v]) => (
          <div key={k} className="pp-tile">
            <span>{k}</span>
            <b title={full.format(v || 0)}>{compact.format(v || 0)}</b>
          </div>
        ))}
      </div>

      <div className="pp-chart-block">
        <div className="pp-chart-head">
          <h3>{t("spotlight.ppGrowth")}</h3>
          <div className="pp-seg" role="group" aria-label={t("spotlight.ppGrowth")}>
            {[["subscribers", "spotlight.ppSubscribers"], ["views", "spotlight.ppTotalViews"]].map(([id, key]) => (
              <button key={id} type="button" className={metric === id ? "is-on" : ""} aria-pressed={metric === id} onClick={() => setMetric(id)}>
                {t(key)}
              </button>
            ))}
          </div>
        </div>
        {history.length >= 2 ? (
          <GrowthChart history={history} metric={metric} />
        ) : (
          <p className="smb-t3 text-sm pp-empty">
            {t("spotlight.ppGrowthFills", { day: shortDay(history[0]?.day, lang) || t("spotlight.ppToday") })}
          </p>
        )}
      </div>

      {uploads.length >= 2 ? (
        <div className="pp-chart-block">
          <div className="pp-chart-head">
            <h3>{t("spotlight.ppViewsPerUpload")}</h3>
            <span className="smb-t3 text-xs">{t("spotlight.ppNewestN", { n: uploads.length })}</span>
          </div>
          <UploadsChart uploads={uploads} />
        </div>
      ) : null}

      {uploads.length ? (
        <ul className="pp-uploads">
          {uploads.slice(0, 6).map((u) => (
            <li key={u.url}>
              <a href={u.url} target="_blank" rel="noopener noreferrer nofollow" className="pp-upload">
                {u.thumbnail ? <img src={u.thumbnail} alt="" loading="lazy" /> : <span className="pp-upload-ph"><Music className="h-4 w-4" /></span>}
                <span className="pp-upload-main">
                  <span className="pp-upload-title">{u.title}</span>
                  <span className="pp-upload-meta">{shortDay(u.published_at, lang)}</span>
                </span>
                <span className="pp-upload-num">{t("spotlight.ppViewsN", { views: compact.format(u.views || 0) })}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export default function ProducerPage() {
  const { t, lang } = useI18n();
  const { name } = useParams();
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAuthToken());
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [me, setMe] = useState(null);
  const [social, setSocial] = useState({ liked: false, following: false });
  const [busy, setBusy] = useState(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/producers/page/${encodeURIComponent(name || "")}`);
      setPage(response.data || null);
      setError(response.data ? null : translateNow("spotlight.producerNotFound"));
    } catch (err) {
      setError(err?.response?.status === 404 ? translateNow("spotlight.producerNotFound") : errorText(err, translateNow("spotlight.errLoadProducer")));
    } finally {
      setLoading(false);
    }
  }, [name]);

  useEffect(() => {
    load();
  }, [load]);

  // Opened from a scrolled Spotlight list, the page kept that scroll and hid its own header.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [name]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    axios.get(`${API}/auth/me`).then((r) => alive && setMe(r.data || null), () => {});
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);

  const profile = page?.profile;
  const mine = Boolean(me?.id && profile?.user_id && me.id === profile.user_id);

  useEffect(() => {
    if (!isAuthenticated || !profile?.user_id || mine) return undefined;
    let alive = true;
    axios.get(`${API}/producers/me/social`).then(
      (r) => alive && setSocial({ liked: (r.data?.liked || []).includes(profile.user_id), following: (r.data?.following || []).includes(profile.user_id) }),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [isAuthenticated, profile?.user_id, mine]);

  // RouteMeta gives unknown paths the homepage title; this page names its producer.
  useEffect(() => {
    if (!profile?.username) return;
    document.title = `${profile.username} · Producer on SendMyBeat`;
    const description = document.head.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", (profile.bio || `${profile.username}'s beats, Spotlight rank and channel stats on SendMyBeat.`).slice(0, 160));
  }, [profile]);

  useEffect(() => () => audioRef.current?.pause(), []);

  const share = async () => {
    const result = await shareProducerPage(profile, { title: `${profile.username} on SendMyBeat` });
    if (result === "copied") toast.success(t("spotlight.linkCopied"));
    else if (result === "failed") toast.error(t("spotlight.errCopyAddressBar"));
  };

  const toggle = async (kind) => {
    if (!isAuthenticated) {
      setReturnTo(window.location.pathname);
      navigate("/?signup=1");
      return;
    }
    const state = kind === "like" ? "liked" : "following";
    const on = !social[state];
    setBusy(kind);
    try {
      const r = await axios({ method: on ? "post" : "delete", url: `${API}/producers/${profile.user_id}/${kind}` });
      setSocial((s) => ({ ...s, [state]: on }));
      const count = kind === "like" ? r.data?.app_likes : r.data?.followers;
      if (typeof count === "number") setPage((p) => ({ ...p, profile: { ...p.profile, [kind === "like" ? "app_likes" : "followers"]: count } }));
    } catch (err) {
      toast.error(errorText(err, t("spotlight.errGeneric")));
    } finally {
      setBusy(null);
    }
  };

  const topBeatUrl = (profile?.top_beat?.url || profile?.top_beat_url || "").trim();
  const audioUrl = profile ? playableBeatUrl(profile) : null;
  const playBeat = () => {
    if (!audioUrl) {
      if (/^https:\/\//i.test(topBeatUrl)) window.open(topBeatUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio(audioUrl);
      audioRef.current.addEventListener("ended", () => setPlaying(false));
    }
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play().then(() => setPlaying(true), () => toast.error(t("spotlight.errPlayBeat")));
    }
  };

  const connectYouTube = async () => {
    try {
      // The page shows channel stats, so this asks Google only for read access (one Allow).
      const response = await axios.get(`${API}/youtube/auth-url`, { params: { stats: true } });
      if (response.data?.auth_url) {
        setReturnTo(window.location.pathname);
        window.location.href = response.data.auth_url;
        return;
      }
      toast.error(t("spotlight.errConnectGoogle"));
    } catch (err) {
      toast.error(errorText(err, t("spotlight.errConnectGoogle")));
    }
  };

  const links = useMemo(() => profileLinks(profile?.social_links), [profile?.social_links]);
  const days = profile?.total_days_completed || 0;
  const memberSince = page?.member_since ? new Date(page.member_since).toLocaleDateString(lang, { month: "short", year: "numeric" }) : null;

  const body = (
    <div className="ug-page pp-page">
      <Button type="button" variant="ghost" className="smb-btn smb-btn--ghost smb-btn--sm ug-back" onClick={() => navigate("/spotlight")}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("spotlight.backToSpotlight")}
      </Button>
      {loading ? (
        <section className="smb-card"><p className="smb-t3 text-sm">{t("spotlight.loading")}</p></section>
      ) : error || !profile ? (
        <section className="smb-card">
          <h1 className="smb-card-title">{error || t("spotlight.producerNotFound")}</h1>
          <p className="smb-t2">{t("spotlight.ppNotFoundLead")}</p>
          <div><Button className="smb-btn smb-btn--pri" onClick={() => navigate("/spotlight")}>{t("spotlight.openSpotlight")}</Button></div>
        </section>
      ) : (
        <>
          <article className="smb-card ug-profile">
            <div className="ug-banner">{profile.banner_url ? <img src={profile.banner_url} alt="" /> : null}</div>
            <div className="ug-body">
              <div className="ug-head">
                <ProducerAvatar producer={profile} size={96} className="ug-avatar pp-avatar" />
                <div className="ug-titles">
                  <span className="smb-eyebrow">
                    {page.underground_path ? <Gem className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                    {page.rank ? t("spotlight.ppRankOn", { rank: page.rank }) : t("spotlight.ppProducerOn")}
                  </span>
                  <h1 className="ug-name">
                    {profile.username}
                    {profile.verified ? <BadgeCheck className="h-6 w-6" aria-label={t("spotlight.verified")} /> : null}
                  </h1>
                  <span className="pp-sub">
                    {spotlightRoleLabel(profile.role_tag)} · {t("spotlight.tierName", { tier: profile.spotlight_tier })}
                    {memberSince ? ` · ${t("spotlight.ppMemberSince", { date: memberSince })}` : ""}
                  </span>
                </div>
                <div className="pp-acts">
                  {mine ? (
                    <Button className="smb-btn smb-btn--sec smb-btn--sm" onClick={() => navigate("/spotlight?edit=1")}>{t("spotlight.editMyProfileLower")}</Button>
                  ) : (
                    <>
                      <button type="button" className={`smb-btn smb-btn--sm ${social.following ? "smb-btn--sec" : "smb-btn--pri"}`} disabled={busy === "follow"} onClick={() => toggle("follow")} aria-pressed={social.following}>
                        {social.following ? <UserCheck className="h-4 w-4" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
                        {social.following ? t("spotlight.ppFollowing") : t("spotlight.ppFollow")}
                      </button>
                      <button type="button" className={`smb-btn smb-btn--sec smb-btn--sm pp-like${social.liked ? " is-on" : ""}`} disabled={busy === "like"} onClick={() => toggle("like")} aria-pressed={social.liked} aria-label={t("spotlight.ppLike")}>
                        <Heart className="h-4 w-4" aria-hidden="true" fill={social.liked ? "currentColor" : "none"} />
                        {compact.format(profile.app_likes || 0)}
                      </button>
                    </>
                  )}
                  <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={share}>
                    <Share2 className="h-4 w-4" aria-hidden="true" /> {t("spotlight.ppShare")}
                  </button>
                </div>
              </div>
              {profile.bio ? <p className="ug-bio">{profile.bio}</p> : null}
              {profile.tags?.length ? (
                <div className="ug-row">{profile.tags.map((tag) => <span key={tag} className="smb-pill">{tag}</span>)}</div>
              ) : null}
              {links.length ? (
                <div className="ug-row">
                  {links.map((link) => (
                    <a key={link.key} href={link.url} target="_blank" rel="noopener noreferrer nofollow" className="smb-btn smb-btn--sec smb-btn--sm">
                      {link.label} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          </article>

          <section className="pp-tiles" aria-label={t("spotlight.ppStats")}>
            {[
              [Trophy, t("spotlight.ppRank"), page.rank ? `#${page.rank}` : "–"],
              [Flame, t("spotlight.statStreak"), t("spotlight.ppDaysN", { n: profile.current_streak })],
              [Flame, t("spotlight.statBest"), t("spotlight.ppDaysN", { n: profile.longest_streak })],
              [Users, t("spotlight.ppFollowers"), compact.format(profile.followers || 0)],
            ].map(([Icon, k, v]) => (
              <div key={k} className="pp-tile">
                <span><Icon className="h-3.5 w-3.5" aria-hidden="true" /> {k}</span>
                <b>{v}</b>
              </div>
            ))}
          </section>

          {topBeatUrl || page.top_beats?.length ? (
            <section className="smb-card">
              <h2 className="smb-card-title">{t("spotlight.topBeat")}</h2>
              {topBeatUrl ? (
                <button type="button" className="ug-beat pp-topbeat" onClick={playBeat}>
                  {playing ? <Pause className="h-4 w-4 flex-none" aria-hidden="true" /> : <Play className="h-4 w-4 flex-none" aria-hidden="true" />}
                  <span>{profile.top_beat?.title || (audioUrl ? t("spotlight.playTopBeat") : t("spotlight.openTopBeat"))}</span>
                  {audioUrl ? null : <ExternalLink className="h-3.5 w-3.5 flex-none" aria-hidden="true" />}
                </button>
              ) : null}
              {!page.youtube && page.top_beats?.length && !topBeatUrl ? (
                <ul className="ug-beats">
                  {page.top_beats.map((b) => (
                    <li key={b.url}>
                      <a className="ug-beat" href={b.url} target="_blank" rel="noopener noreferrer nofollow">
                        <Music className="h-4 w-4 flex-none" aria-hidden="true" />
                        <span>{b.title || t("spotlight.topBeat")}</span>
                        <ExternalLink className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          {page.youtube ? (
            <YouTubeCard youtube={page.youtube} />
          ) : mine ? (
            <section className="smb-card">
              <h2 className="smb-card-title pp-yt-title"><Youtube className="h-5 w-5" aria-hidden="true" /> {t("spotlight.ppConnectTitle")}</h2>
              <p className="smb-t2">{t("spotlight.ppConnectLead")}</p>
              <div><Button className="smb-btn smb-btn--pri" onClick={connectYouTube}>{t("spotlight.ppConnectButton")}</Button></div>
            </section>
          ) : null}

          {page.underground_path ? (
            <section className="smb-card pp-ug">
              <Gem className="h-5 w-5" aria-hidden="true" />
              <p className="smb-t2">{t("spotlight.ppUndergroundLead")}</p>
              <Button className="smb-btn smb-btn--sec smb-btn--sm" onClick={() => navigate(page.underground_path)}>{t("spotlight.ppUndergroundOpen")}</Button>
            </section>
          ) : null}

          <p className="smb-t3 text-xs pp-foot">{t("spotlight.ppDaysOn", { days })}</p>
        </>
      )}
    </div>
  );

  if (isAuthenticated) {
    return (
      <div className="min-h-screen dashboard-parallax-bg">
        <SpotlightParticles />
        <AppShell
          active="spotlight"
          onSelect={(id) => navigate(id === "spotlight" ? "/spotlight" : `/dashboard?tab=${id}`)}
          title={profile?.username || t("spotlight.spotlight")}
          crumb={t("spotlight.ppCrumb")}
          onAdmin={(path) => navigate(path)}
        >
          {body}
        </AppShell>
      </div>
    );
  }

  return (
    <div className="min-h-screen dashboard-parallax-bg">
      <SpotlightParticles />
      <header className="spotlight-public-nav">
        <a href="/" className="smb-brand" aria-label={t("spotlight.homeAria")}><BrandLogo /></a>
        <div className="flex gap-2">
          <Button onClick={() => navigate("/spotlight")} className="smb-btn smb-btn--sec smb-btn--sm">{t("spotlight.spotlight")}</Button>
          <Button onClick={() => navigate("/?signup=1")} className="smb-btn smb-btn--pri smb-btn--sm">{t("spotlight.ppGetYours")}</Button>
        </div>
      </header>
      <main className="spotlight-public-main">{body}</main>
    </div>
  );
}
