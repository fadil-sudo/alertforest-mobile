import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { GREEN, DARK, MUTED } from '../../src/ui';
import InteractiveMap from '../../src/InteractiveMap';
import { detectGpsPlace, loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../../src/location';
import { computeRisk, type RiskResult } from '../../src/risk';

const FILTERS = [['all', '18', GREEN], ['Crictical', '3', '#E52421'], ['Tall', '5', '#FF6B00'], ['Currently', '6', '#FFB800']];
// Pin simulasi relatif terhadap lokasimu (nanti diganti hotspot FIRMS asli).
const pinOffsets = [
  { id: 'hs-042', dLat: 0.0219, dLon: -0.0248, mw: '142 MW', color: '#E52421', level: 'Crictical', label: '142 MW · KUBAH GAMBUT' },
  { id: 'hs-043', dLat: -0.0181, dLon: 0.0232, mw: '118 MW', color: '#E52421', level: 'Crictical', label: '118 MW' },
  { id: 'hs-044', dLat: -0.0351, dLon: -0.0428, mw: '78 MW', color: '#FF6B00', level: 'Tall', label: '78 MW' },
];
export default function MapScreen() {
  const [filter, setFilter] = useState('all');
  const [zoom, setZoom] = useState(1);
  const [legendOn, setLegendOn] = useState(true);
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  useEffect(() => { (loadSavedPlace()?.source === 'manual' ? Promise.resolve(null) : detectGpsPlace()).then((p) => { if (p) setPlace(p); }); }, []);
  const [risk, setRisk] = useState<RiskResult | null>(null);
  useEffect(() => { computeRisk(place).then(setRisk).catch(() => {}); }, [place.lat, place.lon]);
  const CENTER = { lat: place.lat, lon: place.lon };
  const PINS = pinOffsets.map((o) => ({ ...o, lat: place.lat + o.dLat, lon: place.lon + o.dLon }));
  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.header}>
        <Image source={require('../../assets/logo.png')} style={st.logo} resizeMode="contain" />
        <View style={{ flex: 1 }}>
          <Text style={st.brand}>AlertForest</Text>
          <Text style={st.area}>Area settings: {place.label}</Text>
        </View>
        <Feather name="chevron-down" size={18} color={DARK} />
        <View style={{ marginLeft: 14 }}><Feather name="bell" size={23} color={DARK} /><View style={st.dot} /></View>
      </View>
      <View style={st.mapWrap}>
        <InteractiveMap
          center={CENTER}
          zoom={12}
          mode="2d"
          userLocation={CENTER}
          radiusKm={5}
          markers={PINS.filter(p => filter === 'all' || p.level === filter).map(p => ({ id: p.id, lat: p.lat, lon: p.lon, label: p.label, color: p.color, kind: 'fire' as const }))}
          onMarkerPress={() => router.push('/hotspot' as any)}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />
        <View style={st.search}>
          <Feather name="search" size={18} color={DARK} />
          <TextInput placeholder="Search for a forest, village, or coordinates..." placeholderTextColor="#8A978E" style={st.searchInput} />
          <Feather name="mic" size={18} color={DARK} />
        </View>
        <View style={st.filters}>
          {FILTERS.map(([label, count, color]) => (
            <Pressable key={label} onPress={() => setFilter(label)} style={[st.filter, filter === label && { backgroundColor: GREEN }]}>
              {label !== 'all' ? <View style={[st.fDot, { backgroundColor: color }]} /> : null}
              <Text style={[st.filterText, filter === label && { color: '#fff' }]}>{label}</Text>
              <View style={st.count}><Text style={st.countText}>{count}</Text></View>
            </Pressable>
          ))}
        </View>
        <View style={st.controls}>
          <Pressable style={st.ctl} onPress={() => setLegendOn(!legendOn)}><Feather name="layers" size={19} color={legendOn ? GREEN : DARK} /></Pressable>
          <View style={[st.ctl, { height: 92, justifyContent: 'space-around' }]}>
            <Pressable onPress={() => setZoom(z => Math.min(1.8, +(z + 0.2).toFixed(2)))}><Feather name="plus" size={20} color={DARK} /></Pressable>
            <View style={st.ctlLine} />
            <Pressable onPress={() => setZoom(z => Math.max(1, +(z - 0.2).toFixed(2)))}><Feather name="minus" size={20} color={DARK} /></Pressable>
          </View>
          <Pressable style={st.ctl} onPress={() => { setZoom(1); setFilter('all'); }}><Feather name="crosshair" size={19} color={DARK} /></Pressable>
        </View>
        {legendOn ? <View style={st.legend}>
          <Text style={st.legendTitle}>TINGKAT RISIKO ⓘ</Text>
          {[['Kritis', '#E52421'], ['Tinggi', '#FF6B00'], ['Sedang', '#FFB800'], ['Rendah', '#15803D']].map(([l, c]) => (
            <View key={l} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <View style={[st.fDot, { backgroundColor: c }]} /><Text style={st.legendText}>{l}</Text>
            </View>
          ))}
          <Text style={st.legendText}>Pin simulasi relatif lokasimu · hotspot satelit FIRMS menyusul</Text>
        </View> : null}
      </View>
      <Pressable style={st.sheet} onPress={() => router.push('/hotspot' as any)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Text style={st.sheetId}>{place.name.toUpperCase()}</Text>
          <View style={st.critBadge}><Text style={st.critText}>{risk ? `${risk.level.toUpperCase()} · SKOR ${risk.score}/100` : 'MENGHITUNG…'}</Text></View>
        </View>
        <Text style={st.small}>{Math.abs(place.lat).toFixed(4)}° {place.lat < 0 ? 'S' : 'N'}, {place.lon.toFixed(4)}° E • {place.region}</Text>
        <Text style={st.sheetTitle}>Kondisi api & cuaca di sekitar {place.name}</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={st.metric}>
            <Text style={st.metricLabel}>Skor Risiko Area</Text>
            <Text style={st.metricVal}><Text style={{ color: '#C2410C' }}>{risk?.score ?? '—'}</Text> <Text style={st.metricUnit}>/100</Text></Text>
            <View style={st.bar}><View style={[st.barFill, { width: `${risk?.score ?? 0}%`, backgroundColor: '#FF6B00' }]} /></View>
          </View>
          <View style={st.metric}>
            <Text style={st.metricLabel}>Suhu / Kelembapan</Text>
            <Text style={st.metricVal}><Text style={{ color: '#E52421' }}>{risk ? Math.round(risk.tempC) : '—'}°C</Text> <Text style={st.metricUnit}>{risk ? `${Math.round(risk.humidity)}%` : ''}</Text></Text>
            <View style={st.bar}><View style={[st.barFill, { width: `${risk?.humidity ?? 0}%`, backgroundColor: '#E52421' }]} /></View>
          </View>
        </View>
        <View style={st.greenBtn}><Text style={st.greenBtnText}>View Hotspot Details</Text></View>
      </Pressable>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F3ED' },
  content: { paddingTop: 52, paddingBottom: 0, gap: 0, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  logo: { width: 40, height: 38, marginRight: 12 },
  brand: { fontFamily: 'Inter', fontSize: 20, fontWeight: '800', color: GREEN },
  area: { fontFamily: 'PlusJakartaSans', fontSize: 12, color: MUTED },
  dot: { position: 'absolute', top: -2, right: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#E52421' },
  mapWrap: { height: 560, overflow: 'hidden' },
  search: { zIndex: 6, position: 'absolute', top: 14, left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 18, height: 54, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  searchInput: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 13.5, color: DARK },
  filters: { zIndex: 6, position: 'absolute', top: 80, left: 12, right: 12, flexDirection: 'row', gap: 8 },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 9 },
  filterText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: DARK },
  fDot: { width: 9, height: 9, borderRadius: 5 },
  count: { backgroundColor: '#E7F3EC', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
  countText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', color: GREEN },
  pinWrap: { zIndex: 2, position: 'absolute', alignItems: 'center' },
  pin: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  mwBadge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, marginTop: 4 },
  mwText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', color: '#fff' },
  pinLabel: { fontFamily: 'PlusJakartaSans', fontSize: 9.5, fontWeight: '800', color: '#B3261E', textAlign: 'center', maxWidth: 110, marginTop: 3 },
  myLoc: { position: 'absolute', top: '52%', left: '30%', width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(59,130,246,0.3)', alignItems: 'center', justifyContent: 'center' },
  myLocInner: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#2563EB', borderWidth: 3, borderColor: '#fff' },
  kmLabel: { position: 'absolute', top: '59%', left: '24%', fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '700', color: DARK },
  controls: { zIndex: 6, position: 'absolute', right: 12, top: 150, gap: 12 },
  ctl: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  ctlLine: { width: 22, height: 1, backgroundColor: '#E5E7EB' },
  legend: { zIndex: 5, position: 'absolute', left: 12, bottom: 36, backgroundColor: '#fff', borderRadius: 14, padding: 12, gap: 5, maxWidth: 210 },
  legendTitle: { fontFamily: 'PlusJakartaSans', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, color: DARK },
  legendText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '600', color: DARK },
  sheet: { paddingBottom: 28, backgroundColor: '#fff', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, gap: 10, marginTop: -24, zIndex: 10, shadowColor: '#0B3D2C', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: -6 }, elevation: 8 },
  sheetId: { fontFamily: 'PlusJakartaSans', fontSize: 19, fontWeight: '800', color: DARK },
  critBadge: { backgroundColor: '#FBE7E4', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  critText: { fontFamily: 'PlusJakartaSans', fontSize: 10.5, fontWeight: '800', color: '#B3261E' },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12, color: MUTED },
  sheetTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16.5, fontWeight: '800', color: DARK },
  metric: { flex: 1, backgroundColor: '#EEF2FB', borderRadius: 16, padding: 16, gap: 7 },
  metricLabel: { fontFamily: 'PlusJakartaSans', fontSize: 12, color: MUTED },
  metricVal: { fontFamily: 'PlusJakartaSans', fontSize: 24, fontWeight: '800', color: DARK },
  metricUnit: { fontSize: 12, fontWeight: '500', color: MUTED },
  bar: { height: 6, borderRadius: 3, backgroundColor: '#DCE4F5', overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  greenBtn: { backgroundColor: GREEN, borderRadius: 14, height: 52, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  greenBtnText: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: '#fff' },
  viewDetail: { fontFamily: 'PlusJakartaSans', fontWeight: '800', color: GREEN },
});
