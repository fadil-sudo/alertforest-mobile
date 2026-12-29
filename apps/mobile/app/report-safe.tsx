// Titik aman elegan: sama dengan form titik aman di tab Lapor —
// pin peta ketuk-pindah, jarak api terdekat, vonis warna, verifikasi tim.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, FadeIn, BigBtn, st } from '../src/elegan';
import InteractiveMap from '../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../src/location';
import { fetchHotspots, type Hotspot } from '../src/hotspots';
import { fetchSmokeSpread } from '../src/smoke';

const FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1';
const FACILITIES = ['Air bersih', 'Masker', 'Ruang tertutup ber-AC', 'P3K dan obat', 'Listrik atau genset', 'Toilet'];

export default function ReportSafe() {
  const [place] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [name, setName] = useState('');
  const [fac, setFac] = useState<string[]>([]);
  const [pin, setPin] = useState({ lat: place.lat, lon: place.lon });
  const [pinMoved, setPinMoved] = useState(false);
  const [fires, setFires] = useState<Hotspot[] | null>(null);
  const [pinSmoke, setPinSmoke] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [doneId, setDoneId] = useState('');

  useEffect(() => {
    let live = true;
    const pinPlace = { ...place, lat: pin.lat, lon: pin.lon };
    const t = setTimeout(() => {
      fetchHotspots(pinPlace, 50).then((h) => { if (live) setFires(h); }).catch(() => { if (live) setFires([]); });
      fetchSmokeSpread(pinPlace).then((r) => { if (live) setPinSmoke(r?.smokeIndex ?? null); });
    }, 450);
    return () => { live = false; clearTimeout(t); };
  }, [pin.lat, pin.lon]);

  const nearestKm = fires && fires.length ? Math.min(...fires.map((f) => f.distanceKm)) : null;
  const km = (n: number) => n.toFixed(1).replace('.', ',');
  const verdict = fires === null
    ? { text: 'Memeriksa api di sekitar pin…', color: C.muted, bg: '#EFF2EC' }
    : nearestKm === null
      ? { text: 'Tidak ada api terdeteksi satelit di sekitar pin ini.', color: C.green, bg: C.mint }
      : nearestKm < 5
        ? { text: `Hati-hati: api terdekat hanya ${km(nearestKm)} km dari pin. Pilih tempat yang lebih jauh.`, color: C.red, bg: C.redBg }
        : nearestKm < 10
          ? { text: `Api terdekat ${km(nearestKm)} km dari pin. Masih perlu waspada.`, color: '#8A5A00', bg: C.amberBg }
          : { text: `Api terdekat ${km(nearestKm)} km dari pin. Jaraknya cukup jauh.`, color: C.green, bg: C.mint };

  const submit = async () => {
    if (!name.trim() || fac.length === 0 || sending) return;
    setSending(true); setError('');
    try {
      const res = await fetch(`${FN}/safe-points`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), lat: pin.lat, lon: pin.lon, facilities: fac }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'server');
      setDoneId(`#SP-${data.id}`);
    } catch { setError('Titik aman gagal terkirim. Periksa koneksi, lalu coba lagi.'); }
    finally { setSending(false); }
  };

  return (
    <ScrollView style={st.page} contentContainerStyle={[st.content, rs.content]} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#064E3B', '#15803D', '#BFE3CD', '#F6F3EA'] as any}
        locations={[0, 0.55, 0.85, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={rs.hero}>
        <View style={rs.pill}><Feather name="map-pin" size={14} color={C.green} /><Text style={rs.pillText}>{place.name}</Text></View>
        <Text style={rs.headline}>Tahu tempat{String.fromCharCode(10)}yang aman?</Text>
        <View style={rs.subPill}><Text style={rs.sub}>Daftarkan titik aman. Tim memverifikasinya dulu.</Text></View>
        <View pointerEvents="none" style={{ position: 'absolute', left: -24, top: -24, opacity: 0.12 }}>
          <MaterialCommunityIcons name="leaf" size={150} color="#FFFFFF" />
        </View>
      </LinearGradient>

      {doneId ? (
        <FadeIn delay={80}><View style={st.card}>
          <Text style={st.h2}>Terkirim · {doneId}</Text>
          <Text style={st.body}>{name} menunggu diverifikasi tim sebelum ditampilkan sebagai tempat berlindung.</Text>
          <BigBtn label="Kembali ke Beranda" icon="home" onPress={() => router.push('/(tabs)/home' as any)} />
        </View></FadeIn>
      ) : (
        <FadeIn delay={80}>
          <View style={rs.guide}>
            <Text style={rs.guideTitle}>Titik aman yang baik itu…</Text>
            {['Jauh dari api dan asap, bukan di arah angin bertiup.',
              'Mudah dijangkau warga, dekat jalan yang bisa dilewati.',
              'Ada ruang berteduh dan air bersih.'].map((t) => (
              <View key={t} style={rs.guideLine}>
                <Feather name="check" size={16} color={C.leaf} />
                <Text style={[st.body, { flex: 1 }]}>{t}</Text>
              </View>
            ))}
          </View>

          <Text style={[st.h2, { marginTop: 18 }]}>Di mana tempatnya?</Text>
          <Text style={[st.small, { marginTop: 4, marginBottom: 10 }]}>
            {pinMoved ? 'Pin sudah kamu pindah. Ketuk peta lagi untuk menggesernya.' : 'Pin mulai di lokasimu. Ketuk peta untuk memindahkan pin ke tempat yang sebenarnya.'}
          </Text>
          <View style={rs.mapWrap}>
            <InteractiveMap center={pin} zoom={14} style={{ flex: 1 }}
              userLocation={{ lat: place.lat, lon: place.lon }}
              markers={[
                { id: 'safe-pin', lat: pin.lat, lon: pin.lon, kind: 'safe', label: 'Titik aman' },
                ...(fires ?? []).map((f) => ({ id: `fire-${f.id}`, lat: f.lat, lon: f.lon, kind: 'fire' as const, label: f.label })),
              ]}
              onMapClick={(lat, lon) => { setPin({ lat, lon }); setPinMoved(true); setFires(null); }} />
          </View>
          <View style={[rs.verdict, { backgroundColor: verdict.bg }]}>
            <Feather name="shield" size={17} color={verdict.color} />
            <Text style={[rs.verdictText, { color: verdict.color }]}>
              {verdict.text}{pinSmoke != null ? ` Asap di udara sekitar pin ${pinSmoke}/100.` : ''}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Pakai lokasi saya sekarang"
            onPress={() => { setPin({ lat: place.lat, lon: place.lon }); setPinMoved(false); setFires(null); }}
            style={rs.useMine}>
            <Feather name="navigation" size={16} color={C.green} />
            <Text style={rs.useMineText}>Pakai lokasi saya sekarang</Text>
          </Pressable>

          <TextInput value={name} onChangeText={setName}
            placeholder="Nama tempat, contoh: Balai Warga RW 04" placeholderTextColor={C.muted}
            style={[rs.input, { marginTop: 16 }]} />
          <Text style={[st.small, { marginTop: 12, marginBottom: 8 }]}>Fasilitas yang tersedia di tempat ini</Text>
          <View style={rs.facRow}>
            {FACILITIES.map((f) => (
              <Pressable key={f} accessibilityRole="button" accessibilityLabel={f}
                accessibilityState={{ selected: fac.includes(f) }}
                onPress={() => setFac((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]))}
                style={[rs.fac, fac.includes(f) && rs.facOn]}>
                <Text style={[rs.facText, fac.includes(f) && { color: '#fff' }]}>{f}</Text>
              </Pressable>
            ))}
          </View>
          {error ? <Text style={rs.error}>{error}</Text> : null}
          <View style={{ marginTop: 14 }}>
            {sending ? (
              <View style={st.btn}><ActivityIndicator color="#fff" /><Text style={st.btnText}>Mengirim…</Text></View>
            ) : (
              <BigBtn label={name.trim() && fac.length ? 'Daftarkan titik aman' : 'Isi nama dan fasilitas dulu'} icon="shield" onPress={submit} />
            )}
          </View>
          <Text style={[st.small, { textAlign: 'center', marginTop: 10 }]}>Titik aman baru tampil untuk warga setelah diverifikasi tim.</Text>
        </FadeIn>
      )}
    </ScrollView>
  );
}

