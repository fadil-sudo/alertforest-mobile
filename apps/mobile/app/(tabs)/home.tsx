import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { GREEN, DARK, MUTED } from '../../src/ui';
import { detectGpsPlace, loadSavedPlace, FALLBACK_PLACE, refreshPlaceName, type UserPlace } from '../../src/location';
import { computeRisk, setSimCritical, isSimCritical, type RiskResult } from '../../src/risk';
import { fetchSmokeSpread, type SmokeResult } from '../../src/smoke';
import { fetchAlertAssess, ALERT_LABEL, type AlertResult } from '../../src/alert';

type Level = 'low' | 'moderate' | 'critical';
const DATA: Record<Level, any> = {
  low: { label: 'LOW', color: '#15803D', bg: '#E7F3EC', iconBg: '#CDE8D6', modalDesc: 'Risiko kebakaran di daerahmu rendah.', modalAction: 'Tetap pantau kondisi lingkungan dan hindari aktivitas yang bisa memicu api.', desc: 'Conditions are generally safe in your area.', temp: '28°C', tempLabel: 'Temp', wind: '12', windLabel: 'km/h Wind', aqi: '32', aqiLabel: 'Good Air', nearbyTitle: 'No Nearby Incidents', nearby: 'Zero thermal anomalies recorded in Harjosari Regency within the last 24 hours.', precTitle: 'Tetap waspada', prec: 'Jangan membakar lahan atau sampah di area terbuka.' },
  moderate: { label: 'MODERATE', color: '#8A5A00', bg: '#FBF0DC', iconBg: '#F6C87E', modalDesc: 'Risiko kebakaran di daerahmu meningkat.', modalAction: 'Siaga, pantau informasi terbaru, dan siapkan tas darurat serta rute evakuasi.', desc: 'Risk conditions are elevated in your area.', temp: '31°C', tempLabel: 'Temp', wind: '16', windLabel: 'km/h Wind', aqi: '68', aqiLabel: 'Moderate', nearbyTitle: '1 hotspot nearby', nearby: 'Thermal anomaly detected 8.4 km Northeast (Sungai Laur sector). Monitoring teams notified.', precTitle: 'Hindari pembakaran terbuka', prec: 'Kondisi kering membuat api mudah menyebar. Siapkan masker dan air minum.' },
  critical: { label: 'CRITICAL', color: '#B3261E', bg: '#FBE7E4', iconBg: '#F3B3AC', modalDesc: 'Daerahmu berisiko kritis.', modalAction: 'Ikuti panduan evakuasi dan bergerak ke titik aman terdekat.', desc: 'Fire risk is very high in your area. Immediate vigilance and protective measures required.', temp: '36°C', tempLabel: 'High Heat', wind: '28', windLabel: 'km/h Dry Gusts', aqi: '210', aqiLabel: 'Hazardous', nearbyTitle: 'Reported fire points', nearby: 'Api mendekati area lokasimu. Bergerak ke titik aman.', precTitle: 'Mulai rute ke titik aman', prec: 'Pakai masker N95, tutup jendela, dan siapkan evakuasi.' },
};

