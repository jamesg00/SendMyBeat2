import { toast } from "sonner";

// Free (gifted) plans and the daily streak, from GET /api/subscription/status:
// comp_plan ("plus" | "max" | null), comp_until, comp_source, has_billing and streak.
// "max" is shown to people as Pro.

export const shortDate = (value) => {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export const planName = (plan) => (plan === "max" || plan === "pro" ? "Pro" : "Plus");

// A gifted plan with nothing billed through Stripe: there's no billing portal to open for it.
export const isCompOnly = (status) => Boolean(status?.comp_plan) && !status?.has_billing;

// "Free Pro until Dec 8" (or "Free Pro" when the end date is missing).
export const compLabel = (plan, until) => {
  const date = shortDate(until);
  return `Free ${planName(plan)}${date ? ` until ${date}` : ""}`;
};

export const COMP_SOURCE_NOTE = {
  launch_week: "Thanks for being one of our first 50 producers.",
  streak: "You earned it with your daily streak.",
  beat_battle: "Your prize for winning a beat battle.",
  admin: "A gift from the SendMyBeat team.",
};

// The toast for a 7-day streak that just paid out (reward on a tag run or an upload).
export const showStreakReward = (reward) => {
  if (!reward || reward.type !== "streak") return false;
  const days = Number(reward.days_granted) || 1;
  const streakDays = Number(reward.streak_days) || 7;
  const gift = days === 1 ? "a free day of Plus" : `${days} free days of Plus`;
  toast.success(`${streakDays}-day streak! You got ${gift}.`);
  return true;
};

// Once per account: the welcome toast for the launch week gift. Works for email sign up and
// for Google (which redirects), since it keys off the status rather than the sign up response.
const launchWeekShown = new Set();
export const maybeShowLaunchWeekToast = (status, userId) => {
  if (!userId || status?.comp_source !== "launch_week") return;
  const key = `smb_launch_week_seen_${userId}`;
  if (launchWeekShown.has(key)) return;
  launchWeekShown.add(key);
  try {
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(key, "1");
  } catch (error) {
    // Storage blocked: the in-memory set still keeps it to once per page load.
  }
  toast.success("Welcome! You're one of our first 50 producers, so Plus is free for a week.");
};
