import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAuthToken } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import "@/pages/PolicyPages.css";

const BTN_CLASS = "policy-back-btn flex items-center gap-1 text-sm transition-transform hover:scale-105 sm:gap-2 sm:text-base";

// The way back from the public pages (trending list, artist tag pages, free tools, guides).
// Signed in, it always returns to the Drop tab, however many pages deep they went from the
// Drop's "See all". Signed out, it's a plain Back when they came from another page on the
// site, and nothing when they landed here from search (the page's own links take over).
const BackToDrop = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const signedIn = Boolean(getAuthToken());
  const cameFromSite = typeof window !== "undefined" && (window.history.state?.idx ?? 0) > 0;

  if (!signedIn && !cameFromSite) return null;

  return (
    <div className="policy-header mb-4 sm:mb-6" data-testid="back-to-drop">
      {signedIn ? (
        <Button variant="ghost" asChild className={BTN_CLASS}>
          <Link to="/dashboard?tab=workflow">
            <ArrowLeft className="h-3 w-3 sm:h-4 sm:w-4" aria-hidden="true" />
            {t("tools.backToDrop")}
          </Link>
        </Button>
      ) : (
        <Button variant="ghost" onClick={() => navigate(-1)} className={BTN_CLASS}>
          <ArrowLeft className="h-3 w-3 sm:h-4 sm:w-4" aria-hidden="true" />
          {t("tools.back")}
        </Button>
      )}
    </div>
  );
};

export default BackToDrop;
