import { Stack } from 'expo-router';
import { LocaleProvider } from '../src/locale';

export default function RootLayout() {
  return (
    <LocaleProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </LocaleProvider>
  );
}
