import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import axios from "axios";
import { API } from "@/App";
import { toast } from "sonner";
import { Sparkles, Youtube, AlertCircle, Link, CircleAlert, CheckCircle2, Music, BarChart3 } from "lucide-react";
import SubscriptionBanner from "@/components/SubscriptionBanner";
import RewardPlusNotice, { formatRewardEnd } from "@/components/RewardPlusNotice";
import AppShell, { planLabelFor } from "@/components/AppShell";
import ThemePicker from "@/components/ThemePicker";
import { useNavigate } from "react-router-dom";
import { takeClaimSlug } from "@/lib/underground";
import UpgradeModal from "@/components/UpgradeModal";
import AdBanner from "@/components/AdBanner";
import ProgressBar from "@/components/ProgressBar";
import PublishWorkflow from "@/components/workflow/PublishWorkflow";
import TrendingArtistsBox from "@/components/seo/TrendingArtistsBox";
import ChannelReport from "@/components/analytics/ChannelReport";
import StylePlanCard from "@/components/pros/StylePlanCard";
import { useStylePlan } from "@/components/pros/prosData";
import { AccountLinksCard, CreditsCard, FeedbackCard, StylePlanSection, SupportCard, VerificationCard } from "@/components/profile/ProfileExtras";
import AccountEmailCard from "@/components/profile/AccountEmailCard";
import EmailPreferencesCard from "@/components/profile/EmailPreferencesCard";
import DeleteAccountCard from "@/components/profile/DeleteAccountCard";
import { clearAuthToken } from "@/lib/auth";
import { identify, reset as resetAnalytics, track, trackOnce } from "@/lib/analytics";
import { freeGenerationsUsed, paywallMessage } from "@/lib/utils";
import ProductTour from "@/components/tour/ProductTour";
import LaunchWeekFeedback from "@/components/LaunchWeekFeedback";
import ProducerNameStep from "@/components/onboarding/ProducerNameStep";
import { markTourSeen, shouldAutoStartTour } from "@/components/tour/tourStorage";
import LanguagePicker from "@/components/LanguagePicker";
import { useI18n, t as tNow } from "@/lib/i18n";

const TAG_LIMIT = 120;
const TAG_HISTORY_LIMIT = 100;
const DEFAULT_TAG_PROVIDER = "grok";
const DASHBOARD_TABS = [
  { value: "workflow", label: "Drop" },
  { value: "analytics", label: "Analytics", proOnly: true },
];

const DESCRIPTION_TEMPLATES = [
  {
    id: "basic-type-beat",
    i18n: "Basic", // name and blurb are translated at render: workflow.tpl<i18n>Name / Blurb
    name: "Basic Type Beat",
    blurb: "Simple SEO-friendly layout for standard YouTube beat uploads.",
    content: `🔥 Purchase / Download:

🎵 BPM:
🎹 Key:
🎧 Genre:

📩 Contact:
Email:

📺 YouTube:

⚠️ Usage:
Free for non-profit use only.
Credit: Prod. by [Your Name]

🏷️ Tags:
#typebeat #[artistname]typebeat #[genre]beat`,
  },
  {
    id: "beat-sales",
    i18n: "Sales",
    name: "Beat Sales",
    blurb: "Built to drive traffic to your beat store and license page.",
    content: `🛒 Buy / Lease This Beat:

💰 Licensing:
Basic Lease -
Premium Lease -
Exclusive -

📧 Business Email:

📺 YouTube:

🎧 More Beats / Playlist:

🏷️ Tags:
#beatsforsale #typebeat #[genre]beat`,
  },
  {
    id: "seo-discovery",
    i18n: "Seo",
    name: "SEO Discovery",
    blurb: "Keyword-first structure for artist, subgenre, and discovery terms.",
    content: `🎤 Artist / Style:
🔥 Mood / Subgenre:

🎵 BPM:
🎹 Key:

🛒 Buy / Lease:

📩 Custom Beat Contact:
Email:

📺 YouTube:

🏷️ Search Tags:
#[artistname]typebeat
#[subgenre]typebeat
#[year]typebeat
#freestylebeat`,
  },
  {
    id: "free-profit",
    i18n: "FreeProfit",
    name: "Free for Profit",
    blurb: "Clear rules for downloads, credits, and commercial upgrades.",
    content: `🔥 FREE FOR PROFIT 🔥

🎧 Free Download:

📌 Rules:
1. Credit: Prod. by [Your Name]
2. Lease required for Spotify / Apple Music / DSP release
3. Contact for exclusive rights

📩 Email:

📺 YouTube:

🎵 Beat Details:
BPM:
Key:

🏷️ Tags:
#freeforprofit #typebeat #freerapbeat`,
  },
  {
    id: "channel-conversion",
    i18n: "Channel",
    name: "Channel Conversion",
    blurb: "For producers pushing repeat listeners into playlists, socials, and store clicks.",
    content: `🛒 Buy / Lease:

🎵 BPM:
🎹 Key:

🔥 More Beats:
Playlist:

📧 Business Contact:
Email:

📺 YouTube:

⚠️ Rights:
All rights reserved unless licensed.

🏷️ Tags:
#typebeat #beatsforsale #[artistname]typebeat`,
  },
];

const toSafeNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toSafeArray = (value) => (Array.isArray(value) ? value : []);

