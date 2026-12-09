import { File } from 'expo-file-system';

import { api, runJob, type JobProgress } from './client';

// Shapes follow the Pydantic models in backend/server.py and backend/models_spotlight.py.
export type User = {
  id: string;
  username: string;
  is_admin?: boolean;
  email?: string | null;
  created_at?: string | null;
  needs_producer_name?: boolean;
  /** Marketing email consent: true / false, or null when never asked (counts as no). */
  email_opt_in?: boolean | null;
  email_opt_in_at?: string | null;
};
export type TokenResponse = { access_token: string; token_type: string; user: User };

export type SubscriptionStatus = {
  is_subscribed: boolean;
  /** plus = $5/month, max = Pro ($10/month). */
  plan: 'free' | 'plus' | 'max' | 'pro';
  daily_credits_remaining: number;
  daily_credits_total: number;
  upload_credits_remaining: number;
  upload_credits_total: number;
  resets_at?: string | null;
  /** In the free trial: credits are per day until trial_ends_at. */
  trial?: boolean;
  trial_available?: boolean;
  /** "starter" = a free account (AI generations reset daily, Upload Studio videos are one-time), "daily" = the trial, "monthly" = a paid plan, "reward" = free reward Plus (daily). */
  counter?: string;
  trial_ends_at?: string | null;
  /** Copying a pro's style, pro breakdowns, channel analytics and the job queue. */
  pro_access?: boolean;
  founding_member?: boolean;
  founding_spots_left?: number | null;
  plan_version?: number;
  /** Plus from a free reward, not Stripe: there's no billing to manage. Ends at reward_ends_at. */
  reward_plus?: boolean;
  reward_kind?: 'launch_week' | 'streak' | 'beat_battle' | 'admin' | null;
  reward_ends_at?: string | null;
  /** 'plus', or 'max' (Pro) for a gifted Pro week such as the beat battle prize. */
  reward_plan?: 'plus' | 'max' | null;
  /** Days in a row with a tag generation or an upload; streak_goal in a row earns a free Plus day. */
  streak_days?: number;
  streak_goal?: number;
  streak_today?: boolean;
  /** False for paying accounts: show no streak to them. */
  streak_reward_available?: boolean;
};
export type CheckoutPlan = 'plus' | 'max' | 'founding';
export type BillingConfig = {
  plans: { id: 'plus' | 'max'; name: string; price_cents: number; interval: string; generations: number; uploads: number }[];
  trial: { days: number; daily_generations: number; daily_uploads: number };
  founding: { price_cents: number; interval: string; limit: number };
  tip_amounts_cents: number[];
};

export type TagLevel = 'high' | 'medium' | 'low' | 'unknown';
/** The server's score for one tag: demand from YouTube search suggestions, competition from YouTube results. */
export type ScoredTag = {
  tag: string;
  score: number;
  reason?: string;
  /** `record`: how videos uploaded with this tag did against their channels' normal (once enough exist). */
  signals?: { demand: TagLevel; competition: TagLevel; record?: 'proven' | 'weak'; record_videos?: number };
};
/** template_slug is set on runs made from a ready-made template (see applyTagTemplate). */
export type TagRun = { id: string; query: string; tags: string[]; scored_tags?: ScoredTag[]; created_at?: string; template_slug?: string | null };
/** A ready-made tag set for one artist or style, the same researched tags as the website's /type-beat-tags pages. */
export type TagTemplate = { slug: string; name: string; kind: 'artist' | 'style'; researched: boolean; tags: string[] };
export type Description = { id: string; title: string; content: string; is_ai_generated?: boolean };
export type YouTubeStatus = {
  connected: boolean;
  email?: string | null;
  name?: string | null;
  /** Playlists need an extra YouTube permission, asked for only when the producer turns them on. */
  playlists_allowed?: boolean;
  /** false once YouTube refused a custom thumbnail (channel not verified); null until the first try. */
  custom_thumbnails_allowed?: boolean | null;
};
/** Google sign-in link; with playlists it also asks to manage playlists. */
export const youtubeAuthUrl = (playlists = false) =>
  api<{ auth_url: string }>(`/youtube/auth-url${playlists ? '?playlists=true' : ''}`);

