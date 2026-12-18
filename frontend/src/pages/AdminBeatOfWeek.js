import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API } from "@/App";
import AppShell from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, Award, Loader2, Mail, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import BeatOfWeek, { youtubeVideoId } from "@/components/spotlight/BeatOfWeek";
import { DEFAULT_AVATAR_URL } from "@/components/profile/avatarChoices";
import "@/styles/beat-of-week.css";

// Admin: pick this week's Beat of the Week. Choose a SendMyBeat producer, paste one of their
// YouTube videos, and it plays at the top of Spotlight. The producer can get a congrats email.

const TITLE_MAX = 100;
const NOTE_MAX = 300;

const EMAIL_RESULT = {
  sent: ["success", (name) => `Done. ${name} is Beat of the Week and the congrats email went out.`],
  skipped: ["success", (name) => `Done. ${name} is Beat of the Week. No email sent.`],
  no_email: ["warning", (name) => `${name} is Beat of the Week, but their account has no email, so no congrats email went out.`],
  not_opted_in: ["warning", (name) => `${name} is Beat of the Week, but they haven't said yes to emails, so no congrats email went out.`],
  not_configured: ["warning", (name) => `${name} is Beat of the Week, but email sending isn't set up on the server (SMTP), so no email went out.`],
  failed: ["warning", (name) => `${name} is Beat of the Week, but the congrats email failed to send. Check the SMTP settings.`],
};

const EMAIL_PILL = {
  sent: ["smb-pill--ok", "Emailed"],
  skipped: ["", "No email"],
  no_email: ["smb-pill--warn", "No email on account"],
  not_opted_in: ["smb-pill--warn", "Hasn't opted in to emails"],
  not_configured: ["smb-pill--warn", "Email not set up"],
  failed: ["smb-pill--bad", "Email failed"],
};

const errorText = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, "");
  return fallback;
};

