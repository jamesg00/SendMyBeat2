import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { API } from "@/App";
import AppShell from "@/components/AppShell";
import BrandLogo from "@/components/BrandLogo";
import SpotlightParticles from "@/components/SpotlightParticles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, BadgeCheck, ExternalLink, Gem, Link2, Music } from "lucide-react";
import { toast } from "sonner";
import { getAuthToken } from "@/lib/auth";
import { t as translateNow, useI18n } from "@/lib/i18n";
import { DEFAULT_AVATAR_URL } from "@/components/profile/avatarChoices";
import {
  CLAIM_MESSAGE_MAX,
  claimProblem,
  isUndergroundSlug,
  profileLinks,
  setClaimSlug,
  undergroundShareUrl,
} from "@/lib/underground";
import "@/styles/underground.css";

// Public page for one Underground producer (/underground/:slug): who they are, their beats, a
// share link, and for the real producer a way to claim it. Works signed out.

const errorText = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, "");
  return fallback;
};

// label and text are translation keys.
const CLAIM_STATUS = {
  pending: { pill: "smb-pill--warn", label: "spotlight.claimPendingLabel", text: "spotlight.claimPendingText" },
  approved: { pill: "smb-pill--ok", label: "spotlight.claimApprovedLabel", text: "spotlight.claimApprovedText" },
  rejected: { pill: "smb-pill--bad", label: "spotlight.claimRejectedLabel", text: "spotlight.claimRejectedText" },
};

