import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import * as api from '@/api/endpoints';
import { ApiError } from '@/api/client';
import type { PickedFile, TagRun, UploadJob, YouTubeUploadOptions } from '@/api/endpoints';
import { t, useLanguage } from '@/i18n';
import { getSubscription, openPaywall, requireCredit } from '@/state/billing';
import { VIZ_DEFAULTS, currentMode, getBaker, isProStyle, pickStyle, type BakeProgress, type VizSettings } from '@/state/visualizer';
import { useDraft, type DraftDescription } from '@/state/draft';

// Upload Studio lives here instead of in the screen, so closing the studio keeps the draft and
// the render job keeps polling. Every app start opens an empty studio: the draft on disk is only
// brought back while its upload is still running, so that job keeps being followed. A finished
// upload clears the beat, artwork and settings straight away.

export type LogLine = { at: number; text: string };
export type FileSlot = { name: string; uri: string; fileId?: string; status: 'uploading' | 'ready' | 'error'; error?: string };
export type Phase =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'job'; job: UploadJob; startedAt: number; log: LogLine[] }
  | { kind: 'done'; url?: string; message: string; warnings?: string[]; title?: string; scheduled?: boolean }
  | { kind: 'error'; message: string };

export type StudioSettings = {
  title: string;
  privacy: YouTubeUploadOptions['privacy'];
  format: YouTubeUploadOptions['aspectRatio'];
  fps: YouTubeUploadOptions['renderFps'];
  bg: YouTubeUploadOptions['background'];
  /** Artwork size as a multiple of fitting the frame, per axis (the same as the website's free transform). */
  scaleX: number;
  scaleY: number;
  /** Artwork centre's offset from the frame centre, in half-frames. */
  posX: number;
  posY: number;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  noWatermark: boolean;
  viz: VizSettings;
  /** This upload's description, when you've edited it here; null uses the chosen template as it is. */
  descText: string | null;
  /** Added to the end of the description as "BPM: 140 | Key: F minor". */
  bpm: string;
  musicKey: string;
  /** The hashtag line the picked tags last added to the description (see syncHashtagLine), so a new pick swaps it. */
  hashtagLine: string;
  /** Which tag run and hashtags that line was made for, so it's only redone when they change. */
  hashtagKey: string;
  /** A picture for the middle of the visualizer instead of the artwork (on this phone only). */
  logo: { uri: string; name: string } | null;
  /** Publish later (ISO time); null publishes as soon as it's uploaded. */
  publishAt: string | null;
  /** Add it to the artist's playlist. */
  playlist: boolean;
  /** Language code for YouTube, or '' for not set. */
  language: string;
  /** A custom thumbnail, uploaded like the artwork. */
  thumb: FileSlot | null;
};

/**
 * While an upload is on its way (the visualizer render here, sending, the server's job) everything
 * that shapes the video is locked. The title, description and tags can still change until the
 * job starts sending the video to YouTube: before the job exists they're read when it's created,
 * after that each edit is sent to the job.
 */
export type JobDetails = { title: string; description: string; run: TagRun | null };
type SyncedDetails = { title: string; description: string; tagsId: string };
export type DetailsSync = 'saving' | 'saved' | 'invalid' | 'error' | null;
/** Settings that stay editable while the video renders (they only change the details). */
const DETAIL_KEYS: (keyof StudioSettings)[] = ['title', 'descText', 'bpm', 'musicKey', 'hashtagLine', 'hashtagKey'];
/** Job stages where the details are already going to YouTube. */
const DETAILS_SENT_STAGES = ['youtube_upload', 'cleanup'];
const TITLE_LIMIT = 100;
const titleOk = (title: string) => !!title.trim() && title.trim().length <= TITLE_LIMIT;

