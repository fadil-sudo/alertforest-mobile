import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useLocale } from '../../src/locale';
import { GREEN, DARK } from '../../src/ui';

// Navbar custom mengikuti frame: ikon + label, garis hijau aktif DI BAWAH teks,
// tab Report membuka popup pilihan laporan seperti prototype Figma.
function TabBtn({ icon, label, focused, onPress }: any) {
  return (
    <Pressable style={st.tab} onPress={onPress}>
      <Feather name={icon} size={23} color={focused ? GREEN : '#7A8B80'} />
      <Text style={[st.label, { color: focused ? GREEN : '#7A8B80' }]}>{label}</Text>
      <View style={[st.line, focused && st.lineActive]} />
    </Pressable>
  );
}

export default function TabsLayout() {
  const { tr } = useLocale();
  const [popup, setPopup] = useState(false);
  return (
    <>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={({ state, navigation }: any) => (
          <View style={st.bar}>
            <TabBtn icon="home" label={tr('tabHome')} focused={state.index === 0} onPress={() => router.push('/(tabs)/home' as any)} />
            <TabBtn icon="map" label={tr('tabMap')} focused={state.index === 1} onPress={() => router.push('/(tabs)/map' as any)} />
            <TabBtn icon="bar-chart-2" label={tr('tabReport')} focused={state.index === 2} onPress={() => setPopup(true)} />
            <TabBtn icon="book-open" label={tr('tabLearn')} focused={state.index === 3} onPress={() => router.push('/(tabs)/learn' as any)} />
          </View>
        )}
      >
        <Tabs.Screen name="home" />
        <Tabs.Screen name="map" />
        <Tabs.Screen name="report" />
        <Tabs.Screen name="learn" />
      </Tabs>
      <Modal visible={popup} transparent animationType="fade" onRequestClose={() => setPopup(false)}>
        <Pressable style={st.overlay} onPress={() => setPopup(false)}>
          <View style={st.cardsRow}>
            <Pressable style={st.card} onPress={() => { setPopup(false); router.push('/(tabs)/report' as any); }}>
              <View style={[st.badge, { backgroundColor: '#E52421' }]}>
                <Feather name="alert-triangle" size={20} color="#fff" />
              </View>
              <Text style={st.cardText}>Community Incident{String.fromCharCode(10)}Reporting</Text>
            </Pressable>
            <Pressable style={st.card} onPress={() => { setPopup(false); router.push('/report-safe' as any); }}>
              <View style={[st.badge, { backgroundColor: GREEN }]}>
                <Feather name="shield" size={20} color="#fff" />
              </View>
              <Text style={st.cardText}>Safe Point{String.fromCharCode(10)}Reporting</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
const st = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E3E6E0', paddingTop: 10, paddingBottom: 14 },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '600' },
  line: { width: 44, height: 3, borderRadius: 2, backgroundColor: 'transparent', marginTop: 3 },
  lineActive: { backgroundColor: '#22C55E', shadowColor: '#22C55E', shadowOpacity: 0.7, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  overlay: { flex: 1, backgroundColor: 'rgba(8,31,23,0.18)', justifyContent: 'flex-end', paddingHorizontal: 14, paddingBottom: 104 },
  cardsRow: { flexDirection: 'row', gap: 14 },
  card: { flex: 1, backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 16, paddingTop: 30, paddingBottom: 16, alignItems: 'flex-start', shadowColor: '#0B3D2C', shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  badge: { position: 'absolute', top: -18, left: 14, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  cardText: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '700', color: DARK, lineHeight: 20 },
});
