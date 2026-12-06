import React, { useEffect, useState } from "react";
import axios from "axios";
import { Activity, Award, BarChart3, Compass, DollarSign, Gem, Inbox, Layers, LogOut, Settings, Shield, ShieldAlert, Star, Users } from "lucide-react";
import { API } from "@/App";
import { getAuthToken } from "@/lib/auth";
import BrandLogo from "@/components/BrandLogo";
import LanguagePicker from "@/components/LanguagePicker";
import { t as tNow, useI18n } from "@/lib/i18n";

// Signed-in layout: a sidebar on desktop, a top bar plus a floating pill tab bar on phones.
// `active` is one of "workflow" | "analytics" | "spotlight" | "settings".

// labelKey / shortKey are translation keys, looked up at render so a language change shows at once.
export const NAV_ITEMS = [
  { id: "workflow", labelKey: "shell.navDrop", shortKey: "shell.navDrop", Icon: Layers },
  { id: "analytics", labelKey: "shell.navAnalytics", shortKey: "shell.navAnalytics", Icon: BarChart3 },
  { id: "spotlight", labelKey: "shell.navSpotlight", shortKey: "shell.navSpotlight", Icon: Star },
  { id: "settings", labelKey: "shell.navSettings", shortKey: "shell.tabProfile", Icon: Settings },
];

const initials = (name = "") => {
  const clean = String(name).trim();
  if (!clean) return "?";
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : clean.slice(0, 2);
  return letters.toUpperCase();
};

// Who's signed in, fetched once per page load and shared by every page's shell, so pages that
// don't load the user themselves (Spotlight, pros, admin) still show your name and admin links.
let mePromise = null;
let meToken = null;
const loadMe = () => {
  const token = getAuthToken();
  if (!token) return Promise.resolve(null);
  if (token !== meToken) {
    mePromise = null;
    meToken = token;
  }
  if (!mePromise) {
    mePromise = axios.get(`${API}/auth/me`).then(
      (r) => r.data || null,
      () => {
        mePromise = null;
        return null;
      },
    );
  }
  return mePromise;
};

const ADMIN_LINKS = [
  { id: "admin-costs", path: "/admin/costs", label: "Ops and costs", Icon: DollarSign },
  { id: "admin-growth", path: "/admin/growth", label: "Growth", Icon: Activity },
  { id: "admin-users", path: "/admin/users", label: "Users", Icon: Users },
  { id: "admin-inbox", path: "/admin/inbox", label: "Inbox", Icon: Inbox },
  { id: "admin-underground", path: "/admin/underground", label: "Underground", Icon: Gem },
  { id: "admin-beat-of-week", path: "/admin/beat-of-week", label: "Beat of the Week", Icon: Award },
  { id: "admin-security", path: "/admin/security", label: "Watchdog", Icon: ShieldAlert },
];

// The Watchdog page fires this after marking its events seen, so the badge clears right away.
export const WATCHDOG_SEEN_EVENT = "smb:watchdog-seen";
const WATCHDOG_CHECK_MS = 60000;

export const planLabelFor = (subscription) => {
  if (!subscription) return null;
  // Called during render, so the plain t reads the language that's active now.
  if (subscription.trial) return tNow("shell.planTrial");
  if (!subscription.is_subscribed) return "Free";
  if (subscription.reward_plus) return tNow(subscription.reward_plan === "max" ? "shell.planProFree" : "shell.planPlusFree");
  return subscription.plan === "max" || subscription.plan === "pro" ? "Pro" : "Plus";
};

