import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setAuthToken } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import "@/pages/LandingPage.css";

// Opened from the password reset email: /reset-password?token=...
const ResetPassword = ({ setIsAuthenticated }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error(t("auth.passwordsDontMatch"));
      return;
    }
    setIsLoading(true);
    try {
      const response = await axios.post(`${API}/auth/reset-password`, { token, password });
      setAuthToken(response.data.access_token);
      setIsAuthenticated?.(true);
      toast.success(t("auth.passwordChanged"));
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const detail = error.response?.data?.detail;
      const message = typeof detail === "string"
        ? detail
        : Array.isArray(detail) && detail[0]?.msg
          ? String(detail[0].msg).replace(/^Value error, /, "")
          : t("auth.changeFailed");
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-md px-4 py-16">
      <div className="lp-auth grid">
        <span className="smb-wordmark lp-auth-mark">SENDMYBEAT</span>
        <h1 className="lp-auth-title">{t("auth.chooseNewPassword")}</h1>
        {token ? (
          <form onSubmit={submit} className="lp-auth-form">
            <div className="lp-field">
              <Label htmlFor="reset-password">{t("auth.newPassword")}</Label>
              <Input
                id="reset-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("auth.passwordMin")}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>
            <div className="lp-field">
              <Label htmlFor="reset-confirm">{t("auth.typeAgain")}</Label>
              <Input
                id="reset-confirm"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>
            <Button type="submit" className="smb-btn smb-btn--pri smb-btn--lg smb-btn--full" disabled={isLoading}>
              {isLoading ? t("auth.oneMoment") : t("auth.changeAndLogin")}
            </Button>
          </form>
        ) : (
          <p className="lp-auth-note smb-t2">{t("auth.resetMissingCode")}</p>
        )}
        <p className="lp-auth-switch">
          <Link to="/?login=1">{t("auth.backToLogin")}</Link>
        </p>
      </div>
    </main>
  );
};

export default ResetPassword;
