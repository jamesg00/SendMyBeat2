import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useAuth } from '@/api/auth';
import * as api from '@/api/endpoints';
import type { Producer } from '@/api/endpoints';
import { useRequest } from '@/api/use-request';
import { Avatar, formatCount, isVerified, openWebLink, PlayBeatButton, profileEditCount, rememberProducers, topBeatOf, VerifiedBadge } from '@/components/producer';
import { PlanCard, ProsGallery, usePlan } from '@/components/pros';
import { Button, Card, GradientFill, PlayPauseIcon, Screen, SectionLabel } from '@/components/ui';
import { AccentBar, UltraFill, alpha } from '@/components/ultra';
import { useT } from '@/i18n';
import { likesOf, loadSocial, toggleLike, useSocial } from '@/state/social';
import { F, R, font, makeStyles, useColors, type Palette } from '@/theme';

type Tab = 'trending' | 'new' | 'streaks' | 'network' | 'pros';

/** Rows shown before "Show more". */
const FIRST_ROWS = 7;
const FIRST_UNDERGROUND = 4;

const open = (p: { user_id: string }) => router.push({ pathname: '/producer/[id]', params: { id: p.user_id } });
const openUnderground = (p: api.UndergroundCard) => router.push({ pathname: '/underground/[slug]', params: { slug: p.underground_slug } });

/** Gold, silver and bronze for the top three. Gold follows the theme so it reads on light themes too. */
const medal = (C: Palette, rank: number) => (rank === 1 ? C.warn : rank === 2 ? '#a9b2bf' : rank === 3 ? '#d39a6a' : null);

const loadSpotlight = async () => {
  const res = await api.spotlight();
  rememberProducers([...res.featured_producers, ...res.trending_producers, ...res.new_producers, ...(res.all_producers ?? [])]);
  return res;
};

type Request<T> = ReturnType<typeof useRequest<T>>;

export default function SpotlightScreen() {
  const t = useT();
  const [tab, setTab] = useState<Tab>('trending');
  const list = useRequest(loadSpotlight);
  const me = useRequest(api.myProducer);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void loadSocial();
  }, []);

  const refreshList = list.refresh;
  const refreshMe = me.refresh;
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshList(), refreshMe(), loadSocial(true)]);
    setRefreshing(false);
  }, [refreshList, refreshMe]);

  // Back from editing your profile: fetch again so your changes show.
  const seenEdits = useRef(profileEditCount());
  useFocusEffect(
    useCallback(() => {
      if (profileEditCount() === seenEdits.current) return;
      seenEdits.current = profileEditCount();
      void refreshList();
      void refreshMe();
    }, [refreshList, refreshMe]),
  );

  const botw = list.data?.beat_of_week;
  return (
    <Screen title={t('spotlight.title')} refreshing={refreshing} onRefresh={() => void refresh()}>
      {botw?.video_id && botw.youtube_url ? <BeatOfWeekCard beat={botw} /> : null}
      <TextTabs value={tab} onChange={setTab} />
      {tab === 'pros' ? <Pros /> : <Board key={tab} tab={tab} list={list} me={me} />}
    </Screen>
  );
}

// ---- Beat of the Week: one slim row

