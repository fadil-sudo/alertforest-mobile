import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { GREEN, DARK, MUTED } from '../src/ui';

export default function Hotspot() {
  const [sheet, setSheet] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.header}>
        <Pressable onPress={() => router.back()}><Feather name="chevron-left" size={24} color={DARK} /></Pressable>
        <Text style={st.title}>Hotspots Details</Text>
      </View>
      <View style={st.dangerPill}><Text style={st.dangerText}>⚠  EXTREME DANGER (LEVEL 4)</Text></View>
      <View style={st.card}>
        <Text style={st.h1}>Sei Kampar Peat Dome & Protected Forest Area</Text>
        <Text style={st.loc}>◎  Pangkalan Kerinci District, Pelalawan Regency, Riau</Text>
        <View style={st.coordRow}>
          <Text style={st.coord}>◎  0.2831° N, 101.8315° E</Text>
          <Pressable style={st.copyBtn} onPress={() => setCopied(true)}><Text style={[st.copyText, copied && { color: GREEN }]}>{copied ? "✓ copied" : "⧉ copy"}</Text></Pressable>
        </View>
      </View>
      <View style={st.map}>
        <Image source={require('../assets/map-current.jpg')} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} resizeMode="cover" />
        <View style={st.smokeBadge}>
          <View style={st.smokeIcon}><Feather name="wind" size={17} color="#C2410C" /></View>
          <View><Text style={st.smokeLabel}>Smoke Dispersion Direction</Text><Text style={st.smokeVal}>16 km/j • Northwest</Text></View>
        </View>
        <View style={st.zone} />
        <View style={st.centerPin}><View style={st.centerDot} /></View>
        <View style={st.distPill}><Text style={st.distText}>◎  3.8 km from your location</Text></View>
      </View>
      <Text style={st.h2}>((•))  Satellite Sensor Telemetry</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <View style={st.metric}>
          <View style={st.metricHead}><Text style={st.metricLabel}>Thermal Power</Text><Feather name="zap" size={17} color="#F59E0B" /></View>
          <Text style={st.metricVal}>142.4 <Text style={st.metricUnit}>MW</Text></Text>
          <View style={[st.subBox, { backgroundColor: '#FBF0DC' }]}><Text style={[st.subText, { color: '#C2410C' }]}>High Thermal Intensity</Text></View>
        </View>
        <View style={st.metric}>
          <View style={st.metricHead}><Text style={st.metricLabel}>Temperature</Text><Feather name="thermometer" size={17} color="#E52421" /></View>
          <Text style={st.metricVal}>75.4 <Text style={st.metricUnit}>°C</Text></Text>
          <View style={[st.subBox, { backgroundColor: '#EEF2FB' }]}><Text style={st.subText}>348.6 Kelvin</Text></View>
        </View>
        <View style={st.metric}>
          <View style={st.metricHead}><Text style={st.metricLabel}>Data Trust</Text><Feather name="check-circle" size={17} color={GREEN} /></View>
          <Text style={[st.metricVal, { color: GREEN }]}>98%</Text>
          <View style={[st.subBox, { backgroundColor: '#E7F3EC' }]}><Text style={[st.subText, { color: GREEN }]}>Very High Accuracy</Text></View>
        </View>
        <View style={st.metric}>
          <View style={st.metricHead}><Text style={st.metricLabel}>Natural Fuel</Text><Feather name="feather" size={17} color="#C2410C" /></View>
          <Text style={st.metricVal}>Dry Peat</Text>
          <View style={[st.subBox, { backgroundColor: '#FBF0DC' }]}><Text style={[st.subText, { color: '#C2410C' }]}>Depth &gt; 3 meters</Text></View>
        </View>
      </View>
      <Text style={st.h2}>Detection Dynamics & Timeline</Text>
      {[['Early Satellite Detection', '09:14 WIB', 'Today • Accumulated emissions begin to be detected'],
        ['Latest Updates', '10:28 WIB', '14 minutes ago via the BPBD ground station']].map(([t, time, sub]) => (
        <View key={t} style={{ flexDirection: 'row', gap: 14 }}>
          <View style={st.dot} />
          <View style={{ flex: 1 }}><Text style={st.timelineTitle}>{t} · {time}</Text><Text style={st.small}>{sub}</Text></View>
        </View>
      ))}
      <View style={[st.card, { backgroundColor: '#FBF0DC' }]}>
        <Text style={[st.label, { color: '#8A5A00' }]}>FIRE SPREAD ESTIMATION</Text>
        <Text style={st.body}>Crawling 45 meters per hour towards the dry canal side.</Text>
      </View>
      <Text style={st.h2}>Field Visual Report</Text>
      <Text style={st.small}>2 Verified Photos</Text>
      {[['Manggala Agni Patrol', '15m ago • Sei Kampar Post'], ['BPBD Reconnaissance Drone', '32m ago • Canal Sector 3']].map(([t, sub]) => (
        <View key={t} style={[st.card, { flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
          <View style={st.thumb}><Feather name="image" size={22} color={GREEN} /></View>
          <View><Text style={st.timelineTitle}>{t}</Text><Text style={st.small}>{sub}</Text></View>
        </View>
      ))}
      <Text style={st.h2}>Select Quick Action</Text>
      <Pressable style={st.cta} onPress={() => setSheet(true)}>
        <Text style={st.ctaText}>Select Hotspots Action</Text>
      </Pressable>

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <Pressable style={st.overlay} onPress={() => setSheet(false)}>
          <Pressable style={st.sheet} onPress={() => {}}>
            <View style={st.grab} />
            <Text style={st.sheetH1}>Select Actions for Hotspots</Text>
            <Text style={st.sheetCode}>HS-RIAU-042</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={st.sheetRisk}><Text style={{ color: '#B3261E' }}>Risk Level: Critical (Level 4)</Text>   3.8 km</Text>
              <Text style={st.small}>Select a mitigation step:</Text>
              <Pressable style={st.actionCard} onPress={() => { setSheet(false); router.push('/risk-detail?level=critical' as any); }}>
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
              <Pressable style={st.actionCard} onPress={() => { setSheet(false); router.push('/risk-detail?level=critical' as any); }}>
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
              <Pressable style={[st.actionCard, { backgroundColor: '#E52421' }]} onPress={() => { setSheet(false); router.push('/evacuation' as any); }}>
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
              <Pressable style={st.cancel} onPress={() => setSheet(false)}>
                <Text style={st.cancelText}>Cancel / Close Action Sheet</Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FAF8F2' },
  content: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 36, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', marginHorizontal: -20, paddingHorizontal: 20, paddingVertical: 14 },
  title: { fontFamily: 'PlusJakartaSans', fontSize: 20, fontWeight: '800', color: DARK },
  dangerPill: { alignSelf: 'flex-start', backgroundColor: '#FBE7E4', borderWidth: 1, borderColor: '#F3C6C0', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  dangerText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800', color: '#B3261E', letterSpacing: 0.5 },
  card: { backgroundColor: '#fff', borderRadius: 24, padding: 22, gap: 12, borderWidth: 1, borderColor: '#EEF0EA', shadowColor: '#0B3D2C', shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  h1: { fontFamily: 'PlusJakartaSans', fontSize: 23, fontWeight: '800', color: '#14213D', lineHeight: 30 },
  loc: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, color: MUTED },
  coordRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FAF8F2', borderWidth: 1, borderColor: '#EEF0EA', borderRadius: 14, padding: 14 },
  coord: { fontFamily: 'IBMPlexSans', fontSize: 14.5, fontWeight: '700', color: DARK },
  copyBtn: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  copyText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: DARK },
  map: { height: 270, borderRadius: 24, overflow: 'hidden' },
  smokeBadge: { position: 'absolute', top: 14, left: 14, flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 14, padding: 12 },
  smokeIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FBF0DC', alignItems: 'center', justifyContent: 'center' },
  smokeLabel: { fontFamily: 'PlusJakartaSans', fontSize: 11, color: MUTED },
  smokeVal: { fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '800', color: DARK },
  zone: { position: 'absolute', alignSelf: 'center', top: 78, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(229,36,33,0.22)' },
  centerPin: { position: 'absolute', alignSelf: 'center', top: 132, width: 38, height: 38, borderRadius: 19, backgroundColor: '#E52421', borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  centerDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#fff' },
  distPill: { position: 'absolute', left: 14, bottom: 14, backgroundColor: GREEN, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  distText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: '#fff' },
  h2: { fontFamily: 'PlusJakartaSans', fontSize: 18, fontWeight: '800', color: DARK },
  metric: { width: '47.5%', backgroundColor: '#fff', borderRadius: 20, padding: 18, gap: 9, borderWidth: 1, borderColor: '#EEF0EA', shadowColor: '#0B3D2C', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  metricHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metricLabel: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED },
  metricVal: { fontFamily: 'PlusJakartaSans', fontSize: 27, fontWeight: '800', color: DARK },
  metricUnit: { fontSize: 14, fontWeight: '500', color: MUTED },
  subBox: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  subText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '700', color: DARK },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#E52421', marginTop: 4 },
  timelineTitle: { fontFamily: 'PlusJakartaSans', fontWeight: '800', color: DARK },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14, color: '#33413A', lineHeight: 21 },
  thumb: { width: 56, height: 56, borderRadius: 14, backgroundColor: '#E7F3EC', alignItems: 'center', justifyContent: 'center' },
  cta: { backgroundColor: GREEN, borderRadius: 16, height: 56, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(8,31,23,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 14, paddingBottom: 28, maxHeight: '92%' },
  grab: { alignSelf: 'center', width: 52, height: 5, borderRadius: 3, backgroundColor: '#CBD5CE', marginBottom: 16 },
  sheetH1: { fontFamily: 'PlusJakartaSans', fontSize: 25, fontWeight: '800', color: '#14213D', lineHeight: 31 },
  sheetCode: { fontFamily: 'PlusJakartaSans', fontSize: 25, fontWeight: '800', color: '#C2410C', marginBottom: 8 },
  sheetRisk: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '800', color: DARK, marginBottom: 4 },
  actionCard: { backgroundColor: '#EEF2FB', borderRadius: 20, padding: 18, gap: 12, marginTop: 14 },
  actionIcon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: '#14213D' },
  pill: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  pillText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800' },
  navLabel: { fontFamily: 'PlusJakartaSans', fontSize: 10, fontWeight: '800', letterSpacing: 0.6, color: MUTED, marginTop: 4 },
  recBadge: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#FFB3AC', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginTop: 6 },
  recText: { fontFamily: 'PlusJakartaSans', fontSize: 10, fontWeight: '800', color: '#fff', letterSpacing: 0.6 },
  cancel: { borderWidth: 1.5, borderColor: '#CBD5CE', borderRadius: 16, height: 54, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  cancelText: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: DARK },
  ctaText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '700', color: '#fff' },
});
