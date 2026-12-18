import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import "@/components/profile/bannerCropper.css";

// SoundCloud-style banner cropper: the photo fills a 4:1 frame and the producer drags and zooms
// to pick the part that becomes the banner. The server crops the original photo, so the result
// is sharp. Banners show in 4:1 boxes everywhere, so the chosen part shows at every width.
//
//   const { cropDialog, cropBanner } = useBannerCrop();
//   const crop = await cropBanner(file);          // null when they cancel
//   if (crop) appendBannerCrop(formData, crop);   // crop_x, crop_y, crop_w, crop_h
//
// Render {cropDialog} once in the component that calls cropBanner.

export const BANNER_ASPECT = 4;
export const MAX_ZOOM = 4;

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

/** The frame-relative geometry: how big the photo is drawn and how far it may move. */
export function coverGeometry({ naturalW, naturalH, frameW, frameH, zoom }) {
  const cover = Math.max(frameW / naturalW, frameH / naturalH);
  const drawW = naturalW * cover * zoom;
  const drawH = naturalH * cover * zoom;
  return { drawW, drawH, maxX: Math.max(0, (drawW - frameW) / 2), maxY: Math.max(0, (drawH - frameH) / 2) };
}

/** Keep the photo covering the frame: no empty edge may show. */
export function clampOffset(offset, geometry) {
  return { x: clamp(offset.x, -geometry.maxX, geometry.maxX), y: clamp(offset.y, -geometry.maxY, geometry.maxY) };
}

/**
 * The part of the photo inside the frame, as fractions of the upright photo.
 * offset is the photo centre minus the frame centre, in screen pixels.
 */
export function cropFromView({ naturalW, naturalH, frameW, frameH, zoom, offset }) {
  const g = coverGeometry({ naturalW, naturalH, frameW, frameH, zoom });
  const o = clampOffset(offset, g);
  const w = clamp(frameW / g.drawW, 0, 1);
  const h = clamp(frameH / g.drawH, 0, 1);
  const x = clamp((g.drawW / 2 - frameW / 2 - o.x) / g.drawW, 0, 1 - w);
  const y = clamp((g.drawH / 2 - frameH / 2 - o.y) / g.drawH, 0, 1 - h);
  return { x, y, w, h };
}

/** Add the crop the producer picked to an upload form. */
export function appendBannerCrop(formData, crop) {
  if (!crop) return formData;
  formData.append("crop_x", crop.x.toFixed(6));
  formData.append("crop_y", crop.y.toFixed(6));
  formData.append("crop_w", crop.w.toFixed(6));
  formData.append("crop_h", crop.h.toFixed(6));
  return formData;
}

/** A saved banner (data URL) as a file, so "Reposition" can run it through the cropper again. */
export function fileFromDataUrl(dataUrl, name = "banner") {
  const match = /^data:(image\/[a-z+.-]+);base64,(.*)$/i.exec(String(dataUrl || "").trim());
  if (!match) return null;
  const type = match[1].toLowerCase();
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const ext = type.split("/")[1].replace("jpeg", "jpg");
  return new File([bytes], `${name}.${ext}`, { type });
}

/** True when a saved banner can be repositioned in the browser (it's stored as a data URL). */
export const canReposition = (url) => /^data:image\//i.test(String(url || ""));

export function useBannerCrop() {
  const [file, setFile] = useState(null);
  const resolver = useRef(null);

  const finish = useCallback((crop) => {
    const resolve = resolver.current;
    resolver.current = null;
    setFile(null);
    if (resolve) resolve(crop);
  }, []);

  const cropBanner = useCallback((nextFile) => {
    if (resolver.current) resolver.current(null);
    return new Promise((resolve) => {
      resolver.current = resolve;
      setFile(nextFile);
    });
  }, []);

  useEffect(() => () => resolver.current?.(null), []);

  const cropDialog = <BannerCropDialog file={file} onCancel={() => finish(null)} onSave={(crop) => finish(crop)} />;
  return { cropDialog, cropBanner };
}

