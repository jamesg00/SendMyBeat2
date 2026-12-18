import React, { useState } from "react";
import { ChevronDown, Crosshair, ImageUp, Lock, Move, Music, RefreshCcw, Unlock } from "lucide-react";
import { Input } from "@/components/ui/input";
import StudioSection, { StudioSeg, StudioSwitch } from "@/components/upload-studio/StudioSection";
import { VISUALIZER_STYLES, canUsePremiumVisualizers } from "@/lib/constants";
import { STYLE_KIND } from "@/lib/visualizerStyles";
import { DEFAULT_TEXT_COLOR_2, DEFAULT_TEXT_FONT, TEXT_FONTS, TEXT_MAX_LENGTH, TEXT_PLACEHOLDER, VIZ_POS_LIMIT, VIZ_SIZE_MAX, VIZ_SIZE_MIN, currentMode, isPremiumMode, isV2Mode, v2HasCover } from "@/lib/viz2";
import { useI18n } from "@/lib/i18n";

// Visualizer: pick a style, then tune its look and the effects around it.
// Laid out as plain rows so it reads the same in a wide panel, a narrow one, and the phone drawer.

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".heic", ".heif"];

// A small picture of each style for its tile.
const GLYPHS = {
  circle: (
    <>
      <circle cx="24" cy="15" r="5.5" fill="currentColor" opacity="0.35" />
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const len = 3 + (i % 3) * 2;
        return <line key={i} x1={24 + Math.cos(a) * 7.5} y1={15 + Math.sin(a) * 7.5} x2={24 + Math.cos(a) * (7.5 + len)} y2={15 + Math.sin(a) * (7.5 + len)} />;
      })}
    </>
  ),
  monstercat: [4, 9, 15, 11, 7, 12, 6, 9, 5, 7, 4, 6].map((h, i) => <rect key={i} x={3 + i * 3.6} y={27 - h} width="2.6" height={h} fill="currentColor" stroke="none" />),
  spectrum: [3, 6, 9, 12, 8, 12, 9, 6, 3].map((h, i) => (
    <g key={i}>
      <rect x={6 + i * 4.2} y={18 - h} width="2.6" height={h} rx="1.3" fill="currentColor" stroke="none" />
      <rect x={6 + i * 4.2} y={19.5} width="2.6" height={h * 0.45} fill="currentColor" stroke="none" opacity="0.3" />
    </g>
  )),
  proximity: [2, 4, 7, 10, 12, 10, 7, 4, 2].map((h, i) => <line key={i} x1={8 + i * 4} y1={15 - h} x2={8 + i * 4} y2={15 + h} />),
  mirror: [5, 8, 6, 9, 7, 9, 6, 8, 5].map((h, i) => (
    <g key={i}>
      <rect x={5 + i * 4.3} y={0} width="3" height={h} fill="currentColor" stroke="none" />
      <rect x={5 + i * 4.3} y={30 - h} width="3" height={h} fill="currentColor" stroke="none" />
    </g>
  )),
};

// Style names stay as they are (they're names); the one-line blurbs are translated by mode.
const blurbKey = (mode) => `studio.styleBlurb${String(mode).split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("")}`;
const styleBlurb = (t, item) => {
  const key = blurbKey(item.mode);
  const text = t(key);
  return text === key ? item.blurb : text;
};

// Styles with a drawn icon in public/visualizer-icons (the Pro styles and the four redrawn free ones).
const ICON_MODES = new Set(VISUALIZER_STYLES.filter((item) => item.premium || isV2Mode(item.mode)).map((item) => item.mode));

const StyleTile = ({ item, active, locked, onPick }) => {
  const { t } = useI18n();
  const blurb = styleBlurb(t, item);
  return (
  <button
    type="button"
    role="radio"
    aria-checked={active}
    className={`vz-style ${active ? "is-active" : ""} ${locked ? "is-locked" : ""}`}
    onClick={onPick}
    title={locked ? t("studio.styleLockedTitle", { blurb }) : blurb}
  >
    {ICON_MODES.has(item.mode) ? (
      <img className="vz-style-icon" src={`/visualizer-icons/${item.mode}.png`} alt="" aria-hidden="true" loading="lazy" draggable="false" />
    ) : (
      <svg viewBox="0 0 48 30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        {GLYPHS[item.mode]}
      </svg>
    )}
    <b>{item.name}</b>
    {locked ? (
      <span className="vz-style-lock" aria-label={t("studio.premium")}>
        <Lock className="h-3 w-3" aria-hidden="true" />
      </span>
    ) : null}
  </button>
  );
};

