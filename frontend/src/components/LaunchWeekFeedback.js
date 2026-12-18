import React, { useEffect, useState } from "react";
import axios from "axios";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n";

export default function LaunchWeekFeedback({ API, userId, paused = false }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState({ worked: "", improve: "", broken: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  useEffect(() => {
    let alive = true;
    if (userId) axios.get(`${API}/feedback/launch-week`).then(
      ({ data }) => { if (alive) setOpen(Boolean(data.eligible)); },
      () => {},
    );
    return () => { alive = false; };
  }, [API, userId]);

  const dismiss = async () => {
    if (saving) return;
    // Closing must never trap someone behind a survey when the API is offline.
    setOpen(false);
    if (sent) { setOpen(false); return; }
    setSaving(true);
    setError("");
    try {
      await axios.post(`${API}/feedback/launch-week/dismiss`);
      setOpen(false);
    } catch { /* Closed for this visit; retry eligibility on a future visit. */ }
    finally { setSaving(false); }
  };
  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await axios.post(`${API}/feedback/launch-week`, answers);
      setSent(true);
    } catch { setError(t("shell.feedbackError")); }
    finally { setSaving(false); }
  };
  return (
    <Dialog open={open && !paused} onOpenChange={(next) => { if (!next) dismiss(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(sent ? "shell.feedbackThanks" : "shell.feedbackTitle")}</DialogTitle>
          <DialogDescription>{t(sent ? "shell.feedbackSaved" : "shell.feedbackIntro")}</DialogDescription>
        </DialogHeader>
        {sent ? <Button onClick={dismiss}>{t("shell.feedbackDone")}</Button> : (
          <form onSubmit={submit} className="space-y-4">
            {Object.keys(answers).map((key) => (
              <div key={key} className="space-y-1">
                <label htmlFor={`launch-${key}`}>{t(`shell.feedback_${key}`)}</label>
                <Textarea id={`launch-${key}`} rows={2} maxLength={1000} disabled={saving} value={answers[key]}
                  onChange={(e) => setAnswers({ ...answers, [key]: e.target.value })} />
              </div>
            ))}
            {error && <p role="alert">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving || Object.values(answers).map(v => v.trim()).join("").length < 5}>
                {t(saving ? "shell.feedbackSaving" : "shell.feedbackSend")}
              </Button>
              <Button type="button" variant="outline" disabled={saving} onClick={dismiss}>{t("shell.feedbackSkip")}</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
