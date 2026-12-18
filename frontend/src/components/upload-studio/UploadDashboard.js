import React, { useState } from "react";
import { Check, ChevronDown, Image as ImageIcon, Music, Sparkles, Upload, Wand2, X, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { SCENE_BACKGROUNDS, sceneThumbUrl, sceneTileBackground } from "@/lib/sceneBackgrounds";
import { track } from "@/lib/analytics";

const AUDIO_EXTENSIONS = [".mp3", ".wav", ".m4a", ".flac", ".ogg"];
const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".heic", ".heif"];

// The start of Upload Studio: pick the beat and the artwork, then open the studio.
// The YouTube account itself is shown just above, in the Upload section's header.
const UploadDashboard = ({
  youtubeConnected,
  onConnectYouTube,
  handleAudioUpload,
  handleImageUpload,
  onPickSceneArtwork,
  artworkSceneId = "",
  uploadingAudio,
  uploadProgress,
  audioFile,
  uploadingImage,
  imageFile,
  selectedImageLabel,
  hasImageReady,
  isAudioDragActive,
  setIsAudioDragActive,
  isImageDragActive,
  setIsImageDragActive,
  setStudioOpen,
  currentUploadJob,
  uploadJobProgress,
  uploadJobElapsed,
  uploadJobStage,
  locked = false,
}) => {
  const { t } = useI18n();
  const [scenesOpen, setScenesOpen] = useState(false);
  const running = currentUploadJob && ["queued", "processing"].includes(currentUploadJob.status);
  const progress = typeof uploadJobProgress === "number" ? uploadJobProgress : currentUploadJob?.progress || 0;
  const ready = audioFile && hasImageReady;
  const imageName = hasImageReady ? selectedImageLabel || imageFile?.name || t("studio.artworkReady") : null;

  const tryScenes = () => {
    setScenesOpen(true);
    track("new_scenes_banner_try");
    // Let the panel mount, then bring it into view (it sits under the artwork step on phones).
    window.requestAnimationFrame(() => {
      document.getElementById("up-scene-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  return (
    <section className="smb-card up-card">
      <NewScenesBanner canTry={youtubeConnected && !locked} onTry={tryScenes} />
      <div className="smb-card-head">
        <h3 className="smb-card-title">{t("studio.newUpload")}</h3>
        <span className="smb-mono smb-t3 text-xs">{t("studio.newUploadFlow")}</span>
      </div>

      {youtubeConnected ? (
        <>
          <div className="up-steps">
            <Picker
              id="audio-input"
              step="1"
              title={t("studio.beat")}
              formats="MP3, WAV, M4A, FLAC, OGG"
              accept={AUDIO_EXTENSIONS.join(",")}
              Icon={Music}
              active={isAudioDragActive}
              setActive={setIsAudioDragActive}
              onFile={handleAudioUpload}
              status={uploadingAudio ? t("studio.uploadingPercent", { percent: uploadProgress }) : null}
              chosen={audioFile?.name}
              locked={locked}
            />
            <ArtworkStep
              active={isImageDragActive}
              setActive={setIsImageDragActive}
              onFile={handleImageUpload}
              status={uploadingImage ? t("studio.uploading") : null}
              chosen={imageName}
              locked={locked}
              scenesOpen={scenesOpen}
              setScenesOpen={setScenesOpen}
            />
            <div className={`up-step up-step--go ${ready ? "is-done" : ""}`}>
              <span className="up-step-num">3</span>
              <span className="up-step-body">
                <b>{t("studio.openTheStudio")}</b>
                <span className="smb-t3 text-xs">{ready ? t("studio.openStudioReady") : t("studio.openStudioNotReady")}</span>
              </span>
              <Button onClick={() => setStudioOpen(true)} disabled={!ready} className="smb-btn smb-btn--pri smb-btn--sm">
                {t("studio.enterStudio")} <Wand2 className="h-4 w-4" />
              </Button>
            </div>
            {scenesOpen ? (
              <ScenePanel
                selectedId={artworkSceneId}
                busy={uploadingImage}
                locked={locked}
                onPick={(id) => {
                  setScenesOpen(false);
                  onPickSceneArtwork?.(id);
                }}
                onClose={() => setScenesOpen(false)}
              />
            ) : null}
          </div>
          <p className="smb-t3 text-xs">{locked ? t("studio.filesLockedHint") : t("studio.dropFilesHint")}</p>
        </>
      ) : (
        <div className="up-connect">
          <Youtube className="h-6 w-6 smb-t2" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <b>{t("studio.connectYouTubeFirst")}</b>
            <p className="smb-t2 text-sm">{t("studio.connectYouTubeFirstDesc")}</p>
          </div>
          <Button onClick={onConnectYouTube} className="smb-btn smb-btn--pri smb-btn--sm">
            {t("studio.connectYouTubeAccount")}
          </Button>
        </div>
      )}

      {running ? (
        <div className="up-job">
          <div className="smb-meter-row">
            <b>{currentUploadJob.status === "queued" ? t("studio.ytUploadQueued") : t("studio.ytUploadRunning")}</b>
            <span className="smb-meter-value">{progress}%</span>
          </div>
          <span className="smb-bar">
            <span className="smb-bar-fill smb-bar-fill--acc" style={{ width: `${progress}%` }} />
          </span>
          <div className="smb-meter-row">
            <span className="smb-mono smb-t3 text-xs">{uploadJobStage || currentUploadJob.message || t("studio.renderingInBackground")}</span>
            {uploadJobElapsed ? <span className="smb-mono smb-t3 text-xs">{uploadJobElapsed}</span> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
};

// While a video is rendering (`locked`) the beat and artwork can't change; a drop is still caught
// so the browser doesn't open the file, and the studio's handler says why nothing happened.
const Picker = ({ id, step, title, formats, accept, Icon, active, setActive, onFile, status, chosen, locked = false }) => {
  const { t } = useI18n();
  return (
  <label
    htmlFor={id}
    className={`up-step ${active ? "is-active" : ""} ${chosen ? "is-done" : ""} ${locked ? "is-locked" : ""}`}
    aria-disabled={locked || undefined}
    style={locked ? { opacity: 0.55, cursor: "not-allowed" } : undefined}
    onDragOver={(e) => {
      e.preventDefault();
      if (!locked) setActive(true);
    }}
    onDragLeave={() => setActive(false)}
    onDrop={(e) => {
      e.preventDefault();
      setActive(false);
      onFile(e.dataTransfer.files[0]);
    }}
  >
    <input type="file" id={id} accept={accept} className="hidden" disabled={locked} onChange={(e) => onFile(e.target.files[0])} />
    <span className="up-step-num">{chosen ? <Check className="h-3.5 w-3.5" /> : step}</span>
    <span className="up-step-body">
      <b>
        <Icon className="inline h-4 w-4 mr-1.5 -mt-0.5" aria-hidden="true" />
        {title}
      </b>
      <span className={`text-xs truncate ${chosen ? "" : "smb-t3"}`}>{status || chosen || formats}</span>
    </span>
    <span className="up-step-action">{chosen ? t("studio.change") : t("studio.choose")}</span>
  </label>
  );
};

// Step 2: the artwork is either a picture the producer uploads or one of the animated scenes.
// The whole box still takes a dropped file; the two buttons pick which way.
const ArtworkStep = ({ active, setActive, onFile, status, chosen, locked, scenesOpen, setScenesOpen }) => {
  const { t } = useI18n();
  return (
    <div
      className={`up-step up-step--art ${active ? "is-active" : ""} ${chosen ? "is-done" : ""} ${locked ? "is-locked" : ""}`}
      aria-disabled={locked || undefined}
      style={locked ? { opacity: 0.55 } : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        if (!locked) setActive(true);
      }}
      onDragLeave={() => setActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setActive(false);
        onFile(e.dataTransfer.files[0]);
      }}
    >
      <input type="file" id="image-input" accept={IMAGE_EXTENSIONS.join(",")} className="hidden" disabled={locked} onChange={(e) => onFile(e.target.files[0])} />
      <span className="up-step-num">{chosen ? <Check className="h-3.5 w-3.5" /> : "2"}</span>
      <label htmlFor="image-input" className="up-step-body" style={{ cursor: locked ? "not-allowed" : "pointer" }}>
        <b>
          <ImageIcon className="inline h-4 w-4 mr-1.5 -mt-0.5" aria-hidden="true" />
          {t("studio.artwork")}
        </b>
        <span className={`text-xs truncate ${chosen ? "" : "smb-t3"}`}>{status || chosen || t("studio.artworkOrScene")}</span>
      </label>
      <span className="up-art-actions">
        <label htmlFor="image-input" className={`up-art-btn ${locked ? "is-locked" : ""}`} aria-disabled={locked || undefined}>
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {t("studio.uploadOwn")}
        </label>
        <button
          type="button"
          className={`up-art-btn ${scenesOpen ? "is-open" : ""}`}
          aria-expanded={scenesOpen}
          aria-controls="up-scene-panel"
          disabled={locked}
          onClick={() => setScenesOpen(!scenesOpen)}
        >
          {t("studio.scenesButton")}
          <ChevronDown className="h-3.5 w-3.5 up-art-chev" aria-hidden="true" />
        </button>
      </span>
    </div>
  );
};

// The scenes, as pictures. Picking one makes it the artwork: it fills the video and moves with the beat.
const ScenePanel = ({ selectedId, busy, locked, onPick, onClose }) => {
  const { t } = useI18n();
  return (
    <div id="up-scene-panel" className="up-scene-panel" role="region" aria-label={t("studio.pickScene")}>
      <div className="up-scene-panel-head">
        <div className="min-w-0">
          <b>{t("studio.pickScene")}</b>
          <p className="smb-t3 text-xs">{t("studio.pickSceneHint")}</p>
        </div>
        <button type="button" className="up-art-btn" onClick={onClose}>
          {t("studio.closeScenes")}
        </button>
      </div>
      <div className="up-scene-grid" role="radiogroup" aria-label={t("studio.animatedScenes")}>
        {SCENE_BACKGROUNDS.map((s) => {
          const active = selectedId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={locked || busy}
              className={`up-scene-tile ${active ? "is-active" : ""}`}
              onClick={() => onPick(s.id)}
            >
              <span className="up-scene-pic" style={{ background: sceneTileBackground(s) }} aria-hidden="true">
                {active ? (
                  <span className="up-scene-check">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                ) : null}
              </span>
              <span className="up-scene-name">{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// "New" banner for the animated scenes. It shows for two weeks after launch (Dec 17, 2026),
// then goes away by itself. Hiding it is remembered in this browser.
const NEW_SCENES_UNTIL = Date.UTC(2026, 11, 31, 8, 0, 0); // Dec 31, 2026, midnight Pacific
const NEW_SCENES_HIDE_KEY = "smb_new_scenes_banner_hidden";

const newScenesBannerWanted = () => {
  if (Date.now() >= NEW_SCENES_UNTIL) return false;
  try {
    return !window.localStorage.getItem(NEW_SCENES_HIDE_KEY);
  } catch {
    return true;
  }
};

const NewScenesBanner = ({ canTry, onTry }) => {
  const { t } = useI18n();
  const [shown, setShown] = useState(newScenesBannerWanted);
  if (!shown) return null;

  const hide = () => {
    setShown(false);
    track("new_scenes_banner_hide");
    try {
      window.localStorage.setItem(NEW_SCENES_HIDE_KEY, "1");
    } catch {
      // ignore
    }
  };

  // Start on the brightest scenes, and list the strip twice so the slow scroll can loop without a jump.
  const order = [...SCENE_BACKGROUNDS.slice(3), ...SCENE_BACKGROUNDS.slice(0, 3)];
  const strip = [...order, ...order];

  return (
    <div className="up-new-scenes" role="region" aria-label={t("studio.newScenesTitle")}>
      <div className="up-new-scenes-strip" aria-hidden="true">
        <div className="up-new-scenes-track">
          {strip.map((s, i) => (
            <img key={`${s.id}-${i}`} src={sceneThumbUrl(s.id)} alt="" loading="lazy" decoding="async" draggable="false" />
          ))}
        </div>
      </div>
      <div className="up-new-scenes-shade" aria-hidden="true" />
      <div className="up-new-scenes-body">
        <span className="up-new-pill">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          {t("studio.newScenesBadge")}
        </span>
        <b className="up-new-scenes-title">{t("studio.newScenesTitle")}</b>
        <p className="up-new-scenes-text">{t("studio.newScenesBody")}</p>
        {canTry ? (
          <button type="button" className="up-new-scenes-try" onClick={onTry}>
            {t("studio.newScenesTry")}
          </button>
        ) : null}
      </div>
      <button type="button" className="up-new-scenes-x" onClick={hide} aria-label={t("studio.newScenesHide")} title={t("studio.newScenesHide")}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export default UploadDashboard;