export type ChannelVideo = {
  id?: string;
  title?: string;
  views?: number;
  likes?: number;
  comments?: number;
  published_at?: string;
};
/** One AI review per recent upload; index 1 is the newest upload. */
export type VideoReview = { index: number; verdict?: string; reason?: string; fix?: string; better_title?: string };
/** One analytics tip: a short headline, what it means for this channel, and an example. */
export type InsightTip = { point: string; detail?: string; example?: string };

export type ChannelAnalytics = {
  channel_name: string;
  subscriber_count: number;
  total_views: number;
  total_videos: number;
  /** Newest first. */
  recent_videos: ChannelVideo[];
  insights: {
    channel_health_score?: string;
    title_patterns?: { winning?: string; losing?: string };
    video_reviews?: VideoReview[];
    what_works?: string[];
    critical_issues?: string[];
    immediate_actions?: string[];
    /** Each tip with what it means for this channel and an example, keyed by the list name above. */
    explained?: Record<string, InsightTip[] | undefined>;
    [key: string]: unknown;
  };
};

/** A profile's showcase beat: a YouTube video or an uploaded audio file the server streams. */
export type TopBeat = {
  /** link = any other web page (BeatStars, SoundCloud…), opened in the browser. */
  kind: 'youtube' | 'audio' | 'link';
  url: string;
  title?: string;
  thumbnail?: string;
  video_id?: string;
  file_id?: string;
};
export type Producer = {
  user_id: string;
  username: string;
  avatar_url?: string | null;
  banner_url?: string | null;
  bio?: string;
  tags?: string[];
  likes?: number;
  views?: number;
  featured?: boolean;
  role_tag?: string | null;
  top_beat_url?: string | null;
  top_beat?: TopBeat | null;
  social_links?: Record<string, string | null | undefined>;
  verification_status?: string;
  /** Why a request was approved or rejected (shown to you on your own profile). */
  verification_note?: string | null;
  spotlight_tier?: string;
  spotlight_score?: number;
  current_streak?: number;
  /** In-app hearts and follows (separate from YouTube likes). */
  app_likes?: number;
  followers?: number;
};
export type ProducerBeat = { title?: string; url?: string | null; views?: number; likes?: number; published_at?: string; thumbnail?: string | null };
export type ProducerStats = {
  profile: Producer;
  stats: { likes?: number; views?: number; current_streak?: number; longest_streak?: number; total_days_completed?: number };
  top_beats?: ProducerBeat[];
  channel_top_beats?: ProducerBeat[];
  channel?: { connected?: boolean; name?: string | null; performance?: { subscriber_count?: number; total_views?: number; total_videos?: number } };
  member_since?: string;
};
export type Spotlight = {
  featured_producers: Producer[];
  trending_producers: Producer[];
  new_producers: Producer[];
  all_producers?: Producer[];
  /** Admin-made profiles for underground producers, shown first in Spotlight. */
  underground_producers?: UndergroundCard[];
  /** The admin's pick of one producer's YouTube video, shown at the top of Spotlight. */
  beat_of_week?: BeatOfWeek | null;
};
/** Beat of the Week, as backend/services/beat_of_week.py public_view sends it. */
export type BeatOfWeek = {
  id?: string;
  user_id?: string | null;
  username: string;
  avatar_url?: string | null;
  title: string;
  note?: string;
  video_id: string;
  youtube_url: string;
  thumbnail_url?: string;
};
/** A producer profile the admin made before the producer had an account. The real producer can claim it. */
export type UndergroundCard = Producer & {
  underground: true;
  underground_id: string;
  underground_slug: string;
  /** True once the real producer's claim was approved. */
  claimed: boolean;
  samples?: { title: string; url: string }[];
  /** "/underground/<slug>"; the full link is https://sendmybeat.com + share_path. */
  share_path: string;
};
export type UndergroundClaim = { id: string; status: 'pending' | 'approved' | 'rejected'; note: string | null; created_at: string };

