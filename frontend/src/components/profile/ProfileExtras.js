import React, { useEffect, useState } from "react";
import axios from "axios";
import { BadgeCheck, ChevronRight, FileText, Info, LogOut, Mail, Shield, Star } from "lucide-react";
import { toast } from "sonner";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import StylePlanCard from "@/components/pros/StylePlanCard";
import { apiError, useStylePlan } from "@/components/pros/prosData";
import { formatRewardEnd } from "@/components/RewardPlusNotice";
import { useI18n } from "@/lib/i18n";

// The rest of the app's Profile tab: your credits, style plan, verification, bug reports and
// ideas, supporting SendMyBeat, and the account links.

const VERSION = "1.0.0";
const dollars = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

const Usage = ({ label, left, total }) => (
  <div className="smb-meter">
    <div className="smb-meter-row">
      <span className="smb-meter-label">{label}</span>
      <span className="smb-meter-value">
        {left}/{total}
      </span>
    </div>
    <span className="smb-bar">
      <span className="smb-bar-fill" style={{ width: `${total > 0 ? Math.min(100, (left / total) * 100) : 0}%` }} />
    </span>
  </div>
);

export const CreditsCard = ({ subscription, onPlans }) => {
  const { t } = useI18n();
  if (!subscription) return null;
  const s = subscription;
  // Reward Plus (free, no Stripe subscription) resets daily like the trial.
  const daily = s.trial || s.reward_plus;
  return (
    <section className="smb-card usx-credits">
      <div className="smb-card-head">
        <h2 className="smb-card-title">{t("settings.credits")}</h2>
        <span className="smb-mono smb-t3 text-xs">
          {daily ? t("settings.resetsDaily") : s.is_subscribed ? t("settings.resetsMonthly") : s.counter === "starter" ? t("settings.aiResetsDaily") : t("settings.freeLower")}
        </span>
      </div>
      {s.is_subscribed ? (
        <>
          <Usage label={daily ? t("settings.aiToday") : t("settings.aiThisMonth")} left={s.daily_credits_remaining} total={s.daily_credits_total} />
          <Usage label={daily ? t("settings.uploadsToday") : t("settings.uploadsThisMonth")} left={s.upload_credits_remaining} total={s.upload_credits_total} />
          {s.trial && s.trial_ends_at ? (
            <p className="smb-t2 text-sm">{t("settings.trialEnds", { date: new Date(s.trial_ends_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) })}</p>
          ) : null}
          {s.reward_plus && s.reward_ends_at ? (
            <p className="smb-t2 text-sm">{t("settings.rewardUntil", { plan: s.reward_plan === "max" ? "Pro" : "Plus", date: formatRewardEnd(s.reward_ends_at) })}</p>
          ) : null}
        </>
      ) : (
        <>
          {s.counter === "starter" ? (
            <>
              <Usage label={t("settings.freeAiToday")} left={s.daily_credits_remaining} total={s.daily_credits_total} />
              <Usage label={t("settings.freeUploadVideos")} left={s.upload_credits_remaining} total={s.upload_credits_total} />
            </>
          ) : null}
          <p className="smb-t2 text-sm">
            {s.trial_available
              ? t("settings.trialPitch")
              : `${
                  s.counter === "starter"
                    ? `${t("settings.starterNote", { daily: s.daily_credits_total || 5, uploads: s.upload_credits_total || 3 })} `
                    : ""
                }${t("settings.plansNote")}`}
          </p>
        </>
      )}
      {!s.pro_access ? (
        <Button onClick={onPlans} className="smb-btn smb-btn--pri smb-btn--full">
          {!s.is_subscribed || s.reward_plus ? (s.trial_available ? t("settings.startTrial") : t("settings.choosePlan")) : t("settings.upgradeToPro")}
        </Button>
      ) : null}
    </section>
  );
};

// [title, body] translation keys per verification status.
const VERIFICATION = {
  none: ["settings.verifyNoneTitle", "settings.verifyNoneBody"],
  pending: ["settings.verifyPendingTitle", "settings.verifyPendingBody"],
  approved: ["settings.verifyApprovedTitle", "settings.verifyApprovedBody"],
  rejected: ["settings.verifyRejectedTitle", "settings.verifyRejectedBody"],
};

