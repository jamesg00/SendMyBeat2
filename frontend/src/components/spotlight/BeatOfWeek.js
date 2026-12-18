import React, { useState } from "react";
import { Award, ExternalLink, Play, UserRound } from "lucide-react";
import ProducerAvatar from "@/components/spotlight/ProducerAvatar";
import { useI18n } from "@/lib/i18n";
import "@/styles/beat-of-week.css";

// Only these hosts are ever put in the player or behind the YouTube button.
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

// Same rules as the server: a youtube.com/watch, youtu.be, /shorts, /embed or /live video link.
export function youtubeVideoId(raw) {
  let text = String(raw || "").trim();
  if (!text || text.length > 500) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `https://${text}`;
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let id = null;
  if (host === "youtu.be") id = parts[0];
  else if (["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(host)) {
    if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (parts.length >= 2 && ["shorts", "embed", "live", "v"].includes(parts[0])) id = parts[1];
  }
  return id && VIDEO_ID_RE.test(id) ? id : null;
}

export function beatOfWeekVideo(feature) {
  const id = String(feature?.video_id || "");
  if (!VIDEO_ID_RE.test(id)) return null;
  return {
    id,
    embed: `https://www.youtube-nocookie.com/embed/${id}`,
    watch: `https://www.youtube.com/watch?v=${id}`,
    // maxres is true 16:9 when YouTube has it; hqdefault is 4:3 with letterbox bars.
    thumb: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
    thumbFallback: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  };
}

// The admin's pick for the week: the producer's video plays right here, with a shout-out to them.
// The video loads only once someone presses play, so Spotlight stays fast.
// `slim` shows a short gold-edged row (thumbnail, title, buttons) that opens up to the
// full player once someone presses play.
export default function BeatOfWeek({ feature, onOpenProducer, preview = false, slim = false }) {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const video = beatOfWeekVideo(feature);
  if (!video) return null;
  const name = feature.username || t("spotlight.producer");
  const title = (feature.title || "").trim();

  const openProducer = () => {
    if (!preview && feature.user_id) onOpenProducer?.({ user_id: feature.user_id, username: feature.username || "", avatar_url: feature.avatar_url });
  };

  return (
    <article className={`bow-card${slim && !playing ? " bow-card--slim" : ""}`} aria-label={t("spotlight.beatOfWeek")}>
      <div className="bow-player">
        {playing && !preview ? (
          <iframe
            src={`${video.embed}?autoplay=1&rel=0&modestbranding=1`}
            title={title ? `${title} · ${name}` : t("spotlight.beatOfWeekBy", { name })}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button type="button" className="bow-poster" onClick={() => setPlaying(true)} aria-label={t("spotlight.playBeatOfWeek")} disabled={preview}>
            <img
              src={video.thumb}
              alt=""
              loading="lazy"
              onError={(e) => {
                if (e.currentTarget.src !== video.thumbFallback) e.currentTarget.src = video.thumbFallback;
              }}
              onLoad={(e) => {
                // A missing maxresdefault comes back as a 120x90 grey placeholder, not an error.
                const img = e.currentTarget;
                if (img.naturalWidth <= 120 && video.thumbFallback && img.src !== video.thumbFallback) img.src = video.thumbFallback;
              }}
            />
            <span className="bow-play" aria-hidden="true"><Play className="h-7 w-7" fill="currentColor" /></span>
          </button>
        )}
      </div>

      <div className="bow-body">
        <p className="bow-eyebrow">
          <Award className="h-4 w-4" aria-hidden="true" /> {t("spotlight.beatOfWeek")}
        </p>
        {title ? <h3 className="bow-title">{title}</h3> : null}
        <button type="button" className="bow-producer" onClick={openProducer} disabled={preview || !feature.user_id}>
          <ProducerAvatar producer={{ user_id: feature.user_id, username: name, avatar_url: feature.avatar_url }} size={36} className="bow-avatar" />
          <span className="min-w-0">
            <span className="bow-by">{t("spotlight.beatOfWeekProducedBy")}</span>
            <b className="bow-name">{name}</b>
          </span>
        </button>
        <p className="bow-shout">{t("spotlight.beatOfWeekShoutout", { name })}</p>
        {feature.note ? <blockquote className="bow-note">{feature.note}</blockquote> : null}
        <div className="bow-actions">
          {!playing ? (
            <button type="button" className="smb-btn smb-btn--pri smb-btn--sm" onClick={() => setPlaying(true)} disabled={preview}>
              <Play className="h-4 w-4" aria-hidden="true" /> {t("spotlight.playBeat")}
            </button>
          ) : null}
          <a className="smb-btn smb-btn--sec smb-btn--sm" href={video.watch} target="_blank" rel="noreferrer">
            <ExternalLink className="h-4 w-4" aria-hidden="true" /> {t("spotlight.watchOnYouTube")}
          </a>
          {feature.user_id ? (
            <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={openProducer} disabled={preview}>
              <UserRound className="h-4 w-4" aria-hidden="true" /> {t("spotlight.seeTheirProfile")}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