export default function Home() {
  const [alert, setAlert] = useState(false);
  const [areaOpen, setAreaOpen] = useState(false);
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [risk, setRisk] = useState<RiskResult | null>(null);
  const [riskError, setRiskError] = useState(false);
  const [smoke, setSmoke] = useState<SmokeResult | null>(null);
  const [smokeState, setSmokeState] = useState<'loading' | 'ok' | 'unavailable'>('loading');
  const [smartAlert, setSmartAlert] = useState<AlertResult | null>(null);
  const [alertState, setAlertState] = useState<'loading' | 'ok' | 'unavailable'>('loading');
  const [retry, setRetry] = useState(0);
  const area = place.label;
  useEffect(() => {
    (loadSavedPlace()?.source === 'manual' ? Promise.resolve(null) : detectGpsPlace()).then((p) => { if (p) setPlace(p); });
  }, []);
  useEffect(() => {
    let live = true;
    setRiskError(false); computeRisk(place).then((r) => { if (live) setRisk(r); }).catch(() => { if (live) setRiskError(true); });
    setSmokeState('loading');
    fetchSmokeSpread(place).then((r) => { if (live) { setSmoke(r); setSmokeState(r ? 'ok' : 'unavailable'); } });
    setAlertState('loading');
    fetchAlertAssess(place).then((r) => { if (live) { setSmartAlert(r); setAlertState(r ? 'ok' : 'unavailable'); } });
    return () => { live = false; };
  }, [place.lat, place.lon, retry]);
  const level: Level = risk?.level ?? 'moderate';
  const base = DATA[level];
  const d = risk ? {
    ...base,
    desc: `Skor risiko ${risk.score}/100 di ${place.name}. ${risk.reasons[0]}.`,
    temp: `${Math.round(risk.tempC)}°C`, tempLabel: 'Temp',
    wind: `${Math.round(risk.windKmh)}`, windLabel: `km/h ${risk.windDir}`,
    aqi: `${Math.round(risk.aqi)}`, aqiLabel: risk.aqi <= 50 ? 'Good Air' : risk.aqi <= 100 ? 'Moderate' : 'Unhealthy',
    nearbyTitle: 'Kondisi sekitar lokasimu',
    nearby: risk.reasons.join('. ') + '.',
  } : base;
  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.header}>
        <Image source={require('../../assets/logo.png')} style={st.logo} resizeMode="contain" />
        <View style={{ flex: 1 }}>
          <Text style={st.brand}>AlertForest</Text>
          <Text style={st.area}>Area terpantau: {area}</Text>
        </View>
        <Pressable onPress={() => setAreaOpen(!areaOpen)}><Feather name={areaOpen ? "chevron-up" : "chevron-down"} size={18} color={DARK} /></Pressable>
        <Pressable onPress={() => risk && setAlert(true)} style={{ marginLeft: 14, opacity: risk ? 1 : 0.35 }}>
          <Feather name="bell" size={23} color={DARK} />
          <View style={st.dot} />
        </Pressable>
      </View>

      {areaOpen ? (
        <View style={st.areaMenu}>
          <Pressable style={st.areaItem} onPress={() => setAreaOpen(false)}>
            <Feather name="map-pin" size={16} color={GREEN} />
            <Text style={[st.areaItemText, { color: GREEN, fontWeight: '800' }]}>{area}</Text>
            <Feather name="check" size={16} color={GREEN} />
          </Pressable>
          <Pressable style={st.areaItem} onPress={() => { const on = !isSimCritical(); setSimCritical(on); setRetry((v) => v + 1); setAreaOpen(false); if (on) router.push('/critical' as any); }}>
            <Feather name="alert-triangle" size={16} color="#B3261E" />
            <Text style={st.areaItemText}>{isSimCritical() ? 'Matikan mode uji Critical' : 'Mode uji: simulasi Critical'}</Text>
          </Pressable>
        </View>
      ) : null}

      {!risk ? (
        <View style={[st.riskCard, { backgroundColor: '#EEF2EE' }]}>
          <Text style={[st.riskKicker, { color: MUTED }]}>RISIKO AREA SAAT INI</Text>
          <Text style={[st.riskLevel, { color: DARK, fontSize: 22 }]}>{riskError ? 'Data belum tersedia' : 'Menghitung…'}</Text>
          <Text style={st.riskDesc}>{riskError ? `Gagal mengambil data cuaca untuk ${area}. Periksa koneksi lalu coba lagi.` : `Mengambil cuaca dan kualitas udara di ${area}…`}</Text>
          {riskError ? <Pressable style={st.riskBtn} onPress={() => setRetry((v) => v + 1)}><Text style={st.riskBtnText}>Coba lagi</Text></Pressable> : null}
        </View>
      ) : (
      <View style={[st.riskCard, { backgroundColor: d.bg }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={[st.riskIcon, { backgroundColor: d.iconBg }]}><MaterialCommunityIcons name="fire" size={30} color={d.color} /></View>
          <View>
            <Text style={[st.riskKicker, { color: d.color }]}>RISIKO AREA SAAT INI</Text>
            <Text style={[st.riskLevel, { color: d.color }]}>{d.label}</Text>
          </View>
        </View>
        <Text style={st.riskDesc}>{d.desc}</Text>
        <Text style={st.updated}>◷  {risk ? `Dihitung dari GPS ${place.lat.toFixed(4)}, ${place.lon.toFixed(4)} · ${risk.source}` : 'Menghitung risiko dari lokasimu…'}</Text>
        <Pressable style={st.riskBtn} onPress={() => router.push(('/risk-detail?level='+level) as any)}>
          <Text style={st.riskBtnText}>Lihat detail risiko  →</Text>
        </Pressable>
      </View>
      )}


      <Text style={st.h2}>Alert dini</Text>
      <View style={st.card}>
        {alertState === 'loading' ? <Text style={st.body}>Menilai jarak api, asap, dan risiko lahan…</Text>
        : smartAlert ? (<>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[st.miniIcon, { backgroundColor: smartAlert.level === 'aman' ? '#E7F3EC' : smartAlert.level === 'siaga' ? '#FBF0DC' : '#FBE7E4' }]}>
              <Feather name={smartAlert.level === 'aman' ? 'shield' : 'alert-triangle'} size={20} color={smartAlert.level === 'aman' ? GREEN : smartAlert.level === 'siaga' ? '#8A5A00' : '#B3261E'} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={st.cardTitle}>{ALERT_LABEL[smartAlert.level]}</Text>
              <Text style={st.body}>Keyakinan bukti {smartAlert.confidence}/100{smartAlert.escalatedBySmokeRisk ? ' · dinaikkan oleh asap dan risiko' : ''}</Text>
            </View>
          </View>
          {smartAlert.reasons.map((r) => <Text key={r} style={st.body}>•  {r}</Text>)}
          <Text style={[st.body, { fontWeight: '700', color: DARK }]}>{smartAlert.action}</Text>
          <Text style={st.updated}>Sumber: {smartAlert.sources.join(' · ')}</Text>
        </>) : <Text style={st.body}>Penilaian alert belum tersedia. Jarak api terdekat tetap bisa dilihat di detail risiko.</Text>}
      </View>

      <Text style={st.h2}>Asap di udara</Text>
      <Pressable style={st.card} onPress={() => router.push('/(tabs)/map' as any)}>
        {smokeState === 'loading' ? <Text style={st.body}>Mengambil indeks asap…</Text>
        : smoke ? (<>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
            <Text style={st.smokeIndex}>{smoke.smokeIndex}</Text>
            <Text style={st.body}>/100 · {smoke.indication}{smoke.industrialPollutionLikely ? ' · kemungkinan polusi industri' : ''}</Text>
          </View>
          <View style={st.scoreTrack}><View style={[st.scoreFill, { width: `${Math.min(100, smoke.smokeIndex)}%` }]} /></View>
          <Text style={st.body}>Angin {smoke.wind.speedKmh} km/jam dari {smoke.wind.from} ke {smoke.wind.toward}. Kerucut sebaran: {smoke.spreadCone.map((c) => `${c.hours} jam ${c.distanceKm} km`).join(' · ')}.</Text>
          <Text style={st.updated}>CO {Math.round(smoke.air.co)} µg/m³ · PM2.5 {smoke.air.pm25} µg/m³ · NO₂ {smoke.air.no2} µg/m³ · {smoke.source}</Text>
        </>) : <Text style={st.body}>Data asap belum tersedia saat ini.</Text>}
      </Pressable>

      <Text style={st.h2}>Aktivitas api sekitar</Text>
      <Pressable style={st.card} onPress={() => router.push('/(tabs)/map' as any)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={[st.miniIcon, { backgroundColor: d.iconBg }]}><Feather name="trending-up" size={20} color={d.color} /></View>
          <Text style={st.cardTitle}>{d.nearbyTitle}</Text>
        </View>
        <Text style={st.body}>{d.nearby}</Text>
      </Pressable>

      <Text style={st.h2}>Kondisi lingkungan</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {[[d.temp, d.tempLabel, 'thermometer'], [d.wind, d.windLabel, 'wind'], [d.aqi, d.aqiLabel, 'cloud']].map(([v, l, ic]: any) => (
          <View key={l} style={st.stat}>
            <Feather name={ic} size={22} color={DARK} />
            <Text style={st.statVal}>{v}</Text>
            <Text style={st.statLabel}>{l}</Text>
          </View>
        ))}
      </View>

      <Text style={st.h2}>Tindakan yang disarankan</Text>
      <Pressable style={st.card} onPress={() => router.push((level === 'critical' ? '/critical' : '/emergency') as any)}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={[st.miniIcon, { backgroundColor: d.iconBg }]}><Feather name="shield" size={20} color={d.color} /></View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={st.cardTitle}>{d.precTitle}</Text>
            <Text style={st.body}>{d.prec}</Text>
          </View>
        </View>
      </Pressable>

      <Modal visible={alert} transparent animationType="fade" onRequestClose={() => setAlert(false)}>
        <Pressable style={st.overlay} onPress={() => setAlert(false)}>
          <Pressable style={st.modal} onPress={() => {}}>
            <View style={[st.modalIcon, { backgroundColor: d.bg }]}>
              <MaterialCommunityIcons name="fire" size={40} color={d.color} />
              <View style={[st.modalDot, { backgroundColor: d.color }]} />
            </View>
            <Text style={st.modalLoc}>{area}</Text>
            <Text style={st.modalTitle}>{level === 'low' ? 'Low' : level === 'moderate' ? 'Moderate' : 'Critical'} Risk Warning</Text>
            <Text style={st.modalDesc}>{d.modalDesc}</Text>
            <View style={[st.modalBox, { backgroundColor: d.bg }]}>
              <Text style={[st.modalBoxTitle, { color: d.color }]}>ⓘ  RECOMMENDED ACTIONS</Text>
              <Text style={[st.modalBoxText, { color: d.color }]}>{d.modalAction}</Text>
            </View>
            <Pressable style={st.modalBtn} onPress={() => { setAlert(false); router.push(('/risk-detail?level=' + level) as any); }}>
              <Text style={st.riskBtnText}>View Alert Details</Text>
            </Pressable>
            <Pressable onPress={() => setAlert(false)}><Text style={st.later}>Later</Text></Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F3ED' },
  content: { paddingHorizontal: 24, paddingTop: 52, paddingBottom: 32, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  logo: { width: 42, height: 40, marginRight: 12 },
  brand: { fontFamily: 'Inter', fontSize: 21, fontWeight: '800', color: GREEN },
  area: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, marginTop: 2 },
  dot: { position: 'absolute', top: -2, right: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#E52421' },
  areaMenu: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 8, gap: 2 },
  areaItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 12 },
  areaItemText: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 14, color: DARK },
  levelRow: { flexDirection: 'row', gap: 8 },
  levelChip: { borderRadius: 999, borderWidth: 1, borderColor: '#CBD5CE', paddingHorizontal: 14, paddingVertical: 7, backgroundColor: '#fff' },
  levelText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', color: DARK },
  riskCard: { borderRadius: 22, padding: 22, gap: 14 },
  riskIcon: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  riskKicker: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  riskLevel: { fontFamily: 'PlusJakartaSans', fontSize: 32, fontWeight: '800' },
  riskDesc: { fontFamily: 'PlusJakartaSans', fontSize: 15, color: DARK, lineHeight: 22 },
  updated: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED },
  riskBtn: { backgroundColor: GREEN, borderRadius: 999, height: 54, alignItems: 'center', justifyContent: 'center' },
  riskBtnText: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: '#fff' },
  h2: { fontFamily: 'PlusJakartaSans', fontSize: 20, fontWeight: '800', color: DARK, marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 18, gap: 10 },
  miniIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: DARK },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, color: '#3D5A50', lineHeight: 20 },
  stat: { flex: 1, backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', paddingVertical: 18, alignItems: 'center', gap: 6 },
  statVal: { fontFamily: 'PlusJakartaSans', fontSize: 24, fontWeight: '800', color: DARK },
  statLabel: { fontFamily: 'PlusJakartaSans', fontSize: 12, color: MUTED, textAlign: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(8,31,23,0.5)', justifyContent: 'center', padding: 24 },
  modal: { backgroundColor: '#fff', borderRadius: 28, padding: 28, gap: 12, alignItems: 'center' },
  modalIcon: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  modalDot: { position: 'absolute', top: 6, right: 8, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#fff' },
  modalLoc: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED },
  modalDesc: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, color: MUTED, textAlign: 'center' },
  modalBox: { alignSelf: 'stretch', borderRadius: 14, padding: 16, gap: 6 },
  modalBoxTitle: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  modalBoxText: { fontFamily: 'PlusJakartaSans', fontSize: 13, lineHeight: 19 },
  modalBtn: { alignSelf: 'stretch', backgroundColor: GREEN, borderRadius: 14, height: 52, alignItems: 'center', justifyContent: 'center' },
  modalKicker: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  modalTitle: { fontFamily: 'PlusJakartaSans', fontSize: 23, textAlign: 'center', fontWeight: '800', color: DARK },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', letterSpacing: 1, color: MUTED },
  later: { fontFamily: 'PlusJakartaSans', fontSize: 14, fontWeight: '700', color: GREEN, textAlign: 'center' },
  smokeIndex: { fontFamily: 'PlusJakartaSans', fontSize: 34, fontWeight: '800', color: DARK },
  scoreTrack: { height: 7, borderRadius: 4, backgroundColor: '#E3E6DF', overflow: 'hidden' },
  scoreFill: { height: 7, borderRadius: 4, backgroundColor: '#8A5A00' },
});
