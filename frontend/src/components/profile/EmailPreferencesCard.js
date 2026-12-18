import React, { useEffect, useId, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { API } from "@/App";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n";

// Settings card: whether SendMyBeat may send this account news emails (Beat of the Week picks,
// new features, occasional news). Saves as soon as it's flipped. Never asked (null) counts as no.
// Account emails like password resets always send, whatever this says.
const EmailPreferencesCard = ({ user, onSaved }) => {
  const { t } = useI18n();
  const saved = user?.email_opt_in === true;
  const hasEmail = Boolean(user?.email);
  const [checked, setChecked] = useState(saved);
  const [saving, setSaving] = useState(false);
  const ids = useId();
  const switchId = `${ids}-switch`;
  const descId = `${ids}-desc`;

  useEffect(() => {
    if (!saving) setChecked(saved);
  }, [saved, saving]);

  const change = async (next) => {
    const previous = checked;
    setChecked(next); // optimistic
    setSaving(true);
    try {
      const response = await axios.put(`${API}/auth/email-preferences`, { email_opt_in: next });
      const value = response.data?.email_opt_in === true;
      setChecked(value);
      onSaved?.(value, response.data?.email_opt_in_at ?? null);
      toast.success(value ? t("settings.emailPrefsSavedOn") : t("settings.emailPrefsSavedOff"));
    } catch (error) {
      setChecked(previous);
      const detail = error?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : t("settings.emailPrefsFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="smb-card smb-span-2" data-testid="email-preferences-card">
      <div className="smb-card-head">
        <h2 className="smb-card-title">{t("settings.emailPrefsTitle")}</h2>
        {checked ? (
          <span className="smb-pill smb-pill--ok"><span className="smb-pill-dot" />{t("settings.emailPrefsOn")}</span>
        ) : (
          <span className="smb-pill">{t("settings.emailPrefsOff")}</span>
        )}
      </div>
      <div className="smb-tour-cta">
        <div id={descId} className="grid gap-1" style={{ flex: "1 1 220px" }}>
          <label htmlFor={switchId} className="smb-t2" style={{ cursor: "pointer" }}>
            {t("settings.emailPrefsBody")}
          </label>
          <p className="smb-t3 text-xs" style={{ margin: 0 }}>{t("settings.emailPrefsAccountNote")}</p>
          {!hasEmail ? (
            <p className="text-xs" style={{ margin: 0, color: "var(--c-warn)" }}>{t("settings.emailPrefsNeedEmail")}</p>
          ) : null}
        </div>
        <Switch
          id={switchId}
          checked={checked}
          onCheckedChange={change}
          disabled={saving}
          aria-label={t("settings.emailPrefsTitle")}
          aria-describedby={descId}
          data-testid="email-preferences-switch"
        />
      </div>
    </section>
  );
};

export default EmailPreferencesCard;
