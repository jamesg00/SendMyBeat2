import React, { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";

// Settings card: the email used to reset a forgotten password. Optional.
const AccountEmailCard = ({ user, onSaved }) => {
  const { t } = useI18n();
  const saved = user?.email || "";
  const [email, setEmail] = useState(saved);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEmail(saved);
  }, [saved]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const response = await axios.put(`${API}/auth/email`, { email: email.trim() || null });
      toast.success(response.data?.email ? t("settings.emailSaved") : t("settings.emailRemoved"));
      onSaved?.(response.data?.email || null);
    } catch (error) {
      const detail = error.response?.data?.detail;
      const message = typeof detail === "string"
        ? detail
        : Array.isArray(detail) && detail[0]?.msg
          ? String(detail[0].msg).replace(/^Value error, /, "")
          : t("settings.emailSaveFailed");
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="smb-card">
      <div className="smb-card-head">
        <h2 className="smb-card-title">{t("settings.email")}</h2>
        {saved ? (
          <span className="smb-pill smb-pill--ok"><span className="smb-pill-dot" />{t("settings.saved")}</span>
        ) : (
          <span className="smb-pill smb-pill--warn">{t("settings.notSet")}</span>
        )}
      </div>
      <p className="smb-t2">
        {saved
          ? t("settings.emailUsedFor")
          : t("settings.emailAddHint")}
      </p>
      <form onSubmit={save} className="smb-row-2">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          autoComplete="email"
          aria-label={t("settings.email")}
        />
        <Button type="submit" className="smb-btn smb-btn--sec" disabled={saving || email.trim() === saved}>
          {saving ? t("settings.saving") : t("settings.save")}
        </Button>
      </form>
    </section>
  );
};

export default AccountEmailCard;
