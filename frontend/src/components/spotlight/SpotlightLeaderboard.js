import React from "react";
import { BadgeCheck, BarChart3, Eye, Flame, Loader2, Music, Pause, Play, Trophy, UserRound } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import ProducerAvatar from "@/components/spotlight/ProducerAvatar";
import { playableBeatUrl, spotlightRoleLabel } from "@/components/profile/SpotlightCard";

const idOf = (p) => p?.user_id || p?.underground_id || p?.id;

// The Spotlight leaderboard: one simple row per producer, and tapping a row opens it in
// place with their numbers, top beats and buttons. Ranks 1 to 3 get gold, silver and bronze.
export default function SpotlightLeaderboard({
  producers,
  openId,
  onToggle,
  stats,
  statsLoading,
  beatPlayer,
  onBeat,
  onFullProfile,
  meId,
  showRank = true,
  metric = "streak",
}) {
  const { t } = useI18n();
  if (!producers.length) return null;
  return (
    <ol className="sp-lb" role="list">
      {producers.map((p, i) => {
        const id = idOf(p);
        const open = openId === id;
        const rank = i + 1;
        const medal = showRank && rank <= 3 ? ` sp-lb-row--m${rank}` : "";
        const hasBeat = Boolean(p.top_beat_url || p.top_beat?.url);
        const playing = beatPlayer?.id === id;
        const loadingBeat = playing && beatPlayer?.state === "loading";
        const verified = p.role_tag === "Verified" || p.role_tag === "Creator";
        const days = p.total_days_completed || 0;
        const right = metric === "days" ? days : p.current_streak || 0;
        return (
          <li key={id} className={`sp-lb-row${medal}${open ? " is-open" : ""}${meId && id === meId ? " is-me" : ""}`}>
            <div className="sp-lb-head">
              <button type="button" className="sp-lb-main" onClick={() => onToggle(p)} aria-expanded={open}>
                {showRank ? <span className="sp-lb-rank">{rank}</span> : null}
                <ProducerAvatar producer={p} size={38} />
                <span className="sp-lb-id">
                  <span className="sp-lb-name">
                    {p.username}
                    {verified ? <BadgeCheck className="sp-lb-check" aria-label={t("spotlight.verified")} /> : null}
                  </span>
                  <span className="sp-lb-meta">
                    {p.underground ? t("spotlight.undergroundVerified") : `${spotlightRoleLabel(p.role_tag)} · ${t("spotlight.daysOnSmb", { days })}`}
                  </span>
                </span>
                <span className="sp-lb-streak" title={metric === "days" ? t("spotlight.statDays") : t("spotlight.statStreak")}>
                  <Flame aria-hidden="true" />
                  {right}
                  <small>{t("spotlight.miniDaysShort")}</small>
                </span>
                {p.spotlight_tier ? <span className={`sp-lb-tier sp-lb-tier--${String(p.spotlight_tier).toLowerCase()}`}>{p.spotlight_tier}</span> : null}
              </button>
              {hasBeat ? (
                <button
                  type="button"
                  className={`sp-lb-beat${playing ? " is-playing" : ""}`}
                  onClick={() => onBeat(p)}
                  aria-label={playing ? t("spotlight.pauseTopBeat") : t("spotlight.playTopBeat")}
                >
                  {loadingBeat ? <Loader2 className="animate-spin" /> : playing ? <Pause /> : <Music />}
                  <span>{playing ? t("spotlight.playing") : t("spotlight.topBeat")}</span>
                </button>
              ) : null}
            </div>
            {open ? (
              <div className="sp-lb-open">
                {statsLoading && !stats ? (
                  <p className="sp-lb-wait"><Loader2 className="animate-spin" /> {t("spotlight.loadingStats")}</p>
                ) : (
                  <>
                    <div className="sp-lb-tiles">
                      {[
                        [Flame, t("spotlight.statStreak"), stats?.stats?.current_streak ?? p.current_streak ?? 0],
                        [Trophy, t("spotlight.statBest"), stats?.stats?.longest_streak ?? 0],
                        [Eye, t("spotlight.statViews"), stats?.stats?.views ?? 0],
                        [BarChart3, t("spotlight.statLikes"), stats?.stats?.likes ?? 0],
                      ].map(([Icon, label, value]) => (
                        <div key={label} className="sp-lb-tile">
                          <span><Icon aria-hidden="true" /> {label}</span>
                          <b>{Number(value).toLocaleString()}</b>
                        </div>
                      ))}
                    </div>
                    <p className="sp-lb-line">
                      {t("spotlight.tierName", { tier: p.spotlight_tier || "Bronze" })} · {t("spotlight.score", { score: p.spotlight_score || 0 })}
                      {stats?.channel?.performance ? ` · ${t("spotlight.subsShort", { subs: Number(stats.channel.performance.subscriber_count || 0).toLocaleString() })}` : ""}
                    </p>
                    {(stats?.top_beats || []).length > 0 ? (
                      <div className="sp-lb-beats">
                        <p className="sp-lb-k">{t("spotlight.topBeats")}</p>
                        {stats.top_beats.slice(0, 3).map((song, idx) => {
                          const href = song?.url ? (/^https?:\/\//i.test(song.url) ? song.url : `https://${song.url}`) : null;
                          const label = song?.title || t("spotlight.topBeatN", { n: idx + 1 });
                          return href ? (
                            <a key={`b-${idx}`} href={href} target="_blank" rel="noreferrer" className="sp-lb-song">
                              <Play aria-hidden="true" /> <span>{label}</span>
                            </a>
                          ) : (
                            <span key={`b-${idx}`} className="sp-lb-song"><Play aria-hidden="true" /> <span>{label}</span></span>
                          );
                        })}
                      </div>
                    ) : null}
                    <div className="sp-lb-acts">
                      {hasBeat ? (
                        <button type="button" className="smb-btn smb-btn--pri smb-btn--sm" onClick={() => onBeat(p)}>
                          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                          {playing ? t("spotlight.pauseTopBeat") : playableBeatUrl(p) ? t("spotlight.playTopBeat") : t("spotlight.openTopBeat")}
                        </button>
                      ) : null}
                      <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={() => onFullProfile(p)}>
                        <UserRound className="h-4 w-4" /> {t("spotlight.fullProfile")}
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
