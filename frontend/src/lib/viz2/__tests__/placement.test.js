import { applyPlacement, vizPlacement } from "@/lib/AudioVisualizer";
import { vizBox } from "@/lib/viz2";

const mockCtx = () => {
  const calls = [];
  return {
    calls,
    translate: (x, y) => calls.push(["translate", x, y]),
    rotate: (a) => calls.push(["rotate", a]),
    scale: (x, y) => calls.push(["scale", x, y]),
  };
};

describe("visualizer placement", () => {
  test("no placement leaves the context alone", () => {
    const ctx = mockCtx();
    expect(applyPlacement(ctx, { mode: "monstercat" }, 960, 540)).toBe(false);
    expect(ctx.calls).toEqual([]);
  });

  test("moves, turns and sizes around the style's box", () => {
    const ctx = mockCtx();
    applyPlacement(ctx, { mode: "monstercat", vizX: 0.5, vizY: -0.4, vizRot: 90, vizSize: 0.5 }, 960, 540);
    const box = vizBox("monstercat", 960, 540);
    const cx = box.cx * 960;
    const cy = box.cy * 540;
    expect(ctx.calls[0]).toEqual(["translate", cx + 240, cy - 108]);
    expect(ctx.calls[1][1]).toBeCloseTo(Math.PI / 2);
    expect(ctx.calls[2]).toEqual(["scale", 0.5, 0.5]);
    expect(ctx.calls[3]).toEqual(["translate", -cx, -cy]);
  });

  test("clamps out-of-range values", () => {
    expect(vizPlacement({ vizX: 9, vizY: -9, vizRot: 400, vizSize: 99 })).toEqual({ x: 1.5, y: -1.5, rot: 180, size: 2.5 });
    expect(vizPlacement({ vizX: "nope" }).x).toBe(0);
  });

  test("ring styles get a square box in the middle", () => {
    const b = vizBox("circle", 1600, 900, { radius: 0.19, reach: 0.2 });
    expect(b.cx).toBe(0.5);
    expect(b.w * 1600).toBeCloseTo(b.h * 900);
  });
});
