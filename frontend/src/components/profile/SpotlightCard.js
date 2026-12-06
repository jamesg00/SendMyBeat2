import React from "react";
import { BadgeCheck, Loader2, Music, Pause, Youtube } from "lucide-react";
import { DEFAULT_AVATAR_URL } from "@/components/profile/avatarChoices";
import { useI18n } from "@/lib/i18n";

// A top beat that is an audio file (uploaded in the app, or a direct .mp3/.wav… link) plays
// right on the page; YouTube and other pages still open in a new tab.
const AUDIO_FILE_RE = /\.(mp3|m4a|wav|aac|ogg|flac)(\?|#|$)/i;
export function playableBeatUrl(producer) {
  const beat = producer?.top_beat;
  const url = (beat?.url || producer?.top_beat_url || "").trim();
  if (!url) return null;
  if (beat?.kind === "audio" || /\/top-beat\/audio/.test(url) || AUDIO_FILE_RE.test(url)) return url;
  return null;
}

export const spotlightRoleLabel = (roleTag) => (roleTag === "Verified" ? "Blue Magic" : roleTag || "Newbie");

// Producer tile for Spotlight shelves / editor preview.
// `layout="shelf"` = horizontal rail tile (default on Spotlight).
// `layout="card"` = compact block for the profile-editor preview.
export default function SpotlightCard({
  producer,
  badge,
  preview = false,
  layout = "shelf",
  onOpen,
  beatActive = false,
  beatLoading = false,
  onBeat,
}) {
  const { t } = useI18n();
  const open = () => onOpen?.(producer);
  const hasBeat = Boolean(producer.top_beat_url || producer.top_beat?.url);
  const playable = Boolean(playableBeatUrl(producer));
  const interactive = !preview && Boolean(onOpen);
  const underground = Boolean(producer.underground);
  const sampleCount = (producer.samples || []).length;
  const isCard = layout === "card";
  const isShelf = !isCard;

  const badgeLabel =
    badge === "featured"
      ? t("spotlight.badgeFeatured")
      : badge === "trending"
        ? t("spotlight.badgeTrending")
        : badge === "new"
          ? t("spotlight.badgeNew")
          : badge === "bow"
            ? t("spotlight.badgeBeatOfWeek")
            : null;

  const meta = underground ? (
    t("spotlight.undergroundVerified")
  ) : (
    <>
      {badgeLabel ? `${badgeLabel} · ` : ""}
      {t("spotlight.tierLower", { tier: producer.spotlight_tier || "Bronze" })} · {spotlightRoleLabel(producer.role_tag)}
    </>
  );

  const beatControl = hasBeat ? (
    preview ? (
      <span className="sp-card-beat">
        <Music className="h-3.5 w-3.5" />
        {t("spotlight.topBeat")}
      </span>
    ) : (
      <button
        type="button"
        className={`sp-card-beat${beatActive ? " is-playing" : ""}`}
        aria-pressed={playable ? beatActive : undefined}
        aria-label={playable ? (beatActive ? t("spotlight.pauseTopBeat") : t("spotlight.playTopBeat")) : t("spotlight.openTopBeat")}
        onClick={(e) => {
          e.stopPropagation();
          onBeat?.(producer);
        }}
      >
        {beatActive && beatLoading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : beatActive ? (
          <Pause className="h-3.5 w-3.5" />
        ) : (
          <Music className="h-3.5 w-3.5" />
        )}
        {beatActive ? (beatLoading ? t("spotlight.loading") : t("spotlight.playing")) : t("spotlight.topBeat")}
      </button>
    )
  ) : underground ? (
    <span className="sp-card-beat sp-card-beat--quiet">{t("spotlight.viewProfile")}</span>
  ) : null;

  const stats = underground ? (
    sampleCount > 0 || hasBeat ? (
      <span>
        <b>{Math.max(sampleCount, hasBeat ? 1 : 0)}</b>{" "}
        {Math.max(sampleCount, hasBeat ? 1 : 0) === 1 ? t("spotlight.beatOne") : t("spotlight.beatOther")}
      </span>
    ) : (
      <span className="sp-card-foot-note">{t("spotlight.industryPick")}</span>
    )
  ) : (
    <>
      <span>
        <b>{producer.current_streak || 0}</b> {t("spotlight.dayStreak")}
      </span>
      <span>
        <b>{producer.total_days_completed || 0}</b> {t("spotlight.days")}
      </span>
      {!isShelf ? (
        <span>
          <b>{producer.likes || 0}</b> {t("spotlight.likes")}
        </span>
      ) : null}
    </>
  );

  return (
    <article
      className={[
        "sp-card",
        isCard ? "sp-card--block" : "sp-card--shelf",
        producer.featured || badge === "bow" ? "sp-card--featured" : "",
        preview ? "sp-card--preview" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? open : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                open();
              }
            }
          : undefined
      }
    >
      <div className="sp-card-avatar-wrap">
        <img src={producer.avatar_url || DEFAULT_AVATAR_URL} alt="" className="sp-card-avatar" loading="lazy" />
      </div>

      <div className="sp-card-main">
        <div className="sp-card-identity">
          <div className={`sp-card-name-row${isShelf ? "" : " flex items-start gap-2 min-w-0"}`}>
            <h3 className="sp-card-name">{producer.username}</h3>
            {producer.verification_status === "approved" ? (
              <BadgeCheck className="h-4 w-4 flex-shrink-0" aria-label={t("spotlight.verified")} />
            ) : null}
            {producer.social_links?.youtube &&
              (preview ? (
                <span
                  className="spotlight-yt-link inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full"
                  aria-label={t("spotlight.youtubeLink")}
                >
                  <Youtube className="h-3.5 w-3.5" />
                </span>
              ) : (
                <a
                  href={producer.social_links.youtube}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="spotlight-yt-link inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full"
                  aria-label={t("spotlight.onYouTube", { name: producer.username })}
                >
                  <Youtube className="h-3.5 w-3.5" />
                </a>
              ))}
          </div>
          <p className="sp-card-meta">{meta}</p>
        </div>
        {/* Shelf tiles stay circle-first — bio/tags only on the editor block preview. */}
        {isCard ? (
          <>
            <p className="sp-card-bio">{producer.bio || t("spotlight.noBio")}</p>
            {producer.tags?.length ? (
              <div className="sp-card-tags">
                {producer.tags.slice(0, 4).map((tag) => (
                  <span key={tag} className="smb-pill">
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
        <div className="sp-card-foot">
          {stats}
          {beatControl}
        </div>
      </div>
    </article>
  );
}