const Group = ({ title, children }) => (
  <div className="vz-group">
    <p className="us-label">{title}</p>
    <div className="vz-rows">{children}</div>
  </div>
);

/** Label on the left, a small control on the right. */
const Row = ({ label, hint, children }) => (
  <div className="vz-row">
    <span className="vz-row-text">
      <b>{label}</b>
      {hint ? <span>{hint}</span> : null}
    </span>
    <span className="vz-row-control">{children}</span>
  </div>
);

const Slider = ({ label, value, min, max, step, onChange, format = (v) => v }) => (
  <label className="vz-slider">
    <span className="vz-slider-head">
      <b>{label}</b>
      <span>{format(value)}</span>
    </span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="studio-slider ft-range" />
  </label>
);

const Swatch = ({ value, onChange, label }) => (
  <label className="vz-swatch" title={label}>
    <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
    <span style={{ background: value }} aria-hidden="true" />
  </label>
);

const pct = (v) => `${Math.round(v * 100)}%`;

const VisualizerSettings = ({
  visualizerEnabled,
  setVisualizerEnabled,
  visualizerSettings,
  setVisualizerSettings,
  applyVisualizerPreset,
  handleCenterVisualizerImageUpload,
  centerVisualizerImageName,
  centerVisualizerImageInputRef,
  subscriptionStatus,
  vizMoveOpen = false,
  setVizMoveOpen = () => {},
  vizPosLocked = false,
  setVizPosLocked = () => {},
  locked = false,
}) => {
  const { t, lang } = useI18n();
  const s = visualizerSettings;
  const set = (patch) => setVisualizerSettings((prev) => ({ ...prev, ...patch }));
  const [advanced, setAdvanced] = useState(false);
  const style = VISUALIZER_STYLES.find((item) => item.mode === currentMode(s.mode)) || VISUALIZER_STYLES[0];
  // New styles (the Pro ones and the redrawn NCS, Monstercat, Spectrum, Proximity) draw from the
  // beat engine and only use colours, Reactivity and the logo; the old bar controls don't apply.
  const v2 = isV2Mode(s.mode);
  const premium = isPremiumMode(s.mode);
  const kind = v2 ? (s.mode === "circle" ? "ring" : "v2") : STYLE_KIND[s.mode] || "ring";
  const ring = kind === "ring";
  const monstercat = kind === "monstercat";
  const hasLogo = v2 ? v2HasCover(s.mode) : ring;
  // Contour, the text style: your text in a font you pick, solid or a top-to-bottom gradient.
  const textStyle = currentMode(s.mode) === "contour";
  const gradient = s.vizTextFill === "gradient";
  const proAllowed = canUsePremiumVisualizers(subscriptionStatus);
  const freeStyles = VISUALIZER_STYLES.filter((item) => !item.premium);
  const proStyles = VISUALIZER_STYLES.filter((item) => item.premium);
  const blurb = styleBlurb(t, style);
  // German capitalises nouns, so the blurb isn't lower-cased there.
  const summaryBlurb = lang === "de" ? blurb : blurb.toLowerCase();
  const off = t("studio.off");

  return (
    <StudioSection
      icon={Music}
      tone="purple"
      locked={locked}
      title={t("studio.visualizer")}
      summary={visualizerEnabled ? `${style.name} · ${summaryBlurb}` : t("studio.visualizerOffSummary")}
      action={<StudioSwitch checked={visualizerEnabled} onChange={setVisualizerEnabled} label={t("studio.visualizer")} />}
    >
      {visualizerEnabled ? (
        <>
          <Group title={t("studio.style")}>
            <div className="vz-styles" role="radiogroup" aria-label={t("studio.freeStyles")}>
              {freeStyles.map((item) => (
                <StyleTile key={item.mode} item={item} active={s.mode === item.mode} onPick={() => applyVisualizerPreset(item.preset)} />
              ))}
            </div>
            <p className="us-label vz-pro-label">{proAllowed ? t("studio.premium") : t("studio.premiumPlusPro")}</p>
            <div className="vz-styles" role="radiogroup" aria-label={t("studio.premiumStyles")}>
              {proStyles.map((item) => (
                <StyleTile key={item.mode} item={item} active={s.mode === item.mode} locked={!proAllowed} onPick={() => applyVisualizerPreset(item.preset)} />
              ))}
            </div>
            <p className="us-hint">
              {t("studio.styleHint", { blurb })}
              {premium && !proAllowed ? ` ${t("studio.styleTryPremium")}` : ""}
            </p>
          </Group>

          {textStyle ? (
            <Group title={t("studio.contourText")}>
              <label className="us-field">
                <span className="us-label">
                  {t("studio.contourText")}
                  <span className="us-count">{(s.vizText || "").length}/{TEXT_MAX_LENGTH}</span>
                </span>
                <Input
                  className="us-input"
                  value={s.vizText || ""}
                  maxLength={TEXT_MAX_LENGTH}
                  placeholder={TEXT_PLACEHOLDER}
                  onChange={(e) => set({ vizText: e.target.value.slice(0, TEXT_MAX_LENGTH) })}
                  aria-label={t("studio.contourText")}
                />
                <span className="us-hint">{t("studio.contourTextHint")}</span>
              </label>
              <label className="us-field">
                <span className="us-label">{t("studio.contourFont")}</span>
                <select className="us-input w-full border px-3 text-sm" value={s.vizFont || DEFAULT_TEXT_FONT} onChange={(e) => set({ vizFont: e.target.value })}>
                  {TEXT_FONTS.map((f) => (
                    <option key={f.family} value={f.family}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="us-field">
                <StudioSeg
                  label={t("studio.contourFill")}
                  value={gradient ? "gradient" : "solid"}
                  onChange={(v) => set({ vizTextFill: v })}
                  options={[
                    { value: "solid", label: t("studio.contourSolid") },
                    { value: "gradient", label: t("studio.contourGradient") },
                  ]}
                />
              </div>
              {gradient ? (
                <Row label={t("studio.contourColour2")} hint={t("studio.contourColour2Hint")}>
                  <Swatch label={t("studio.contourColour2")} value={s.vizTextColor2 || DEFAULT_TEXT_COLOR_2} onChange={(v) => set({ vizTextColor2: v })} />
                </Row>
              ) : null}
            </Group>
          ) : null}

          <Group title={t("studio.look")}>
            {v2 ? (
              <Row label={premium ? t("studio.mainColour") : t("studio.colour")} hint={premium ? t("studio.mainColourHint") : t("studio.colourHintLines")}>
                <Swatch label={t("studio.visualizerColour")} value={s.spectrumColor} onChange={(v) => set({ spectrumColor: v })} />
              </Row>
            ) : (
              <Row label={t("studio.colour")} hint={s.multiColorReactive ? t("studio.rainbowHint") : t("studio.colourHintBars")}>
                {!s.multiColorReactive ? <Swatch label={t("studio.visualizerColour")} value={s.spectrumColor} onChange={(v) => set({ spectrumColor: v })} /> : null}
                <span className="vz-inline-label">{t("studio.rainbow")}</span>
                <StudioSwitch label={t("studio.rainbowColours")} checked={Boolean(s.multiColorReactive)} onChange={(v) => set({ multiColorReactive: v, spectrumRgb: v })} />
              </Row>
            )}
            {premium && !textStyle ? (
              <Row label={t("studio.secondColour")} hint={t("studio.secondColourHint")}>
                <Swatch label={t("studio.secondColour")} value={s.particleColor} onChange={(v) => set({ particleColor: v })} />
              </Row>
            ) : !v2 ? (
              <Row label={t("studio.glowColour")} hint={t("studio.glowColourHint")}>
                <Swatch label={t("studio.glowColour")} value={s.particleColor} onChange={(v) => set({ particleColor: v })} />
              </Row>
            ) : null}
            <Slider label={t("studio.reactivity")} value={s.intensity} min={0.5} max={2} step={0.05} onChange={(v) => set({ intensity: v })} format={(v) => `${v.toFixed(2)}×`} />
            {v2 ? (
              <>
                <Slider label={t("studio.shadowBehind")} value={s.vizShadow ?? 0} min={0} max={1} step={0.05} onChange={(v) => set({ vizShadow: v })} format={(v) => (v ? pct(v) : off)} />
                <p className="us-hint">{t("studio.shadowHint")}</p>
                <div className="vz-two">
                  <Slider label={t("studio.glow")} value={s.vizGlow ?? 0} min={0} max={1} step={0.05} onChange={(v) => set({ vizGlow: v })} format={(v) => (v ? pct(v) : off)} />
                  <Slider label={t("studio.opacity")} value={s.vizOpacity ?? 1} min={0.2} max={1} step={0.05} onChange={(v) => set({ vizOpacity: v })} format={pct} />
                </div>
                <Slider label={t("studio.lineThickness")} value={s.vizThickness ?? 1} min={0.5} max={3} step={0.1} onChange={(v) => set({ vizThickness: v })} format={(v) => `${v.toFixed(1)}×`} />
              </>
            ) : null}
            {ring ? (
              <div className="vz-two">
                <Slider label={t("studio.logoSize")} value={s.radius} min={0.1} max={0.34} step={0.01} onChange={(v) => set({ radius: v })} format={pct} />
                <Slider label={t("studio.reach")} value={s.maxBarLength} min={0.06} max={0.34} step={0.01} onChange={(v) => set({ maxBarLength: v })} format={pct} />
              </div>
            ) : null}
            {s.mode === "spectrum" && !v2 ? (
              <div className="vz-two">
                <Slider label={t("studio.barWidth")} value={s.spectrumBarThickness} min={2} max={16} step={1} onChange={(v) => set({ spectrumBarThickness: v })} format={(v) => `${v}px`} />
                <Slider label={t("studio.glow")} value={s.spectrumGlow} min={0} max={48} step={1} onChange={(v) => set({ spectrumGlow: v })} />
              </div>
            ) : null}
            {monstercat ? (
              <div className="vz-two">
                <Slider label={t("studio.heightFromBottom")} value={s.monstercatYOffset} min={0} max={320} step={5} onChange={(v) => set({ monstercatYOffset: v })} format={(v) => `${v}px`} />
                <Slider label={t("studio.gapBetweenBars")} value={s.monstercatSpacing} min={0} max={12} step={0.5} onChange={(v) => set({ monstercatSpacing: v })} format={(v) => v.toFixed(1)} />
              </div>
            ) : null}
          </Group>

          {/* Any style: move it anywhere on the video, size it and turn it, like the picture. */}
          <Group title={t("studio.vizPosition")}>
            <div className="vz-place-actions">
              <button
                type="button"
                className={`smb-btn smb-btn--sm ${vizMoveOpen ? "smb-btn--pri" : "smb-btn--sec"}`}
                onClick={() => setVizMoveOpen(!vizMoveOpen)}
                aria-pressed={vizMoveOpen}
              >
                <Move className="h-4 w-4" aria-hidden="true" /> {vizMoveOpen ? t("studio.vizMoveDone") : t("studio.vizMoveOnVideo")}
              </button>
              <button
                type="button"
                className={`smb-btn smb-btn--sm ${vizPosLocked ? "smb-btn--pri" : "smb-btn--sec"}`}
                onClick={() => setVizPosLocked(!vizPosLocked)}
                aria-pressed={vizPosLocked}
              >
                {vizPosLocked ? <Lock className="h-4 w-4" aria-hidden="true" /> : <Unlock className="h-4 w-4" aria-hidden="true" />}
                {vizPosLocked ? t("studio.positionLocked") : t("studio.lockPosition")}
              </button>
            </div>
            <div className="vz-two">
              <Slider label="X" value={Math.round((s.vizX || 0) * 50)} min={-VIZ_POS_LIMIT * 50} max={VIZ_POS_LIMIT * 50} step={1} onChange={(v) => !vizPosLocked && set({ vizX: v / 50 })} format={(v) => `${v}%`} />
              <Slider label="Y" value={Math.round((s.vizY || 0) * 50)} min={-VIZ_POS_LIMIT * 50} max={VIZ_POS_LIMIT * 50} step={1} onChange={(v) => !vizPosLocked && set({ vizY: v / 50 })} format={(v) => `${v}%`} />
            </div>
            <div className="vz-two">
              <Slider label={t("studio.size")} value={s.vizSize ?? 1} min={VIZ_SIZE_MIN} max={VIZ_SIZE_MAX} step={0.05} onChange={(v) => !vizPosLocked && set({ vizSize: v })} format={pct} />
              <Slider label={t("studio.rotate")} value={Math.round(s.vizRot || 0)} min={-180} max={180} step={1} onChange={(v) => !vizPosLocked && set({ vizRot: Math.abs(v % 90) <= 2 || Math.abs(v % 90) >= 88 ? Math.round(v / 90) * 90 : v })} format={(v) => `${v}°`} />
            </div>
            <div className="ft-summary">
              <button type="button" className="us-pill-btn" disabled={vizPosLocked} onClick={() => set({ vizX: 0, vizY: 0 })}>
                <Crosshair className="h-3.5 w-3.5" aria-hidden="true" /> {t("studio.toolCenter")}
              </button>
              <button type="button" className="us-pill-btn" disabled={vizPosLocked} onClick={() => set({ vizX: 0, vizY: 0, vizRot: 0, vizSize: 1 })}>
                <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" /> {t("studio.toolReset")}
              </button>
            </div>
            <p className="us-hint">{t("studio.vizPositionHint")}</p>
          </Group>

          {hasLogo ? (
            <Group title={t("studio.logo")}>
              <div className="us-field">
                <StudioSeg
                  label={t("studio.whatsInMiddle")}
                  value={s.fillCenter === "white" ? "color" : s.fillCenter}
                  onChange={(v) => set({ fillCenter: v })}
                  options={[
                    { value: "image", label: t("studio.picture") },
                    { value: "color", label: t("studio.colour") },
                    { value: "transparent", label: t("studio.seeThrough") },
                  ]}
                />
              </div>
              {s.fillCenter === "image" ? (
                <>
                  <Row label={t("studio.picture")} hint={centerVisualizerImageName || t("studio.yourCoverArt")}>
                    <Input ref={centerVisualizerImageInputRef} type="file" accept={IMAGE_EXTENSIONS.join(",")} className="hidden" onChange={handleCenterVisualizerImageUpload} />
                    <button type="button" className="us-pill-btn" onClick={() => centerVisualizerImageInputRef.current?.click()}>
                      <ImageUp className="h-3.5 w-3.5" aria-hidden="true" /> {t("studio.uploadLogo")}
                    </button>
                  </Row>
                  {!v2 ? (
                    <Row label={t("studio.spinPicture")}>
                      <StudioSwitch label={t("studio.spinPicture")} checked={Boolean(s.centerImageSpin)} onChange={(v) => set({ centerImageSpin: v })} />
                    </Row>
                  ) : null}
                </>
              ) : null}
              {s.fillCenter === "color" || s.fillCenter === "white" ? (
                <Row label={t("studio.fillColour")}>
                  <Swatch label={t("studio.centreColour")} value={s.fillCenterColor} onChange={(v) => set({ fillCenterColor: v })} />
                </Row>
              ) : null}
              {s.fillCenter !== "transparent" ? (
                <Row label={t("studio.outline")}>
                  {s.spectrumBorderEnabled && !v2 ? <Swatch label={t("studio.outlineColour")} value={s.spectrumBorderColor} onChange={(v) => set({ spectrumBorderColor: v })} /> : null}
                  <StudioSwitch label={t("studio.outlineAroundLogo")} checked={Boolean(s.spectrumBorderEnabled)} onChange={(v) => set({ spectrumBorderEnabled: v })} />
                </Row>
              ) : null}
            </Group>
          ) : null}

          <Group title={t("studio.effects")}>
            {v2 ? null : monstercat ? (
              <Row label={t("studio.sparks")} hint={t("studio.sparksHint")}>
                <StudioSwitch label={t("studio.sparks")} checked={Boolean(s.monstercatParticleEnabled)} onChange={(v) => set({ monstercatParticleEnabled: v })} />
              </Row>
            ) : (
              <>
                <Row label={t("studio.stars")} hint={t("studio.starsHint")}>
                  <StudioSwitch label={t("studio.stars")} checked={Boolean(s.particleEnabled)} onChange={(v) => set({ particleEnabled: v })} />
                </Row>
                {s.particleEnabled ? (
                  <>
                    <Slider label={t("studio.howManyStars")} value={s.particleIntensity} min={0.1} max={2} step={0.1} onChange={(v) => set({ particleIntensity: v })} format={(v) => `${v.toFixed(1)}×`} />
                    <Row label={t("studio.speedStreaks")}>
                      <StudioSwitch label={t("studio.speedStreaks")} checked={s.trailsEnabled !== false} onChange={(v) => set({ trailsEnabled: v })} />
                    </Row>
                  </>
                ) : null}
              </>
            )}
            <Slider label={t("studio.artworkZoom")} value={s.fxZoomPulse ?? 0} min={0} max={1} step={0.05} onChange={(v) => set({ fxZoomPulse: v })} format={(v) => (v ? pct(v) : off)} />
            {!monstercat && !v2 ? <Slider label={t("studio.shake")} value={s.shakeIntensity} min={0} max={2} step={0.05} onChange={(v) => set({ shakeIntensity: v })} format={(v) => (v ? `${v.toFixed(2)}×` : off)} /> : null}
            {!v2 ? (
              <Row label={t("studio.flashOnHits")}>
                <StudioSwitch label={t("studio.flashOnHits")} checked={Boolean(s.fxFlash)} onChange={(v) => set({ fxFlash: v })} />
              </Row>
            ) : null}
            <Row label={t("studio.darkCorners")}>
              <StudioSwitch label={t("studio.darkCorners")} checked={Boolean(s.fxVignette)} onChange={(v) => set({ fxVignette: v })} />
            </Row>
            <Slider label={t("studio.artworkBrightness")} value={s.backgroundOpacity ?? 1} min={0.2} max={1} step={0.05} onChange={(v) => set({ backgroundOpacity: v })} format={pct} />
          </Group>

          {v2 ? null : (
          <div className="vz-group">
            <button type="button" className="vz-advanced" onClick={() => setAdvanced((v) => !v)} aria-expanded={advanced}>
              {t("studio.fineTuning")}
              <ChevronDown className={`us-chevron h-4 w-4 ${advanced ? "is-open" : ""}`} aria-hidden="true" />
            </button>
            {advanced ? (
              <div className="vz-rows">
                <Slider label={t("studio.numberOfBars")} value={s.bars} min={32} max={160} step={4} onChange={(v) => set({ bars: v })} />
                <div className="vz-two">
                  <Slider label={t("studio.bass")} value={s.lowSensitivity ?? 1} min={0.4} max={2} step={0.05} onChange={(v) => set({ lowSensitivity: v })} format={(v) => `${v.toFixed(2)}×`} />
                  <Slider label={t("studio.mids")} value={s.midSensitivity ?? 1} min={0.4} max={2} step={0.05} onChange={(v) => set({ midSensitivity: v })} format={(v) => `${v.toFixed(2)}×`} />
                </div>
                <Slider label={t("studio.highs")} value={s.highSensitivity ?? 1} min={0.4} max={2} step={0.05} onChange={(v) => set({ highSensitivity: v })} format={(v) => `${v.toFixed(2)}×`} />
                {s.mode === "spectrum" ? (
                  <>
                    <Row label={t("studio.bassInMiddle")} hint={t("studio.bassInMiddleHint")}>
                      <StudioSwitch label={t("studio.mirrorBars")} checked={s.spectrumMirror !== false} onChange={(v) => set({ spectrumMirror: v })} />
                    </Row>
                    <div className="vz-two">
                      <Slider label={t("studio.smoothing")} value={s.spectrumSmoothing ?? 0.3} min={0.05} max={0.9} step={0.05} onChange={(v) => set({ spectrumSmoothing: v })} format={(v) => v.toFixed(2)} />
                      <Slider label={t("studio.opacity")} value={s.spectrumOpacity ?? 1} min={0.1} max={1} step={0.05} onChange={(v) => set({ spectrumOpacity: v })} format={pct} />
                    </div>
                  </>
                ) : null}
                {monstercat ? (
                  <>
                    <div className="vz-two">
                      <Slider label={t("studio.glow")} value={s.monstercatGlow} min={0} max={36} step={1} onChange={(v) => set({ monstercatGlow: v })} />
                      <Slider label={t("studio.smoothing")} value={s.monstercatSmoothing ?? 0.35} min={0.05} max={0.9} step={0.05} onChange={(v) => set({ monstercatSmoothing: v })} format={(v) => v.toFixed(2)} />
                    </div>
                    {s.monstercatParticleEnabled ? (
                      <>
                        <div className="vz-two">
                          <Slider label={t("studio.sparkSpeed")} value={s.monstercatParticleSpeed} min={0.2} max={3.5} step={0.1} onChange={(v) => set({ monstercatParticleSpeed: v })} format={(v) => `${v.toFixed(1)}×`} />
                          <Slider label={t("studio.sparkSize")} value={s.monstercatParticleSize} min={0.4} max={4} step={0.1} onChange={(v) => set({ monstercatParticleSize: v })} format={(v) => `${v.toFixed(1)}×`} />
                        </div>
                        <Slider label={t("studio.mostSparks")} value={s.monstercatParticleCount} min={120} max={3000} step={20} onChange={(v) => set({ monstercatParticleCount: v })} />
                      </>
                    ) : null}
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
          )}
        </>
      ) : null}
    </StudioSection>
  );
};

export default VisualizerSettings;
