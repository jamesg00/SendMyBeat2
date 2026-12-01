import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Settings } from "lucide-react";
import axios from "axios";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";

// Credit meters. In the signed-in shell this sits at the bottom of the sidebar on
// desktop and at the top of the page on phones.

const pct = (remaining, total) => (total ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0);

const Meter = ({ label, remaining, total }) => (
  <div className="smb-meter">
    <div className="smb-meter-row">
      <span className="smb-meter-label">{label}</span>
      <span className="smb-meter-value">{remaining}/{total}</span>
    </div>
    <div className="smb-bar">
      <i className={`smb-bar-fill ${remaining / (total || 1) <= 0.2 ? "smb-bar-fill--warn" : ""}`} style={{ width: `${pct(remaining, total)}%` }} />
    </div>
  </div>
);

const SubscriptionBanner = ({
  creditsRemaining,
  uploadCreditsRemaining,
  creditsTotal = 3,
  uploadsTotal = 3,
  resetsAt,
  isSubscribed,
  rewardPlus = false,
  plan = "free",
  counter,
  onUpgrade,
  API,
  showManageButton = true,
}) => {
  const { t } = useI18n();
  const [loadingPortal, setLoadingPortal] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Free accounts ("starter"): AI generations reset every day, Upload Studio videos are one-time.
  const isStarter = counter === "starter";

  const getResetMessage = () => {
    if (!resetsAt) return t(isStarter ? "plans.resetDailyStarter" : "plans.resetMidnight");
    const resetDate = new Date(resetsAt);
    if (Number.isNaN(resetDate.getTime())) return t("plans.resetMidnight");
    const diffMs = resetDate.getTime() - nowMs;
    if (diffMs <= 0) return t("plans.resetAt", { time: resetDate.toLocaleString() });
    const totalSec = Math.floor(diffMs / 1000);
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    return t(isStarter ? "plans.aiResetsIn" : "plans.resetsIn", { h: hours, m: minutes });
  };

  const handleManageSubscription = async () => {
    setLoadingPortal(true);
    try {
      const response = await axios.post(`${API}/subscription/portal`);
      window.location.href = response.data.url;
    } catch (error) {
      toast.error(t("plans.manageFailed"));
      setLoadingPortal(false);
    }
  };

  if (isSubscribed) {
    const isPro = plan === "max" || plan === "pro";
    const title = isPro ? "SendMyBeat Pro" : rewardPlus ? t("plans.plusFreeTitle") : "SendMyBeat Plus";

    return (
      <div className="smb-credits" data-testid="subscription-banner">
        <div className="smb-credits-head">
          <span className="smb-credits-title">{title}</span>
          <span className="smb-pill smb-pill--ok">{t("plans.metered")}</span>
        </div>
        <Meter label={t("plans.meterAi")} remaining={creditsRemaining} total={creditsTotal} />
        <Meter label={t("plans.meterUploads")} remaining={uploadCreditsRemaining} total={uploadsTotal} />
        <p className="smb-credits-meta">{t(rewardPlus ? "plans.metaPerDay" : "plans.metaPerMonth", { ai: creditsTotal, uploads: uploadsTotal })}</p>
        {/* Reward Plus has no Stripe subscription, so there is nothing to manage. */}
        {showManageButton && !rewardPlus ? (
          <Button
            onClick={handleManageSubscription}
            disabled={loadingPortal}
            variant="outline"
            className="smb-btn smb-btn--sec smb-btn--sm smb-btn--full"
          >
            <Settings className="mr-2 h-4 w-4" />
            {loadingPortal ? t("plans.loading") : t("plans.manage")}
          </Button>
        ) : null}
      </div>
    );
  }

  if (creditsRemaining === undefined || uploadCreditsRemaining === undefined) {
    return null;
  }

  return (
    <div className="smb-credits" data-testid="subscription-banner">
      <div className="smb-credits-head">
        <span className="smb-credits-title">{isStarter ? t("plans.freePlan") : t("plans.freeDaily")}</span>
      </div>
      <Meter label={isStarter ? t("plans.meterAiToday") : t("plans.meterAi")} remaining={creditsRemaining} total={creditsTotal} />
      <Meter label={isStarter ? t("plans.meterStudio") : t("plans.meterUploads")} remaining={uploadCreditsRemaining} total={uploadsTotal} />
      <p className="smb-credits-meta">{getResetMessage()}</p>
      {isStarter ? <p className="smb-credits-meta">{t("plans.studioOneTime")}</p> : null}
      <Button
        onClick={onUpgrade}
        className="smb-btn smb-btn--pri smb-btn--sm smb-btn--full"
        data-testid="upgrade-banner-btn"
      >
        <Sparkles className="mr-2 h-4 w-4" />
        {t("plans.upgrade")}
      </Button>
    </div>
  );
};

export default SubscriptionBanner;
