import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/api/auth';
import * as api from '@/api/endpoints';
import type { Description, SubscriptionStatus, TagRun } from '@/api/endpoints';
import { useRequest } from '@/api/use-request';
import { Checklist } from '@/components/checklist';
import { getLanguage, useT } from '@/i18n';
import { monthDay, openPaywall, planName, refreshSubscription, requireCredit, useSubscription } from '@/state/billing';
import { Button, Card, EdgeCard, IconTile, JobProgress, ListGroup, ListRow, Meter, Pill, PlayPauseIcon, Screen, SectionLabel, Segmented, SwipeToDelete, confirmAction, useUiStyles } from '@/components/ui';
import { DescriptionEditor, TagEditor } from '@/components/editors';
import { Avatar } from '@/components/producer';
import { PlanWorkflow } from '@/components/plan-agent';
import { usePlan } from '@/components/pros';
import { useDraft } from '@/state/draft';
import { useStudio } from '@/state/studio';
import { AccentBar } from '@/components/ultra';
import { F, R, font, makeStyles, useColors } from '@/theme';

type Step = 'build' | 'review' | 'upload';


// Translation keys, shown in order while tags generate.
const TAG_STEPS = ['home.stepReading', 'home.stepSearching', 'home.stepPulling', 'home.stepAsking', 'home.stepScoring', 'home.stepAlmost'];

function upsert<T extends { id: string }>(list: T[] | null, item: T) {
  return [item, ...(list ?? []).filter((x) => x.id !== item.id)];
}

export default function WorkflowScreen() {
  const s = useStyles();
  const t = useT();
  const { user } = useAuth();
  const [step, setStep] = useState<Step>('build');
  const draft = useDraft();
  const sub = useSubscription();
  const history = useRequest(api.tagHistory);
  const descriptions = useRequest(api.descriptions);

  // A run that finished after the list loaded (e.g. resumed after a restart) still shows up.
  const last = draft.lastGenerated;
  const runs = last && !(history.data ?? []).some((r) => r.id === last.id) ? [last, ...(history.data ?? [])] : (history.data ?? []);

  const { plan, setPlan } = usePlan();

  // Your Spotlight profile, for the picture in the header; refreshed whenever you come back here.
  const me = useRequest(api.myProducer);
  const refreshMe = me.refresh;
  useFocusEffect(
    useCallback(() => {
      void refreshMe();
      void refreshSubscription();
    }, [refreshMe]),
  );
  const openProfile = me.data ? () => router.push({ pathname: '/producer/[id]', params: { id: me.data!.user_id } }) : undefined;

  const openRun = (r: TagRun) => {
    draft.setRun(r);
    setStep('review');
  };

  const generate = async (query: string) => {
    if (!requireCredit('ai')) return;
    const r = await draft.generate(query);
    void refreshSubscription();
    if (!r) return;
    history.setData((cur) => upsert(cur, r));
  };

  return (
    <Screen
      title={t('home.title')}
      accessory={
        <View style={s.header}>
          {sub ? (
            <Pressable onPress={() => openPaywall('needs_plan')} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('home.plansA11y')}>
              <Pill label={planName(sub)} tone="muted" />
            </Pressable>
          ) : null}
          <Pressable
            onPress={openProfile}
            disabled={!openProfile}
            hitSlop={6}
            style={({ pressed }) => pressed && { opacity: 0.7 }}
            accessibilityRole="button"
            accessibilityLabel={t('home.profileA11y')}>
            {me.data ? (
              <Avatar producer={me.data} size={32} />
            ) : (
              <View style={s.avatar}>
                <Text style={s.avatarText}>{user?.username.charAt(0).toUpperCase()}</Text>
              </View>
            )}
          </Pressable>
        </View>
      }>
      {sub && !sub.is_subscribed ? (
        <FreePlanCard
          trialAvailable={!!sub.trial_available}
          aiLeft={sub.daily_credits_remaining}
          uploadsLeft={sub.upload_credits_remaining}
          starter={sub.counter === 'starter'}
        />
      ) : (
        <Pressable onPress={() => openPaywall('needs_plan')} style={s.usage} accessibilityRole="button" accessibilityLabel={t('home.creditsA11y')}>
          {sub ? (
            <>
              <UsageMeter label={t('home.aiCreditsLeft')} left={sub.daily_credits_remaining} total={sub.daily_credits_total} />
              <UsageMeter label={t('home.uploadsLeft')} left={sub.upload_credits_remaining} total={sub.upload_credits_total} />
            </>
          ) : (
            <Text style={s.muted}>{t('home.loadingPlan')}</Text>
          )}
        </Pressable>
      )}

      {sub ? <RewardNote sub={sub} /> : null}

      <StudioBanner />

      <Segmented
        value={step}
        onChange={setStep}
        options={[
          { value: 'build', label: t('home.stepBuild') },
          { value: 'review', label: t('home.stepReview') },
          { value: 'upload', label: t('home.stepUpload') },
        ]}
      />

      {step === 'build' && plan ? <PlanWorkflow plan={plan} onChange={setPlan} /> : null}
      {step === 'build' && (
        <BuildStep
          runs={runs}
          historyError={history.error}
          historyLoading={history.loading}
          onGenerate={generate}
          onOpen={openRun}
          onRunDeleted={(id) => history.setData((cur) => (cur ?? []).filter((x) => x.id !== id))}
          descriptions={descriptions.data ?? []}
          onDescriptionSaved={(d) => descriptions.setData((cur) => upsert(cur, d))}
          onDescriptionDeleted={(id) => descriptions.setData((cur) => (cur ?? []).filter((d) => d.id !== id))}
        />
      )}
      {step === 'review' && (
        <ReviewStep
          onBack={() => setStep('build')}
          onDone={() => setStep('upload')}
          onTagsSaved={(r) => history.setData((cur) => (cur ?? []).map((x) => (x.id === r.id ? r : x)))}
        />
      )}
      {step === 'upload' && <UploadStep run={draft.run} onBuild={() => setStep('build')} />}
    </Screen>
  );
}

