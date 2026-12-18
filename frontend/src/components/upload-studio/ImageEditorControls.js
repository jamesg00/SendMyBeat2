import React, { useEffect, useState } from "react";
import {
  Crosshair,
  Expand,
  FlipHorizontal2,
  FlipVertical2,
  ImageUp,
  Link2,
  Lock,
  Maximize2,
  Move,
  Redo2,
  RefreshCcw,
  RotateCcw,
  RotateCw,
  Undo2,
  Unlink2,
  Unlock,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { POS_LIMIT, SCALE_MAX, SCALE_MIN } from "@/components/upload-studio/FreeTransform";
import StudioSection from "@/components/upload-studio/StudioSection";
import { useI18n } from "@/lib/i18n";

// Image Settings: turns on free transform on the preview and gives exact controls beside it.

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".heic", ".heif"];

const ToolBtn = ({ icon: Icon, label, onClick, active = false, disabled = false }) => (
  <button type="button" className={`ft-tool ${active ? "is-active" : ""}`} onClick={onClick} disabled={disabled} title={label} aria-label={label} aria-pressed={active || undefined}>
    <Icon className="h-4 w-4" aria-hidden="true" />
  </button>
);

/** A number box that edits on Enter/blur and shows the live value otherwise. */
const NumBox = ({ label, value, suffix, min, max, step = 1, onCommit, disabled }) => {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);
  const commit = () => {
    const v = parseFloat(text);
    if (!Number.isNaN(v)) onCommit(Math.min(max, Math.max(min, v)));
    else setText(String(value));
  };
  return (
    <label className="ft-num">
      <span className="ft-num-label">{label}</span>
      <span className="ft-num-box">
        <Input
          inputMode="decimal"
          value={text}
          disabled={disabled}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            commit();
          }}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const v = (parseFloat(text) || 0) + (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
              onCommit(Math.min(max, Math.max(min, v)));
            }
          }}
        />
        <span className="ft-num-suffix">{suffix}</span>
      </span>
    </label>
  );
};

