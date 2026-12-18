import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"
import { t } from "@/lib/i18n";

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

// Fallback paywall copy for the free account (5 tag generations a day, 3 Upload Studio videos once),
// in the language that's active when the toast shows.
export const freeGenerationsUsed = () => t("plans.freeGenerationsUsed");
export const freeUploadsUsed = () => t("plans.freeUploadsUsed");
