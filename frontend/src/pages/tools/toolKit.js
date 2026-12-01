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
