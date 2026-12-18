import Slider from '@react-native-community/slider';
import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useAuth } from '@/api/auth';
import * as api from '@/api/endpoints';
import type { TagRun, YouTubeUploadOptions } from '@/api/endpoints';
import { useRequest } from '@/api/use-request';
import { DescriptionEditor, TagEditor } from '@/components/editors';
import { usePlan } from '@/components/pros';
import { useT } from '@/i18n';
import { syncHashtagLine, topHashtags } from '@/lib/descriptionHashtags';
import { Button, ListGroup, ListRow, Pill, SectionLabel, Segmented, TopLight } from '@/components/ui';
import { setAutoHashtags, useAutoHashtags } from '@/state/auto-hashtags';
import { openPaywall, requirePro, useSubscription } from '@/state/billing';
import { useDraft } from '@/state/draft';
import { FIT, clampTransform, scheduleProblem, useStudio, type FileSlot, type JobDetails, type Transform } from '@/state/studio';
import {
  COLOURS,
  COLOURS_2,
  TEXT_COLOURS_2,
  TEXT_FONTS,
  TEXT_MAX_LENGTH,
  TEXT_PLACEHOLDER,
  VIZ_STYLES,
  hasCenter,
  iconUrl,
  isLegacyStyle,
  isTextStyle,
  lookOf,
  textSettingsOf,
  type CenterFill,
  type TextFill,
} from '@/state/visualizer';
import { F, R, font, makeStyles, useColors } from '@/theme';

// The five sections of Upload Studio's sheet, the same ones the website has
// (frontend/src/components/UploadStudio.js): Details, Image, Video, Visualizer and AI checks.

export type Tab = 'details' | 'image' | 'video' | 'viz' | 'ai';
type Aspect = YouTubeUploadOptions['aspectRatio'];
type Privacy = YouTubeUploadOptions['privacy'];

// label is a translation key; look it up with t() when drawing.
export const TABS: { id: Tab; label: string }[] = [
  { id: 'details', label: 'studio.tabDetails' },
  { id: 'image', label: 'studio.tabImage' },
  { id: 'video', label: 'studio.tabVideo' },
  { id: 'viz', label: 'studio.tabViz' },
  { id: 'ai', label: 'studio.tabAi' },
];

type TFn = ReturnType<typeof useT>;

/** The symbol on each section button. */
export function TabIcon({ tab, color, size = 22 }: { tab: Tab; color: string; size?: number }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {tab === 'details' ? (
        <>
          <Path d="M5 7V5h14v2M12 5v14M9 19h6" {...p} />
        </>
      ) : tab === 'image' ? (
        <>
          <Rect x={3} y={4.5} width={18} height={15} rx={3} {...p} />
          <Circle cx={9} cy={10} r={1.8} {...p} />
          <Path d="M21 15.5l-4.8-4.8L6.5 19.5" {...p} />
        </>
      ) : tab === 'video' ? (
        <>
          <Rect x={3} y={5} width={18} height={14} rx={3} {...p} />
          <Path d="M3 9.5h18M3 14.5h18M8 5v4.5M16 5v4.5M8 14.5V19M16 14.5V19" {...p} />
        </>
      ) : tab === 'viz' ? (
        <>
          <Path d="M4 10v4M8 6.5v11M12 9v6M16 4v16M20 8.5v7" {...p} strokeWidth={2.2} />
        </>
      ) : (
        <>
          <Path d="M10.5 3.5l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z" {...p} />
          <Path d="M17.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" {...p} />
        </>
      )}
    </Svg>
  );
}

// ---------------------------------------------------------------- Details

// Labels and hints are translation keys.
const PRIVACY: { value: Privacy; label: string; hint: string }[] = [
  { value: 'public', label: 'studio.privacyPublic', hint: 'studio.privacyPublicHint' },
  { value: 'unlisted', label: 'studio.privacyUnlisted', hint: 'studio.privacyUnlistedHint' },
  { value: 'private', label: 'studio.privacyPrivate', hint: 'studio.privacyPrivateHint' },
];