function openStudio(open: () => void) {
  open();
  router.push('/studio');
}

// Shown while Upload Studio holds a draft or an upload, so it's one tap to get back to it.
function StudioBanner() {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const studio = useStudio();
  if (!studio.active) return null;
  const { phase, audio, image } = studio;

  let title = t('home.draftSaved');
  let detail = [audio && t('home.draftBeat'), image && t('home.draftArtwork')].filter(Boolean).join(' + ') || t('home.settingsSaved');
  if (phase.kind === 'sending') {
    title = t('home.uploadStarting');
  } else if (phase.kind === 'job') {
    title = t('home.uploadingPct', { pct: Math.round(phase.job.progress ?? 0) });
    detail = phase.job.message ?? t('home.renderingUploading');
  } else if (phase.kind === 'done') {
    title = t('home.uploadFinished');
    detail = phase.message;
  } else if (phase.kind === 'error') {
    title = t('home.uploadFailed');
    detail = phase.message;
  }

  const running = phase.kind === 'job' || phase.kind === 'sending';
  const askToDelete = () =>
    running
      ? confirmAction(t('home.cancelUploadTitle'), t('home.cancelUploadBody'), t('home.cancelUpload'), () => void studio.discard())
      : confirmAction(t('home.deleteDraftTitle'), t('home.deleteDraftBody'), t('home.delete'), () => void studio.discard());

  return (
    <SwipeToDelete onDelete={askToDelete} label={running ? t('home.cancelUpload') : t('home.delete')}>
      <Card style={s.banner}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={[s.cardTitle, { fontSize: 15, ...font() }, phase.kind === 'error' && { color: C.danger }]}>{title}</Text>
          <Text style={s.muted} numberOfLines={1}>
            {detail}
          </Text>
          {phase.kind === 'job' ? <Meter value={(phase.job.progress ?? 0) / 100} gradient /> : null}
          <Text style={s.swipeHint}>{running ? t('home.swipeToCancel') : t('home.swipeToDelete')}</Text>
        </View>
        {phase.kind === 'error' ? (
          <Button title={t('home.retry')} size="sm" onPress={() => void studio.retry()} />
        ) : (
          <Button title={t('home.open')} size="sm" onPress={() => openStudio(studio.open)} />
        )}
      </Card>
    </SwipeToDelete>
  );
}

