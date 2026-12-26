// Navigasi bawah branch ui-elegan: Rimba di tengah sebagai pintu
// perkiraan. Empat tab lain tetap kata kerja yang dikenali warga.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { MascotTabButton } from '../../src/components/MascotTabButton';
import { huruf, warna } from '../../src/design/tokens';

function TabBtn({ icon, label, focused, onPress }: any) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={st.tab}
      onPress={onPress}
    >
      <Feather name={icon} size={23} color={focused ? warna.rimba : '#7A8B80'} />
      <Text style={[st.label, { color: focused ? warna.rimba : '#7A8B80' }]}>{label}</Text>
      <View style={[st.line, focused && st.lineActive]} />
    </Pressable>
  );
}

export default function TabsLayoutElegan() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state }: any) => (
        <View style={st.bar}>
          <TabBtn icon="home" label="Beranda" focused={state.index === 0} onPress={() => router.push('/(tabs)/home' as any)} />
          <TabBtn icon="map" label="Peta" focused={state.index === 1} onPress={() => router.push('/(tabs)/map' as any)} />
          <MascotTabButton aktif={state.index === 2} onPress={() => router.push('/(tabs)/prediksi' as any)} />
          <TabBtn icon="camera" label="Lapor" focused={state.index === 3} onPress={() => router.push('/(tabs)/report' as any)} />
          <TabBtn icon="book-open" label="Belajar" focused={state.index === 4} onPress={() => router.push('/(tabs)/learn' as any)} />
        </View>
      )}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="map" />
      <Tabs.Screen name="prediksi" />
      <Tabs.Screen name="report" />
      <Tabs.Screen name="learn" />
    </Tabs>
  );
}

const st = StyleSheet.create({
  bar: {
    flexDirection: 'row', backgroundColor: warna.kertas,
    borderTopWidth: 1, borderTopColor: '#E3E6E0',
    paddingTop: 8, paddingBottom: 12,
  },
  tab: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
  label: { fontFamily: huruf.keluarga, fontSize: 12, fontWeight: '600' },
  line: { width: 34, height: 3, borderRadius: 2, backgroundColor: 'transparent', marginTop: 3 },
  lineActive: { backgroundColor: '#22C55E', shadowColor: '#22C55E', shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
});