// "MOONWALK_142bpm.mp3" -> "MOONWALK": the beat's name for its title.
export function beatNameOf(fileName?: string) {
  if (!fileName) return '';
  let name = fileName.replace(/\.[a-z0-9]{2,4}$/i, '');
  try {
    name = decodeURIComponent(name);
  } catch {
    // keep it as it is
  }
  return name
    .replace(/[_-]+/g, ' ')
    .replace(/\b\d{2,3}\s?bpm\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function DetailsTab() {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const studio = useStudio();
  const { run, setRun, description } = useDraft();
  const [open, setOpen] = useState<'desc' | 'tags' | null>(null);
  const [pickRun, setPickRun] = useState(false);
  const saved = useRequest(api.descriptions);
  const history = useRequest(api.tagHistory);
  const toggle = (which: 'desc' | 'tags') => setOpen((cur) => (cur === which ? null : which));
  const choose = (r: TagRun | null) => {
    setRun(r);
    setPickRun(false);
  };
  const text = studio.descText ?? description.content;
  const privacy = PRIVACY.find((p) => p.value === studio.privacy) ?? PRIVACY[0];
  const { locked } = studio;
  const autoTags = useAutoHashtags();
  const plan = hashtagPlan(run, autoTags);
  const addedTags = addedHashtags(text, studio.hashtagLine, autoTags);

  // Picking tags (here or on the Workflow tab) or flipping the switch puts the run's top hashtags
  // at the end of the description; so does another template (the studio clears hashtagKey). Typing
  // doesn't, as the key stays the same, so hand edits aren't undone. Nothing changes once the
  // details are going to YouTube.
  useEffect(() => {
    if (studio.detailsLocked || plan.key === studio.hashtagKey) return;
    const res = syncHashtagLine(text, plan.tags, studio.hashtagLine);
    studio.set(res.text !== text ? { descText: res.text, hashtagLine: res.line, hashtagKey: plan.key } : { hashtagLine: res.line, hashtagKey: plan.key });
  }, [studio, text, plan.key, plan.tags]);

  return (
    <>
      {locked ? <LockNote text={t('studio.lockedNote')} /> : null}
      <Locked on={locked}>
        <View style={s.panel}>
          <TopLight />
          {/* Short hints: longer lists were cut off next to the Choose button on phones. */}
          <FileRow label={t('studio.beat')} hint="mp3 · wav · flac" slot={studio.audio} onPick={studio.pickAudio} />
          <FileRow label={t('studio.artwork')} hint="jpg · png · gif" slot={studio.image} onPick={studio.pickImage} last />
        </View>
      </Locked>

      <Field label={t('studio.title')} right={`${studio.title.length}/100`}>
        <TextInput
          value={studio.title}
          onChangeText={(v) => studio.set({ title: v })}
          maxLength={100}
          style={s.input}
          placeholder="FREE Type Beat “Name”"
          placeholderTextColor={C.t3}
          accessibilityLabel={t('studio.videoTitle')}
        />
      </Field>

      <TitleChecks title={studio.title} runId={run?.id} />

      {run ? <TitleIdeas runId={run.id} beatName={beatNameOf(studio.audio?.name)} onPick={(title) => studio.set({ title })} /> : null}

      <View style={s.panel}>
        <TopLight />
        <PickRow label={t('studio.description')} value={description.title} onPress={() => toggle('desc')} open={open === 'desc'} />
        <PickRow
          label={t('studio.tags')}
          value={run ? `${run.query} · ${run.tags.length}` : t('studio.none')}
          onPress={() => toggle('tags')}
          open={open === 'tags'}
          last
        />
      </View>

      {open === 'desc' && (
        <DescriptionEditor
          saved={saved.data ?? []}
          onSaved={(d) => saved.setData((cur) => [d, ...(cur ?? []).filter((x) => x.id !== d.id)])}
          onDeleted={(id) => saved.setData((cur) => (cur ?? []).filter((x) => x.id !== id))}
        />
      )}

      {open === 'tags' && (
        <View style={{ gap: 12 }}>
          {run && !pickRun ? (
            <>
              <TagEditor
                key={run.id}
                run={run}
                onSaved={(r) => {
                  setRun(r);
                  history.setData((cur) => (cur ?? []).map((x) => (x.id === r.id ? r : x)));
                }}
              />
              <Button title={t('studio.useDifferentTags')} variant="plain" size="sm" onPress={() => setPickRun(true)} />
            </>
          ) : (
            <TagRunPicker history={history} run={run} title={`${studio.title} ${beatNameOf(studio.audio?.name)}`} onChoose={choose} />
          )}
        </View>
      )}

      <Field
        label={t('studio.thisVideoDesc')}
        right={studio.descText !== null ? t('studio.edited') : undefined}
        action={studio.descText !== null ? { label: t('studio.useTemplate'), onPress: () => studio.set({ descText: null }) } : undefined}>
        <TextInput
          value={text}
          onChangeText={(v) => studio.set({ descText: v })}
          multiline
          style={[s.input, s.multiline]}
          placeholder={t('studio.description')}
          placeholderTextColor={C.t3}
          accessibilityLabel={t('studio.thisVideoDesc')}
        />
      </Field>
      <Locked on={studio.detailsLocked}>
        <AutoHashtagsRow on={autoTags} added={addedTags} onChange={setAutoHashtags} />
      </Locked>
      {run ? <BuildDescription runId={run.id} beatName={beatNameOf(studio.audio?.name)} templateId={description.saved ? description.id : null} /> : null}

      <View style={s.two}>
        <Field label="BPM" style={{ flex: 1 }}>
          <TextInput
            value={studio.bpm}
            onChangeText={(v) => studio.set({ bpm: v.replace(/[^0-9.]/g, '').slice(0, 6) })}
            keyboardType="decimal-pad"
            style={s.input}
            placeholder="140"
            placeholderTextColor={C.t3}
            accessibilityLabel="BPM"
          />
        </Field>
        <Field label={t('studio.key')} style={{ flex: 1.4 }}>
          <TextInput
            value={studio.musicKey}
            onChangeText={(v) => studio.set({ musicKey: v.slice(0, 24) })}
            style={s.input}
            placeholder="F minor"
            placeholderTextColor={C.t3}
            accessibilityLabel={t('studio.key')}
          />
        </Field>
      </View>
      {studio.bpm || studio.musicKey ? <Text style={s.hint}>{t('studio.addedToDesc', { text: [studio.bpm && `BPM: ${studio.bpm}`, studio.musicKey && `Key: ${studio.musicKey}`].filter(Boolean).join(' | ') })}</Text> : null}

      <Locked on={locked}>
        <View style={{ gap: 12 }}>
          <Field label={t('studio.visibility')}>
            <Segmented value={studio.privacy} onChange={(privacy) => studio.set({ privacy })} options={PRIVACY.map((p) => ({ ...p, label: t(p.label) }))} />
          </Field>
          <Text style={s.hint}>{t(privacy.hint)}</Text>

          <PublishOptions hasRun={!!run} />
        </View>
      </Locked>

      {studio.active && !locked ? <Button title={t('studio.startOver')} variant="plain" size="sm" onPress={studio.reset} /> : null}
    </>
  );
}

/** Greys out and stops touches on settings that are locked while the video renders. */
export function Locked({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <View pointerEvents={on ? 'none' : 'auto'} style={on ? { opacity: 0.45 } : undefined} accessibilityState={{ disabled: on }}>
      {children}
    </View>
  );
}

/** Says what's locked while an upload is on its way, with how the last edit went. */
export function LockNote({ text, status, error }: { text: string; status?: string | null; error?: boolean }) {
  const C = useColors();
  const s = useStyles();
  return (
    <View style={[s.panelPad, { gap: 4, borderColor: C.accLine, backgroundColor: C.accSoft }]} accessibilityLiveRegion="polite">
      <Text style={s.body}>{text}</Text>
      {status ? <Text style={[s.mono, error && { color: C.danger }]}>{status}</Text> : null}
    </View>
  );
}

/**
 * The running upload's title, description and tags. They can change until the job starts
 * sending the video to YouTube; each edit is sent to the job shortly after typing stops.
 */
export function JobDetailsCard() {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const studio = useStudio();
  const history = useRequest(api.tagHistory);
  const [pickRun, setPickRun] = useState(false);
  const autoTags = useAutoHashtags();
  const details = studio.jobDetails;
  if (!details) return null;
  const off = studio.detailsLocked;
  const sync = studio.detailsSync;
  const status = off
    ? null
    : sync === 'saving'
      ? t('studio.detailsSaving')
      : sync === 'saved'
        ? t('studio.detailsSaved')
        : sync === 'invalid'
          ? t('studio.detailsNotSaved')
          : sync === 'error'
            ? t('studio.detailsSaveFailed')
            : null;
  const run = details.run;
  const description = details.description;
  // Same as on Details, but only on a pick or the switch: the job's description gets the new
  // run's top hashtags in place of the ones added last time.
  const withHashtags = (r: TagRun | null, on: boolean): Partial<JobDetails> => {
    if (off) return {};
    const plan = hashtagPlan(r, on);
    const res = syncHashtagLine(description, plan.tags, studio.hashtagLine);
    studio.set({ hashtagLine: res.line, hashtagKey: plan.key });
    return res.text !== description ? { description: res.text } : {};
  };
  const choose = (r: TagRun | null) => {
    studio.editJobDetails({ run: r, ...withHashtags(r, autoTags) });
    setPickRun(false);
  };
  const flipAutoTags = (on: boolean) => {
    setAutoHashtags(on);
    const patch = withHashtags(run, on);
    if (patch.description !== undefined) studio.editJobDetails(patch);
  };

  return (
    <View style={{ gap: 12 }}>
      <LockNote text={off ? t('studio.detailsSentNote') : t('studio.lockedNote')} status={status} error={sync === 'error' || sync === 'invalid'} />
      <View style={[{ gap: 12 }, off && { opacity: 0.55 }]}>
        <Field label={t('studio.title')} right={`${details.title.length}/100`}>
          <TextInput
            value={details.title}
            onChangeText={(v) => studio.editJobDetails({ title: v })}
            editable={!off}
            maxLength={100}
            style={s.input}
            placeholderTextColor={C.t3}
            accessibilityLabel={t('studio.videoTitle')}
          />
        </Field>
        <Field label={t('studio.thisVideoDesc')}>
          <TextInput
            value={details.description}
            onChangeText={(v) => studio.editJobDetails({ description: v })}
            editable={!off}
            multiline
            style={[s.input, s.multiline]}
            placeholder={t('studio.description')}
            placeholderTextColor={C.t3}
            accessibilityLabel={t('studio.thisVideoDesc')}
          />
        </Field>
        <Field
          label={t('studio.tags')}
          action={!off && !pickRun ? { label: t('studio.changeTags'), onPress: () => setPickRun(true) } : undefined}>
          {pickRun && !off ? (
            <TagRunPicker history={history} run={run} title={details.title} onChoose={choose} disabled={off} />
          ) : (
            <Text style={s.body} numberOfLines={2}>
              {run ? `${run.query} · ${run.tags.length === 1 ? t('studio.tagsOne') : t('studio.tagsOther', { count: run.tags.length })}` : t('studio.noTags')}
            </Text>
          )}
        </Field>
        <Locked on={off}>
          <AutoHashtagsRow on={autoTags} added={addedHashtags(description, studio.hashtagLine, autoTags)} onChange={flipAutoTags} />
        </Locked>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- Hashtags from the picked tags

/**
 * The hashtags the picked tags put in the description (their top 3, while the switch is on) and a
 * key for them: the description is only re-synced when the key changes.
 */
function hashtagPlan(run: TagRun | null, on: boolean) {
  const tags = on && run ? topHashtags(run.tags, run.scored_tags) : [];
  return { tags, key: `${on ? 'on' : 'off'}|${run?.id ?? ''}|${tags.join(' ')}` };
}

/** The hashtag line that was added, while it's still in the description. */
function addedHashtags(text: string, line: string, on: boolean) {
  return on && line && text.includes(line) ? line : '';
}

function AutoHashtagsRow({ on, added, onChange }: { on: boolean; added: string; onChange: (on: boolean) => void }) {
  const t = useT();
  return <ToggleRow label={t('studio.autoHashtags')} sub={added ? t('studio.autoHashtagsAdded', { tags: added }) : t('studio.autoHashtagsHint')} value={on} onChange={onChange} />;
}

// ---------------------------------------------------------------- Tag run picker

const TEMPLATE_PAGE = 20;

// One download per app session for every picker: the sets only change when the server does.
// A failed download is forgotten so Try again really asks again.
let templatesOnce: ReturnType<typeof api.tagTemplates> | null = null;
function loadTemplates() {
  templatesOnce ??= api.tagTemplates().catch((e: unknown) => {
    templatesOnce = null;
    throw e;
  });
  return templatesOnce;
}

// Lowercase latin words with accents dropped, so "Beyoncé" is found in "FREE beyonce type beat"
// and "Drake" isn't found in "Drakeo".
function wordsOf(text: string) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

type TagHistory = ReturnType<typeof useRequest<TagRun[]>>;

/**
 * Chooses the tag run for an upload: one of the producer's own runs, or a ready-made template
 * (one per artist or style, the same sets as the website's /type-beat-tags pages). A template is
 * copied into the history first, so the upload still points at a run id like any other run.
 */
function TagRunPicker({
  history,
  run,
  title,
  onChoose,
  disabled = false,
}: {
  history: TagHistory;
  run: TagRun | null;
  /** The video title (and beat name) the templates are matched against. */
  title: string;
  onChoose: (r: TagRun | null) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const [source, setSource] = useState<'mine' | 'templates'>('mine');
  const picked = (r: TagRun) => {
    history.setData((cur) => [r, ...(cur ?? []).filter((x) => x.id !== r.id)]);
    onChoose(r);
  };
  return (
    <Locked on={disabled}>
      <View style={{ gap: 10 }}>
        <Segmented
          compact
          value={source}
          onChange={setSource}
          options={[
            { value: 'mine', label: t('studio.tagSourceMine') },
            { value: 'templates', label: t('studio.tagSourceTemplates') },
          ]}
        />
        {source === 'mine' ? (
          <MyTagRuns history={history} run={run} onChoose={onChoose} />
        ) : (
          // Mounted only once Templates is opened, so the list is fetched lazily.
          <TemplateList run={run} title={title} onPicked={picked} />
        )}
      </View>
    </Locked>
  );
}

function Check({ on }: { on: boolean }) {
  const C = useColors();
  return on ? <Text style={{ color: C.text, fontSize: 15, fontFamily: F.mono }}>✓</Text> : <View />;
}

function MyTagRuns({ history, run, onChoose }: { history: TagHistory; run: TagRun | null; onChoose: (r: TagRun | null) => void }) {
  const t = useT();
  const runs = history.data ?? [];
  return (
    <ListGroup>
      {history.loading ? (
        <ListRow title={t('studio.loadingTagRuns')} last />
      ) : runs.length === 0 ? (
        <ListRow title={t('studio.noTagRuns')} subtitle={t('studio.generateTagsFirst')} last />
      ) : (
        [
          <ListRow key="none" title={t('studio.noTags')} right={<Check on={!run} />} onPress={() => onChoose(null)} />,
          ...runs.slice(0, 10).map((r, i, arr) => (
            <ListRow
              key={r.id}
              title={r.query}
              subtitle={r.tags.length === 1 ? t('studio.tagsOne') : t('studio.tagsOther', { count: r.tags.length })}
              last={i === arr.length - 1}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {r.template_slug ? <Pill label={t('studio.templateLabel')} tone="muted" /> : null}
                  <Check on={r.id === run?.id} />
                </View>
              }
              onPress={() => onChoose(r)}
            />
          )),
        ]
      )}
    </ListGroup>
  );
}

function TemplateList({ run, title, onPicked }: { run: TagRun | null; title: string; onPicked: (r: TagRun) => void }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const templates = useRequest(loadTemplates);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(TEMPLATE_PAGE);
  const [busy, setBusy] = useState<api.TagTemplate | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (tpl: api.TagTemplate) => {
    if (busy) return;
    setBusy(tpl);
    setError(null);
    try {
      onPicked(await api.applyTagTemplate(tpl.slug));
    } catch {
      // Server errors are English; this line is translated.
      setError(t('studio.templateFailed', { name: tpl.name }));
    } finally {
      setBusy(null);
    }
  };

  const raw = query.trim().toLowerCase();
  const q = wordsOf(query);
  const found = (tpl: api.TagTemplate) =>
    !raw || tpl.name.toLowerCase().includes(raw) || (!!q && (wordsOf(tpl.name).includes(q) || tpl.slug.includes(q.replace(/ /g, '-'))));
  // Whole words only: the artist or style has to be named in the title, not just share letters with it.
  const titleWords = ` ${wordsOf(title)} `;
  const inTitle = (tpl: api.TagTemplate) =>
    [wordsOf(tpl.name), tpl.slug.replace(/-/g, ' ')].some((w) => !!w && titleWords.includes(` ${w} `));
  const shown = (templates.data?.templates ?? []).filter(found);
  const matches = shown.filter(inTitle);
  const rest = shown.filter((tpl) => !inTitle(tpl));

  const row = (tpl: api.TagTemplate, last: boolean) => (
    <ListRow
      key={tpl.slug}
      title={tpl.name}
      subtitle={`${tpl.kind === 'artist' ? t('studio.templateArtist') : t('studio.templateStyle')} · ${
        tpl.tags.length === 1 ? t('studio.tagsOne') : t('studio.tagsOther', { count: tpl.tags.length })
      }`}
      last={last}
      right={busy?.slug === tpl.slug ? <ActivityIndicator color={C.t2} /> : <Check on={!!run?.template_slug && run.template_slug === tpl.slug} />}
      onPress={busy ? undefined : () => pick(tpl)}
    />
  );

  if (templates.loading) {
    return (
      <ListGroup>
        <ListRow title={t('studio.loadingTemplates')} right={<ActivityIndicator color={C.t2} />} last />
      </ListGroup>
    );
  }
  if (templates.error) {
    return (
      <View style={{ gap: 6 }}>
        <Text style={s.error}>{t('studio.templatesFailed')}</Text>
        <Button title={t('studio.tryAgain')} variant="secondary" size="sm" onPress={templates.reload} />
      </View>
    );
  }

  const visible = rest.slice(0, limit);
  return (
    <View style={{ gap: 10 }}>
      <TextInput
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setLimit(TEMPLATE_PAGE);
        }}
        style={s.input}
        placeholder={t('studio.searchTemplates')}
        placeholderTextColor={C.t3}
        accessibilityLabel={t('studio.searchTemplates')}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
      {busy ? (
        <Text style={s.hint} accessibilityLiveRegion="polite">
          {t('studio.addingTemplate', { name: busy.name })}
        </Text>
      ) : null}
      {error ? (
        <Text style={s.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      {shown.length === 0 ? (
        <Text style={s.hint}>{t('studio.noTemplateMatches', { query: query.trim() })}</Text>
      ) : null}

      {matches.length ? (
        <>
          <SectionLabel>{t('studio.templateMatchesTitle')}</SectionLabel>
          <ListGroup>{matches.map((tpl, i) => row(tpl, i === matches.length - 1))}</ListGroup>
        </>
      ) : null}

      {visible.length ? (
        <>
          {matches.length ? <SectionLabel>{t('studio.allTemplates')}</SectionLabel> : null}
          {/* Capped and paged instead of a FlatList: the picker sits inside the sheet's ScrollView. */}
          <ListGroup>{visible.map((tpl, i) => row(tpl, i === visible.length - 1))}</ListGroup>
        </>
      ) : null}
      {rest.length > limit ? (
        <Button title={t('studio.showMore', { count: rest.length - limit })} variant="plain" size="sm" onPress={() => setLimit((n) => n + TEMPLATE_PAGE)} />
      ) : null}
    </View>
  );
}

// Builds this video's description from the tag run (no credit): keywords, buy link, hashtags,
// then the chosen template. It lands in the box above, where it can still be edited.
function BuildDescription({ runId, beatName, templateId }: { runId: string; beatName: string; templateId: string | null }) {
  const s = useStyles();
  const t = useT();
  const studio = useStudio();
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<api.BuiltDescription | null>(null);
  const [error, setError] = useState<string | null>(null);
  const build = async () => {
    setBusy(true);
    setError(null);
    try {
      const built = await api.buildDescription({ tagId: runId, beatName, templateId });
      studio.set({ descText: built.content });
      setNotes(built);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('studio.buildDescFailed'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 6 }}>
      <Button title={busy ? t('studio.building') : t('studio.buildFromRun')} variant="secondary" size="sm" onPress={busy ? undefined : build} />
      <Text style={s.hint}>
        {error ??
          (notes
            ? [t('studio.hashtagsBytes', { count: notes.hashtags.length, bytes: notes.bytes }), ...notes.warnings].join('\n')
            : t('studio.buildDescHint'))}
      </Text>
    </View>
  );
}

// The video's language on YouTube; labels are translation keys.
const LANGUAGES = [
  { value: '', label: 'studio.langNotSet' },
  { value: 'en', label: 'studio.langEn' },
  { value: 'es', label: 'studio.langEs' },
  { value: 'pt', label: 'studio.langPt' },
  { value: 'fr', label: 'studio.langFr' },
  { value: 'de', label: 'studio.langDe' },
  { value: 'ja', label: 'studio.langJa' },
  { value: 'ko', label: 'studio.langKo' },
];
const SCHEDULE_HOURS = [9, 12, 15, 17, 18, 20, 22];
// {h} is the 12-hour clock, {h24} the 24-hour one; each language picks the one it uses.
const hourLabel = (t: TFn, h: number) => t(h < 12 ? 'studio.hourAm' : 'studio.hourPm', { h: h % 12 || 12, h24: h });
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

// Publishing extras: schedule, artist playlist, custom thumbnail and language. Times are this
// phone's local time; the server gets UTC and checks it again (15 minutes to 180 days out).
function PublishOptions({ hasRun }: { hasRun: boolean }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const studio = useStudio();
  const yt = useRequest(api.youtubeStatus);
  const playlistsAllowed = !!yt.data?.playlists_allowed;
  const thumbsAllowed = yt.data?.custom_thumbnails_allowed !== false;
  // "Now" is kept in state (renders stay pure) and moves on each minute, so passed times grey out.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const at = studio.publishAt ? new Date(studio.publishAt) : null;
  const days = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    return d;
  });
  const choose = (day: Date, hour: number) => {
    const next = new Date(day);
    next.setHours(hour, 0, 0, 0);
    studio.set({ publishAt: next.toISOString() });
  };
  const soonest = now + 15 * 60 * 1000;
  const firstOpenHour = (day: Date) => SCHEDULE_HOURS.find((h) => new Date(day).setHours(h, 0, 0, 0) > soonest);
  const toggleSchedule = (on: boolean) => {
    if (!on) return studio.set({ publishAt: null });
    choose(days[1], 18); // tomorrow, 6 PM
  };
  const problem = scheduleProblem(studio.publishAt, now);

  return (
    <View style={{ gap: 8 }}>
      <SectionLabel>{t('studio.publishing')}</SectionLabel>
      <View style={s.panel}>
        <TopLight />
        <View style={[s.optRow, s.divider]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.optTitle}>{t('studio.scheduleIt')}</Text>
            <Text style={s.hint}>
              {at
                ? problem ?? t('studio.goesPublic', { date: at.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), time: hourLabel(t, at.getHours()) })
                : t('studio.scheduleOff')}
            </Text>
          </View>
          <Switch value={!!at} onValueChange={toggleSchedule} accessibilityLabel={t('studio.scheduleIt')} />
        </View>
        {at ? (
          <View style={[s.optPick, s.divider]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chipRow}>
              {days.map((d, i) => {
                const open = firstOpenHour(d);
                const on = dayKey(d) === dayKey(at);
                return (
                  <OptChip
                    key={dayKey(d)}
                    label={i === 0 ? t('studio.today') : i === 1 ? t('studio.tomorrow') : `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${d.getDate()}`}
                    on={on}
                    disabled={open === undefined}
                    onPress={() => choose(d, SCHEDULE_HOURS.includes(at.getHours()) && new Date(d).setHours(at.getHours(), 0, 0, 0) > soonest ? at.getHours() : open!)}
                  />
                );
              })}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chipRow}>
              {SCHEDULE_HOURS.map((h) => (
                <OptChip
                  key={h}
                  label={hourLabel(t, h)}
                  on={at.getHours() === h}
                  disabled={new Date(at).setHours(h, 0, 0, 0) <= soonest}
                  onPress={() => choose(at, h)}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={[s.optRow, s.divider]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.optTitle, !playlistsAllowed && { color: C.t3 }]}>{t('studio.addToPlaylist')}</Text>
            <Text style={s.hint}>
              {!playlistsAllowed
                ? t('studio.allowPlaylists')
                : hasRun
                  ? t('studio.playlistHint')
                  : t('studio.pickRunForArtist')}
            </Text>
          </View>
          <Switch
            value={playlistsAllowed && studio.playlist}
            onValueChange={(playlist) => studio.set({ playlist })}
            disabled={!playlistsAllowed}
            accessibilityLabel={t('studio.addToPlaylist')}
          />
        </View>

        {thumbsAllowed ? (
          <View style={[s.optRow, s.divider]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.optTitle}>{t('studio.customThumb')}</Text>
              <Text style={[s.hint, studio.thumb?.status === 'error' && { color: C.danger }]} numberOfLines={2}>
                {!studio.thumb
                  ? t('studio.customThumbHint')
                  : studio.thumb.status === 'uploading'
                    ? t('studio.uploading')
                    : studio.thumb.status === 'error'
                      ? (studio.thumb.error ?? t('studio.uploadFailed'))
                      : studio.thumb.name}
              </Text>
            </View>
            {studio.thumb ? (
              <Button title={t('studio.remove')} variant="plain" size="sm" onPress={() => studio.set({ thumb: null })} />
            ) : (
              <Button title={t('studio.choose')} variant="secondary" size="sm" onPress={studio.pickThumb} />
            )}
          </View>
        ) : null}

        <View style={s.optPick}>
          <Text style={s.optTitle}>{t('studio.language')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chipRow}>
            {LANGUAGES.map((l) => (
              <OptChip key={l.value || 'none'} label={t(l.label)} on={studio.language === l.value} onPress={() => studio.set({ language: l.value })} />
            ))}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

function OptChip({ label, on, disabled, onPress }: { label: string; on: boolean; disabled?: boolean; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled }}
      hitSlop={4}
      style={({ pressed }) => [s.optChip, on && s.optChipOn, disabled && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}>
      <Text style={[s.optChipText, on && s.optChipTextOn]}>{label}</Text>
    </Pressable>
  );
}

// Title ideas from the chosen tag run's best keywords; tap one to use it.
function TitleIdeas({ runId, beatName, onPick }: { runId: string; beatName: string; onPick: (title: string) => void }) {
  const s = useStyles();
  const t = useT();
  const [ideas, setIdeas] = useState<api.TitleIdea[] | null>(null);
  const [error, setError] = useState(false);
  // A title step from your plan ("Lead 3 titles with ...") shows here, where titles are written.
  const { plan } = usePlan();
  const titleStep = plan?.steps.find((st) => (st.kind === 'title_formula' || st.kind === 'title_pair') && !st.done);

  useEffect(() => {
    let alive = true;
    api.titleIdeas(runId, beatName).then(
      (r) => {
        if (!alive) return;
        setIdeas(r.titles);
        setError(false);
      },
      () => alive && setError(true),
    );
    return () => {
      alive = false;
    };
  }, [runId, beatName]);

  if (error || !ideas?.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <SectionLabel>{t('studio.titleIdeas')}</SectionLabel>
      {titleStep ? (
        <Text style={s.planHint}>
          {t('studio.proMove', { name: plan!.pro_name, step: titleStep.text, count: titleStep.count ?? 0, target: titleStep.target })}
        </Text>
      ) : null}
      <View style={s.panel}>
        <TopLight />
        {ideas.map((idea, i) => (
          <Pressable
            key={idea.title}
            onPress={() => onPick(idea.title)}
            style={({ pressed }) => [s.idea, i < ideas.length - 1 && s.divider, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityHint={t('studio.useAsTitle')}>
            <Text style={s.ideaTitle}>{idea.title}</Text>
            <Text style={s.mono}>
              {idea.score != null ? `${t('studio.ideaScore', { score: idea.score })} · ` : ''}
              {idea.keywords.length === 1 ? t('studio.keywordsOne') : t('studio.keywordsOther', { count: idea.keywords.length })} · {idea.length}/100
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// Live checks on the typed title, a moment after typing stops: artist first, length,
// the run's top keyword, the beat name. Hidden until there is a title, and if the server can't score it.
function TitleChecks({ title, runId }: { title: string; runId?: string }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  // Keep the last good result on screen while a new check is on its way, so it doesn't flicker.
  const [result, setResult] = useState<api.TitleScore | null>(null);
  const trimmed = title.trim();

  useEffect(() => {
    if (!trimmed) return;
    let alive = true;
    const timer = setTimeout(() => {
      api.scoreTitle(trimmed, runId).then(
        (r) => alive && setResult(r),
        () => alive && setResult(null),
      );
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [trimmed, runId]);

  if (!trimmed || !result?.checks) return null;
  const misses = result.checks.filter((c) => !c.ok);
  return (
    <View style={[s.panel, s.checks]} accessibilityLabel={t('studio.titleScoreA11y', { score: result.score })}>
      <TopLight />
      <Text style={s.checkScore}>
        {t('studio.titleScore')} <Text style={s.checkScoreNum}>{result.score}</Text>
        {misses.length ? '' : ` · ${t('studio.looksGood')}`}
      </Text>
      {result.checks.map((c) => (
        <View key={c.id} style={s.checkRow}>
          <Text style={[s.checkMark, { color: c.ok ? C.acc : C.t3 }]}>{c.ok ? '✓' : '·'}</Text>
          <Text style={[s.checkText, { color: c.ok ? C.t3 : C.text }]}>{c.message}</Text>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- Image

type Undo = { canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void; begin: () => void };

/**
 * Move, size, rotate and flip the artwork, like the website's free transform. Dragging and
 * pinching in the preview does the same; `fill` is the size that covers the whole frame.
 */
export function ImageTab({ undo, fill }: { undo: Undo; fill: number }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const studio = useStudio();
  const [locked, setLocked] = useState(() => Math.abs(studio.scaleX - studio.scaleY) < 0.001);
  const tf: Transform = { scaleX: studio.scaleX, scaleY: studio.scaleY, posX: studio.posX, posY: studio.posY, rotation: studio.rotation, flipH: studio.flipH, flipV: studio.flipV };
  const apply = (patch: Partial<Transform>) => studio.set(clampTransform({ ...tf, ...patch }));
  const now = (patch: Partial<Transform>) => {
    undo.begin();
    apply(patch);
  };
  const size = (v: number) => {
    const ratio = studio.scaleX > 0 ? studio.scaleY / studio.scaleX : 1;
    apply({ scaleX: v, scaleY: v * ratio });
  };

  return (
    <>
      <View style={s.headRow}>
        <Text style={s.hint}>{studio.image ? t('studio.imageHint') : t('studio.addArtworkFirstDetails')}</Text>
        <IconButton label={t('studio.undo')} disabled={!undo.canUndo} onPress={undo.undo} d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3" />
        <IconButton label={t('studio.redo')} disabled={!undo.canRedo} onPress={undo.redo} d="M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3" />
      </View>
      <View style={s.grid4}>
        <Chip label={t('studio.fit')} on={false} onPress={() => now(FIT)} />
        <Chip label={t('studio.fill')} on={false} onPress={() => now({ ...FIT, scaleX: fill, scaleY: fill })} />
        <Chip label={t('studio.flipH')} on={studio.flipH} onPress={() => now({ flipH: !studio.flipH })} />
        <Chip label={t('studio.flipV')} on={studio.flipV} onPress={() => now({ flipV: !studio.flipV })} />
      </View>
      {locked ? (
        <SliderField label={t('studio.size')} value={studio.scaleX} display={`${studio.scaleX.toFixed(2)}×`} min={0.1} max={3} step={0.01} onStart={undo.begin} onChange={size} />
      ) : (
        <View style={s.two}>
          <SliderField half label={t('studio.width')} value={studio.scaleX} display={`${studio.scaleX.toFixed(2)}×`} min={0.1} max={3} step={0.01} onStart={undo.begin} onChange={(v) => apply({ scaleX: v })} />
          <SliderField half label={t('studio.height')} value={studio.scaleY} display={`${studio.scaleY.toFixed(2)}×`} min={0.1} max={3} step={0.01} onStart={undo.begin} onChange={(v) => apply({ scaleY: v })} />
        </View>
      )}
      <ToggleRow
        label={t('studio.keepProportions')}
        value={locked}
        onChange={(v) => {
          setLocked(v);
          if (v && studio.scaleX !== studio.scaleY) now({ scaleY: studio.scaleX });
        }}
      />
      <SliderField label={t('studio.rotation')} value={studio.rotation} display={`${Math.round(studio.rotation)}°`} min={-180} max={180} step={1} onStart={undo.begin} onChange={(v) => apply({ rotation: v })} />
      <View style={s.two}>
        <SliderField half label={t('studio.leftRight')} value={studio.posX} display={`${Math.round(studio.posX * 50)}%`} min={-1} max={1} step={0.01} onStart={undo.begin} onChange={(v) => apply({ posX: v })} />
        <SliderField half label={t('studio.downUp')} value={-studio.posY} display={`${Math.round(-studio.posY * 50)}%`} min={-1} max={1} step={0.01} onStart={undo.begin} onChange={(v) => apply({ posY: -v })} />
      </View>
      {studio.posX || studio.posY ? <Button title={t('studio.centerArt')} variant="plain" size="sm" onPress={() => now({ posX: 0, posY: 0 })} /> : null}
      {!studio.image ? null : <Text style={[s.hint, { color: C.t3 }]}>{t('studio.exactLayout')}</Text>}
    </>
  );
}

// ---------------------------------------------------------------- Video

// sub is a translation key.
const SHAPES: { value: Aspect; label: string; sub: string; w: number; h: number }[] = [
  { value: '16:9', label: '16:9', sub: 'studio.shapeYoutube', w: 22, h: 12.4 },
  { value: '9:16', label: '9:16', sub: 'studio.shapeShorts', w: 9.6, h: 17 },
  { value: '1:1', label: '1:1', sub: 'studio.shapeSquare', w: 15, h: 15 },
  { value: '4:5', label: '4:5', sub: 'studio.shapePortrait', w: 13, h: 16.25 },
];

export function VideoTab() {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const studio = useStudio();
  const sub = useSubscription();
  const paid = !sub || sub.is_subscribed;
  const animated = /\.gif$/i.test(studio.image?.name ?? '');
  const fpsNote = studio.viz.enabled
    ? t('studio.fpsViz')
    : animated && studio.fps === '2'
      ? t('studio.fpsChoppy')
      : !animated && studio.fps !== '2'
        ? t('studio.fpsStill')
        : studio.fps === '2'
          ? t('studio.fpsFastest')
          : t('studio.fpsSmooth');

  return (
    <>
      <SectionLabel>{t('studio.shape')}</SectionLabel>
      <View style={s.grid4}>
        {SHAPES.map((sh) => {
          const on = studio.format === sh.value;
          return (
            <Pressable
              key={sh.value}
              onPress={() => studio.set({ format: sh.value })}
              style={({ pressed }) => [s.tile, on && s.tileOn, pressed && { opacity: 0.7 }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${sh.label} ${t(sh.sub)}`}>
              <View style={{ height: 22, justifyContent: 'center' }}>
                <View style={{ width: sh.w, height: sh.h, borderRadius: 2.5, borderWidth: 1.6, borderColor: on ? C.acc : C.t2 }} />
              </View>
              <Text style={[s.tileLabel, on && { color: C.text }]}>{sh.label}</Text>
              <Text style={s.tileSub}>{t(sh.sub)}</Text>
            </Pressable>
          );
        })}
      </View>

      <SectionLabel>{t('studio.background')}</SectionLabel>
      <View style={s.grid3}>
        {(['black', 'white', 'blurred'] as const).map((bg) => {
          const on = studio.bg === bg;
          return (
            <Pressable
              key={bg}
              onPress={() => studio.set({ bg })}
              style={({ pressed }) => [s.tile, s.bgTile, on && s.tileOn, pressed && { opacity: 0.7 }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={bg === 'blurred' ? t('studio.bgBlurred') : bg === 'white' ? t('studio.bgWhite') : t('studio.bgBlack')}>
              <View style={[s.swatch, { backgroundColor: bg === 'white' ? '#FFFFFF' : '#000000' }]}>
                {bg === 'blurred' && studio.image ? <Image source={{ uri: studio.image.uri }} style={{ flex: 1 }} contentFit="cover" blurRadius={8} /> : null}
                {bg === 'blurred' && !studio.image ? <View style={{ flex: 1, backgroundColor: '#3b2f6b' }} /> : null}
              </View>
              <Text style={[s.tileLabel, on && { color: C.text }]}>{bg === 'blurred' ? t('studio.bgBlurred') : bg === 'white' ? t('studio.bgWhite') : t('studio.bgBlack')}</Text>
            </Pressable>
          );
        })}
      </View>

      <Field label={t('studio.frameRate')}>
        <Segmented
          value={studio.viz.enabled && studio.fps === '2' ? '30' : studio.fps}
          onChange={(fps) => studio.set({ fps: studio.viz.enabled && fps === '2' ? '30' : fps })}
          options={[
            { value: '2', label: '2 fps' },
            { value: '30', label: '30 fps' },
            { value: '60', label: '60 fps' },
          ]}
        />
      </Field>
      <Text style={s.hint}>{fpsNote}</Text>

      <ToggleRow
        label={t('studio.removeWatermark')}
        sub={paid ? t('studio.removeWatermarkHint') : t('studio.plusAndPro')}
        value={paid && studio.noWatermark}
        onChange={(v) => {
          if (v && !paid) {
            openPaywall('needs_plan', t('studio.watermarkNeedsPlan'));
            return;
          }
          studio.set({ noWatermark: v });
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------- Visualizer

export function VizTab() {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const studio = useStudio();
  const sub = useSubscription();
  const { viz, setViz } = studio;
  const proAllowed = !sub || sub.is_subscribed;
  const current = VIZ_STYLES.find((st) => st.mode === viz.mode) ?? VIZ_STYLES[0];
  const legacy = isLegacyStyle(viz.mode);
  const look = lookOf(viz);
  const center = hasCenter(viz.mode);
  // Contour, the text style: your text in a font you pick, solid or a top-to-bottom gradient.
  const { user } = useAuth();
  const textStyle = isTextStyle(viz.mode);
  const text = textSettingsOf(viz, user);

  return (
    <>
      <ToggleRow
        label={t('studio.tabViz')}
        sub={viz.enabled ? (current.pro ? t('studio.styleNamePremium', { name: current.name }) : current.name) : t('studio.vizHint')}
        value={viz.enabled}
        onChange={(v) => setViz({ enabled: v })}
      />
      {!viz.enabled ? null : (
        <>
          {[false, true].map((pro) => (
            <View key={String(pro)} style={{ gap: 8 }}>
              <Text style={s.label}>{pro ? (proAllowed ? t('studio.premium') : t('studio.premiumPlusPro')) : t('studio.freeStyles')}</Text>
              <View style={s.vizGrid}>
                {VIZ_STYLES.filter((st) => st.pro === pro).map((st) => {
                  const active = st.mode === viz.mode;
                  return (
                    <Pressable
                      key={st.mode}
                      onPress={() => studio.pickVizStyle(st.mode)}
                      style={({ pressed }) => [s.vizTile, active && s.tileOn, pressed && { opacity: 0.7 }]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={st.pro && !proAllowed ? t('studio.premiumStyleA11y', { name: st.name }) : st.name}>
                      {st.icon ? <Image source={{ uri: iconUrl(st.mode) }} style={s.vizIcon} contentFit="contain" /> : <View style={s.vizIcon} />}
                      <Text style={[s.vizName, active && { color: C.text }]} numberOfLines={1}>
                        {st.name}
                      </Text>
                      {st.pro && !proAllowed ? (
                        <View style={s.lock}>
                          <Svg width={9} height={10} viewBox="0 0 12 14">
                            <Path d="M3 6V4a3 3 0 016 0v2M2 6h8v7H2z" fill="none" stroke={C.t2} strokeWidth={1.6} strokeLinejoin="round" />
                          </Svg>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
          <Text style={s.hint}>
            {t('studio.styleResets')}
            {current.pro && !proAllowed ? ` ${t('studio.tryPremium')}` : ''}
          </Text>

          {textStyle ? (
            <Group title={t('studio.contourText')}>
              <Field label={t('studio.contourText')} right={`${text.text.length}/${TEXT_MAX_LENGTH}`}>
                <TextInput
                  value={text.text}
                  onChangeText={(v) => setViz({ text: v.slice(0, TEXT_MAX_LENGTH) })}
                  maxLength={TEXT_MAX_LENGTH}
                  style={s.input}
                  placeholder={TEXT_PLACEHOLDER}
                  placeholderTextColor={C.t3}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  accessibilityLabel={t('studio.contourText')}
                />
              </Field>
              <Text style={s.hint}>{t('studio.contourTextHint')}</Text>
              <Text style={s.label}>{t('studio.contourFont')}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {TEXT_FONTS.map((f) => (
                  <Chip key={f.family} label={f.name} on={f.family === text.font} onPress={() => setViz({ font: f.family })} />
                ))}
              </View>
              <Segmented<TextFill>
                compact
                value={text.textFill}
                onChange={(textFill) => setViz({ textFill })}
                options={[
                  { value: 'solid', label: t('studio.contourSolid') },
                  { value: 'gradient', label: t('studio.contourGradient') },
                ]}
              />
              {text.textFill === 'gradient' ? (
                <>
                  <Text style={s.label}>{t('studio.contourColour2')}</Text>
                  <ColourRow colours={TEXT_COLOURS_2} value={text.textColor2} onChange={(textColor2) => setViz({ textColor2 })} />
                  <Text style={s.hint}>{t('studio.contourColour2Hint')}</Text>
                </>
              ) : null}
            </Group>
          ) : null}

          <Group title={t('studio.look')}>
            {legacy ? <ToggleRow label={t('studio.rainbow')} sub={t('studio.rainbowHint')} value={look.rainbow} onChange={(rainbow) => setViz({ rainbow })} /> : null}
            {!(legacy && look.rainbow) ? (
              <>
                <Text style={s.label}>{current.pro ? t('studio.mainColour') : t('studio.colour')}</Text>
                <ColourRow colours={COLOURS} value={viz.color} onChange={(color) => setViz({ color })} />
              </>
            ) : null}
            {(current.pro && !textStyle) || legacy ? (
              <>
                <Text style={s.label}>{current.pro ? t('studio.secondColour') : t('studio.glowColour')}</Text>
                <ColourRow colours={COLOURS_2} value={viz.color2} onChange={(color2) => setViz({ color2 })} />
              </>
            ) : null}
            <SliderField label={t('studio.reactivity')} value={viz.intensity} display={`${viz.intensity.toFixed(2)}×`} min={0.5} max={2} step={0.05} onChange={(intensity) => setViz({ intensity })} />
            {!legacy ? (
              <>
                <SliderField label={t('studio.shadow')} value={look.shadow} display={look.shadow ? `${Math.round(look.shadow * 100)}%` : t('studio.off')} min={0} max={1} step={0.05} onChange={(shadow) => setViz({ shadow })} />
                <Text style={s.hint}>{t('studio.shadowHint')}</Text>
                <SliderField label={t('studio.glow')} value={look.glow} display={look.glow ? `${Math.round(look.glow * 100)}%` : t('studio.off')} min={0} max={1} step={0.05} onChange={(glow) => setViz({ glow })} />
                <SliderField label={t('studio.opacity')} value={look.opacity} display={`${Math.round(look.opacity * 100)}%`} min={0.2} max={1} step={0.05} onChange={(opacity) => setViz({ opacity })} />
                <SliderField label={t('studio.thickness')} value={look.thickness} display={`${look.thickness.toFixed(1)}×`} min={0.5} max={3} step={0.1} onChange={(thickness) => setViz({ thickness })} />
              </>
            ) : null}
          </Group>

          {/* Any style: move, size and turn it on the video, like the artwork. */}
          <Group title={t('studio.vizPosition')}>
            <View style={s.two}>
              <SliderField half label={t('studio.leftRight')} value={look.x} display={`${Math.round(look.x * 50)}%`} min={-1.5} max={1.5} step={0.01} onChange={(x) => setViz({ x })} />
              <SliderField half label={t('studio.downUp')} value={-look.y} display={`${Math.round(-look.y * 50)}%`} min={-1.5} max={1.5} step={0.01} onChange={(v) => setViz({ y: -v })} />
            </View>
            <SliderField label={t('studio.size')} value={look.size} display={`${Math.round(look.size * 100)}%`} min={0.3} max={2.5} step={0.05} onChange={(size) => setViz({ size })} />
            <SliderField
              label={t('studio.rotation')}
              value={look.rot}
              display={`${Math.round(look.rot)}°`}
              min={-180}
              max={180}
              step={1}
              onChange={(v) => {
                // Clicks straight near 0°, 90°, 180° and -90°, like the website.
                const near = Math.round(v / 90) * 90;
                setViz({ rot: Math.abs(v - near) <= 3 ? near : v });
              }}
            />
            {look.x || look.y || look.rot || look.size !== 1 ? (
              <Button title={t('studio.vizResetPlace')} variant="plain" size="sm" onPress={() => setViz({ x: 0, y: 0, rot: 0, size: 1 })} />
            ) : null}
          </Group>

          {center ? (
            <Group title={t('studio.logo')}>
              <Segmented<CenterFill>
                compact
                value={look.center}
                onChange={(c) => setViz({ center: c })}
                options={[
                  { value: 'image', label: t('studio.picture') },
                  { value: 'color', label: t('studio.colour') },
                  { value: 'transparent', label: t('studio.seeThrough') },
                ]}
              />
              {look.center === 'image' ? (
                <View style={s.headRow}>
                  <Text style={[s.body, { flex: 1 }]} numberOfLines={1}>
                    {studio.logo ? studio.logo.name : t('studio.yourArtwork')}
                  </Text>
                  {studio.logo ? <Button title={t('studio.useArtwork')} variant="plain" size="sm" onPress={() => studio.set({ logo: null })} /> : null}
                  <Button title={studio.logo ? t('studio.change') : t('studio.chooseLogo')} variant="secondary" size="sm" onPress={studio.pickLogo} />
                </View>
              ) : null}
              {look.center === 'color' ? (
                <>
                  <Text style={s.label}>{t('studio.fillColour')}</Text>
                  <ColourRow colours={COLOURS} value={look.centerColor} onChange={(centerColor) => setViz({ centerColor })} />
                </>
              ) : null}
              {look.center !== 'transparent' ? <ToggleRow label={t('studio.logoOutline')} value={look.outline} onChange={(outline) => setViz({ outline })} /> : null}
            </Group>
          ) : null}

          <Group title={t('studio.effects')}>
            {legacy ? (
              <>
                <ToggleRow label={t('studio.stars')} sub={t('studio.starsHint')} value={look.stars} onChange={(stars) => setViz({ stars })} />
                <SliderField label={t('studio.shake')} value={look.shake} display={look.shake ? `${look.shake.toFixed(2)}×` : t('studio.off')} min={0} max={2} step={0.05} onChange={(shake) => setViz({ shake })} />
                <ToggleRow label={t('studio.flash')} value={look.flash} onChange={(flash) => setViz({ flash })} />
              </>
            ) : null}
            <SliderField label={t('studio.kickZoom')} value={look.zoom} display={look.zoom ? `${Math.round(look.zoom * 100)}%` : t('studio.off')} min={0} max={1} step={0.05} onChange={(zoom) => setViz({ zoom })} />
            <ToggleRow label={t('studio.vignette')} value={look.vignette} onChange={(vignette) => setViz({ vignette })} />
            <SliderField label={t('studio.brightness')} value={look.brightness} display={`${Math.round(look.brightness * 100)}%`} min={0.2} max={1} step={0.05} onChange={(brightness) => setViz({ brightness })} />
          </Group>
          <Text style={s.hint}>{t('studio.rendersOnPhone')}</Text>
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------- AI checks

export type AiResults = { analysis: api.BeatAnalysis | null; thumb: api.ThumbnailCheck | null };

export function AiTab({ results, setResults }: { results: AiResults; setResults: (r: AiResults) => void }) {
  const s = useStyles();
  const t = useT();
  const studio = useStudio();
  const { run } = useDraft();
  const yt = useRequest(api.youtubeStatus);
  const [busy, setBusy] = useState<'analysis' | 'thumb' | null>(null);
  const [error, setError] = useState<{ which: 'analysis' | 'thumb'; message: string } | null>(null);
  const title = studio.title.trim();
  const tags = run?.tags ?? [];
  const description = studio.finalDescription.trim();

  const analysisNeeds = !title ? t('studio.needTitle') : !tags.length ? t('studio.needTags') : null;
  const thumbNeeds = studio.image?.status !== 'ready' ? t('studio.needArtwork') : !title ? t('studio.needTitle') : !tags.length ? t('studio.needTags') : !description ? t('studio.needDescription') : null;

  const analyse = async () => {
    if (analysisNeeds || busy || !requirePro()) return;
    setBusy('analysis');
    setError(null);
    try {
      const analysis = await api.analyzeBeat({ title, tags, description, channel_name: yt.data?.name ?? '' });
      setResults({ ...results, analysis });
    } catch (e) {
      setError({ which: 'analysis', message: e instanceof Error ? e.message : t('studio.checkFailed') });
    } finally {
      setBusy(null);
    }
  };

  const checkThumb = async () => {
    if (thumbNeeds || busy || !studio.image?.fileId) return;
    setBusy('thumb');
    setError(null);
    try {
      const thumb = await api.checkThumbnail({ imageFileId: studio.image.fileId, title, tags, description });
      setResults({ ...results, thumb });
    } catch (e) {
      setError({ which: 'thumb', message: e instanceof Error ? e.message : t('studio.checkFailed') });
    } finally {
      setBusy(null);
    }
  };

  const a = results.analysis;
  const th = results.thumb;
  return (
    <>
      <View style={s.panelPad}>
        <TopLight />
        <View style={s.headRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.cardTitle}>{t('studio.titleAndTags')}</Text>
            <Text style={s.hint}>{t('studio.titleAndTagsHint')}</Text>
          </View>
          {a ? <Score value={a.overall_score} /> : null}
        </View>
        {a ? (
          <View style={{ gap: 10 }}>
            {a.predicted_performance ? <Fact label={t('studio.likely')} value={a.predicted_performance} /> : null}
            {a.title_diagnosis ? <Text style={s.body}>{a.title_diagnosis}</Text> : null}
            {a.better_title_angles?.length ? (
              <View style={{ gap: 6 }}>
                <Text style={s.label}>{t('studio.betterTitles')}</Text>
                {a.better_title_angles.slice(0, 4).map((angle) => (
                  <Pressable key={angle} onPress={() => studio.set({ title: angle.slice(0, 100) })} style={({ pressed }) => [s.suggestion, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityHint={t('studio.useAsTitle')}>
                    <Text style={s.body}>{angle}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Bullets items={a.suggestions} />
            {a.tag_strategy ? <Fact label={t('studio.tags')} value={a.tag_strategy} /> : null}
          </View>
        ) : null}
        {error?.which === 'analysis' ? <Text style={s.error}>{error.message}</Text> : null}
        {analysisNeeds ? <Text style={s.hint}>{analysisNeeds}</Text> : null}
        <Button title={busy === 'analysis' ? t('studio.checking') : a ? t('studio.checkAgain') : t('studio.checkTitleTags')} variant="secondary" size="md" onPress={analysisNeeds || busy ? undefined : analyse} />
      </View>

      <View style={s.panelPad}>
        <TopLight />
        <View style={s.headRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.cardTitle}>{t('studio.thumbnail')}</Text>
            <Text style={s.hint}>{t('studio.thumbnailHint')}</Text>
          </View>
          {th ? <Score value={th.score} /> : null}
        </View>
        {th ? (
          <View style={{ gap: 10 }}>
            {th.verdict ? <Text style={s.body}>{th.verdict}</Text> : null}
            {th.ctr_risk ? <Fact label={t('studio.clickRisk')} value={th.ctr_risk} /> : null}
            <Bullets items={th.issues} />
            <Bullets items={th.suggestions} />
            {th.text_overlay_suggestion ? <Fact label={t('studio.textOnIt')} value={th.text_overlay_suggestion} /> : null}
          </View>
        ) : null}
        {error?.which === 'thumb' ? <Text style={s.error}>{error.message}</Text> : null}
        {thumbNeeds ? <Text style={s.hint}>{thumbNeeds}</Text> : null}
        <Button title={busy === 'thumb' ? t('studio.checking') : th ? t('studio.checkAgain') : t('studio.checkThumb')} variant="secondary" size="md" onPress={thumbNeeds || busy ? undefined : checkThumb} />
      </View>
      {busy ? <ActivityIndicator style={{ alignSelf: 'center' }} /> : null}
    </>
  );
}

function Score({ value }: { value: number }) {
  const C = useColors();
  const s = useStyles();
  const tone = value >= 75 ? C.acc : value >= 50 ? C.warn : C.danger;
  return (
    <View style={[s.score, { borderColor: tone }]}>
      <Text style={[s.scoreText, { color: tone }]}>{Math.round(value)}</Text>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const s = useStyles();
  return (
    <Text style={s.body}>
      <Text style={{ ...font('600') }}>{label}: </Text>
      {value}
    </Text>
  );
}

function Bullets({ items }: { items?: string[] }) {
  const s = useStyles();
  if (!items?.length) return null;
  return (
    <View style={{ gap: 6 }}>
      {items.slice(0, 5).map((it) => (
        <View key={it} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={s.body}>•</Text>
          <Text style={[s.body, { flex: 1 }]}>{it}</Text>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- Small controls

function FileRow({ label, hint, slot, onPick, last }: { label: string; hint: string; slot: FileSlot | null; onPick: () => void; last?: boolean }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const value = !slot ? hint : slot.status === 'uploading' ? t('studio.uploading') : slot.status === 'error' ? (slot.error ?? t('studio.uploadFailed')) : slot.name;
  return (
    <Pressable
      onPress={onPick}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${slot ? value : t('studio.chooseFile')}`}
      style={({ pressed }) => [s.row, last && { borderBottomWidth: 0 }, pressed && { backgroundColor: C.card2 }]}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={[s.rowMono, !slot && { color: C.t3 }, slot?.status === 'error' && { color: C.danger }]} numberOfLines={1}>
        {value}
      </Text>
      {slot?.status === 'uploading' ? (
        <ActivityIndicator color={C.t2} size="small" />
      ) : slot?.status === 'ready' ? (
        <View style={s.dot} accessibilityLabel={t('studio.uploaded')} />
      ) : (
        <Text style={s.choose}>{slot ? t('studio.retry') : t('studio.choose')}</Text>
      )}
    </Pressable>
  );
}

function PickRow({ label, value, onPress, open, last }: { label: string; value: string; onPress: () => void; open: boolean; last?: boolean }) {
  const C = useColors();
  const s = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => [s.row, last && { borderBottomWidth: 0 }, pressed && { backgroundColor: C.card2 }]}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[s.chevron, open && { transform: [{ rotate: '90deg' }] }]}>›</Text>
    </Pressable>
  );
}

function Field({ label, right, action, children, style }: { label: string; right?: string; action?: { label: string; onPress: () => void }; children: ReactNode; style?: object }) {
  const s = useStyles();
  return (
    <View style={[{ gap: 6 }, style]}>
      <View style={s.fieldHead}>
        <Text style={s.label}>{label}</Text>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          {action ? (
            <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="button">
              <Text style={s.link}>{action.label}</Text>
            </Pressable>
          ) : null}
          {right ? <Text style={s.mono}>{right}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.group}>
      <Text style={s.groupTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.chip, on && s.tileOn, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <Text style={s.chipText}>{label}</Text>
    </Pressable>
  );
}

function IconButton({ label, d, onPress, disabled }: { label: string; d: string; onPress: () => void; disabled?: boolean }) {
  const C = useColors();
  const s = useStyles();
  return (
    <Pressable onPress={disabled ? undefined : onPress} style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}>
      <Svg width={15} height={15} viewBox="0 0 24 24">
        <Path d={d} fill="none" stroke={disabled ? C.t3 : C.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

export function ToggleRow({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  const C = useColors();
  const s = useStyles();
  return (
    <View style={s.toggleRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.body}>{label}</Text>
        {sub ? <Text style={s.hint}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: C.card2, true: C.acc }} thumbColor="#FFFFFF" ios_backgroundColor={C.card2} accessibilityLabel={label} />
    </View>
  );
}

function ColourRow({ colours, value, onChange }: { colours: string[]; value: string; onChange: (c: string) => void }) {
  const C = useColors();
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
      {colours.map((c) => {
        const on = c.toLowerCase() === value.toLowerCase();
        return (
          <Pressable
            key={c}
            onPress={() => onChange(c)}
            hitSlop={4}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t('studio.colourA11y', { colour: c })}
            style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c, borderWidth: on ? 2.5 : 1, borderColor: on ? C.text : C.line }}
          />
        );
      })}
    </View>
  );
}

function SliderField(props: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  half?: boolean;
  onStart?: () => void;
  onChange: (v: number) => void;
}) {
  const C = useColors();
  return (
    <View style={[{ gap: 2 }, props.half ? { flex: 1 } : null]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: C.t2, fontSize: 12.5, ...font() }}>{props.label}</Text>
        <Text style={{ color: C.text, fontSize: 12, fontFamily: F.mono }}>{props.display}</Text>
      </View>
      <Slider
        value={Math.min(props.max, Math.max(props.min, props.value))}
        minimumValue={props.min}
        maximumValue={props.max}
        step={props.step}
        onSlidingStart={props.onStart}
        onValueChange={props.onChange}
        minimumTrackTintColor={C.acc}
        maximumTrackTintColor={C.card2}
        thumbTintColor="#FFFFFF"
        accessibilityLabel={props.label}
      />
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  panel: { borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: C.card2, overflow: 'hidden' },
  panelPad: { borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: C.card2, padding: 14, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 48, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  rowLabel: { width: 84, color: C.t2, fontSize: 14, ...font() },
  rowValue: { flex: 1, color: C.text, fontSize: 15, ...font() },
  rowMono: { flex: 1, color: C.text, fontSize: 13, fontFamily: F.mono },
  chevron: { color: C.t3, fontSize: 16, width: 14, textAlign: 'center' },
  choose: { color: C.text, fontSize: 13, ...font('500') },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.acc },
  fieldHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: C.t2, fontSize: 12.5, ...font('500') },
  link: { color: C.text, fontSize: 12.5, textDecorationLine: 'underline', ...font('500') },
  mono: { color: C.t3, fontSize: 11.5, fontFamily: F.mono },
  input: {
    minHeight: 46,
    borderRadius: R.ctl,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card2,
    color: C.text,
    paddingHorizontal: 12,
    fontSize: 16,
    ...font(),
  },
  multiline: { minHeight: 120, maxHeight: 220, paddingTop: 12, paddingBottom: 12, fontSize: 14.5, lineHeight: 20, textAlignVertical: 'top' },
  two: { flexDirection: 'row', gap: 10 },
  hint: { color: C.t3, fontSize: 12, lineHeight: 17, flexShrink: 1, ...font() },
  body: { color: C.text, fontSize: 14, lineHeight: 20, ...font() },
  error: { color: C.danger, fontSize: 12.5, lineHeight: 17, ...font() },
  planHint: { color: C.acc, fontSize: 12.5, lineHeight: 17, ...font() },
  idea: { paddingHorizontal: 14, paddingVertical: 11, gap: 3 },
  divider: { borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  ideaTitle: { color: C.text, fontSize: 14.5, lineHeight: 20, ...font() },
  checks: { paddingHorizontal: 14, paddingVertical: 12, gap: 6 },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56 },
  optPick: { paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
  optTitle: { color: C.text, fontSize: 15, ...font() },
  chipRow: { gap: 8, paddingHorizontal: 14 },
  // Chip rows scroll edge to edge of the panel instead of stopping at its padding.
  chipScroll: { marginHorizontal: -14 },
  optChip: { height: 34, paddingHorizontal: 13, borderRadius: R.chip, borderWidth: 1, borderColor: C.line, justifyContent: 'center' },
  optChipOn: { borderColor: C.accLine, backgroundColor: C.accSoft },
  optChipText: { color: C.t2, fontSize: 13.5, ...font('500') },
  optChipTextOn: { color: C.acc, ...font('600') },
  checkScore: { color: C.t2, fontSize: 13, ...font() },
  checkScoreNum: { color: C.text, fontSize: 13, fontFamily: F.mono },
  checkRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  checkMark: { width: 14, fontSize: 13, lineHeight: 18, fontFamily: F.mono },
  checkText: { flex: 1, fontSize: 12.5, lineHeight: 18, ...font() },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grid4: { flexDirection: 'row', gap: 8 },
  grid3: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, height: 40, borderRadius: R.ctl, borderWidth: 1, borderColor: C.line, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  chipText: { color: C.text, fontSize: 13, ...font('500') },
  iconBtn: { width: 34, height: 34, borderRadius: R.ctl, borderWidth: 1, borderColor: C.line, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  tile: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: R.ctl, borderWidth: 1, borderColor: C.line, backgroundColor: C.card2 },
  tileOn: { borderColor: C.acc, backgroundColor: C.accSoft },
  tileLabel: { color: C.t2, fontSize: 12.5, ...font('500') },
  tileSub: { color: C.t3, fontSize: 10.5, ...font() },
  bgTile: { paddingVertical: 8 },
  swatch: { width: 44, height: 26, borderRadius: 6, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
  group: { gap: 12, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.lineSoft },
  groupTitle: { color: C.text, fontSize: 15, ...font('600') },
  vizGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  vizTile: {
    width: '23%',
    flexGrow: 1,
    maxWidth: '24%',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: R.ctl,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card2,
  },
  vizIcon: { width: 44, height: 28 },
  vizName: { color: C.t2, fontSize: 11, ...font('500') },
  lock: { position: 'absolute', top: 5, right: 5 },
  cardTitle: { color: C.text, fontSize: 15, ...font('600') },
  suggestion: { padding: 10, borderRadius: R.ctl, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  score: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontSize: 16, fontFamily: F.monoMedium },
}));
