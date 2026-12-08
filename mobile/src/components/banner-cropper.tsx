import Slider from '@react-native-community/slider';
import { Image } from 'expo-image';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Animated, Modal, PanResponder, Platform, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { BannerCrop } from '@/api/endpoints';
import { Button } from '@/components/ui';
import { useT } from '@/i18n';
import { display, font, makeStyles, useColors } from '@/theme';

export type { BannerCrop } from '@/api/endpoints';

/** The picked photo; width and height are as shown upright (EXIF orientation applied). */
export type CropSource = { uri: string; width: number; height: number };

const ASPECT = 4; // banners are 4:1
const MAX_ZOOM = 4; // times the smallest zoom that still fills the frame
const PAD = 16; // space left and right of the frame
// The photo is laid out at this many times the cover size and scaled down by the transform, so
// zooming in stays sharp without asking the image view to decode a full 48 MP photo.
const RENDER = 2;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * A full-screen cropper for profile banners, SoundCloud style: the photo fills a 4:1 frame, the
 * producer drags and pinches (or uses the slider) to pick the part that becomes the banner.
 *
 *   const { cropper, cropBanner } = useBannerCropper();
 *   const crop = await cropBanner(file); // null when they cancel
 *   ...
 *   return <>{screen}{cropper}</>;
 */
export function useBannerCropper(): { cropper: ReactElement; cropBanner: (file: CropSource) => Promise<BannerCrop | null> } {
  const [source, setSource] = useState<CropSource | null>(null);
  const resolver = useRef<((crop: BannerCrop | null) => void) | null>(null);

  const finish = useCallback((crop: BannerCrop | null) => {
    const resolve = resolver.current;
    resolver.current = null;
    setSource(null);
    resolve?.(crop);
  }, []);

  const cropBanner = useCallback(
    (file: CropSource) =>
      new Promise<BannerCrop | null>((resolve) => {
        resolver.current?.(null); // a cropper that was still open counts as cancelled
        resolver.current = resolve;
        // iOS won't present a new modal while the photo picker is still sliding away.
        if (Platform.OS === 'ios') setTimeout(() => resolver.current === resolve && setSource(file), 350);
        else setSource(file);
      }),
    [],
  );

  // Leaving the screen with the cropper open cancels it, so nothing waits forever.
  useEffect(() => () => resolver.current?.(null), []);

  const cropper = <BannerCropperModal key={source?.uri ?? 'none'} source={source} onDone={finish} />;
  return { cropper, cropBanner };
}

type View3 = { z: number; cx: number; cy: number };
type Gesture =
  | { mode: 'none' }
  | { mode: 'pan'; x0: number; y0: number; cx0: number; cy0: number }
  | { mode: 'pinch'; mx0: number; my0: number; d0: number; z0: number; cx0: number; cy0: number };

