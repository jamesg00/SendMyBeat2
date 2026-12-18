import React from "react";
import { render, fireEvent } from "@testing-library/react";
import FreeTransform from "@/components/upload-studio/FreeTransform";
import { LanguageProvider } from "@/lib/i18n";

// jsdom has no PointerEvent, so fireEvent.pointer* would drop the coordinates.
if (typeof window.PointerEvent === "undefined") {
  class PointerEventShim extends MouseEvent {
    constructor(type, init = {}) {
      super(type, init);
      this.pointerId = init.pointerId;
    }
  }
  window.PointerEvent = PointerEventShim;
}

const value = { posX: 0, posY: 0, sx: 1, sy: 1, rot: 0, flipH: false, flipV: false };
const box = { cx: 0.5, cy: 0.685, w: 1, h: 0.45 };

const mount = (props) =>
  render(
    <LanguageProvider>
      <FreeTransform frameW={400} frameH={225} pad={40} value={value} box={box} uniform rotMagnet onChange={() => {}} {...props} />
    </LanguageProvider>,
  );

describe("FreeTransform for the visualizer", () => {
  test("shows corner handles only, around the style's box", () => {
    const { container } = mount();
    expect(container.querySelectorAll(".ft-handle")).toHaveLength(4);
    const pts = container.querySelector(".ft-box").getAttribute("points").split(" ").map((p) => p.split(",").map(Number));
    // Box centre is at 0.685 of the height, 0.45 of the height tall.
    expect(pts[0][1]).toBeCloseTo(225 * (0.685 - 0.225));
    expect(pts[2][1]).toBeCloseTo(225 * (0.685 + 0.225));
  });

  test("dragging moves it in half-frames from its box", () => {
    const onChange = jest.fn();
    const { container } = mount({ onChange });
    const root = container.querySelector(".ft");
    root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 480, height: 305 });
    fireEvent.pointerDown(root, { pointerId: 1, clientX: 240, clientY: 194 });
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 340, clientY: 194, ctrlKey: true });
    const last = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(last.posX).toBeCloseTo(0.5);
    expect(last.sx).toBe(last.sy);
  });

  test("locked shows no handles", () => {
    const { container } = mount({ locked: true });
    expect(container.querySelectorAll(".ft-handle")).toHaveLength(0);
  });
});