export const login = (username: string, password: string) =>
  api<TokenResponse>('/auth/login', { body: { username, password } });
export const register = (username: string, password: string) =>
  api<TokenResponse>('/auth/register', { body: { username, password } });
export const me = () => api<User>('/auth/me');
export type EmailPreferences = { success: boolean; email_opt_in: boolean; email_opt_in_at: string | null };
export const setEmailPreferences = (emailOptIn: boolean) =>
  api<EmailPreferences>('/auth/email-preferences', { method: 'PUT', body: { email_opt_in: emailOptIn } });

export const subscriptionStatus = () => api<SubscriptionStatus>('/subscription/status');
export const syncSubscription = () => api<SubscriptionStatus>('/subscription/sync', { method: 'POST' });
export const registerPushToken = (token: string, platform: string) =>
  api<{ ok: true }>('/notifications/token', { body: { token, platform } });
export const removePushToken = (token: string) => api<{ ok: true }>('/notifications/token', { method: 'DELETE', body: { token } });
export const billingConfig = () => api<Partial<BillingConfig>>('/subscription/config');
export const createCheckout = (body: { plan: CheckoutPlan; trial: boolean; success_url: string; cancel_url: string }) =>
  api<{ checkout_url: string } | { switched: true }>('/subscription/create-checkout', { body });
export const createTip = (body: { amount_cents: number; success_url: string; cancel_url: string }) =>
  api<{ checkout_url: string }>('/support/tip', { body });
export const billingPortal = (returnUrl: string) =>
  api<{ url: string }>(`/subscription/portal?${new URLSearchParams({ return_url: returnUrl }).toString()}`, { method: 'POST' });
export const tagHistory = () => api<TagRun[]>('/tags/history');
/** Every template, researched sets first, with the year already filled into the tags. */
export const tagTemplates = () => api<{ year: number; templates: TagTemplate[] }>('/tags/templates');
// Copies a template into the producer's history so it can be chosen by id like any run.
// The server returns the same run on repeat calls. Not named use*: it isn't a React hook,
// and the React Compiler would treat a use* call inside a press handler as one.
export const applyTagTemplate = (slug: string) =>
  api<TagRun & { template_slug?: string }>(`/tags/templates/${encodeURIComponent(slug)}`, { method: 'POST' });
export const deleteTagRun = (id: string) => api<unknown>(`/tags/history/${id}`, { method: 'DELETE' });
export type TitleIdea = { title: string; keywords: string[]; coverage: number; length: number; score?: number };
/** Video titles built from a run's best keywords (no credit used). */
export const titleIdeas = (runId: string, beatName: string) =>
  api<{ titles: TitleIdea[] }>(`/tags/history/${runId}/titles?beat_name=${encodeURIComponent(beatName)}`);
export type TitleCheck = { id: string; ok: boolean; message: string };
export type TitleScore = { score: number; checks: TitleCheck[] };
/** Scores a title against the chosen tag run: artist first, length, top keyword, beat name (no credit, no YouTube quota). */
export const scoreTitle = (title: string, tagId?: string) =>
  api<TitleScore>('/titles/score', { body: tagId ? { title, tag_id: tagId } : { title } });
// Starts tag generation; returns either the finished run or a job to follow with pollJob.
export const startTagGeneration = (query: string) =>
  api<{ job?: { id: string } } & Partial<TagRun>>('/tags/generate', { body: { query, custom_tags: [] } });

// Removed tags are sent as excluded so future runs for this artist learn from them, like the website.
export const updateTags = (id: string, tags: string[], removed: string[], added: string[]) =>
  api<TagRun>(`/tags/history/${id}`, { method: 'PATCH', body: { tags, excluded_tags: removed, added_tags: added } });