const rs = StyleSheet.create({
  content: { paddingTop: 0, paddingHorizontal: 20, paddingBottom: 120 },
  hero: { marginHorizontal: -20, paddingTop: 58, paddingHorizontal: 20, paddingBottom: 30, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 10, overflow: 'hidden' },
  pill: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pillText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: C.ink },
  headline: { fontFamily: F, fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', letterSpacing: -0.5, marginTop: 10, textShadowColor: 'rgba(3,43,32,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 },
  sub: { fontFamily: F, fontSize: 14.5, lineHeight: 21, fontWeight: '600', color: '#fff' },
  guide: { backgroundColor: C.white, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 18, gap: 9 },
  guideTitle: { fontFamily: F, fontSize: 16, fontWeight: '800', color: C.ink },
  guideLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  mapWrap: { height: 248, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  verdict: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, borderRadius: 18, padding: 14, marginTop: 12 },
  verdictText: { flex: 1, fontFamily: F, fontSize: 14, lineHeight: 20, fontWeight: '700' },
  useMine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, marginTop: 8 },
  useMineText: { fontFamily: F, fontSize: 15, fontWeight: '800', color: C.green },
  facRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  fac: { borderRadius: 999, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 15, paddingVertical: 10 },
  facOn: { backgroundColor: C.green, borderColor: C.green },
  facText: { fontFamily: F, fontSize: 14, fontWeight: '700', color: C.ink },
  input: { minHeight: 64, borderRadius: 18, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, padding: 16, fontFamily: F, fontSize: 15, color: C.ink },
  error: { fontFamily: F, fontSize: 14, color: C.red, marginTop: 10 },
});