function ClaimArea({ slug, profile, isAuthenticated }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: isAuthenticated, claim: null, owns: false });
  const [message, setMessage] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    axios.get(`${API}/underground/${encodeURIComponent(slug)}/claim`).then(
      (r) => alive && setState({ loading: false, claim: r.data?.claim || null, owns: Boolean(r.data?.owns) }),
      () => alive && setState({ loading: false, claim: null, owns: false }),
    );
    return () => {
      alive = false;
    };
  }, [slug, isAuthenticated]);

  const submit = async (event) => {
    event.preventDefault();
    const problem = claimProblem(message, proofUrl);
    if (problem) {
      toast.error(problem);
      return;
    }
    setSending(true);
    try {
      const body = { message: message.trim(), ...(proofUrl.trim() ? { proof_url: proofUrl.trim() } : {}) };
      const response = await axios.post(`${API}/underground/${encodeURIComponent(slug)}/claim`, body);
      setState((s) => ({ ...s, claim: response.data?.claim || null }));
      toast.success(t("spotlight.claimSent"));
    } catch (err) {
      toast.error(errorText(err, t("spotlight.errSendClaim")));
    } finally {
      setSending(false);
    }
  };

  if (!isAuthenticated) {
    if (profile.claimed) return <ClaimedCard />;
    return (
      <section className="smb-card">
        <h2 className="smb-card-title">{t("spotlight.isThisYou")}</h2>
        <p className="smb-t2">{t("spotlight.isThisYouLead")}</p>
        <div>
          <Button
            className="smb-btn smb-btn--pri"
            onClick={() => {
              setClaimSlug(slug);
              navigate("/?signup=1");
            }}
          >
            {t("spotlight.signUpToClaim")}
          </Button>
        </div>
      </section>
    );
  }

  if (state.loading) return <section className="smb-card"><p className="smb-t3 text-sm">{t("spotlight.checkingClaim")}</p></section>;

  if (state.owns) {
    return (
      <section className="smb-card">
        <h2 className="smb-card-title">{t("spotlight.thisIsYourProfile")}</h2>
        <p className="smb-t2">{t("spotlight.editFromSpotlight")}</p>
        <div>
          <Button className="smb-btn smb-btn--pri" onClick={() => navigate("/spotlight?edit=1")}>{t("spotlight.editMyProfileLower")}</Button>
        </div>
      </section>
    );
  }

  if (profile.claimed) return <ClaimedCard />;

  const status = state.claim ? CLAIM_STATUS[state.claim.status] : null;
  const canSend = !state.claim || state.claim.status === "rejected";
  return (
    <section className="smb-card">
      <div className="smb-card-head">
        <h2 className="smb-card-title">{t("spotlight.isThisYouClaim")}</h2>
        {status ? <span className={`smb-pill ${status.pill}`}>{t(status.label)}</span> : null}
      </div>
      {status ? <p className="smb-t2">{t(status.text)}</p> : null}
      {state.claim?.note ? <p className="smb-t2"><b>{t("spotlight.note")}</b> {state.claim.note}</p> : null}
      {canSend ? (
        <form className="ug-claim-form" onSubmit={submit}>
          <p className="smb-t2 text-sm">
            {t("spotlight.proveItsYou")}
          </p>
          <label htmlFor="ug-claim-message">{t("spotlight.howCanWeTell")}</label>
          <Textarea
            id="ug-claim-message"
            rows={4}
            maxLength={CLAIM_MESSAGE_MAX}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t("spotlight.claimMessagePlaceholder")}
            required
          />
          <span className="ug-count" aria-live="polite">{message.trim().length}/{CLAIM_MESSAGE_MAX}</span>
          <label htmlFor="ug-claim-proof">{t("spotlight.proofLink")}</label>
          <Input
            id="ug-claim-proof"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={proofUrl}
            onChange={(e) => setProofUrl(e.target.value)}
            placeholder="https://instagram.com/p/…"
          />
          <div>
            <Button type="submit" className="smb-btn smb-btn--pri" disabled={sending}>
              {sending ? t("spotlight.sending") : t("spotlight.sendClaim")}
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

function ClaimedCard() {
  const { t } = useI18n();
  return (
    <section className="smb-card">
      <div className="smb-card-head">
        <h2 className="smb-card-title">{t("spotlight.claimed")}</h2>
        <span className="smb-pill smb-pill--ok">{t("spotlight.claimed")}</span>
      </div>
      <p className="smb-t2">{t("spotlight.claimedText")}</p>
    </section>
  );
}

export default function UndergroundProfile() {
  const { t } = useI18n();
  const { slug } = useParams();
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAuthToken());
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!isUndergroundSlug(slug)) {
      setError(translateNow("spotlight.producerNotFound"));
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await axios.get(`${API}/underground/${encodeURIComponent(slug)}`);
      setProfile(response.data?.profile || null);
      setError(response.data?.profile ? null : translateNow("spotlight.producerNotFound"));
    } catch (err) {
      setError(err?.response?.status === 404 ? translateNow("spotlight.producerNotFound") : errorText(err, translateNow("spotlight.errLoadProducer")));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  // RouteMeta gives unknown paths the homepage title; this page names its producer.
  useEffect(() => {
    if (!profile?.username) return;
    document.title = `${profile.username} · Underground producer on SendMyBeat`;
    const description = document.head.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", (profile.bio || `${profile.username}, an underground producer verified by SendMyBeat.`).slice(0, 160));
  }, [profile]);

  const copyLink = () => {
    const url = undergroundShareUrl(profile);
    if (!navigator.clipboard) {
      toast.error(t("spotlight.errCopyAddressBar"));
      return;
    }
    navigator.clipboard.writeText(url).then(() => toast.success(t("spotlight.linkCopied")), () => toast.error(t("spotlight.errCopyLink")));
  };

  const topBeatUrl = (profile?.top_beat?.url || profile?.top_beat_url || "").trim();
  const hasTopBeat = /^https:\/\//i.test(topBeatUrl);
  const samples = (profile?.samples || []).filter((s) => /^https:\/\//i.test(String(s?.url || "")));
  const links = profileLinks(profile?.social_links);

  const goSpotlight = () => navigate("/spotlight");

  const nameHeading = profile ? (
    <h1 className="ug-name">
      {hasTopBeat ? (
        <a
          className="ug-name-link"
          href={topBeatUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          data-testid="ug-top-beat-name"
          title={profile.top_beat?.title || t("spotlight.topBeat")}
        >
          {profile.username}
        </a>
      ) : (
        profile.username
      )}
      <BadgeCheck className="h-6 w-6" aria-label={t("spotlight.verified")} />
    </h1>
  ) : null;

  const body = (
    <div className="ug-page">
      <Button type="button" variant="ghost" className="smb-btn smb-btn--ghost smb-btn--sm ug-back" onClick={goSpotlight} data-testid="ug-back-spotlight">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("spotlight.backToSpotlight")}
      </Button>
      {loading ? (
        <section className="smb-card"><p className="smb-t3 text-sm">{t("spotlight.loading")}</p></section>
      ) : error || !profile ? (
        <section className="smb-card">
          <h1 className="smb-card-title">{error || t("spotlight.producerNotFound")}</h1>
          <p className="smb-t2">{t("spotlight.takenDown")}</p>
          <div><Button className="smb-btn smb-btn--pri" onClick={goSpotlight}>{t("spotlight.openSpotlight")}</Button></div>
        </section>
      ) : (
        <>
          <article className="smb-card ug-profile">
            <div className="ug-banner">{profile.banner_url ? <img src={profile.banner_url} alt="" /> : null}</div>
            <div className="ug-body">
              <div className="ug-head">
                <img src={profile.avatar_url || DEFAULT_AVATAR_URL} alt="" className="ug-avatar" />
                <div className="ug-titles">
                  <span className="smb-eyebrow"><Gem className="h-3.5 w-3.5" aria-hidden="true" /> {t("spotlight.undergroundVerifiedBy")}</span>
                  {nameHeading}
                  {hasTopBeat ? (
                    <p className="ug-name-hint">{t("spotlight.nameOpensTopBeat")}</p>
                  ) : (
                    <p className="ug-name-hint">{t("spotlight.industryPickHint")}</p>
                  )}
                </div>
                <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={copyLink}>
                  <Link2 className="h-4 w-4" aria-hidden="true" /> {t("spotlight.copyLink")}
                </button>
              </div>
              {profile.bio ? <p className="ug-bio">{profile.bio}</p> : null}
              {profile.tags?.length ? (
                <div className="ug-row">
                  {profile.tags.map((tag) => <span key={tag} className="smb-pill">{tag}</span>)}
                </div>
              ) : null}
              {links.length ? (
                <div className="ug-row">
                  {links.map((link) => (
                    <a key={link.key} href={link.url} target="_blank" rel="noopener noreferrer nofollow" className="smb-btn smb-btn--sec smb-btn--sm">
                      {link.label} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          </article>

          {samples.length ? (
            <section className="smb-card">
              <h2 className="smb-card-title">{t("spotlight.beats")}</h2>
              <ul className="ug-beats">
                {samples.map((sample, index) => (
                  <li key={`${sample.url}-${index}`}>
                    <a className="ug-beat" href={sample.url} target="_blank" rel="noopener noreferrer nofollow">
                      <Music className="h-4 w-4 flex-none" aria-hidden="true" />
                      <span>{sample.title || t("spotlight.beatN", { n: index + 1 })}</span>
                      <ExternalLink className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <ClaimArea slug={slug} profile={profile} isAuthenticated={isAuthenticated} />
        </>
      )}
    </div>
  );

  if (isAuthenticated) {
    return (
      <div className="min-h-screen dashboard-parallax-bg">
        <SpotlightParticles />
        <AppShell
          active="spotlight"
          onSelect={(id) => navigate(id === "spotlight" ? "/spotlight" : `/dashboard?tab=${id}`)}
          title={t("spotlight.underground")}
          crumb={t("spotlight.undergroundCrumb")}
          onAdmin={(path) => navigate(path)}
        >
          {body}
        </AppShell>
      </div>
    );
  }

  return (
    <div className="min-h-screen dashboard-parallax-bg">
      <SpotlightParticles />
      <header className="spotlight-public-nav">
        <a href="/" className="smb-brand" aria-label={t("spotlight.homeAria")}><BrandLogo /></a>
        <div className="flex gap-2">
          <Button onClick={() => navigate("/spotlight")} className="smb-btn smb-btn--sec smb-btn--sm">{t("spotlight.spotlight")}</Button>
          <Button onClick={() => navigate("/")} className="smb-btn smb-btn--pri smb-btn--sm">{t("spotlight.logIn")}</Button>
        </div>
      </header>
      <main className="spotlight-public-main">{body}</main>
    </div>
  );
}