export const descriptions = () => api<Description[]>('/descriptions');
export const youtubeStatus = () => api<YouTubeStatus>('/youtube/status');
export const analyzeChannel = (onProgress?: JobProgress) => runJob<ChannelAnalytics>('/youtube/analytics', {}, 3000, onProgress);
export const spotlight = () => api<Spotlight>('/producers/spotlight');
export const producerStats = (userId: string) => api<ProducerStats>(`/producers/${userId}/stats`);
export type ProducerChannel = {
  connected?: boolean;
  title?: string | null;
  url?: string | null;
  subscribers: number;
  views: number;
  videos: number;
  uploads: ProducerBeat[];
  history: { day: string; subscribers: number; views: number; videos: number }[];
};
/** A producer's public page: share path, rank and their YouTube channel's public numbers. */
export type ProducerPage = { page_path: string; rank?: number | null; youtube?: ProducerChannel | null };
export const producerPage = (handle: string) => api<ProducerPage>(`/producers/page/${encodeURIComponent(handle)}`);
export const underground = () => api<{ producers: UndergroundCard[] }>('/underground');
export const undergroundProfile = (slug: string) => api<{ profile: UndergroundCard }>(`/underground/${encodeURIComponent(slug)}`);
/** Your claim on an Underground profile (signed in), and whether you already own it. */
export const myUndergroundClaim = (slug: string) =>
  api<{ claim: UndergroundClaim | null; owns: boolean }>(`/underground/${encodeURIComponent(slug)}/claim`);
export const claimUnderground = (slug: string, body: { message: string; proof_url?: string }) =>
  api<{ claim: UndergroundClaim }>(`/underground/${encodeURIComponent(slug)}/claim`, { body });
export const myProducer = () => api<Producer>('/producers/me');
export type VerificationRequest = { stage_name?: string; main_platform_url?: string; notable_work?: string; reason: string; pro_id?: string };
export const applyForVerification = (body: VerificationRequest) => api<Producer>('/producers/verification/apply', { body });
export type VerificationApplication = {
  user_id: string;
  username?: string;
  avatar_url?: string | null;
  verification_applied_at?: string;
  verification_application?: Partial<VerificationRequest> & { submitted_at?: string };
  pro_name?: string | null;
  verification_status?: 'pending' | 'approved' | 'rejected';
  verification_note?: string | null;
  verified_at?: string | null;
};
export type FeedbackKind = 'bug' | 'idea';
export type FeedbackStatus = 'new' | 'planned' | 'fixed' | 'closed';
export type FeedbackItem = {
  id: string;
  kind: FeedbackKind;
  message: string;
  status: FeedbackStatus;
  created_at?: string;
  username?: string;
  screen?: string | null;
  app_version?: string | null;
  platform?: string | null;
  device?: string | null;
};
export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = { new: 'Sent', planned: 'Planned', fixed: 'Fixed', closed: 'Closed' };
export const sendFeedback = (body: { kind: FeedbackKind; message: string; screen?: string; app_version?: string; platform?: string; device?: string }) =>
  api<{ ok: true; id: string }>('/feedback', { body });