export const VerificationCard = ({ onOpenSpotlight }) => {
  const { t } = useI18n();
  const [me, setMe] = useState(null);
  useEffect(() => {
    axios.get(`${API}/producers/me`).then((r) => setMe(r.data), () => setMe(null));
  }, []);
  const status = me?.verification_status || "none";
  const [titleKey, bodyKey] = VERIFICATION[status] || VERIFICATION.none;
  const title = t(titleKey);
  const body = t(bodyKey);
  return (
    <section className="smb-card">
      <div className="smb-card-head">
        <h2 className="smb-card-title">{t("settings.verification")}</h2>
        <span className={`smb-pill ${status === "approved" ? "smb-pill--ok" : status === "pending" ? "smb-pill--warn" : status === "rejected" ? "smb-pill--bad" : ""}`}>
          {status === "approved" ? <BadgeCheck className="h-3 w-3" /> : null}
          {title}
        </span>
      </div>
      <p className="smb-t2 text-sm">
        {body}
        {status === "rejected" && me?.verification_note ? ` ${t("settings.verifyNote", { note: me.verification_note })}` : ""}
      </p>
      {status === "none" || status === "rejected" ? (
        <Button onClick={onOpenSpotlight} className="smb-btn smb-btn--sec smb-btn--full">
          {t("settings.requestVerification")}
        </Button>
      ) : null}
    </section>
  );
};

// Screen names are sent to the server as written; SCREEN_LABEL holds their translation keys.
const SCREENS = ["Drop", "Upload Studio", "Spotlight", "Analytics", "Pros", "Profile", "Plans", "Other"];
const SCREEN_LABEL = {
  Drop: "settings.screenDrop",
  "Upload Studio": "settings.screenUploadStudio",
  Spotlight: "settings.screenSpotlight",
  Analytics: "settings.screenAnalytics",
  Pros: "settings.screenPros",
  Profile: "settings.screenProfile",
  Plans: "settings.screenPlans",
  Other: "settings.screenOther",
};
const COPY = {
  bug: { prompt: "settings.bugPrompt", placeholder: "settings.bugPlaceholder", thanks: "settings.bugThanks" },
  idea: { prompt: "settings.ideaPrompt", placeholder: "settings.ideaPlaceholder", thanks: "settings.ideaThanks" },
};
const STATUS_LABEL = { new: "settings.statusSent", planned: "settings.statusPlanned", fixed: "settings.statusFixed", closed: "settings.statusClosed" };