function BeatOfWeekCard({ beat }: { beat: api.BeatOfWeek }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const title = beat.title || t('spotlight.beat');
  const userId = beat.user_id;
  return (
    <Pressable
      onPress={userId ? () => open({ user_id: userId }) : undefined}
      disabled={!userId}
      accessibilityRole="button"
      accessibilityLabel={`${t('spotlight.beatOfWeek')}: ${title}, ${t('spotlight.byName', { name: beat.username })}`}
      style={({ pressed }) => [s.botw, { borderColor: alpha(C.warn, 0.35) }, pressed && { opacity: 0.8 }]}>
      <GoldWash />
      <View style={s.botwArt}>
        {beat.thumbnail_url ? (
          <Image source={{ uri: beat.thumbnail_url }} style={s.botwArtFill} contentFit="cover" accessibilityIgnoresInvertColors />
        ) : (
          <GradientFill radius={12} />
        )}
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={[s.eyebrow, { color: C.warn }]} numberOfLines={1}>
          {t('spotlight.beatOfWeek')}
        </Text>
        <Text style={s.botwTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={s.small} numberOfLines={1}>
          {t('spotlight.byName', { name: beat.username })}
        </Text>
      </View>
      <Pressable
        onPress={() => openWebLink(beat.youtube_url)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('spotlight.playBotwA11y', { title })}
        style={({ pressed }) => [s.botwPlay, { backgroundColor: C.gradB }, pressed && { transform: [{ scale: 0.94 }] }]}>
        <UltraFill radius={20} sheen={false} />
        <PlayPauseIcon playing={false} size={13} color={C.onGrad} />
      </Pressable>
    </Pressable>
  );
}

/** Gold at ~10% fading into the card color, left to right. */
function GoldWash() {
  const C = useColors();
  return (
    <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id="botwWash" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={C.warn} stopOpacity={0.1} />
          <Stop offset="1" stopColor={C.card} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#botwWash)" />
    </Svg>
  );
}

// ---- underline text tabs

function TextTabs({ value, onChange }: { value: Tab; onChange: (tab: Tab) => void }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const tabs: { value: Tab; label: string }[] = [
    { value: 'trending', label: t('spotlight.trending') },
    { value: 'new', label: t('spotlight.tabNew') },
    { value: 'streaks', label: t('spotlight.tabStreaks') },
    { value: 'network', label: t('spotlight.tabNetwork') },
    { value: 'pros', label: t('spotlight.pros') },
  ];
  return (
    <View style={s.tabs} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const on = tab.value === value;
        const color = tab.value === 'pros' ? C.warn : on ? C.text : C.t2;
        return (
          <Pressable
            key={tab.value}
            onPress={() => onChange(tab.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            hitSlop={{ top: 6, bottom: 6 }}
            style={s.tab}>
            <Text style={[s.tabText, { color }, on && font('600')]} numberOfLines={1}>
              {tab.label}
            </Text>
            {on ? <View style={[s.tabLine, { backgroundColor: C.acc }]} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// ---- the leaderboard for one tab

function Board({ tab, list, me }: { tab: Exclude<Tab, 'pros'>; list: Request<api.Spotlight>; me: Request<Producer> }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const social = useSocial();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const { data, error, loading, reload } = list;

  if (loading) return <ActivityIndicator color={C.t2} style={{ alignSelf: 'flex-start' }} />;
  if (error || !data) {
    return (
      <Card>
        <Text style={s.error}>{error ?? t('spotlight.loadFailed')}</Text>
        <Button title={t('spotlight.tryAgain')} variant="secondary" size="md" onPress={reload} />
      </Card>
    );
  }

  // The server ranks all_producers by its trending score, so position = rank.
  const ranked = data.all_producers?.length ? data.all_producers : data.trending_producers;
  const q = query.trim().toLowerCase();
  const rows =
    tab === 'trending'
      ? data.trending_producers.length
        ? data.trending_producers
        : ranked
      : tab === 'new'
        ? data.new_producers
        : tab === 'streaks'
          ? ranked.filter((p) => (p.current_streak ?? 0) > 0).sort((a, b) => (b.current_streak ?? 0) - (a.current_streak ?? 0))
          : q
            ? ranked.filter((p) => p.username.toLowerCase().includes(q))
            : ranked;
  const visible = all ? rows : rows.slice(0, FIRST_ROWS);
  const toggle = (id: string) => setOpenId((cur) => (cur === id ? null : id));

  // Your own row: in place when it's showing, otherwise pinned under the list with your real rank.
  const mine = me.data;
  const inList = mine ? rows.findIndex((p) => p.user_id === mine.user_id) : -1;
  const overall = mine ? ranked.findIndex((p) => p.user_id === mine.user_id) : -1;
  const myRank = inList >= 0 ? inList + 1 : overall >= 0 ? overall + 1 : null;
  const pinMe = !!mine && !visible.some((p) => p.user_id === mine.user_id);

  const empty = q ? t('spotlight.noMatches', { query: query.trim() }) : tab === 'streaks' ? t('spotlight.noStreaks') : t('spotlight.empty');
  const underground = (data.underground_producers ?? []).filter((p) => p.underground_slug);

  return (
    <>
      {social.error ? <Text style={s.error}>{social.error}</Text> : null}
      <View style={{ gap: 8 }}>
        {tab === 'network' ? (
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('spotlight.searchProducers')}
            placeholderTextColor={C.t3}
            accessibilityLabel={t('spotlight.searchProducers')}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={s.search}
          />
        ) : null}
        <View style={s.listCard}>
          {visible.length === 0 ? <Text style={[s.muted, { padding: 14 }]}>{empty}</Text> : null}
          {visible.map((p, i) => (
            <LeaderRow
              key={p.user_id}
              producer={p}
              rank={i + 1}
              you={p.user_id === mine?.user_id}
              open={openId === p.user_id}
              onPress={() => toggle(p.user_id)}
              first={i === 0}
            />
          ))}
          {pinMe && mine ? (
            <LeaderRow producer={mine} rank={myRank} you open={openId === mine.user_id} onPress={() => toggle(mine.user_id)} />
          ) : null}
        </View>
        {!all && rows.length > FIRST_ROWS ? <ShowMore onPress={() => setAll(true)} /> : null}
      </View>
      <Underground producers={underground} />
    </>
  );
}

function LeaderRow({
  producer: p,
  rank,
  you,
  open: expanded,
  onPress,
  first,
}: {
  producer: Producer;
  /** null when you aren't ranked yet. */
  rank: number | null;
  you?: boolean;
  open: boolean;
  onPress: () => void;
  first?: boolean;
}) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const color = rank ? medal(C, rank) : null;
  const days = p.current_streak ?? 0;
  const label =
    rank === null
      ? `${t('spotlight.you')} · ${p.username}. ${t('spotlight.notRanked')}`
      : t('spotlight.rowA11y', { name: you ? `${t('spotlight.you')} · ${p.username}` : p.username, n: rank, days });
  return (
    <View style={[!first && s.divider, you && { backgroundColor: C.accSoft }]}>
      {color ? <AccentBar color={color} inset={0} /> : null}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={label}
        style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
        <Text style={[s.rank, { color: color ?? (you ? C.text : C.t3) }]}>{rank ?? '–'}</Text>
        <Avatar producer={p} size={36} />
        <View style={[s.nameRow, { flex: 1 }]}>
          <Text style={[s.name, you && font('600')]} numberOfLines={1}>
            {you ? `${t('spotlight.you')} · ${p.username}` : p.username}
          </Text>
          {isVerified(p) ? <VerifiedBadge size={12} /> : null}
        </View>
        <View style={s.streak}>
          <Flame color={days > 0 ? C.warn : C.t3} />
          <Text style={s.streakText}>{t('spotlight.days', { count: days })}</Text>
        </View>
      </Pressable>
      {expanded ? <RowDetails producer={p} /> : null}
    </View>
  );
}

/** Opened under a row: three numbers, then the producer's beat and their page. */
function RowDetails({ producer: p }: { producer: Producer }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const social = useSocial();
  const { user } = useAuth();
  const beat = topBeatOf(p);
  const mine = user?.id === p.user_id;
  const liked = social.liked.has(p.user_id);
  const likes = likesOf(social, p);
  return (
    <View style={s.details}>
      <View style={s.stats}>
        <Stat label={t('spotlight.streakLabel')} value={t('spotlight.days', { count: p.current_streak ?? 0 })} />
        <Stat label={t('spotlight.views')} value={formatCount(p.views ?? 0)} />
        {/* Likes doubles as the like button (your own count shows without it). */}
        <Pressable
          onPress={mine ? undefined : () => void toggleLike(p)}
          disabled={mine}
          accessibilityRole="button"
          accessibilityState={{ selected: liked, disabled: mine }}
          accessibilityLabel={t(liked ? 'spotlight.unlikeA11y' : 'spotlight.likeA11y', { name: p.username, count: likes })}
          hitSlop={4}
          style={({ pressed }) => [s.stat, pressed && { opacity: 0.6 }]}>
          <Text style={[s.statValue, liked && { color: C.danger }]}>
            {mine ? '' : liked ? '♥ ' : '♡ '}
            {formatCount(likes)}
          </Text>
          <Text style={s.statLabel}>{t('spotlight.likes')}</Text>
        </Pressable>
      </View>
      <View style={s.actions}>
        {beat ? (
          <PlayBeatButton beat={beat} style={{ flex: 1 }} />
        ) : (
          <View style={[s.disabledButton, { flex: 1 }]} accessibilityRole="button" accessibilityState={{ disabled: true }}>
            <Text style={[s.secondaryText, { color: C.t3 }]} numberOfLines={1}>
              {t('spotlight.playBeat')}
            </Text>
          </View>
        )}
        <Pressable
          onPress={() => open(p)}
          accessibilityRole="button"
          accessibilityLabel={t('spotlight.openA11y', { name: p.username })}
          style={({ pressed }) => [s.secondary, { flex: 1 }, pressed && { opacity: 0.7 }]}>
          <Text style={s.secondaryText} numberOfLines={1}>
            {t('spotlight.profile')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const s = useStyles();
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function ShowMore({ onPress }: { onPress: () => void }) {
  const s = useStyles();
  const t = useT();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [s.more, pressed && { opacity: 0.6 }]}>
      <Text style={s.moreText}>{t('spotlight.showMore')}</Text>
    </Pressable>
  );
}

function Flame({ color }: { color: string }) {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      <Path
        d="M12 2c.6 3.2-1 5.2-2.6 7C7.8 10.8 6 12.7 6 15.5 6 19 8.7 22 12 22s6-3 6-6.5c0-2.6-1.3-4.6-2.6-6-.2 1.6-.9 2.8-2 3.4.4-3.6-.6-7.6-1.4-10.9Z"
        fill={color}
      />
    </Svg>
  );
}

// ---- Underground: producers James found and added by hand, before they had an account

function Underground({ producers }: { producers: api.UndergroundCard[] }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const { user } = useAuth();
  const [all, setAll] = useState(false);
  // Visitors don't see an empty section; the admin does, with where to add producers.
  if (producers.length === 0 && !user?.is_admin) return null;
  const shown = all ? producers : producers.slice(0, FIRST_UNDERGROUND);
  return (
    <View style={{ gap: 8 }}>
      <SectionLabel right={<Text style={s.muted}>{t('spotlight.pickedBy')}</Text>}>{t('spotlight.underground')}</SectionLabel>
      {producers.length === 0 ? (
        <Text style={s.muted}>No Underground producers yet, so visitors don't see this. Add them on sendmybeat.com under Admin, Underground.</Text>
      ) : (
        <View style={s.listCard}>
          {shown.map((p, i) => (
            <Pressable
              key={p.underground_id}
              onPress={() => openUnderground(p)}
              accessibilityRole="button"
              accessibilityLabel={t('spotlight.undergroundA11y', { name: p.username })}
              style={({ pressed }) => [s.row, i > 0 && s.divider, pressed && { opacity: 0.7 }]}>
              <Avatar producer={p} size={36} />
              <View style={[s.nameRow, { flex: 1 }]}>
                <Text style={s.name} numberOfLines={1}>
                  {p.username}
                </Text>
                {isVerified(p) ? <VerifiedBadge size={12} /> : null}
              </View>
              <Text style={[s.muted, { color: C.t3, fontSize: 18 }]}>›</Text>
            </Pressable>
          ))}
        </View>
      )}
      {!all && producers.length > FIRST_UNDERGROUND ? <ShowMore onPress={() => setAll(true)} /> : null}
    </View>
  );
}

// Pros: your plan (if you have one) above the gallery of producers.
function Pros() {
  const { plan, setPlan } = usePlan();
  return (
    <>
      {plan ? <PlanCard plan={plan} onChange={setPlan} /> : null}
      <ProsGallery />
    </>
  );
}

const useStyles = makeStyles((C) => ({
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  muted: { color: C.t3, fontSize: 13, ...font() },
  small: { color: C.t2, fontSize: 12, ...font() },
  error: { color: C.danger, fontSize: 14, ...font() },

  botw: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    paddingRight: 12,
    borderRadius: R.card,
    borderWidth: 1,
    backgroundColor: C.card,
    overflow: 'hidden',
  },
  botwArt: { width: 52, height: 52, borderRadius: 12, overflow: 'hidden', backgroundColor: C.card2 },
  botwArtFill: { width: 52, height: 52 },
  eyebrow: { fontSize: 10.5, letterSpacing: 0.8, textTransform: 'uppercase', ...font('700') },
  botwTitle: { color: C.text, fontSize: 15, ...font('700') },
  botwPlay: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },

  tabs: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: C.lineSoft, marginTop: -6 },
  tab: { paddingTop: 4, paddingBottom: 10, flexShrink: 1 },
  tabText: { fontSize: 13.5, ...font('500') },
  tabLine: { position: 'absolute', left: 0, right: 0, bottom: -1, height: 2, borderRadius: 1 },

  search: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: R.ctl,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
    color: C.text,
    fontSize: 14,
    ...font(),
  },
  listCard: { backgroundColor: C.card, borderRadius: R.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  divider: { borderTopWidth: 1, borderTopColor: C.lineSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10 },
  rank: { width: 26, fontSize: 13, fontFamily: F.monoMedium },
  name: { color: C.text, fontSize: 15, flexShrink: 1, ...font('500') },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  streakText: { color: C.t2, fontSize: 12, fontFamily: F.mono },

  details: { paddingHorizontal: 14, paddingBottom: 14, gap: 12 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, paddingVertical: 8, borderRadius: R.ctl, backgroundColor: C.card2, alignItems: 'center', gap: 2 },
  statValue: { color: C.text, fontSize: 14, fontFamily: F.monoMedium },
  statLabel: { color: C.t3, fontSize: 11, ...font() },
  actions: { flexDirection: 'row', gap: 8 },
  secondary: { height: 38, borderRadius: 10, borderWidth: 1, borderColor: C.line, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  disabledButton: { height: 38, borderRadius: 10, borderWidth: 1, borderColor: C.lineSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, opacity: 0.6 },
  secondaryText: { color: C.text, fontSize: 13.5, ...font('600') },

  more: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 12 },
  moreText: { color: C.t2, fontSize: 13.5, ...font('600') },
}));
