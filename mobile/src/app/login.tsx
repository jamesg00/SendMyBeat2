import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polyline, Stop, Text as SvgText } from 'react-native-svg';

import { LandingRender } from '@/components/landing-render';
import { AppIcon, Aurora, Button, EdgeCard, JobProgress, Meter, SectionLabel, TopLight } from '@/components/ui';
import { useT } from '@/i18n';
import { AccentBar, CtaCard, GradPill, GradientSpan, InkButton, Rise, onGradSoft } from '@/components/ultra';
import { F, R, display, font, makeStyles, useColors } from '@/theme';

// The first screen before signing in: what SendMyBeat does, previews of each part of the app
// built from its own pieces, and the plans. Log in and sign up open the auth sheet.

const openAuth = (mode: 'login' | 'register') => router.push({ pathname: '/auth', params: { mode } });

// Same stages the Workflow tab shows while tags generate (translation keys).
const TAG_STEPS = ['home.stepReading', 'home.stepSearching', 'home.stepPulling', 'home.stepAsking', 'home.stepScoring'];

// Limits are FREE_STARTER_*, PLUS_V2_MONTHLY_* and PRO_V2_MONTHLY_* in backend/server.py; the
// website's plans (frontend/src/pages/LandingPage.js) say the same. Paying happens in the app.
// Plan names stay in English; badges and lines are translation keys, looked up at render.
const PLANS = [
  {
    name: 'Free',
    price: '$0',
    monthly: false,
    badge: 'auth.badgeNoCard',
    lines: ['auth.freeLine1', 'auth.freeLine2', 'auth.freeLine3', 'auth.freeLine4'],
  },
  {
    name: 'Plus',
    price: '$5',
    monthly: true,
    lines: ['auth.plusLine1', 'auth.plusLine2', 'auth.plusLine3', 'auth.plusLine4'],
  },
  {
    name: 'Pro',
    price: '$10',
    monthly: true,
    badge: 'auth.badgePopular',
    lines: ['auth.proLine1', 'auth.proLine2', 'auth.proLine3', 'auth.proLine4', 'auth.proLine5'],
  },
];