export const FeedbackCard = () => {
  const { t, lang } = useI18n();
  const [kind, setKind] = useState("bug");
  const [screen, setScreen] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState([]);
  const copy = COPY[kind];
  const ready = message.trim().length >= 5;

  const loadMine = () => axios.get(`${API}/feedback/mine`).then((r) => setMine(r.data?.items || []), () => {});
  useEffect(() => {
    loadMine();
  }, []);

  const send = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      await axios.post(`${API}/feedback`, { kind, message: message.trim(), screen: screen || undefined, app_version: VERSION, platform: "web", device: navigator.userAgent.slice(0, 180) });
      toast.success(t(copy.thanks));
      setMessage("");
      setScreen(null);
      loadMine();
    } catch (error) {
      toast.error(apiError(error, t("settings.feedbackSendFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="smb-card smb-span-2">
      <div className="smb-card-head">
        <h2 className="smb-card-title">{t("settings.feedbackTitle")}</h2>
        <div className="pro-seg" role="tablist" aria-label={t("settings.feedbackKind")}>
          {[
            ["bug", t("settings.bug")],
            ["idea", t("settings.idea")],
          ].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={kind === id} className={kind === id ? "is-active" : ""} onClick={() => setKind(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="smb-eyebrow">{kind === "bug" ? t("settings.whereHappened") : t("settings.whereWouldGo")}</p>
        <div className="pf-chips">
          {SCREENS.map((name) => (
            <button key={name} type="button" role="checkbox" aria-checked={screen === name} className={`pf-chip ${screen === name ? "is-active" : ""}`} onClick={() => setScreen(screen === name ? null : name)}>
              {t(SCREEN_LABEL[name])}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="feedback-message" className="smb-eyebrow block">{t(copy.prompt)}</label>
        <Textarea id="feedback-message" rows={4} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t(copy.placeholder)} />
        <p className="smb-t3 text-xs">{t("settings.feedbackPrivacy")}</p>
      </div>
      <Button onClick={send} disabled={!ready || busy} className="smb-btn smb-btn--pri">
        {busy ? t("settings.sending") : kind === "bug" ? t("settings.sendReport") : t("settings.sendIdea")}
      </Button>
      {mine.length ? (
        <div>
          <p className="smb-eyebrow">{t("settings.whatYouSent")}</p>
          <div className="pro-rows">
            {mine.slice(0, 6).map((item) => (
              <div key={item.id} className="pro-row">
                <span className="flex-1 min-w-0">
                  <span className="block line-clamp-2">{item.message}</span>
                  <span className="smb-mono smb-t3 text-xs">
                    {item.kind === "bug" ? t("settings.bug") : t("settings.idea")}
                    {item.created_at ? ` · ${new Date(item.created_at).toLocaleDateString(lang, { month: "short", day: "numeric" })}` : ""}
                  </span>
                </span>
                <span className={`smb-pill ${item.status === "fixed" || item.status === "planned" ? "smb-pill--ok" : ""}`}>{STATUS_LABEL[item.status] ? t(STATUS_LABEL[item.status]) : item.status}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
};

export const SupportCard = ({ subscription, onFounding }) => {
  const { t } = useI18n();
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(null);
  useEffect(() => {
    axios.get(`${API}/subscription/config`).then((r) => setConfig(r.data), () => setConfig(null));
  }, []);
  const founding = config?.founding;
  const tips = config?.tip_amounts_cents || [];
  const spots = subscription?.founding_spots_left;
  if (!founding && !tips.length) return null;

  const tip = async (cents) => {
    setBusy(cents);
    try {
      const res = await axios.post(`${API}/support/tip`, { amount_cents: cents, success_url: `${window.location.origin}/dashboard?tab=settings`, cancel_url: `${window.location.origin}/dashboard?tab=settings` });
      window.location.href = res.data.checkout_url;
    } catch (error) {
      toast.error(apiError(error, t("settings.checkoutFailed")));
      setBusy(null);
    }
  };

  return (
    <section className="smb-card">
      <div className="smb-card-head">
        <h2 className="smb-card-title">{t("settings.supportTitle")}</h2>
        {founding && spots != null ? <span className="smb-mono smb-t3 text-xs">{spots > 0 ? t("settings.foundingSpotsLeft", { spots, limit: founding.limit }) : t("settings.foundingTaken")}</span> : null}
      </div>
      <p className="smb-t2 text-sm">{t("settings.supportBody")}</p>
      {founding ? (
        subscription?.founding_member ? (
          <p className="smb-acc text-sm font-semibold">{t("settings.foundingThanks")}</p>
        ) : spots === 0 ? null : (
          <>
            <Button onClick={onFounding} className="smb-btn smb-btn--pri smb-btn--full">
              {t("settings.foundingButton", { price: dollars(founding.price_cents) })}
            </Button>
            <p className="smb-t3 text-xs">{t("settings.foundingNote")}</p>
          </>
        )
      ) : null}
      {tips.length ? (
        <>
          <div className="flex gap-2">
            {tips.map((cents) => (
              <Button key={cents} onClick={() => tip(cents)} disabled={busy !== null} className="smb-btn smb-btn--sec flex-1">
                {busy === cents ? "…" : t("settings.tip", { amount: dollars(cents) })}
              </Button>
            ))}
          </div>
          <p className="smb-t3 text-xs">{t("settings.tipNote")}</p>
        </>
      ) : null}
    </section>
  );
};

export const StylePlanSection = () => {
  const { plan, setPlan } = useStylePlan();
  if (!plan) return null;
  return (
    <div className="smb-span-2">
      <StylePlanCard plan={plan} onChange={setPlan} full />
    </div>
  );
};

export const AccountLinksCard = ({ onNavigate, onLogout }) => {
  const { t } = useI18n();
  return (
  <section className="smb-card">
    <div className="smb-card-head">
      <h2 className="smb-card-title">{t("settings.account")}</h2>
      <span className="smb-mono smb-t3 text-xs">SendMyBeat {VERSION}</span>
    </div>
    <div className="pf-rows">
      {[
        ["/spotlight", t("settings.mySpotlight"), Star],
        ["/about", t("settings.about"), Info],
        ["/contact", t("settings.contact"), Mail],
        ["/privacy-policy", t("settings.privacyPolicy"), Shield],
        ["/terms", t("settings.terms"), FileText],
      ].map(([path, label, Icon]) => (
        <button key={path} type="button" className="pf-row" onClick={() => onNavigate(path)}>
          <Icon className="smb-ico" aria-hidden="true" />
          <span className="flex-1">{label}</span>
          <ChevronRight className="h-4 w-4 smb-t3" aria-hidden="true" />
        </button>
      ))}
      <button type="button" className="pf-row smb-danger" onClick={onLogout}>
        <LogOut className="smb-ico" aria-hidden="true" style={{ color: "inherit" }} />
        <span className="flex-1">{t("settings.logOut")}</span>
      </button>
    </div>
  </section>
  );
};
