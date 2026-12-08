import { useState } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ProducerChannel } from '@/api/endpoints';
import { SectionLabel } from '@/components/ui';
import { useT } from '@/i18n';
import { F, font, makeStyles, useColors } from '@/theme';

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

// A producer's YouTube channel on their profile: public totals, a subscriber growth line from the
// daily readings, and views on the newest uploads. Same numbers as their web page.
export function ProducerChannelCard({ channel }: { channel: ProducerChannel }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const history = channel.history ?? [];
  const uploads = (channel.uploads ?? []).filter((u) => u.url).slice().reverse();
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const h = 90;
  let line = '';
  let area = '';
  if (width > 0 && history.length >= 2) {
    const vals = history.map((p) => p.subscribers);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const span = Math.max(hi - lo, Math.max(1, hi * 0.02));
    const min = lo - span * 0.15;
    const max = hi + span * 0.1;
    const x = (i: number) => (i / (history.length - 1)) * (width - 4) + 2;
    const y = (v: number) => h - 4 - ((v - min) / (max - min)) * (h - 8);
    line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    area = `${line} L${x(vals.length - 1).toFixed(1)},${h} L${x(0).toFixed(1)},${h} Z`;
  }
  const maxViews = Math.max(1, ...uploads.map((u) => u.views ?? 0));
  const sel = picked != null ? uploads[picked] : null;

  return (
    <View style={{ gap: 12 }}>
      <SectionLabel>{channel.title || t('spotlight.channelCard')}</SectionLabel>
      <View style={s.tiles}>
        {(
          [
            [t('spotlight.subsLabel'), channel.subscribers],
            [t('spotlight.viewsLabel'), channel.views],
            [t('spotlight.videosLabel'), channel.videos],
          ] as const
        ).map(([label, value]) => (
          <View key={label} style={s.tile}>
            <Text style={s.tileLabel}>{label}</Text>
            <Text style={s.tileValue}>{compact.format(value ?? 0)}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: 6 }} onLayout={onLayout}>
        <Text style={s.k}>{t('spotlight.growth')}</Text>
        {line ? (
          <Svg width={width} height={h} accessibilityLabel={t('spotlight.growth')}>
            <Path d={area} fill={C.acc} opacity={0.14} />
            <Path d={line} stroke={C.acc} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          </Svg>
        ) : (
          <Text style={s.muted}>{t('spotlight.growthSoon')}</Text>
        )}
      </View>

      {uploads.length >= 2 ? (
        <View style={{ gap: 6 }}>
          <Text style={s.k}>{t('spotlight.recentViews')}</Text>
          <View style={s.bars}>
            {uploads.map((u, i) => (
              <Pressable
                key={u.url ?? i}
                style={s.barHit}
                onPress={() => setPicked(picked === i ? null : i)}
                accessibilityRole="button"
                accessibilityLabel={`${u.title ?? ''}: ${compact.format(u.views ?? 0)}`}>
                <View
                  style={[
                    s.bar,
                    { height: Math.max(3, ((u.views ?? 0) / maxViews) * 80), backgroundColor: C.acc, opacity: picked == null || picked === i ? 1 : 0.45 },
                  ]}
                />
              </Pressable>
            ))}
          </View>
          {sel ? (
            <Text style={s.mono} numberOfLines={1}>
              {compact.format(sel.views ?? 0)} · {sel.title}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, gap: 3, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: C.lineSoft, backgroundColor: C.card },
  tileLabel: { color: C.t2, fontSize: 11, ...font() },
  tileValue: { color: C.text, fontSize: 16, fontFamily: F.monoMedium },
  k: { color: C.t2, fontSize: 12, ...font('500') },
  muted: { color: C.t3, fontSize: 13, ...font() },
  mono: { color: C.t2, fontSize: 12, fontFamily: F.mono },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 84, gap: 4 },
  barHit: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
}));