export function BannerCropDialog({ file, onCancel, onSave }) {
  const { t } = useI18n();
  const open = Boolean(file);
  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onCancel() : null)}>
      <DialogContent className="bc-dialog bg-[var(--card-bg)] border border-[var(--border-color)]">
        <DialogHeader>
          <DialogTitle>{t("spotlight.cropTitle")}</DialogTitle>
          <DialogDescription>{t("spotlight.cropHint")}</DialogDescription>
        </DialogHeader>
        {open ? <BannerCropper file={file} onCancel={onCancel} onSave={onSave} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function BannerCropper({ file, onCancel, onSave }) {
  const { t } = useI18n();
  const stageRef = useRef(null);
  const [src, setSrc] = useState(null);
  const [natural, setNatural] = useState(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  // Offset is kept as a fraction of the frame width, so it survives a resize.
  const [view, setView] = useState({ zoom: 1, ox: 0, oy: 0 });
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    setNatural(null);
    setView({ zoom: 1, ox: 0, oy: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const measure = () => setStage({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const frameW = Math.max(0, stage.w - 32);
  const frameH = frameW / BANNER_ASPECT;
  const ready = Boolean(natural && frameW > 0);

  const geometryFor = useCallback(
    (zoom) => (natural ? coverGeometry({ naturalW: natural.w, naturalH: natural.h, frameW, frameH, zoom }) : null),
    [natural, frameW, frameH]
  );

  // Zoom to `nextZoom` keeping the photo point under (px, py) — frame-centre pixels — still.
  const zoomTo = useCallback(
    (nextZoom, px = 0, py = 0, base = null) => {
      setView((prev) => {
        const from = base || prev;
        const zoom = clamp(nextZoom, 1, MAX_ZOOM);
        const g = geometryFor(zoom);
        if (!g || frameW <= 0) return { ...prev, zoom };
        const ratio = zoom / from.zoom;
        const ox = px - (px - from.ox * frameW) * ratio;
        const oy = py - (py - from.oy * frameW) * ratio;
        const o = clampOffset({ x: ox, y: oy }, g);
        return { zoom, ox: o.x / frameW, oy: o.y / frameW };
      });
    },
    [geometryFor, frameW]
  );

  const panTo = useCallback(
    (x, y) => {
      setView((prev) => {
        const g = geometryFor(prev.zoom);
        if (!g || frameW <= 0) return prev;
        const o = clampOffset({ x, y }, g);
        return { ...prev, ox: o.x / frameW, oy: o.y / frameW };
      });
    },
    [geometryFor, frameW]
  );

  // Wheel zoom needs a non-passive listener so the page doesn't scroll.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const onWheel = (event) => {
      if (!ready) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = event.clientX - rect.left - rect.width / 2;
      const py = event.clientY - rect.top - rect.height / 2;
      setView((prev) => {
        const factor = Math.exp(-event.deltaY * 0.0015);
        const zoom = clamp(prev.zoom * factor, 1, MAX_ZOOM);
        const g = geometryFor(zoom);
        if (!g) return prev;
        const ratio = zoom / prev.zoom;
        const o = clampOffset({ x: px - (px - prev.ox * frameW) * ratio, y: py - (py - prev.oy * frameW) * ratio }, g);
        return { zoom, ox: o.x / frameW, oy: o.y / frameW };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [ready, geometryFor, frameW]);

  const startGesture = () => {
    const pts = [...pointers.current.values()];
    const rect = stageRef.current.getBoundingClientRect();
    const centre = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    if (pts.length >= 2) {
      const [a, b] = pts;
      gesture.current = {
        kind: "pinch",
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mid: { x: (a.x + b.x) / 2 - centre.x, y: (a.y + b.y) / 2 - centre.y },
        view,
      };
    } else if (pts.length === 1) {
      gesture.current = { kind: "pan", start: pts[0], view };
    } else {
      gesture.current = null;
    }
  };

  const onPointerDown = (event) => {
    if (!ready) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    startGesture();
  };

  const onPointerMove = (event) => {
    if (!pointers.current.has(event.pointerId) || !gesture.current) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const g = gesture.current;
    const pts = [...pointers.current.values()];
    if (g.kind === "pan" && pts.length === 1) {
      panTo(g.view.ox * frameW + (pts[0].x - g.start.x), g.view.oy * frameW + (pts[0].y - g.start.y));
    } else if (g.kind === "pinch" && pts.length >= 2) {
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      zoomTo(g.view.zoom * (dist / g.dist), g.mid.x, g.mid.y, g.view);
    }
  };

  const onPointerUp = (event) => {
    pointers.current.delete(event.pointerId);
    startGesture();
  };

  const onKeyDown = (event) => {
    if (!ready) return;
    const step = event.shiftKey ? 40 : 10;
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[event.key]) {
      event.preventDefault();
      panTo(view.ox * frameW + moves[event.key][0], view.oy * frameW + moves[event.key][1]);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomTo(view.zoom + 0.2);
    } else if (event.key === "-") {
      event.preventDefault();
      zoomTo(view.zoom - 0.2);
    }
  };

  const g = geometryFor(view.zoom);
  const imgStyle = g
    ? {
        width: `${g.drawW}px`,
        height: `${g.drawH}px`,
        transform: `translate(-50%, -50%) translate(${view.ox * frameW}px, ${view.oy * frameW}px)`,
      }
    : { opacity: 0 };

  const save = () => {
    if (!ready) return;
    onSave(
      cropFromView({
        naturalW: natural.w,
        naturalH: natural.h,
        frameW,
        frameH,
        zoom: view.zoom,
        offset: { x: view.ox * frameW, y: view.oy * frameW },
      })
    );
  };

  return (
    <div className="bc-wrap">
      <div
        ref={stageRef}
        className={`bc-stage${ready ? "" : " is-loading"}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="application"
        aria-label={t("spotlight.cropFrameA11y")}
      >
        {src ? (
          <img
            src={src}
            alt=""
            draggable={false}
            className="bc-img"
            style={imgStyle}
            onLoad={(event) => setNatural({ w: event.currentTarget.naturalWidth || 1, h: event.currentTarget.naturalHeight || 1 })}
          />
        ) : null}
        <div className="bc-frame" style={{ width: `${frameW}px`, height: `${frameH}px` }} aria-hidden="true">
          <span className="bc-third bc-third--v1" />
          <span className="bc-third bc-third--v2" />
        </div>
      </div>

      <div className="bc-zoom">
        <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm bc-zoom-btn" onClick={() => zoomTo(view.zoom - 0.25)} aria-label={t("spotlight.cropZoomOut")} disabled={!ready || view.zoom <= 1}>
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <input
          type="range"
          className="bc-range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={view.zoom}
          onChange={(event) => zoomTo(Number(event.target.value))}
          aria-label={t("spotlight.cropZoom")}
          disabled={!ready}
        />
        <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm bc-zoom-btn" onClick={() => zoomTo(view.zoom + 0.25)} aria-label={t("spotlight.cropZoomIn")} disabled={!ready || view.zoom >= MAX_ZOOM}>
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="bc-actions">
        <button type="button" className="smb-btn smb-btn--ghost smb-btn--sm" onClick={onCancel}>
          {t("spotlight.cropCancel")}
        </button>
        <button type="button" className="smb-btn smb-btn--pri smb-btn--sm" onClick={save} disabled={!ready}>
          {t("spotlight.cropSave")}
        </button>
      </div>
    </div>
  );
}
