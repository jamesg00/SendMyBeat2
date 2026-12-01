import React, { useRef } from "react";
import { CalendarClock, ImagePlus, ListMusic, Languages, X } from "lucide-react";
import { t as translateNow, useI18n } from "@/lib/i18n";

// Publishing extras under Details: schedule, artist playlist, custom thumbnail and language.
// The server checks every value again; anything that fails after the video is up only warns.

// Labels are translation keys, looked up at render.
export const LANGUAGES = [
  { value: "", label: "studio.langNotSet" },
  { value: "en", label: "studio.langEnglish" },
  { value: "es", label: "studio.langSpanish" },
  { value: "pt", label: "studio.langPortuguese" },
  { value: "fr", label: "studio.langFrench" },
  { value: "de", label: "studio.langGerman" },
  { value: "it", label: "studio.langItalian" },
  { value: "ja", label: "studio.langJapanese" },
  { value: "ko", label: "studio.langKorean" },
  { value: "hi", label: "studio.langHindi" },
];

// "2026-12-01T18:00" in the viewer's time, 15 minutes from now at the earliest.
const toLocalInput = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const scheduleError = (value) => {
  if (!value) return "";
  const when = new Date(value);
  if (Number.isNaN(when.getTime())) return translateNow("studio.schedulePickDate");
  if (when.getTime() < Date.now() + 15 * 60 * 1000) return translateNow("studio.scheduleTooSoon");
  if (when.getTime() > Date.now() + 180 * 24 * 3600 * 1000) return translateNow("studio.scheduleTooFar");
  return "";
};

const PublishOptions = ({
  publishAt,
  setPublishAt,
  playlistMode,
  setPlaylistMode,
  defaultLanguage,
  setDefaultLanguage,
  thumbnailName,
  onPickThumbnail,
  onClearThumbnail,
  uploadingThumbnail = false,
  playlistsAllowed = false,
  customThumbnailsAllowed = null,
  onAllowPlaylists,
  hasTagRun = false,
  locked = false,
}) => {
  const { t } = useI18n();
  const thumbInput = useRef(null);
  const scheduling = Boolean(publishAt);
  const error = scheduleError(publishAt);
  const minValue = toLocalInput(new Date(Date.now() + 16 * 60 * 1000));

  return (
    // A fieldset, so `locked` (while the video renders) turns off every option at once.
    <fieldset className="po us-lock" aria-label={t("studio.publishing")} disabled={locked}>
      <div className="po-row">
        <span className="po-icon" aria-hidden="true"><CalendarClock className="h-4 w-4" /></span>
        <div className="po-body">
          <label className="po-switch">
            <input
              type="checkbox"
              checked={scheduling}
              onChange={(e) => setPublishAt(e.target.checked ? toLocalInput(new Date(Date.now() + 24 * 3600 * 1000)) : "")}
            />
            <span>{t("studio.scheduleIt")}</span>
          </label>
          {scheduling ? (
            <>
              <input
                type="datetime-local"
                className="us-input po-date"
                value={publishAt}
                min={minValue}
                onChange={(e) => setPublishAt(e.target.value)}
                aria-label={t("studio.publishTime")}
              />
              <p className={`po-hint ${error ? "is-error" : ""}`}>
                {error || t("studio.scheduleHint")}
              </p>
            </>
          ) : (
            <p className="po-hint">{t("studio.scheduleOffHint")}</p>
          )}
        </div>
      </div>

      <div className="po-row">
        <span className="po-icon" aria-hidden="true"><ListMusic className="h-4 w-4" /></span>
        <div className="po-body">
          <label className="po-switch">
            <input
              type="checkbox"
              checked={playlistMode === "artist"}
              disabled={!playlistsAllowed}
              onChange={(e) => setPlaylistMode(e.target.checked ? "artist" : "none")}
            />
            <span>{t("studio.addToArtistPlaylist")}</span>
          </label>
          {playlistsAllowed ? (
            <p className="po-hint">
              {hasTagRun ? t("studio.playlistHint") : t("studio.playlistNeedTagRun")}
            </p>
          ) : (
            <p className="po-hint">
              {t("studio.playlistNeedsOk")}{" "}
              <button type="button" className="po-link" onClick={onAllowPlaylists}>{t("studio.allowPlaylists")}</button>
            </p>
          )}
        </div>
      </div>

      {customThumbnailsAllowed !== false ? (
        <div className="po-row">
          <span className="po-icon" aria-hidden="true"><ImagePlus className="h-4 w-4" /></span>
          <div className="po-body">
            <span className="po-title">{t("studio.customThumbnail")}</span>
            {thumbnailName ? (
              <div className="po-file">
                <span className="po-file-name">{thumbnailName}</span>
                <button type="button" className="po-icon-btn" onClick={onClearThumbnail} aria-label={t("studio.removeCustomThumbnail")}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button type="button" className="us-pill-btn po-pick" onClick={() => thumbInput.current?.click()} disabled={uploadingThumbnail}>
                {uploadingThumbnail ? t("studio.uploading") : t("studio.chooseImage")}
              </button>
            )}
            <p className="po-hint">{t("studio.thumbnailHint")}</p>
            <input
              ref={thumbInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) onPickThumbnail(file);
              }}
            />
          </div>
        </div>
      ) : null}

      <div className="po-row">
        <span className="po-icon" aria-hidden="true"><Languages className="h-4 w-4" /></span>
        <div className="po-body">
          <label className="po-title" htmlFor="po-language">{t("studio.language")}</label>
          <select id="po-language" className="us-input po-select" value={defaultLanguage} onChange={(e) => setDefaultLanguage(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.value || "none"} value={l.value}>{t(l.label)}</option>
            ))}
          </select>
        </div>
      </div>
    </fieldset>
  );
};

export default PublishOptions;
