// Tiny wrapper around PostHog (loaded in public/index.html). Every call is a no-op when PostHog
// isn't there (ad blockers, tests) and never throws. Keep props small: never send tag text,
// file names, emails or tokens.

const getPosthog = () => {
  try {
    if (typeof window === "undefined") return null;
    const ph = window.posthog;
    return ph && typeof ph === "object" ? ph : null;
  } catch {
    return null;
  }
};

export const track = (event, props) => {
  try {
    const ph = getPosthog();
    if (ph && typeof ph.capture === "function") {
      ph.capture(event, props || {});
    }
  } catch {
    // Analytics must never break the app.
  }
};

// Uses the account id as the distinct id. Only non-sensitive properties go along.
export const identify = (user, extra) => {
  try {
    const ph = getPosthog();
    if (!ph || typeof ph.identify !== "function" || !user || !user.id) return;
    const props = {};
    if (user.username) props.username = String(user.username);
    const plan = (extra && extra.plan) || user.plan;
    if (plan) props.plan = String(plan);
    ph.identify(String(user.id), props);
  } catch {
    // Ignore.
  }
};

export const reset = () => {
  try {
    const ph = getPosthog();
    if (ph && typeof ph.reset === "function") {
      ph.reset();
    }
  } catch {
    // Ignore.
  }
};

// Fires `event` only the first time it happens in this browser (remembered in localStorage).
export const trackOnce = (storageKey, event, props) => {
  try {
    if (window.localStorage.getItem(storageKey)) return;
    window.localStorage.setItem(storageKey, "1");
  } catch {
    // Storage blocked: skip the one-time event rather than send it on every run.
    return;
  }
  track(event, props);
};