/** The artwork's layout, which the Image tab can undo. */
export type Transform = Pick<StudioSettings, 'scaleX' | 'scaleY' | 'posX' | 'posY' | 'rotation' | 'flipH' | 'flipV'>;
export const FIT: Transform = { scaleX: 1, scaleY: 1, posX: 0, posY: 0, rotation: 0, flipH: false, flipV: false };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Keeps a layout inside what the server accepts. */
export const clampTransform = (t: Transform): Transform => ({
  ...t,
  scaleX: clamp(t.scaleX, 0.05, 5),
  scaleY: clamp(t.scaleY, 0.05, 5),
  posX: clamp(t.posX, -2, 2),
  posY: clamp(t.posY, -2, 2),
  rotation: clamp(t.rotation, -180, 180),
});

/** The website's beat details line: old BPM/Key lines are taken out and a fresh one goes at the end. */
export function withBeatMeta(text: string, bpm: string, key: string) {
  const clean = text
    .split('\n')
    .filter((line) => !/^\s*(BPM|Key)\s*:/i.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const parts = [bpm.trim() && `BPM: ${bpm.trim()}`, key.trim() && `Key: ${key.trim()}`].filter(Boolean);
  if (!parts.length) return clean;
  return clean ? `${clean}\n\n${parts.join(' | ')}` : parts.join(' | ');
}

type Saved = StudioSettings & {
  audio: FileSlot | null;
  image: FileSlot | null;
  phase: Phase;
  run: TagRun | null;
  description: DraftDescription;
  /** The running job's details as edited here, and what the job has. */
  jobDetails?: JobDetails | null;
  jobSynced?: SyncedDetails | null;
};

const DEFAULTS: StudioSettings = {
  title: '',
  privacy: 'public',
  format: '16:9',
  fps: '2',
  bg: 'black',
  ...FIT,
  noWatermark: false,
  viz: VIZ_DEFAULTS,
  descText: null,
  bpm: '',
  musicKey: '',
  hashtagLine: '',
  hashtagKey: '',
  logo: null,
  publishAt: null,
  playlist: false,
  language: '',
  thumb: null,
};

/** Why a publish time can't be used, or null when it's fine (15 minutes to 180 days out). */
export function scheduleProblem(iso: string | null, now = Date.now()) {
  if (!iso) return null;
  const at = new Date(iso).getTime();
  if (Number.isNaN(at)) return t('studio.pickDateTime');
  if (at < now + 15 * 60 * 1000) return t('studio.scheduleTooSoon');
  if (at > now + 180 * 24 * 3600 * 1000) return t('studio.scheduleTooLate');
  return null;
}

const persist = Platform.OS !== 'web';
const dir = persist ? new Directory(Paths.document, 'studio') : null;
const stateFile = dir ? new File(dir, 'draft.json') : null;

/** Deletes the saved draft and the copies of the beat, artwork and logo kept next to it. */
function clearSaved() {
  try {
    if (dir?.exists) dir.delete();
  } catch {
    // nothing to clean up
  }
}

/** The draft to bring back on app start: only one whose upload is still running. */
function loadSaved(): Saved | null {
  try {
    if (!stateFile?.exists) return null;
    const saved = JSON.parse(stateFile.textSync()) as Saved & { scale?: number };
    if (saved.phase?.kind !== 'job') {
      clearSaved();
      return null;
    }
    // Drafts from before the free transform had one scale for both sides.
    if (saved.scaleX === undefined && typeof saved.scale === 'number') {
      saved.scaleX = saved.scale;
      saved.scaleY = saved.scale;
    }
    delete saved.scale;
    return saved;
  } catch {
    return null;
  }
}

// Picker results sit in a cache folder iOS can clear, so keep our own copy next to the draft.
function keepCopy(uri: string, kind: 'beat' | 'artwork' | 'logo', name: string) {
  if (!dir) return uri;
  try {
    if (!dir.exists) dir.create({ intermediates: true });
    for (const f of dir.list()) if (f instanceof File && f.name.startsWith(`${kind}-`)) f.delete();
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';
    const dest = new File(dir, `${kind}-${Date.now()}${ext}`);
    new File(uri).copySync(dest);
    return dest.uri;
  } catch {
    return uri;
  }
}

type Studio = StudioSettings & {
  audio: FileSlot | null;
  image: FileSlot | null;
  phase: Phase;
  /** Something worth coming back to: picked files or an upload in flight or finished. */
  active: boolean;
  missing: string | null;
  /** While the visualizer video is being made on the phone, before it's sent. */
  bake: BakeProgress | null;
  /** An upload is on its way: only the title, description and tags can change. */
  locked: boolean;
  /** The video is going to YouTube: the details can't change either. */
  detailsLocked: boolean;
  /** The running upload's title, description and tags, editable until detailsLocked. */
  jobDetails: JobDetails | null;
  editJobDetails: (patch: Partial<JobDetails>) => void;
  /** Whether the last edit reached the job. */
  detailsSync: DetailsSync;
  set: (patch: Partial<StudioSettings>) => void;
  setViz: (patch: Partial<VizSettings>) => void;
  /** Picks a visualizer style and resets its look to that style's preset. */
  pickVizStyle: (mode: string) => void;
  open: () => void;
  pickAudio: () => Promise<void>;
  pickImage: () => Promise<void>;
  pickLogo: () => Promise<void>;
  /** Picks and uploads a custom thumbnail. */
  pickThumb: () => Promise<void>;
  /** The description that goes on YouTube: this upload's text with the BPM and key line. */
  finalDescription: string;
  /** Stop the upload that's running. */
  cancel: () => Promise<void>;
  cancelling: boolean;
  publish: () => Promise<void>;
  reset: () => void;
  /** Stop the upload if one is running, then clear the draft. */
  discard: () => Promise<void>;
  /** Try a failed upload again with the same files and settings. */
  retry: () => Promise<void>;
};

const StudioContext = createContext<Studio | null>(null);

export function StudioProvider({ children }: { children: ReactNode }) {
  // Re-render on a language change so `missing` and other lines follow it.
  useLanguage();
  const draft = useDraft();
  const [saved] = useState(loadSaved);
  const [settings, setSettings] = useState<StudioSettings>(() => {
    const viz = { ...VIZ_DEFAULTS, ...saved?.viz };
    // A saved retired style comes back as the one that replaced it.
    return { ...DEFAULTS, ...saved, viz: { ...viz, mode: currentMode(viz.mode) } };
  });
  const [bake, setBake] = useState<BakeProgress | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [audio, setAudio] = useState<FileSlot | null>(saved?.audio ?? null);
  const [image, setImage] = useState<FileSlot | null>(saved?.image ?? null);
  // A request cut off by closing the app can't be resumed; a job id can.
  const [phase, setPhase] = useState<Phase>(() => {
    const p = saved?.phase;
    if (!p || p.kind === 'sending') return { kind: 'idle' };
    // Drafts saved before uploads tracked their start time.
    if (p.kind === 'job') return { ...p, startedAt: p.startedAt || Date.now(), log: p.log ?? [] };
    return p;
  });
  const [jobDetails, setJobDetails] = useState<JobDetails | null>(saved?.jobDetails ?? null);
  const [jobSynced, setJobSynced] = useState<SyncedDetails | null>(saved?.jobSynced ?? null);
  const [detailsRejected, setDetailsRejected] = useState(false);
  const [detailsSync, setDetailsSync] = useState<DetailsSync>(null);
  const detailsSeq = useRef(0);
  const restored = useRef(false);
  const templateId = useRef(saved?.description?.id ?? draft.description.id);
  const synced = useRef(!saved?.description);

  // Bring back the tags and description the saved draft was using.
  useEffect(() => {
    if (restored.current || !saved) return;
    restored.current = true;
    if (saved.run) draft.setRun(saved.run);
    if (saved.description) draft.setDescription(saved.description);
  }, [saved, draft]);

  // Choosing another description template starts this upload's text over from it.
  useEffect(() => {
    // Wait until the saved draft's template is back before watching for a new one.
    if (!synced.current) {
      if (draft.description.id === templateId.current) synced.current = true;
      return;
    }
    if (templateId.current === draft.description.id) return;
    templateId.current = draft.description.id;
    // A cleared hashtagKey has Details put the picked tags' hashtags back on the new text.
    setSettings((cur) => (cur.descText === null && !cur.hashtagKey ? cur : { ...cur, descText: null, hashtagKey: '' }));
  }, [draft.description.id]);

  useEffect(() => {
    if (!stateFile || !dir) return;
    const snapshot: Saved = { ...settings, audio, image, phase, run: draft.run, description: draft.description, jobDetails, jobSynced };
    try {
      if (!dir.exists) dir.create({ intermediates: true });
      stateFile.write(JSON.stringify(snapshot));
    } catch {
      // saving is best effort
    }
  }, [settings, audio, image, phase, draft.run, draft.description, jobDetails, jobSynced]);

  const jobId = phase.kind === 'job' ? phase.job.id : null;
  const locked = !!bake || phase.kind === 'sending' || phase.kind === 'job';
  const detailsLocked = phase.kind === 'job' && (detailsRejected || DETAILS_SENT_STAGES.includes(phase.job.stage ?? ''));
  const lockedRef = useRef({ locked, detailsLocked });
  lockedRef.current = { locked, detailsLocked };
  const draftRef = useRef(draft);
  draftRef.current = draft;

  // Once the upload is over (or never started) the job's details go away.
  const inFlight = phase.kind === 'sending' || phase.kind === 'job';
  useEffect(() => {
    if (inFlight) return;
    detailsSeq.current += 1;
    setJobDetails(null);
    setJobSynced(null);
    setDetailsRejected(false);
    setDetailsSync(null);
  }, [inFlight]);

  // Edits to the running job's details are sent shortly after typing stops. Answers to older
  // requests are dropped; a 409 means the video already started going to YouTube.
  useEffect(() => {
    if (!jobId || !jobDetails || !jobSynced || detailsLocked) return;
    const body: { title?: string; description?: string; tags_id?: string } = {};
    let invalid = false;
    if (jobDetails.title !== jobSynced.title) {
      if (titleOk(jobDetails.title)) body.title = jobDetails.title.trim();
      else invalid = true;
    }
    if (jobDetails.description !== jobSynced.description) {
      if (jobDetails.description.trim()) body.description = jobDetails.description;
      else invalid = true;
    }
    const runId = jobDetails.run?.id ?? '';
    if (runId !== jobSynced.tagsId) body.tags_id = runId;
    if (!Object.keys(body).length) {
      setDetailsSync((cur) => (invalid ? 'invalid' : cur === 'invalid' ? 'saved' : cur));
      return;
    }
    const timer = setTimeout(async () => {
      const seq = ++detailsSeq.current;
      setDetailsSync('saving');
      try {
        await api.updateUploadJobDetails(jobId, body);
        if (seq !== detailsSeq.current) return;
        setJobSynced((cur) =>
          cur && {
            title: body.title !== undefined ? jobDetails.title : cur.title,
            description: body.description ?? cur.description,
            tagsId: body.tags_id ?? cur.tagsId,
          },
        );
        setDetailsSync(invalid ? 'invalid' : 'saved');
      } catch (e) {
        if (seq !== detailsSeq.current) return;
        if (e instanceof ApiError && e.status === 409) {
          setDetailsRejected(true);
          setDetailsSync(null);
          return;
        }
        setDetailsSync('error');
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [jobId, jobDetails, jobSynced, detailsLocked]);

  // Clears the beat, artwork and settings while keeping the phase (and the tags and description).
  const clearDraft = useCallback(() => {
    setSettings(DEFAULTS);
    setAudio(null);
    setImage(null);
    clearSaved();
  }, []);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  /** A finished upload: show what went up and start the next draft empty. */
  const finish = useCallback(
    (done: Omit<Extract<Phase, { kind: 'done' }>, 'kind' | 'title' | 'scheduled'>) => {
      const cur = settingsRef.current;
      setPhase({ kind: 'done', ...done, title: cur.title.trim() || undefined, scheduled: !!cur.publishAt });
      clearDraft();
    },
    [clearDraft],
  );

  // Poll the render + upload job the same way the website does (every 3s), even with the studio closed.
  useEffect(() => {
    if (!jobId) return;
    const timer = setInterval(async () => {
      try {
        const { job } = await api.uploadJob(jobId);
        if (!job) return;
        if (job.status === 'succeeded') {
          finish({
            url: job.result?.video_url,
            message: job.result?.message ?? t('studio.videoUploaded'),
            warnings: job.result?.warnings?.length ? job.result.warnings : undefined,
          });
        } else if (job.status === 'failed' || job.status === 'cancelled') {
          setPhase({ kind: 'error', message: job.status === 'cancelled' ? t('studio.uploadCancelled') : (job.error ?? t('studio.youtubeUploadFailed')) });
        } else {
          setPhase((cur) => {
            const log = cur.kind === 'job' ? cur.log : [];
            // Each new server message becomes a timestamped log line.
            const next = job.message && job.message !== log[log.length - 1]?.text ? [...log, { at: Date.now(), text: job.message }] : log;
            return { kind: 'job', job, startedAt: cur.kind === 'job' ? cur.startedAt : Date.now(), log: next };
          });
        }
      } catch {
        // keep polling through brief network drops
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [jobId, finish]);

  const send = async (
    f: PickedFile,
    kind: 'beat' | 'artwork',
    setSlot: (s: FileSlot) => void,
    upload: (f: PickedFile) => Promise<api.UploadedFile>,
  ) => {
    const uri = f.file ? f.uri : keepCopy(f.uri, kind, f.name);
    setSlot({ name: f.name, uri, status: 'uploading' });
    try {
      const { file_id } = await upload({ ...f, uri });
      setSlot({ name: f.name, uri, fileId: file_id, status: 'ready' });
    } catch (e) {
      setSlot({ name: f.name, uri, status: 'error', error: e instanceof Error ? e.message : t('studio.uploadFailed') });
    }
  };

  const pickAudio = async () => {
    if (lockedRef.current.locked) return;
    const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
    if (res.canceled) return;
    const a = res.assets[0];
    await send({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? 'audio/mpeg', file: a.file }, 'beat', setAudio, api.uploadAudio);
  };

  const pickImage = async () => {
    if (lockedRef.current.locked) return;
    // iPhone photos are HEIC, which the server rejects; "compatible" makes iOS hand back a JPEG instead.
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (res.canceled) return;
    const a = res.assets[0];
    const mimeType = a.mimeType ?? 'image/jpeg';
    // The server checks the extension against the bytes, and iOS keeps the original IMG_1234.HEIC name.
    const ext = mimeType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
    const base = (a.fileName ?? 'artwork').replace(/\.[^.]+$/, '');
    await send({ uri: a.uri, name: `${base}.${ext}`, mimeType, file: a.file }, 'artwork', setImage, api.uploadImage);
  };

  // The logo only goes into the visualizer video made on this phone, so it isn't uploaded.
  const pickLogo = async () => {
    if (lockedRef.current.locked) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (res.canceled) return;
    const a = res.assets[0];
    const ext = (a.mimeType ?? 'image/jpeg').split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
    const name = `${(a.fileName ?? 'logo').replace(/\.[^.]+$/, '')}.${ext}`;
    const uri = a.file ? a.uri : keepCopy(a.uri, 'logo', name);
    setSettings((cur) => ({ ...cur, logo: { uri, name }, viz: { ...cur.viz, center: 'image' } }));
  };

  // A custom thumbnail goes up like the artwork; YouTube gets it after the video is in.
  const pickThumb = async () => {
    if (lockedRef.current.locked) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (res.canceled) return;
    const a = res.assets[0];
    const mimeType = a.mimeType === 'image/png' || a.mimeType === 'image/webp' ? a.mimeType : 'image/jpeg';
    const ext = mimeType.split('/')[1].replace('jpeg', 'jpg');
    const name = `${(a.fileName ?? 'thumbnail').replace(/\.[^.]+$/, '')}.${ext}`;
    const slot = (thumb: FileSlot) => setSettings((cur) => ({ ...cur, thumb }));
    slot({ name, uri: a.uri, status: 'uploading' });
    try {
      const { file_id } = await api.uploadImage({ uri: a.uri, name, mimeType, file: a.file });
      slot({ name, uri: a.uri, fileId: file_id, status: 'ready' });
    } catch (e) {
      slot({ name, uri: a.uri, status: 'error', error: e instanceof Error ? e.message : t('studio.uploadFailed') });
    }
  };

  const s = settings;
  const finalDescription = withBeatMeta(s.descText ?? draft.description.content, s.bpm, s.musicKey);
  const missing = !s.title.trim()
    ? t('studio.missingTitle')
    : audio?.status !== 'ready'
      ? t('studio.missingBeat')
      : image?.status !== 'ready'
        ? t('studio.addArtwork')
        : s.thumb?.status === 'uploading'
          ? t('studio.missingThumb')
          : scheduleProblem(s.publishAt);

  const publish = async () => {
    if (missing || !audio?.fileId || !image?.fileId || bake) return;
    if (!requireCredit('upload')) return;
    const withViz = s.viz.enabled;
    if (withViz && isProStyle(s.viz.mode)) {
      const sub = getSubscription();
      if (sub && !sub.is_subscribed) {
        openPaywall('needs_plan', t('studio.premiumVizNeedsPlan'));
        return;
      }
    }
    // With the visualizer on, the phone renders the whole video (artwork + visualizer) first,
    // the same way the website does; the server then only adds the audio and the watermark.
    let baked: { fileId: string; fps: number } | null = null;
    if (withViz) {
      const baker = getBaker();
      if (!baker) {
        setPhase({ kind: 'error', message: t('studio.openPreviewToRender') });
        return;
      }
      setBake({ stage: 'rendering', value: 0 });
      try {
        baked = await baker(s.fps === '60' ? '60' : '30', setBake, !s.noWatermark);
      } catch (e) {
        setBake(null);
        setPhase({ kind: 'error', message: e instanceof Error ? e.message : t('studio.vizVideoFailed') });
        return;
      }
      setBake(null);
    }
    // The render can take minutes and the details stay editable meanwhile, so read them now. A
    // title or description emptied during the render falls back to the one at the press.
    const latest = settingsRef.current;
    const latestDraft = draftRef.current;
    const latestDescription = withBeatMeta(latest.descText ?? latestDraft.description.content, latest.bpm, latest.musicKey);
    const sendTitle = titleOk(latest.title) ? latest.title.trim() : s.title.trim();
    const sendDescription = latestDescription.trim() ? latestDescription : finalDescription;
    const { description, run } = latestDraft;
    // What the job will have; edits after this are sent to it.
    setJobDetails({ title: sendTitle, description: sendDescription, run });
    setJobSynced({ title: sendTitle, description: sendDescription, tagsId: run?.id ?? '' });
    setPhase({ kind: 'sending' });
    try {
      // The upload endpoint needs a saved description; starter templates get saved on first use.
      let descriptionId = description.id;
      if (!description.saved) {
        const created = await api.createDescription(description.title, description.content);
        descriptionId = created.id;
        draft.setDescription({ ...description, id: created.id, saved: true });
      }
      const res = await api.startYouTubeUpload({
        title: sendTitle,
        descriptionId,
        tagsId: run?.id,
        privacy: s.privacy,
        audioFileId: audio.fileId,
        // Sent every time, like the website, so edits made here and the BPM/key line go up with this video.
        descriptionOverride: sendDescription || undefined,
        imageFileId: baked ? baked.fileId : image.fileId,
        baked: !!baked,
        visualizerStyle: baked ? s.viz.mode : undefined,
        aspectRatio: s.format,
        imageScaleX: s.scaleX,
        imageScaleY: s.scaleY,
        imagePosX: s.posX,
        imagePosY: s.posY,
        imageRotation: Math.round(s.rotation),
        imageFlipH: s.flipH,
        imageFlipV: s.flipV,
        background: s.bg,
        renderFps: baked ? (baked.fps === 60 ? '60' : '30') : s.fps,
        removeWatermark: s.noWatermark,
        publishAt: s.publishAt ?? undefined,
        playlistMode: s.playlist ? 'artist' : 'none',
        thumbnailFileId: s.thumb?.status === 'ready' ? s.thumb.fileId : undefined,
        defaultLanguage: s.language || undefined,
      });
      if (res.job?.id) {
        const now = Date.now();
        setPhase({ kind: 'job', job: res.job, startedAt: now, log: [{ at: now, text: t('studio.logSent') }] });
      }
      else finish({ url: res.video_url, message: res.message ?? t('studio.uploadStarted') });
    } catch (e) {
      setPhase({ kind: 'error', message: e instanceof Error ? e.message : t('studio.uploadFailedDot') });
    }
  };

  const reset = () => {
    if (lockedRef.current.locked) return;
    clearDraft();
    setPhase({ kind: 'idle' });
  };

  // Queued jobs stop at once, running ones at their next step; polling then reports it cancelled.
  const cancel = async () => {
    if (phase.kind !== 'job' || cancelling) return;
    setCancelling(true);
    try {
      const res = await api.cancelJob(phase.job.id);
      if (res.job?.status === 'cancelled') setPhase({ kind: 'error', message: t('studio.uploadCancelled') });
    } catch (e) {
      setPhase((cur) => (cur.kind === 'job' ? { ...cur, log: [...cur.log, { at: Date.now(), text: e instanceof Error ? e.message : t('studio.cancelFailed') }] } : cur));
    } finally {
      setCancelling(false);
    }
  };

  const discard = async () => {
    if (phase.kind === 'job') {
      try {
        await api.cancelJob(phase.job.id);
      } catch {
        // already finished or gone; the draft is cleared either way
      }
    }
    reset();
  };

  const value: Studio = {
    ...settings,
    audio,
    image,
    phase,
    active: !!audio || !!image || phase.kind !== 'idle',
    missing,
    bake,
    locked,
    detailsLocked,
    jobDetails,
    detailsSync,
    // While locked only the details change; once they've gone to YouTube nothing does.
    set: (patch) => {
      const { locked: isLocked, detailsLocked: detailsGone } = lockedRef.current;
      if (detailsGone) return;
      const allowed = isLocked
        ? (Object.fromEntries(Object.entries(patch).filter(([k]) => DETAIL_KEYS.includes(k as keyof StudioSettings))) as Partial<StudioSettings>)
        : patch;
      if (!Object.keys(allowed).length) return;
      setSettings((cur) => ({ ...cur, ...allowed }));
    },
    editJobDetails: (patch) => {
      if (lockedRef.current.detailsLocked) return;
      setJobDetails((cur) => (cur ? { ...cur, ...patch } : cur));
      // Kept in the draft too, so a retry after a failed upload uses them.
      if (patch.title !== undefined) setSettings((cur) => ({ ...cur, title: patch.title! }));
      if (patch.description !== undefined) setSettings((cur) => ({ ...cur, descText: patch.description! }));
      if (patch.run !== undefined) draft.setRun(patch.run);
    },
    // A visualizer at 2 fps is a slideshow: turning it on moves the frame rate to 30.
    setViz: (patch) => {
      if (lockedRef.current.locked) return;
      setSettings((cur) => {
        const viz = { ...cur.viz, ...patch };
        return { ...cur, viz, fps: viz.enabled && cur.fps === '2' ? '30' : cur.fps };
      });
    },
    pickVizStyle: (mode) => {
      if (lockedRef.current.locked) return;
      setSettings((cur) => ({ ...cur, viz: pickStyle(cur.viz, mode) }));
    },
    // Fresh drafts start with "<search> type beat" as the title.
    open: () => {
      if (!settings.title && draft.run) setSettings((cur) => ({ ...cur, title: `${draft.run!.query} type beat` }));
    },
    pickAudio,
    pickImage,
    pickLogo,
    pickThumb,
    finalDescription,
    cancel,
    cancelling,
    publish,
    reset,
    discard,
    retry: publish,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
