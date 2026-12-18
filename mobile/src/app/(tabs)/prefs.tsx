import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, Switch, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useAuth } from '@/api/auth';
import * as api from '@/api/endpoints';
import type { SubscriptionStatus } from '@/api/endpoints';
import { useRequest } from '@/api/use-request';
import { Avatar } from '@/components/producer';
import { PlanCard, usePlan } from '@/components/pros';
import { manageBilling, monthDay, openPaywall, planName, refreshSubscription, useSubscription } from '@/state/billing';
import { LANGUAGES, useLanguage, useT } from '@/i18n';
import { iconFor, useIconPrefs } from '@/state/app-icon';
import { openTour } from '@/state/tour';
import { AppIcon, Button, EdgeCard, ListGroup, ListRow, Meter, Screen, SectionLabel } from '@/components/ui';
import { F, R, font, makeStyles, THEMES, useColors, useThemeId } from '@/theme';

// Translation keys, looked up at render.
const VERIFICATION: Record<string, string> = {
  none: 'prefs.verifyNone',
  pending: 'prefs.verifyPending',
  approved: 'prefs.verifyApproved',
  rejected: 'prefs.verifyRejected',
};

type T = ReturnType<typeof useT>;

const newFeedback = (summary: api.AdminInboxSummary | null) => {
  const bugs = summary?.bugs.new ?? 0;
  const ideas = summary?.ideas.new ?? 0;
  const parts = [bugs ? `${bugs} bug${bugs === 1 ? '' : 's'}` : '', ideas ? `${ideas} idea${ideas === 1 ? '' : 's'}` : ''].filter(Boolean);
  return parts.length ? `${parts.join(', ')} new` : undefined;
};

const site = (path: string) => WebBrowser.openBrowserAsync(`https://www.sendmybeat.com${path}`);

