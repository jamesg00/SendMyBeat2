import React, { useState, useEffect, useMemo, useRef } from "react";
import axios from "axios";
import { API } from "@/App";
import BrandLogo from "@/components/BrandLogo";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Trophy, Star, TrendingUp, User, Globe, Youtube, Crown, BadgeCheck, Shield, Flame, Eye, BarChart3, Gem, Award } from "lucide-react";
import { getAuthToken } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import SpotlightParticles from "@/components/SpotlightParticles";
import ProsGallery from "@/components/pros/ProsGallery";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";
import { undergroundPath } from "@/lib/underground";
import SpotlightCard, { playableBeatUrl, spotlightRoleLabel } from "@/components/profile/SpotlightCard";
import SpotlightProfileEditor from "@/components/profile/SpotlightProfileEditor";
import BeatOfWeek, { beatOfWeekVideo } from "@/components/spotlight/BeatOfWeek";
import SpotlightShelf from "@/components/spotlight/SpotlightShelf";
import { DEFAULT_AVATAR_URL } from "@/components/profile/avatarChoices";
import {
  SOCIAL_PLATFORMS,
  TOP_BEAT_EXTENSIONS,
  TOP_BEAT_MAX_BYTES,
  buildSocialLinks,
  fileProblem,
  spotlightPlacement,
  tagsFromProfile,
  topBeatStatus,
} from "@/components/profile/spotlightProfile";


const TIER_CLASS_MAP = {
  Bronze: "spotlight-tier-tag spotlight-tier-tag--bronze",
  Silver: "spotlight-tier-tag spotlight-tier-tag--silver",
  Gold: "spotlight-tier-tag spotlight-tier-tag--gold",
  Platinum: "spotlight-tier-tag spotlight-tier-tag--platinum",
  Diamond: "spotlight-tier-tag spotlight-tier-tag--diamond",
};

const EMPTY_LINKS = Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [p.key, ""]));

// The editor's copy of a saved profile. Tags are a list here (chips); links keep every key the
// profile already has, since saving replaces social_links as a whole.
function formFromProfile(profile) {
  const links = Object.fromEntries(Object.entries(profile?.social_links || {}).filter(([, v]) => typeof v === "string"));
  return {
    avatar_url: profile?.avatar_url || DEFAULT_AVATAR_URL,
    banner_url: profile?.banner_url || "",
    bio: profile?.bio || "",
    top_beat_url: profile?.top_beat_url || "",
    tags: tagsFromProfile(profile?.tags),
    social_links: { ...EMPTY_LINKS, ...links },
  };
}

function apiDetail(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, "");
  return null;
}

