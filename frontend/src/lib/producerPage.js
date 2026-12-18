import { undergroundPath } from "@/lib/underground";

// Every producer's own public page lives at /producer/<their producer name>. Underground
// producers who haven't claimed theirs yet keep their /underground/<slug> page.
export const producerPath = (producer) => {
  if (producer?.underground && !producer?.claimed) return undergroundPath(producer);
  // The page also opens by account id, for the few places that only know the id.
  const name = String(producer?.username || "").trim() || String(producer?.user_id || "").trim();
  return name && !name.startsWith("underground:") ? `/producer/${encodeURIComponent(name)}` : null;
};

export const producerShareUrl = (producer, origin = window.location.origin) => {
  const path = producerPath(producer);
  return path ? `${origin}${path}` : origin;
};

// Share with the phone's share sheet where there is one, otherwise copy the link.
// Resolves to "shared", "copied", "cancelled" or "failed".
export async function shareProducerPage(producer, { title } = {}) {
  const url = producerShareUrl(producer);
  if (typeof navigator !== "undefined" && navigator.share && window.matchMedia?.("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title: title || producer?.username, url });
      return "shared";
    } catch (err) {
      if (err?.name === "AbortError") return "cancelled";
    }
  }
  if (!navigator?.clipboard) return "failed";
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
