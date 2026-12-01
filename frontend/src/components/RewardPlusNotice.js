import React, { useEffect, useState } from "react";
import { Flame, Gift, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { track, trackOnce } from "@/lib/analytics";

// Free "reward Plus" (launch week or a 7-day streak) and the streak progress note. Reward Plus has
// no Stripe subscription behind it, so billing UI checks status.reward_plus before offering billing.

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

// "Dec 8", or "Dec 8, 3:00 PM" when less than two days are left.
export const formatRewardEnd = (iso) => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const opts = { month: "short", day: "numeric" };
  if (date.getTime() - Date.now() < TWO_DAYS_MS) {
    opts.hour = "numeric";
    opts.minute = "2-digit";
  }
  return date.toLocaleString(undefined, opts);
};

const dismissKey = (status) => `smb_reward_notice_${status.reward_kind}_${status.reward_ends_at}`;

const isDismissed = (key) => {
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};

const RewardPlusNotice = ({ status, onPlans }) => {
  const reward = Boolean(status?.reward_plus);
  const key = reward ? dismissKey(status) : null;
  const [dismissed, setDismissed] = useState(() => (key ? isDismissed(key) : false));

  const kind = status?.reward_kind;
  const endsAt = status?.reward_ends_at;
  useEffect(() => {
    if (!key) return;
    setDismissed(isDismissed(key));
    trackOnce(`smb_reward_${kind}_${endsAt}`, "reward_plus_started", { kind });
  }, [key, kind, endsAt]);

  if (!status) return null;

  if (reward) {
    if (dismissed) return null;
    const ends = formatRewardEnd(status.reward_ends_at);
    const planName = status.reward_plan === "max" ? "Pro" : "Plus";
    const text =
      status.reward_kind === "beat_battle"
        ? `You won the beat battle, so ${planName} is free until ${ends}.`
        : status.reward_kind === "admin"
          ? `${planName} is free until ${ends}, a gift from SendMyBeat.`
          : status.reward_kind === "streak"
            ? `You used SendMyBeat 7 days in a row, so ${planName} is free until ${ends}.`
            : `You're one of our first 50 producers, so ${planName} is free for a week. Ends ${ends}.`;
    const dismiss = () => {
      setDismissed(true);
      try {
        window.sessionStorage.setItem(key, "1");
      } catch {
        // Storage blocked: it just stays hidden until the next load.
      }
    };
    return (
      <div className="smb-notice" data-testid="reward-plus-notice">
        <Gift className="smb-ico" aria-hidden="true" />
        <p>{text}</p>
        <Button
          onClick={() => {
            track("reward_banner_plans_clicked", { kind: status.reward_kind });
            onPlans?.();
          }}
          className="smb-btn smb-btn--ghost smb-btn--sm"
        >
          See plans
        </Button>
        <button type="button" onClick={dismiss} className="smb-btn smb-btn--ghost smb-btn--sm" aria-label="Dismiss">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (!status.streak_reward_available) return null;
  const days = Number(status.streak_days) || 0;
  const goal = Number(status.streak_goal) || 7;
  let text;
  if (days === 0) {
    text = `Make tags or upload today to start a streak. ${goal} days in a row gets you a free Plus day.`;
  } else {
    text = `Day ${days} of ${goal}: use SendMyBeat ${goal} days in a row for a free Plus day.`;
    if (!status.streak_today) text += " Make tags or upload today to keep it going.";
  }
  return (
    <div className="smb-notice" data-testid="streak-notice">
      <Flame className="smb-ico" aria-hidden="true" />
      <p className="text-sm">{text}</p>
    </div>
  );
};

export default RewardPlusNotice;
