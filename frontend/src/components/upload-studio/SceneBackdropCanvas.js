import React, { useEffect, useRef } from "react";
import { SceneRenderer, loadSceneDraw, sceneBeatState } from "@/lib/sceneBackgrounds";
import { createFrame } from "@/lib/viz2/engine";
import { TRACK_STEP_HZ } from "@/lib/viz2/track";

// Live preview of an animated scene background, behind the artwork in the studio preview.
// While the beat plays it follows the song (the same beat analysis the export uses); paused, it
// keeps moving gently so the choice can be judged before pressing play.

const SceneBackdropCanvas = ({ background, audioRef, beatTrack, bpm, className = "", style }) => {
  const canvasRef = useRef(null);
  const live = useRef({ beatTrack, bpm });
  live.current = { beatTrack, bpm };

  useEffect(() => {
    let alive = true;
    let raf = 0;
    let renderer = null;
    const frame = createFrame();
    const A = {};
    const started = performance.now();
    const reduceMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const tick = () => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      const canvas = canvasRef.current;
      if (!canvas || !renderer || document.hidden) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(2, Math.round(rect.width * dpr));
      const h = Math.max(2, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const audio = audioRef?.current;
      const playing = Boolean(audio && !audio.paused && !audio.ended);
      const { beatTrack: track, bpm: tempo } = live.current;
      let t;
      let A2;
      if (playing) {
        t = audio.currentTime;
        // fillStep leaves the track's shared cursor alone (the visualizer reads hits from it).
        if (track) track.fillStep(Math.floor(t * TRACK_STEP_HZ), frame);
        A2 = sceneBeatState(t, tempo, track ? frame : null, A);
      } else {
        t = reduceMotion ? 1 : (performance.now() - started) / 1000;
        A2 = sceneBeatState(t, tempo, null, A);
      }
      renderer.paint(canvas.getContext("2d"), w, h, t, A2);
    };

    loadSceneDraw(background).then(
      (draw) => {
        if (!alive) return;
        renderer = new SceneRenderer(draw, { maxWidth: 960 });
        raf = requestAnimationFrame(tick);
      },
      (error) => console.error("Could not load the animated background", error),
    );
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [background, audioRef]);

  return <canvas ref={canvasRef} className={className} style={{ width: "100%", height: "100%", display: "block", ...style }} aria-hidden="true" />;
};

export default SceneBackdropCanvas;
