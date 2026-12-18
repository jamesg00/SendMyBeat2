import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ListGroup, ListRow, Screen } from '@/components/ui';
import { LANGUAGES, setLanguage, useLanguage, useT, type LanguageCode } from '@/i18n';
import { font, makeStyles, useColors } from '@/theme';

// Pick the app's language. Each one is listed in its own words with the English name under it;
// the choice is kept on this device. Until you pick, the app follows the phone's language.
export default function LanguageScreen() {
  const s = useStyles();
  const t = useT();
  const current = useLanguage();

  const pick = (code: LanguageCode) => {
    setLanguage(code);
    if (router.canGoBack()) router.back();
  };

  return (
    <Screen
      title={t('common.language')}
      accessory={
        <Pressable onPress={() => router.back()} hitSlop={10} style={s.done} accessibilityRole="button">
          <Text style={s.doneText}>{t('appSettings.done')}</Text>
        </Pressable>
      }>
      <View style={{ gap: 8 }}>
        <View accessibilityRole="radiogroup">
          <ListGroup>
            {LANGUAGES.map((lang, i) => (
              <LanguageRow
                key={lang.code}
                label={lang.label}
                english={lang.english}
                selected={lang.code === current}
                last={i === LANGUAGES.length - 1}
                onPress={() => pick(lang.code)}
              />
            ))}
          </ListGroup>
        </View>
        <Text style={s.note}>{t('common.deviceDefault')}</Text>
      </View>
    </Screen>
  );
}

function LanguageRow({ label, english, selected, last, onPress }: { label: string; english: string; selected: boolean; last: boolean; onPress: () => void }) {
  const C = useColors();
  return (
    <View accessible accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${label}, ${english}`} onAccessibilityTap={onPress}>
      <ListRow
        title={label}
        subtitle={label === english ? undefined : english}
        height={56}
        last={last}
        onPress={onPress}
        right={
          <View style={{ width: 20, alignItems: 'center' }}>
            {selected ? (
              <Svg width={16} height={16} viewBox="0 0 14 14" accessibilityElementsHidden importantForAccessibility="no">
                <Path d="M2.5 7.5 L5.8 10.5 L11.5 3.5" stroke={C.acc} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            ) : null}
          </View>
        }
      />
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  done: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  doneText: { color: C.text, fontSize: 16, ...font('600') },
  note: { color: C.t3, fontSize: 12.5, lineHeight: 17, paddingHorizontal: 4, ...font() },
}));
