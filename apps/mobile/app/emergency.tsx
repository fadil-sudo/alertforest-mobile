import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { GREEN, DARK, MUTED } from '../src/ui';
import InteractiveMap from '../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, refreshPlaceName, type UserPlace } from '../src/location';
import { computeRisk, type RiskResult } from '../src/risk';

type Phase = 'monitor' | 'alert' | 'evacuation';
const PHASES: { key: Phase; label: string; icon: string; color: string }[] = [
  { key: 'monitor', label: 'Pantau', icon: 'target', color: '#15803D' },
  { key: 'alert', label: 'Siaga', icon: 'alert-triangle', color: '#B45309' },
  { key: 'evacuation', label: 'Evakuasi', icon: 'navigation', color: '#C81E1E' },
];
const FORECAST = [
  { time: '10:00', icon: 'cloud', label: 'Medium', sub: 'Now', bg: '#0B3D2C', fg: '#8FF0B3' },
  { time: '15:00', icon: 'alert-triangle', label: 'Critical', sub: 'Wind Turn', bg: '#6E1420', fg: '#FFB3AC' },
  { time: '12:00', icon: 'wind', label: 'Alert', sub: '+15% Smoke', bg: '#5C3D00', fg: '#FFC24D' },
  { time: '18:00', icon: 'moon', label: 'Decrease', sub: 'Dew Rising', bg: '#22332B', fg: '#B9F2C6' },
];
const CHECKS = ['Amankan dokumen penting', 'Tas darurat siap', 'Masker N95 tersedia'];
const SUPPLIES = [
  { img: require('../assets/kit.jpg'), badge: 'Must', badgeBg: '#0B3D2C', badgeFg: '#fff', title: '72-Hour Emergency Kit', sub: 'Food & First Aid' },
  { img: require('../assets/mask.jpg'), badge: 'Smoke Crisis', badgeBg: '#FBD9D5', badgeFg: '#B3261E', title: 'N95 Carbon Mask', sub: 'PM2.5 Filtration for Forest and Land Fires' },
  { img: require('../assets/flashlight.jpg'), badge: '', badgeBg: '', badgeFg: '', title: 'Emergency Flashlight', sub: 'Reliable lighting during power outages and evacuation' },
  { img: require('../assets/firstaid.jpg'), badge: '', badgeBg: '', badgeFg: '', title: 'First Aid Kit', sub: 'Basic medical supplies for minor injuries and burns' },
];

