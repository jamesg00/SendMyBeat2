import React, { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Settings card: the email used to reset a forgotten password. Optional.
const AccountEmailCard = ({ user, onSaved }) => {
  const saved = user?.email || "";
  const [email, setEmail] = useState(saved);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEmail(saved);
  }, [saved]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const response = await axios.put(`${API}/auth/email`, { email: email.trim() || null });
      toast.success(response.data?.email ? "Email saved." : "Email removed.");
      onSaved?.(response.data?.email || null);
    } catch (error) {
      const detail = error.response?.data?.detail;
      const message = typeof detail === "string"
        ? detail
        : Array.isArray(detail) && detail[0]?.msg
          ? String(detail[0].msg).replace(/^Value error, /, "")
          : "Couldn't save your email.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="smb-card">
      <div className="smb-card-head">
        <h2 className="smb-card-title">Email</h2>
        {saved ? (
          <span className="smb-pill smb-pill--ok"><span className="smb-pill-dot" />Saved</span>
        ) : (
          <span className="smb-pill smb-pill--warn">Not set</span>
        )}
      </div>
      <p className="smb-t2">
        {saved
          ? "Used only to reset your password if you forget it."
          : "Add an email so you can reset your password if you forget it. We only use it for that."}
      </p>
      <form onSubmit={save} className="smb-row-2">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          autoComplete="email"
          aria-label="Email"
        />
        <Button type="submit" className="smb-btn smb-btn--sec" disabled={saving || email.trim() === saved}>
          {saving ? "Saving..." : "Save"}
        </Button>
      </form>
    </section>
  );
};

export default AccountEmailCard;