export const myFeedback = () => api<{ items: FeedbackItem[] }>('/feedback/mine');
export const allFeedback = () => api<{ items: FeedbackItem[] }>('/admin/feedback?status=all');
export const updateFeedback = (id: string, status: FeedbackStatus) =>
  api<{ ok: true }>(`/admin/feedback/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } });

export const pendingVerifications = () => api<{ applications: VerificationApplication[] }>('/producers/verification/pending');
// Every request, waiting or decided. Falls back to the waiting list on a server that doesn't have it yet.
export const allVerifications = () =>
  api<{ applications: VerificationApplication[] }>('/admin/verification?status=all').catch(() => pendingVerifications());
export type AdminInboxSummary = {
  bugs: { new: number; open: number };
  ideas: { new: number; open: number };
  verification: { pending: number };
};
export const adminInboxSummary = () => api<AdminInboxSummary>('/admin/inbox/summary');
export const reviewVerification = (userId: string, action: 'approve' | 'reject', note?: string) =>
  api<Producer>('/producers/verification/review', { body: { user_id: userId, action, note } });
export type ProfileUpdate = { bio?: string; tags?: string[]; social_links?: Record<string, string> };
export const updateMyProducer = (body: ProfileUpdate) => api<Producer>('/producers/me', { method: 'PUT', body });
export const uploadAvatar = (f: PickedFile) => api<{ avatar_url: string }>('/producers/avatar', { body: fileForm(f) });
/** The part of the photo that becomes the banner, as fractions (0..1) of the photo shown upright. */
export type BannerCrop = { x: number; y: number; w: number; h: number };
/** Upload a banner; with a crop the server cuts that part out and saves it at 4:1. */
export function uploadBanner(f: PickedFile, crop?: BannerCrop) {
  const form = fileForm(f);
  if (crop) {
    form.append('crop_x', crop.x.toFixed(6));
    form.append('crop_y', crop.y.toFixed(6));
    form.append('crop_w', crop.w.toFixed(6));
    form.append('crop_h', crop.h.toFixed(6));
  }
  return api<{ banner_url: string }>('/producers/banner', { body: form });
}
export const setTopBeatLink = (url: string, title?: string) =>
  api<{ top_beat: TopBeat }>('/producers/top-beat', { method: 'PUT', body: { url, title } });
export function uploadTopBeatAudio(f: PickedFile, title: string) {
  const form = fileForm(f);
  form.append('title', title);
  return api<{ top_beat: TopBeat }>('/producers/top-beat/audio', { body: form });
}
export const clearTopBeat = () => api<{ top_beat: null }>('/producers/top-beat', { method: 'DELETE' });
export const mySpotlightSocial = () => api<{ liked: string[]; following: string[] }>('/producers/me/social');
export const setLike = (userId: string, on: boolean) =>
  api<{ liked: boolean; app_likes: number }>(`/producers/${userId}/like`, { method: on ? 'POST' : 'DELETE' });
export const setFollow = (userId: string, on: boolean) =>
  api<{ following: boolean; followers: number }>(`/producers/${userId}/follow`, { method: on ? 'POST' : 'DELETE' });

export type BuiltDescription = { content: string; hashtags: string[]; bytes: number; warnings: string[] };
/** A description built from a tag run: keywords, buy link, hashtags (no credit, nothing saved). */
export const buildDescription = (input: { tagId: string; beatName: string; templateId?: string | null }) =>
  api<BuiltDescription>('/descriptions/generate', {
    body: { tag_id: input.tagId, beat_name: input.beatName, template_id: input.templateId || null, include_chapters: false },
  });
export const createDescription = (title: string, content: string) =>
  api<Description>('/descriptions', { body: { title, content } });

export const updateDescription = (id: string, title: string, content: string) =>
  api<Description>(`/descriptions/${id}`, { method: 'PUT', body: { title, content } });

export const deleteDescription = (id: string) => api<unknown>(`/descriptions/${id}`, { method: 'DELETE' });

// A picked file. On web the picker also hands back a real File object.
export type PickedFile = { uri: string; name: string; mimeType: string; file?: Blob };

function fileForm(f: PickedFile) {
  const form = new FormData();
  if (f.file) form.append('file', f.file, f.name);
  // Expo's fetch can't send {uri} parts; it takes any part with bytes(), name and type.
  else {
    const local = new File(f.uri);
    form.append('file', { name: f.name, type: f.mimeType, bytes: () => local.bytes() } as unknown as Blob);
  }
  return form;
}

export type UploadedFile = { file_id: string; media_kind?: string };
export const uploadAudio = (f: PickedFile) => api<UploadedFile>('/upload/audio', { body: fileForm(f) });
export const uploadImage = (f: PickedFile) => api<UploadedFile>('/upload/image', { body: fileForm(f) });

export type YouTubeUploadOptions = {
  title: string;
  descriptionId: string;
  descriptionOverride?: string;
  tagsId?: string;
  privacy: 'public' | 'unlisted' | 'private';
  audioFileId: string;
  imageFileId: string;
  aspectRatio: '16:9' | '1:1' | '9:16' | '4:5';
  /** Artwork width and height as a multiple of fitting the frame. */
  imageScaleX: number;
  imageScaleY: number;
  /** Artwork centre's offset from the frame centre, in half-frames (-2 to 2). */
  imagePosX: number;
  imagePosY: number;
  imageRotation: number;
  imageFlipH: boolean;
  imageFlipV: boolean;
  background: 'black' | 'white' | 'blurred';
  renderFps: '2' | '30' | '60';
  removeWatermark: boolean;
  /** imageFileId is a video the phone already rendered with the visualizer: pass it through as is. */
  baked?: boolean;
  /** The visualizer style it was rendered with (the server checks Pro styles against your plan). */
  visualizerStyle?: string;
  /** Publish later: an ISO time 15 minutes to 180 days out. The video stays private until then. */
  publishAt?: string;
  /** Add to the artist's playlist ("Artist Type Beats"). */
  playlistMode?: 'none' | 'artist';
  /** A picture uploaded with uploadImage, set as the custom thumbnail. */
  thumbnailFileId?: string;
  /** Language code, like en or es. */
  defaultLanguage?: string;
};

export type UploadJob = {
  id: string;
  status: 'queued' | 'processing' | 'succeeded' | 'failed' | 'cancelled' | string;
  progress?: number;
  /** queued, validate, oauth_refresh, gif_transcode, ffmpeg_render, encoding, youtube_upload, cleanup. */
  stage?: string;
  /** Encoding progress 0-100 while the video renders. */
  encode_progress?: number;
  cancel_requested?: boolean;
  message?: string;
  error?: string;
  result?: {
    video_url?: string;
    message?: string;
    scheduled_for?: string | null;
    thumbnail_set?: boolean;
    playlist_id?: string | null;
    /** Thumbnail or playlist steps that didn't work; the video itself is up. */
    warnings?: string[];
  };
};

// Same form fields the website's UploadStudio sends (frontend/src/components/UploadStudio.js). With a rendered visualizer video the
// transforms are neutral, so the server passes the video through and only adds audio.
export async function startYouTubeUpload(o: YouTubeUploadOptions) {
  const form = new FormData();
  form.append('title', o.title);
  form.append('description_id', o.descriptionId);
  form.append('tags_id', o.tagsId ?? '');
  form.append('privacy_status', o.privacy);
  form.append('audio_file_id', o.audioFileId);
  form.append('image_file_id', o.imageFileId);
  if (o.descriptionOverride) form.append('description_override', o.descriptionOverride);
  form.append('remove_watermark', String(o.removeWatermark));
  form.append('aspect_ratio', o.aspectRatio);
  // A rendered visualizer video already has the artwork laid out, so it goes through untouched.
  const n = (v: number) => String(Math.round(v * 10000) / 10000);
  if (o.baked) {
    for (const k of ['image_scale', 'image_scale_x', 'image_scale_y']) form.append(k, '1');
    for (const k of ['image_pos_x', 'image_pos_y', 'image_rotation']) form.append(k, '0');
  } else {
    form.append('image_scale', n((o.imageScaleX + o.imageScaleY) / 2));
    form.append('image_scale_x', n(o.imageScaleX));
    form.append('image_scale_y', n(o.imageScaleY));
    form.append('image_pos_x', n(o.imagePosX));
    form.append('image_pos_y', n(o.imagePosY));
    form.append('image_rotation', String(Math.round(o.imageRotation)));
    form.append('image_flip_h', String(o.imageFlipH));
    form.append('image_flip_v', String(o.imageFlipV));
    form.append('image_pos_mode', 'frame');
  }
  form.append('background_color', o.background);
  form.append('render_fps', o.renderFps);
  form.append('visualizer_enabled', 'false');
  form.append('visualizer_settings', '{}');
  if (o.visualizerStyle) form.append('visualizer_style', o.visualizerStyle);
  if (o.publishAt) form.append('publish_at', o.publishAt);
  if (o.playlistMode && o.playlistMode !== 'none') form.append('playlist_mode', o.playlistMode);
  if (o.thumbnailFileId) form.append('thumbnail_file_id', o.thumbnailFileId);
  if (o.defaultLanguage) form.append('default_language', o.defaultLanguage);
  return api<{ job?: UploadJob; video_url?: string; message?: string }>('/youtube/upload', { body: form });
}

// ---- AI checks in Upload Studio, the same two the website runs before an upload.
export type BeatAnalysis = {
  overall_score: number;
  predicted_performance?: string;
  channel_stage?: string;
  competition_level?: string;
  packaging_priority?: string;
  title_diagnosis?: string;
  channel_fit?: string;
  small_channel_strategy?: string;
  better_title_angles?: string[];
  tag_strategy?: string;
  suggestions?: string[];
  strengths?: string[];
  weaknesses?: string[];
};
export type BeatAnalysisInput = {
  title: string;
  tags: string[];
  description: string;
  channel_name?: string;
  subscriber_count?: number;
  total_videos?: number;
  recent_avg_views?: number;
};
/** Scores the title, tags and description against your channel (Pro). */
export const analyzeBeat = (input: BeatAnalysisInput) => runJob<BeatAnalysis>('/beat/analyze', input, 2500);

export type ThumbnailCheck = {
  score: number;
  verdict?: string;
  ctr_risk?: string;
  packaging_priority?: string;
  hook_alignment?: string;
  issues?: string[];
  suggestions?: string[];
  text_overlay_suggestion?: string;
  branding_suggestion?: string;
};
/** Checks the artwork as a thumbnail for this title, tags and description. */
export function checkThumbnail(input: { imageFileId: string; title: string; tags: string[]; description: string }) {
  const form = new FormData();
  form.append('image_file_id', input.imageFileId);
  form.append('title', input.title);
  form.append('tags', input.tags.join(', '));
  form.append('description', input.description);
  return runJob<ThumbnailCheck>('/beat/thumbnail-check', form, 2500);
}

export const uploadJob = (id: string) => api<{ job?: UploadJob }>(`/youtube/upload-jobs/${id}`);

/** What an upload job will send to YouTube. */
export type UploadJobDetails = { title: string; description: string; tags_id: string; tags: string[] };
/**
 * Change the title, description (the full text YouTube shows) or tag run of an upload while it
 * renders. Fields left out stay; an empty tags_id clears the tags. Answers 409 once the video has
 * started going to YouTube.
 */
export const updateUploadJobDetails = (id: string, body: { title?: string; description?: string; tags_id?: string }) =>
  api<{ success: boolean; job?: UploadJob; details?: UploadJobDetails }>(`/youtube/upload-jobs/${id}/details`, { method: 'PATCH', body });
/** Stop one of your jobs: queued ones cancel at once, running ones at their next step. */
export const cancelJob = (id: string) => api<{ cancelled: boolean; job?: UploadJob }>(`/jobs/${id}/cancel`, { method: 'POST' });

// ---- Pros: producers who made it on YouTube, and plans to copy their moves
export type ProCard = {
  id: string;
  name: string;
  group: string;
  tagline: string;
  sound: string[];
  photo?: string | null;
  /** Set when the photo is a press photo used with permission, not the YouTube channel picture. */
  photo_credit?: string | null;
  /** press: a press photo used with permission; youtube: their channel picture; video: the still from their top upload. */
  photo_source?: 'press' | 'youtube' | 'video' | null;
  /** The still from their most-viewed upload. */
  cover?: string | null;
  banner?: string | null;
  subscribers?: number | null;
  channel_url: string;
  channel_title?: string | null;
  why?: string | null;
  /** How close your uploads are to theirs, 0-100; null until you've uploaded through SendMyBeat. */
  match?: number | null;
  /** SendMyBeat confirmed which YouTube channel is theirs. */
  verified?: boolean;
  /** Their SendMyBeat user id, once they claimed the profile and it was approved. */
  claimed_by?: string | null;
};
export type TitlePatterns = {
  uploads: number;
  lead_artist_pct: number | null;
  quotes_pct: number | null;
  year_pct: number | null;
  pair_pct: number | null;
  per_week: number | null;
  weekdays: number[];
  /** [weekday][night, morning, afternoon, evening] in UTC. */
  heatmap?: number[][];
};
export type ProBreakdown = {
  views: number[];
  breakout_index: number[];
  top_share_pct: number | null;
  median_views: number;
  breakouts: { video_id: string; title: string; views: number; times_median: number | null }[];
};
export type StyleTrait = { id: string; label: string; you: number | null; them: number; you_pos: number; them_pos: number };
export type StyleGap = { trait: string; label: string; move_id: string | null; move: string | null };
export type StyleMatch = { them: TitlePatterns; you: TitlePatterns; match: number | null; traits: StyleTrait[]; gaps: StyleGap[] };
export type ProUpload = { video_id: string; title: string; published_at?: string; thumbnail?: string; views?: number };
export type ProDetail = ProCard & {
  story: string[];
  notable: { year: string; text: string }[];
  moves: { id: string; title: string; body: string; steps: string[]; uploads: number }[];
  sources: { label: string; url: string }[];
  total_views?: number | null;
  latest_uploads: ProUpload[];
  // Null (with locked: true) unless you have Pro; the story is free to read.
  patterns: TitlePatterns;
  breakdown: ProBreakdown;
  locked?: boolean;
};
export type PlanStep = {
  id: string;
  kind: 'manual' | 'uploads' | 'title_formula' | 'title_pair';
  text: string;
  move: string;
  done: boolean;
  target?: number;
  count?: number;
  link?: 'descriptions';
};
export type StylePlan = { pro_id: string; pro_name: string; created_at: string; steps: PlanStep[]; done: number; total: number; next: PlanStep | null };

export const pros = () => api<{ pros: ProCard[] }>('/pros');
export const pro = (id: string) => api<ProDetail>(`/pros/${id}`);
export const analyzePro = (id: string) => api<StyleMatch>(`/pros/${id}/analyze`);
/** Admin only: a press photo (used with permission) and credit, or a pinned channel id. Empty string clears. */
export const updatePro = (id: string, body: { photo?: string; photo_credit?: string; channel_id?: string }) =>
  api<ProCard>(`/admin/pros/${id}`, { method: 'PATCH', body });
export const stylePlan = () => api<{ plan: StylePlan | null }>('/pros/plan');
export const createStylePlan = (id: string, moves: string[]) =>
  api<{ plan: StylePlan }>(`/pros/${id}/plan`, { method: 'POST', body: { moves } });
export const tickPlanStep = (stepId: string, done: boolean) =>
  api<{ plan: StylePlan }>(`/pros/plan/steps/${stepId}`, { method: 'PATCH', body: { done } });
export const endStylePlan = () => api<{ plan: null }>('/pros/plan', { method: 'DELETE' });
/** What the plan agent did for a step. A description step is already saved (applied): your
 * description now holds `content`, and `previous_content` is there to undo it. */
export type PlanAssist =
  | { mode: 'titles'; step_id: string; summary: string; titles: string[] }
  | {
      mode: 'description';
      step_id: string;
      summary: string;
      title: string;
      content: string;
      applied?: boolean;
      description_id?: string;
      previous_content?: string;
      created?: boolean;
    }
  | { mode: 'help'; step_id: string; summary: string; content: string };
/** Have the plan agent do a step (1 AI credit, refunded if it fails); follow the job with pollJob.
 * Pass the description Upload Studio is using so the agent changes that one. */
export const assistPlanStep = (stepId: string, description?: { id?: string; content?: string }) =>
  api<{ job: { id: string } }>(`/pros/plan/steps/${stepId}/assist`, {
    method: 'POST',
    body: { description_id: description?.id, description: description?.content },
  });
