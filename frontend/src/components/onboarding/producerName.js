// Producer name rules, kept in step with the server (POST /api/auth/producer-name): lowercase,
// no whitespace, only a-z 0-9 _ . - and 3 to 32 characters long. The first-run screen uses these
// to preview the name exactly as it will be saved and to check it before sending.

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
  if (!name) return { ok: false, name, message: "Type the name you go by." };
  if (name.length < PRODUCER_NAME_MIN) {
    return { ok: false, name, message: `At least ${PRODUCER_NAME_MIN} characters.` };
  }
  if (name.length > PRODUCER_NAME_MAX) {
    return { ok: false, name, message: `${PRODUCER_NAME_MAX} characters max.` };
  }
  return { ok: true, name, message: "" };
};

// The server's `detail` when it's a readable string, otherwise a general line.
export const producerNameErrorMessage = (error) => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail.trim();
  return "Couldn't save that name. Check your connection and try again.";
};