export default function ProfileScreen() {
  const s = useStyles();
  const t = useT();
  const language = useLanguage();
  const themeId = useThemeId();
  const { plan: stylePlan, setPlan: setStylePlan } = usePlan();
  const { user, signOut, refreshUser } = useAuth();
  const sub = useSubscription();
  const yt = useRequest(api.youtubeStatus);
  const descriptions = useRequest(api.descriptions);
  const me = useRequest(api.myProducer);
  const reloadMe = me.reload;
  // Admins see how many bug reports, ideas and verification requests are new.
  const isAdmin = !!user?.is_admin;
  const inbox = useRequest(() => (isAdmin ? api.adminInboxSummary() : Promise.resolve(null)));
  const refreshInbox = inbox.refresh;
  // Coming back from Edit profile shows the new picture and details.
  useFocusEffect(
    useCallback(() => {
      reloadMe();
      void refreshSubscription();
      void refreshInbox();
      // Picks up an email choice made on the website.
      void refreshUser();
    }, [reloadMe, refreshInbox, refreshUser]),
  );

  const plan = planName(sub);
  const iconPrefs = useIconPrefs();
  const iconId = iconFor(!!sub?.is_subscribed, iconPrefs);
  const iconName = iconId ? t(`appSettings.icon${iconId}`) : 'SendMyBeat';
  // Reward Plus has no Stripe subscription, so there's no billing page: show the plans instead.
  const openBilling = () => (sub?.is_subscribed && !sub.reward_plus ? void manageBilling() : openPaywall('needs_plan'));
  const openSpotlight = me.data ? () => router.push({ pathname: '/producer/[id]', params: { id: me.data!.user_id } }) : undefined;

  return (
    <Screen title={t('prefs.title')} icon={<AppIcon size={26} />}>
      <EdgeCard glow style={s.card}>
        <View style={s.cardHead}>
          <Pressable onPress={openSpotlight} disabled={!openSpotlight} accessibilityRole="button" accessibilityLabel={t('prefs.openSpotlight')}>
            {me.data ? (
              <Avatar producer={me.data} size={56} />
            ) : (
              <View style={s.avatar} accessibilityRole="image" accessibilityLabel={user?.username}>
                <Text style={s.avatarText}>{user?.username.charAt(0).toUpperCase()}</Text>
              </View>
            )}
          </Pressable>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={s.name} numberOfLines={1}>
              {user?.username}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {sub ? <Text style={[s.chip, sub.is_subscribed && s.chipOn]}>{planChip(sub, t)}</Text> : null}
              <Text style={s.sub} numberOfLines={1}>
                {planLine(sub, t)}
              </Text>
            </View>
          </View>
          <Button title={t('prefs.edit')} variant="secondary" size="sm" onPress={() => router.push('/profile-edit')} />
        </View>

        {sub?.is_subscribed ? (
          <View style={s.meters}>
            <Usage label={sub.trial || sub.reward_plus ? t('prefs.aiToday') : t('prefs.aiMonth')} left={sub.daily_credits_remaining} total={sub.daily_credits_total} />
            <Usage label={sub.trial || sub.reward_plus ? t('prefs.uploadsToday') : t('prefs.uploads')} left={sub.upload_credits_remaining} total={sub.upload_credits_total} />
          </View>
        ) : null}

        {sub && !sub.pro_access ? (
          <Pressable
            onPress={() => openPaywall(sub.is_subscribed && !sub.reward_plus ? 'needs_pro' : 'needs_plan')}
            style={({ pressed }) => [s.upgrade, pressed && { opacity: 0.8 }]}
            accessibilityRole="button">
            <Text style={s.upgradeText}>
              {sub.reward_plus
                ? t('prefs.keepPlan', { plan: sub.reward_plan === 'max' ? 'Pro' : 'Plus' })
                : !sub.is_subscribed
                  ? sub.trial_available
                    ? t('prefs.startTrial')
                    : t('prefs.choosePlan')
                  : t('prefs.upgradePro')}
            </Text>
          </Pressable>
        ) : null}
      </EdgeCard>

      {stylePlan ? <PlanCard plan={stylePlan} onChange={setStylePlan} full /> : null}

      <View style={{ gap: 8 }}>
        <SectionLabel>{t('prefs.sectionApp')}</SectionLabel>
        <ListGroup>
          <ListRow
            left={<Tile icon="check" accent />}
            title={t('prefs.verification')}
            value={t(VERIFICATION[me.data?.verification_status ?? 'none'] ?? VERIFICATION.none)}
            onPress={() => router.push('/verify')}
          />
          <ListRow left={<Tile icon="compass" />} title={t('prefs.takeTour')} onPress={openTour} />
          <ListRow left={<Tile icon="chat" />} title={t('prefs.reportBug')} onPress={() => router.push('/feedback')} />
          <ListRow
            left={<Tile icon="theme" />}
            title={t('prefs.appearance')}
            value={THEMES.find((th) => th.id === themeId)?.label}
            onPress={() => router.push('/appearance')}
          />
          <ListRow left={<AppIcon size={28} />} title={t('prefs.appIcon')} value={iconName} onPress={() => router.push('/app-icon')} />
          <ListRow
            left={<Tile icon="globe" />}
            title={t('common.language')}
            value={LANGUAGES.find((l) => l.code === language)?.label}
            onPress={() => router.push('/language')}
          />
          <ListRow left={<Tile icon="heart" />} title={t('prefs.support')} onPress={() => router.push('/support')} last={!user?.is_admin} />
          {user?.is_admin ? <ListRow title="Admin · Pros photos and channels" onPress={() => router.push('/admin-pros')} /> : null}
          {user?.is_admin ? (
            <ListRow
              title="Admin · Verification requests"
              value={inbox.data?.verification.pending ? `${inbox.data.verification.pending} waiting` : undefined}
              onPress={() => router.push('/admin-verify')}
            />
          ) : null}
          {user?.is_admin ? (
            <ListRow
              title="Admin · Bug reports and ideas"
              value={newFeedback(inbox.data)}
              onPress={() => router.push('/admin-feedback')}
              last
            />
          ) : null}
        </ListGroup>
      </View>

      <View style={{ gap: 8 }}>
        <SectionLabel>{t('prefs.sectionAccount')}</SectionLabel>
        <ListGroup>
          <ListRow
            title="YouTube"
            right={
              <View style={s.status}>
                {yt.data?.connected ? <View style={s.dot} /> : null}
                <Text style={s.sub}>{yt.loading ? '…' : yt.data?.connected ? t('prefs.connected') : t('prefs.notConnected')}</Text>
                <Text style={s.chevron}>›</Text>
              </View>
            }
            onPress={() => site('/dashboard')}
          />
          {openSpotlight ? <ListRow title={t('prefs.mySpotlight')} onPress={openSpotlight} /> : null}
          <ListRow title={t('prefs.planBilling')} value={plan} onPress={openBilling} />
          <ListRow
            title={t('prefs.descriptions')}
            right={
              <View style={s.status}>
                <Text style={s.mono}>{descriptions.data?.length ?? '–'}</Text>
                <Text style={s.chevron}>›</Text>
              </View>
            }
            onPress={() => site('/dashboard')}
          />
          <EmailsRow />
          <ListRow title={t('prefs.privacy')} right={<Text style={s.external}>↗</Text>} onPress={() => site('/privacy-policy')} />
          <ListRow title={t('prefs.terms')} right={<Text style={s.external}>↗</Text>} onPress={() => site('/terms')} last />
        </ListGroup>
      </View>

      <Pressable onPress={signOut} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
        <Text style={s.signOut}>{t('prefs.signOut')}</Text>
      </Pressable>

      <View style={s.about} accessible accessibilityLabel={t('prefs.versionA11y', { version: Constants.expoConfig?.version ?? '' })}>
        <AppIcon size={36} />
        <Text style={s.aboutText}>SendMyBeat {Constants.expoConfig?.version ?? ''}</Text>
      </View>
    </Screen>
  );
}