// Free accounts ("starter") get 5 AI generations a day, free forever, plus 3 one-time Upload
// Studio videos; past those the way in is a plan.
function FreePlanCard({
  trialAvailable,
  aiLeft,
  uploadsLeft,
  starter,
}: {
  trialAvailable: boolean;
  aiLeft: number;
  uploadsLeft: number;
  starter: boolean;
}) {
  const s = useStyles();
  const t = useT();
  const hasFree = starter && (aiLeft > 0 || uploadsLeft > 0);
  return (
    <Card>
      <View style={{ gap: 6 }}>
        <Text style={s.cardTitle}>
          {trialAvailable
            ? t('home.freeTrialTitle')
            : hasFree
              ? t('home.freeCreditsTitle')
              : starter
                ? t('home.freeUsedTitle')
                : t('home.pickPlanTitle')}
        </Text>
        <Text style={s.muted}>
          {trialAvailable
            ? t('home.freeTrialBody')
            : hasFree
              ? t(uploadsLeft === 1 ? 'home.freeCreditsBodyOne' : 'home.freeCreditsBodyOther', { ai: aiLeft, uploads: uploadsLeft })
              : starter
                ? t('home.freeUsedBody')
                : t('home.pickPlanBody')}
        </Text>
      </View>
      <Button title={trialAvailable ? t('home.startTrial') : t('home.seePlans')} onPress={() => openPaywall('needs_plan')} />
    </Card>
  );
}

// Free Plus from a reward (launch week or a streak), or how far along the streak is.
function RewardNote({ sub }: { sub: SubscriptionStatus }) {
  const s = useStyles();
  const t = useT();
  const end = monthDay(sub.reward_ends_at);
  const days = sub.streak_days ?? 0;
  const goal = sub.streak_goal ?? 7;
  let text: string;
  const rewardName = sub.reward_plan === 'max' ? 'Pro' : 'Plus';
  if (sub.reward_plus && sub.reward_kind === 'beat_battle') {
    text = t(end ? 'home.rewardBattleUntil' : 'home.rewardBattle', { plan: rewardName, date: end });
  } else if (sub.reward_plus && sub.reward_kind === 'admin') {
    text = t(end ? 'home.rewardGiftUntil' : 'home.rewardGift', { plan: rewardName, date: end });
  } else if (sub.reward_plus && sub.reward_kind === 'launch_week') {
    text = t(end ? 'home.rewardLaunchEnds' : 'home.rewardLaunch', { date: end });
  } else if (sub.reward_plus && sub.reward_kind === 'streak') {
    text = t(end ? 'home.rewardStreakUntil' : 'home.rewardStreak', { goal, date: end });
  } else if (sub.streak_reward_available) {
    text =
      days === 0
        ? t('home.streakStart', { goal })
        : t(sub.streak_today ? 'home.streakDay' : 'home.streakDayKeep', { days, goal });
  } else {
    return null;
  }
  return (
    <Card>
      <Text style={s.sub}>{text}</Text>
    </Card>
  );
}

function UsageMeter({ label, left, total }: { label: string; left: number; total: number }) {
  const C = useColors();
  const s = useStyles();
  const ui = useUiStyles();
  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={s.meterHead}>
        <Text style={ui.sectionLabel}>{label}</Text>
        <Text style={s.meterValue}>
          {left}
          <Text style={{ color: C.t3, ...font() }}>/{total}</Text>
        </Text>
      </View>
      <Meter value={total > 0 ? left / total : 0} gradient />
    </View>
  );
}

