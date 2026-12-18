import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import "@/pages/LandingPage.css";

// Opened from the Unsubscribe link in SendMyBeat news emails: /unsubscribe?token=...
// No sign-in needed: the signed token turns off news emails for that one account. Account emails
// like password resets still send. Kept out of search results (RouteMeta marks every path that
// isn't a public SEO page noindex, and robots.txt disallows it).

// What went wrong, kept as data so the line is worded at render time (in the current language).
const readError = (error) => ({
  status: error?.response?.status || 0,
  detail: typeof error?.response?.data?.detail === "string" ? error.response.data.detail : "",
});

// The server's messages are English; known cases get a translated line instead.
const errorMessage = (info, t, fallbackKey) => {
  if (!info) return "";
  if (info.status === 400) return t("auth.unsubBadLink");
  if (info.status === 404) return t("auth.unsubNoAccount");
  return info.detail || t(fallbackKey);
};

const Unsubscribe = ({ isAuthenticated }) => {
  const [searchParams] = useSearchParams();
  const { t } = useI18n();
  const token = (searchParams.get("token") || "").trim();
  // "working" -> "off" | "error"; "off" -> (turn back on) -> "on"
  const [status, setStatus] = useState(token ? "working" : "missing");
  const [error, setError] = useState(null);
  const [resubscribing, setResubscribing] = useState(false);
  const [resubError, setResubError] = useState(null);
  const sentFor = useRef(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Unsubscribe once per token (React strict mode runs effects twice in development).
  useEffect(() => {
    if (!token || sentFor.current === token) return;
    sentFor.current = token;
    setStatus("working");
    axios
      .post(`${API}/email/unsubscribe`, null, { params: { token } })
      .then(() => {
        if (mounted.current) setStatus("off");
      })
      .catch((err) => {
        if (!mounted.current) return;
        setError(readError(err));
        setStatus("error");
      });
  }, [token]);

  const resubscribe = async () => {
    setResubscribing(true);
    setResubError(null);
    try {
      await axios.post(`${API}/email/resubscribe`, null, { params: { token } });
      if (mounted.current) setStatus("on");
    } catch (err) {
      if (!mounted.current) return;
      setResubError(readError(err));
    } finally {
      if (mounted.current) setResubscribing(false);
    }
  };

  let title;
  let body;
  if (status === "working") {
    title = t("auth.unsubWorking");
    body = t("auth.oneMoment");
  } else if (status === "off") {
    title = t("auth.unsubDoneTitle");
    body = t("auth.unsubDoneBody");
  } else if (status === "on") {
    title = t("auth.unsubBackOnTitle");
    body = t("auth.unsubBackOnBody");
  } else if (status === "missing") {
    title = t("auth.unsubFailedTitle");
    body = t("auth.unsubMissingLink");
  } else {
    title = t("auth.unsubFailedTitle");
    body = errorMessage(error, t, "auth.unsubGeneric");
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-16">
      <div className="lp-auth grid" data-testid="unsubscribe-page">
        <span className="smb-wordmark lp-auth-mark">SENDMYBEAT</span>
        <h1 className="lp-auth-title">{title}</h1>
        <p className="lp-auth-note smb-t2" role="status" aria-live="polite">{body}</p>

        {status === "off" ? (
          <>
            <Button
              type="button"
              onClick={resubscribe}
              disabled={resubscribing}
              className="smb-btn smb-btn--sec smb-btn--lg smb-btn--full"
              data-testid="unsubscribe-resubscribe"
            >
              {resubscribing ? t("auth.unsubTurningOn") : t("auth.unsubTurnBackOn")}
            </Button>
            {resubError ? (
              <p className="lp-auth-note" role="alert" style={{ color: "var(--c-danger)" }}>{errorMessage(resubError, t, "auth.unsubResubFailed")}</p>
            ) : null}
          </>
        ) : null}

        <p className="lp-auth-switch">
          {isAuthenticated ? (
            <Link to="/dashboard?tab=settings">{t("auth.unsubOpenSettings")}</Link>
          ) : (
            <Link to="/?login=1">{t("auth.unsubLogIn")}</Link>
          )}
        </p>
      </div>
    </main>
  );
};

export default Unsubscribe;
