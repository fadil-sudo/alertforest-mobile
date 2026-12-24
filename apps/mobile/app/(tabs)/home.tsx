// Beranda elegan: satu jawaban besar, tiga angka, maskot daun membuka alasan.
// Tanpa data contoh: sebelum data datang, layar mengaku sedang memeriksa.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../../src/location';
import { computeRisk, type RiskResult } from '../../src/risk';
import { fetchSmokeSpread, type SmokeResult } from '../../src/smoke';
import { fetchAlertAssess, type AlertResult } from '../../src/alert';
import { C, F, FadeIn, Hero, BigBtn, Empty, st } from '../../src/elegan';

const km = (n: number) => n.toFixed(1).replace('.', ',');

export default function Home() {
  const [place] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [risk, setRisk] = useState<RiskResult | null>(null);
  const [smoke, setSmoke] = useState<SmokeResult | null>(null);
  const [alert, setAlert] = useState<AlertResult | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [why, setWhy] = useState(false);
  const [retry, setRetry] = useState(0);
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(bob, { toValue: 1, duration: 1600, useNativeDriver: true }),
      Animated.timing(bob, { toValue: 0, duration: 1600, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [bob]);
  useEffect(() => {
    let live = true;
    setState('loading');
    computeRisk(place).then((r) => { if (live) { setRisk(r); setState('ok'); } })
      .catch(() => { if (live) setState('error'); });
    fetchSmokeSpread(place).then((r) => { if (live) setSmoke(r); });
    fetchAlertAssess(place).then((r) => { if (live) setAlert(r); });
    return () => { live = false; };
  }, [place.lat, place.lon, retry]);

  const level = alert?.level ?? (risk?.level === 'critical' ? 'critical' : risk?.level === 'moderate' ? 'siaga' : 'aman');
  const tone = level === 'critical' || level === 'peringatan' ? 'bahaya' : level === 'siaga' ? 'siaga' : 'aman';
  const headline = state === 'loading' ? 'Memeriksa sekitarmu…'
    : level === 'critical' ? 'Api mendekat. Bergerak sekarang.'
    : level === 'peringatan' ? 'Api cukup dekat. Bersiaplah.'
    : level === 'siaga' ? 'Perlu waspada hari ini.'
    : 'Daerahmu aman saat ini.';
  const sub = state === 'ok'
    ? alert?.action ?? (risk?.nearestKm != null ? `Api terdekat ${km(risk.nearestKm)} km dari sini.` : 'Belum ada api terdeteksi di dekatmu.')
    : undefined;

  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <FadeIn>
        <Hero tone={tone} kicker={place.label} title={headline} sub={sub} />
      </FadeIn>

      {state === 'error' ? (
        <FadeIn delay={80}>
          <Empty icon="wifi-off" title="Data belum bisa dimuat" sub="Periksa koneksimu, lalu coba lagi." />
          <BigBtn label="Coba lagi" icon="refresh-cw" onPress={() => setRetry((x) => x + 1)} />
        </FadeIn>
      ) : state === 'ok' && risk ? (
        <>
          <FadeIn delay={80}>
            <View style={hs.row}>
              <Fact icon="fire" label="Api terdekat" value={risk.nearestKm != null ? `${km(risk.nearestKm)} km` : 'Tidak ada'} />
              <Fact icon="waves" label="Asap di udara" value={smoke ? `${smoke.smokeIndex}/100` : '—'} />
              <Fact icon="thermometer" label="Cuaca" value={`${Math.round(risk.tempC)}°C`} />
            </View>
          </FadeIn>

          <FadeIn delay={160}>
            <Pressable accessibilityRole="button" accessibilityLabel="Tanya maskot kenapa" onPress={() => setWhy((w) => !w)} style={hs.mascotCard}>
              <Animated.View style={[hs.mascot, { transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }]}>
                <MaterialCommunityIcons name="leaf" size={30} color="#fff" />
                <View style={hs.eyeL} /><View style={hs.eyeR} />
              </Animated.View>
              <View style={{ flex: 1 }}>
                <Text style={hs.mascotTitle}>{why ? 'Ini alasannya' : 'Kenapa begitu?'}</Text>
                <Text style={st.small}>{why ? 'Ketuk untuk menutup' : 'Ketuk maskot, ia jelaskan singkat'}</Text>
              </View>
              <Feather name={why ? 'chevron-up' : 'chevron-down'} size={20} color={C.muted} />
            </Pressable>
            {why ? (
              <View style={[st.card, { marginTop: 10 }]}>
                {(alert?.reasons?.length ? alert.reasons : risk.reasons).slice(0, 3).map((r) => (
                  <Text key={r} style={st.body}>•  {r}</Text>
                ))}
                <Text style={st.small}>Perkiraan dari satelit dan cuaca. Bukan vonis, tetap ikuti petugas di lapangan.</Text>
              </View>
            ) : null}
          </FadeIn>

          <FadeIn delay={240}>
            <View style={{ gap: 10 }}>
              <BigBtn label="Lihat peta api" icon="map" onPress={() => router.push('/(tabs)/map' as any)} />
              <BigBtn label="Laporkan asap atau api" icon="camera" tone="ghost" onPress={() => router.push('/(tabs)/report' as any)} />
            </View>
          </FadeIn>
        </>
      ) : null}
    </ScrollView>
  );
}

function Fact({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={hs.fact}>
      <MaterialCommunityIcons name={icon} size={22} color={C.leaf} />
      <Text style={hs.factValue}>{value}</Text>
      <Text style={hs.factLabel}>{label}</Text>
    </View>
  );
}

const hs = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, backgroundColor: C.white, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 14, gap: 4, alignItems: 'flex-start' },
  factValue: { fontFamily: F, fontSize: 18, fontWeight: '800', color: C.ink },
  factLabel: { fontFamily: F, fontSize: 12, color: C.muted },
  mascotCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.white, borderRadius: 22, borderWidth: 1, borderColor: C.line, padding: 16 },
  mascot: { width: 58, height: 58, borderRadius: 29, backgroundColor: C.leaf, alignItems: 'center', justifyContent: 'center' },
  eyeL: { position: 'absolute', left: 17, top: 34, width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff' },
  eyeR: { position: 'absolute', right: 17, top: 34, width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff' },
  mascotTitle: { fontFamily: F, fontSize: 16, fontWeight: '800', color: C.ink },
});
