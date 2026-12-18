import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect } from 'react';
import { Linking, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useAuth } from '@/api/auth';
import type { PickedFile, Producer, TopBeat as TopBeatData } from '@/api/endpoints';
import { GradientFill, PlayPauseIcon } from '@/components/ui';
import { UltraFill, gradGlow } from '@/components/ultra';
import { t as tNow, useT } from '@/i18n';
import { followersOf, likesOf, toggleFollow, toggleLike, useSocial } from '@/state/social';
import { F, font, makeStyles, useColors } from '@/theme';

// Producers the Spotlight tab already loaded, so a profile can open instantly before its stats arrive.
const known = new Map<string, Producer>();
export const rememberProducers = (list: Producer[]) => list.forEach((p) => known.set(p.user_id, p));
export const knownProducer = (id: string) => known.get(id);

// Bumped when you edit your own profile, so Spotlight knows to fetch again when you come back.
let profileEdits = 0;
export const markProfileEdited = () => {
  profileEdits += 1;
};
export const profileEditCount = () => profileEdits;

export const isVerified = (p: Producer) => p.verification_status === 'approved';

// The server takes JPG, PNG or WEBP; anything else is sent as a JPEG.
function pickedFrom(a: ImagePicker.ImagePickerAsset): PickedFile {
  const mimeType = a.mimeType === 'image/png' || a.mimeType === 'image/webp' ? a.mimeType : 'image/jpeg';
  return { uri: a.uri, name: `image.${mimeType.split('/')[1].replace('jpeg', 'jpg')}`, mimeType, file: a.file };
}

/** Pick and crop a profile picture. */
export async function pickProfileImage(aspect: [number, number]): Promise<PickedFile | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect,
    quality: 0.85,
    // The server takes JPG, PNG or WEBP; this makes iOS hand back a JPEG instead of HEIC.
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  if (res.canceled) return null;
  return pickedFrom(res.assets[0]);
}

export type PickedImage = PickedFile & { width: number; height: number };

/** Pick a banner photo, uncropped, with its size shown upright: the banner cropper picks the part. */
export async function pickBannerImage(): Promise<PickedImage | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    // The system editor can't crop 4:1 on iOS (it is always square), so useBannerCropper does it.
    allowsEditing: false,
    quality: 0.85,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  if (res.canceled) return null;
  const a = res.assets[0];
  return { ...pickedFrom(a), width: a.width, height: a.height };
}

