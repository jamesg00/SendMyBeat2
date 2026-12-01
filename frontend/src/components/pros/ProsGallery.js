import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, Check, Copy, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import StylePlanCard from "@/components/pros/StylePlanCard";
import { t as translateNow, useI18n } from "@/lib/i18n";
import { compactNumber, fetchPros, openPlans, useLoad, useProAccess, useStylePlan } from "@/components/pros/prosData";

// The Pros section of Spotlight: producers who blew up on YouTube, who you're closest to, and
// your current style plan (the app's Pros tab).

// Called during render, so it reads the active language.
export const proPhotoCredit = (pro) =>
  pro.photo_source === "press" ? pro.photo_credit || translateNow("spotlight.creditPress") : pro.photo_source === "youtube" ? translateNow("spotlight.creditYouTube") : pro.photo_source === "video" ? translateNow("spotlight.creditVideo") : null;

/** Big picture fading into the card, with the name and stats on the fade. */
export const ProHero = ({ pro, tall = false, children }) => {
  const { t } = useI18n();
  const credit = proPhotoCredit(pro);
  return (
    <div className={`pro-hero ${tall ? "pro-hero--tall" : ""}`}>
      {pro.photo ? (
        <img src={pro.photo} alt={pro.photo_source === "press" ? `${pro.name}, ${credit}` : t("spotlight.proPictureAlt", { name: pro.name })} loading="lazy" />
      ) : (
        <span className="pro-hero-mono" aria-hidden="true">{pro.name.slice(0, 1)}</span>
      )}
      <div className="pro-hero-chips">
        <span>{pro.group}</span>
        {credit ? <span>{credit}</span> : null}
      </div>
      <div className="pro-hero-body">{children}</div>
    </div>
  );
};

// Translation keys.
const PRO_PERKS = ["spotlight.perkStory", "spotlight.perkFormula", "spotlight.perkMatch", "spotlight.perkPlan"];

/** What free accounts see instead of Pro screens. */
export const ProPaywall = ({ status, title, lead }) => {
  const { t } = useI18n();
  return (
  <section className="smb-card pro-paywall u-edge u-edge--glow">
    <span className="pro-paywall-icon" aria-hidden="true">
      <Lock className="h-5 w-5" />
    </span>
    <div className="min-w-0 space-y-1">
      <p className="smb-eyebrow smb-acc">{t("spotlight.proPrice")}</p>
      <h3 className="pro-paywall-title">{title || t("spotlight.prosPartOfPro")}</h3>
      <p className="smb-t2 text-sm">{lead || t("spotlight.paywallLead")}</p>
    </div>
    <ul className="pro-paywall-perks">
      {PRO_PERKS.map((perk) => (
        <li key={perk}>
          <Check className="h-4 w-4" aria-hidden="true" />
          {t(perk)}
        </li>
      ))}
    </ul>
    <div className="pro-paywall-cta">
      <Button type="button" onClick={() => openPlans("pro")} className="smb-btn smb-btn--pri">
        {status?.trial_available ? t("spotlight.startFreeThenPro") : status?.is_subscribed ? t("spotlight.upgradeToPro") : t("spotlight.seePro")}
      </Button>
    </div>
  </section>
  );
};

/** Free accounts: a preview of who's inside, with every door leading to Pro. */
const LockedGallery = ({ items, status }) => {
  const { t } = useI18n();
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="smb-eyebrow">{t("spotlight.prosCount", { count: items.length })}</p>
        <h2 className="text-3xl font-bold">{t("spotlight.theyBlewUp")}</h2>
      </div>
      <ProPaywall status={status} />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((pro) => (
          <article key={pro.id} className="pro-card pro-card--locked">
            <button type="button" className="pro-card-open" onClick={() => openPlans("pro")} aria-label={t("spotlight.proLockedAria", { name: pro.name })}>
              <ProHero pro={pro}>
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="pro-card-name truncate">{pro.name}</h3>
                  {pro.verified ? <BadgeCheck className="h-5 w-5 flex-shrink-0" aria-label={t("spotlight.verifiedChannel")} /> : null}
                </div>
                <p className="pro-card-why">{pro.why || pro.tagline}</p>
                <span className="smb-pill pro-lock-pill">
                  <Lock className="h-3 w-3" aria-hidden="true" /> Pro
                </span>
              </ProHero>
            </button>
          </article>
        ))}
      </div>
    </div>
  );
};