function BannerCropperModal({ source, onDone }: { source: CropSource | null; onDone: (crop: BannerCrop | null) => void }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const insets = useSafeAreaInsets();

  // Size of the photo upright. The picker gives it; the image's own load event is the fallback.
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(
    source && source.width > 0 && source.height > 0 ? { w: source.width, h: source.height } : null,
  );
  const [stage, setStage] = useState<{ w: number; h: number } | null>(null);
  const [zoomShown, setZoomShown] = useState(1);

  // Frame centered in the stage, as wide as it can be and still fit.
  const frame = useMemo(() => {
    if (!stage) return null;
    const w = Math.max(0, Math.min(stage.w - PAD * 2, (stage.h - PAD * 2) * ASPECT));
    const h = w / ASPECT;
    return { w, h, left: (stage.w - w) / 2, top: (stage.h - h) / 2 };
  }, [stage]);

  // The scale that makes the photo just cover the frame (zoom 1).
  const cover = natural && frame && frame.w > 0 ? Math.max(frame.w / natural.w, frame.h / natural.h) : 0;

  // Zoom and the photo's center relative to the frame's center, in points. Refs hold the truth
  // during a gesture; Animated values move the photo without re-rendering.
  const view = useRef<View3>({ z: 1, cx: 0, cy: 0 });
  const gesture = useRef<Gesture>({ mode: 'none' });
  const origin = useRef({ x: 0, y: 0 }); // the stage's top-left on screen
  const [tx] = useState(() => new Animated.Value(0));
  const [ty] = useState(() => new Animated.Value(0));
  const [sc] = useState(() => new Animated.Value(1 / RENDER));

  // Latest geometry for the responder callbacks, which are created once.
  const geo = useRef({ cover, frame, natural });
  useLayoutEffect(() => {
    geo.current = { cover, frame, natural };
  }, [cover, frame, natural]);

  const apply = useCallback(
    (next: View3) => {
      const { cover: c, frame: f, natural: n } = geo.current;
      if (!c || !f || !n) return;
      const z = clamp(next.z, 1, MAX_ZOOM);
      const dw = n.w * c * z;
      const dh = n.h * c * z;
      // Never let an edge of the photo come inside the frame.
      const mx = Math.max(0, (dw - f.w) / 2);
      const my = Math.max(0, (dh - f.h) / 2);
      const v = { z, cx: clamp(next.cx, -mx, mx), cy: clamp(next.cy, -my, my) };
      view.current = v;
      tx.setValue(v.cx);
      ty.setValue(v.cy);
      sc.setValue(v.z / RENDER);
    },
    [tx, ty, sc],
  );

  // Re-fit when the frame or photo size becomes known (or the screen rotates).
  useEffect(() => {
    apply(view.current);
  }, [apply, cover, frame?.w, frame?.h]);

  const zoomTo = useCallback((z: number) => {
    const v = view.current;
    const r = clamp(z, 1, MAX_ZOOM) / v.z;
    // Zoom about the frame's center: the part in the middle stays in the middle.
    apply({ z: v.z * r, cx: v.cx * r, cy: v.cy * r });
  }, [apply]);

  // The handlers only read the refs during touches, never while rendering (apply is stable).
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() => {
    const move = (e: GestureResponderEvent) => {
      const touches = e.nativeEvent.touches;
      const v = view.current;
      if (touches.length >= 2) {
        const [a, b] = touches;
        const mx = (a.pageX + b.pageX) / 2;
        const my = (a.pageY + b.pageY) / 2;
        const d = Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
        const g = gesture.current;
        if (g.mode !== 'pinch' || g.d0 < 1) {
          gesture.current = { mode: 'pinch', mx0: mx, my0: my, d0: Math.max(d, 1), z0: v.z, cx0: v.cx, cy0: v.cy };
          return;
        }
        const z = clamp((g.z0 * d) / g.d0, 1, MAX_ZOOM);
        const r = z / g.z0;
        // Keep the point that was under the fingers under the fingers, wherever they move.
        const { frame: f } = geo.current;
        const fcx = origin.current.x + (f ? f.left + f.w / 2 : 0);
        const fcy = origin.current.y + (f ? f.top + f.h / 2 : 0);
        const m0x = g.mx0 - fcx;
        const m0y = g.my0 - fcy;
        apply({ z, cx: mx - fcx - (m0x - g.cx0) * r, cy: my - fcy - (m0y - g.cy0) * r });
      } else if (touches.length === 1) {
        const p = touches[0];
        const g = gesture.current;
        // A new drag, or one finger left after a pinch: start again from here so nothing jumps.
        if (g.mode !== 'pan') {
          gesture.current = { mode: 'pan', x0: p.pageX, y0: p.pageY, cx0: v.cx, cy0: v.cy };
          return;
        }
        apply({ z: v.z, cx: g.cx0 + (p.pageX - g.x0), cy: g.cy0 + (p.pageY - g.y0) });
      }
    };
    const end = () => {
      gesture.current = { mode: 'none' };
      setZoomShown(view.current.z);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (e) => {
        // Children don't take touches, so the touch is on the stage itself: page minus location
        // is where the stage sits on screen. Pinch focus points are measured from it.
        const n = e.nativeEvent;
        origin.current = { x: n.pageX - n.locationX, y: n.pageY - n.locationY };
        gesture.current = { mode: 'none' };
        move(e);
      },
      onPanResponderMove: move,
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  });

  const save = () => {
    const { cover: c, frame: f, natural: n } = geo.current;
    if (!c || !f || !n) return;
    const { z, cx, cy } = view.current;
    const dw = n.w * c * z;
    const dh = n.h * c * z;
    const w = clamp(f.w / dw, 0, 1);
    const h = clamp(f.h / dh, 0, 1);
    const x = clamp((dw / 2 - f.w / 2 - cx) / dw, 0, 1 - w);
    const y = clamp((dh / 2 - f.h / 2 - cy) / dh, 0, 1 - h);
    onDone({ x, y, w, h });
  };

  const onStageLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setStage((cur) => (cur && cur.w === width && cur.h === height ? cur : { w: width, h: height }));
  };

  const ready = !!(cover && frame && stage && natural);
  const baseW = natural ? natural.w * cover * RENDER : 0;
  const baseH = natural ? natural.h * cover * RENDER : 0;
  const dim = fade(C.bg, C.dark ? 0.66 : 0.74);

  return (
    <Modal
      visible={!!source}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={() => onDone(null)}>
      <View style={[s.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <View style={s.head}>
          <Text style={s.title} accessibilityRole="header">
            {t('appSettings.cropperTitle')}
          </Text>
          <Text style={s.hint}>{t('appSettings.cropperHint')}</Text>
        </View>

        <View
          style={s.stage}
          onLayout={onStageLayout}
          accessible
          accessibilityLabel={t('appSettings.cropperFrameA11y')}
          {...responder.panHandlers}>
          {source && ready && frame ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                width: baseW,
                height: baseH,
                left: frame.left + frame.w / 2 - baseW / 2,
                top: frame.top + frame.h / 2 - baseH / 2,
                transform: [{ translateX: tx }, { translateY: ty }, { scale: sc }],
              }}>
              <Image source={{ uri: source.uri }} style={{ width: '100%', height: '100%' }} contentFit="fill" transition={0} />
            </Animated.View>
          ) : null}
          {source && !natural ? (
            // Size unknown: load it hidden just to read the size, then show the cropper.
            <View pointerEvents="none" style={s.probe}>
              <Image
                source={{ uri: source.uri }}
                style={{ width: 1, height: 1 }}
                onLoad={(e) => {
                  if (e.source.width > 0 && e.source.height > 0) setNatural({ w: e.source.width, h: e.source.height });
                }}
              />
            </View>
          ) : null}
          {frame ? (
            <>
              <View pointerEvents="none" style={[s.dim, { backgroundColor: dim, left: 0, right: 0, top: 0, height: frame.top }]} />
              <View pointerEvents="none" style={[s.dim, { backgroundColor: dim, left: 0, right: 0, top: frame.top + frame.h, bottom: 0 }]} />
              <View pointerEvents="none" style={[s.dim, { backgroundColor: dim, left: 0, width: frame.left, top: frame.top, height: frame.h }]} />
              <View pointerEvents="none" style={[s.dim, { backgroundColor: dim, left: frame.left + frame.w, right: 0, top: frame.top, height: frame.h }]} />
              <View pointerEvents="none" style={[s.frame, { left: frame.left, top: frame.top, width: frame.w, height: frame.h }]} />
            </>
          ) : null}
        </View>

        <View style={s.controls}>
          <View style={s.zoomRow}>
            <Text style={s.zoomLabel}>{t('appSettings.cropperZoom')}</Text>
            <Slider
              style={{ flex: 1, height: 36 }}
              value={zoomShown}
              minimumValue={1}
              maximumValue={MAX_ZOOM}
              step={0}
              disabled={!ready}
              onValueChange={zoomTo}
              onSlidingComplete={(v) => {
                zoomTo(v);
                setZoomShown(view.current.z);
              }}
              minimumTrackTintColor={C.acc}
              maximumTrackTintColor={C.card2}
              thumbTintColor="#FFFFFF"
              accessibilityLabel={t('appSettings.cropperZoomA11y')}
            />
          </View>
          <View style={s.buttons}>
            <Button title={t('appSettings.cancel')} variant="secondary" size="lg" style={{ flex: 1 }} onPress={() => onDone(null)} />
            <Button title={t('appSettings.cropperSave')} size="lg" style={{ flex: 1 }} onPress={ready ? save : undefined} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** A #rrggbb color at the given opacity; the dim around the frame fades into the background. */
function fade(hex: string, alpha: number) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return `rgba(0,0,0,${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

const useStyles = makeStyles((C) => ({
  root: { flex: 1, backgroundColor: C.bg },
  head: { paddingHorizontal: 20, gap: 4, alignItems: 'center' },
  title: { color: C.text, fontSize: 18, textAlign: 'center', ...display },
  hint: { color: C.t2, fontSize: 13, textAlign: 'center', ...font() },
  stage: { flex: 1, overflow: 'hidden' },
  probe: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  dim: { position: 'absolute' },
  frame: { position: 'absolute', borderWidth: 1, borderColor: C.dark ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.55)', borderRadius: 2 },
  controls: { paddingHorizontal: 20, gap: 14 },
  zoomRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  zoomLabel: { color: C.t2, fontSize: 13, ...font('500') },
  buttons: { flexDirection: 'row', gap: 10 },
}));
