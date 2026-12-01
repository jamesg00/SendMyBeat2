import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// The message to show when the server answers 402 (out of credits / needs a plan). Uses the
// server's own words when it sent some, else the fallback.
export function paywallMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (detail && typeof detail.message === "string" && detail.message.trim()) return detail.message;
  return fallback;
}

// Fallback paywall copy for the free account (5 tag generations a day, 3 Upload Studio videos once).
export const FREE_GENERATIONS_USED = "You've used today's 5 free generations. More tomorrow, or upgrade.";
export const FREE_UPLOADS_USED = "You've used your 3 free Upload Studio videos. Upgrade to keep uploading.";