const ProsGallery = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const pros = useLoad(fetchPros);
  const { plan, setPlan } = useStylePlan();
  const { proAccess, checking, status } = useProAccess();
  const [hovered, setHovered] = useState(null);

  const copyStyle = (id) => (proAccess ? navigate(`/pros/${id}/plan`) : openPlans("pro"));

  if (checking || (pros.loading && !pros.data)) {
    return <p className="smb-t3 text-sm">{t("spotlight.loadingPros")}</p>;
  }
  if (pros.error && !pros.data) {
    return (
      <section className="smb-card">
        <p className="smb-danger text-sm">{pros.error}</p>
        <Button onClick={pros.reload} className="smb-btn smb-btn--sec smb-btn--sm">{t("spotlight.tryAgain")}</Button>
      </section>
    );
  }

  const items = pros.data || [];
  if (!proAccess || items.some((p) => p.locked)) return <LockedGallery items={items} status={status} />;
  const closest = items.filter((p) => p.match != null).sort((a, b) => (b.match || 0) - (a.match || 0));

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="smb-eyebrow">{t("spotlight.prosCount", { count: items.length })}</p>
        <h2 className="text-3xl font-bold">{t("spotlight.theyBlewUp")}</h2>
        <p className="smb-t2 max-w-2xl">
          {t("spotlight.prosLead")}
        </p>
      </div>

      {plan ? <StylePlanCard plan={plan} onChange={setPlan} /> : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((pro) => (
          <article
            key={pro.id}
            className={`pro-card ${hovered === pro.id ? "is-hovered" : ""}`}
            onMouseEnter={() => setHovered(pro.id)}
            onMouseLeave={() => setHovered(null)}
          >
            <button type="button" className="pro-card-open" onClick={() => navigate(`/pros/${pro.id}`)} aria-label={`${pro.name}: ${pro.why || pro.tagline}`}>
              <ProHero pro={pro}>
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="pro-card-name truncate">{pro.name}</h3>
                  {pro.verified ? <BadgeCheck className="h-5 w-5 flex-shrink-0" aria-label={t("spotlight.verifiedChannel")} /> : null}
                </div>
                <p className="pro-card-why">{pro.why || pro.tagline}</p>
                <div className="pro-stats">
                  <div>
                    <b>{pro.subscribers ? compactNumber.format(pro.subscribers) : "–"}</b>
                    <small>{t("spotlight.subscribersLower")}</small>
                  </div>
                  <div>
                    <b className="smb-acc">{pro.match != null ? `${pro.match}%` : "–"}</b>
                    <small>{t("spotlight.yourMatchLower")}</small>
                  </div>
                  <div>
                    <b className="truncate">{pro.sound?.[0] || "–"}</b>
                    <small>{t("spotlight.knownFor")}</small>
                  </div>
                </div>
              </ProHero>
            </button>
            <div className="pro-card-actions">
              <Button onClick={() => navigate(`/pros/${pro.id}`)} className="smb-btn smb-btn--pri smb-btn--sm">
                {t("spotlight.whyTheyBlewUp")}
              </Button>
              <Button onClick={() => copyStyle(pro.id)} className="smb-btn smb-btn--sec smb-btn--sm">
                <Copy className="h-4 w-4" />
                {t("spotlight.copyStyle")}
              </Button>
            </div>
          </article>
        ))}
      </div>

      {closest.length ? (
        <section className="smb-card">
          <div className="smb-card-head">
            <h3 className="smb-card-title">{t("spotlight.closestToStyle")}</h3>
            <span className="smb-mono smb-t3 text-xs">{t("spotlight.yourUploadsVsLast50")}</span>
          </div>
          <div className="pro-match-list">
            {closest.map((pro) => (
              <button key={pro.id} type="button" className="pro-match-row" onClick={() => navigate(`/pros/${pro.id}`)} aria-label={t("spotlight.matchAria", { name: pro.name, match: pro.match })}>
                {pro.photo ? <img src={pro.photo} alt="" className="pro-match-avatar" loading="lazy" /> : <span className="pro-match-avatar" />}
                <span className="pro-match-name truncate">{pro.name}</span>
                <span className="smb-bar flex-1">
                  <span className="smb-bar-fill smb-bar-fill--acc" style={{ width: `${pro.match || 0}%` }} />
                </span>
                <span className="smb-mono pro-match-pct">{pro.match}%</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <p className="smb-t3 text-sm">{t("spotlight.uploadToSeeClosest")}</p>
      )}
    </div>
  );
};

export default ProsGallery;
