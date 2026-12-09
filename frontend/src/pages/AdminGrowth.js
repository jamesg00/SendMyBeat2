import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API } from "@/App";
import AppShell from "@/components/AppShell";
import { Activity, CreditCard, LineChart, RefreshCw, Sparkles, ThumbsDown, ThumbsUp, Upload, Users } from "lucide-react";

const number = (value) => Number(value || 0).toLocaleString();
const money = (value) => `$${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const errorText = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (detail?.message) return detail.message;
  return fallback;
};

const Tile = ({ icon: Icon, label: name, value, hint, tone }) => (
  <div className={`smb-card adm-tile ${tone ? `adm-tile--${tone}` : ""}`}>
    <span className="smb-eyebrow">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {name}
    </span>
    <b>{value}</b>
    {hint ? <span className="smb-t3 text-xs">{hint}</span> : null}
  </div>
);

const qualityTone = (rating) => {
  if (rating === "good") return "ok";
  if (rating === "fair") return "warn";
  if (rating === "bad") return "bad";
  return "";
};

export default function AdminGrowth() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/admin/growth`);
      setData(response.data);
      setError(null);
    } catch (err) {
      setError(err?.response?.status === 403 ? "This page is only for admin accounts." : errorText(err, "Couldn't load growth metrics."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleShellSelect = (tab) => {
    if (tab === "spotlight") navigate("/spotlight");
    else navigate(`/dashboard?tab=${tab}`);
  };

  const today = data?.today || {};
  const yesterday = data?.yesterday || {};
  const weekAgo = data?.week_ago || {};
  const quality7 = data?.quality_7d || {};
  const quality28 = data?.quality_28d || {};
  const trend = data?.trend_7d || [];
  const recent = data?.recent_ratings || [];
  const suggestions = data?.suggestions || [];
  const funnel7 = data?.funnel_7d || {};
  const funnel28 = data?.funnel_28d || {};
  const visits = data?.visits || {};
  const visitTrend = visits.trend || [];
  const rated7 = Number(quality7.good || 0) + Number(quality7.fair || 0) + Number(quality7.bad || 0);

  return (
    <AppShell active="admin-growth" title="Growth" isAdmin onAdmin={(path) => navigate(path)} onSelect={handleShellSelect}>
      <div className="adm">
        <div className="adm-head">
          <div>
            <h1 className="smb-h2">Growth</h1>
            <p className="smb-t2 text-sm">DAU, the signup → upload → paid funnel, and what to fix next.</p>
          </div>
          <button type="button" className="smb-btn smb-btn--sm" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {error ? <p className="smb-t3 text-sm" role="alert">{error}</p> : null}

        <div className="adm-tiles">
          <Tile
            icon={Users}
            label="DAU today"
            value={loading && !data ? "…" : number(today.dau)}
            hint={`Yesterday ${number(yesterday.dau)} · Same day last week ${number(weekAgo.dau)}`}
            tone={Number(today.dau || 0) >= Number(weekAgo.dau || 0) ? "ok" : "warn"}
          />
          <Tile
            icon={Sparkles}
            label="Tag runs today"
            value={loading && !data ? "…" : number(today.tag_runs)}
            hint={`${number(today.tag_users)} people generated tags`}
          />
          <Tile
            icon={Upload}
            label="Uploads today"
            value={loading && !data ? "…" : number(today.uploads)}
            hint={`${number(today.upload_users)} people uploaded`}
          />
          <Tile
            icon={ThumbsUp}
            label="Tag ratings (7d)"
            value={loading && !data ? "…" : number(rated7)}
            hint={`Good ${number(quality7.good)} · Fair ${number(quality7.fair)} · Bad ${number(quality7.bad)}`}
          />
        </div>

        <section className="smb-card">
          <div className="smb-card-head">
            <h2 className="smb-card-title">Revenue funnel</h2>
            <span className="smb-mono smb-t3 text-xs">Chase payers, not vanity DAU</span>
          </div>
          <div className="adm-tiles">
            <Tile
              icon={Users}
              label="Signups (7d)"
              value={loading && !data ? "…" : number(funnel7.signups)}
              hint={`28d ${number(funnel28.signups)} · ${funnel7.signup_to_upload_pct || 0}% uploaded`}
            />
            <Tile
              icon={Upload}
              label="Uploaders (7d)"
              value={loading && !data ? "…" : number(funnel7.uploaders)}
              hint={`First-timers ${number(funnel7.first_uploaders)} · 28d ${number(funnel28.uploaders)}`}
              tone={Number(funnel7.uploaders || 0) > 0 ? "ok" : "warn"}
            />
            <Tile
              icon={CreditCard}
              label="Paying now"
              value={loading && !data ? "…" : number(funnel7.paid)}
              hint={`Plus ${number(funnel7.plus)} · Pro ${number(funnel7.pro)} · ~${money(funnel7.est_mrr_usd)} MRR`}
              tone={Number(funnel7.paid || 0) > 0 ? "ok" : "warn"}
            />
            <Tile
              icon={LineChart}
              label="Path to $5k / $25k"
              value={loading && !data ? "…" : `${number(funnel7.payers_for_5k_mrr)} / ${number(funnel7.payers_for_25k_mrr)}`}
              hint="Payers needed at a ~$6.50 blend ($5 Plus / $10 Pro)"
            />
          </div>
        </section>

        <section className="smb-card">
          <div className="smb-card-head">
            <h2 className="smb-card-title">Daily visitors</h2>
            <span className="smb-mono smb-t3 text-xs">
              Pacific days · signed in on site or app{visits.tracked_since ? ` · counting since ${visits.tracked_since}` : " · no visits saved yet"}
            </span>
          </div>
          <div className="adm-trend">
            {visitTrend.map((day) => (
              <div key={day.day} className="adm-trend-day">
                <span className="smb-mono smb-t3 text-xs">{String(day.day).slice(5)}</span>
                <b>{number(day.visitors)}</b>
                <span className="smb-t3 text-xs">{number(day.returning)} returning · {number(day.new)} new</span>
              </div>
            ))}
          </div>
          <p className="smb-t3 text-xs">
            Of {number(visits.signups)} sign-ups in the last {number(visits.days)} days, {number(visits.came_back)} came back on a later day and{" "}
            {number(visits.came_back_7d)} came back a week or more later.
          </p>
        </section>

        <section className="smb-card">
          <div className="smb-card-head">
            <h2 className="smb-card-title">7-day activity</h2>
            <span className="smb-mono smb-t3 text-xs">UTC days</span>
          </div>
          <div className="adm-trend">
            {trend.map((day) => (
              <div key={day.day} className="adm-trend-day">
                <span className="smb-mono smb-t3 text-xs">{String(day.day).slice(5)}</span>
                <b>{number(day.dau)}</b>
                <span className="smb-t3 text-xs">{number(day.tag_runs)} tags · {number(day.uploads)} uploads</span>
              </div>
            ))}
            {!loading && trend.length === 0 ? <p className="smb-t3 text-sm">No trend data yet.</p> : null}
          </div>
        </section>

        <section className="smb-card">
          <div className="smb-card-head">
            <h2 className="smb-card-title">What would make this better</h2>
            <Activity className="h-4 w-4 smb-t3" aria-hidden="true" />
          </div>
          <ul className="adm-tips">
            {suggestions.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
            {!loading && suggestions.length === 0 ? <li>No suggestions yet — collect more tag ratings.</li> : null}
          </ul>
        </section>

        <div className="adm-split">
          <section className="smb-card">
            <div className="smb-card-head">
              <h2 className="smb-card-title">Tag quality mix</h2>
              <span className="smb-mono smb-t3 text-xs">28d Good {number(quality28.good)} · Fair {number(quality28.fair)} · Bad {number(quality28.bad)}</span>
            </div>
            <div className="adm-quality">
              {[
                ["good", "Good", quality7.good, ThumbsUp],
                ["fair", "Fair", quality7.fair, LineChart],
                ["bad", "Bad", quality7.bad, ThumbsDown],
              ].map(([id, label, count, Icon]) => (
                <div key={id} className={`adm-quality-row is-${id}`}>
                  <span className="smb-eyebrow">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                  </span>
                  <b>{number(count)}</b>
                  <span className="smb-t3 text-xs">last 7 days</span>
                </div>
              ))}
            </div>
          </section>

          <section className="smb-card">
            <div className="smb-card-head">
              <h2 className="smb-card-title">Recent ratings</h2>
              <span className="smb-mono smb-t3 text-xs">Feeds Inbox for Fair/Bad</span>
            </div>
            <div className="adm-rating-list">
              {recent.map((row) => (
                <article key={row.id} className="adm-rating-item">
                  <div className="adm-rating-meta">
                    <span className={`smb-pill smb-pill--${qualityTone(row.quality_rating)}`}>
                      {(row.quality_rating || "").toString()}
                    </span>
                    <span className="smb-mono smb-t3 text-xs">{row.quality_rated_at || row.created_at || ""}</span>
                  </div>
                  <p className="adm-rating-query">{row.query || "(no query)"}</p>
                  <span className="smb-mono smb-t3 text-xs">{row.user_id}</span>
                </article>
              ))}
              {!loading && recent.length === 0 ? <p className="smb-t3 text-sm">No tag ratings yet. They appear after producers answer “Are these tags good?”</p> : null}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
