import React, { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import VisualizerSettings from "../VisualizerSettings";
import { DEFAULT_VISUALIZER_SETTINGS } from "@/lib/constants";

// The Contour (text style) settings: shown only for Contour, saved with the other visualizer settings.
function Harness({ initial, onChange }) {
  const [settings, setSettings] = useState({ ...DEFAULT_VISUALIZER_SETTINGS, ...initial });
  const set = (next) =>
    setSettings((prev) => {
      const value = typeof next === "function" ? next(prev) : next;
      onChange?.(value);
      return value;
    });
  return (
    <VisualizerSettings
      visualizerEnabled
      setVisualizerEnabled={() => {}}
      visualizerSettings={settings}
      setVisualizerSettings={set}
      applyVisualizerPreset={() => {}}
      handleCenterVisualizerImageUpload={() => {}}
      centerVisualizerImageInputRef={{ current: null }}
      subscriptionStatus={{ is_subscribed: true }}
    />
  );
}

test("Contour shows a text field, 20 fonts, the fill switch and a bottom colour for the gradient", () => {
  let last = null;
  render(<Harness initial={{ mode: "contour", vizText: "PROD. KAIROS" }} onChange={(s) => (last = s)} />);
  const text = screen.getByRole("textbox", { name: "Text" });
  expect(text).toHaveValue("PROD. KAIROS");
  expect(text).toHaveAttribute("maxLength", "40");
  fireEvent.change(text, { target: { value: "PROD. NOVA" } });
  expect(last.vizText).toBe("PROD. NOVA");

  const font = screen.getByRole("combobox");
  expect(font.querySelectorAll("option")).toHaveLength(20);
  expect(font).toHaveValue("Inter");
  expect(screen.getByRole("option", { name: "Old English" })).toBeInTheDocument();
  fireEvent.change(font, { target: { value: "Pacifico" } });
  expect(last.vizFont).toBe("Pacifico");

  expect(screen.queryByLabelText("Bottom colour")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: "Gradient" }));
  expect(last.vizTextFill).toBe("gradient");
  expect(screen.getByLabelText("Bottom colour")).toHaveValue("#7cf5ff");
  // The premium styles' second colour does nothing in Contour, so it isn't offered.
  expect(screen.queryByText("Second colour")).not.toBeInTheDocument();
});

test("other styles don't show the text settings", () => {
  render(<Harness initial={{ mode: "sphere" }} />);
  expect(screen.queryByRole("textbox", { name: "Text" })).not.toBeInTheDocument();
  expect(screen.queryByRole("radio", { name: "Gradient" })).not.toBeInTheDocument();
});
