import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Flame, Gift } from "lucide-react";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { getAuthToken } from "@/lib/auth";
import { track, trackOnce } from "@/lib/analytics";

// The free Plus offers, read from the public GET /api/promotions:
//  - launch week: the first N new accounts get a free week of Plus at signup (nothing to claim).
//  - streak: generating tags or uploading a video on 7 days in a row (UTC) gives a free day of Plus.
// variant "card" is the full card (landing pricing), "strip" the compact one (hero, free tag page).
// show picks "both", "launch" or "streak". The launch offer is never shown to signed in users,
// and it hides itself when the call fails, the offer is off or no spots are left.

let promotionsPromise = null;

// One request per page load, shared by every offer on the page.
const loadPromotions = () => {
  if (!promotionsPromise) {
    promotionsPromise = axios.get(`${API}/promotions`).then(
      (response) => response.data || null,
      () => null,
    );
  }
  return promotionsPromise;
};

const toLaunch = (data) => {
  const lw = data?.launch_week;
  if (!lw || !lw.enabled) return null;
  const total = Math.floor(Number(lw.spots_total)) || 0;
  const left = Math.floor(Number(lw.spots_left)) || 0;
  if (total <= 0 || left <= 0) return null;
  return { total, left: Math.min(left, total), days: Math.floor(Number(lw.days)) || 7 };
};

const toStreak = (data) => {
  const st = data?.streak;
  if (!st || !st.enabled) return null;
  return { goal: Math.floor(Number(st.goal_days)) || 7, hours: Math.floor(Number(st.reward_hours)) || 24 };
};

const weekText = (days) => (days === 7 ? "a free week of Plus" : `${days} free days of Plus`);
const claimLabel = (days) => (days === 7 ? "Get my free week" : "Get my free days");

export const rewardText = (hours) => {
  if (hours === 24) return "a free day of Plus";
  if (hours % 24 === 0) return `${hours / 24} free days of Plus`;
  return `${hours} free hours of Plus`;
};

const usePromotions = () => {
  const [data, setData] = useState(null);
  useEffect(() => {
    let alive = true;
    loadPromotions().then((result) => {
      if (alive) setData(result);
    });
    return () => {
      alive = false;
    };
  }, []);
  return data;
};

const SignupButton = ({ onSignup, onClick, size, children }) => {
  const cls = `smb-btn smb-btn--pri ${size === "sm" ? "smb-btn--sm" : ""}`;
  const handle = () => {
    onClick();
    onSignup?.();
  };
  if (onSignup) {
    return (
      <Button onClick={handle} className={cls} data-testid="free-plus-signup">
        {children}
      </Button>
    );
  }
  // Off the landing page, /?signup=1 opens the sign up form there.
  return (
    <Link to="/?signup=1" onClick={onClick} className={cls} data-testid="free-plus-signup">
      {children}
    </Link>
  );
};

const StreakDots = ({ goal }) => (
  <span className="smb-dots" aria-hidden="true">
    {Array.from({ length: Math.min(goal, 14) }, (_, i) => (
      <i key={i} className={i < goal - 1 ? "is-on" : "is-next"} />
    ))}
  </span>
);

const FreePlusOffer = ({ variant = "card", show = "both", placement, onSignup, signedIn }) => {
  const data = usePromotions();
  const loggedIn = signedIn ?? Boolean(getAuthToken());

  const launch = show !== "streak" && !loggedIn ? toLaunch(data) : null;
  const streak = show !== "launch" ? toStreak(data) : null;
  const where = placement || variant;
  const spotsLeft = launch ? launch.left : null;
  const visible = Boolean(launch || streak);

  useEffect(() => {
    if (!visible) return;
    trackOnce(`smb_free_plus_offer_viewed_${where}`, "free_plus_offer_viewed", { variant, placement: where, spots_left: spotsLeft });
  }, [visible, where, variant, spotsLeft]);

  if (!visible) return null;

  const clicked = () => track("free_plus_offer_signup_clicked", { variant, placement: where, spots_left: spotsLeft });

  if (variant === "strip") {
    return (
      <div className="smb-fpo smb-fpo--strip" data-testid="free-plus-offer">
        {launch ? (
          <div className="smb-notice smb-fpo-strip smb-fpo-strip--launch">
            <Gift className="smb-ico smb-acc" aria-hidden="true" />
            <p className="smb-fpo-strip-text">
              <b>Sign up now and get {weekText(launch.days)}.</b> {launch.left} of {launch.total} spots left. It starts automatically when you sign up.
            </p>
            <SignupButton onSignup={onSignup} onClick={clicked} size="sm">
              {claimLabel(launch.days)}
            </SignupButton>
          </div>
        ) : null}
        {streak ? (
          <div className="smb-notice smb-fpo-strip">
            <Flame className="smb-ico smb-acc" aria-hidden="true" />
            <p className="smb-fpo-strip-text">
              <b>Use SendMyBeat {streak.goal} days in a row and get {rewardText(streak.hours)}.</b> Generating tags or uploading a video to YouTube counts.
            </p>
          </div>
        ) : null}
      </div>
    );
  }

  const claimed = launch ? Math.round(((launch.total - launch.left) / launch.total) * 100) : 0;
  return (
    <div className="smb-fpo smb-fpo--card" data-testid="free-plus-offer">
      {launch ? (
        <section className="smb-fpo-panel smb-fpo-panel--launch">
          <div className="smb-fpo-top">
            <Gift className="smb-ico smb-acc" aria-hidden="true" />
            <span className="smb-pill smb-pill--ok">
              {launch.left} of {launch.total} spots left
            </span>
          </div>
          <h3 className="smb-fpo-title">Sign up now and get {weekText(launch.days)}</h3>
          <p className="smb-fpo-text">
            The first {launch.total} new accounts get {launch.days} days of Plus for free. It starts automatically when you sign up, with no card and nothing to claim.
          </p>
          <span className="smb-fpo-spots" aria-hidden="true">
            <i style={{ width: `${Math.max(4, claimed)}%` }} />
          </span>
          <SignupButton onSignup={onSignup} onClick={clicked}>
            {claimLabel(launch.days)}
          </SignupButton>
        </section>
      ) : null}
      {streak ? (
        <section className="smb-fpo-panel">
          <div className="smb-fpo-top">
            <Flame className="smb-ico smb-acc" aria-hidden="true" />
            <StreakDots goal={streak.goal} />
          </div>
          <h3 className="smb-fpo-title">
            Use SendMyBeat {streak.goal} days in a row and get {rewardText(streak.hours)}
          </h3>
          <p className="smb-fpo-text">
            Generating tags or uploading a video to YouTube counts for the day. Keep it going and it repeats every {streak.goal} days. For accounts on the Free plan.
          </p>
        </section>
      ) : null}
    </div>
  );
};

export default FreePlusOffer;