export default function ProducerSpotlight() {
  const { t } = useI18n();
  // Verification states come from the API in English; show them translated.
  const verificationStatusLabel = (status) => {
    const key = { none: "spotlight.statusNone", pending: "spotlight.statusPending", approved: "spotlight.statusApproved", rejected: "spotlight.statusRejected" }[status];
    return key ? t(key) : status;
  };
  // One shared player, so starting a beat stops the one before it.
  const beatAudioRef = useRef(null);
  const [beatPlayer, setBeatPlayer] = useState({ id: null, state: "idle" }); // idle | loading | playing
  useEffect(() => () => { beatAudioRef.current?.pause(); }, []);
  const toggleTopBeat = (producer) => {
    const url = playableBeatUrl(producer);
    if (!url) {
      const raw = (producer.top_beat_url || producer.top_beat?.url || "").trim();
      if (raw) window.open(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`, "_blank", "noopener,noreferrer");
      return;
    }
    let audio = beatAudioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = "auto";
      audio.addEventListener("playing", () => setBeatPlayer((b) => ({ ...b, state: "playing" })));
      audio.addEventListener("waiting", () => setBeatPlayer((b) => ({ ...b, state: "loading" })));
      audio.addEventListener("ended", () => setBeatPlayer({ id: null, state: "idle" }));
      audio.addEventListener("error", () => {
        setBeatPlayer({ id: null, state: "idle" });
        toast.error(t("spotlight.errPlayBeat"));
      });
      beatAudioRef.current = audio;
    }
    const id = producer.user_id || producer.id;
    if (beatPlayer.id === id) {
      audio.pause();
      setBeatPlayer({ id: null, state: "idle" });
      return;
    }
    audio.pause();
    if (audio.src !== url) audio.src = url;
    audio.currentTime = 0;
    setBeatPlayer({ id, state: "loading" });
    audio.play().catch((err) => {
      if (err?.name === "AbortError") return;
      setBeatPlayer({ id: null, state: "idle" });
      toast.error(t("spotlight.errPlayBeat"));
    });
  };
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAuthToken());
  const [spotlightData, setSpotlightData] = useState(null);
  const [myProfile, setMyProfile] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  // /spotlight?edit=1 (from a claimed Underground page) opens your profile editor.
  const [isEditing, setIsEditing] = useState(() => isAuthenticated && new URLSearchParams(window.location.search).get("edit") === "1");
  const [allQuery, setAllQuery] = useState("");
  const [networkQuery, setNetworkQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingBeat, setUploadingBeat] = useState(false);
  const [spotlightApiMissing, setSpotlightApiMissing] = useState(false);
  const [profileApiMissing, setProfileApiMissing] = useState(false);
  const [applyingVerification, setApplyingVerification] = useState(false);
  const [youtubeConnected, setYouTubeConnected] = useState(false);
  const [connectingYouTube, setConnectingYouTube] = useState(false);
  const [selectedProducer, setSelectedProducer] = useState(null);
  const [producerStats, setProducerStats] = useState(null);
  const [producerStatsCache, setProducerStatsCache] = useState({});
  const [loadingProducerStats, setLoadingProducerStats] = useState(false);
  const [producerStatsOpen, setProducerStatsOpen] = useState(false);
  const [activeView, setActiveView] = useState(() => (new URLSearchParams(window.location.search).get("view") === "pros" ? "pros" : "trending"));
  const [showAllOpen, setShowAllOpen] = useState(false);
  const [verificationForm, setVerificationForm] = useState({
    stage_name: "",
    main_platform_url: "",
    notable_work: "",
    reason: ""
  });
  const [editForm, setEditForm] = useState(() => formFromProfile(null));

  useEffect(() => {
    fetchSpotlight();
    if (isAuthenticated) {
      fetchMyProfile();
      checkYouTubeConnection();
      axios.get(`${API}/auth/me`).then((me) => setIsAdmin(Boolean(me?.data?.is_admin))).catch(() => setIsAdmin(false));
    }
  }, [isAuthenticated]);

  const fetchSpotlight = async () => {
    try {
      const response = await axios.get(`${API}/producers/spotlight`);
      setSpotlightData(response.data);
      setSpotlightApiMissing(false);
    } catch (error) {
      console.error("Failed to fetch spotlight", error);
      if (error?.response?.status === 404) {
        setSpotlightApiMissing(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchMyProfile = async () => {
    try {
      const response = await axios.get(`${API}/producers/me`);
      setMyProfile(response.data);
      setYouTubeConnected(Boolean(response.data?.google_connected));
      setProfileApiMissing(false);
      setEditForm(formFromProfile(response.data));
    } catch (error) {
      if (error?.response?.status === 401 || error?.response?.status === 403) {
        setMyProfile(null);
        setYouTubeConnected(false);
        return;
      }
      console.error("Failed to fetch profile", error);
      if (error?.response?.status === 404) {
        setProfileApiMissing(true);
      }
    }
  };

  const checkYouTubeConnection = async () => {
    try {
      const response = await axios.get(`${API}/youtube/status`);
      setYouTubeConnected(Boolean(response.data?.connected));
    } catch (error) {
      if (error?.response?.status !== 401 && error?.response?.status !== 403) {
        console.error("Failed to check YouTube connection", error);
      }
      setYouTubeConnected(false);
    }
  };

  const connectYouTube = async () => {
    if (!isAuthenticated) {
      navigate("/");
      return;
    }
    setConnectingYouTube(true);
    try {
      const response = await axios.get(`${API}/youtube/auth-url`);
      if (response.data?.auth_url) {
        window.location.href = response.data.auth_url;
        return;
      }
      toast.error(t("spotlight.errConnectGoogle"));
    } catch (error) {
      toast.error(error?.response?.data?.detail || t("spotlight.errConnectGoogle"));
    } finally {
      setConnectingYouTube(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!isAuthenticated) {
      toast.error(t("spotlight.signInToEdit"));
      navigate("/");
      return;
    }
    setSavingProfile(true);
    try {
      const beat = topBeatStatus(editForm.top_beat_url, myProfile?.top_beat);
      const updateData = {
        avatar_url: editForm.avatar_url,
        banner_url: editForm.banner_url,
        bio: editForm.bio,
        // An unchanged value (an uploaded beat's own link included) is left alone by the server.
        top_beat_url: beat.kind === "invalid" ? editForm.top_beat_url.trim() : beat.url,
        tags: editForm.tags.map((t) => t.trim()).filter(Boolean),
        social_links: buildSocialLinks(editForm.social_links).payload,
      };

      await axios.put(`${API}/producers/me`, updateData);
      toast.success(youtubeConnected ? t("spotlight.profileSaved") : t("spotlight.profileSavedConnect"));
      setIsEditing(false);
      fetchMyProfile();
      fetchSpotlight(); // Refresh list to see if we appear (if algorithm picks us)
    } catch (error) {
      if (error?.response?.status === 404) {
        toast.error(t("spotlight.errBackend404"));
      } else {
        toast.error(apiDetail(error) || t("spotlight.errUpdateProfile"));
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // Pictures save on the server as soon as they upload; keep the saved copy in step.
  const handleBannerUpload = async (file) => {
    if (!isAuthenticated) {
      toast.error(t("spotlight.signInToEdit"));
      navigate("/");
      return;
    }
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      toast.error(t("spotlight.errBannerType"));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error(t("spotlight.errBannerSize"));
      return;
    }
    setUploadingBanner(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await axios.post(`${API}/producers/banner`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setEditForm((prev) => ({ ...prev, banner_url: response.data.banner_url }));
      setMyProfile((prev) => (prev ? { ...prev, banner_url: response.data.banner_url } : prev));
      toast.success(t("spotlight.bannerUploaded"));
    } catch (error) {
      toast.error(apiDetail(error) || t("spotlight.errUploadBanner"));
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleAvatarUpload = async (file) => {
    if (!isAuthenticated) {
      toast.error(t("spotlight.signInToEdit"));
      navigate("/");
      return;
    }
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      toast.error(t("spotlight.errAvatarType"));
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error(t("spotlight.errAvatarSize"));
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await axios.post(`${API}/producers/avatar`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setEditForm((prev) => ({ ...prev, avatar_url: response.data.avatar_url }));
      setMyProfile((prev) => (prev ? { ...prev, avatar_url: response.data.avatar_url } : prev));
      toast.success(t("spotlight.avatarUploaded"));
    } catch (error) {
      toast.error(apiDetail(error) || t("spotlight.errUploadAvatar"));
    } finally {
      setUploadingAvatar(false);
    }
  };

  // An audio top beat (POST /producers/top-beat/audio) replaces the old one right away and
  // plays on the card; the profile form then sends its link back unchanged.
  const handleTopBeatUpload = async (file) => {
    if (!isAuthenticated) {
      toast.error(t("spotlight.signInToEdit"));
      navigate("/");
      return;
    }
    const problem = fileProblem(file, { extensions: TOP_BEAT_EXTENSIONS, maxBytes: TOP_BEAT_MAX_BYTES, label: "beat" });
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploadingBeat(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await axios.post(`${API}/producers/top-beat/audio`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      const topBeat = response.data?.top_beat || null;
      setEditForm((prev) => ({ ...prev, top_beat_url: topBeat?.url || "" }));
      setMyProfile((prev) => (prev ? { ...prev, top_beat: topBeat, top_beat_url: topBeat?.url || "" } : prev));
      toast.success(t("spotlight.beatUploaded"));
    } catch (error) {
      toast.error(apiDetail(error) || t("spotlight.errUploadBeat"));
    } finally {
      setUploadingBeat(false);
    }
  };

  const handleVerificationApply = async () => {
    if (!isAuthenticated) {
      toast.error(t("spotlight.signInToVerify"));
      navigate("/");
      return;
    }
    const reason = (verificationForm.reason || "").trim();
    if (reason.length < 20) {
      toast.error(t("spotlight.errReasonShort"));
      return;
    }

    setApplyingVerification(true);
    try {
      await axios.post(`${API}/producers/verification/apply`, {
        stage_name: verificationForm.stage_name,
        main_platform_url: verificationForm.main_platform_url,
        notable_work: verificationForm.notable_work,
        reason
      });
      toast.success(t("spotlight.verificationSubmitted"));
      await fetchMyProfile();
      await fetchSpotlight();
    } catch (error) {
      toast.error(error?.response?.data?.detail || t("spotlight.errSubmitVerification"));
    } finally {
      setApplyingVerification(false);
    }
  };

  const getRoleTagClass = (roleTag) => {
    if (roleTag === "Creator") return "spotlight-role-tag spotlight-role-tag--creator";
    if (roleTag === "Verified") return "spotlight-role-tag spotlight-role-tag--verified";
    if (roleTag === "Pro") return "spotlight-role-tag spotlight-role-tag--pro";
    return "spotlight-role-tag spotlight-role-tag--newbie";
  };

  const getRoleTagIcon = (roleTag) => {
    if (roleTag === "Creator") return <Crown className="h-3 w-3" />;
    if (roleTag === "Verified") return <BadgeCheck className="h-3 w-3" />;
    if (roleTag === "Pro") return <Shield className="h-3 w-3" />;
    return <User className="h-3 w-3" />;
  };

  const getRoleTagLabel = spotlightRoleLabel;

  const getTierClass = (tier) => TIER_CLASS_MAP[tier] || TIER_CLASS_MAP.Bronze;

  const openProducerStats = async (producer) => {
    // Underground producers may have no account yet: open their public page instead of stats.
    if (producer?.underground) {
      navigate(undergroundPath(producer));
      return;
    }
    if (!producer?.user_id) return;
    setSelectedProducer(producer);
    setProducerStatsOpen(true);
    const cachedStats = producerStatsCache[producer.user_id];
    if (cachedStats) {
      setProducerStats(cachedStats);
      setLoadingProducerStats(false);
      return;
    }
    setLoadingProducerStats(true);
    setProducerStats(null);
    try {
      const response = await axios.get(`${API}/producers/${producer.user_id}/stats`);
      setProducerStats(response.data);
      setProducerStatsCache((prev) => ({ ...prev, [producer.user_id]: response.data }));
    } catch (error) {
      toast.error(error?.response?.data?.detail || t("spotlight.errLoadStats"));
    } finally {
      setLoadingProducerStats(false);
    }
  };

  const allProducers = useMemo(() => spotlightData?.all_producers || [], [spotlightData]);
  const streakLeaders = useMemo(
    () => [...allProducers]
      .sort((a, b) => (b.total_days_completed || 0) - (a.total_days_completed || 0) || (b.current_streak || 0) - (a.current_streak || 0))
      .slice(0, 18),
    [allProducers]
  );
  // Network is searchable; keep the on-page list capped so 700 members stay snappy.
  const networkMatches = useMemo(() => {
    const q = networkQuery.trim().toLowerCase();
    if (!q) return allProducers;
    return allProducers.filter((p) => String(p.username || "").toLowerCase().includes(q));
  }, [allProducers, networkQuery]);
  const visibleNetwork = useMemo(() => networkMatches.slice(0, 80), [networkMatches]);
  const undergroundProducers = useMemo(() => spotlightData?.underground_producers || [], [spotlightData]);
  // Where you show up right now, and your own card with its live numbers for the editor's preview.
  const myPlacement = useMemo(() => spotlightPlacement(spotlightData, myProfile?.user_id), [spotlightData, myProfile?.user_id]);
  const myListing = useMemo(() => {
    const id = myProfile?.user_id;
    if (!id || !spotlightData) return null;
    for (const key of ["underground_producers", "all_producers", "trending_producers", "new_producers", "featured_producers"]) {
      const hit = (spotlightData[key] || []).find((p) => p?.user_id === id);
      if (hit) return hit;
    }
    return null;
  }, [spotlightData, myProfile?.user_id]);
  const profileDirty = useMemo(
    () => Boolean(myProfile) && JSON.stringify(editForm) !== JSON.stringify(formFromProfile(myProfile)),
    [editForm, myProfile]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const beatOfWeekUserId = spotlightData?.beat_of_week?.user_id || null;

  // Shelf tile for curated rails (Featured / Trending / New / …).
  const ProducerCard = ({ producer, badge }) => {
    const id = producer.user_id || producer.id;
    const active = beatPlayer.id === id;
    const shelfBadge = beatOfWeekUserId && id === beatOfWeekUserId ? "bow" : badge;
    return (
      <SpotlightCard
        producer={producer}
        badge={shelfBadge}
        layout="shelf"
        onOpen={openProducerStats}
        beatActive={active}
        beatLoading={active && beatPlayer.state === "loading"}
        onBeat={toggleTopBeat}
      />
    );
  };

  // Full-width browse row — names wrap cleanly, no cramped ellipsis chips.
  const NetworkRow = ({ producer, closeAll = false }) => (
    <button
      type="button"
      className="sp-net-row"
      onClick={() => {
        if (closeAll) setShowAllOpen(false);
        openProducerStats(producer);
      }}
    >
      <img src={producer.avatar_url || DEFAULT_AVATAR_URL} alt="" className="sp-net-avatar" loading="lazy" />
      <span className="sp-net-main">
        <span className="sp-net-name">{producer.username}</span>
        <span className="sp-net-meta">
          <span>{spotlightRoleLabel(producer.role_tag)}</span>
          <span>
            <b>{producer.current_streak || 0}</b> {t("spotlight.miniStreak")}
          </span>
          <span>
            <b>{producer.total_days_completed || 0}</b>
            {t("spotlight.miniDaysShort")}
          </span>
        </span>
      </span>
      <span className="sp-net-tier">{producer.spotlight_tier || "Bronze"}</span>
    </button>
  );

  const MiniProducerCard = ({ producer }) => <NetworkRow producer={producer} closeAll />;

  const handleShellSelect = (id) => {
    if (id === "spotlight") return;
    navigate(`/dashboard?tab=${id}`);
  };

  const pageBody = (
      <div className="space-y-8 text-[var(--text-primary)]">
      {/* Hero Section */}
      <div className="dashboard-card spotlight-hero sp-hero">
        <span className="spotlight-hero-glow" aria-hidden="true" />
        <div className="sp-hero-copy">
          <p className="smb-eyebrow">{t("spotlight.network")}</p>
          <h1 className="spotlight-hero-title sp-rainbow-text" data-text={t("spotlight.producerSpotlight")}>{t("spotlight.producerSpotlight")}</h1>
          <p className="smb-t2">
            {!isAuthenticated
              ? t("spotlight.heroSignedOut")
              : youtubeConnected
                ? t("spotlight.heroConnected")
                : t("spotlight.heroNotConnected")}
          </p>
        </div>
        <div className="sp-hero-stats">
          {[
            [t("spotlight.statProducers"), allProducers.length],
            [t("spotlight.statTrending"), spotlightData?.trending_producers?.length || 0],
            [t("spotlight.statNewThisWeek"), spotlightData?.new_producers?.length || 0],
            [t("spotlight.statFeatured"), spotlightData?.featured_producers?.length || 0],
          ].map(([label, value]) => (
            <div key={label}>
              <b>{value}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>

        <Dialog open={isEditing} onOpenChange={setIsEditing}>
          <DialogTrigger asChild>
            <Button className="smb-btn smb-btn--pri sp-hero-cta sp-rainbow-btn">
              {!isAuthenticated
                ? t("spotlight.signInToJoin")
                : youtubeConnected
                  ? (myProfile?.bio ? t("spotlight.editMyProfile") : t("spotlight.joinSpotlight"))
                  : t("spotlight.connectGoogleToJoin")}
            </Button>
          </DialogTrigger>
          <DialogContent className="pe-dialog bg-[var(--card-bg)] border border-[var(--border-color)]">
            <SpotlightProfileEditor
              isAuthenticated={isAuthenticated}
              youtubeConnected={youtubeConnected}
              connectingYouTube={connectingYouTube}
              onConnectYouTube={connectYouTube}
              onSignIn={() => navigate("/")}
              form={editForm}
              setForm={setEditForm}
              baseProducer={myListing ? { ...(myProfile || {}), ...myListing } : myProfile}
              placement={myPlacement}
              topBeat={myProfile?.top_beat || null}
              uploading={{ avatar: uploadingAvatar, banner: uploadingBanner, beat: uploadingBeat }}
              onAvatarFile={handleAvatarUpload}
              onBannerFile={handleBannerUpload}
              onBeatFile={handleTopBeatUpload}
              saving={savingProfile}
              dirty={profileDirty}
              onSave={handleUpdateProfile}
              verificationStatus={`${getRoleTagLabel(myProfile?.role_tag)} · ${verificationStatusLabel(myProfile?.verification_status || "none")}`}
              verification={isAuthenticated ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getRoleTagClass(myProfile?.role_tag || "Newbie")}`}
                    >
                      {getRoleTagIcon(myProfile?.role_tag)}
                      {getRoleTagLabel(myProfile?.role_tag)}
                    </span>
                    <span className="text-xs">
                      {t("spotlight.statusLabel")} <span className="font-semibold">{verificationStatusLabel(myProfile?.verification_status || "none").toUpperCase()}</span>
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("spotlight.verificationManual")}
                  </p>
                  {myProfile?.verification_status !== "approved" && myProfile?.verification_status !== "pending" && (
                    <>
                      <div className="grid md:grid-cols-2 gap-2">
                        <Input
                          placeholder={t("spotlight.stageName")}
                          aria-label={t("spotlight.stageName")}
                          value={verificationForm.stage_name}
                          onChange={(e) => setVerificationForm((prev) => ({ ...prev, stage_name: e.target.value }))}
                        />
                        <Input
                          placeholder={t("spotlight.mainPlatformUrl")}
                          aria-label={t("spotlight.mainPlatformUrl")}
                          value={verificationForm.main_platform_url}
                          onChange={(e) => setVerificationForm((prev) => ({ ...prev, main_platform_url: e.target.value }))}
                        />
                      </div>
                      <Input
                        placeholder={t("spotlight.notableWorkPlaceholder")}
                        aria-label={t("spotlight.notableWorkAria")}
                        value={verificationForm.notable_work}
                        onChange={(e) => setVerificationForm((prev) => ({ ...prev, notable_work: e.target.value }))}
                      />
                      <Textarea
                        placeholder={t("spotlight.whyVerifiedPlaceholder")}
                        aria-label={t("spotlight.whyVerifiedAria")}
                        value={verificationForm.reason}
                        onChange={(e) => setVerificationForm((prev) => ({ ...prev, reason: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="smb-btn smb-btn--sec smb-btn--sm pe-btn"
                        onClick={handleVerificationApply}
                        disabled={applyingVerification}
                      >
                        {applyingVerification ? t("spotlight.submitting") : t("spotlight.applyForVerification")}
                      </button>
                    </>
                  )}
                </>
              ) : null}
            />
          </DialogContent>
        </Dialog>

        {(spotlightApiMissing || profileApiMissing) && (
          <p className="text-sm smb-danger max-w-3xl mx-auto">
            {t("spotlight.api404")}
          </p>
        )}
        {isAuthenticated && !youtubeConnected && (
          <div className="smb-notice mx-auto max-w-3xl text-left">
            <Youtube className="smb-ico" aria-hidden="true" />
            <p>{t("spotlight.connectGoogleNotice")}</p>
            <Button onClick={connectYouTube} disabled={connectingYouTube} className="smb-btn smb-btn--sec smb-btn--sm sp-rainbow-btn">
              {connectingYouTube ? t("spotlight.connecting") : t("spotlight.connect")}
            </Button>
          </div>
        )}
      </div>

      {/* Beat of the Week: the admin's pick, above everything else. Admins also see it when it's empty, with a Set button. */}
      {(beatOfWeekVideo(spotlightData?.beat_of_week) || isAdmin) && (
        <section aria-labelledby="sp-bow-title">
          <div className="usx-sec-head flex items-center gap-2 mb-4">
            <Award className="h-5 w-5 bow-gold" aria-hidden="true" />
            <h2 id="sp-bow-title" className="text-2xl font-bold">{t("spotlight.beatOfWeek")}</h2>
            {isAdmin && (
              <Button onClick={() => navigate("/admin/beat-of-week")} className="smb-btn smb-btn--sec smb-btn--sm ml-auto">
                {spotlightData?.beat_of_week ? "Change" : "Set Beat of the Week"}
              </Button>
            )}
          </div>
          {beatOfWeekVideo(spotlightData?.beat_of_week) ? (
            <BeatOfWeek feature={spotlightData.beat_of_week} onOpenProducer={openProducerStats} />
          ) : (
            // Admin only (visitors don't see an empty section), so this stays English.
            <p className="smb-t2">No Beat of the Week right now, so visitors don't see this section. Pick a producer and their YouTube video and it shows here for everyone.</p>
          )}
        </section>
      )}

      {/* Underground: producers we found and verified, always first whatever the tab */}
      {/* Hidden from visitors until the admin adds someone; the admin always sees it, with an Add button. */}
      {(undergroundProducers.length > 0 || isAdmin) && (
        <section aria-labelledby="sp-underground-title">
          <div className="usx-sec-head flex items-center gap-2 mb-2">
            <Gem className="h-5 w-5" aria-hidden="true" />
            <h2 id="sp-underground-title" className="text-2xl font-bold">{t("spotlight.underground")}</h2>
            {isAdmin && (
              <Button onClick={() => navigate("/admin/underground")} className="smb-btn smb-btn--sec smb-btn--sm ml-auto">
                Add producer
              </Button>
            )}
          </div>
          {undergroundProducers.length > 0 ? (
            <>
              <p className="smb-t2 mb-4">{t("spotlight.undergroundLead")}</p>
              <SpotlightShelf>
                {undergroundProducers.map((p) => (
                  <ProducerCard key={p.underground_id || p.user_id} producer={p} />
                ))}
              </SpotlightShelf>
            </>
          ) : (
            // Admin only (visitors don't see an empty section), so this stays English.
            <p className="smb-t2 mb-6">
              No Underground producers yet, so visitors don't see this section. Add your first one and it shows here for everyone.
            </p>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div className="pro-seg" role="tablist" aria-label={t("spotlight.views")}>
          {[
            ["trending", t("spotlight.tabTrending")],
            ["new", t("spotlight.tabNew")],
            ["streaks", t("spotlight.tabStreaks")],
            ["network", t("spotlight.tabNetwork")],
            ["pros", t("spotlight.tabPros")],
          ].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={activeView === id} className={`${activeView === id ? "is-active" : ""} ${id === "pros" ? "sp-gold-tab" : ""}`} onClick={() => setActiveView(id)}>
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Featured Producers — curated tabs only; Network stays a clean browse list. */}
      {spotlightData?.featured_producers.length > 0 && activeView !== "network" && activeView !== "pros" && (
        <section>
          <div className="usx-sec-head flex items-center gap-2 mb-4">
            <Trophy className="h-5 w-5" />
            <h2 className="text-2xl font-bold">{t("spotlight.featuredProducers")}</h2>
          </div>
          <SpotlightShelf className="usx-featured">
            {spotlightData.featured_producers.map((p) => (
              <ProducerCard key={p.user_id} producer={p} badge="featured" />
            ))}
          </SpotlightShelf>
        </section>
      )}

      {activeView === "pros" && (
        isAuthenticated ? (
          <ProsGallery />
        ) : (
          <section className="smb-card">
            <h2 className="smb-card-title">{t("spotlight.signInToSeePros")}</h2>
            <p className="smb-t2">{t("spotlight.signInToSeeProsLead")}</p>
            <Button onClick={() => navigate("/")} className="smb-btn smb-btn--pri">{t("spotlight.logIn")}</Button>
          </section>
        )
      )}

      {activeView === "trending" && (
        <section>
          <div className="usx-sec-head flex items-center gap-2 mb-4">
            <TrendingUp className="h-6 w-6 text-blue-500" />
            <h2 className="text-2xl font-bold">{t("spotlight.trendingNow")}</h2>
          </div>
          {spotlightData?.trending_producers.length > 0 ? (
            <SpotlightShelf>
              {spotlightData.trending_producers.map((p) => (
                <ProducerCard key={p.user_id} producer={p} badge="trending" />
              ))}
            </SpotlightShelf>
          ) : (
            <p className="text-center text-muted-foreground py-10">
              {t("spotlight.noTrending")}
            </p>
          )}
        </section>
      )}

      {activeView === "new" && (
        <section>
          <div className="usx-sec-head flex items-center gap-2 mb-4">
            <Sparkles className="h-6 w-6 text-purple-500" />
            <h2 className="text-2xl font-bold">{t("spotlight.newUsers")}</h2>
          </div>
          <SpotlightShelf>
            {(spotlightData?.new_producers || []).map((p) => (
              <ProducerCard key={p.user_id} producer={p} badge="new" />
            ))}
          </SpotlightShelf>
        </section>
      )}

      {activeView === "streaks" && (
        <section>
          <div className="usx-sec-head flex items-center gap-2 mb-4">
            <Flame className="h-6 w-6 text-orange-500" />
            <h2 className="text-2xl font-bold">{t("spotlight.streakLeaders")}</h2>
          </div>
          <SpotlightShelf>
            {streakLeaders.map((p) => (
              <ProducerCard key={`streak-${p.user_id}`} producer={p} />
            ))}
          </SpotlightShelf>
        </section>
      )}

      {activeView === "network" && (
        <section className="sp-net">
          <div className="usx-sec-head flex items-center gap-2">
            <Globe className="h-5 w-5" />
            <h2 className="text-2xl font-bold">{t("spotlight.producerNetwork")}</h2>
          </div>
          <div className="sp-net-tools">
            <input
              type="search"
              value={networkQuery}
              onChange={(e) => setNetworkQuery(e.target.value)}
              placeholder={t("spotlight.searchProducers")}
              aria-label={t("spotlight.searchProducers")}
              className="sp-net-search"
            />
            <span className="sp-net-count">
              {networkMatches.length}
              {networkMatches.length !== allProducers.length ? ` / ${allProducers.length}` : ""}
            </span>
            <Button variant="outline" onClick={() => setShowAllOpen(true)}>
              {t("spotlight.showAll")}
            </Button>
          </div>
          <div className="sp-net-list" role="list">
            {visibleNetwork.map((p) => (
              <NetworkRow key={`all-${p.user_id}`} producer={p} />
            ))}
            {!visibleNetwork.length ? (
              <p className="sp-net-empty">{t("spotlight.noProducerCalled", { query: networkQuery.trim() })}</p>
            ) : null}
          </div>
          {networkMatches.length > visibleNetwork.length ? (
            <Button variant="outline" onClick={() => setShowAllOpen(true)} className="justify-self-start">
              {t("spotlight.showAll")} ({networkMatches.length})
            </Button>
          ) : null}
        </section>
      )}

      <Dialog open={showAllOpen} onOpenChange={setShowAllOpen}>
        <DialogContent className="sp-all w-[calc(100vw-1rem)] sm:max-w-4xl max-h-[85vh] overflow-hidden bg-[var(--card-bg)] border border-[var(--border-color)] p-0">
          <DialogHeader className="sp-all-head">
            <DialogTitle>{t("spotlight.allProducers", { count: allProducers.length })}</DialogTitle>
            <DialogDescription>{t("spotlight.allProducersDesc")}</DialogDescription>
            <input
              type="search"
              value={allQuery}
              onChange={(e) => setAllQuery(e.target.value)}
              placeholder={t("spotlight.searchProducers")}
              aria-label={t("spotlight.searchProducers")}
              className="sp-all-search"
            />
          </DialogHeader>
          <div className="sp-all-grid">
            {allProducers
              .filter((p) => !allQuery.trim() || String(p.username || "").toLowerCase().includes(allQuery.trim().toLowerCase()))
              .map((p) => (
                <MiniProducerCard key={`mini-${p.user_id}`} producer={p} />
              ))}
            {allQuery.trim() && !allProducers.some((p) => String(p.username || "").toLowerCase().includes(allQuery.trim().toLowerCase())) ? (
              <p className="smb-t3 text-sm">{t("spotlight.noProducerCalled", { query: allQuery.trim() })}</p>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={producerStatsOpen} onOpenChange={setProducerStatsOpen}>
        <DialogContent className="w-[calc(100vw-1rem)] max-w-2xl max-h-[calc(100dvh-1rem)] overflow-hidden bg-[var(--card-bg)] border border-[var(--border-color)] p-0">
          <div className="flex max-h-[calc(100dvh-1rem)] flex-col">
            <DialogHeader className="sticky top-0 z-10 border-b border-[var(--border-color)] bg-[var(--card-bg)] px-4 py-4 pr-16 sm:px-6">
              <DialogTitle>{t("spotlight.producerStats", { name: selectedProducer?.username || t("spotlight.producer") })}</DialogTitle>
              <DialogDescription>
                {t("spotlight.statsDesc")}
              </DialogDescription>
            </DialogHeader>

            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="absolute right-4 top-4 z-20"
              >
                {t("spotlight.close")}
              </Button>
            </DialogClose>

            <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-6">
              {loadingProducerStats && (
                <div className="py-6 text-sm text-muted-foreground">{t("spotlight.loadingStats")}</div>
              )}

              {!loadingProducerStats && producerStats && (
                <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground flex items-center gap-1"><Flame className="h-3 w-3" /> {t("spotlight.statStreak")}</p>
                  <p className="font-bold text-lg">{producerStats.stats?.current_streak || 0}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground flex items-center gap-1"><Trophy className="h-3 w-3" /> {t("spotlight.statBest")}</p>
                  <p className="font-bold text-lg">{producerStats.stats?.longest_streak || 0}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground flex items-center gap-1"><Eye className="h-3 w-3" /> {t("spotlight.statViews")}</p>
                  <p className="font-bold text-lg">{producerStats.stats?.views || 0}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground flex items-center gap-1"><BarChart3 className="h-3 w-3" /> {t("spotlight.statLikes")}</p>
                  <p className="font-bold text-lg">{producerStats.stats?.likes || 0}</p>
                </div>
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <p className="text-sm font-semibold">{t("spotlight.spotlightTier")}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-semibold ${getTierClass(selectedProducer?.spotlight_tier)}`}>
                    {t("spotlight.tierName", { tier: selectedProducer?.spotlight_tier || "Bronze" })}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t("spotlight.score", { score: selectedProducer?.spotlight_score || 0 })}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t("spotlight.tierExplain")}
                </p>
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <p className="text-sm font-semibold">{t("spotlight.topBeatSong")}</p>
                {(producerStats.top_beats || []).length > 0 ? (
                  <div className="space-y-2">
                    {producerStats.top_beats.slice(0, 5).map((song, idx) => (
                      <div key={`song-${idx}`} className="text-sm">
                        {song?.url ? (
                          <a
                            href={/^https?:\/\//i.test(song.url) ? song.url : `https://${song.url}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-500 hover:underline break-all"
                          >
                            {song.title || t("spotlight.topBeatN", { n: idx + 1 })}
                          </a>
                        ) : (
                          <span className="text-muted-foreground">{song?.title || t("spotlight.topBeatN", { n: idx + 1 })}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : producerStats.top_song ? (
                  <a
                    href={/^https?:\/\//i.test(producerStats.top_song) ? producerStats.top_song : `https://${producerStats.top_song}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm underline underline-offset-2 break-all"
                  >
                    {producerStats.top_song}
                  </a>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("spotlight.noTopBeats")}</p>
                )}
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <p className="text-sm font-semibold">{t("spotlight.channelActivity")}</p>
                <p className="text-sm text-muted-foreground">
                  {t("spotlight.youtubeConnected", { answer: producerStats.channel?.connected ? t("spotlight.yes") : t("spotlight.no") })}
                </p>
                {producerStats.channel?.performance && (
                  <p className="text-sm text-muted-foreground">
                    {t("spotlight.channelNumbers", { subs: producerStats.channel.performance.subscriber_count || 0, views: producerStats.channel.performance.total_views || 0, videos: producerStats.channel.performance.total_videos || 0 })}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  {t("spotlight.toolCounts", { descriptions: producerStats.stats?.descriptions_created || 0, tagSets: producerStats.stats?.tag_sets_created || 0 })}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("spotlight.uploadCounts", { audio: producerStats.stats?.audio_uploads || 0, image: producerStats.stats?.image_uploads || 0 })}
                </p>
              </div>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
      </div>
  );

  if (isAuthenticated) {
    return (
      <div className="min-h-screen dashboard-parallax-bg">
        <SpotlightParticles />
        <AppShell
          active="spotlight"
          onSelect={handleShellSelect}
          title={t("spotlight.spotlight")}
          crumb={t("spotlight.crumb")}
          username={myProfile?.username}
          onAdmin={(path) => navigate(path)}
        >
          {pageBody}
        </AppShell>
      </div>
    );
  }

  return (
    <div className="min-h-screen dashboard-parallax-bg">
      <SpotlightParticles />
      <header className="spotlight-public-nav">
        <a href="/" className="smb-brand" aria-label={t("spotlight.homeAria")}><BrandLogo /></a>
        <Button onClick={() => navigate("/")} className="smb-btn smb-btn--pri smb-btn--sm">
          {t("spotlight.logIn")}
        </Button>
      </header>
      <main className="spotlight-public-main">{pageBody}</main>
    </div>
  );
}

// Icon for the component
function Sparkles(props) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M9 5H5" />
      <path d="M2 7h4" />
    </svg>
  )
}