const AppShell = ({
  active = "workflow",
  onSelect,
  title,
  crumb,
  actions = null,
  username,
  planLabel,
  analyticsLocked = false,
  isAdmin = false,
  onLogout,
  onAdmin,
  credits = null,
  onTour = null,
  children,
}) => {
  const { t } = useI18n();
  const [me, setMe] = useState(null);
  useEffect(() => {
    let alive = true;
    loadMe().then((data) => alive && setMe(data));
    return () => {
      alive = false;
    };
  }, []);
  const name = username || me?.username;
  const admin = isAdmin || Boolean(me?.is_admin);

  // Admins only: how many watchdog flags nobody has looked at yet. Checked once, then every
  // minute while the tab is visible. Errors are ignored; the badge just stays as it was.
  const [watchdogUnseen, setWatchdogUnseen] = useState(0);
  useEffect(() => {
    if (!admin) return undefined;
    let alive = true;
    const check = () => {
      if (document.hidden) return;
      axios.get(`${API}/admin/watchdog/summary`).then(
        (r) => alive && setWatchdogUnseen(Number(r.data?.unseen) || 0),
        () => {},
      );
    };
    const onSeen = () => setWatchdogUnseen(0);
    check();
    const timer = setInterval(check, WATCHDOG_CHECK_MS);
    window.addEventListener(WATCHDOG_SEEN_EVENT, onSeen);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener(WATCHDOG_SEEN_EVENT, onSeen);
    };
  }, [admin]);
  const watchdogBadge = watchdogUnseen > 99 ? "99+" : String(watchdogUnseen);
  const openAdmin = (path) => (event) => {
    event.preventDefault();
    if (onAdmin) onAdmin(path);
    else window.location.assign(path);
  };
  const onAdminPage = ADMIN_LINKS.some((link) => link.id === active);

  const select = (id) => (event) => {
    if (event) event.preventDefault();
    if (onSelect) onSelect(id);
  };

  return (
    <div className="smb-shell" data-testid="app-shell">
      <aside className="smb-side" aria-label={t("shell.mainAria")}>
        <a href="/dashboard" className="smb-brand smb-side-wordmark" aria-label={t("shell.dashboardAria")} onClick={select("workflow")}>
          <BrandLogo />
        </a>

        <nav className="smb-nav" data-tour="nav">
          {NAV_ITEMS.map(({ id, labelKey, Icon }) => (
            <a
              key={id}
              href={id === "spotlight" ? "/spotlight" : `/dashboard?tab=${id}`}
              className={`smb-nav-link ${active === id ? "is-active" : ""}`}
              aria-current={active === id ? "page" : undefined}
              onClick={select(id)}
              data-testid={`nav-${id}`}
              data-tour={`nav-${id}`}
            >
              <Icon className="smb-ico" aria-hidden="true" />
              <span>{t(labelKey)}</span>
              {id === "analytics" && analyticsLocked ? <span className="smb-nav-tag">Pro</span> : null}
            </a>
          ))}
        </nav>

        {admin ? (
          <nav className="smb-nav smb-nav--admin" aria-label="Admin">
            <span className="smb-nav-heading">Admin</span>
            {ADMIN_LINKS.map(({ id, path, label, Icon }) => (
              <a
                key={id}
                href={path}
                className={`smb-nav-link ${active === id ? "is-active" : ""}`}
                aria-current={active === id ? "page" : undefined}
                onClick={openAdmin(path)}
              >
                <Icon className="smb-ico" aria-hidden="true" />
                <span>{label}</span>
                {id === "admin-security" && watchdogUnseen > 0 ? (
                  <span className="smb-nav-tag smb-nav-tag--alert" aria-label={`${watchdogUnseen} new`}>{watchdogBadge}</span>
                ) : null}
              </a>
            ))}
          </nav>
        ) : null}

        <div className="smb-side-grow" />

        {onTour ? (
          <button type="button" className="smb-nav-link smb-tour-link" onClick={onTour} data-testid="take-tour-side">
            <Compass className="smb-ico" aria-hidden="true" />
            <span>{t("shell.takeTour")}</span>
          </button>
        ) : null}

        {credits ? <div className="smb-side-credits" data-tour="credits">{credits}</div> : null}

        <div className="smb-me">
          <span className="smb-avatar" aria-hidden="true">{initials(name)}</span>
          <span className="smb-me-name" title={name}>{name || t("shell.producerFallback")}</span>
          {planLabel ? <span className="smb-badge">{planLabel}</span> : null}
        </div>
        <div className="smb-side-lang">
          <LanguagePicker />
        </div>
        {onLogout ? (
          <button type="button" className="smb-nav-link smb-logout" onClick={onLogout} data-testid="logout-btn">
            <LogOut className="smb-ico" aria-hidden="true" />
            <span>{t("shell.logOut")}</span>
          </button>
        ) : null}
      </aside>

      <div className="smb-main-wrap">
        <header className="smb-topbar">
          <a href="/dashboard" className="smb-brand" aria-label={t("shell.dashboardAria")} onClick={select("workflow")}><BrandLogo /></a>
          <div className="smb-topbar-right">
            <LanguagePicker variant="compact" className="smb-topbar-lang" />
            {admin ? (
              watchdogUnseen > 0 ? (
                // Phones have no sidebar, so new watchdog flags show on the Admin chip and it opens the Watchdog page.
                <a href="/admin/security" className={`smb-badge smb-admin-chip ${onAdminPage ? "is-active" : ""}`} onClick={openAdmin("/admin/security")} aria-label={`Admin, ${watchdogUnseen} new watchdog flags`}>
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Admin
                  <span className="smb-nav-tag smb-nav-tag--alert" aria-hidden="true">{watchdogBadge}</span>
                </a>
              ) : (
                <a href="/admin/costs" className={`smb-badge smb-admin-chip ${onAdminPage ? "is-active" : ""}`} onClick={openAdmin("/admin/costs")} aria-label="Admin">
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" /> Admin
                </a>
              )
            ) : null}
            {planLabel ? <span className="smb-badge">{planLabel}</span> : null}
            <button
              type="button"
              className="smb-avatar smb-avatar-btn"
              onClick={select("settings")}
              aria-label={t("shell.openSettings")}
            >
              {initials(name)}
            </button>
          </div>
        </header>

        <main className="smb-main" id="main">
          {admin && onAdminPage ? (
            // Phones have no sidebar, so admin pages get their own row of links to each other.
            <nav className="smb-ph-only smb-admin-strip" aria-label="Admin pages">
              {ADMIN_LINKS.map(({ id, path, label, Icon }) => (
                <a
                  key={id}
                  href={path}
                  className={`smb-badge smb-admin-chip ${active === id ? "is-active" : ""}`}
                  aria-current={active === id ? "page" : undefined}
                  onClick={openAdmin(path)}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                </a>
              ))}
            </nav>
          ) : null}
          {title ? (
            <div className="smb-main-head">
              <div className="smb-main-titles">
                {crumb ? <p className="smb-crumb">{crumb}</p> : null}
                <h1 className="smb-page-title">{title}</h1>
              </div>
              {actions ? <div className="smb-main-actions">{actions}</div> : null}
            </div>
          ) : null}
          {children}
        </main>
      </div>

      <nav className="smb-tabbar" aria-label={t("shell.mainAria")} data-tour="tabbar">
        {NAV_ITEMS.map(({ id, shortKey, Icon }) => (
          <a
            key={id}
            href={id === "spotlight" ? "/spotlight" : `/dashboard?tab=${id}`}
            className={`smb-tab ${active === id ? "is-active" : ""}`}
            aria-current={active === id ? "page" : undefined}
            onClick={select(id)}
            data-tour={`tab-${id}`}
          >
            <Icon className="smb-ico" aria-hidden="true" />
            <span>{t(shortKey)}</span>
          </a>
        ))}
      </nav>
    </div>
  );
};

export default AppShell;
