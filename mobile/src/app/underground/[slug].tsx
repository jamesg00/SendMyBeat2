import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/api/auth';
import * as api from '@/api/endpoints';
import type { UndergroundCard, UndergroundClaim } from '@/api/endpoints';
import { useRequest } from '@/api/use-request';
import { Avatar, isVerified, openWebLink, TopBeat, topBeatOf, VerifiedBadge } from '@/components/producer';
import { Button, SectionLabel } from '@/components/ui';
import { F, R, display, font, makeStyles, useColors } from '@/theme';

const SITE = 'https://sendmybeat.com';
const MIN_MESSAGE = 10;
const MAX_MESSAGE = 1000;
const SOCIAL_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  twitter: 'X',
  x: 'X',
  beatstars: 'BeatStars',
  soundcloud: 'SoundCloud',
  spotify: 'Spotify',
  website: 'Website',
};
const isWebLink = (url: unknown): url is string => typeof url === 'string' && /^https?:\/\/\S+$/i.test(url.trim());

// Leaving a shared link that opened straight onto this screen goes to the app instead.
const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

// An Underground producer's profile: made by James before the producer had an account.
// Opens from Spotlight or a shared https://sendmybeat.com/underground/<slug> link, signed in or not.
export default function UndergroundScreen() {
  const C = useColors();
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const profile = useRequest(() => api.undergroundProfile(slug));
  const p = profile.data?.profile;

  if (!p) {
    return (
      <View style={[s.root, s.center]}>
        {profile.error ? (
          <View style={{ gap: 12, alignItems: 'center', paddingHorizontal: 32 }}>
            <Text style={s.sub}>{profile.error}</Text>
            <Button title="Close" variant="secondary" size="md" onPress={close} />
          </View>
        ) : (
          <ActivityIndicator color={C.t2} />
        )}
      </View>
    );
  }

  const topBeat = topBeatOf(p);
  const socials = Object.entries(p.social_links ?? {}).filter((e): e is [string, string] => isWebLink(e[1]));
  const samples = (p.samples ?? []).filter((x) => isWebLink(x.url));
  const share = () => {
    const url = `${SITE}${p.share_path || `/underground/${p.underground_slug}`}`;
    const text = `${p.username} on SendMyBeat Underground`;
    void Share.share(Platform.OS === 'ios' ? { message: text, url } : { message: `${text}: ${url}`, title: text }).catch(() => {});
  };

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={s.root}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScrollEndDrag={(e) => {
          if (e.nativeEvent.contentOffset.y < -70) close();
        }}>
        {p.banner_url ? <Image source={{ uri: p.banner_url }} style={s.banner} contentFit="cover" /> : <View style={s.banner} />}
        <Pressable onPress={close} style={s.grabberHit} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close profile" accessibilityHint="Or swipe down">
          <View style={s.grabber} />
        </Pressable>

        <View style={s.body}>
          <View style={s.head}>
            <View style={s.avatarRing}>
              <Avatar producer={p} size={76} />
            </View>
            <View style={s.actions}>
              <Button title="Share" variant="secondary" size="sm" onPress={share} />
            </View>
          </View>

          <View style={{ gap: 4 }}>
            <View style={s.nameRow}>
              <Text style={s.name}>{p.username}</Text>
              {isVerified(p) ? <VerifiedBadge size={16} /> : null}
            </View>
            <Text style={s.role}>
              {p.role_tag || 'Underground'}
              {p.claimed ? ' · Claimed' : ''}
            </Text>
            {p.bio ? <Text style={s.sub}>{p.bio}</Text> : null}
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

          {(p.tags ?? []).length > 0 ? (
            <View style={s.chips}>
              {(p.tags ?? []).map((t) => (
                <Text key={t} style={s.chip}>
                  {t}
                </Text>
              ))}
            </View>
          ) : null}

          {topBeat ? (
            <View style={{ gap: 8 }}>
              <SectionLabel>Top beat</SectionLabel>
              <TopBeat key={topBeat.url} beat={topBeat} />
            </View>
          ) : null}

          {samples.length > 0 ? (
            <View>
              <View style={{ paddingBottom: 8 }}>
                <SectionLabel>Beats</SectionLabel>
              </View>
              {samples.map((x, i) => (
                <Pressable
                  key={`${x.url}-${i}`}
                  onPress={() => openWebLink(x.url)}
                  accessibilityRole="link"
                  style={({ pressed }) => [s.row, i === samples.length - 1 && s.lastRow, pressed && { backgroundColor: C.card }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.rowTitle} numberOfLines={2}>
                      {x.title || 'Beat'}
                    </Text>
                    <Text style={s.mono} numberOfLines={1}>
                      {x.url.replace(/^https?:\/\/(www\.)?/, '')}
                    </Text>
                  </View>
                  <Text style={s.mono}>↗</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <ClaimArea profile={p} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// "Is this you?": sign in, then send a claim James reviews on the website.
function ClaimArea({ profile: p }: { profile: UndergroundCard }) {
  const s = useStyles();
  const { user } = useAuth();

  if (!user) {
    if (p.claimed) return null;
    return (
      <View style={s.claimBox}>
        <Text style={s.claimTitle}>Is this you?</Text>
        <Text style={s.sub}>Sign in to your SendMyBeat account to claim this profile and make it your own.</Text>
        <Button title="Sign in to claim" size="md" onPress={() => router.push({ pathname: '/auth', params: { mode: 'login' } })} />
      </View>
    );
  }
  return <SignedInClaim profile={p} />;
}

function SignedInClaim({ profile: p }: { profile: UndergroundCard }) {
  const C = useColors();
  const s = useStyles();
  const mine = useRequest(() => api.myUndergroundClaim(p.underground_slug));

  if (mine.loading && !mine.data) return <ActivityIndicator color={C.t2} style={{ alignSelf: 'flex-start' }} />;
  if (mine.error || !mine.data) {
    return (
      <View style={s.claimBox}>
        <Text style={[s.sub, { color: C.danger }]}>{mine.error ?? 'Could not load your claim.'}</Text>
        <Button title="Try again" variant="secondary" size="md" onPress={mine.reload} />
      </View>
    );
  }

  const { claim, owns } = mine.data;
  if (owns || claim?.status === 'approved') {
    return (
      <View style={s.claimBox}>
        <View style={s.nameRow}>
          <VerifiedBadge size={16} />
          <Text style={s.claimTitle}>This is your profile</Text>
        </View>
        <Text style={s.sub}>Change your picture, bio, links and top beat in Edit profile. Your changes show here and in Spotlight.</Text>
        <Button title="Edit profile" variant="secondary" size="md" onPress={() => router.push('/profile-edit')} />
      </View>
    );
  }
  if (claim?.status === 'pending') {
    return (
      <View style={s.claimBox}>
        <Text style={s.claimTitle}>Claim under review</Text>
        <Text style={s.sub}>James is checking your claim. This profile becomes yours as soon as it’s approved.</Text>
      </View>
    );
  }
  if (p.claimed) {
    return (
      <View style={s.claimBox}>
        <Text style={s.claimTitle}>Already claimed</Text>
        <Text style={s.sub}>The producer has already claimed this profile.</Text>
      </View>
    );
  }
  return (
    <ClaimForm
      slug={p.underground_slug}
      name={p.username}
      rejected={claim?.status === 'rejected' ? claim : null}
      onSent={(next) => mine.setData(() => ({ claim: next, owns: false }))}
    />
  );
}

function ClaimForm({ slug, name, rejected, onSent }: { slug: string; name: string; rejected: UndergroundClaim | null; onSent: (c: UndergroundClaim) => void }) {
  const C = useColors();
  const s = useStyles();
  const [message, setMessage] = useState('');
  const [proof, setProof] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const len = message.trim().length;
  const messageOk = len >= MIN_MESSAGE && len <= MAX_MESSAGE;
  const proofOk = !proof.trim() || /^https:\/\/\S+\.\S+/i.test(proof.trim());
  const ready = messageOk && proofOk;

  const send = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.claimUnderground(slug, { message: message.trim(), proof_url: proof.trim() || undefined });
      onSent(res.claim);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your claim.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.claimBox}>
      <Text style={s.claimTitle}>Are you {name}?</Text>
      <Text style={s.sub}>
        Prove it’s you: paste a link to a post, story or DM from your own account that mentions SendMyBeat, or tell us how to reach you. James reviews every claim.
      </Text>
      {rejected ? (
        <Text style={s.notice}>
          {rejected.note ? `Your last claim wasn’t approved: ${rejected.note}` : 'Your last claim wasn’t approved.'} You can send a new one.
        </Text>
      ) : null}
      <View style={{ gap: 6 }}>
        <Text style={s.label}>MESSAGE</Text>
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="e.g. It’s me, check my Instagram story from today"
          placeholderTextColor={C.t3}
          style={[s.input, s.textArea]}
          multiline
          maxLength={MAX_MESSAGE}
          textAlignVertical="top"
          accessibilityLabel="Message"
        />
        <Text style={s.hint}>{len < MIN_MESSAGE ? `${MIN_MESSAGE - len} more characters` : `${len} / ${MAX_MESSAGE}`}</Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={s.label}>PROOF LINK (OPTIONAL)</Text>
        <TextInput
          value={proof}
          onChangeText={setProof}
          placeholder="https://instagram.com/…"
          placeholderTextColor={C.t3}
          style={s.input}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          accessibilityLabel="Proof link"
        />
        {proofOk ? null : <Text style={s.hint}>Paste a full link starting with https://</Text>}
      </View>
      {error ? <Text style={[s.sub, { color: C.danger }]}>{error}</Text> : null}
      <Button title={busy ? 'Sending…' : 'Send claim'} size="md" variant={ready ? 'primary' : 'secondary'} onPress={ready && !busy ? () => void send() : undefined} />
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  root: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  banner: { height: 150, backgroundColor: C.card2, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  grabberHit: { position: 'absolute', top: 0, left: 0, right: 0, height: 28, alignItems: 'center', justifyContent: 'center' },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.85)', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  body: { paddingHorizontal: 20, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: -36 },
  avatarRing: { borderRadius: 42, borderWidth: 4, borderColor: C.bg },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: C.text, fontSize: 22, letterSpacing: -0.2, ...display },
  role: { color: C.t2, fontSize: 12, fontFamily: F.mono },
  sub: { color: C.t2, fontSize: 14, lineHeight: 20, ...font() },
  mono: { color: C.t2, fontSize: 12.5, fontFamily: F.mono },
  socials: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingTop: 4 },
  social: { color: C.text, fontSize: 13, ...font() },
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.lineSoft },
  rowTitle: { color: C.text, fontSize: 14, lineHeight: 19, ...font() },
  lastRow: { borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  claimBox: { gap: 12, padding: 14, borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  claimTitle: { color: C.text, fontSize: 17, ...font('600') },
  notice: { color: C.text, fontSize: 13, lineHeight: 18, padding: 12, borderRadius: R.ctl, backgroundColor: C.dangerSoft, ...font() },
  label: { color: C.t3, fontSize: 11, letterSpacing: 0.4, fontFamily: F.monoMedium },
  hint: { color: C.t3, fontSize: 12, ...font() },
  input: { minHeight: 44, paddingHorizontal: 12, borderRadius: R.ctl, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg, color: C.text, fontSize: 15, ...font() },
  textArea: { minHeight: 92, paddingTop: 10 },
}));