export default function LandingScreen() {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 360; // iPhone SE (1st gen) and small Androids
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={[s.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }]}
      showsVerticalScrollIndicator={false}>
      {/* Behind everything above the fold, so it never tints the text on top. */}
      <Aurora style={{ top: insets.top - 20, right: -90, width: 420, height: 340 }} />
      <View style={s.topBar}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <AppIcon size={30} />
          <Text style={s.logo} accessibilityRole="header">
            SendMyBeat
          </Text>
        </View>
        <Pressable onPress={() => openAuth('login')} hitSlop={8} style={s.topLink} accessibilityRole="button">
          <Text style={s.topLinkText}>{t('auth.logIn')}</Text>
        </Pressable>
      </View>

      {/* The hero rises in step by step, like the website's. */}
      <View style={{ gap: 14 }}>
        <Rise index={0}>
          <SectionLabel>{t('auth.heroKicker')}</SectionLabel>
        </Rise>
        <Rise index={1}>
          <Text style={[s.hero, narrow && { fontSize: 30, lineHeight: 36 }]}>
            {t('auth.heroTitle')} <GradientSpan>{t('auth.heroTitleAccent')}</GradientSpan>
          </Text>
        </Rise>
        <Rise index={2}>
          <Text style={s.lede}>{t('auth.heroLede')}</Text>
        </Rise>
      </View>

      <Rise index={3} style={{ gap: 10 }}>
        <Button title={t('auth.getStarted')} onPress={() => openAuth('register')} />
        <Button title={t('auth.logIn')} variant="secondary" onPress={() => openAuth('login')} />
        <Text style={s.fine}>{t('auth.heroFine')}</Text>
      </Rise>

      <Rise index={4} style={s.demoGlow}>
        <TagRunDemo />
      </Rise>

      <Feature n="01" title={t('auth.feat1Title')} body={t('auth.feat1Body')}>
        <TagEditorPreview />
      </Feature>

      <Feature n="02" title={t('auth.feat2Title')} body={t('auth.feat2Body')}>
        <LandingRender />
      </Feature>

      <Feature n="03" title={t('auth.feat3Title')} body={t('auth.feat3Body')}>
        <ChartPreview />
      </Feature>

      <Feature n="04" title={t('auth.feat4Title')} body={t('auth.feat4Body')}>
        <LeaderboardPreview />
      </Feature>

      <View style={{ gap: 12 }}>
        <View style={{ gap: 6 }}>
          <SectionLabel>{t('auth.pricing')}</SectionLabel>
          <Text style={s.h2}>{t('auth.pricingTitle')}</Text>
        </View>
        {PLANS.map((p) => {
          // The most popular plan gets the traveling gradient edge, like the plan that fits on the website.
          const pick = p.name === 'Pro';
          const per = p.monthly ? t('auth.perMonth') : '';
          const badge = p.badge ? t(p.badge) : null;
          const lines = p.lines.map((k) => t(k));
          const body = (
            <>
              <View style={s.planHead}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
                  <Text style={s.planName}>{p.name}</Text>
                  {badge ? pick ? <GradPill label={badge} style={{ alignSelf: 'center' }} /> : <Text style={s.planBadge}>{badge}</Text> : null}
                </View>
                <Text style={s.planPrice}>
                  {p.price}
                  <Text style={s.planPer}>{per}</Text>
                </Text>
              </View>
              {lines.map((line) => (
                <View key={line} style={s.planLine}>
                  <Text style={[s.planDash, pick && s.planDashPick]}>–</Text>
                  <Text style={s.planText}>{line}</Text>
                </View>
              ))}
            </>
          );
          return (
            <View
              key={p.name}
              accessible
              accessibilityLabel={`${t(p.monthly ? 'auth.planA11yMonthly' : 'auth.planA11y', { name: p.name, price: p.price })} ${lines.join('. ')}.`}>
              {pick ? (
                <EdgeCard glow style={{ gap: 8 }}>
                  {body}
                </EdgeCard>
              ) : (
                <View style={s.plan}>
                  <TopLight />
                  {body}
                </View>
              )}
            </View>
          );
        })}
        <Text style={s.note}>{t('auth.pricingNote')}</Text>
      </View>

      <CtaCard>
        <Text style={[s.h2, { color: C.onGrad }]}>{t('auth.ctaTitle')}</Text>
        <InkButton title={t('auth.getStarted')} onPress={() => openAuth('register')} />
        <Pressable onPress={() => openAuth('login')} style={s.switchBtn} accessibilityRole="button">
          <Text style={[s.switch, { color: onGradSoft(C) }]}>
            {t('auth.haveAccount')} <Text style={{ color: C.onGrad, ...font('600') }}>{t('auth.logIn')}</Text>
          </Text>
        </Pressable>
      </CtaCard>
    </ScrollView>
  );
}

function Feature({ n, title, body, children }: { n: string; title: string; body: string; children: ReactNode }) {
  const s = useStyles();
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 6 }}>
        <Text style={s.featNum}>
          <Text style={s.featSlash}>{'// '}</Text>
          {n}
        </Text>
        <Text style={s.h2} accessibilityRole="header">
          {title}
        </Text>
        <Text style={s.body}>{body}</Text>
      </View>
      {children}
    </View>
  );
}

// A tag run playing on a loop, using the same log the Workflow tab shows.
function TagRunDemo() {
  const t = useT();
  const [startedAt, setStartedAt] = useState(() => Date.now() - 7000);
  useEffect(() => {
    const timer = setInterval(() => setStartedAt(Date.now()), 26000);
    return () => clearInterval(timer);
  }, []);
  return (
    <View accessible accessibilityLabel={t('auth.demoRunA11y', { query: 'dark trap type beat' })}>
      <JobProgress title="dark trap type beat" startedAt={startedAt} expectedSec={25} steps={TAG_STEPS.map((k) => t(k))} />
    </View>
  );
}

const SAMPLE_TAGS = ['dark trap type beat', 'trap beat 2026', 'hard trap instrumental', 'free type beat', 'dark piano trap', '808 beat'];

