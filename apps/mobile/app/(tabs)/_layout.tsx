import { Tabs } from 'expo-router';
import { colors } from '@alertforest/shared';
import { useLocale } from '../../src/locale';

export default function TabsLayout() {
  const { tr } = useLocale();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.forestGreen }}>
      <Tabs.Screen name="index" options={{ title: tr('tabHome') }} />
      <Tabs.Screen name="map" options={{ title: tr('tabMap') }} />
      <Tabs.Screen name="report" options={{ title: tr('tabReport') }} />
      <Tabs.Screen name="learn" options={{ title: tr('tabLearn') }} />
    </Tabs>
  );
}
