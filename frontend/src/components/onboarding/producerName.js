// Producer name rules, kept in step with the server (POST /api/auth/producer-name): lowercase,
// no whitespace, only a-z 0-9 _ . - and 3 to 32 characters long. The first-run screen uses these
// to preview the name exactly as it will be saved and to check it before sending.

import { t } from "@/lib/i18n";

export const PRODUCER_NAME_MIN = 3;
export const PRODUCER_NAME_MAX = 32;

export const normalizeProducerName = (raw) =>
  String(raw ?? "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9_.-]/g, "");

// True when something other than spaces or capitals was left out (an emoji, "!", "é").
export const hasDroppedChars = (raw) =>
  String(raw ?? "").toLowerCase().replace(/\s+/g, "") !== normalizeProducerName(raw);

// { ok, name, message }: name is the normalized form, message says what to fix (empty when ok).
export const validateProducerName = (raw) => {
  const name = normalizeProducerName(raw);
  if (!name) return { ok: false, name, message: t("auth.pnNeedName") };
  if (name.length < PRODUCER_NAME_MIN) {
    return { ok: false, name, message: t("auth.pnMin", { count: PRODUCER_NAME_MIN }) };
  }
  if (name.length > PRODUCER_NAME_MAX) {
    return { ok: false, name, message: t("auth.pnMax", { count: PRODUCER_NAME_MAX }) };
  }
  return { ok: true, name, message: "" };
};

// The server's `detail` when it's a readable string, otherwise a general line.
export const producerNameErrorMessage = (error) => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail.trim();
  return t("auth.pnSaveFailed");
};