const normalizeAnalyticsText = (value) => {
  if (typeof value !== "string") return "";
  return value
    .replace(/âœ"/g, "")
    .replace(/âš /g, "")
    .replace(/âš /g, "")
    .replace(/â€™/g, "'")
    .replace(/â€"/g, "-")
    .replace(/â€œ/g, '"')
    .replace(/â€/g, '"')
    .trim();
};

const normalizeExplainedTips = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  Object.entries(raw).forEach(([section, items]) => {
    const tips = toSafeArray(items)
      .filter((item) => item && typeof item === "object")
      .map((item) => ({
        point: normalizeAnalyticsText(item.point),
        detail: normalizeAnalyticsText(item.detail),
        example: normalizeAnalyticsText(item.example),
      }))
      .filter((tip) => tip.point);
    if (tips.length) out[section] = tips;
  });
  return out;
};

const normalizeAnalyticsData = (raw) => {
  if (!raw || typeof raw !== "object") return null;
  const insights = raw.insights && typeof raw.insights === "object" ? raw.insights : {};

  return {
    channel_name: typeof raw.channel_name === "string" ? raw.channel_name : tNow("dashboard.unknownChannel"),
    subscriber_count: toSafeNumber(raw.subscriber_count, 0),
    total_views: toSafeNumber(raw.total_views, 0),
    total_videos: toSafeNumber(raw.total_videos, 0),
    recent_videos: toSafeArray(raw.recent_videos).map((video) => ({
      id: video?.id,
      title: typeof video?.title === "string" ? video.title : tNow("dashboard.untitled"),
      views: toSafeNumber(video?.views, 0),
      likes: toSafeNumber(video?.likes, 0),
      comments: toSafeNumber(video?.comments, 0),
      published_at: typeof video?.published_at === "string" ? video.published_at : "",
    })),
    insights: {
      channel_health_score: normalizeAnalyticsText(typeof insights.channel_health_score === "string" ? insights.channel_health_score : "N/A"),
      growth_roadmap: normalizeAnalyticsText(typeof insights.growth_roadmap === "string" ? insights.growth_roadmap : ""),
      // Per-upload reviews (index 1 = newest) and the title patterns that win and lose.
      video_reviews: toSafeArray(insights.video_reviews).filter((r) => r && typeof r === "object"),
      title_patterns: insights.title_patterns && typeof insights.title_patterns === "object" ? insights.title_patterns : null,
      what_works: toSafeArray(insights.what_works).map(normalizeAnalyticsText).filter(Boolean),
      critical_issues: toSafeArray(insights.critical_issues).map(normalizeAnalyticsText).filter(Boolean),
      immediate_actions: toSafeArray(insights.immediate_actions).map(normalizeAnalyticsText).filter(Boolean),
      seo_optimization: toSafeArray(insights.seo_optimization).map(normalizeAnalyticsText).filter(Boolean),
      content_strategy: toSafeArray(insights.content_strategy).map(normalizeAnalyticsText).filter(Boolean),
      discoverability_tactics: toSafeArray(insights.discoverability_tactics).map(normalizeAnalyticsText).filter(Boolean),
      internet_money_lessons: toSafeArray(insights.internet_money_lessons).map(normalizeAnalyticsText).filter(Boolean),
      // Each tip with what it means for this channel and an example, keyed by the list above.
      explained: normalizeExplainedTips(insights.explained),
    },
  };
};


  const formatTagHistoryLabel = (query = "") => {
    if (!query) return "Untitled";
    const cleaned = query
      .replace(/\([^)]*\)/g, "")
      .replace(/\btype beat\b/gi, "")
      .replace(/\btype\b/gi, "")
      .replace(/\bbeat\b/gi, "")
      .replace(/\binstrumental\b/gi, "")
      .replace(/\bfree\b/gi, "")
      .replace(/\bfor profit\b/gi, "")
      .replace(/\bnon profit\b/gi, "")
      .replace(/\bprod\.?\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    const parts = cleaned.split(/\s+x\s+/i).map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return parts.join(" x ");
    }
    return cleaned || query;
  };

  const normalizeTagKey = (tag = "") => String(tag || "").trim().toLowerCase();

  const buildTagScoreMap = (scoredTags = []) => {
    const next = {};
    (Array.isArray(scoredTags) ? scoredTags : []).forEach((entry) => {
      const key = normalizeTagKey(entry?.tag);
      if (key) {
        next[key] = entry;
      }
    });
    return next;
  };

