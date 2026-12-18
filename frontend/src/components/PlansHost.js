import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { API } from "@/App";
import { track } from "@/lib/analytics";
import UpgradeModal from "@/components/UpgradeModal";
import { useI18n } from "@/lib/i18n";

// Opens the plans on top of whatever page you're on, so closing them leaves you where you were.
// Call openPlans("pro") from anywhere; the one PlansHost in App.js shows the dialog.
const OPEN_EVENT = "smb:open-plans";

export const openPlans = (reason = "pro") => {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { reason } }));
};

const PlansHost = () => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("pro");
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onOpen = (event) => {
      setReason(event.detail?.reason || "pro");
      setOpen(true);
      axios.get(`${API}/subscription/status`).then(
        (r) => setStatus(r.data),
        () => setStatus(null),
      );
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  const handleUpgrade = async (plan = "plus", trial = false) => {
    track("upgrade_clicked", { plan, trial: Boolean(trial), from: window.location.pathname });
    setLoading(true);
    try {
      const response = await axios.post(`${API}/subscription/create-checkout`, {
        success_url: `${window.location.origin}/dashboard?upgraded=true`,
        cancel_url: window.location.href,
        plan,
        trial,
      });
      if (response.data?.switched) {
        toast.success(t("plans.switchedPlan", { plan: plan === "plus" ? "Plus" : "Pro" }));
        window.location.reload();
        return;
      }
      window.location.href = response.data.checkout_url;
    } catch (error) {
      const detail = error?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : detail?.message || t("plans.checkoutFailed"));
      setLoading(false);
    }
  };

  return (
    <UpgradeModal
      open={open}
      onClose={() => setOpen(false)}
      onUpgrade={handleUpgrade}
      loading={loading}
      subscription={status}
      initialPlan={reason === "plus" ? "plus" : "max"}
    />
  );
};

export default PlansHost;