// Marketing email consent. Saves on every flip: shows the new value straight away and goes back if the save fails.
// null (never asked) counts as off. Phone accounts may have no email yet; the choice still saves for when they add one.
function EmailsRow() {
  const t = useT();
  const C = useColors();
  const { user, updateUser } = useAuth();
  const [pending, setPending] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const on = pending ?? !!user?.email_opt_in;

  const toggle = async (next: boolean) => {
    if (pending !== null) return;
    setPending(next);
    setFailed(false);
    try {
      const res = await api.setEmailPreferences(next);
      updateUser({ email_opt_in: res.email_opt_in, email_opt_in_at: res.email_opt_in_at });
    } catch {
      setFailed(true);
    } finally {
      setPending(null);
    }
  };

  const subtitle = failed
    ? t('prefs.emailsFailed')
    : user?.email
      ? t('prefs.emailsHint')
      : `${t('prefs.emailsHint')}\n${t('prefs.emailsNoEmail')}`;

  return (
    <ListRow
      title={t('prefs.emails')}
      subtitle={subtitle}
      height={64}
      right={
        <Switch
          value={on}
          onValueChange={(v) => void toggle(v)}
          trackColor={{ false: C.card2, true: C.acc }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={C.card2}
          accessibilityLabel={t('prefs.emails')}
        />
      }
    />
  );
}

// Plan names (Plus, Pro, Free) stay in English; the words around them are translated.
const planChip = (sub: SubscriptionStatus, t: T) =>
  sub.trial
    ? t('prefs.chipTrial')
    : sub.reward_plus
      ? t('prefs.chipRewardFree', { plan: sub.reward_plan === 'max' ? 'PRO' : 'PLUS' })
      : sub.plan === 'max' || sub.plan === 'pro'
        ? sub.founding_member
          ? t('prefs.chipFounding')
          : 'PRO'
        : sub.plan === 'plus'
          ? 'PLUS'
          : 'FREE';

function planLine(sub: SubscriptionStatus | null, t: T) {
  if (!sub) return '…';
  if (sub.trial) return sub.trial_ends_at ? t('prefs.trialEnds', { date: monthDay(sub.trial_ends_at) }) : t('prefs.trialPerDay');
  if (sub.reward_plus) {
    const vars = { ai: sub.daily_credits_total, uploads: sub.upload_credits_total, date: monthDay(sub.reward_ends_at) };
    return sub.reward_ends_at ? t('prefs.rewardLineUntil', vars) : t('prefs.rewardLine', vars);
  }
  if (sub.is_subscribed) return t('prefs.monthLine', { ai: sub.daily_credits_total, uploads: sub.upload_credits_total });
  return t('prefs.freeLine');
}

function Usage({ label, left, total }: { label: string; left: number; total: number }) {
  const s = useStyles();
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <View style={s.usageHead}>
        <Text style={s.usageLabel}>{label}</Text>
        <Text style={s.usageValue}>
          {left}/{total}
        </Text>
      </View>
      <Meter value={total > 0 ? left / total : 0} height={3} gradient />
    </View>
  );
}