const formatDate = (value) => {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

export default function AdminBeatOfWeek() {
  const navigate = useNavigate();
  const [state, setState] = useState({ current: null, history: [], email_configured: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [producer, setProducer] = useState(null);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [emailPreview, setEmailPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ending, setEnding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/admin/beat-of-week`);
      setState(response.data);
      setError(null);
    } catch (err) {
      setError(errorText(err, "Couldn't load Beat of the Week."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Search producers as you type (newest accounts first when the box is empty).
  useEffect(() => {
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const response = await axios.get(`${API}/admin/beat-of-week/producers`, { params: { search: search.trim() || undefined } });
        if (!cancelled) setResults(response.data?.producers || []);
      } catch (err) {
        if (!cancelled) toast.error(errorText(err, "Couldn't search producers."));
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [search]);

  const videoId = youtubeVideoId(youtubeUrl);
  const linkProblem = youtubeUrl.trim() && !videoId ? "That isn't a YouTube video link. Use youtube.com/watch?v=… or youtu.be/…" : null;
  const canEmail = Boolean(producer?.email) && state.email_configured;
  const payload = useMemo(() => producer && videoId ? {
    user_id: producer.user_id,
    youtube_url: youtubeUrl.trim(),
    title: title.trim() || null,
    note: note.trim() || null,
    send_email: sendEmail && canEmail,
  } : null, [producer, videoId, youtubeUrl, title, note, sendEmail, canEmail]);

  // The email preview goes stale when anything in it changes.
  useEffect(() => { setEmailPreview(null); }, [producer?.user_id, videoId, title, note]);

  const preview = useMemo(() => producer && videoId ? {
    user_id: producer.user_id,
    username: producer.username,
    avatar_url: producer.avatar_url,
    video_id: videoId,
    title: title.trim(),
    note: note.trim(),
  } : null, [producer, videoId, title, note]);

  const pickProducer = (row) => {
    setProducer(row);
    if (!youtubeUrl.trim() && row.top_beat_youtube) setYoutubeUrl(row.top_beat_youtube);
  };

  const loadEmailPreview = async () => {
    if (!payload) return;
    setPreviewing(true);
    try {
      const response = await axios.post(`${API}/admin/beat-of-week/preview`, payload);
      setEmailPreview(response.data);
    } catch (err) {
      toast.error(errorText(err, "Couldn't build the email preview."));
    } finally {
      setPreviewing(false);
    }
  };

  const publish = async () => {
    if (!payload) return;
    setSaving(true);
    try {
      const response = await axios.post(`${API}/admin/beat-of-week`, payload);
      const [kind, message] = EMAIL_RESULT[response.data?.email_status] || EMAIL_RESULT.skipped;
      toast[kind](message(producer.username));
      setProducer(null);
      setYoutubeUrl("");
      setTitle("");
      setNote("");
      setEmailPreview(null);
      load();
    } catch (err) {
      toast.error(errorText(err, "Couldn't set the Beat of the Week."));
    } finally {
      setSaving(false);
    }
  };

  const endCurrent = async () => {
    if (!window.confirm("Take the current Beat of the Week off Spotlight?")) return;
    setEnding(true);
    try {
      await axios.delete(`${API}/admin/beat-of-week`);
      toast.success("Taken off Spotlight");
      load();
    } catch (err) {
      toast.error(errorText(err, "Couldn't take it down."));
    } finally {
      setEnding(false);
    }
  };

  const handleShellSelect = (tab) => {
    if (tab === "spotlight") navigate("/spotlight");
    else navigate(`/dashboard?tab=${tab}`);
  };

  return (
    <div className="min-h-screen dashboard-parallax-bg">
      <AppShell
        active="admin-beat-of-week"
        onSelect={handleShellSelect}
        title="Beat of the Week"
        crumb="Admin · Pick a producer's beat to play at the top of Spotlight"
        isAdmin
        onAdmin={(path) => navigate(path)}
        actions={
          <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={load} disabled={loading}>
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
            <div className="flex items-center gap-2">
              <h2 className="smb-card-title">On Spotlight now</h2>
              {state.current ? (
                <button type="button" className="smb-btn smb-btn--sec smb-btn--sm ml-auto" onClick={endCurrent} disabled={ending}>
                  {ending ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} Take it down
                </button>
              ) : null}
            </div>
            {state.current ? (
              <>
                <p className="smb-t3 text-xs mb-3">
                  Since {formatDate(state.current.started_at)}. Setting a new one below replaces it.
                </p>
                <BeatOfWeek feature={state.current} preview />
              </>
            ) : (
              <p className="smb-t2">Nothing yet. Visitors don't see the section until you set one.</p>
            )}
          </section>

          <div className="bow-adm-grid">
            <section className="smb-card">
              <h2 className="smb-card-title">Pick this week's beat</h2>
              <p className="smb-t3 text-xs">Setting a new one replaces the one on Spotlight right away.</p>

              <div className="bow-adm-field">
                <span>1. Producer</span>
                {producer ? (
                  <div className="bow-adm-result is-selected">
                    <img src={producer.avatar_url || DEFAULT_AVATAR_URL} alt="" />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate">{producer.username}</b>
                      <small>{producer.email ? `Email: ${producer.email}` : "No email on this account"}</small>
                    </span>
                    {producer.email_opt_in === false ? (
                      <span className="smb-pill smb-pill--warn shrink-0" title="They haven't said yes to emails from SendMyBeat">No email consent</span>
                    ) : null}
                    <button type="button" className="smb-btn smb-btn--sec smb-btn--sm" onClick={() => setProducer(null)}>Change</button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" aria-hidden="true" />
                      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search SendMyBeat producers by name" className="pl-9" />
                    </div>
                    <div className="bow-adm-results" aria-busy={searching}>
                      {results.map((row) => (
                        <button key={row.user_id} type="button" className="bow-adm-result" onClick={() => pickProducer(row)}>
                          <img src={row.avatar_url || DEFAULT_AVATAR_URL} alt="" />
                          <span className="min-w-0 flex-1">
                            <b className="block truncate">{row.username}</b>
                            <small>{row.top_beat_youtube ? "Has a YouTube top beat" : row.youtube_channel ? "YouTube channel linked" : "No YouTube linked"}{row.email ? "" : " · no email"}</small>
                          </span>
                          {row.email_opt_in === false ? (
                            <span className="smb-pill smb-pill--warn shrink-0" title="They haven't said yes to emails from SendMyBeat">No email consent</span>
                          ) : null}
                        </button>
                      ))}
                      {!searching && results.length === 0 ? <p className="smb-t3 text-xs">No producer with that name.</p> : null}
                    </div>
                  </>
                )}
              </div>

              <div className="bow-adm-field">
                <span>2. YouTube video link</span>
                <Input value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="youtube.com/watch?v=… or youtu.be/…" inputMode="url" />
                {linkProblem ? <span className="bow-adm-hint bow-adm-hint--bad">{linkProblem}</span> : null}
                {videoId ? <span className="bow-adm-hint bow-adm-hint--ok">YouTube video found.</span> : null}
                {!youtubeUrl.trim() && producer?.top_beat_youtube ? (
                  <button type="button" className="smb-btn smb-btn--sec smb-btn--sm self-start" onClick={() => setYoutubeUrl(producer.top_beat_youtube)}>Use their top beat</button>
                ) : null}
                {producer?.youtube_channel ? (
                  <a href={producer.youtube_channel} target="_blank" rel="noreferrer" className="bow-adm-hint underline">Open their YouTube channel to find a video</a>
                ) : null}
              </div>

              <label className="bow-adm-field">
                <span>3. Beat name (optional)</span>
                <Input value={title} onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))} placeholder="Midnight" />
              </label>

              <label className="bow-adm-field">
                <span>4. Why you picked it (optional)</span>
                <Textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))} rows={3} placeholder="That bounce in the second half is crazy." />
                <span className="bow-adm-hint">Shows on Spotlight and in the email. {note.length}/{NOTE_MAX}</span>
              </label>

              <label className="bow-adm-check">
                <input type="checkbox" checked={sendEmail && canEmail} disabled={!canEmail} onChange={(e) => setSendEmail(e.target.checked)} />
                <span>
                  Email {producer?.username || "the producer"} a congrats note
                  <span className="bow-adm-hint block">
                    {!state.email_configured
                      ? "Email sending isn't set up on the server (SMTP), so no email can go out."
                      : producer && !producer.email
                        ? "This account has no email."
                        : producer && producer.email_opt_in === false
                          ? "They haven't said yes to emails from SendMyBeat, so the congrats email won't go out."
                          : "From SendMyBeat, with the logo, the video and a link to Spotlight."}
                  </span>
                </span>
              </label>

              <div className="flex flex-wrap gap-2 mt-5">
                <button type="button" className="smb-btn smb-btn--pri" onClick={publish} disabled={!payload || saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Award className="h-4 w-4" />} Make it Beat of the Week
                </button>
                <button type="button" className="smb-btn smb-btn--sec" onClick={loadEmailPreview} disabled={!payload || previewing}>
                  {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Preview email
                </button>
              </div>
            </section>

            <section className="smb-card">
              <h2 className="smb-card-title">{emailPreview ? "Email preview" : "How it looks on Spotlight"}</h2>
              {emailPreview ? (
                <>
                  <p className="smb-t3 text-xs mb-2">
                    To {emailPreview.to || "nobody (no email on the account)"} · Subject: {emailPreview.subject}
                    {" "}
                    <button type="button" className="underline" onClick={() => setEmailPreview(null)}>Back to Spotlight preview</button>
                  </p>
                  {emailPreview.email_opt_in === false ? (
                    <p className="bow-adm-hint bow-adm-hint--bad mb-2 flex items-start gap-1.5" role="status">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{producer?.username || "This producer"} hasn't said yes to emails from SendMyBeat, so this email won't send.</span>
                    </p>
                  ) : null}
                  <iframe title="Email preview" className="bow-adm-email" sandbox="" srcDoc={emailPreview.html} />
                </>
              ) : preview ? (
                <BeatOfWeek feature={preview} preview />
              ) : (
                <p className="smb-t2">Pick a producer and paste a YouTube video link to see it here.</p>
              )}
            </section>
          </div>

          {state.history.length > 0 ? (
            <section className="smb-card">
              <h2 className="smb-card-title">Past picks</h2>
              <div className="bow-adm-history">
                {state.history.map((row) => {
                  const [pill, label] = EMAIL_PILL[row.email_status] || EMAIL_PILL.skipped;
                  return (
                    <div key={row.id} className="bow-adm-row">
                      <img src={row.thumbnail_url} alt="" />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate">{row.title || "Untitled beat"} · {row.username}</b>
                        <span className="smb-t3 text-xs">{formatDate(row.started_at)}{row.active ? " · on Spotlight now" : ""}</span>
                      </span>
                      <span className={`smb-pill ${pill}`}>{label}</span>
                      <a href={row.youtube_url} target="_blank" rel="noreferrer" className="smb-btn smb-btn--sec smb-btn--sm">YouTube</a>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      </AppShell>
    </div>
  );
}
