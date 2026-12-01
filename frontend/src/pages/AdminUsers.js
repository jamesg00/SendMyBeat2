import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API } from "@/App";
import AppShell from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle, Copy, Gift, RefreshCw, Search, ShieldOff, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

// Admin: find accounts, gift a free plan (beat battle prizes and the like), feature a producer
// on Spotlight, or disable (soft delete) or hard delete accounts.

const PAGE_SIZE = 25;

const errorText = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (detail?.message) return detail.message;
  return fallback;
};

// Free Plus or Pro an account has right now (launch week, streak or a gift). "max" is shown as Pro.
const shortDate = (value) => {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};
const planName = (plan) => (plan === "max" || plan === "pro" ? "Pro" : "Plus");
const compLabel = (plan, until) => {
  const date = shortDate(until);
  return `Free ${planName(plan)}${date ? ` until ${date}` : ""}`;
};

const GIFT_DEFAULTS = { plan: "max", days: "7", reason: "beat_battle" };

const formatDate = (value) => {
  if (!value) return "–";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

export default function AdminUsers() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, page_size: PAGE_SIZE, total: 0, total_pages: 1 });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [giftUser, setGiftUser] = useState(null);
  const [giftForm, setGiftForm] = useState(GIFT_DEFAULTS);
  const [gifting, setGifting] = useState(false);
  const [giftError, setGiftError] = useState(null);
  const [featuringId, setFeaturingId] = useState(null);

  const fetchUsers = async (nextPage = pagination.page) => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/admin/users`, { params: { search: search.trim() || undefined, page: nextPage, page_size: PAGE_SIZE } });
      setUsers(response.data.users || []);
      setPagination(response.data.pagination || { page: nextPage, page_size: PAGE_SIZE, total: 0, total_pages: 1 });
      setError(null);
    } catch (err) {
      setError(err?.response?.status === 403 ? "This page is only for admin accounts." : errorText(err, "Couldn't load users."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers(1);
  }, []);

  const runAction = async () => {
    if (!confirmAction) return;
    setActing(true);
    try {
      if (confirmAction.type === "disable") await axios.post(`${API}/admin/users/${confirmAction.user.id}/disable`);
      else await axios.delete(`${API}/admin/users/${confirmAction.user.id}`);
      toast.success(confirmAction.type === "disable" ? `${confirmAction.user.username || "User"} disabled` : `${confirmAction.user.username || "User"} deleted`);
      setConfirmAction(null);
      await fetchUsers(pagination.page);
    } catch (err) {
      setError(errorText(err, "That didn't work."));
    } finally {
      setActing(false);
    }
  };

  const openGift = (user) => {
    setGiftUser(user);
    setGiftForm(GIFT_DEFAULTS);
    setGiftError(null);
  };

  const closeGift = () => {
    if (gifting) return;
    setGiftUser(null);
    setGiftError(null);
  };

  const giftDays = Math.round(Number(giftForm.days));
  const giftDaysValid = Number.isFinite(giftDays) && giftDays >= 1 && giftDays <= 365;

  const submitGift = async (event) => {
    event?.preventDefault?.();
    if (!giftUser || !giftDaysValid) return;
    setGifting(true);
    setGiftError(null);
    try {
      const response = await axios.post(`${API}/admin/users/${giftUser.id}/gift-plan`, {
        plan: giftForm.plan,
        days: giftDays,
        reason: giftForm.reason,
      });
      const plan = response.data?.reward_plan || giftForm.plan;
      const until = shortDate(response.data?.reward_ends_at);
      toast.success(`Gave ${giftUser.username || "them"} ${planName(plan)}${until ? ` until ${until}` : ""}`);
      setGiftUser(null);
      await fetchUsers(pagination.page);
    } catch (err) {
      setGiftError(errorText(err, "Couldn't give that plan."));
    } finally {
      setGifting(false);
    }
  };

  const removeGift = async () => {
    if (!giftUser) return;
    setGifting(true);
    setGiftError(null);
    try {
      await axios.post(`${API}/admin/users/${giftUser.id}/gift-plan`, { plan: "none", days: 0 });
      toast.success(`Removed the free plan from ${giftUser.username || "that account"}`);
      setGiftUser(null);
      await fetchUsers(pagination.page);
    } catch (err) {
      setGiftError(errorText(err, "Couldn't remove the free plan."));
    } finally {
      setGifting(false);
    }
  };

  const toggleSpotlight = async (user) => {
    if (!user?.has_profile || featuringId) return;
    const featured = !user.spotlight_featured;
    setFeaturingId(user.id);
    try {
      await axios.post(`${API}/admin/users/${user.id}/spotlight-feature`, { featured });
      toast.success(featured ? `${user.username || "Producer"} is featured on Spotlight` : `${user.username || "Producer"} is no longer featured`);
      await fetchUsers(pagination.page);
    } catch (err) {
      setError(errorText(err, "Couldn't change the Spotlight feature."));
    } finally {
      setFeaturingId(null);
    }
  };

  const copyId = (id) => {
    navigator.clipboard?.writeText(id).then(() => toast.success("User id copied"), () => {});
  };

  const handleShellSelect = (tab) => {
    if (tab === "spotlight") navigate("/spotlight");
    else navigate(`/dashboard?tab=${tab}`);
  };

  const deleting = confirmAction?.type === "delete";

  return (
    <div className="min-h-screen dashboard-parallax-bg">
      <AppShell
        active="admin-users"
        onSelect={handleShellSelect}
        title="Users"
        crumb="Admin · Find, gift, feature, disable or delete accounts"
        isAdmin
        onAdmin={(path) => navigate(path)}
        actions={
          <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={() => fetchUsers(pagination.page)} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        }
      >
        <div className="adm">
          {error ? (
            <div className="smb-card adm-error" role="alert">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span className="flex-1">{error}</span>
            </div>
          ) : null}

          <section className="smb-card">
            <form
              className="adm-search"
              onSubmit={(event) => {
                event.preventDefault();
                fetchUsers(1);
              }}
            >
              <Search className="h-4 w-4 smb-t3" aria-hidden="true" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Username, email or user id" aria-label="Search users" />
              <button type="submit" className="smb-btn smb-btn--pri smb-btn--sm">Search</button>
            </form>
            <p className="smb-t3 text-xs">Gift gives an account free Plus or Pro for a number of days, with nothing billed (use it for beat battle winners). The star features a producer on Spotlight. Disabled accounts can't sign in and are hidden from Spotlight. Deleting removes the account and its Spotlight records for good.</p>

            <div className="adm-table-wrap">
              <table className="adm-table adm-users">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Joined</th>
                    <th>Sign-in</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="adm-user">
                          <span className="smb-avatar" aria-hidden="true">{String(user.username || "?").slice(0, 2).toUpperCase()}</span>
                          <span className="min-w-0">
                            <b className="block truncate">{user.username || "–"}</b>
                            <button type="button" className="adm-id" onClick={() => copyId(user.id)} title="Copy user id">
                              <span className="truncate">{user.id}</span>
                              <Copy className="h-3 w-3 flex-none" aria-hidden="true" />
                            </button>
                          </span>
                        </div>
                      </td>
                      <td className="smb-t2">{user.email || "–"}</td>
                      <td className="smb-mono smb-t2">{formatDate(user.created_at)}</td>
                      <td className="smb-t2 capitalize">{user.auth_provider || "unknown"}</td>
                      <td>
                        <div className="adm-status">
                          <span className={`smb-pill ${user.deleted ? "smb-pill--bad" : "smb-pill--ok"}`}>{user.status || (user.deleted ? "disabled" : "active")}</span>
                          {user.reward_plan ? <span className="smb-pill smb-pill--warn">{compLabel(user.reward_plan, user.reward_ends_at)}</span> : null}
                          {user.spotlight_featured ? <span className="smb-pill smb-pill--ok">Featured</span> : null}
                        </div>
                      </td>
                      <td>
                        <div className="adm-actions">
                          <button
                            type="button"
                            className="smb-btn smb-btn--sec smb-btn--sm adm-icon-btn"
                            onClick={() => openGift(user)}
                            disabled={Boolean(user.pays)}
                            aria-label={`Gift a plan to ${user.username || user.id}`}
                            title={user.pays ? "They already pay for a plan" : "Gift plan"}
                          >
                            <Gift className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            className={`smb-btn smb-btn--sec smb-btn--sm adm-icon-btn ${user.spotlight_featured ? "is-on" : ""}`}
                            onClick={() => toggleSpotlight(user)}
                            disabled={!user.has_profile || featuringId === user.id}
                            aria-pressed={Boolean(user.spotlight_featured)}
                            aria-label={user.spotlight_featured ? `Stop featuring ${user.username || user.id} on Spotlight` : `Feature ${user.username || user.id} on Spotlight`}
                            title={!user.has_profile ? "No Spotlight profile yet" : user.spotlight_featured ? "Featured on Spotlight (click to stop)" : "Feature on Spotlight"}
                          >
                            <Star className="h-4 w-4" fill={user.spotlight_featured ? "currentColor" : "none"} />
                          </button>
                          {!user.deleted ? (
                            <button type="button" className="smb-btn smb-btn--sec smb-btn--sm adm-icon-btn" onClick={() => setConfirmAction({ type: "disable", user })} aria-label={`Disable ${user.username || user.id}`} title="Disable">
                              <ShieldOff className="h-4 w-4" />
                            </button>
                          ) : null}
                          <button type="button" className="smb-btn smb-btn--sm adm-btn-danger adm-icon-btn" onClick={() => setConfirmAction({ type: "delete", user })} aria-label={`Delete ${user.username || user.id}`} title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!loading && users.length === 0 ? <p className="smb-t3 text-sm adm-empty">No users found.</p> : null}
              {loading && users.length === 0 ? <p className="smb-t3 text-sm adm-empty">Loading…</p> : null}
            </div>

            <div className="adm-pager">
              <span className="smb-mono smb-t3 text-xs">
                Page {pagination.page} of {pagination.total_pages || 1} · {Number(pagination.total || 0).toLocaleString()} users
              </span>
              <div className="flex gap-2">
                <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" disabled={loading || pagination.page <= 1} onClick={() => fetchUsers(pagination.page - 1)}>Previous</button>
                <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" disabled={loading || pagination.page >= pagination.total_pages} onClick={() => fetchUsers(pagination.page + 1)}>Next</button>
              </div>
            </div>
          </section>
        </div>
      </AppShell>

      <Dialog open={Boolean(giftUser)} onOpenChange={(open) => !open && closeGift()}>
        <DialogContent className="bg-[var(--card-bg)] border border-[var(--border-color)]">
          <DialogHeader>
            <DialogTitle>Gift a free plan</DialogTitle>
            <DialogDescription>
              They get the plan for the days you pick, with nothing billed. It ends by itself.
            </DialogDescription>
          </DialogHeader>
          <div className="adm-confirm-who">
            <b>{giftUser?.username || "Unknown user"}</b>
            <span className="smb-mono smb-t3 text-xs">{giftUser?.id}</span>
            {giftUser?.reward_plan ? <span className="smb-t2 text-xs">Now: {compLabel(giftUser.reward_plan, giftUser.reward_ends_at)}</span> : null}
          </div>
          <form className="adm-grant" onSubmit={submitGift}>
            <label className="adm-field">
              <span className="smb-t2 text-sm">Plan</span>
              <select className="adm-select" value={giftForm.plan} onChange={(e) => setGiftForm((f) => ({ ...f, plan: e.target.value }))} disabled={gifting}>
                <option value="plus">Plus</option>
                <option value="max">Pro</option>
              </select>
            </label>
            <label className="adm-field">
              <span className="smb-t2 text-sm">Days</span>
              <input
                className="adm-select"
                type="number"
                min={1}
                max={365}
                step={1}
                value={giftForm.days}
                onChange={(e) => setGiftForm((f) => ({ ...f, days: e.target.value }))}
                disabled={gifting}
              />
            </label>
            <label className="adm-field">
              <span className="smb-t2 text-sm">Reason</span>
              <select className="adm-select" value={giftForm.reason} onChange={(e) => setGiftForm((f) => ({ ...f, reason: e.target.value }))} disabled={gifting}>
                <option value="beat_battle">Beat battle winner</option>
                <option value="admin">Other</option>
              </select>
            </label>
            {!giftDaysValid ? <p className="smb-t3 text-xs">Pick between 1 and 365 days.</p> : null}
            {giftError ? (
              <p className="adm-error-inline" role="alert">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                {giftError}
              </p>
            ) : null}
          </form>
          <DialogFooter className="adm-grant-foot">
            {giftUser?.reward_plan ? (
              <Button className="smb-btn adm-btn-danger" onClick={removeGift} disabled={gifting}>Remove gift</Button>
            ) : null}
            <Button className="smb-btn smb-btn--sec" onClick={closeGift} disabled={gifting}>Cancel</Button>
            <Button className="smb-btn smb-btn--pri" onClick={submitGift} disabled={gifting || !giftDaysValid}>
              {gifting ? "Working…" : `Give ${planName(giftForm.plan)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(confirmAction)} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <DialogContent className="bg-[var(--card-bg)] border border-[var(--border-color)]">
          <DialogHeader>
            <DialogTitle>{deleting ? "Delete this account for good?" : "Disable this account?"}</DialogTitle>
            <DialogDescription>
              {deleting
                ? "This permanently removes the account and clears its Spotlight records. It can't be undone."
                : "They won't be able to sign in, and they're hidden from Spotlight. Their data is kept."}
            </DialogDescription>
          </DialogHeader>
          <div className="adm-confirm-who">
            <b>{confirmAction?.user?.username || "Unknown user"}</b>
            <span className="smb-mono smb-t3 text-xs">{confirmAction?.user?.id}</span>
          </div>
          <DialogFooter>
            <Button className="smb-btn smb-btn--sec" onClick={() => setConfirmAction(null)} disabled={acting}>Cancel</Button>
            <Button className={`smb-btn ${deleting ? "adm-btn-danger" : "smb-btn--pri"}`} onClick={runAction} disabled={acting}>
              {acting ? "Working…" : deleting ? "Delete account" : "Disable account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