function BuildStep({
  runs,
  historyError,
  historyLoading,
  onGenerate,
  onOpen,
  onRunDeleted,
  descriptions,
  onDescriptionSaved,
  onDescriptionDeleted,
}: {
  runs: TagRun[];
  historyError: string | null;
  historyLoading: boolean;
  onGenerate: (query: string) => Promise<void>;
  onOpen: (r: TagRun) => void;
  onRunDeleted: (id: string) => void;
  descriptions: Description[];
  onDescriptionSaved: (d: Description) => void;
  onDescriptionDeleted: (id: string) => void;
}) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const { generation, generationError, lastGenerated, run, setRun } = useDraft();
  const [query, setQuery] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const askToDeleteRun = (r: TagRun) =>
    confirmAction(t('home.deleteRunTitle', { query: r.query }), t(r.tags.length === 1 ? 'home.deleteRunBodyOne' : 'home.deleteRunBodyOther', { count: r.tags.length }), t('home.delete'), async () => {
      setDeleteError(null);
      try {
        await api.deleteTagRun(r.id);
        onRunDeleted(r.id);
        if (run?.id === r.id) setRun(null);
      } catch (e) {
        setDeleteError(e instanceof Error ? e.message : t('home.deleteError'));
      }
    });

  // "{count} tags ready for {query}", with the query drawn brighter wherever it falls in the line.
  const readyCount = lastGenerated?.tags.length ?? 0;
  const [readyBefore, readyAfter = ''] = t(readyCount === 1 ? 'home.tagsReadyOne' : 'home.tagsReadyOther', { count: readyCount }).split('{query}');

  const generate = () => {
    if (!query.trim() || generation) return;
    void onGenerate(query.trim());
    setQuery('');
  };

  return (
    <>
      {generation ? (
        <View style={{ gap: 8 }}>
          <JobProgress
            title={generation.query}
            startedAt={generation.startedAt}
            expectedSec={45}
            progress={generation.progress}
            steps={TAG_STEPS.map((k) => t(k))}
          />
          <Text style={s.muted}>{t('home.runsInBackground')}</Text>
        </View>
      ) : (
        // The main tool on this screen gets the traveling gradient edge.
        <EdgeCard glow>
          <View style={s.cardHead}>
            <Text style={s.cardTitle}>{t('home.generateTags')}</Text>
            <Text style={s.mono}>{t('home.generateMeta')}</Text>
          </View>
          <View style={s.inputRow}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('home.queryPlaceholder')}
              placeholderTextColor={C.t3}
              style={s.inputBare}
              returnKeyType="go"
              onSubmitEditing={generate}
              autoCapitalize="none"
              accessibilityLabel={t('home.queryA11y')}
            />
            <Text style={s.kbd}>{t('home.returnKey')}</Text>
          </View>
          {generationError ? <Text style={s.error}>{generationError}</Text> : null}
          <Button title={t('home.generate')} onPress={generate} />
        </EdgeCard>
      )}

      {!generation && lastGenerated && lastGenerated.id === run?.id ? (
        <Pressable onPress={() => onOpen(lastGenerated)} style={({ pressed }) => [s.done, pressed && { opacity: 0.7 }]} accessibilityRole="button">
          <AccentBar />
          <Text style={{ color: C.acc, fontSize: 13, fontFamily: F.mono }}>✓</Text>
          <Text style={[s.sub, { flex: 1 }]}>
            {readyBefore}
            <Text style={{ color: C.text }}>{lastGenerated.query}</Text>
            {readyAfter}
          </Text>
          <Text style={[s.sub, { color: C.text }]}>{t('home.reviewArrow')}</Text>
        </Pressable>
      ) : null}

      <DescriptionEditor saved={descriptions} onSaved={onDescriptionSaved} onDeleted={onDescriptionDeleted} />

      <View>
        <View style={s.runsHead}>
          <SectionLabel right={runs.length ? <Text style={s.swipeHint}>{t('home.swipeToDelete')}</Text> : undefined}>{t('home.recentRuns')}</SectionLabel>
        </View>
        {deleteError ? <Text style={s.error}>{deleteError}</Text> : null}
        {historyLoading ? (
          <ActivityIndicator color={C.t2} style={{ alignSelf: 'flex-start' }} />
        ) : historyError ? (
          <Text style={s.error}>{historyError}</Text>
        ) : runs.length === 0 ? (
          <Text style={s.muted}>{t('home.runsEmpty')}</Text>
        ) : (
          runs.slice(0, 8).map((r, i, arr) => (
            <SwipeToDelete key={r.id} onDelete={() => askToDeleteRun(r)} label={t('home.delete')} radius={0}>
              <Pressable
                onPress={() => onOpen(r)}
                accessibilityRole="button"
                style={({ pressed }) => [s.hairRow, i === arr.length - 1 && s.hairLast, { backgroundColor: pressed ? C.card : C.bg }]}>
                <Text style={s.hairTitle} numberOfLines={1}>
                  {r.query}
                </Text>
                <Text style={s.mono}>{t(r.tags.length === 1 ? 'home.tagCountOne' : 'home.tagCountOther', { count: r.tags.length })}</Text>
                <Text style={s.hairDate}>{shortDate(t, r.created_at)}</Text>
              </Pressable>
            </SwipeToDelete>
          ))
        )}
      </View>
    </>
  );
}

