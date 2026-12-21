import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { LocaleProvider } from '../src/locale';

export default function RootLayout() {
  const [loaded] = useFonts({
    PlusJakartaSans: require('../assets/fonts/PlusJakartaSans.ttf'),
    Inter: require('../assets/fonts/Inter.ttf'),
    IBMPlexSans: require('../assets/fonts/IBMPlexSans.ttf'),
  });
  if (!loaded) return null;
  return (
    <LocaleProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </LocaleProvider>
  );
}
