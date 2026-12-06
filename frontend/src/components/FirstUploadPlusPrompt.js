import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";

const STORAGE_KEY = "smb_first_upload_plus_prompt";

/**
 * After a free user's first successful YouTube upload, ask them to keep going on Plus.
 * Once per browser. Paid / already-prompted users never see it.
 */
export function maybeShowFirstUploadPlusPrompt({ isSubscribed, onShow }) {
  if (isSubscribed) return false;
  try {
    if (window.localStorage.getItem(STORAGE_KEY)) return false;
  } catch {
    return false;
  }
  onShow?.();
  return true;
}

export function markFirstUploadPlusPromptSeen() {
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // ignore
  }
}

const FirstUploadPlusPrompt = ({ open, onOpenChange, onUpgrade }) => {
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    setVisible(open);
    if (open) {
      markFirstUploadPlusPromptSeen();
      track("paywall_shown", { feature: "first_upload_plus" });
    }
  }, [open]);

  const close = (next) => {
    setVisible(next);
    onOpenChange?.(next);
  };

  return (
    <Dialog open={visible} onOpenChange={close}>
      <DialogContent className="bg-[var(--card-bg)] border border-[var(--border-color)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Your beat is on YouTube</DialogTitle>
          <DialogDescription>
            Nice — that first upload is the hard part. Plus is $5/mo for 50 tag runs and 50 uploads, no watermark, so you
            can keep dropping type beats every week.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            type="button"
            className="smb-btn smb-btn--pri"
            onClick={() => {
              track("upgrade_clicked", { plan: "plus", trial: false, from: "first_upload_plus" });
              close(false);
              onUpgrade?.("plus");
            }}
          >
            Get Plus — $5/mo
          </Button>
          <Button type="button" variant="ghost" className="smb-btn smb-btn--sec" onClick={() => close(false)}>
            Not now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default FirstUploadPlusPrompt;