const Dashboard = ({ setIsAuthenticated }) => {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [user, setUser] = useState(null);
  const [tagQuery, setTagQuery] = useState("");
  const [customTags, setCustomTags] = useState("");
  const [additionalTags, setAdditionalTags] = useState("");
  const [generatedTags, setGeneratedTags] = useState([]);
  const [generatedTagScores, setGeneratedTagScores] = useState({});
  const [tagDebug, setTagDebug] = useState(null);
  const [showTagDebug, setShowTagDebug] = useState(false);
  const [loadingTags, setLoadingTags] = useState(false);
  const [tagHistory, setTagHistory] = useState([]);
  const [selectedTagHistoryIds, setSelectedTagHistoryIds] = useState([]);
  const [activeTagHistoryId, setActiveTagHistoryId] = useState(null);
  const [freshTagRunId, setFreshTagRunId] = useState(null);
  const [ratingTags, setRatingTags] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    return ["workflow", "analytics", "settings"].includes(requested) ? requested : "workflow";
  });
  const [descriptions, setDescriptions] = useState([]);
  const [loadingDescriptions, setLoadingDescriptions] = useState(false);
  const [newDescription, setNewDescription] = useState({ title: "", content: "" });
  const [showAllDescriptionTemplates, setShowAllDescriptionTemplates] = useState(false);
  const [editingDesc, setEditingDesc] = useState(null);

  // Progress bar states
  const [progressActive, setProgressActive] = useState(false);
  const [progressMessage, setProgressMessage] = useState("");
  const [progressDuration, setProgressDuration] = useState(30000);

  // Cancel operation states
  const [tagGenerationController, setTagGenerationController] = useState(null);

  // YouTube upload states
  const [youtubeConnected, setYoutubeConnected] = useState(false);
  const [youtubeEmail, setYoutubeEmail] = useState("");
  const [youtubeProfilePicture, setYoutubeProfilePicture] = useState("");
  const [youtubeName, setYoutubeName] = useState("");
  const [expandedDescriptions, setExpandedDescriptions] = useState(new Set());

  // Subscription states
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  // ?plans=pro (from the Pros pages) opens the plans straight away.
  const { plan: stylePlan, setPlan: setStylePlan } = useStylePlan();
  const [showUpgradeModal, setShowUpgradeModal] = useState(() => new URLSearchParams(window.location.search).has("plans"));
  const [upgradingSubscription, setUpgradingSubscription] = useState(false);
  const [syncingSubscription, setSyncingSubscription] = useState(false);
  const [userLoaded, setUserLoaded] = useState(false);
  const [descriptionsLoaded, setDescriptionsLoaded] = useState(false);
  const [tagHistoryLoaded, setTagHistoryLoaded] = useState(false);

  // Analytics states
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [previousUtilityTab, setPreviousUtilityTab] = useState("workflow");

  // Guided tour: opens by itself once for new accounts, from ?tour=1, or from Settings.
  const [tourOpen, setTourOpen] = useState(false);
  const tourAutoChecked = useRef(false);
  const tourTimerRef = useRef(null);


  const [joiningTagsLoading, setJoiningTagsLoading] = useState(false);
  const [joiningTagsProgress, setJoiningTagsProgress] = useState(0);
  const joinProgressIntervalRef = useRef(null);

  // Channel analytics is a Pro feature (the server checks pro_access too).
  const hasPaidAnalyticsAccess = subscriptionStatus?.pro_access === true;
  const isAdmin = Boolean(user?.is_admin);
  const canViewTagDebug = isAdmin;
  const visibleTabs = DASHBOARD_TABS;
  const isAnalyticsLocked = !hasPaidAnalyticsAccess;
  const adEligibleTabs = ["workflow", "analytics"].includes(activeTab);
  const canShowAds = Boolean(
    subscriptionStatus &&
    !subscriptionStatus.is_subscribed &&
    userLoaded &&
    adEligibleTabs
  );
  // Template names and blurbs in the current language; the template text itself stays as written.
  const descriptionTemplates = DESCRIPTION_TEMPLATES.map((tpl) => ({
    ...tpl,
    name: t(`workflow.tpl${tpl.i18n}Name`),
    blurb: t(`workflow.tpl${tpl.i18n}Blurb`),
  }));
  const visibleDescriptionTemplates = showAllDescriptionTemplates
    ? descriptionTemplates
    : descriptionTemplates.slice(0, 2);

  const handleDashboardTabChange = (nextTab) => {
    if (nextTab === "analytics" && isAnalyticsLocked) {
      return;
    }
    setActiveTab(nextTab);
  };

  useEffect(() => {
    fetchUser();
    fetchDescriptions();
    fetchTagHistory();
    checkYouTubeConnection();
    fetchSubscriptionStatus();
  }, []);

  // Tell analytics who this is (id, username and plan only).
  useEffect(() => {
    if (user?.id) identify(user, { plan: subscriptionStatus?.plan });
  }, [user, subscriptionStatus?.plan]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("upgraded") !== "true") {
      return;
    }

    syncSubscriptionStatus({ silent: true })
      .then((data) => {
        if (data?.is_subscribed && !data.reward_plus) {
          track("upgraded", { plan: data.plan, trial: !!data.trial });
          toast.success(data.trial ? t("dashboard.trialOn") : t("dashboard.planActive", { plan: data.plan === "max" ? "Pro" : "Plus" }));
        } else {
          toast.error(t("dashboard.billingNotSynced"));
        }
      })
      .catch(() => {
        toast.error(t("dashboard.verifyFailed"));
      })
      .finally(() => {
        params.delete("upgraded");
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash || ""}`;
        window.history.replaceState({}, "", nextUrl);
      });
  }, []);

  useEffect(() => {
    // A new account picks its producer name first; the tour waits until that is saved.
    if (tourAutoChecked.current || !userLoaded || !user || user.needs_producer_name || !subscriptionStatus || showUpgradeModal) return undefined;
    tourAutoChecked.current = true;
    const params = new URLSearchParams(window.location.search);
    const asked = params.get("tour") === "1";
    if (asked) {
      params.delete("tour");
      const nextQuery = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash || ""}`);
    }
    if (!asked && !shouldAutoStartTour(user)) return undefined;
    // A short pause so the page has settled before it dims.
    tourTimerRef.current = window.setTimeout(() => {
      setActiveTab("workflow");
      setTourOpen(true);
    }, 700);
    return undefined;
  }, [userLoaded, user, subscriptionStatus, showUpgradeModal]);

  useEffect(() => () => window.clearTimeout(tourTimerRef.current), []);

  // Signed up from an Underground profile's "claim it" button: go back there once, after a new
  // account has picked its producer name.
  useEffect(() => {
    if (!userLoaded || !user || user.needs_producer_name) return;
    const claimSlug = takeClaimSlug();
    if (claimSlug) navigate(`/underground/${claimSlug}`);
  }, [userLoaded, user, navigate]);

  const startTour = () => {
    setActiveTab("workflow");
    window.scrollTo({ top: 0 });
    setTourOpen(true);
  };

  const handleTourStep = (step) => {
    if (step?.tab) setActiveTab((current) => (current === step.tab ? current : step.tab));
  };

  const handleTourClose = () => {
    markTourSeen(user?.id);
    setTourOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => () => {
    if (joinProgressIntervalRef.current) {
      clearInterval(joinProgressIntervalRef.current);
      joinProgressIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    const isUtilityView = activeTab === "settings";
    if (!isUtilityView && !visibleTabs.some((tab) => tab.value === activeTab)) {
      setActiveTab(visibleTabs[0]?.value || "workflow");
    }
    if (activeTab === "analytics" && subscriptionStatus && isAnalyticsLocked) {
      setActiveTab("workflow");
    }
  }, [activeTab, visibleTabs, subscriptionStatus, isAnalyticsLocked]);


  const fetchUser = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setUser(response.data);
    } catch (error) {
      toast.error(t("dashboard.fetchUserFailed"));
    } finally {
      setUserLoaded(true);
    }
  };

  const fetchDescriptions = async () => {
    try {
      const response = await axios.get(`${API}/descriptions`);
      setDescriptions(response.data);
    } catch (error) {
      toast.error(t("dashboard.fetchDescriptionsFailed"));
    } finally {
      setDescriptionsLoaded(true);
    }
  };

  const fetchTagHistory = async () => {
    try {
      const response = await axios.get(`${API}/tags/history`);
      setTagHistory(response.data);
    } catch (error) {
      console.error("Failed to fetch tag history", error);
    } finally {
      setTagHistoryLoaded(true);
    }
  };

  const upsertTagHistoryItem = (item) => {
    setTagHistory((prev) => {
      const filtered = prev.filter((entry) => entry.id !== item.id);
      return [item, ...filtered].slice(0, TAG_HISTORY_LIMIT);
    });
  };

  const persistTagHistoryEdit = async ({ tagId, nextTags, removedTags = [] }) => {
    if (!tagId) {
      setGeneratedTags(nextTags);
      setGeneratedTagScores((prev) => {
        const next = {};
        nextTags.forEach((tag) => {
          const existing = prev[normalizeTagKey(tag)];
          if (existing) {
            next[normalizeTagKey(tag)] = existing;
          }
        });
        return next;
      });
      return;
    }

    const response = await axios.patch(`${API}/tags/history/${tagId}`, {
      tags: nextTags,
      excluded_tags: removedTags,
    });
    setGeneratedTags(response.data?.tags || nextTags);
    setGeneratedTagScores(buildTagScoreMap(response.data?.scored_tags || []));
    upsertTagHistoryItem(response.data);
  };

  const checkYouTubeConnection = async () => {
    try {
      const response = await axios.get(`${API}/youtube/status`);
      setYoutubeConnected(response.data.connected);
      setYoutubeEmail(response.data.email || "");
      setYoutubeProfilePicture(response.data.profile_picture || "");
      setYoutubeName(response.data.name || "");
    } catch (error) {
      console.error("Failed to check YouTube connection", error);
    }
  };

  const fetchSubscriptionStatus = async () => {
    try {
      const response = await axios.get(`${API}/subscription/status`);
      console.log("📊 Subscription Status Updated:", response.data);
      setSubscriptionStatus(response.data);
    } catch (error) {
      console.error("Failed to fetch subscription status", error);
    }
  };

  const syncSubscriptionStatus = async ({ silent = false } = {}) => {
    setSyncingSubscription(true);
    try {
      const response = await axios.post(`${API}/subscription/sync`);
      setSubscriptionStatus(response.data);
      if (!silent) {
        toast.success(
          response.data?.reward_plus
            ? t("dashboard.rewardPlusSynced", { date: formatRewardEnd(response.data.reward_ends_at) })
            : response.data?.is_subscribed
              ? t("dashboard.subscriptionRefreshed")
              : t("dashboard.noPaidSubscription"),
        );
      }
      return response.data;
    } catch (error) {
      const detail = error?.response?.data?.detail;
      if (!silent) {
        toast.error(typeof detail === "string" ? detail : t("dashboard.refreshBillingFailed"));
      }
      throw error;
    } finally {
      setSyncingSubscription(false);
    }
  };

  const handleUpgrade = async (plan = "plus", trial = false) => {
    track("upgrade_clicked", { plan, trial: Boolean(trial) });
    setUpgradingSubscription(true);
    try {
      const response = await axios.post(`${API}/subscription/create-checkout`, {
        success_url: `${window.location.origin}/dashboard?upgraded=true`,
        cancel_url: `${window.location.origin}/dashboard`,
        plan,
        trial,
      });

      // Already subscribed: the server switched the plan in place, no checkout page.
      if (response.data?.switched) {
        await syncSubscriptionStatus({ silent: true });
        toast.success(t("dashboard.switchedPlan", { plan: plan === "plus" ? "Plus" : "Pro" }));
        setShowUpgradeModal(false);
        setUpgradingSubscription(false);
        return;
      }
      // Redirect to Stripe checkout
      window.location.href = response.data.checkout_url;
    } catch (error) {
      const detail = error?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : detail?.message || t("dashboard.checkoutFailed"));
      setUpgradingSubscription(false);
    }
  };

  const handleLogout = () => {
    clearAuthToken();
    resetAnalytics();
    setIsAuthenticated(false);
    toast.success(t("dashboard.loggedOut"));
  };

  const pollBackgroundJobUntilDone = async (jobId, { intervalMs = 2500, maxAttempts = 480 } = {}) => {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const response = await axios.get(`${API}/jobs/${jobId}`);
      const job = response?.data?.job;
      if (!job) {
        throw new Error(t("dashboard.jobMissing"));
      }
      if (job.status === "succeeded") {
        return job.result;
      }
      if (job.status === "failed") {
        throw new Error(job.error || t("dashboard.jobFailed"));
      }
      await new Promise((resolve) => window.setTimeout(resolve, intervalMs));
    }
    throw new Error(t("dashboard.jobTimedOut"));
  };

  const getApiErrorMessage = (error, fallback) => {
    const detail = error?.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (detail?.message) return detail.message;
    return error?.message || fallback;
  };

  const handleAnalyzeChannel = async () => {
    setLoadingAnalytics(true);
    setProgressActive(true);
    setProgressMessage(t("dashboard.progressAnalyze"));
    setProgressDuration(45000);
    try {
      const response = await axios.post(`${API}/youtube/analytics`);
      if (response?.data?.result) {
        setAnalyticsData(normalizeAnalyticsData(response.data.result));
        toast.success(response?.data?.cached ? t("dashboard.analysisLoaded") : t("dashboard.analysisComplete"));
        await fetchSubscriptionStatus();
        return;
      }
      const jobId = response?.data?.job?.id;
      if (!jobId) {
        throw new Error(t("dashboard.jobMissing"));
      }
      const result = await pollBackgroundJobUntilDone(jobId, { intervalMs: 3000 });
      setAnalyticsData(normalizeAnalyticsData(result));
      toast.success(t("dashboard.analysisComplete"));

      // Refresh credits after analysis
      await fetchSubscriptionStatus();
    } catch (error) {
      if (error.response?.status === 402) {
      track("paywall_shown", { feature: "channel_analytics" });
      toast.error(paywallMessage(error, t("dashboard.analyticsLimit")));
      setShowUpgradeModal(true);
      } else if (error.response?.status === 400) {
        const detail = error.response?.data?.detail;
        const message = typeof detail === "string" ? detail : (detail?.message || t("dashboard.connectYoutubeFirst"));
        if (detail?.code === "youtube_stats_permission") {
          // One more Google permission (read the channel), asked for on its own screen.
          toast.error(message, { duration: 12000, action: { label: "Allow", onClick: () => connectYouTube({ stats: true }) } });
        } else {
          toast.error(message);
        }
      } else if (error.response?.status === 401) {
        toast.error(t("dashboard.youtubeAuthExpired"));
      } else {
        console.error("Analytics error:", error);
        toast.error(getApiErrorMessage(error, t("dashboard.analyzeFailed")));
      }

      // Still refresh credits on error to show updated count
      await fetchSubscriptionStatus();
    } finally {
      setLoadingAnalytics(false);
      setProgressActive(false);
    }
  };

  const handleGenerateTags = async (e) => {
    e.preventDefault();
    if (!tagQuery.trim()) {
      toast.error(t("dashboard.enterQuery"));
      return;
    }

    // Parse custom tags
    const customTagsArray = customTags
      .split(',')
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0);

    // Create abort controller for cancellation
    const controller = new AbortController();
    setTagGenerationController(controller);

    setLoadingTags(true);
    setTagDebug(null);
    setShowTagDebug(false);
    setProgressActive(true);
    setProgressMessage(t("dashboard.progressTags"));
    setProgressDuration(45000); // 45 seconds for tag generation
    track("tag_run_started", { query_length: tagQuery.trim().length, custom_tag_count: customTagsArray.length });

    try {
      const response = await axios.post(
        `${API}/tags/generate`,
          {
            query: tagQuery,
            custom_tags: customTagsArray,
            llm_provider: DEFAULT_TAG_PROVIDER
          },
        { signal: controller.signal }
      );
      const queuedJobId = response?.data?.job?.id;
      const resultPayload = queuedJobId ? await pollBackgroundJobUntilDone(queuedJobId, { intervalMs: 2500, maxAttempts: 480 }) : response.data;
      setGeneratedTags(resultPayload.tags);
      setGeneratedTagScores(buildTagScoreMap(resultPayload?.scored_tags || []));
      setActiveTagHistoryId(resultPayload.id);
      setSelectedTagHistoryIds([resultPayload.id]);
      setFreshTagRunId(resultPayload.id);
      setTagDebug(canViewTagDebug ? resultPayload?.debug || null : null);
      upsertTagHistoryItem(resultPayload);
      const minScore = resultPayload?.debug?.source_counts?.min_publish_score
        ?? resultPayload?.debug?.tag_metrics?.effective_min_score
        ?? 58;
      toast.success(t("dashboard.tagsGenerated", { count: resultPayload.tags.length, min: minScore }));
      track("tag_run_completed", { tag_count: resultPayload.tags.length });
      trackOnce("smb_first_tag_run", "first_tag_run", { tag_count: resultPayload.tags.length });

      // Refresh credits after a short delay to ensure backend has updated
      setTimeout(() => {
        fetchSubscriptionStatus();
      }, 500);

    } catch (error) {
      // Check if cancelled
      if (axios.isCancel(error)) {
        toast.info(t("dashboard.tagGenCancelled"));
        return;
      }

      // Handle credit limit
      if (error.response?.status === 402) {
        track("paywall_shown", { feature: "tag_generation" });
        setShowUpgradeModal(true);
        toast.error(paywallMessage(error, freeGenerationsUsed()));
      } else {
        toast.error(getApiErrorMessage(error, t("dashboard.generateTagsFailed")));
      }

      // Refresh credits even on error
      setTimeout(() => {
        fetchSubscriptionStatus();
      }, 500);
    } finally {
      setLoadingTags(false);
      setProgressActive(false);
      setTagGenerationController(null);
    }
  };

  const handleCancelTagGeneration = () => {
    if (tagGenerationController) {
      tagGenerationController.abort();
      setLoadingTags(false);
      setProgressActive(false);
      setTagGenerationController(null);
    }
  };

  const toggleDescriptionExpand = (descId) => {
    setExpandedDescriptions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(descId)) {
        newSet.delete(descId);
      } else {
        newSet.add(descId);
      }
      return newSet;
    });
  };

  const copyTags = () => {
    const text = generatedTags.join(", ");

    // Fallback copy method for when Clipboard API is blocked
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    document.body.appendChild(textArea);
    textArea.select();

    try {
      document.execCommand('copy');
      toast.success(t("dashboard.tagsCopied"));
    } catch (err) {
      toast.error(t("dashboard.copyTagsFailed"));
    }

    document.body.removeChild(textArea);
  };

  const handleAddMoreTags = async () => {
    if (!additionalTags.trim()) {
      toast.error(t("dashboard.enterTagsToAdd"));
      return;
    }

    // Parse additional tags
    const newTags = additionalTags
      .split(',')
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0);

    // Combine with existing tags
    const combinedTags = [...generatedTags, ...newTags];

    // Remove duplicates
    const seen = new Set();
    const uniqueTags = [];
    for (const tag of combinedTags) {
      const tagLower = tag.toLowerCase();
      if (!seen.has(tagLower)) {
        seen.add(tagLower);
        uniqueTags.push(tag);
      }
    }

    // Check limit
    if (uniqueTags.length > TAG_LIMIT) {
      const excess = uniqueTags.length - TAG_LIMIT;
      toast.error(t("dashboard.tagLimitExceeded", { limit: TAG_LIMIT, excess }));
      return;
    }

    const nextScoreState = (() => {
      const next = {};
      uniqueTags.forEach((tag) => {
        const existing = generatedTagScores[normalizeTagKey(tag)];
        if (existing) {
          next[normalizeTagKey(tag)] = existing;
        }
      });
      newTags.forEach((tag) => {
        const key = normalizeTagKey(tag);
        if (!next[key]) {
          next[key] = {
            tag,
            score: 52,
            reason: t("dashboard.manualTagReason"),
            source: "manual",
          };
        }
      });
      return next;
    })();

    setGeneratedTags(uniqueTags);
    setGeneratedTagScores(nextScoreState);
    if (activeTagHistoryId) {
      try {
        const response = await axios.patch(`${API}/tags/history/${activeTagHistoryId}`, {
          tags: uniqueTags,
          added_tags: newTags,
        });
        setGeneratedTags(response.data?.tags || uniqueTags);
        setGeneratedTagScores(buildTagScoreMap(response.data?.scored_tags || []));
        upsertTagHistoryItem(response.data);
      } catch (error) {
        toast.error(t("dashboard.tagFeedbackSaveFailed"));
      }
    }
    setTagDebug(null);
    setShowTagDebug(false);
    setAdditionalTags(""); // Clear input
    toast.success(t("dashboard.tagsAdded", { count: newTags.length, total: uniqueTags.length, limit: TAG_LIMIT }));
  };

  const fetchTagDebug = async (tagId) => {
    if (!tagId || !canViewTagDebug) {
      setTagDebug(null);
      setShowTagDebug(false);
      return;
    }
    try {
      const response = await axios.get(`${API}/tags/debug/${tagId}`);
      setTagDebug(response.data?.debug || null);
      setShowTagDebug(false);
    } catch (error) {
      setTagDebug(null);
      setShowTagDebug(false);
    }
  };

  const handleTagHistoryTileClick = (item) => {
    const alreadySelected = selectedTagHistoryIds.includes(item.id);
    const nextSelected = alreadySelected
      ? selectedTagHistoryIds.filter((itemId) => itemId !== item.id)
      : [...selectedTagHistoryIds, item.id];

    setSelectedTagHistoryIds(nextSelected);

    const nextActiveId = alreadySelected
      ? (nextSelected[nextSelected.length - 1] || null)
      : item.id;

    setActiveTagHistoryId(nextActiveId);

    if (nextActiveId) {
      const nextActiveItem =
        nextActiveId === item.id ? item : tagHistory.find((entry) => entry.id === nextActiveId);
      if (nextActiveItem) {
        setGeneratedTags(nextActiveItem.tags || []);
        setGeneratedTagScores(buildTagScoreMap(nextActiveItem?.scored_tags || []));
        setTagQuery(nextActiveItem.query || "");
        fetchTagDebug(nextActiveItem.id);
        toast.success(t("dashboard.tagsLoaded"));
      }
    } else {
      setGeneratedTags([]);
      setGeneratedTagScores({});
      setTagQuery("");
      setTagDebug(null);
      setShowTagDebug(false);
    }
  };

  const handleJoinSelectedTagHistory = async () => {
    const selectedItems = tagHistory.filter((item) => selectedTagHistoryIds.includes(item.id));
    if (selectedItems.length < 2) {
      toast.error(t("dashboard.selectTwoToJoin"));
      return;
    }

    const joinLabel = selectedItems
      .map((item) => formatTagHistoryLabel(item.query))
      .filter(Boolean)
      .join(" x ");

    setJoiningTagsLoading(true);
    setJoiningTagsProgress(8);
    if (joinProgressIntervalRef.current) {
      clearInterval(joinProgressIntervalRef.current);
    }
    joinProgressIntervalRef.current = setInterval(() => {
      setJoiningTagsProgress((prev) => (prev >= 92 ? 92 : prev + 6));
    }, 280);

    try {
      const candidateTags = selectedItems.flatMap((item) => item.tags || []);
      const joinResponse = await axios.post(`${API}/tags/join-ai`, {
        queries: selectedItems.map((item) => item.query || formatTagHistoryLabel(item.query || "")),
        candidate_tags: candidateTags,
        max_tags: 70,
        llm_provider: DEFAULT_TAG_PROVIDER
      });
      const queuedJobId = joinResponse?.data?.job?.id;
      const joinPayload = queuedJobId ? await pollBackgroundJobUntilDone(queuedJobId, { intervalMs: 2500, maxAttempts: 480 }) : joinResponse.data;
      const optimizedTags = Array.isArray(joinPayload?.tags) ? joinPayload.tags : [];
      if (!optimizedTags.length) {
        toast.error(t("dashboard.joinNoTags"));
        return;
      }

      setGeneratedTags(optimizedTags);
      setGeneratedTagScores(buildTagScoreMap(joinPayload?.scored_tags || []));
      setTagDebug(null);
      setShowTagDebug(false);
      setTagQuery(joinLabel || "Joined Tags");
      setSelectedTagHistoryIds([]);
      setActiveTagHistoryId(null);

      const saveResponse = await axios.post(`${API}/tags/history`, {
        query: joinLabel || "Joined Tags",
        tags: optimizedTags
      });
      upsertTagHistoryItem(saveResponse.data);
      setActiveTagHistoryId(saveResponse.data.id);
      setFreshTagRunId(saveResponse.data.id);
      setGeneratedTagScores(buildTagScoreMap(saveResponse.data?.scored_tags || []));
      setJoiningTagsProgress(100);
      toast.success(t("dashboard.joinDone", { count: selectedItems.length, tags: optimizedTags.length }));
    } catch (error) {
      if (error.response?.status === 402) {
        track("paywall_shown", { feature: "tag_join" });
        setShowUpgradeModal(true);
        toast.error(paywallMessage(error, freeGenerationsUsed()));
      } else {
        toast.error(getApiErrorMessage(error, t("dashboard.joinFailed")));
      }
    } finally {
      if (joinProgressIntervalRef.current) {
        clearInterval(joinProgressIntervalRef.current);
        joinProgressIntervalRef.current = null;
      }
      setJoiningTagsLoading(false);
      setTimeout(() => setJoiningTagsProgress(0), 500);
    }
  };

  const handleClearTagSelection = () => {
    setSelectedTagHistoryIds([]);
    setActiveTagHistoryId(null);
    setGeneratedTags([]);
    setGeneratedTagScores({});
    setTagQuery("");
    setTagDebug(null);
    setShowTagDebug(false);
  };

  const handleDeleteTagHistoryItem = async (itemId) => {
    try {
      await axios.delete(`${API}/tags/history/${itemId}`);
      const updatedHistory = tagHistory.filter((entry) => entry.id !== itemId);
      setTagHistory(updatedHistory);
      setSelectedTagHistoryIds((prev) => {
        const nextSelected = prev.filter((entryId) => entryId !== itemId);
        if (activeTagHistoryId === itemId) {
          const nextActiveId = nextSelected[nextSelected.length - 1] || null;
          if (nextActiveId) {
            const nextActiveItem = updatedHistory.find((entry) => entry.id === nextActiveId);
            if (nextActiveItem) {
              setActiveTagHistoryId(nextActiveId);
              setGeneratedTags(nextActiveItem.tags || []);
              setGeneratedTagScores(buildTagScoreMap(nextActiveItem?.scored_tags || []));
              setTagQuery(nextActiveItem.query || "");
              fetchTagDebug(nextActiveId);
            }
          } else {
            setActiveTagHistoryId(null);
            setGeneratedTags([]);
            setGeneratedTagScores({});
            setTagQuery("");
            setTagDebug(null);
            setShowTagDebug(false);
          }
        }
        return nextSelected;
      });
      toast.success(t("dashboard.generationDeleted"));
    } catch (error) {
      toast.error(t("dashboard.deleteFailed"));
    }
  };

  const handleRateTagQuality = async (rating) => {
    if (!activeTagHistoryId || ratingTags) return;
    setRatingTags(true);
    try {
      const response = await axios.post(`${API}/tags/history/${activeTagHistoryId}/quality`, { rating });
      upsertTagHistoryItem(response.data);
      track("tag_quality_rated", { rating });
      toast.success(t("workflow.tagQualityThanks"));
    } catch (error) {
      toast.error(error?.response?.data?.detail || t("workflow.tagQualityFailed"));
    } finally {
      setRatingTags(false);
    }
  };

  const handleRemoveGeneratedTag = async (tagIndex) => {
    const removedTag = generatedTags[tagIndex];
    const nextTags = generatedTags.filter((_, i) => i !== tagIndex);
    try {
      await persistTagHistoryEdit({
        tagId: activeTagHistoryId,
        nextTags,
        removedTags: removedTag ? [removedTag] : [],
      });
      setTagDebug(null);
      setShowTagDebug(false);
      toast.success(t("dashboard.tagRemoved"));
    } catch (error) {
      toast.error(t("dashboard.tagRemoveFailed"));
    }
  };

  const copyDescription = (content) => {
    // Fallback copy method for when Clipboard API is blocked
    const fallbackCopy = () => {
      const textarea = document.createElement('textarea');
      textarea.value = content;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        toast.success(t("dashboard.descriptionCopied"));
      } catch (err) {
        toast.error(t("dashboard.copyDescriptionFailed"));
      }
      document.body.removeChild(textarea);
    };

    // Try modern API first, fallback if blocked
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(content)
        .then(() => toast.success(t("dashboard.descriptionCopied")))
        .catch(() => fallbackCopy());
    } else {
      fallbackCopy();
    }
  };

  const handleSaveDescription = async () => {
    if (!newDescription.title.trim() || !newDescription.content.trim()) {
      toast.error(t("dashboard.fillTitleContent"));
      return;
    }

    setLoadingDescriptions(true);
    try {
      await axios.post(`${API}/descriptions`, newDescription);
      toast.success(t("dashboard.descriptionSaved"));
      setNewDescription({ title: "", content: "" });
      fetchDescriptions();
    } catch (error) {
      toast.error(t("dashboard.saveDescriptionFailed"));
    } finally {
      setLoadingDescriptions(false);
    }
  };

  const handleApplyDescriptionTemplate = (template) => {
    setNewDescription((prev) => ({
      ...prev,
      content: template.content,
    }));
    toast.success(t("dashboard.templateLoaded", { name: template.name }));
  };

  const handleDeleteDescription = async (id) => {
    // Confirmation dialog
    const confirmed = window.confirm(t("dashboard.confirmDeleteDescription"));

    if (!confirmed) {
      return; // User cancelled, don't delete
    }

    try {
      await axios.delete(`${API}/descriptions/${id}`);
      toast.success(t("dashboard.descriptionDeleted"));
      fetchDescriptions();
    } catch (error) {
      toast.error(t("dashboard.deleteDescriptionFailed"));
    }
  };

  const handleUpdateDescription = async () => {
    if (!editingDesc) return;

    try {
      await axios.put(`${API}/descriptions/${editingDesc.id}`, {
        title: editingDesc.title,
        content: editingDesc.content
      });
      toast.success(t("dashboard.descriptionUpdated"));
      setEditingDesc(null);
      fetchDescriptions();
    } catch (error) {
      toast.error(t("dashboard.updateDescriptionFailed"));
    }
  };

  const connectYouTube = async ({ stats = false } = {}) => {
    try {
      // stats asks Google for read access to the channel, when channel analysis first needs it.
      const response = await axios.get(`${API}/youtube/auth-url`, stats === true ? { params: { stats: true } } : undefined);
      window.location.href = response.data.auth_url;
    } catch (error) {
      if (error.response?.status === 400) {
        toast.error(t("dashboard.oauthNotConfigured"));
      } else {
        toast.error(t("dashboard.connectYoutubeFailed"));
      }
    }
  };

  const disconnectYouTube = async () => {
    try {
      await axios.delete(`${API}/youtube/disconnect`);
      setYoutubeConnected(false);
      setYoutubeEmail("");
      toast.success(t("dashboard.youtubeDisconnected"));
    } catch (error) {
      toast.error(t("dashboard.disconnectYoutubeFailed"));
    }
  };

  const handleManageSubscriptionPortal = async () => {
    try {
      const response = await axios.post(`${API}/subscription/portal`);
      window.location.href = response.data.url;
    } catch (error) {
      toast.error(t("dashboard.billingPortalFailed"));
    }
  };

  const openSettingsView = () => {
    if (activeTab !== "settings") {
      setPreviousUtilityTab(activeTab || "workflow");
    }
    setActiveTab("settings");
  };


  const pageTitles = {
    workflow: { title: t("dashboard.titleDrop"), crumb: t("dashboard.crumbDrop") },
    analytics: { title: t("dashboard.titleAnalytics"), crumb: t("dashboard.crumbAnalytics") },
    settings: { title: t("dashboard.titleSettings"), crumb: t("dashboard.crumbSettings") },
  };
  const currentPage = pageTitles[activeTab] || pageTitles.workflow;

  const handleShellSelect = (id) => {
    if (id === "spotlight") {
      navigate("/spotlight");
      return;
    }
    if (id === "settings") {
      openSettingsView();
      return;
    }
    if (id === "analytics" && isAnalyticsLocked) {
      setShowUpgradeModal(true);
      return;
    }
    setActiveTab(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const creditsPanel = subscriptionStatus ? (
    <SubscriptionBanner
      creditsRemaining={subscriptionStatus.daily_credits_remaining}
      uploadCreditsRemaining={subscriptionStatus.upload_credits_remaining}
      creditsTotal={subscriptionStatus.daily_credits_total}
      uploadsTotal={subscriptionStatus.upload_credits_total}
      plan={subscriptionStatus.plan}
      counter={subscriptionStatus.counter}
      resetsAt={subscriptionStatus.resets_at}
      isSubscribed={subscriptionStatus.is_subscribed}
      rewardPlus={Boolean(subscriptionStatus.reward_plus)}
      onUpgrade={() => setShowUpgradeModal(true)}
      API={API}
      showManageButton={false}
    />
  ) : null;

  return (
    <div className="min-h-screen dashboard-parallax-bg" data-testid="dashboard">
      <AppShell
        active={activeTab}
        onSelect={handleShellSelect}
        title={currentPage.title}
        crumb={currentPage.crumb}
        username={user?.username}
        planLabel={planLabelFor(subscriptionStatus)}
        analyticsLocked={isAnalyticsLocked}
        isAdmin={isAdmin}
        onAdmin={(path) => navigate(path)}
        onLogout={handleLogout}
        credits={creditsPanel}
        onTour={startTour}
      >
        {/* Credits sit in the sidebar on desktop; phones see them here. */}
        {creditsPanel ? <div className="smb-ph-only" data-tour="credits">{creditsPanel}</div> : null}

        {!youtubeConnected && (
          <div className="smb-notice">
            <Youtube className="smb-ico" aria-hidden="true" />
            <p>{t("dashboard.connectNotice")}</p>
            <Button onClick={connectYouTube} className="smb-btn smb-btn--sec smb-btn--sm">
              {t("dashboard.connect")}
            </Button>
          </div>
        )}

        <RewardPlusNotice status={subscriptionStatus} onPlans={() => setShowUpgradeModal(true)} />

        <ProgressBar
          isActive={progressActive}
          message={progressMessage}
          duration={progressDuration}
          onCancel={
            loadingTags ? handleCancelTagGeneration :
            null
          }
        />

        <Tabs value={activeTab} onValueChange={handleDashboardTabChange} className="smb-tabs-root">
          {canShowAds && activeTab !== "workflow" && (
            <AdBanner
              isSubscribed={subscriptionStatus.is_subscribed}
              style={{ marginBottom: "12px" }}
            />
          )}

          <TabsContent value="workflow" className="space-y-4 sm:space-y-6 dashboard-section ucr-create">
            {stylePlan ? <StylePlanCard plan={stylePlan} onChange={setStylePlan} /> : null}
            <PublishWorkflow
              subscriptionStatus={subscriptionStatus}
              youtubeConnected={youtubeConnected}
              youtubeProfilePicture={youtubeProfilePicture}
              youtubeName={youtubeName}
              youtubeEmail={youtubeEmail}
              onConnectYouTube={connectYouTube}
              onDisconnectYouTube={disconnectYouTube}
              onOpenAnalytics={() => {
                if (!hasPaidAnalyticsAccess) {
                  setShowUpgradeModal(true);
                  return;
                }
                setActiveTab("analytics");
              }}
              onOpenUpgrade={() => setShowUpgradeModal(true)}
              hasPaidAnalyticsAccess={hasPaidAnalyticsAccess}
              tagsSectionProps={{
                tagHistory,
                selectedTagHistoryIds,
                joiningTagsLoading,
                joiningTagsProgress,
                handleJoinSelectedTagHistory,
                handleClearTagSelection,
                formatTagHistoryLabel,
                activeTagHistoryId,
                handleTagHistoryTileClick,
                handleDeleteTagHistoryItem,
                generatedTags,
                loadingTags,
                handleGenerateTags,
                copyTags,
                generatedTagScores,
                normalizeTagKey,
                handleRemoveGeneratedTag,
                additionalTags,
                setAdditionalTags,
                tagLimit: TAG_LIMIT,
                handleAddMoreTags,
                canViewTagDebug,
                tagDebug,
                showTagDebug,
                setShowTagDebug,
                tagQuery,
                setTagQuery,
                tagSuggestions: <TrendingArtistsBox onPick={setTagQuery} limit={6} />,
                minPublishScore:
                  tagDebug?.source_counts?.min_publish_score
                  ?? tagDebug?.tag_metrics?.effective_min_score
                  ?? 58,
                qualityRating: tagHistory.find((entry) => entry.id === activeTagHistoryId)?.quality_rating || null,
                ratingTags,
                handleRateTagQuality,
                freshTagRunId,
                onFreshTagRunSeen: () => setFreshTagRunId(null),
              }}
              descriptionsSectionProps={{
                descriptions,
                newDescription,
                visibleDescriptionTemplates,
                descriptionTemplates,
                showAllDescriptionTemplates,
                setShowAllDescriptionTemplates,
                handleApplyDescriptionTemplate,
                setNewDescription,
                handleSaveDescription,
                loadingDescriptions,
                expandedDescriptions,
                editingDesc,
                setEditingDesc,
                handleUpdateDescription,
                handleDeleteDescription,
                copyDescription,
                toggleDescriptionExpand,
              }}
              uploadStudioProps={{
                user,
                analyticsData,
                subscriptionStatus,
                youtubeConnected,
                youtubeProfilePicture,
                youtubeName,
                youtubeEmail,
                descriptions,
                tagHistory,
                API,
                onTagRunAdded: upsertTagHistoryItem,
                onUpgrade: () => setShowUpgradeModal(true),
                onDisconnectYouTube: disconnectYouTube,
                onConnectYouTube: connectYouTube,
              }}
            />
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="dashboard-section">
            <div className="smb-grid2">
              <CreditsCard subscription={subscriptionStatus} onPlans={() => setShowUpgradeModal(true)} />
              <VerificationCard onOpenSpotlight={() => navigate("/spotlight")} />
              <StylePlanSection />
              <section className="smb-card u-edge u-edge--glow">
                <div className="smb-card-head">
                  <h2 className="smb-card-title">{t("settings.plan")}</h2>
                  <span className="smb-badge">{planLabelFor(subscriptionStatus) || "Free"}</span>
                </div>
                <p className="smb-t2">
                  {subscriptionStatus?.reward_plus
                    ? t("settings.planRewardPlus", { plan: subscriptionStatus.reward_plan === "max" ? "Pro" : "Plus", date: formatRewardEnd(subscriptionStatus.reward_ends_at) })
                    : subscriptionStatus?.is_subscribed
                    ? subscriptionStatus?.trial
                      ? t("settings.planTrial")
                      : t("settings.planPaid")
                    : t("settings.planFree")}
                </p>
                {subscriptionStatus?.is_subscribed && !subscriptionStatus?.reward_plus ? (
                  <Button onClick={handleManageSubscriptionPortal} className="smb-btn smb-btn--sec smb-btn--full">
                    {t("settings.manageBilling")}
                  </Button>
                ) : (
                  <div className="smb-row-2">
                    <Button onClick={() => setShowUpgradeModal(true)} className="smb-btn smb-btn--pri">
                      {t("settings.seePlans")}
                    </Button>
                    <Button onClick={() => syncSubscriptionStatus()} className="smb-btn smb-btn--sec" disabled={syncingSubscription}>
                      {syncingSubscription ? t("settings.refreshing") : t("settings.refreshBilling")}
                    </Button>
                  </div>
                )}
              </section>

              <section className="smb-card">
                <div className="smb-card-head">
                  <h2 className="smb-card-title">{t("settings.googleAccount")}</h2>
                  {youtubeConnected ? (
                    <span className="smb-pill smb-pill--ok"><span className="smb-pill-dot" />{t("settings.connected")}</span>
                  ) : (
                    <span className="smb-pill smb-pill--warn">{t("settings.notConnected")}</span>
                  )}
                </div>
                <p className="smb-t2">
                  {youtubeConnected
                    ? t("settings.googleUsedFor", { name: youtubeName || youtubeEmail || t("settings.yourGoogleAccount") })
                    : t("settings.connectGoogleHint")}
                </p>
                {youtubeConnected ? (
                  <Button onClick={disconnectYouTube} className="smb-btn smb-btn--sec smb-btn--full">
                    {t("settings.disconnect")}
                  </Button>
                ) : (
                  <Button onClick={connectYouTube} className="smb-btn smb-btn--pri smb-btn--full">
                    <Youtube className="h-4 w-4 mr-2" />
                    {t("settings.connectGoogle")}
                  </Button>
                )}
              </section>

              <AccountEmailCard user={user} onSaved={(email) => setUser((prev) => (prev ? { ...prev, email } : prev))} />
              <EmailPreferencesCard
                user={user}
                onSaved={(emailOptIn, emailOptInAt) => setUser((prev) => (prev ? { ...prev, email_opt_in: emailOptIn, email_opt_in_at: emailOptInAt } : prev))}
              />

              <section className="smb-card smb-span-2" data-testid="tour-settings-card">
                <div className="smb-card-head">
                  <h2 className="smb-card-title">{t("settings.tour")}</h2>
                  <span className="smb-mono smb-t3">{t("settings.tourLength")}</span>
                </div>
                <div className="smb-tour-cta">
                  <p className="smb-t2">{t("settings.tourBody")}</p>
                  <Button onClick={startTour} className="smb-btn smb-btn--sec" data-testid="take-tour-settings">
                    {t("settings.takeTour")}
                  </Button>
                </div>
              </section>

              <section className="smb-card smb-span-2">
                <div className="smb-card-head">
                  <h2 className="smb-card-title">{t("settings.theme")}</h2>
                  <span className="smb-mono smb-t3">{t("settings.themeHint")}</span>
                </div>
                <ThemePicker />
              </section>

              <section className="smb-card smb-span-2" data-testid="language-settings-card">
                <div className="smb-card-head">
                  <h2 className="smb-card-title">{t("common.language")}</h2>
                </div>
                <LanguagePicker />
              </section>

              <FeedbackCard />
              <SupportCard subscription={subscriptionStatus} onFounding={() => handleUpgrade("founding", false)} />
              <AccountLinksCard onNavigate={(path) => navigate(path)} onLogout={handleLogout} />
              <DeleteAccountCard user={user} subscription={subscriptionStatus} onDeleted={() => { clearAuthToken(); resetAnalytics(); setIsAuthenticated(false); }} />
            </div>
          </TabsContent>

          {/* YouTube Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6 dashboard-section">
            <Card className="dashboard-card usx-an-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  {t("dashboard.analyticsTitle")}
                </CardTitle>
                <CardDescription>
                  {hasPaidAnalyticsAccess
                    ? t("dashboard.analyticsDescPro")
                    : t("dashboard.analyticsDescLocked")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {!hasPaidAnalyticsAccess && (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      {t("dashboard.analyticsProAlert")}
                    </AlertDescription>
                  </Alert>
                )}
                <div>
                  {!youtubeConnected ? (
                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        {t("dashboard.connectToAnalyze")}
                      </AlertDescription>
                    </Alert>
                  ) : hasPaidAnalyticsAccess ? (
                    <Button
                      onClick={handleAnalyzeChannel}
                      disabled={loadingAnalytics}
                      className="w-full btn-modern"
                    >
                      <Sparkles className="mr-2 h-5 w-5" />
                      {loadingAnalytics ? t("dashboard.analyzing") : t("dashboard.analyzeChannel")}
                    </Button>
                  ) : (
                    <Button
                      onClick={() => setShowUpgradeModal(true)}
                      className="w-full btn-modern"
                    >
                      <Sparkles className="mr-2 h-5 w-5" />
                      {t("dashboard.getProAnalytics")}
                    </Button>
                  )}

                  {analyticsData && <ChannelReport data={analyticsData} />}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </AppShell>

      <ProducerNameStep open={Boolean(user?.needs_producer_name)} suggestedName={user?.username} onDone={(u) => setUser(u)} />

      <ProductTour open={tourOpen} onStep={handleTourStep} onClose={handleTourClose} />
      {user?.id && <LaunchWeekFeedback key={user.id} API={API} userId={user.id}
        paused={!subscriptionStatus || tourOpen || shouldAutoStartTour(user) || showUpgradeModal || Boolean(user.needs_producer_name) || progressActive} />}

      <UpgradeModal
        open={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        onUpgrade={handleUpgrade}
        loading={upgradingSubscription}
        subscription={subscriptionStatus}
      />
    </div>
  );
};

export default Dashboard;
