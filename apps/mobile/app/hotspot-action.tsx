import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { GREEN, DARK, MUTED } from '../src/ui';

export default function HotspotAction() {
  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.header}>
        <Pressable onPress={() => router.back()}><Feather name="chevron-left" size={24} color={DARK} /></Pressable>
        <Text style={st.headerTitle}>Select Hotspots Action</Text>
      </View>
      <View style={st.sheet}>
        <View style={st.grab} />
        <Text style={st.h1}>Select Actions for Hotspots</Text>
        <Text style={st.code}>HS-RIAU-042</Text>
        <Text style={st.riskLine}><Text style={{ color: '#B3261E' }}>Risk Level: Critical (Level 4)</Text>   3.8 km</Text>
        <Text style={st.small}>Select a mitigation step:</Text>

        <Pressable style={st.actionCard} onPress={() => router.push('/risk-detail?level=critical' as any)}>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={[st.actionIcon, { backgroundColor: GREEN }]}><Feather name="bar-chart-2" size={24} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={st.actionTitle}>View Risk Detail</Text>
                <View style={[st.pill, { backgroundColor: '#B9E7C8' }]}><Text style={[st.pillText, { color: GREEN }]}>Expose to Risk →</Text></View>
              </View>
              <Text style={st.navLabel}>NAVIGATION TO SCREEN B02</Text>
            </View>
          </View>
          <Text style={st.body}>A comprehensive analysis of the vulnerability profile of peat biomass, historical data on the distribution of hotspots, and the BMKG's fire weather index forecasts.</Text>
        </Pressable>

        <Pressable style={st.actionCard} onPress={() => router.push('/risk-detail?level=critical' as any)}>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={[st.actionIcon, { backgroundColor: '#F59E0B' }]}><Feather name="radio" size={24} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={st.actionTitle}>View Alert Details</Text>
                <View style={[st.pill, { backgroundColor: '#F59E0B' }]}><Text style={[st.pillText, { color: '#fff' }]}>Open Alert →</Text></View>
              </View>
              <Text style={st.navLabel}>NAVIGATION TO SCREEN C02/C03</Text>
            </View>
          </View>
          <Text style={st.body}>Check official information regarding early warning sirens, danger zones within the radius of dense smoke (based on the Air Pollutant Standard Index/ISPU), and alert notifications from emergency command posts.</Text>
        </Pressable>

        <Pressable style={[st.actionCard, { backgroundColor: '#E52421' }]} onPress={() => router.push('/evacuation' as any)}>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={[st.actionIcon, { backgroundColor: '#fff' }]}><Feather name="navigation" size={24} color={GREEN} /></View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[st.actionTitle, { color: '#fff' }]}>Begin Evacuation</Text>
                <View style={[st.pill, { backgroundColor: '#fff' }]}><Text style={[st.pillText, { color: GREEN }]}>Evacuation →</Text></View>
              </View>
              <View style={st.recBadge}><Text style={st.recText}>RECOMMENDED</Text></View>
              <Text style={[st.navLabel, { color: '#FFD9D6' }]}>NAVIGATION TO SCREEN G01/G03</Text>
            </View>
          </View>
          <Text style={[st.body, { color: '#FFE9E7' }]}>Get instant access to safe, smoke-free route maps leading to the nearest assembly point, with turn-by-turn navigation.</Text>
        </Pressable>

        <Pressable style={st.cancel} onPress={() => router.back()}>
          <Text style={st.cancelText}>Cancel / Close Action Sheet</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#E7F3EC' },
  content: { paddingTop: 52, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', paddingHorizontal: 20, paddingVertical: 14 },
  headerTitle: { fontFamily: 'PlusJakartaSans', fontSize: 19, fontWeight: '800', color: DARK },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14, marginTop: 10 },
  grab: { alignSelf: 'center', width: 52, height: 5, borderRadius: 3, backgroundColor: '#CBD5CE' },
  h1: { fontFamily: 'PlusJakartaSans', fontSize: 26, fontWeight: '800', color: '#14213D', lineHeight: 32 },
  code: { fontFamily: 'PlusJakartaSans', fontSize: 26, fontWeight: '800', color: '#C2410C' },
  riskLine: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '800', color: DARK },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 13, color: MUTED },
  actionCard: { backgroundColor: '#EEF2FB', borderRadius: 20, padding: 20, gap: 12 },
  actionIcon: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { fontFamily: 'PlusJakartaSans', fontSize: 18, fontWeight: '800', color: '#14213D' },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  pillText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '800' },
  navLabel: { fontFamily: 'PlusJakartaSans', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, color: MUTED, marginTop: 4 },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, color: '#33413A', lineHeight: 20 },
  recBadge: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#FFB3AC', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginTop: 6 },
  recText: { fontFamily: 'PlusJakartaSans', fontSize: 10, fontWeight: '800', color: '#fff', letterSpacing: 0.6 },
  cancel: { borderWidth: 1.5, borderColor: '#CBD5CE', borderRadius: 16, height: 56, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: DARK },
});
