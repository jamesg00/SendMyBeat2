import { NativeTabs } from 'expo-router/native-tabs';

import { useT } from '@/i18n';
import { useColors } from '@/theme';

// Native tab bar: Liquid Glass on iOS 26, Material on Android.
export default function TabLayout() {
  const C = useColors();
  const t = useT();
  return (
    <NativeTabs tintColor={C.text} backgroundColor={C.card} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('appSettings.tabWorkflow')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="spotlight">
        <NativeTabs.Trigger.Label>{t('appSettings.tabSpotlight')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="scope" md="target" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="analytics">
        <NativeTabs.Trigger.Label>{t('appSettings.tabAnalytics')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.bar.fill" md="bar_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="prefs">
        <NativeTabs.Trigger.Label>{t('appSettings.tabProfile')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
