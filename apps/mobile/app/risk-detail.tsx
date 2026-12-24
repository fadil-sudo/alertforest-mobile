import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { GREEN, DARK, MUTED } from '../src/ui';
import InteractiveMap from '../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, refreshPlaceName, type UserPlace } from '../src/location';
import { computeRisk, type RiskResult } from '../src/risk';

type Level = 'low' | 'moderate' | 'critical';
const DATA: Record<Level, any> = {
  low: { score: 25, color: '#0B5C46', desc: 'Environmental conditions are relatively stable, with soil moisture well-maintained and air temperatures within the normal range.', aqi: '35', aqiSub: 'Good', hot: '0 Active Points', hotSub: "There isn't any", temp: '28°C', hum: '65%', tempSub: 'Normal', wind: '28', windSub: 'East (Slow)', buffer: 'Buffer: 0 km', spots: '0 Spots Detected', home: 'Home', cta: 'Fire Prevention Information', guide: ['Keep the surrounding area clear of piles of dry leaves and twigs.', 'Avoid discarding cigarette butts or lighting fires indiscriminately in forest areas.', 'Stay informed about weather conditions and fire risk updates.'] },
  moderate: { score: 52, color: '#F59E0B', desc: 'A decrease in humidity and an increase in air temperature are beginning to occur, which may raise the risk of fires.', aqi: '85', aqiSub: 'Currently', hot: '1 Active Point', hotSub: '1.2 km radius', temp: '31°C', hum: '45%', tempSub: 'Gradual Drying', wind: '14', windSub: 'Northeast (Moderate)', buffer: 'Buffer: 1.2 km', spots: '1 Spot Detected', home: 'Rumah', cta: 'Preparedness Guide', guide: ['Enable periodic notifications and check for updates on environmental conditions.', 'Avoid burning trash or dry branches in your yard or in open areas.', 'Ensure the availability of a reserve water supply near the house.'] },
  critical: { score: 95, color: '#E52421', desc: 'Environmental conditions are extremely dry, with an increase in hotspots and wind speeds that could potentially accelerate the spread of fire.', aqi: '240', aqiSub: 'Very Unhealthy', hot: '7 Active Points', hotSub: '5.5 km radius', temp: '36°C', hum: '19%', tempSub: 'Extreme Dryness', wind: '48', windSub: 'Northeast (Very Fast)', buffer: 'Buffer: 5.6 km', spots: '7 Spot Detected', home: 'Home', cta: 'View Evacuation Route', guide: ['Immediately head to a safe location if there is a fire threat nearby, and follow the instructions of the personnel in charge.', 'Bring an emergency go-bag (containing important documents, medications, and other essential supplies). Do not delay evacuation to pack heavy items.', 'Avoid the fire area and exposure to smoke. Use an appropriate respirator if available, and follow the instructions of officials.'] },
};
export default function RiskDetail() {
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  const [risk, setRisk] = useState<RiskResult | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { computeRisk(place).then(setRisk).catch(() => setFailed(true)); }, []);
  const level: Level = risk?.level ?? 'low';
  const guide = DATA[level];
  const d = {
    ...guide,
    score: risk?.score ?? 0,
    color: level === 'low' ? '#0B5C46' : level === 'moderate' ? '#F59E0B' : '#E52421',
    desc: risk ? risk.reasons.join('. ') + '.' : failed ? 'Gagal mengambil data untuk lokasimu.' : 'Menghitung risiko dari lokasimu…',
    aqi: risk ? String(Math.round(risk.aqi)) : '—',
    aqiSub: risk ? (risk.aqi <= 50 ? 'Good' : risk.aqi <= 100 ? 'Moderate' : 'Unhealthy') : '',
    hot: risk?.nearestKm != null ? `${risk.nearestKm.toFixed(1).replace('.', ',')} km` : '—', hotSub: risk?.alertLevel ? `Alert ${risk.alertLevel}` : 'Titik api terdekat, NASA FIRMS',
    temp: risk ? `${Math.round(risk.tempC)}°C` : '—', hum: risk ? `${Math.round(risk.humidity)}%` : '',
    tempSub: risk ? `PM2.5 ${Math.round(risk.pm25)} µg/m³` : '',
    wind: risk ? String(Math.round(risk.windKmh)) : '—', windSub: risk ? risk.windDir : '',
    buffer: `Radius pantau ${level === 'low' ? 1 : level === 'moderate' ? 3 : 5} km`,
    spots: risk ? `Skor ${risk.score}/100 · ${risk.source}` : 'Menghitung…',
    home: place.name,
  };
  const metrics = [
    ['Air Quality', 'wind', '#C2410C', d.aqi, 'PM2.5', d.aqiSub],
    [level === 'critical' ? 'Hotspots' : 'Hotspot', 'fire', '#E52421', d.hot, '', d.hotSub],
    ['Temperature / Humidity', 'thermometer', GREEN, d.temp, '/ ' + d.hum, d.tempSub],
    ['Wind Speed', 'navigation', GREEN, d.wind, 'km/h', d.windSub],
  ];
  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.header}>
        <Pressable style={st.back} onPress={() => router.back()}><Feather name="chevron-left" size={19} color={DARK} /></Pressable>
        <Text style={st.title}>Alert Details</Text>
      </View>
      <View style={st.card}>
        <Text style={st.loc}>◎  {place.label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <Text style={[st.score, { color: d.color }]}>{d.score}</Text>
          <Text style={st.of}> /100</Text>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={[st.trend, { color: d.color }]}>{level.toUpperCase()}</Text>
            <Text style={st.small}>{risk ? 'Baru dihitung' : ''}</Text>
          </View>
        </View>
        <View style={st.bar}><View style={[st.barFill, { width: d.score + '%', backgroundColor: d.color }]} /></View>
        <View style={st.descBox}><Text style={st.body}>{d.desc}</Text></View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {metrics.map(([label, icon, ic, val, unit, sub]: any) => (
          <View key={label} style={st.metric}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={st.metricLabel}>{label}</Text>{icon === 'fire' ? <MaterialCommunityIcons name="fire" size={19} color={ic} /> : <Feather name={icon} size={17} color={ic} />}
            </View>
            <Text style={st.metricVal}>{val} <Text style={st.metricUnit}>{unit}</Text></Text>
            <Text style={[st.metricSub, { color: sub === d.hotSub || sub === d.windSub ? DARK : d.color }]}>{sub}</Text>
          </View>
        ))}
      </View>
      <View style={st.card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={st.h2}>▦ Fire Hazard Zoning</Text><Text style={st.small}>{d.buffer}</Text>
        </View>
        <View style={st.map}>
          <InteractiveMap center={{ lat: place.lat, lon: place.lon }} zoom={12} mode="2d"
            userLocation={{ lat: place.lat, lon: place.lon }}
            radiusKm={level === 'low' ? 1 : level === 'moderate' ? 3 : 5}
            markers={[]}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={st.spots}><Text style={st.spotsText}>●  {d.spots}</Text></View>
        </View>
      </View>
      <View style={st.card}>
        <Text style={st.h2}>🛡 Safety Action Guide</Text>
        {d.guide.map((t: string, i: number) => (
          <View key={t} style={st.guideRow}>
            <View style={st.num}><Text style={st.numText}>{i + 1}</Text></View>
            <Text style={[st.body, { flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </View>
      <Pressable style={st.cta} onPress={() => router.push((level === 'critical' ? '/critical' : '/emergency') as any)}>
        <Text style={st.ctaText}>{d.cta}</Text>
      </Pressable>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#E7F3EC' },
  content: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 36, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', marginHorizontal: -20, paddingHorizontal: 20, paddingVertical: 14 },
  back: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'PlusJakartaSans', fontSize: 20, fontWeight: '800', color: DARK },
  levelRow: { flexDirection: 'row', gap: 8 },
  levelChip: { borderRadius: 999, borderWidth: 1, borderColor: '#CBD5CE', backgroundColor: '#fff', paddingHorizontal: 13, paddingVertical: 7 },
  levelText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', color: DARK },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 20, gap: 12 },
  loc: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, color: DARK },
  score: { fontFamily: 'PlusJakartaSans', fontSize: 46, fontWeight: '800' },
  of: { fontFamily: 'PlusJakartaSans', fontSize: 17, color: MUTED, marginBottom: 8 },
  trend: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, fontWeight: '800' },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12, color: MUTED },
  bar: { height: 8, borderRadius: 4, backgroundColor: '#E3E6E0', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  descBox: { backgroundColor: '#F1F4EE', borderRadius: 14, padding: 16 },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14, color: '#33413A', lineHeight: 21 },
  metric: { width: '47.5%', backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 5 },
  metricLabel: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: '#33413A', flex: 1 },
  metricVal: { fontFamily: 'PlusJakartaSans', fontSize: 21, fontWeight: '800', color: DARK },
  metricUnit: { fontSize: 12.5, fontWeight: '500', color: MUTED },
  metricSub: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700' },
  h2: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK },
  map: { height: 210, borderRadius: 16, overflow: 'hidden' },
  zone: { position: 'absolute', alignSelf: 'center', top: 18, width: 176, height: 176, borderRadius: 88, borderWidth: 2.5, borderStyle: 'dashed', backgroundColor: 'rgba(229,36,33,0.08)' },
  homePin: { position: 'absolute', alignSelf: 'center', top: 82, width: 40, height: 40, borderRadius: 20, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: '#fff' },
  homeLabel: { position: 'absolute', alignSelf: 'center', top: 126, backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3 },
  homeText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '800', color: DARK },
  firePin: { position: 'absolute', width: 30, height: 30, borderRadius: 15, backgroundColor: '#E52421', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  spots: { position: 'absolute', right: 12, bottom: 12, backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  spotsText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '800', color: '#B3261E' },
  guideRow: { flexDirection: 'row', gap: 14, backgroundColor: '#F1F4EE', borderRadius: 14, padding: 16 },
  num: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#B9E7C8', alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: 'PlusJakartaSans', fontWeight: '800', color: DARK },
  cta: { backgroundColor: GREEN, borderRadius: 16, height: 58, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '700', color: '#fff' },
});
