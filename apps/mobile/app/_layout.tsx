import { useEffect, useRef, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { LocaleProvider } from '../src/locale';
import { useTestLevel } from '../src/testLevel';

// Modal khusus Bahaya: menyela di layar mana pun user berada (termasuk
// sedang membaca Article/Belajar), karena notifikasi saja bisa terlewat
// saat aplikasi sedang dibuka. Muncul sekali tiap status Bahaya aktif;
// user memilih rute titik aman, lihat peta, atau tutup dengan sadar.
function DangerModal() {
  const ujiMode = useTestLevel();
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const shownFor = useRef<string | null>(null);

  useEffect(() => {
    if (ujiMode === 'bahaya' && shownFor.current !== 'bahaya') {
      shownFor.current = 'bahaya';
      setVisible(true);
    }
    if (ujiMode !== 'bahaya') {
      shownFor.current = null;
      setVisible(false);
    }
  }, [ujiMode]);

  if (!visible) return null;
  const go = (path: string) => { setVisible(false); router.push(path as any); };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => setVisible(false)}>
      <View style={st.backdrop}>
        <LinearGradient colors={['#7A1E16', '#C2410C']} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={st.card}>
          <View style={st.pill}>
            <Feather name="alert-octagon" size={13} color="#fff" />
            <Text style={st.pillText}>MODE UJI · BAHAYA</Text>
          </View>
          <Image source={require('../assets/rimba-semi3d-bahaya.png')} style={st.mascot} resizeMode="contain"
            accessibilityLabel="Rimba melarang mendekati api" />
          <Text style={st.title}>Api mendekat.{'\n'}Bergerak sekarang.</Text>
          <Text style={st.body}>Api simulasi 2,4 km dari lokasimu. Ikuti rute ke titik aman, jauhi area merah di peta.</Text>
          <Pressable style={st.primary} onPress={() => go('/critical')} accessibilityRole="button" accessibilityLabel="Mulai rute ke titik aman">
            <Feather name="navigation" size={18} color="#7A1E16" />
            <Text style={st.primaryText}>Mulai rute ke titik aman</Text>
          </Pressable>
          <Pressable style={st.ghost} onPress={() => go('/(tabs)/map')} accessibilityRole="button" accessibilityLabel="Lihat peta api">
            <Feather name="map" size={17} color="#fff" />
            <Text style={st.ghostText}>Lihat peta api</Text>
          </Pressable>
          <Pressable onPress={() => setVisible(false)} accessibilityRole="button" accessibilityLabel="Tutup peringatan">
            <Text style={st.close}>Tutup, saya paham risikonya</Text>
          </Pressable>
        </LinearGradient>
      </View>
    </Modal>
  );
}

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
      <DangerModal />
    </LocaleProvider>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,8,4,0.62)', justifyContent: 'flex-end', padding: 16 },
  card: { borderRadius: 32, padding: 24, alignItems: 'center', gap: 12 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  pillText: { color: '#fff', fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
  mascot: { width: 130, height: 150 },
  title: { color: '#fff', fontFamily: 'PlusJakartaSans', fontSize: 30, lineHeight: 36, fontWeight: '800', textAlign: 'center' },
  body: { color: 'rgba(255,255,255,0.92)', fontFamily: 'PlusJakartaSans', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 999, paddingVertical: 16, alignSelf: 'stretch', marginTop: 6 },
  primaryText: { color: '#7A1E16', fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800' },
  ghost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)', borderRadius: 999, paddingVertical: 14, alignSelf: 'stretch' },
  ghostText: { color: '#fff', fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700' },
  close: { color: 'rgba(255,255,255,0.85)', fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '600', paddingVertical: 6 },
});
