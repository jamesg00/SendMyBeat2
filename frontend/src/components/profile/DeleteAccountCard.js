import React, { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { API } from "@/App";
import { track } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isCompOnly } from "@/lib/compPlan";

// Settings card: delete your own account. Asks for your password (if the account has one)
// and for DELETE typed out, then logs you out.
const DeleteAccountCard = ({ user, subscription, onDeleted }) => {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const needsPassword = user?.has_password !== false;
  // A gifted plan has no Stripe subscription to cancel.
  const paid = Boolean(subscription?.is_subscribed) && !isCompOnly(subscription);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPassword("");
    setConfirm("");
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await axios.post(`${API}/auth/delete-account`, { password: password || null, confirm: confirm.trim() });
      track("account_deleted");
      toast.success("Your account is deleted.");
      onDeleted?.();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Couldn't delete your account. Try again.");
      setBusy(false);
    }
  };

  const ready = confirm.trim().toUpperCase() === "DELETE" && (!needsPassword || password.length > 0);

  return (
    <section className="smb-card smb-span-2" data-testid="delete-account-card">
      <div className="smb-card-head">
        <h2 className="smb-card-title">Delete account</h2>
      </div>
      <div className="smb-tour-cta">
        <p className="smb-t2">
          Removes your account, your Spotlight profile and your YouTube connection. This can't be undone.
        </p>
        <Button type="button" onClick={() => setOpen(true)} className="smb-btn smb-btn--danger" data-testid="delete-account-open">
          Delete account
        </Button>
      </div>

      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent className="smb-sheet max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              {paid
                ? "Your plan is cancelled right away and won't renew. Your profile, Spotlight listing and YouTube connection are removed for good."
                : "Your profile, Spotlight listing and YouTube connection are removed for good."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            {needsPassword ? (
              <label className="block space-y-1">
                <span className="smb-t2 text-sm">Your password</span>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              </label>
            ) : null}
            <label className="block space-y-1">
              <span className="smb-t2 text-sm">Type DELETE to confirm</span>
              <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
            </label>
            {error ? <p className="smb-danger text-sm" role="alert">{error}</p> : null}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" onClick={close} className="smb-btn smb-btn--sec" disabled={busy}>
                Keep my account
              </Button>
              <Button type="submit" className="smb-btn smb-btn--danger" disabled={!ready || busy} data-testid="delete-account-confirm">
                {busy ? "Deleting..." : "Delete for good"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default DeleteAccountCard;
