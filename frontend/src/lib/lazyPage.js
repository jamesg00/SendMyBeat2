import { lazy } from "react";
import { loadEnglishRest } from "@/locales";

// Pages other than the landing page load as their own chunk the first time they're opened, so a
// phone opening the homepage doesn't download and parse the Dashboard, Upload Studio, admin pages
// and every free tool first. Each page waits for the rest of the English lines too (only the
// landing page's lines ship with the first load).
//
// After a deploy the old chunk files are gone, so a tab left open from before can fail to load a
// page. Then the page reloads once to pick up the new build, instead of showing a blank screen.

const RELOAD_KEY = "smb_chunk_reload";

const importPage = (load) =>
  load().then(
    (mod) => {
      try {
        sessionStorage.removeItem(RELOAD_KEY);
      } catch {
        /* private mode */
      }
      return mod;
    },
    (error) => {
      let reloaded = false;
      try {
        reloaded = sessionStorage.getItem(RELOAD_KEY) === "1";
        if (!reloaded) sessionStorage.setItem(RELOAD_KEY, "1");
      } catch {
        reloaded = true; // can't remember a reload, so don't risk a loop
      }
      if (!reloaded) {
        window.location.reload();
        return new Promise(() => {}); // keep showing the loading screen while it reloads
      }
      throw error;
    },
  );

const lazyPage = (load) => {
  const Page = lazy(() => Promise.all([importPage(load), loadEnglishRest()]).then(([mod]) => mod));
  // Start fetching ahead of time, e.g. when someone is likely to open the page next.
  Page.preload = () => {
    load().catch(() => {});
    loadEnglishRest();
  };
  return Page;
};

export default lazyPage;
