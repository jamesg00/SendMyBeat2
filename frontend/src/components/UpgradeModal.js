import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// The plans, matching the app's paywall and backend/server.py (TRIAL_DAILY_*, PLUS_V2_* and PRO_V2_*).
// Plus is "plus" and Pro is "max" to the server. blurbKey and bulletKeys are "plans" translation keys.

const PLANS = [
  {
    id: "plus",
    name: "Plus",
    price: "$5",
    blurbKey: "plans.plusBlurb",
    bulletKeys: ["plans.plusB1", "plans.plusB2", "plans.plusB3", "plans.plusB4"],
  },
  {
    id: "max",
    name: "Pro",
    price: "$10",
    blurbKey: "plans.proBlurb",
    bulletKeys: ["plans.proB1", "plans.proB2", "plans.proB3", "plans.proB4", "plans.proB5"],
  },
];

const UpgradeModal = ({ open, onClose, onUpgrade, loading, subscription, initialPlan }) => {
  const { t } = useI18n();
  const trialAvailable = Boolean(subscription?.trial_available);
  const onTrial = Boolean(subscription?.trial);
  // Free reward Plus has no Stripe subscription: choosing a plan works like it does for free users.
  const onReward = Boolean(subscription?.reward_plus);
  const plan = subscription?.plan;
  const currentPlan = onTrial || onReward ? null : plan === "max" || plan === "pro" ? "max" : plan === "plus" ? "plus" : null;
  const subscribed = Boolean(subscription?.is_subscribed) && !onReward;

  const [selected, setSelected] = useState("plus");

  useEffect(() => {
    if (!open) return;
    // Preselect the plan the page asked for, or else the plan the user doesn't have yet.
    if (initialPlan && initialPlan !== currentPlan) setSelected(initialPlan);
    else setSelected(currentPlan === "plus" ? "max" : "plus");
  }, [open, currentPlan, initialPlan]);

  const choice = PLANS.find((p) => p.id === selected) || PLANS[0];
  const isCurrent = currentPlan === choice.id;
  const startsTrial = trialAvailable && choice.id === "plus";

  let cta = t(subscribed ? "plans.switchToPlan" : "plans.getPlan", { plan: choice.name });
  if (startsTrial) cta = t("plans.startTrial");
  else if (onTrial && choice.id === "max") cta = t("plans.switchProToday");
  if (isCurrent) cta = t("plans.yourPlan");

  const dueToday = startsTrial ? "$0.00" : `${choice.price}.00`;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="smb-sheet max-w-[480px]" data-testid="upgrade-modal">
        <span className="smb-grab" aria-hidden="true" />
        <DialogHeader className="text-left">
          <DialogTitle className="smb-sheet-title">{t("plans.choosePlan")}</DialogTitle>
          <DialogDescription className="smb-t2">
            {trialAvailable ? t("plans.descTrial") : t("plans.descDefault")}
          </DialogDescription>
        </DialogHeader>

        <div className="smb-opts" role="radiogroup" aria-label={t("plans.planAria")}>
          {PLANS.map((p) => {
            const on = selected === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                className={`smb-opt ${on ? "is-active" : ""}`}
                onClick={() => setSelected(p.id)}
                data-testid={`plan-option-${p.id}`}
              >
                <span className="smb-radio" aria-hidden="true" />
                <span className="smb-opt-body">
                  <b>
                    SendMyBeat {p.name}
                    {currentPlan === p.id ? <span className="smb-badge smb-badge--sm">{t("plans.current")}</span> : null}
                    {p.id === "max" && currentPlan !== p.id ? <span className="smb-badge smb-badge--sm usx-badge-acc">{t("plans.mostPopular")}</span> : null}
                  </b>
                  <span>{t(p.blurbKey)}</span>
                </span>
                <span className="smb-opt-price">{p.price}<small>{t("plans.perMonth")}</small></span>
              </button>
            );
          })}
        </div>

        <ul className="smb-checklist">
          {choice.bulletKeys.map((b) => (
            <li key={b}>
              <Check aria-hidden="true" />
              <span>{t(b)}</span>
            </li>
          ))}
        </ul>

        <div className="smb-sum">
          <div>
            <span className="smb-t2">{startsTrial ? t("plans.afterTrial") : t("plans.billedMonthly")}</span>
            <span className="smb-mono">{t("plans.pricePerMonth", { price: choice.price })}</span>
          </div>
          <div className="smb-sum-total">
            <span>{t("plans.dueToday")}</span>
            <span className="smb-mono">{dueToday}</span>
          </div>
        </div>

        <Button
          onClick={isCurrent ? undefined : () => onUpgrade(choice.id, startsTrial)}
          disabled={loading || isCurrent}
          className="smb-btn smb-btn--pri smb-btn--lg smb-btn--full"
          data-testid="upgrade-confirm-btn"
        >
          {loading ? t("plans.openingCheckout") : cta}
        </Button>
        <p className="smb-fineprint">{t("plans.fineprint")}</p>
      </DialogContent>
    </Dialog>
  );
};

export default UpgradeModal;
