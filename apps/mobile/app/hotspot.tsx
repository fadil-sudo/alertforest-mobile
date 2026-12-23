import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { GREEN, DARK, MUTED } from '../src/ui';
import InteractiveMap from '../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, refreshPlaceName, type UserPlace } from '../src/location';
import { computeRisk, type RiskResult } from '../src/risk';

export default function Hotspot() {
  const [sheet, setSheet] = useState(false);
  const [copied, setCopied] = useState(false);
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  const [risk, setRisk] = useState<RiskResult | null>(null);
  useEffect(() => { computeRisk(place).then(setRisk).catch(() => {}); }, [place.lat, place.lon]);
  const rec = !risk ? 'risk' : risk.score >= 75 ? 'evac' : risk.score >= 40 ? 'alert' : 'risk';
  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.header}>
        <Pressable onPress={() => router.back()}><Feather name="chevron-left" size={24} color={DARK} /></Pressable>
        <Text style={st.title}>Detail hotspot</Text>
      </View>
      <View style={[st.dangerPill, { backgroundColor: risk?.level === 'critical' ? '#FDECEA' : risk?.level === 'moderate' ? '#FEF3C7' : '#E7F3EC' }]}>
        <Text style={[st.dangerText, { color: risk?.level === 'critical' ? '#B3261E' : risk?.level === 'moderate' ? '#B45309' : '#15803D' }]}>
          {risk ? `${risk.level === 'low' ? 'Risiko rendah' : risk.level === 'moderate' ? 'Risiko sedang' : 'Risiko kritis'} · skor ${risk.score}/100` : 'Menghitung risiko…'}
        </Text>
      </View>
      <View style={st.card}>
        <Text style={st.h1}>{place.name}</Text>
        <Text style={st.loc}>{place.region}</Text>
        <View style={st.coordRow}>
          <Text style={st.coord}>{Math.abs(place.lat).toFixed(4)}° {place.lat < 0 ? 'S' : 'N'}, {place.lon.toFixed(4)}° E</Text>
          <Pressable style={st.copyBtn} onPress={() => setCopied(true)}><Text style={[st.copyText, copied && { color: GREEN }]}>{copied ? 'Tersalin' : 'Salin'}</Text></Pressable>
        </View>
      </View>
      <View style={[st.map, { overflow: 'hidden' }]}>
        <InteractiveMap center={{ lat: place.lat, lon: place.lon }} zoom={12} mode="2d"
          userLocation={{ lat: place.lat, lon: place.lon }}
          radiusKm={risk?.level === 'critical' ? 5 : risk?.level === 'moderate' ? 3 : 1}
          markers={[]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={st.smokeBadge}>
          <View style={st.smokeIcon}><Feather name="wind" size={17} color={GREEN} /></View>
          <View><Text style={st.smokeLabel}>Angin</Text><Text style={st.smokeVal}>{risk ? `${Math.round(risk.windKmh)} km/jam · ${risk.windDir}` : 'Memuat…'}</Text></View>
        </View>
      </View>
      <Text style={st.h2}>Kondisi terukur</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={[st.metric, { flex: 1 }]}>
          <Text style={st.metricLabel}>Skor risiko</Text>
          <Text style={st.metricVal}>{risk?.score ?? '—'} <Text style={st.metricUnit}>/100</Text></Text>
          <Text style={st.small}>{risk?.reasons[0] ?? ''}</Text>
        </View>
        <View style={[st.metric, { flex: 1 }]}>
          <Text style={st.metricLabel}>Suhu dan kelembapan</Text>
          <Text style={st.metricVal}>{risk ? `${Math.round(risk.tempC)}°C` : '—'} <Text style={st.metricUnit}>{risk ? `${Math.round(risk.humidity)}%` : ''}</Text></Text>
          <Text style={st.small}>{risk ? `PM2.5 ${Math.round(risk.pm25)} µg/m³ · AQI ${Math.round(risk.aqi)}` : ''}</Text>
        </View>
      </View>
      <Text style={st.small}>{risk ? `Sumber: ${risk.source}. Titik api satelit masuk setelah backend dan FIRMS terhubung.` : ''}</Text>
      
      <Pressable style={st.cta} onPress={() => setSheet(true)}>
        <Text style={st.ctaText}>Select Hotspots Action</Text>
      </Pressable>

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <Pressable style={st.overlay} onPress={() => setSheet(false)}>
          <Pressable style={st.sheet} onPress={() => {}}>
            <View style={st.grab} />
            <Text style={st.sheetH1}>Rekomendasi tindakan</Text>
            <Text style={st.sheetCode}>{place.name}, {place.region}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={st.sheetRisk}><Text style={{ color: '#B3261E' }}>Skor risiko {risk?.score ?? '—'}/100 ({risk?.level.toUpperCase() ?? '…'})</Text></Text>
              <Text style={st.small}>Satu rekomendasi berdasarkan skor risiko lokasimu:</Text>
              {rec === 'risk' ? <Pressable style={st.actionCard} onPress={() => { setSheet(false); router.push('/risk-detail' as any); }}>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <View style={[st.actionIcon, { backgroundColor: GREEN }]}><Feather name="bar-chart-2" size={24} color="#fff" /></View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={st.actionTitle}>Pantau detail risiko</Text>
                                          </View>
                                      </View>
                </View>
                <Text style={st.body}>Skor di bawah 40. Kondisi area aman. Pantau perubahan cuaca dan baca detail risikonya.</Text>
              </Pressable> : null}
              {rec === 'alert' ? <Pressable style={st.actionCard} onPress={() => { setSheet(false); router.push('/risk-detail' as any); }}>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <View style={[st.actionIcon, { backgroundColor: '#F59E0B' }]}><Feather name="radio" size={24} color="#fff" /></View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={st.actionTitle}>Periksa peringatan</Text>
                                          </View>
                                      </View>
                </View>
                <Text style={st.body}>Skor 40 sampai 74. Periksa peringatan terbaru dan siapkan tas darurat.</Text>
              </Pressable> : null}
              {rec === 'evac' ? <Pressable style={[st.actionCard, { backgroundColor: '#E52421' }]} onPress={() => { setSheet(false); router.push('/evacuation' as any); }}>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <View style={[st.actionIcon, { backgroundColor: '#fff' }]}><Feather name="navigation" size={24} color={GREEN} /></View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={[st.actionTitle, { color: '#fff' }]}>Mulai evakuasi</Text>
                                          </View>
                    <View style={st.recBadge}><Text style={st.recText}>RECOMMENDED</Text></View>
                  </View>
                </View>
                <Text style={[st.body, { color: '#FFE9E7' }]}>Skor 75 ke atas. Segera bergerak ke titik aman terdekat.</Text>
              </Pressable> : null}
              <Pressable style={st.cancel} onPress={() => setSheet(false)}>
                <Text style={st.cancelText}>Tutup</Text>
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
  sheetH1: { letterSpacing: -0.3, fontFamily: 'PlusJakartaSans', fontSize: 25, fontWeight: '800', color: '#14213D', lineHeight: 31 },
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
