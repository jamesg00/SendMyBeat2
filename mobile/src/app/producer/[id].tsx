import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/api/auth';
import * as api from '@/api/endpoints';
import type { Producer, ProducerBeat } from '@/api/endpoints';
import { useRequest } from '@/api/use-request';
import { useBannerCropper } from '@/components/banner-cropper';
import { Avatar, followerCount, FollowButton, isVerified, knownProducer, LikeButton, markProfileEdited, openWebLink, pickBannerImage, pickProfileImage, rememberProducers, TopBeat, topBeatOf, VerifiedBadge } from '@/components/producer';
import { ProducerChannelCard } from '@/components/producer-channel';
import { Button, SectionLabel } from '@/components/ui';
import { UltraFill } from '@/components/ultra';
import { useT } from '@/i18n';
import { loadSocial, useSocial } from '@/state/social';
import { SITE_URL } from '@/state/visualizer';
import { F, R, display, font, makeStyles, useColors } from '@/theme';

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const SOCIAL_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  twitter: 'X',
  x: 'X',
  beatstars: 'BeatStars',
  soundcloud: 'SoundCloud',
  spotify: 'Spotify',
};

// A producer's Spotlight profile, opened from the Community tab as a sheet. Swipe down to close it.
export default function ProducerScreen() {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const stats = useRequest(() => api.producerStats(id));
  // The public page: its share link and the channel's growth readings.
  const page = useRequest(() => api.producerPage(id));
  const social = useSocial();
  const { user } = useAuth();
  const mine = user?.id === id;
  const [editing, setEditing] = useState<'banner' | 'avatar' | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const { cropper, cropBanner } = useBannerCropper();

  useEffect(() => {
    void loadSocial();
  }, []);

  // Coming back from Edit profile shows your changes.
  const refreshStats = stats.refresh;
  const setStats = stats.setData;
  useFocusEffect(
    useCallback(() => {
      if (mine) void refreshStats();
    }, [mine, refreshStats]),
  );

  // Your own profile: tap the banner or picture to change it right here.
  const changeImage = async (which: 'banner' | 'avatar') => {
    setEditError(null);
    try {
      let patch: Partial<Producer>;
      if (which === 'banner') {
        // Pick the photo, then choose the 4:1 part in the cropper; cancelling either uploads nothing.
        const file = await pickBannerImage();
        if (!file) return;
        const crop = await cropBanner(file);
        if (!crop) return;
        setEditing(which);
        patch = { banner_url: (await api.uploadBanner(file, crop)).banner_url };
      } else {
        const file = await pickProfileImage([1, 1]);
        if (!file) return;
        setEditing(which);
        patch = { avatar_url: (await api.uploadAvatar(file)).avatar_url };
      }
      setStats((cur) => {
        if (!cur) return cur as never;
        rememberProducers([{ ...cur.profile, ...patch }]);
        return { ...cur, profile: { ...cur.profile, ...patch } };
      });
      markProfileEdited();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : t('spotlight.pictureFailed'));
    } finally {
      setEditing(null);
    }
  };
  const p: Producer | undefined = stats.data?.profile ?? knownProducer(id);

  if (!p) {
    return (
      <View style={[s.root, s.center]}>
        {stats.error ? <Text style={s.sub}>{stats.error}</Text> : <ActivityIndicator color={C.t2} />}
      </View>
    );
  }

  const share = () => {
    const path = page.data?.page_path || `/producer/${encodeURIComponent(p.username || id)}`;
    void Share.share({ message: `${t('spotlight.profileShareText', { name: p.username })} ${SITE_URL}${path}` }).catch(() => {});
  };
  const st = stats.data?.stats;
  const perf = stats.data?.channel?.performance;
  const beats: ProducerBeat[] = (stats.data?.channel_top_beats?.length ? stats.data.channel_top_beats : stats.data?.top_beats) ?? [];
  const topBeat = topBeatOf(p);
  const socials = Object.entries(p.social_links ?? {}).filter((e): e is [string, string] => typeof e[1] === 'string' && /^https?:\/\//.test(e[1]));

  return (
    <ScrollView
      style={s.root}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      showsVerticalScrollIndicator={false}
      // Pulling down at the top closes the sheet (the system sheet gesture handles most swipes;
      // this catches a fast pull that bounced the list instead).
      onScrollEndDrag={(e) => {
        if (e.nativeEvent.contentOffset.y < -70) router.back();
      }}>
      <Pressable
        onPress={mine ? () => void changeImage('banner') : undefined}
        disabled={!mine}
        accessibilityRole={mine ? 'button' : undefined}
        accessibilityLabel={mine ? t('spotlight.changeBanner') : undefined}>
        {p.banner_url ? <Image source={{ uri: p.banner_url }} style={s.banner} contentFit="cover" /> : <View style={s.banner} />}
        {mine ? (
          <View style={s.editPill}>
            {editing === 'banner' ? <ActivityIndicator color={C.text} size="small" /> : <Text style={s.editPillText}>{t('spotlight.editBanner')}</Text>}
          </View>
        ) : null}
      </Pressable>
      <Pressable onPress={() => router.back()} style={s.grabberHit} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('spotlight.closeProfile')} accessibilityHint={t('spotlight.orSwipeDown')}>
        <View style={s.grabber} />
      </Pressable>

      <View style={s.body}>
        <View style={s.head}>
          <Pressable
            onPress={mine ? () => void changeImage('avatar') : undefined}
            disabled={!mine}
            accessibilityRole={mine ? 'button' : undefined}
            accessibilityLabel={mine ? t('spotlight.changePicture') : undefined}
            style={s.avatarRing}>
            <Avatar producer={p} size={76} />
            {mine ? (
              <View style={s.avatarBadge}>
                <UltraFill radius={12} sheen={false} />
                {editing === 'avatar' ? <ActivityIndicator color={C.onGrad} size="small" /> : <Text style={s.avatarBadgeText}>{t('spotlight.edit')}</Text>}
              </View>
            ) : null}
          </Pressable>
          <View style={s.actions}>
            <Button title={t('spotlight.share')} variant="secondary" size="sm" onPress={share} />
            <LikeButton producer={p} size="md" />
            {mine ? (
              <Button title={t('spotlight.editProfile')} variant="secondary" size="sm" onPress={() => router.push('/profile-edit')} />
            ) : (
              <FollowButton producer={p} />
            )}
          </View>
        </View>

        <View style={{ gap: 4 }}>
          <View style={s.nameRow}>
            <Text style={s.name}>{p.username}</Text>
            {isVerified(p) ? <VerifiedBadge size={16} /> : null}
          </View>
          <Text style={s.role}>
            {t('spotlight.followers', { count: compact.format(followerCount(social, p)) })}{p.role_tag ? ` · ${p.role_tag}` : ''}
          </Text>
          {social.error ? <Text style={[s.sub, { color: C.danger }]}>{social.error}</Text> : null}
          {editError ? <Text style={[s.sub, { color: C.danger }]}>{editError}</Text> : null}
          {p.bio ? (
            <Text style={s.sub}>{p.bio}</Text>
          ) : mine ? (
            <Pressable onPress={() => router.push('/profile-edit')} accessibilityRole="button">
              <Text style={[s.sub, { color: C.t3 }]}>{t('spotlight.addBio')} ›</Text>
            </Pressable>
          ) : null}
          {socials.length > 0 ? (
            <View style={s.socials}>
              {socials.map(([key, url]) => (
                <Pressable key={key} onPress={() => openWebLink(url)} accessibilityRole="link" hitSlop={6}>
                  <Text style={s.social}>{SOCIAL_LABELS[key.toLowerCase()] ?? key} ↗</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        <View style={s.stats}>
          <Stat label={t('spotlight.tier')} value={p.spotlight_tier ?? '–'} />
          <Stat label={t('spotlight.score')} value={String(p.spotlight_score ?? 0)} mono divider />
          <Stat label={t('spotlight.streakLabel')} value={t('spotlight.days', { count: st?.current_streak ?? p.current_streak ?? 0 })} mono divider />
          <Stat label={t('spotlight.best')} value={t('spotlight.days', { count: st?.longest_streak ?? 0 })} mono divider />
        </View>

        {page.data?.youtube ? (
          <ProducerChannelCard channel={page.data.youtube} />
        ) : perf?.subscriber_count ? (
          <Text style={s.sub}>
            YouTube: <Text style={s.mono}>{compact.format(perf.subscriber_count)}</Text> {t('spotlight.subscribersWord')} ·{' '}
            <Text style={s.mono}>{compact.format(perf.total_views ?? 0)}</Text> {t('spotlight.viewsWord')}
          </Text>
        ) : null}

        {topBeat ? (
          <View style={{ gap: 8 }}>
            <SectionLabel
              right={
                mine ? (
                  <Pressable onPress={() => router.push('/profile-edit')} hitSlop={8} accessibilityRole="button">
                    <Text style={s.change}>{t('spotlight.change')}</Text>
                  </Pressable>
                ) : undefined
              }>
              {t('spotlight.topBeat')}
            </SectionLabel>
            <TopBeat key={topBeat.url} beat={topBeat} />
          </View>
        ) : mine ? (
          <Button title={t('spotlight.addTopBeat')} variant="secondary" size="md" onPress={() => router.push('/profile-edit')} />
        ) : null}

        {(p.tags ?? []).length > 0 ? (
          <View style={s.chips}>
            {(p.tags ?? []).slice(0, 6).map((tag) => (
              <Text key={tag} style={s.chip}>
                {tag}
              </Text>
            ))}
          </View>
        ) : null}

        <View>
          <View style={{ paddingBottom: 8 }}>
            <SectionLabel>{t('spotlight.latestUploads')}</SectionLabel>
          </View>
          {stats.loading ? (
            <ActivityIndicator color={C.t2} style={{ alignSelf: 'flex-start' }} />
          ) : beats.filter((b) => b.url).length === 0 ? (
            <Text style={s.muted}>{t('spotlight.noChannel')}</Text>
          ) : (
            beats
              .filter((b) => b.url)
              .map((b, i, arr) => (
                <Pressable
                  key={b.url ?? i}
                  onPress={() => openWebLink(b.url)}
                  accessibilityRole="link"
                  style={({ pressed }) => [s.video, i === arr.length - 1 && s.lastRow, pressed && { backgroundColor: C.card }]}>
                  {b.thumbnail ? <Image source={{ uri: b.thumbnail }} style={s.thumb} contentFit="cover" /> : null}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.videoTitle} numberOfLines={2}>
                      {b.title}
                    </Text>
                    {b.published_at ? <Text style={s.mono}>{new Date(b.published_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</Text> : null}
                  </View>
                  {b.views != null ? <Text style={s.mono}>{compact.format(b.views)}</Text> : null}
                </Pressable>
              ))
          )}
        </View>
      </View>
      {cropper}
    </ScrollView>
  );
}

function Stat({ label, value, mono, divider }: { label: string; value: string; mono?: boolean; divider?: boolean }) {
  const s = useStyles();
  return (
    <View style={[s.stat, divider && s.statDivider]}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, mono && { fontFamily: F.monoMedium }]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  root: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  banner: { aspectRatio: 4, backgroundColor: C.card2, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  grabberHit: { position: 'absolute', top: 0, left: 0, right: 0, height: 28, alignItems: 'center', justifyContent: 'center' },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.85)', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  body: { paddingHorizontal: 20, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: -36 },
  avatarRing: { borderRadius: 42, borderWidth: 4, borderColor: C.bg },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 4 },
  editPill: {
    position: 'absolute',
    // Right side: the picture overlaps the banner's lower left corner.
    right: 12,
    bottom: 10,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 7,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderWidth: 1,
    borderColor: C.line,
  },
  editPillText: { color: C.text, fontSize: 12, ...font('500') },
  avatarBadge: {
    position: 'absolute',
    right: -6,
    bottom: 0,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: C.gradB,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBadgeText: { color: C.onGrad, fontSize: 11, ...font('600') },
  change: { color: C.t2, fontSize: 13, ...font('500') },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: C.text, fontSize: 22, letterSpacing: -0.2, ...display },
  role: { color: C.t2, fontSize: 12, fontFamily: F.mono },
  sub: { color: C.t2, fontSize: 14, lineHeight: 20, ...font() },
  muted: { color: C.t3, fontSize: 13, ...font() },
  mono: { color: C.t2, fontSize: 12.5, fontFamily: F.mono },
  socials: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingTop: 4 },
  social: { color: C.text, fontSize: 13, ...font() },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.lineSoft },
  stat: { flex: 1, paddingVertical: 12, gap: 3 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: C.lineSoft, paddingLeft: 10 },
  statLabel: { color: C.t2, fontSize: 11, ...font() },
  statValue: { color: C.text, fontSize: 16, ...font('600') },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    color: C.t2,
    fontSize: 11.5,
    fontFamily: F.mono,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: R.chip,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden',
  },
  video: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.lineSoft },
  thumb: { width: 72, height: 40, borderRadius: 6, backgroundColor: C.card2 },
  videoTitle: { color: C.text, fontSize: 14, lineHeight: 19, ...font() },
  lastRow: { borderBottomWidth: 1, borderBottomColor: C.lineSoft },
}));