const ImageEditorControls = ({
  imageSettingsOpen,
  setImageSettingsOpen,
  applyImageSettings,
  handleImageUpload,
  studioImageInputRef,
  transform,
  setTransform,
  pushHistory,
  undo,
  redo,
  canUndo,
  canRedo,
  lockImageScale,
  setLockImageScale,
  centerLockEnabled,
  setCenterLockEnabled,
  imageRatio,
  frameRatio,
  locked = false,
}) => {
  // `t` is the transform here, so the translator is `tr`.
  const { t: tr } = useI18n();
  const t = transform;
  const change = (patch) => {
    pushHistory();
    setTransform({ ...t, ...patch });
  };
  const pct = (v) => Math.round(v * 100);

  // Width/height in % of the fitted size. With proportions kept, one drives the other.
  const setW = (v) => {
    const sx = v / 100;
    change(lockImageScale ? { sx, sy: t.sy * (sx / t.sx) } : { sx });
  };
  const setH = (v) => {
    const sy = v / 100;
    change(lockImageScale ? { sy, sx: t.sx * (sy / t.sy) } : { sy });
  };
  // Fill: cover the whole frame (no bars), keeping the picture's proportions.
  const fill = () => {
    const r = imageRatio > 0 ? imageRatio : frameRatio;
    const s = r >= frameRatio ? r / frameRatio : frameRatio / r;
    change({ sx: s, sy: s, posX: 0, posY: 0, rot: 0 });
  };
  const rotateBy = (deg) => change({ rot: ((((t.rot + deg + 180) % 360) + 360) % 360) - 180 });

  return (
    <StudioSection
      icon={Move}
      tone="pink"
      title={tr("studio.image")}
      className="ft-panel"
      locked={locked}
      summary={imageSettingsOpen ? tr("studio.imageSummaryEditing") : `W ${pct(t.sx)}% · H ${pct(t.sy)}% · ${Math.round(t.rot)}°${t.flipH || t.flipV ? ` · ${tr("studio.flipped")}` : ""}`}
      action={
        imageSettingsOpen ? (
          <button type="button" className="smb-btn smb-btn--pri smb-btn--sm" onClick={applyImageSettings}>
            {tr("studio.done")}
          </button>
        ) : (
          <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={() => setImageSettingsOpen(true)}>
            <Expand className="h-4 w-4" aria-hidden="true" /> {tr("studio.transform")}
          </button>
        )
      }
    >
      <Input ref={studioImageInputRef} type="file" accept={IMAGE_EXTENSIONS.join(",")} className="hidden" disabled={locked} onChange={(e) => handleImageUpload(e.target.files?.[0])} />

      {!imageSettingsOpen ? (
        <div className="ft-summary">
          <button type="button" className="us-pill-btn" onClick={() => studioImageInputRef.current?.click()}>
            <ImageUp className="h-3.5 w-3.5" aria-hidden="true" /> {tr("studio.changePhoto")}
          </button>
          <button type="button" className="us-pill-btn" onClick={() => setImageSettingsOpen(true)}>
            <Expand className="h-3.5 w-3.5" aria-hidden="true" /> {tr("studio.stretchRotateFlip")}
          </button>
        </div>
      ) : (
        <>
          <div className="ft-toolbar" role="toolbar" aria-label={tr("studio.imageTools")}>
            <div className="ft-tool-group">
              <ToolBtn icon={Undo2} label={tr("studio.toolUndo")} onClick={undo} disabled={!canUndo} />
              <ToolBtn icon={Redo2} label={tr("studio.toolRedo")} onClick={redo} disabled={!canRedo} />
            </div>
            <div className="ft-tool-group">
              <ToolBtn icon={RotateCcw} label={tr("studio.toolRotateLeft")} onClick={() => rotateBy(-90)} />
              <ToolBtn icon={RotateCw} label={tr("studio.toolRotateRight")} onClick={() => rotateBy(90)} />
              <ToolBtn icon={FlipHorizontal2} label={tr("studio.toolFlipH")} active={t.flipH} onClick={() => change({ flipH: !t.flipH })} />
              <ToolBtn icon={FlipVertical2} label={tr("studio.toolFlipV")} active={t.flipV} onClick={() => change({ flipV: !t.flipV })} />
            </div>
            <div className="ft-tool-group">
              <ToolBtn icon={Maximize2} label={tr("studio.toolFit")} onClick={() => change({ sx: 1, sy: 1, posX: 0, posY: 0, rot: 0 })} />
              <ToolBtn icon={Expand} label={tr("studio.toolFill")} onClick={fill} />
              <ToolBtn icon={Crosshair} label={tr("studio.toolCenter")} onClick={() => change({ posX: 0, posY: 0 })} />
              <ToolBtn icon={RefreshCcw} label={tr("studio.toolReset")} onClick={() => change({ sx: 1, sy: 1, posX: 0, posY: 0, rot: 0, flipH: false, flipV: false })} />
            </div>
          </div>

          <div className="ft-fields">
            <div className="ft-pair">
              <NumBox label="W" suffix="%" value={pct(t.sx)} min={SCALE_MIN * 100} max={SCALE_MAX * 100} onCommit={setW} />
              <button
                type="button"
                className={`ft-chain ${lockImageScale ? "is-active" : ""}`}
                onClick={() => setLockImageScale(!lockImageScale)}
                title={lockImageScale ? tr("studio.proportionsKept") : tr("studio.proportionsFree")}
                aria-label={tr("studio.keepProportions")}
                aria-pressed={lockImageScale}
              >
                {lockImageScale ? <Link2 className="h-4 w-4" /> : <Unlink2 className="h-4 w-4" />}
              </button>
              <NumBox label="H" suffix="%" value={pct(t.sy)} min={SCALE_MIN * 100} max={SCALE_MAX * 100} onCommit={setH} />
            </div>
            <div className="ft-pair">
              <NumBox label="X" suffix="%" value={Math.round(t.posX * 50)} min={-POS_LIMIT * 50} max={POS_LIMIT * 50} disabled={centerLockEnabled} onCommit={(v) => change({ posX: v / 50 })} />
              <span className="ft-chain-gap" />
              <NumBox label="Y" suffix="%" value={Math.round(t.posY * 50)} min={-POS_LIMIT * 50} max={POS_LIMIT * 50} disabled={centerLockEnabled} onCommit={(v) => change({ posY: v / 50 })} />
            </div>
          </div>

          <div className="ft-rotate">
            <span className="ft-num-label">{tr("studio.rotate")}</span>
            <input
              type="range"
              min="-180"
              max="180"
              step="1"
              value={Math.round(t.rot)}
              onPointerDown={pushHistory}
              onKeyDown={pushHistory}
              onChange={(e) => setTransform({ ...t, rot: parseFloat(e.target.value) })}
              className="studio-slider ft-range"
              aria-label={tr("studio.rotationAria")}
            />
            <NumBox label="" suffix="°" value={Math.round(t.rot)} min={-180} max={180} onCommit={(v) => change({ rot: v })} />
          </div>

          <div className="ft-actions">
            <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={() => studioImageInputRef.current?.click()}>
              <ImageUp className="h-4 w-4" aria-hidden="true" /> {tr("studio.changePhoto")}
            </button>
            <button
              type="button"
              className={`smb-btn smb-btn--sm ${centerLockEnabled ? "smb-btn--pri" : "smb-btn--sec"}`}
              onClick={() => {
                const next = !centerLockEnabled;
                if (next) change({ posX: 0, posY: 0 });
                setCenterLockEnabled(next);
              }}
              aria-pressed={centerLockEnabled}
            >
              {centerLockEnabled ? <Lock className="h-4 w-4" aria-hidden="true" /> : <Unlock className="h-4 w-4" aria-hidden="true" />}
              {centerLockEnabled ? tr("studio.positionLocked") : tr("studio.lockPosition")}
            </button>
          </div>

          <ul className="ft-tips">
            <li><b>{tr("studio.tipDragLead")}</b> {tr("studio.tipDragText")}</li>
            <li><b>{tr("studio.tipSidesLead")}</b> {tr("studio.tipSidesText")} <b>{tr("studio.tipCornersLead")}</b> {tr("studio.tipCornersText")}</li>
            <li><b>{tr("studio.tipKnobLead")}</b> {tr("studio.tipKnobText")}</li>
          </ul>
        </>
      )}
    </StudioSection>
  );
};

export default ImageEditorControls;