function TagEditorPreview() {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const chars = 438;
  return (
    <View style={s.panel} accessible accessibilityLabel={t('auth.demoTagsA11y', { count: chars, max: 500 })}>
      <TopLight />
      <View style={s.chips}>
        {SAMPLE_TAGS.map((tag, i) => (
          <View key={tag} style={[s.chip, i === 1 && s.chipNew]}>
            <Text style={[s.chipText, i === 1 && { color: C.acc }]}>{i === 1 ? `+ ${tag}` : tag}</Text>
            <Text style={[s.chipX, i === 1 && { color: C.acc }]}>×</Text>
          </View>
        ))}
        <View style={s.chipMore}>
          <Text style={s.chipText}>{t('auth.moreTags', { count: 64 })}</Text>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Meter value={chars / 500} gradient />
        <View style={s.rowBetween}>
          <Text style={s.muted}>{t('auth.tagLimit')}</Text>
          <Text style={s.mono}>{chars} / 500</Text>
        </View>
      </View>
    </View>
  );
}

const VIEWS = [8.2, 10.6, 7.4, 12.9, 10.1, 11.8, 15.9, 21.0];

function ChartPreview() {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const [w, setW] = useState(0);
  const h = 120;
  const top = 14;
  const bottom = h - 18;
  const y = (v: number) => bottom - (v / 24) * (bottom - top);
  const x = (i: number) => (i / (VIEWS.length - 1)) * (w - 8) + 4;
  const pts = VIEWS.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return (
    <View style={s.panel} accessible accessibilityLabel={t('auth.demoChartA11y')}>
      <TopLight />
      <View style={{ gap: 2 }}>
        <Text style={s.muted}>{t('auth.chartCaption')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <Text style={s.bigNum}>97.9K</Text>
          <Text style={[s.mono, { color: C.acc }]}>+18%</Text>
        </View>
      </View>
      <View style={{ height: h }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 ? (
          <Svg width={w} height={h}>
            <Defs>
              <LinearGradient id="lpLine" x1="0" y1="0" x2={w} y2="0" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={C.gradA} />
                <Stop offset="1" stopColor={C.gradB} />
              </LinearGradient>
              <LinearGradient id="lpArea" x1="0" y1={top} x2="0" y2={bottom} gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={C.gradB} stopOpacity={0.22} />
                <Stop offset="1" stopColor={C.gradB} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {[10, 20].map((v) => (
              <Line key={v} x1={0} x2={w} y1={y(v)} y2={y(v)} stroke="#1A1A1A" strokeWidth={1} />
            ))}
            <Line x1={0} x2={w} y1={bottom} y2={bottom} stroke={C.line} strokeWidth={1} />
            <SvgText x={0} y={y(20) - 4} fill={C.t3} fontSize={10} fontFamily={F.mono}>
              20K
            </SvgText>
            <SvgText x={0} y={y(10) - 4} fill={C.t3} fontSize={10} fontFamily={F.mono}>
              10K
            </SvgText>
            <Path d={`M${x(0)},${bottom} L${pts.split(' ').join(' L')} L${x(VIEWS.length - 1)},${bottom} Z`} fill="url(#lpArea)" />
            <Polyline points={pts} fill="none" stroke="url(#lpLine)" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
            <Circle cx={x(VIEWS.length - 1)} cy={y(VIEWS[VIEWS.length - 1])} r={4} fill={C.bg} stroke={C.acc} strokeWidth={2} />
            <SvgText x={0} y={h - 2} fill={C.t3} fontSize={10} fontFamily={F.mono}>
              {t('auth.chartStart')}
            </SvgText>
            <SvgText x={w} y={h - 2} fill={C.t3} fontSize={10} fontFamily={F.mono} textAnchor="end">
              {t('auth.chartLatest', { value: '21.0K' })}
            </SvgText>
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const LEADERS = [
  { name: 'nightshift', pts: 412 },
  { name: 'lowend.audio', pts: 386 },
  { name: 'kairo beats', pts: 351 },
];

function LeaderboardPreview() {
  const s = useStyles();
  const t = useT();
  return (
    <View style={s.panel} accessible accessibilityLabel={t('auth.demoLeaderA11y', { rank: 14 })}>
      <TopLight />
      <SectionLabel right={<Text style={s.muted}>{t('auth.trending')}</Text>}>{t('auth.leaderboard')}</SectionLabel>
      <View>
        {LEADERS.map((p, i) => (
          <LeaderRow key={p.name} rank={String(i + 1)} name={p.name} pts={p.pts} />
        ))}
        <LeaderRow rank="14" name={t('auth.you')} pts={188} you />
      </View>
    </View>
  );
}

function LeaderRow({ rank, name, pts, you }: { rank: string; name: string; pts: number; you?: boolean }) {
  const C = useColors();
  const s = useStyles();
  return (
    <View style={[s.leader, you && s.you]}>
      {you ? <AccentBar inset={0} /> : null}
      <Text style={[s.rank, (you || Number(rank) <= 3) && { color: C.text }]}>{rank}</Text>
      <View style={s.avatar}>
        <Text style={s.avatarText}>{name[0].toUpperCase()}</Text>
      </View>
      <Text style={[s.leaderName, you && font('600')]} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[s.mono, you && { color: C.acc }]}>{pts}</Text>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  root: { paddingHorizontal: 20, gap: 40 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, marginBottom: -12 },
  logo: { color: C.text, fontSize: 16, fontFamily: F.brand },
  topLink: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  topLinkText: { color: C.t2, fontSize: 15, ...font('500') },
  hero: { color: C.text, fontSize: 36, lineHeight: 42, letterSpacing: -0.3, ...display },
  lede: { color: C.t2, fontSize: 16, lineHeight: 23, ...font() },
  fine: { color: C.t3, fontSize: 12.5, textAlign: 'center', fontFamily: F.mono },
  note: { color: C.t3, fontSize: 13, lineHeight: 18, textAlign: 'center', ...font() },
  featNum: { color: C.acc, fontSize: 12, fontFamily: F.mono },
  featSlash: { color: C.t3 },
  // The tag run demo glows a little, like the tag lab in the website's hero.
  demoGlow: { borderRadius: R.card, shadowColor: C.gradA, shadowOpacity: C.dark ? 0.28 : 0.12, shadowRadius: 40, shadowOffset: { width: 0, height: 20 } },
  h2: { color: C.text, fontSize: 21, lineHeight: 27, letterSpacing: -0.3, ...font('600') },
  body: { color: C.t2, fontSize: 15, lineHeight: 21, ...font() },
  muted: { color: C.t3, fontSize: 13, ...font() },
  mono: { color: C.t2, fontSize: 12.5, fontFamily: F.mono },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panel: { borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, padding: 14, gap: 14, overflow: 'hidden' },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: R.chip,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.bg,
  },
  chipNew: { borderColor: C.accLine, backgroundColor: C.accSoft },
  chipText: { color: C.text, fontFamily: F.mono, fontSize: 12 },
  chipX: { color: C.t3, fontSize: 13, ...font() },
  chipMore: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: R.chip, borderWidth: 1, borderColor: C.lineSoft },

  bigNum: { color: C.text, fontSize: 30, letterSpacing: -1, ...font('600') },

  leader: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 46, borderTopWidth: 1, borderTopColor: C.lineSoft },
  you: { backgroundColor: C.card2, marginHorizontal: -14, marginBottom: -14, paddingHorizontal: 14, height: 46 + 14, paddingBottom: 14 },
  rank: { width: 22, color: C.t2, fontSize: 13, fontFamily: F.monoMedium },
  avatar: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.card2, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.t2, fontSize: 11, ...font('600') },
  leaderName: { flex: 1, color: C.text, fontSize: 15, ...font() },

  plan: { borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, padding: 16, gap: 8 },
  planHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: 4 },
  planName: { color: C.text, fontSize: 17, ...font('600') },
  planBadge: {
    color: C.acc,
    fontSize: 10.5,
    letterSpacing: 0.3,
    fontFamily: F.mono,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: C.accLine,
    overflow: 'hidden',
  },
  planPrice: { color: C.text, fontSize: 24, letterSpacing: -0.6, ...font('600') },
  planPer: { color: C.t3, fontSize: 13, fontFamily: F.mono, letterSpacing: 0 },
  planLine: { flexDirection: 'row', gap: 10 },
  planDash: { color: C.t3, fontSize: 14, ...font() },
  planDashPick: { color: C.acc },
  planText: { flex: 1, color: C.t2, fontSize: 14, lineHeight: 20, ...font() },

  switchBtn: { minHeight: 44, justifyContent: 'center' },
  switch: { color: C.t2, fontSize: 14, textAlign: 'center', ...font() },
}));
