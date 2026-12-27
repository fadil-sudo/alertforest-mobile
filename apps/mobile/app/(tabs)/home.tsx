// Beranda: hero gradasi hutan menyatu ke krem, satu kalimat keadaan,
// kartu besar melayang, pill ringkas. Bahasa awam, teks sedikit.
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../../src/location';
import { computeRisk, type RiskResult } from '../../src/risk';
import { fetchSmokeSpread, type SmokeResult } from '../../src/smoke';
import { fetchAlertAssess, type AlertResult } from '../../src/alert';
import { C, F, FadeIn, BigBtn, Empty } from '../../src/elegan';
import { setTestLevel, TEST_LEVEL_LABEL, useTestLevel } from '../../src/testLevel';

const km = (n: number) => n.toFixed(1).replace('.', ',');

export default function Home() {
  const [place] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [risk, setRisk] = useState<RiskResult | null>(null);
  const [smoke, setSmoke] = useState<SmokeResult | null>(null);
  const [alert, setAlert] = useState<AlertResult | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [why, setWhy] = useState(false);
  const [retry, setRetry] = useState(0);
  const ujiMode = useTestLevel();
  const setUjiMode = setTestLevel;

  useEffect(() => {
    let live = true;
    setState('loading');
    computeRisk(place).then((r) => { if (live) { setRisk(r); setState('ok'); } })
      .catch(() => { if (live) setState('error'); });
    fetchSmokeSpread(place).then((r) => { if (live) setSmoke(r); });
    fetchAlertAssess(place).then((r) => { if (live) setAlert(r); });
    return () => { live = false; };
  }, [place.lat, place.lon, retry]);

  const levelAsli = alert?.level ?? (risk?.level === 'critical' ? 'critical' : risk?.level === 'moderate' ? 'siaga' : 'aman');
  // Mode uji hanya mengganti presentasi level; angka tetap data asli.
  const level = ujiMode === 'bahaya' ? 'critical' : ujiMode === 'siaga' ? 'siaga' : levelAsli;
  const headline = state === 'loading' ? 'Memeriksa sekitarmu…'
    : level === 'critical' ? 'Api mendekat.\nBergerak sekarang.'
    : level === 'peringatan' ? 'Api cukup dekat.\nBersiaplah.'
    : level === 'siaga' ? 'Perlu waspada\nhari ini.'
    : 'Daerahmu aman\nsaat ini.';
  // Maskot setengah badan mengikuti level: aman jempol, siaga papan
  // peringatan, bahaya tanda larangan api.
  const maskot = level === 'critical' || level === 'peringatan'
    ? require('../../assets/rimba-semi3d-bahaya.png')
    : level === 'siaga'
      ? require('../../assets/rimba-semi3d-siaga.png')
      : require('../../assets/rimba-semi3d-aman.png');
  const heroColors = level === 'critical' || level === 'peringatan'
    ? ['#7A1E16', '#C2410C', '#F4F3ED']
    : level === 'siaga'
      ? ['#7A4A00', '#FFB800', '#FFE9B8', '#F4F3ED']
      : ['#064E3B', '#15803D', '#BFE3CD', '#F4F3ED'];

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={heroColors as any} locations={[0, 0.55, 0.85, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={s.hero}>
        <View style={s.topRow}>
          <View style={s.pill}><Feather name="map-pin" size={14} color={C.green} /><Text style={s.pillText}>{place.name}</Text></View>
          <View style={s.pill}><View style={[s.dot, { backgroundColor: level === 'aman' ? C.leaf : C.red }]} /><Text style={s.pillText}>{level === 'aman' ? 'Aman' : level === 'siaga' ? 'Waspada' : 'Bahaya'}</Text></View>
        </View>
        {ujiMode ? <View style={[s.ujiPill, ujiMode === 'bahaya' && s.ujiPillBahaya]}><Feather name="alert-triangle" size={13} color={ujiMode === 'bahaya' ? '#B42318' : '#7A4A00'} /><Text style={[s.ujiPillText, ujiMode === 'bahaya' && s.ujiPillTextBahaya]}>{TEST_LEVEL_LABEL[ujiMode]}</Text></View> : null}
        <View style={s.heroRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.headline}>{headline}</Text>
            {state === 'ok' ? <View style={s.subPill}><Text style={s.sub}>{alert?.action ?? (risk?.nearestKm != null ? `Api terdekat ${km(risk.nearestKm)} km dari sini.` : 'Belum ada api terdeteksi di dekatmu.')}</Text></View> : null}
          </View>
          <Image source={maskot} style={s.maskot} resizeMode="contain"
            accessibilityLabel={level === 'aman' ? 'Rimba memberi jempol, daerah aman' : level === 'siaga' ? 'Rimba memegang papan peringatan' : 'Rimba melarang mendekati api'} />
        </View>
      <View pointerEvents='none' style={{position:'absolute',left:-24,top:-24,opacity:0.12}}><MaterialCommunityIcons name='leaf' size={150} color='#FFFFFF' /></View></LinearGradient>

      {state === 'error' ? (
        <FadeIn><View style={s.card}>
          <Empty icon="wifi-off" title="Data belum bisa dimuat" sub="Periksa koneksimu, lalu coba lagi." />
          <BigBtn label="Coba lagi" icon="refresh-cw" onPress={() => setRetry((x) => x + 1)} />
        </View></FadeIn>
      ) : state === 'ok' && risk ? (
        <>
          <FadeIn delay={80}><View style={s.card}>
            <View style={s.factRow}>
              <Fact icon="fire" label="Api terdekat" value={risk.nearestKm != null ? `${km(risk.nearestKm)} km` : 'Tidak ada'} />
              <Fact icon="waves" label="Asap" value={smoke ? `${smoke.smokeIndex}/100` : '—'} />
              <Fact icon="thermometer" label="Cuaca" value={`${Math.round(risk.tempC)}°C`} />
            </View>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: why }} accessibilityLabel="Kenapa begitu" onPress={() => setWhy((w) => !w)} style={s.whyBtn}>
              <Text style={s.whyText}>{why ? 'Tutup alasan' : 'Kenapa begitu?'}</Text>
              <Feather name={why ? 'chevron-up' : 'chevron-down'} size={18} color={C.green} />
            </Pressable>
            {why ? <View style={{ gap: 6 }}>
              {(alert?.reasons?.length ? alert.reasons : risk.reasons).slice(0, 3).map((r) => <Text key={r} style={s.body}>•  {r}</Text>)}
              <Text style={s.small}>Perkiraan satelit dan cuaca. Tetap ikuti petugas di lapangan.</Text>
            </View> : null}
          </View></FadeIn>
          <FadeIn delay={160}><View style={{ gap: 10, paddingHorizontal: 20 }}>
            {level === 'critical' ? (
              <BigBtn label="Mulai rute ke titik aman" icon="navigation" onPress={() => router.push('/critical' as any)} />
            ) : null}
            <BigBtn label="Lihat peta api" icon="map" tone={level === 'critical' ? 'ghost' : undefined} onPress={() => router.push('/(tabs)/map' as any)} />
            <BigBtn label="Laporkan asap atau api" icon="camera" tone="ghost" onPress={() => router.push('/(tabs)/report' as any)} />
            {ujiMode ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Kembali ke data asli" onPress={() => setUjiMode(null)} style={s.ujiBtn}>
                <Feather name="rotate-ccw" size={16} color="#7A4A00" />
                <Text style={s.ujiBtnText}>Kembali ke data asli</Text>
              </Pressable>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable accessibilityRole="button" accessibilityLabel="Mode uji Siaga" onPress={() => setUjiMode('siaga')} style={[s.ujiBtn, { flex: 1 }]}>
                  <Feather name="alert-triangle" size={16} color="#7A4A00" />
                  <Text style={s.ujiBtnText}>Mode uji Siaga</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Mode uji Bahaya" onPress={() => setUjiMode('bahaya')} style={[s.ujiBtn, s.ujiBtnBahaya, { flex: 1 }]}>
                  <Feather name="alert-octagon" size={16} color="#B42318" />
                  <Text style={[s.ujiBtnText, s.ujiBtnTextBahaya]}>Mode uji Bahaya</Text>
                </Pressable>
              </View>
            )}
            {ujiMode ? <Text style={s.ujiNote}>Simulasi {ujiMode === 'bahaya' ? 'Bahaya' : 'Siaga'} aktif di Beranda, Peta, Panduan, Critical, Tanya Rimba, detail risiko, dan titik api. Angka api, asap, dan cuaca tetap data asli daerahmu.</Text> : null}
          </View></FadeIn>
        </>
      ) : null}
    </ScrollView>
  );
}