/** Open a link from a producer profile, but only real web pages, never tel:, intent: or app links. */
export function openWebLink(url: string | null | undefined) {
  if (url && /^https?:\/\/[^\s]+$/i.test(url.trim())) void Linking.openURL(url.trim());
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
/** 1.2K, 3.4M: counts in small spaces. */
export const formatCount = (n: number) => compact.format(n);

// Heart with the in-app like count. Your own profile shows the count without the button.
export function LikeButton({ producer, size = 'sm' }: { producer: Producer; size?: 'sm' | 'md' }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const social = useSocial();
  const { user } = useAuth();
  const mine = user?.id === producer.user_id;
  const liked = social.liked.has(producer.user_id);
  const count = likesOf(social, producer);
  const h = size === 'md' ? 34 : 30;
  return (
    <Pressable
      onPress={mine ? undefined : () => void toggleLike(producer)}
      disabled={mine}
      accessibilityRole="button"
      accessibilityState={{ selected: liked, disabled: mine }}
      accessibilityLabel={t(liked ? 'spotlight.unlikeA11y' : 'spotlight.likeA11y', { name: producer.username, count })}
      hitSlop={6}
      style={({ pressed }) => [s.pill, { height: h }, liked && s.pillOn, pressed && { transform: [{ scale: 0.94 }] }]}>
      <Text style={{ color: liked ? C.danger : C.t2, fontSize: 13 }}>{liked ? '♥' : '♡'}</Text>
      <Text style={[s.count, liked && { color: C.text }]}>{compact.format(count)}</Text>
    </Pressable>
  );
}

export function FollowButton({ producer }: { producer: Producer }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const social = useSocial();
  const { user } = useAuth();
  if (user?.id === producer.user_id) return null;
  const following = social.following.has(producer.user_id);
  return (
    <Pressable
      onPress={() => void toggleFollow(producer)}
      accessibilityRole="button"
      accessibilityState={{ selected: following }}
      accessibilityLabel={t(following ? 'spotlight.unfollowA11y' : 'spotlight.followA11y', { name: producer.username })}
      style={({ pressed }) => [
        s.follow,
        following ? { backgroundColor: C.card2, borderWidth: 1, borderColor: C.line } : [{ backgroundColor: C.gradB }, gradGlow(C, 0.6)],
        pressed && { transform: [{ scale: 0.96 }] },
      ]}>
      {following ? null : <UltraFill radius={9} />}
      <Text style={[s.followText, { color: following ? C.text : C.onGrad }]}>{following ? t('spotlight.following') : t('spotlight.follow')}</Text>
    </Pressable>
  );
}

export const followerCount = (social: ReturnType<typeof useSocial>, p: Producer) => followersOf(social, p);


export function Avatar({ producer, size, ring }: { producer: Producer; size: number; ring?: string }) {
  const s = useStyles();
  const t = useT();
  const box = {
    width: size,
    height: size,
    borderRadius: size / 2,
    ...(ring ? { borderWidth: 2, borderColor: ring } : null),
  };
  if (hasOwnPicture(producer)) {
    return <Image source={{ uri: producer.avatar_url! }} style={[s.avatar, box]} contentFit="cover" accessibilityLabel={producer.username} />;
  }
  return (
    <View
      accessible
      style={[s.initials, box, { backgroundColor: avatarColor(producer.user_id || producer.username || '') }]}
      accessibilityLabel={t('spotlight.noPictureA11y', { name: producer.username })}
      accessibilityRole="image">
      <Text style={[s.initialsText, { fontSize: Math.round(size * 0.38) }]} allowFontScaling={false} importantForAccessibility="no">
        {initialsOf(producer.username)}
      </Text>
    </View>
  );
}

// The server fills in a generated SVG for producers without a picture; uploads are always JPEG/WebP.
const hasOwnPicture = (p: Producer) => !!p.avatar_url && !p.avatar_url.startsWith('data:image/svg');

// Producers without a picture get their initials on a color of their own: the same producer
// always lands on the same color, picked from their id.
const AVATAR_COLORS = ['#7c5cff', '#ff5c8a', '#22c1c3', '#f5a623', '#3fb950', '#e05d44', '#4f8cff', '#c86bfa', '#14b8a6', '#f97316'];

function avatarColor(key: string) {
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h * 33) ^ key.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/** Up to two letters: the first of each of the first two words (alx.made -> AM), or the first two of one word (nightshift -> NI). */
function initialsOf(name: string | null | undefined) {
  const parts = (name ?? '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = (word: string) => Array.from(word)[0] ?? '';
  if (parts.length >= 2) return (first(parts[0]) + first(parts[1])).toUpperCase();
  return Array.from(parts[0]).slice(0, 2).join('').toUpperCase();
}

export function VerifiedBadge({ size = 14 }: { size?: number }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  return (
    <View style={[s.badge, { width: size, height: size, borderRadius: size / 2 }]} accessibilityLabel={t('spotlight.verified')} accessibilityRole="image">
      <Text style={{ color: C.bg, fontSize: size * 0.7, lineHeight: size, ...font('700') }}>✓</Text>
    </View>
  );
}

const isYouTube = (url: string) => /(?:youtube\.com|youtu\.be)\//i.test(url);
const isAudioFile = (url: string) => /\.(mp3|m4a|wav|aac|ogg|flac)(\?|$)/i.test(url);

/** Uploaded audio plays inside the app; YouTube and other links open outside it. */
const playsHere = (beat: TopBeatData) => beat.kind === 'audio' && (isAudioFile(beat.url) || !!beat.file_id || /\/top-beat\/audio/.test(beat.url));

/** The producer's top beat, from the structured field or, for older profiles, the plain link. */
export function topBeatOf(p: Producer): TopBeatData | null {
  if (p.top_beat?.url) return p.top_beat;
  const url = p.top_beat_url?.trim();
  if (!url) return null;
  return { kind: isYouTube(url) ? 'youtube' : isAudioFile(url) ? 'audio' : 'link', url, title: tNow('spotlight.topBeat') };
}

function clock(sec: number) {
  const t = Math.max(0, Math.floor(sec));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

// YouTube top beats show their thumbnail and open in YouTube; uploaded audio plays right here.
export function TopBeat({ beat }: { beat: TopBeatData }) {
  const s = useStyles();
  const t = useT();
  if (playsHere(beat)) {
    return <PlayableBeat url={beat.url} title={beat.title || t('spotlight.topBeat')} />;
  }
  return (
    <Pressable
      onPress={() => openWebLink(beat.url)}
      style={({ pressed }) => [s.beat, pressed && { opacity: 0.7 }]}
      accessibilityRole="link"
      accessibilityLabel={t(beat.kind === 'youtube' ? 'spotlight.opensYoutubeA11y' : 'spotlight.opensLinkA11y', { title: beat.title || t('spotlight.topBeat') })}>
      {beat.thumbnail ? (
        <Image source={{ uri: beat.thumbnail }} style={s.thumb} contentFit="cover" />
      ) : (
        <View style={s.play}>
          <Text style={s.playIcon}>↗</Text>
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.beatTitle} numberOfLines={2}>
          {beat.title || t('spotlight.topBeat')}
        </Text>
        <Text style={s.beatMeta} numberOfLines={1}>
          {beat.kind === 'youtube' ? 'YouTube ↗' : beat.url.replace(/^https?:\/\/(www\.)?/, '')}
        </Text>
      </View>
    </Pressable>
  );
}

function PlayableBeat({ url, title }: { url: string; title: string }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);
  const duration = status.duration || 0;
  const played = duration > 0 ? status.currentTime / duration : 0;

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true });
  }, []);

  const toggle = () => {
    if (status.playing) return player.pause();
    if (duration > 0 && status.currentTime >= duration - 0.2) void player.seekTo(0);
    player.play();
  };

  return (
    <View style={s.beat}>
      <Pressable
        onPress={toggle}
        style={[s.play, { backgroundColor: C.gradB }]}
        accessibilityRole="button"
        accessibilityLabel={t(status.playing ? 'spotlight.pauseA11y' : 'spotlight.playA11y', { title })}>
        <UltraFill radius={17} sheen={false} />
        <PlayPauseIcon playing={status.playing} color={C.onGrad} />
      </Pressable>
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={s.beatTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={s.track}>
          <View style={[s.trackFill, { width: `${played * 100}%` }]}>
            <GradientFill angle="horizontal" />
          </View>
        </View>
      </View>
      <Text style={s.beatMeta}>{duration > 0 ? `${clock(status.currentTime)} / ${clock(duration)}` : status.isBuffering ? t('spotlight.loading') : ''}</Text>
    </View>
  );
}

