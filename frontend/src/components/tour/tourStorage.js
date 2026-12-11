// Remembers, per account and per browser, that the tour was seen (finished or skipped).
// Saving is best effort: private windows or blocked storage just mean it may show again.

const KEY = (userId) => `smb.tour.v1.seen.${userId || "anon"}`;

// Accounts this new see the tour on their own; everyone else can start it from Settings.
export const NEW_ACCOUNT_DAYS = 14;

export const hasSeenTour = (userId) => {
  try {
    return Boolean(window.localStorage.getItem(KEY(userId)));
  } catch {
    return false;
  }
};

export const markTourSeen = (userId) => {
  try {
    window.localStorage.setItem(KEY(userId), new Date().toISOString());
  } catch {
    // storage blocked
  }
};

export const isNewAccount = (createdAt, now = Date.now()) => {
  if (!createdAt) return false;
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return false;
  return now - created < NEW_ACCOUNT_DAYS * 24 * 60 * 60 * 1000;
};

/** Whether to open the tour by itself for this account. */
export const shouldAutoStartTour = (user, now = Date.now()) =>
  Boolean(user?.id) && isNewAccount(user.created_at, now) && !hasSeenTour(user.id);

// A new account's first visit goes straight to quick upload, so the first beat goes up before
// anything else; the tour opens by itself on a later visit. One id per page load tells the visit
// the tour was put off on apart from later ones.
const LATER_KEY = (userId) => `smb.tour.v1.later.${userId || "anon"}`;
const PAGE_LOAD = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const readLater = (userId) => {
  try {
    return window.localStorage.getItem(LATER_KEY(userId));
  } catch {
    return null;
  }
};

/**
 * For an account the tour would open for by itself: "upload" on the visit it is put off on (it
 * is put off the first time this is asked), "tour" on any later visit.
 */
export const firstVisitPlan = (userId) => {
  const later = readLater(userId);
  if (later && later !== PAGE_LOAD) return "tour";
  if (!later) {
    try {
      window.localStorage.setItem(LATER_KEY(userId), PAGE_LOAD);
    } catch {
      // storage blocked: every visit counts as the first, and the tour stays in Settings
    }
  }
  return "upload";
};
