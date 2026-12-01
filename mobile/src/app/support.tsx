import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import * as api from '@/api/endpoints';
import { useRequest } from '@/api/use-request';
import { Aurora, Button, EdgeCard } from '@/components/ui';
import { useT } from '@/i18n';
import { dollars, sendTip, startPlan, useSubscription } from '@/state/billing';
import { F, display, font, makeStyles, useColors } from '@/theme';

// Support SendMyBeat: the founding member deal (Pro for a year at a discount, limited spots) and
// one-time tips. Kept quiet on purpose: reached from a row in Profile and a link on the plans.

export default function SupportScreen() {
  const s = useStyles();
  const C = useColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  const sub = useSubscription();
  const config = useRequest(api.billingConfig);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const founding = config.data?.founding ?? { price_cents: 4000, interval: 'year', limit: 50 };
  const tips = config.data?.tip_amounts_cents ?? [300, 500, 1000];
  const spots = sub?.founding_spots_left ?? null;

  const run = async (key: string, fn: () => Promise<boolean>, thanks: string) => {
    setBusy(key);
    setNote(null);
    try {
      if (await fn()) setNote(thanks);
    } catch (e) {
      setNote(e instanceof Error ? e.message : t('appSettings.paymentPageError'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={s.root}>
      <View style={s.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button">
          <Text style={s.topAction}>{t('appSettings.close')}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 32, gap: 18 }}>
        <Aurora style={{ top: -60, right: -90 }} />
        <View style={{ gap: 8 }}>
          <Text style={s.title}>{t('appSettings.supportTitle')}</Text>
          <Text style={s.sub}>{t('appSettings.supportSub')}</Text>
        </View>

        <EdgeCard glow style={s.card}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text style={[s.kicker, { color: C.acc }]}>{t('appSettings.foundingKicker')}</Text>
            {spots != null ? (
              <Text style={s.kicker}>{spots > 0 ? t('appSettings.spotsLeft', { count: spots, limit: founding.limit }) : t('appSettings.allTaken')}</Text>
            ) : null}
          </View>
          <Text style={s.cardTitle}>{t('appSettings.foundingTitle', { price: dollars(founding.price_cents) })}</Text>
          <Text style={s.sub}>{t('appSettings.foundingBody')}</Text>
          {sub?.founding_member ? (
            <Text style={[s.sub, { color: C.acc, ...font('600') }]}>{t('appSettings.foundingThanks')}</Text>
          ) : spots === 0 ? null : (
            <Button
              title={busy === 'founding' ? t('appSettings.opening') : t('appSettings.becomeFounding')}
              onPress={busy ? undefined : () => void run('founding', () => startPlan('founding'), t('appSettings.foundingWelcome'))}
            />
          )}
          <Text style={s.fine}>{t('appSettings.foundingSwitch')}</Text>
        </EdgeCard>

        <View style={{ gap: 10 }}>
          <Text style={s.kicker}>{t('appSettings.tipKicker')}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {tips.map((cents) => (
              <Button
                key={cents}
                title={busy === `tip-${cents}` ? '…' : dollars(cents)}
                variant="secondary"
                style={{ flex: 1 }}
                onPress={busy ? undefined : () => void run(`tip-${cents}`, () => sendTip(cents), t('appSettings.tipThanks'))}
              />
            ))}
          </View>
          <Text style={s.fine}>{t('appSettings.tipFine')}</Text>
        </View>

        {note ? <Text style={[s.sub, { textAlign: 'center' }]}>{note}</Text> : null}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  root: { flex: 1, backgroundColor: C.bg },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6 },
  topAction: { color: C.t2, fontSize: 15, ...font() },
  title: { color: C.text, fontSize: 26, ...display },
  sub: { color: C.t2, fontSize: 14, lineHeight: 20, ...font() },
  // Inside the edge card (its 1px edge plus 15 keeps the old 16 padding).
  card: { gap: 12 },
  kicker: { color: C.t3, fontSize: 11, letterSpacing: 0.4, fontFamily: F.monoMedium },
  cardTitle: { color: C.text, fontSize: 20, ...display },
  fine: { color: C.t3, fontSize: 12, lineHeight: 17, ...font() },
}));
