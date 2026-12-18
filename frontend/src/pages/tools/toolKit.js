import { Fragment } from "react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { t, useI18n } from "@/lib/i18n";

// Small pieces the free tool pages share: a labelled field, an on/off field and copy.

export const copyText = async (text, done) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done || t("tools.copied"));
  } catch {
    toast.error(t("tools.copyFailedText"));
  }
};

// Tab in an empty box fills in its grey example text, so it can be edited instead of typed out.
// Shift+Tab, a box that already has text, or one without an example still moves focus as usual.
export const fillExampleOnTab = (onFill) => (event) => {
  if (event.key !== "Tab" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
  const box = event.currentTarget;
  const example = box.placeholder || "";
  if (box.value.trim() || !example) return;
  event.preventDefault();
  onFill(example);
  // Put the cursor at the end once the new text is in.
  window.requestAnimationFrame(() => {
    box.setSelectionRange(example.length, example.length);
  });
};

// A translated line with elements in it: richText(t("tools.haveAccount"), { link: <Link .../> })
// puts each element where its "{name}" sits, so word order stays right in every language.
export const richText = (text, parts) =>
  String(text)
    .split(/(\{\w+\})/)
    .map((piece, i) => {
      const name = /^\{(\w+)\}$/.exec(piece)?.[1];
      return <Fragment key={i}>{name && parts[name] !== undefined ? parts[name] : piece}</Fragment>;
    });

export const Field = ({ id, label, hint, wide = false, children }) => (
  <div className={wide ? "ftl-field ftl-field--wide" : "ftl-field"}>
    <Label htmlFor={id}>{label}</Label>
    {children}
    {hint ? <p className="ftl-hint">{hint}</p> : null}
  </div>
);

export const ToggleField = ({ id, label, hint, checked, onChange }) => (
  <div className="ftl-field ftl-field--wide">
    <div className="ftl-toggle">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <Label htmlFor={id}>{label}</Label>
    </div>
    {hint ? <p className="ftl-hint">{hint}</p> : null}
  </div>
);

// Shown under a tool's output while it still runs on the example values.
export const ExampleNote = ({ show }) => {
  const { t: tr } = useI18n();
  return show ? <p className="ftl-hint">{tr("tools.exampleNote")}</p> : null;
};