function shortDate(t: ReturnType<typeof useT>, iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days < 1) return t('home.today');
  if (days < 2) return t('home.yesterday');
  return d.toLocaleDateString(getLanguage(), { month: 'short', day: 'numeric' });
}

function ReviewStep({
  onBack,
  onDone,
  onTagsSaved,
}: {
  onBack: () => void;
  onDone: () => void;
  onTagsSaved: (r: TagRun) => void;
}) {
  const s = useStyles();
  const t = useT();
  const { run, setRun, description } = useDraft();
  const [copied, setCopied] = useState(false);

  if (!run) {
    return (
      <Card>
        <Text style={s.cardTitle}>{t('home.noTagsTitle')}</Text>
        <Text style={s.muted}>{t('home.noTagsBody')}</Text>
        <Button title={t('home.goToBuild')} variant="secondary" size="md" onPress={onBack} />
      </Card>
    );
  }

  const copyDescription = async () => {
    await Clipboard.setStringAsync(description.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <TagEditor
        key={run.id}
        run={run}
        onSaved={(r) => {
          setRun(r);
          onTagsSaved(r);
        }}
      />

      <Card>
        <View style={s.cardHead}>
          <Text style={s.cardTitle} numberOfLines={1}>
            {description.title}
          </Text>
          <Button title={t('home.change')} variant="secondary" size="sm" onPress={onBack} />
        </View>
        <Text style={s.description} numberOfLines={8}>
          {description.content}
        </Text>
        <Button title={copied ? t('home.copied') : t('home.copyDescription')} variant="secondary" size="md" onPress={copyDescription} />
      </Card>

      <Checklist
        title={t('home.beforeUpload')}
        items={[
          { label: t('home.checkTags'), done: run.tags.length > 0 },
          { label: t('home.checkDescription'), done: !!description.content.trim(), onPress: onBack },
        ]}
      />
      <Button title={t('home.continueUpload')} onPress={onDone} />
    </>
  );
}

function UploadStep({ run, onBuild }: { run: TagRun | null; onBuild: () => void }) {
  const C = useColors();
  const t = useT();
  const { description } = useDraft();
  const yt = useRequest(api.youtubeStatus);
  const studio = useStudio();
  return (
    <>
      <SectionLabel>YouTube</SectionLabel>
      <ListGroup>
        <ListRow
          title={yt.loading ? t('home.checking') : yt.data?.connected ? t('home.connected') : t('home.notConnected')}
          subtitle={yt.data?.connected ? (yt.data.email ?? yt.data.name ?? undefined) : yt.error ?? t('home.connectOnSite')}
          height={60}
          last
          left={
            <IconTile tint={C.youtube}>
              <PlayPauseIcon playing={false} size={13} color="#fff" />
            </IconTile>
          }
        />
      </ListGroup>

      <Checklist
        title={t('home.beforeStudio')}
        items={[
          { label: t('home.checkYoutube'), done: !!yt.data?.connected },
          {
            label: run ? t(run.tags.length === 1 ? 'home.tagCountOne' : 'home.tagCountOther', { count: run.tags.length }) : t('home.checkTags'),
            done: !!run,
            optional: true,
            onPress: onBuild,
          },
          { label: t('home.checkDescription'), done: !!description.content.trim(), onPress: onBuild },
        ]}
      />

      <Button title={studio.active ? t('home.resumeStudio') : t('home.openStudio')} onPress={() => openStudio(studio.open)} />
    </>
  );
}

const useStyles = makeStyles((C) => ({
  swipeHint: { color: C.t3, fontSize: 11.5, fontFamily: F.mono },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.card2,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.t2, fontSize: 13, ...font('600') },
  usage: { flexDirection: 'row', gap: 20 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  meterValue: { color: C.text, fontSize: 13, fontFamily: F.mono },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  cardTitle: { color: C.text, fontSize: 17, flexShrink: 1, ...font('600') },
  muted: { color: C.t3, fontSize: 12, lineHeight: 17, flexShrink: 1, ...font() },
  error: { color: C.danger, fontSize: 13, ...font() },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: R.ctl,
    backgroundColor: C.card2,
    borderWidth: 1,
    borderColor: C.line,
  },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  sub: { color: C.t2, fontSize: 13, ...font() },
  mono: { color: C.t2, fontSize: 12.5, fontFamily: F.mono },
  kbd: {
    color: C.t2,
    fontSize: 12,
    fontFamily: F.mono,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: R.chip,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card2,
    overflow: 'hidden',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    paddingLeft: 14,
    paddingRight: 7,
    borderRadius: R.ctl,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
  },
  inputBare: { flex: 1, height: '100%', color: C.text, fontSize: 15, ...font() },
  hairRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 52,
    borderTopWidth: 1,
    borderTopColor: C.lineSoft,
  },
  hairLast: { borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  runsHead: { paddingBottom: 8 },
  hairTitle: { flex: 1, color: C.text, fontSize: 15, ...font() },
  hairDate: { width: 64, textAlign: 'right', color: C.t3, fontSize: 13, ...font() },
  reviewHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  reviewTitle: { color: C.text, fontSize: 20, letterSpacing: -0.4, ...font('600') },
  chipMore: {
    height: 30,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: R.chip,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.line,
  },
  input: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: R.ctl,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
    color: C.text,
    fontSize: 15,
    ...font(),
  },
  textArea: { height: 220, paddingTop: 12, paddingBottom: 12, lineHeight: 21 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 30,
    paddingLeft: 10,
    paddingRight: 8,
    borderRadius: R.chip,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  chipNew: { borderColor: C.accLine, backgroundColor: C.accSoft },
  chipText: { color: C.text, fontFamily: F.mono, fontSize: 12.5 },
  chipX: { color: C.t3, fontSize: 14, marginTop: -1, ...font() },
  description: {
    padding: 14,
    borderRadius: R.ctl,
    overflow: 'hidden',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.lineSoft,
    color: C.t2,
    fontSize: 14,
    lineHeight: 21,
    ...font(),
  },
}));