export default function Emergency() {
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [risk, setRisk] = useState<RiskResult | null>(null);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  useEffect(() => { computeRisk(place).then(setRisk).catch(() => {}); }, [place.lat, place.lon]);
  // Fase mengikuti level risiko: Low=Monitor, Moderate=Alert, Critical=Evacuation.
  const phase: Phase = risk?.level === 'critical' ? 'evacuation' : risk?.level === 'moderate' ? 'alert' : 'monitor';
  const [layer, setLayer] = useState<'asap' | 'titik'>('asap');
  const [radius, setRadius] = useState('5 km');
  const [checks, setChecks] = useState<boolean[]>([false, false, false]);
  const [seeAll, setSeeAll] = useState(false);
  const [shared, setShared] = useState(false);
  const done = checks.filter(Boolean).length;
  const readiness = Math.round((done / CHECKS.length) * 100);

  const HazardBar = () => (
    <View style={{ gap: 8 }}>
      <View style={st.rowBetween}>
        <Text style={st.smallBold}>Tingkat bahaya daerah</Text>
        <Text style={st.smallBold}>Kesiapanmu: {readiness}%</Text>
      </View>
      <View style={st.hazardRow}>
        <View style={[st.hazardSeg, phase === 'monitor' && { backgroundColor: '#15803D' }]} />
        <View style={[st.hazardSeg, phase === 'alert' && { backgroundColor: '#D97706' }]} />
        <View style={[st.hazardSeg, phase === 'evacuation' && { backgroundColor: '#E52421' }]} />
      </View>
      <View style={st.hazardRow}>
        <Text style={st.hazardLabel}>Rendah</Text><Text style={st.hazardLabel}>Siaga</Text><Text style={st.hazardLabel}>Evakuasi</Text>
      </View>
    </View>
  );

  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.titleRow}>
        <Pressable onPress={() => router.back()}><Feather name="arrow-left" size={24} color={GREEN} /></Pressable>
        <Text style={st.h1}>Panduan tindakan</Text>
      </View>
      <Text style={st.subtitle}>{risk ? `Skor risiko ${risk.score}/100 di ${place.name}, ${place.region}. Panduan mengikuti level ${risk.level === 'low' ? 'rendah' : risk.level === 'moderate' ? 'sedang' : 'kritis'}.` : 'Menghitung risiko lokasimu…'}</Text>

      <View style={st.phaseBar}>
        {PHASES.map(p => (
          <View key={p.key} style={[st.phaseBtn, phase === p.key && { backgroundColor: p.color }]}>
            <Feather name={p.icon as any} size={17} color={phase === p.key ? '#fff' : '#3D4A42'} />
            <Text style={[st.phaseText, phase === p.key && { color: '#fff' }]}>{p.label}</Text>
          </View>
        ))}
      </View>

      {phase === 'monitor' && (
        <>
          <View style={st.card}>
            <View style={st.row}><View style={st.iconSoft}><Feather name="target" size={19} color={GREEN} /></View>
              <Text style={st.cardTitle}>Smoke Radar</Text></View>
            <View style={st.map}>
              <InteractiveMap center={{ lat: place.lat, lon: place.lon }} zoom={11} mode="2d"
                userLocation={{ lat: place.lat, lon: place.lon }}
                radiusKm={parseInt(radius)} markers={[]}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
              <View style={st.layerToggle}>
                <Pressable style={[st.layerBtn, layer === 'asap' && st.layerOn]} onPress={() => setLayer('asap')}>
                  <Text style={[st.layerText, layer === 'asap' && { color: '#fff' }]}>Asap</Text></Pressable>
                <Pressable style={[st.layerBtn, layer === 'titik' && st.layerOn]} onPress={() => setLayer('titik')}>
                  <Text style={[st.layerText, layer === 'titik' && { color: '#fff' }]}>Titik Api</Text></Pressable>
              </View>
              <View style={st.radiusToggle}>
                {['5 km', '10 km', '25 km'].map(r => (
                  <Pressable key={r} style={[st.radiusBtn, radius === r && st.radiusOn]} onPress={() => setRadius(r)}>
                    <Text style={[st.layerText, radius === r && { color: GREEN, fontWeight: '800' }]}>{r}</Text></Pressable>
                ))}
              </View>
            </View>
            <Text style={st.controlled}>{risk ? `SKOR ${risk.score}/100 · ${risk.level.toUpperCase()}` : 'MENGHITUNG…'}</Text>
            <View style={st.infoBox}>
              <MaterialCommunityIcons name="check-decagram" size={22} color={GREEN} />
              <Text style={st.infoText}><Text style={{ fontWeight: '800' }}>{place.name}, {place.region}</Text>{String.fromCharCode(10)}{risk?.reasons.join('. ') ?? ''}. {risk?.nearestKm != null ? `Titik api satelit terdekat ${risk.nearestKm.toFixed(1).replace('.', ',')} km.` : 'Titik api satelit belum tersedia.'}</Text>
            </View>
          </View>

          <Text style={st.h2}>Environmental Telemetry</Text>
          <View style={st.card}>
            <View style={st.teleRow}>
              <View style={st.iconSoft}><MaterialCommunityIcons name="waves" size={22} color={GREEN} /></View>
              <View style={{ flex: 1 }}><Text style={st.teleVal}>{risk ? `${Math.round(risk.windKmh)} km/jam` : '—'}</Text>
                <Text style={st.body}>{risk ? `Suhu ${Math.round(risk.tempC)}°C, kelembapan ${Math.round(risk.humidity)}%, PM2.5 ${Math.round(risk.pm25)} µg/m³.` : ''}</Text></View>
              <Text style={st.teleSide}>{risk?.windDir ?? ''}</Text>
            </View>
          </View>
          <View style={st.card}>
            <View style={st.teleRow}>
              <View style={st.iconSoft}><MaterialCommunityIcons name="fire-alert" size={22} color="#C81E1E" /></View>
              <View style={{ flex: 1 }}><Text style={st.teleVal}>{risk?.nearestKm != null ? `${risk.nearestKm.toFixed(1).replace('.', ',')} km` : '—'}</Text>
                <Text style={st.body}>Titik api satelit VIIRS NOAA-20 terdekat dari lokasimu, data NASA FIRMS</Text></View>
              <Text style={st.teleSide}>{risk?.alertLevel ? `Alert ${risk.alertLevel}` : 'Di luar tangga alert'}</Text>
            </View>
          </View>

          <View style={st.forecastRow}>
            {FORECAST.map(f => (
              <View key={f.time} style={[st.forecast, { backgroundColor: f.bg }]}>
                <Text style={[st.forecastTime, { color: f.fg }]}>{f.time}</Text>
                <Feather name={f.icon as any} size={22} color={f.fg} />
                <Text style={st.forecastLabel} numberOfLines={1} adjustsFontSizeToFit>{f.label}</Text>
                <Text style={[st.forecastSub, { color: f.fg }]} numberOfLines={2}>{f.sub}</Text>
              </View>
            ))}
          </View>

          <Text style={st.h2}>Officer-Verified Report</Text>
          <View style={st.card}>
            <View style={st.row}><View style={st.iconSoft}><Feather name="shield" size={18} color={GREEN} /></View>
              <View><Text style={st.cardTitle}>Kondisi {place.name}</Text>
                <Text style={st.small}>{place.region}</Text></View></View>
            <Text style={st.body}>{risk ? risk.reasons.join('. ') + '.' : 'Menghitung kondisi lokasimu…'}</Text>
            <View style={st.photoWrap}>
              <Image source={require('../assets/officer.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              <View style={st.photoBadge}><Feather name="camera" size={13} color="#fff" />
                <Text style={st.photoBadgeText}>Foto ilustrasi petugas</Text></View>
            </View>
          </View>
          <Pressable style={st.primary} onPress={() => router.push('/(tabs)/learn' as any)}>
            <Text style={st.primaryText}>See All the Education</Text></Pressable>
        </>
      )}

      {phase === 'alert' && (
        <>
          <View style={st.card}>
            <View style={st.highRiskHead}>
              <View style={st.highRiskPill}><MaterialCommunityIcons name="fire" size={14} color="#C81E1E" />
                <Text style={st.highRiskText}>RISIKO SEDANG</Text></View>
            </View>
            <View style={st.nearestBox}>
              <View style={st.iconSoft}><Feather name="map-pin" size={20} color="#C81E1E" /></View>
              <View><Text style={st.label}>SKOR RISIKO LOKASIMU</Text><Text style={st.nearestVal}>{risk?.score ?? '—'}/100</Text></View>
            </View>
            <HazardBar />
          </View>

          <View style={st.rowBetween}>
            <View style={st.row}><Feather name="check-square" size={19} color={GREEN} />
              <Text style={st.sectionTitle}>Persiapan prioritas</Text></View>
            <View style={st.donePill}><Text style={st.donePillText}>{done} dari {CHECKS.length} selesai</Text></View>
          </View>
          <View style={st.progressTrack}><View style={[st.progressFill, { width: `${(done / CHECKS.length) * 100}%` }]} /></View>
          {CHECKS.map((c, i) => (
            <Pressable key={c} style={st.checkCard} onPress={() => setChecks(prev => prev.map((v, j) => (j === i ? !v : v)))}>
              <View style={[st.checkBox, checks[i] && st.checkBoxOn]}>
                {checks[i] ? <Feather name="check" size={18} color="#fff" /> : null}</View>
              <Text style={[st.checkText, !checks[i] && { color: MUTED }]}>{c}</Text>
            </Pressable>
          ))}

          <View style={st.rowBetween}>
            <Text style={st.sectionTitle}>Perlengkapan darurat</Text>
            <Pressable style={st.row} onPress={() => setSeeAll(!seeAll)}>
              <Text style={st.seeAll}>{seeAll ? 'Show less' : 'See all'}</Text>
              <Feather name={seeAll ? 'arrow-up' : 'arrow-right'} size={17} color={DARK} /></Pressable>
          </View>
          <View style={st.supplyGrid}>
            {(seeAll ? SUPPLIES : SUPPLIES.slice(0, 2)).map(su => (
              <View key={su.title} style={st.supplyCard}>
                <View style={st.supplyImgWrap}>
                  <Image source={su.img} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  {su.badge ? <View style={[st.supplyBadge, { backgroundColor: su.badgeBg }]}>
                    <Text style={[st.supplyBadgeText, { color: su.badgeFg }]}>{su.badge}</Text></View> : null}
                </View>
                <Text style={st.supplyTitle}>{su.title}</Text>
                <Text style={st.small}>{su.sub}</Text>
              </View>
            ))}
          </View>
          <View style={[st.row, { justifyContent: 'center' }]}>
            <Feather name="shield" size={15} color={GREEN} />
            <Text style={st.smallBold}>Sumber: Open-Meteo</Text>
          </View>
        </>
      )}

      {phase === 'evacuation' && (
        <>
          <View style={[st.card, st.warnCard]}>
            <View style={st.rowBetween}>
              <View style={st.row}><MaterialCommunityIcons name="fire" size={17} color="#C81E1E" />
                <Text style={st.warnHead}>RISIKO KRITIS DI DAERAHMU</Text></View>
              <View style={st.redZone}><Text style={st.redZoneText}>SKOR {risk?.score ?? '—'}/100</Text></View>
            </View>
            <Text style={st.warnTitle}>{place.name}, {place.region}</Text>
            <Text style={st.body}>{risk ? risk.reasons.join('. ') + '.' : ''} Segera bergerak ke titik aman terdekat. Ikuti arahan petugas setempat bila ada.</Text>
          </View>
          <HazardBar />
          <View style={st.card}>
            <View style={st.map}>
              <InteractiveMap center={{ lat: place.lat, lon: place.lon }} zoom={13} mode="3d-nav"
                userLocation={{ lat: place.lat, lon: place.lon }} radiusKm={5} markers={[]}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
            </View>
            <Text style={st.small}>Peta lokasimu. Titik aman terdaftar dan rute bebas asap menyusul setelah backend terhubung.</Text>
          </View>
          <Pressable style={st.primary} onPress={() => router.push('/critical' as any)}>
            <Text style={st.primaryText}>Mulai rute ke titik aman</Text></Pressable>
          <Pressable style={st.primary} onPress={() => router.push('/report-safe' as any)}>
            <Text style={st.primaryText}>Daftarkan titik aman</Text></Pressable>
        </>
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EAF3EC' },
  content: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 36, gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  h1: { fontFamily: 'PlusJakartaSans', fontSize: 27, fontWeight: '800', color: '#0B3D2C' },
  h2: { fontFamily: 'PlusJakartaSans', fontSize: 19, fontWeight: '800', color: '#0B3D2C' },
  subtitle: { fontFamily: 'PlusJakartaSans', fontSize: 13, color: '#3D4A42', marginLeft: 38, marginTop: -8 },
  phaseBar: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, padding: 6, gap: 6, shadowColor: '#0B3D2C', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  phaseBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, paddingVertical: 13 },
  phaseText: { fontFamily: 'PlusJakartaSans', fontSize: 14, fontWeight: '700', color: '#3D4A42' },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 20, gap: 14, shadowColor: '#0B3D2C', shadowOpacity: 0.05, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  iconSoft: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#EAF3EC', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: '#0B3D2C' },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14, lineHeight: 20, color: '#3D4A42' },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, lineHeight: 17 },
  smallBold: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: DARK },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: MUTED },
  map: { height: 230, borderRadius: 16, overflow: 'hidden' },
  layerToggle: { position: 'absolute', left: 12, top: 12, flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 4, gap: 4, elevation: 3 },
  layerBtn: { borderRadius: 9, paddingHorizontal: 11, paddingVertical: 7 },
  layerOn: { backgroundColor: '#0B3D2C' },
  layerText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: DARK },
  radiusToggle: { position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 4, gap: 4, elevation: 3 },
  radiusBtn: { borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7 },
  radiusOn: { backgroundColor: '#8FF0B3' },
  controlled: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '800', letterSpacing: 1.2, color: GREEN },
  infoBox: { flexDirection: 'row', gap: 12, backgroundColor: '#EAF3EC', borderRadius: 14, padding: 14 },
  infoText: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 13, lineHeight: 19, color: DARK },
  teleRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  teleVal: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK, marginBottom: 3 },
  teleSide: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: GREEN, textAlign: 'right' },
  forecastRow: { flexDirection: 'row', gap: 8 },
  forecast: { flex: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 4, alignItems: 'center', gap: 6 },
  forecastTime: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800' },
  forecastLabel: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '800', color: '#fff', textAlign: 'center' },
  forecastSub: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '600', textAlign: 'center' },
  photoWrap: { height: 190, borderRadius: 16, overflow: 'hidden' },
  photoBadge: { position: 'absolute', left: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(11,61,44,0.85)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  photoBadgeText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '700', color: '#fff' },
  primary: { backgroundColor: GREEN, borderRadius: 16, height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', shadowColor: GREEN, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  primaryText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '700', color: '#fff' },
  secondary: { backgroundColor: '#E3EDE4', borderRadius: 16, height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '700', color: DARK },
  highRiskHead: { backgroundColor: '#0B3D2C', marginHorizontal: -20, marginTop: -20, paddingHorizontal: 20, paddingVertical: 14, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  highRiskPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 6 },
  highRiskText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800', color: '#C81E1E' },
  nearestBox: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#EAF3EC', borderRadius: 16, padding: 16 },
  nearestVal: { fontFamily: 'PlusJakartaSans', fontSize: 21, fontWeight: '800', color: '#0B3D2C' },
  hazardRow: { flexDirection: 'row', gap: 8 },
  hazardSeg: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#DCE9DE' },
  hazardLabel: { flex: 1, textAlign: 'center', fontFamily: 'PlusJakartaSans', fontSize: 12, color: MUTED },
  sectionTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '800', color: '#0B3D2C' },
  donePill: { backgroundColor: '#8FF0B3', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  donePillText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '800', color: GREEN },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: '#DCE9DE', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: GREEN },
  checkCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#fff', borderRadius: 18, padding: 18, shadowColor: '#0B3D2C', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  checkBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#E3EDE4', alignItems: 'center', justifyContent: 'center' },
  checkBoxOn: { backgroundColor: GREEN },
  checkText: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: '#0B3D2C' },
  seeAll: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, fontWeight: '700', color: DARK },
  supplyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  supplyCard: { width: '47.5%', backgroundColor: '#fff', borderRadius: 20, padding: 14, gap: 7, shadowColor: '#0B3D2C', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  supplyImgWrap: { height: 110, borderRadius: 14, overflow: 'hidden' },
  supplyBadge: { position: 'absolute', right: 8, bottom: 8, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  supplyBadgeText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800' },
  supplyTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '800', color: '#0B3D2C' },
  evacIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#C81E1E', alignItems: 'center', justifyContent: 'center' },
  warnCard: { borderLeftWidth: 6, borderLeftColor: '#C81E1E' },
  warnHead: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800', color: '#C81E1E', maxWidth: 210 },
  redZone: { backgroundColor: '#FBD9D5', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  redZoneText: { fontFamily: 'PlusJakartaSans', fontSize: 10.5, fontWeight: '800', color: '#C81E1E' },
  warnTitle: { fontFamily: 'PlusJakartaSans', fontSize: 19, fontWeight: '800', color: '#0B3D2C', lineHeight: 26 },
  windowBox: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#EAF3EC', borderRadius: 16, padding: 16 },
  windowVal: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: '#C81E1E' },
  observed: { position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  obsDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#C81E1E' },
  observedText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '800', color: DARK },
  routeBox: { backgroundColor: '#0B3D2C', borderRadius: 18, padding: 18, gap: 12 },
  routeStart: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, fontWeight: '600', color: '#D9F2DF' },
  routeStartTag: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '700', color: '#8FF0B3' },
  routeLine: { height: 1, backgroundColor: 'rgba(143,240,179,0.35)' },
  routeDest: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: '#fff' },
  routeDist: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: '#8FF0B3' },
  transportRow: { flexDirection: 'row', gap: 12 },
  transport: { flex: 1, backgroundColor: '#EAF3EC', borderRadius: 16, padding: 16, gap: 5 },
  transportLabel: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '700', color: GREEN },
  transportVal: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK },
  shelterMain: { borderWidth: 2, borderColor: GREEN },
  shelterName: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 16.5, fontWeight: '800', color: '#0B3D2C', lineHeight: 22 },
  distChip: { backgroundColor: '#E3EDE4', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  distChipText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '700', color: DARK },
  capacity: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK, textAlign: 'right' },
  facRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  facChip: { backgroundColor: '#EAF3EC', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  facChipText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '600', color: DARK },
  backupChip: { backgroundColor: '#E3EDE4', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  backupText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '700', color: DARK },
});