function Fact({ icon, label, value }: { icon: any; label: string; value: string }) {
  return <View style={s.fact}>
    <MaterialCommunityIcons name={icon} size={22} color={C.leaf} />
    <Text style={s.factValue}>{value}</Text>
    <Text style={s.factLabel}>{label}</Text>
  </View>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F3ED' },
  content: { paddingBottom: 120, gap: 16 },
  hero: { paddingTop: 58, paddingHorizontal: 20, paddingBottom: 64, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 22 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, shadowColor: '#052E22', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  pillText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: C.ink },
  dot: { width: 8, height: 8, borderRadius: 4 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  // Setengah badan, tanpa lingkaran: kaki maskot menempel dasar hero.
  maskot: { width: 148, height: 156, marginRight: -14, marginBottom: -58 },
  headline: { fontFamily: F, fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', letterSpacing: -0.5, textShadowColor: 'rgba(3,43,32,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  // Pill gelap: teks kecil putih di gradien terang menyatu, jadi diberi latar.
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, marginTop: 10 },
  sub: { fontFamily: F, fontSize: 14.5, lineHeight: 21, fontWeight: '600', color: '#fff' },
  card: { marginHorizontal: 20, marginTop: -44, backgroundColor: '#fff', borderRadius: 32, padding: 20, gap: 14, shadowColor: '#052E22', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  factRow: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, gap: 4 },
  factValue: { fontFamily: F, fontSize: 19, fontWeight: '800', color: C.ink },
  factLabel: { fontFamily: F, fontSize: 12, color: C.muted },
  whyBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 },
  whyText: { fontFamily: F, fontSize: 15, fontWeight: '700', color: C.green },
  body: { fontFamily: F, fontSize: 15, lineHeight: 22, color: '#3C4A42' },
  small: { fontFamily: F, fontSize: 13, lineHeight: 19, color: C.muted },
  ujiPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF3D6', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  ujiPillBahaya: { backgroundColor: '#FEE4E2' },
  ujiPillText: { fontFamily: F, fontSize: 11.5, fontWeight: '800', color: '#7A4A00' },
  ujiPillTextBahaya: { color: '#B42318' },
  ujiBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 48, borderRadius: 999, borderWidth: 1.5, borderColor: '#E8C87A', backgroundColor: '#FFF8E6', paddingHorizontal: 14 },
  ujiBtnBahaya: { borderColor: '#F0A8A0', backgroundColor: '#FFF1F0' },
  ujiBtnText: { fontFamily: F, fontSize: 13.5, fontWeight: '800', color: '#7A4A00' },
  ujiBtnTextBahaya: { color: '#B42318' },
  ujiNote: { fontFamily: F, fontSize: 12.5, lineHeight: 18, color: C.muted, textAlign: 'center' },
});