/** The top beat as one full-width button: uploaded audio plays right here, anything else opens like TopBeat. */
export function PlayBeatButton({ beat, style }: { beat: TopBeatData; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  const title = beat.title || t('spotlight.topBeat');
  if (playsHere(beat)) return <PlayHereButton url={beat.url} title={title} style={style} />;
  return (
    <BeatButton
      playing={false}
      onPress={() => openWebLink(beat.url)}
      a11y={t(beat.kind === 'youtube' ? 'spotlight.opensYoutubeA11y' : 'spotlight.opensLinkA11y', { title })}
      style={style}
    />
  );
}

function PlayHereButton({ url, title, style }: { url: string; title: string; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);
  const duration = status.duration || 0;

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true });
  }, []);

  const toggle = () => {
    if (status.playing) return player.pause();
    if (duration > 0 && status.currentTime >= duration - 0.2) void player.seekTo(0);
    player.play();
  };

  return <BeatButton playing={status.playing} onPress={toggle} a11y={t(status.playing ? 'spotlight.pauseA11y' : 'spotlight.playA11y', { title })} style={style} />;
}

function BeatButton({ playing, onPress, a11y, style }: { playing: boolean; onPress: () => void; a11y: string; style?: StyleProp<ViewStyle> }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [s.beatButton, { backgroundColor: C.gradB }, pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] }, style]}>
      <UltraFill radius={10} sheen={false} />
      <PlayPauseIcon playing={playing} size={11} color={C.onGrad} />
      <Text style={[s.beatButtonText, { color: C.onGrad }]} numberOfLines={1}>
        {playing ? t('spotlight.pauseBeat') : t('spotlight.playBeat')}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles((C) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card2,
  },
  pillOn: { borderColor: C.dangerLine, backgroundColor: C.dangerSoft },
  count: { color: C.t2, fontSize: 12.5, fontFamily: F.mono },
  follow: { height: 34, paddingHorizontal: 14, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  followText: { fontSize: 13, ...font('600') },
  avatar: { backgroundColor: C.card2, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initials: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initialsText: { color: '#FFFFFF', includeFontPadding: false, ...font('700') },
  badge: { backgroundColor: C.text, alignItems: 'center', justifyContent: 'center' },
  beat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.lineSoft,
    backgroundColor: C.card2,
  },
  play: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 72, height: 40, borderRadius: 6, backgroundColor: C.card2 },
  track: { height: 2, backgroundColor: C.line, overflow: 'hidden' },
  trackFill: { height: 2, overflow: 'hidden', backgroundColor: C.acc },
  playIcon: { color: C.text, fontSize: 12, ...font('700') },
  beatTitle: { color: C.text, fontSize: 13, ...font('500') },
  beatMeta: { color: C.t3, fontSize: 11.5, fontFamily: F.mono },
  beatButton: { height: 38, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 12, overflow: 'hidden' },
  beatButtonText: { fontSize: 13.5, flexShrink: 1, ...font('600') },
}));
