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
import { BadgeCheck, ExternalLink, Gem, Link2, Music } from "lucide-react";
import { toast } from "sonner";
import { getAuthToken } from "@/lib/auth";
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

const CLAIM_STATUS = {
  pending: { pill: "smb-pill--warn", label: "Waiting for review", text: "Your claim is in. James reviews every claim and you'll see the answer here." },
  approved: { pill: "smb-pill--ok", label: "Approved", text: "Your claim was approved." },
  rejected: { pill: "smb-pill--bad", label: "Not approved", text: "Your claim wasn't approved. You can send a new one with more proof." },
};

function ClaimArea({ slug, profile, isAuthenticated }) {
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
      toast.success("Claim sent. We'll review it soon.");
    } catch (err) {
      toast.error(errorText(err, "Couldn't send your claim."));
    } finally {
      setSending(false);
    }
  };

  if (!isAuthenticated) {
    if (profile.claimed) return <ClaimedCard />;
    return (
      <section className="smb-card">
        <h2 className="smb-card-title">Is this you?</h2>
        <p className="smb-t2">Make a free SendMyBeat account and claim this profile. Once it's approved, it's yours to edit.</p>
        <div>
          <Button
            className="smb-btn smb-btn--pri"
            onClick={() => {
              setClaimSlug(slug);
              navigate("/?signup=1");
            }}
          >
            Sign up to claim this profile
          </Button>
        </div>
      </section>
    );
  }

  if (state.loading) return <section className="smb-card"><p className="smb-t3 text-sm">Checking your claim…</p></section>;

  if (state.owns) {
    return (
      <section className="smb-card">
        <h2 className="smb-card-title">This is your profile</h2>
        <p className="smb-t2">You edit it from your Spotlight profile. Changes show here and in the Underground section.</p>
        <div>
          <Button className="smb-btn smb-btn--pri" onClick={() => navigate("/spotlight?edit=1")}>Edit my profile</Button>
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
        <h2 className="smb-card-title">Is this you? Claim it</h2>
        {status ? <span className={`smb-pill ${status.pill}`}>{status.label}</span> : null}
      </div>
      {status ? <p className="smb-t2">{status.text}</p> : null}
      {state.claim?.note ? <p className="smb-t2"><b>Note:</b> {state.claim.note}</p> : null}
      {canSend ? (
        <form className="ug-claim-form" onSubmit={submit}>
          <p className="smb-t2 text-sm">
            Prove it's you: paste a link to a post, story or DM from your own account that mentions SendMyBeat, or tell us how to reach you. James reviews every claim.
          </p>
          <label htmlFor="ug-claim-message">How can we tell it's you?</label>
          <Textarea
            id="ug-claim-message"
            rows={4}
            maxLength={CLAIM_MESSAGE_MAX}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="I'm the producer behind this page. You can reach me on Instagram at…"
            required
          />
          <span className="ug-count" aria-live="polite">{message.trim().length}/{CLAIM_MESSAGE_MAX}</span>
          <label htmlFor="ug-claim-proof">Proof link (optional)</label>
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
              {sending ? "Sending…" : "Send claim"}
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

function ClaimedCard() {
  return (
    <section className="smb-card">
      <div className="smb-card-head">
        <h2 className="smb-card-title">Claimed</h2>
        <span className="smb-pill smb-pill--ok">Claimed</span>
      </div>
      <p className="smb-t2">The producer has claimed this profile and keeps it up to date.</p>
    </section>
  );
}

export default function UndergroundProfile() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAuthToken());
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!isUndergroundSlug(slug)) {
      setError("We couldn't find that producer.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await axios.get(`${API}/underground/${encodeURIComponent(slug)}`);
      setProfile(response.data?.profile || null);
      setError(response.data?.profile ? null : "We couldn't find that producer.");
    } catch (err) {
      setError(err?.response?.status === 404 ? "We couldn't find that producer." : errorText(err, "Couldn't load this producer."));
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
      toast.error("Couldn't copy. The link is in your address bar.");
      return;
    }
    navigator.clipboard.writeText(url).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy the link."));
  };

  const topBeatUrl = (profile?.top_beat?.url || profile?.top_beat_url || "").trim();
  const samples = (profile?.samples || []).filter((s) => /^https:\/\//i.test(String(s?.url || "")));
  const links = profileLinks(profile?.social_links);

  const body = (
    <div className="ug-page">
      {loading ? (
        <section className="smb-card"><p className="smb-t3 text-sm">Loading…</p></section>
      ) : error || !profile ? (
        <section className="smb-card">
          <h1 className="smb-card-title">{error || "We couldn't find that producer."}</h1>
          <p className="smb-t2">It may have been taken down. See who else is on Spotlight.</p>
          <div><Button className="smb-btn smb-btn--pri" onClick={() => navigate("/spotlight")}>Open Spotlight</Button></div>
        </section>
      ) : (
        <>
          <article className="smb-card ug-profile">
            <div className="ug-banner">{profile.banner_url ? <img src={profile.banner_url} alt="" /> : null}</div>
            <div className="ug-body">
              <div className="ug-head">
                <img src={profile.avatar_url || DEFAULT_AVATAR_URL} alt="" className="ug-avatar" />
                <div className="ug-titles">
                  <span className="smb-eyebrow"><Gem className="h-3.5 w-3.5" aria-hidden="true" /> Underground · Verified by SendMyBeat</span>
                  <h1 className="ug-name">
                    {profile.username}
                    <BadgeCheck className="h-6 w-6" aria-label="Verified" />
                  </h1>
                </div>
                <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={copyLink}>
                  <Link2 className="h-4 w-4" aria-hidden="true" /> Copy link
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

          {topBeatUrl || samples.length ? (
            <section className="smb-card">
              <h2 className="smb-card-title">Beats</h2>
              <ul className="ug-beats">
                {topBeatUrl && /^https:\/\//i.test(topBeatUrl) ? (
                  <li>
                    <a className="ug-beat" href={topBeatUrl} target="_blank" rel="noopener noreferrer nofollow">
                      <Music className="h-4 w-4 flex-none" aria-hidden="true" />
                      <span>{profile.top_beat?.title || "Top beat"}</span>
                      <small>Top beat</small>
                    </a>
                  </li>
                ) : null}
                {samples.map((sample, index) => (
                  <li key={`${sample.url}-${index}`}>
                    <a className="ug-beat" href={sample.url} target="_blank" rel="noopener noreferrer nofollow">
                      <Music className="h-4 w-4 flex-none" aria-hidden="true" />
                      <span>{sample.title || `Beat ${index + 1}`}</span>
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
          title="Underground"
          crumb="Spotlight · Producers we found and verified"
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
        <a href="/" className="smb-brand" aria-label="SendMyBeat home"><BrandLogo /></a>
        <div className="flex gap-2">
          <Button onClick={() => navigate("/spotlight")} className="smb-btn smb-btn--sec smb-btn--sm">Spotlight</Button>
          <Button onClick={() => navigate("/")} className="smb-btn smb-btn--pri smb-btn--sm">Log in</Button>
        </div>
      </header>
      <main className="spotlight-public-main">{body}</main>
    </div>
  );
}
