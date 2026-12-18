import React from "react";
import { Film } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEFAULT_VIDEO_RENDER_FPS, VIDEO_RENDER_FPS_OPTIONS } from "@/lib/constants";
import StudioSection, { StudioSwitch } from "@/components/upload-studio/StudioSection";
import { useI18n } from "@/lib/i18n";
import { SCENE_BACKGROUNDS, SCENE_BACKGROUNDS_PAID_ONLY, sceneById, sceneTileBackground, sceneValue } from "@/lib/sceneBackgrounds";

// Video: the frame shape, frame rate, background behind the artwork, and the watermark.
// Labels are translation keys, looked up at render.

const ASPECTS = [
  { value: "16:9", label: "studio.aspectYouTube", w: 32, h: 18 },
  { value: "9:16", label: "studio.aspectShorts", w: 14, h: 24 },
  { value: "1:1", label: "studio.aspectSquare", w: 22, h: 22 },
  { value: "4:5", label: "studio.aspectPortrait", w: 19, h: 24 },
];
const BACKGROUNDS = [
  { value: "black", label: "studio.bgBlack" },
  { value: "white", label: "studio.bgWhite" },
  { value: "blurred", label: "studio.bgBlurred" },
];
// Frame-rate options come from constants (English); their visible text is translated by value.
const FPS_TEXT = {
  "2": { label: "studio.fps2Label", description: "studio.fps2Desc" },
  "30": { label: "studio.fps30Label", description: "studio.fps30Desc" },
  "60": { label: "studio.fps60Label", description: "studio.fps60Desc" },
};

const LayoutSettings = ({
  videoAspectRatio,
  setVideoAspectRatio,
  backgroundColor,
  setBackgroundColor,
  removeWatermark,
  setRemoveWatermark,
  videoRenderFps,
  setVideoRenderFps,
  visualizerEnabled = false,
  isAnimatedVisual = false,
  subscriptionStatus,
  onUpgrade,
  imagePreviewUrl,
  locked = false,
}) => {
  const { t } = useI18n();
  const fpsLabel = (option) => (FPS_TEXT[option.value] ? t(FPS_TEXT[option.value].label) : option.label);
  const fpsDescription = (option) => (FPS_TEXT[option.value] ? t(FPS_TEXT[option.value].description) : option.description);
  const isPaid = Boolean(subscriptionStatus?.is_subscribed);
  const selectedFpsOption = VIDEO_RENDER_FPS_OPTIONS.find((option) => option.value === String(videoRenderFps)) || VIDEO_RENDER_FPS_OPTIONS[0];
  const aspect = ASPECTS.find((a) => a.value === videoAspectRatio) || ASPECTS[0];

  const scene = sceneById(backgroundColor);
  const backgroundLabel = scene ? scene.label : t(BACKGROUNDS.find((b) => b.value === backgroundColor)?.label || "studio.bgBlack");
  const pickScene = (id) => {
    if (locked) return;
    if (SCENE_BACKGROUNDS_PAID_ONLY && !isPaid) {
      onUpgrade?.();
      return;
    }
    setBackgroundColor(sceneValue(id));
  };

  const toggleWatermark = (next) => {
    if (locked) return;
    if (!isPaid && next) {
      onUpgrade?.();
      return;
    }
    setRemoveWatermark(next);
  };

  let note = null;
  if (isAnimatedVisual && String(videoRenderFps) === "2") note = { tone: "warn", text: t("studio.noteAnimated2fps") };
  else if (scene) note = { tone: "acc", text: t("studio.noteScene", { scene: scene.label }) };
  else if (visualizerEnabled) note = { tone: "acc", text: t("studio.noteVisualizerFps") };
  else if (!isAnimatedVisual && ["30", "60"].includes(String(videoRenderFps))) note = { tone: "warn", text: t("studio.noteStillArtwork") };

  return (
    <StudioSection icon={Film} tone="amber" locked={locked} title={t("studio.video")} summary={t("studio.videoSummary", { aspect: `${aspect.value} ${t(aspect.label)}`, fps: selectedFpsOption.label.split(" ")[0], background: backgroundLabel })}>
      <div className="us-field">
        <span className="us-label">{t("studio.shape")}</span>
        <div className="us-aspects" role="radiogroup" aria-label={t("studio.videoShape")}>
          {ASPECTS.map((a) => (
            <button key={a.value} type="button" role="radio" aria-checked={videoAspectRatio === a.value} className={`us-aspect ${videoAspectRatio === a.value ? "is-active" : ""}`} onClick={() => setVideoAspectRatio(a.value)}>
              <span className="us-aspect-frame" style={{ width: a.w, height: a.h }} aria-hidden="true" />
              <b>{a.value}</b>
              <span>{t(a.label)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="us-field">
        <span className="us-label">{t("studio.background")}</span>
        <div className="us-bgs" role="radiogroup" aria-label={t("studio.background")}>
          {BACKGROUNDS.map((b) => (
            <button key={b.value} type="button" role="radio" aria-checked={backgroundColor === b.value} className={`us-bg ${backgroundColor === b.value ? "is-active" : ""}`} onClick={() => setBackgroundColor(b.value)}>
              <span
                className={`us-bg-swatch us-bg-swatch--${b.value}`}
                style={b.value === "blurred" && imagePreviewUrl ? { backgroundImage: `url(${imagePreviewUrl})` } : undefined}
                aria-hidden="true"
              />
              {t(b.label)}
            </button>
          ))}
        </div>
      </div>

      <div className="us-field">
        <span className="us-label">{t("studio.animatedScenes")}</span>
        <div className="us-scenes" role="radiogroup" aria-label={t("studio.animatedScenes")}>
          {SCENE_BACKGROUNDS.map((s) => {
            const value = sceneValue(s.id);
            const active = backgroundColor === value;
            return (
              <button key={s.id} type="button" role="radio" aria-checked={active} className={`us-scene ${active ? "is-active" : ""}`} onClick={() => pickScene(s.id)}>
                <span className="us-scene-swatch" style={{ background: sceneTileBackground(s) }} aria-hidden="true" />
                <span className="us-scene-name">{s.label}</span>
              </button>
            );
          })}
        </div>
        <span className="us-hint">{t("studio.sceneHint")}</span>
      </div>

      <div className="us-field">
        <span className="us-label">{t("studio.frameRate")}</span>
        <Select value={String(videoRenderFps || DEFAULT_VIDEO_RENDER_FPS)} onValueChange={setVideoRenderFps} disabled={locked}>
          <SelectTrigger className="us-input">
            <SelectValue placeholder={t("studio.chooseFps")} />
          </SelectTrigger>
          <SelectContent>
            {VIDEO_RENDER_FPS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {fpsLabel(option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="us-hint">{fpsDescription(selectedFpsOption)}</span>
        {note ? <span className={`us-note us-note--${note.tone}`}>{note.text}</span> : null}
      </div>

      <div className="us-row">
        <div className="us-row-text">
          <b>{t("studio.removeWatermark")}</b>
          <span>{isPaid ? t("studio.watermarkPaid") : t("studio.watermarkFree")}</span>
        </div>
        <StudioSwitch checked={removeWatermark} onChange={toggleWatermark} label={t("studio.removeWatermark")} />
      </div>
    </StudioSection>
  );
};

export default LayoutSettings;