const TILE_ICONS: Record<string, (color: string) => ReactNode> = {
  check: (c) => <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={c} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  chat: (c) => <Path d="M4 5h16v11H8l-4 4z" stroke={c} strokeWidth={2} fill="none" strokeLinejoin="round" />,
  theme: (c) => (
    <>
      <Circle cx={12} cy={12} r={8} stroke={c} strokeWidth={2} fill="none" />
      <Path d="M12 4a8 8 0 0 0 0 16z" fill={c} />
    </>
  ),
  compass: (c) => (
    <>
      <Circle cx={12} cy={12} r={8.5} stroke={c} strokeWidth={2} fill="none" />
      <Path d="M15.2 8.8l-1.9 4.5-4.5 1.9 1.9-4.5z" fill={c} />
    </>
  ),
  globe: (c) => (
    <>
      <Circle cx={12} cy={12} r={8.5} stroke={c} strokeWidth={2} fill="none" />
      <Path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5z" stroke={c} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
    </>
  ),
  heart: (c) => <Path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" stroke={c} strokeWidth={2} fill="none" strokeLinejoin="round" />,
};

// A small rounded icon square at the start of a row.
function Tile({ icon, accent }: { icon: keyof typeof TILE_ICONS; accent?: boolean }) {
  const s = useStyles();
  const C = useColors();
  return (
    <View style={s.tile}>
      <Svg width={15} height={15} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
        {TILE_ICONS[icon](accent ? C.acc : C.text)}
      </Svg>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  // Inside the edge card (its 1px edge plus 15 keeps the old 16 padding).
  card: { gap: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.card2,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.t2, fontSize: 20, ...font('600') },
  name: { color: C.text, fontSize: 18, letterSpacing: -0.3, ...font('600') },
  chip: {
    color: C.t2,
    fontSize: 10.5,
    letterSpacing: 0.4,
    fontFamily: F.monoMedium,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden',
  },
  chipOn: { color: C.acc, borderColor: C.accLine },
  sub: { color: C.t2, fontSize: 12.5, flexShrink: 1, ...font() },
  meters: { flexDirection: 'row', gap: 14 },
  usageHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  usageLabel: { color: C.t2, fontSize: 12, ...font() },
  usageValue: { color: C.text, fontSize: 12, fontFamily: F.mono },
  upgrade: { height: 42, borderRadius: R.ctl, borderWidth: 1, borderColor: C.accLine, backgroundColor: C.accSoft, alignItems: 'center', justifyContent: 'center' },
  upgradeText: { color: C.acc, fontSize: 14, ...font('600') },
  tile: { width: 28, height: 28, borderRadius: 8, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  mono: { color: C.t2, fontSize: 13, fontFamily: F.mono },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.acc },
  chevron: { color: C.t3, fontSize: 20, marginTop: -2 },
  external: { color: C.t3, fontSize: 14, ...font() },
  signOut: { color: C.danger, fontSize: 15, ...font() },
  about: { alignItems: 'center', gap: 8, paddingTop: 8 },
  aboutText: { color: C.t3, fontSize: 12, fontFamily: F.mono },
}));
