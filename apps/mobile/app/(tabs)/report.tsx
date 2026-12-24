// Lapor elegan: hero gradasi sama dengan Beranda, dua mode — kejadian
// (asap/api) dan titik aman. Keduanya terkirim ke server.
// Alur server sama: unggah foto privat -> triage YOLO -> laporan tersimpan.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../../src/location';
import { C, F, FadeIn, BigBtn, Empty, st } from '../../src/elegan';
import InteractiveMap from '../../src/InteractiveMap';
import { fetchHotspots, type Hotspot } from '../../src/hotspots';
import { fetchSmokeSpread } from '../../src/smoke';

const FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1';
const ML = 'https://fadilahnuryasin-alertforest-ml.hf.space';
const FACILITIES = ['Air bersih', 'Masker', 'Ruang tertutup ber-AC', 'P3K dan obat', 'Listrik atau genset', 'Toilet'];
type Item = { id: string; kind: string; smoke: number | null; fire: number | null; note: string };

export default function Report() {
  const [place] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [kind, setKind] = useState<'asap' | 'titik-api' | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [desc, setDesc] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [mode, setMode] = useState<'kejadian' | 'titik-aman'>('kejadian');
  const [safeName, setSafeName] = useState('');
  const [fac, setFac] = useState<string[]>([]);
  // Pin titik aman: mulai di lokasi tersimpan, warga mengetuk peta untuk
  // memindahkannya ke tempat yang sebenarnya. Koordinat pin inilah yang
  // dikirim, bukan lagi selalu lokasi pengguna.
  const [safePin, setSafePin] = useState<{ lat: number; lon: number }>({ lat: place.lat, lon: place.lon });
  const [pinMoved, setPinMoved] = useState(false);
  const [fires, setFires] = useState<Hotspot[] | null>(null);
  const [pinSmoke, setPinSmoke] = useState<number | null>(null);

  // Setiap pin pindah, periksa api dan asap di sekitar pin itu supaya
  // warga bisa menilai sendiri tempat ini cukup jauh dari bahaya atau tidak.
  useEffect(() => {
    if (mode !== 'titik-aman') return;
    let live = true;
    const pinPlace = { ...place, lat: safePin.lat, lon: safePin.lon };
    const t = setTimeout(() => {
      fetchHotspots(pinPlace, 50).then((h) => { if (live) setFires(h); }).catch(() => { if (live) setFires([]); });
      fetchSmokeSpread(pinPlace).then((r) => { if (live) setPinSmoke(r?.smokeIndex ?? null); });
    }, 450);
    return () => { live = false; clearTimeout(t); };
  }, [mode, safePin.lat, safePin.lon]);

  const nearestFireKm = fires && fires.length ? Math.min(...fires.map((f) => f.distanceKm)) : null;
  const pinVerdict = fires === null
    ? { text: 'Memeriksa api di sekitar pin…', color: C.muted, bg: '#EFF2EC' }
    : nearestFireKm === null
      ? { text: 'Tidak ada api terdeteksi satelit di sekitar pin ini.', color: C.green, bg: C.mint }
      : nearestFireKm < 5
        ? { text: `Hati-hati: api terdekat hanya ${nearestFireKm.toFixed(1).replace('.', ',')} km dari pin. Pilih tempat yang lebih jauh.`, color: C.red, bg: C.redBg }
        : nearestFireKm < 10
          ? { text: `Api terdekat ${nearestFireKm.toFixed(1).replace('.', ',')} km dari pin. Masih perlu waspada.`, color: '#8A5A00', bg: C.amberBg }
          : { text: `Api terdekat ${nearestFireKm.toFixed(1).replace('.', ',')} km dari pin. Jaraknya cukup jauh.`, color: C.green, bg: C.mint };

  const pick = async () => {
    if (photoUri) { setPhotoUri(null); return; }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { setError('Izin galeri ditolak. Laporan tetap bisa dikirim tanpa foto.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!res.canceled) setPhotoUri(res.assets[0].uri);
  };

  const submit = async () => {
    if (!kind || sending) return;
    setSending(true); setError('');
    let photoPath: string | null = null;
    let smoke: number | null = null;
    let fire: number | null = null;
    let note = 'Menunggu ditinjau tim.';
    try {
      if (photoUri) {
        const ctx = ImageManipulator.manipulate(photoUri); ctx.resize({ width: 1600 });
        const img = await ctx.renderAsync();
        const saved = await img.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
        const up = await fetch(`${FN}/upload-photo`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ base64: saved.base64 }),
        }).then(async (r) => (r.ok ? r.json() : null)).catch(() => null);
        if (up?.path) {
          photoPath = up.path;
          if (up.signedUrl) {
            const tri = await fetch(`${ML}/report/triage`, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ photo_url: up.signedUrl }),
            }).then(async (r) => (r.ok ? r.json() : null)).catch(() => null);
            if (tri) { smoke = tri.smoke_score ?? null; fire = tri.fire_score ?? null; }
            else note = 'Foto tersimpan, penilaian AI belum tersedia.';
          }
        } else note = 'Foto gagal diunggah, laporan tetap terkirim.';
      }
      const res = await fetch(`${FN}/reports`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind, lat: place.lat, lon: place.lon,
          description: desc.trim() || null, tags: [],
          photo_path: photoPath, smoke_score: smoke, fire_score: fire,
        }),
      });
      if (!res.ok) throw new Error('server');
      const data = await res.json();
      setItems((p) => [{ id: `#REP-${data.id}`, kind: kind === 'asap' ? 'Asap' : 'Titik api', smoke, fire, note }, ...p]);
      setKind(null); setPhotoUri(null); setDesc('');
    } catch {
      setError('Laporan gagal terkirim. Periksa koneksi, lalu coba lagi.');
    } finally { setSending(false); }
  };

  const submitSafe = async () => {
    if (!safeName.trim() || fac.length === 0 || sending) return;
    setSending(true); setError('');
    try {
      const res = await fetch(`${FN}/safe-points`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: safeName.trim(), lat: safePin.lat, lon: safePin.lon, facilities: fac }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'server');
      setItems((p) => [{ id: `#SP-${data.id}`, kind: `Titik aman · ${safeName.trim()}`, smoke: null, fire: null, note: 'Menunggu diverifikasi tim sebelum ditampilkan sebagai tempat berlindung.' }, ...p]);
      setSafeName(''); setFac([]); setPinMoved(false);
    } catch {
      setError('Titik aman gagal terkirim. Periksa koneksi, lalu coba lagi.');
    } finally { setSending(false); }
  };

  return (
    <ScrollView style={st.page} contentContainerStyle={[st.content, rs.content]} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#064E3B', '#15803D', '#BFE3CD', '#F6F3EA'] as any}
        locations={[0, 0.55, 0.85, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={rs.hero}>
        <View style={rs.pill}><Feather name="map-pin" size={14} color={C.green} /><Text style={rs.pillText}>{place.name}</Text></View>
        <Text style={rs.headline}>{mode === 'kejadian' ? 'Lihat asap\natau api?' : 'Tahu tempat\nyang aman?'}</Text>
        <View style={rs.subPill}><Text style={rs.sub}>{mode === 'kejadian' ? 'Laporkan. Tim memeriksanya lebih cepat.' : 'Daftarkan titik aman. Tim memverifikasinya dulu.'}</Text></View>
        <View style={rs.modeRow}>
          <ModeBtn label="Kejadian" icon="fire" active={mode === 'kejadian'} onPress={() => setMode('kejadian')} />
          <ModeBtn label="Titik aman" icon="shield" active={mode === 'titik-aman'} onPress={() => setMode('titik-aman')} />
        </View>
      <View pointerEvents='none' style={{position:'absolute',right:-30,top:-20,opacity:0.14}}><MaterialCommunityIcons name='leaf' size={190} color='#FFFFFF' /></View><View pointerEvents='none' style={{position:'absolute',right:70,top:70,opacity:0.10}}><MaterialCommunityIcons name='leaf' size={90} color='#FFFFFF' /></View></LinearGradient>

      {mode === 'kejadian' ? (<>
      <FadeIn delay={80}>
        <View style={rs.row}>
          <Choice icon="waves" label="Asap" active={kind === 'asap'} onPress={() => setKind('asap')} />
          <Choice icon="fire" label="Titik api" active={kind === 'titik-api'} onPress={() => setKind('titik-api')} />
        </View>
      </FadeIn>

      <FadeIn delay={140}>
        <Pressable accessibilityRole="button" accessibilityLabel={photoUri ? 'Hapus foto' : 'Tambah foto'} onPress={pick} style={rs.photo}>
          {photoUri ? <Image source={{ uri: photoUri }} style={rs.photoImg} /> : (
            <>
              <Feather name="camera" size={26} color={C.leaf} />
              <Text style={rs.photoText}>Tambah foto</Text>
              <Text style={st.small}>Boleh dilewati. Foto membantu AI menilai.</Text>
            </>
          )}
        </Pressable>
        {photoUri ? <Text style={[st.small, { textAlign: 'center', marginTop: 6 }]}>Ketuk foto untuk menghapusnya</Text> : null}
      </FadeIn>

      <FadeIn delay={200}>
        <TextInput value={desc} onChangeText={setDesc} multiline
          placeholder="Ceritakan singkat, kalau mau…" placeholderTextColor={C.muted} style={rs.input} />
        {error ? <Text style={rs.error}>{error}</Text> : null}
        <View style={{ marginTop: 12 }}>
          {sending ? (
            <View style={[st.btn]}><ActivityIndicator color="#fff" /><Text style={st.btnText}>Mengirim…</Text></View>
          ) : (
            <BigBtn label={kind ? 'Kirim laporan' : 'Pilih asap atau titik api dulu'} icon="send" onPress={submit} />
          )}
        </View>
        <Text style={[st.small, { textAlign: 'center', marginTop: 10 }]}>Jaga jarak dari api. Keselamatanmu dulu.</Text>
      </FadeIn>
      </>) : (
      <FadeIn delay={80}>
        <View style={rs.guide}>
          <Text style={rs.guideTitle}>Titik aman yang baik itu…</Text>
          <GuideLine text="Jauh dari api dan asap, bukan di arah angin bertiup." />
          <GuideLine text="Mudah dijangkau warga, dekat jalan yang bisa dilewati." />
          <GuideLine text="Ada ruang berteduh dan air bersih." />
          <Text style={st.small}>Usulanmu diperiksa tim dulu sebelum ditampilkan ke warga.</Text>
        </View>

        <Text style={[st.h2, { marginTop: 18 }]}>Di mana tempatnya?</Text>
        <Text style={[st.small, { marginTop: 4, marginBottom: 10 }]}>
          {pinMoved ? 'Pin sudah kamu pindah. Ketuk peta lagi untuk menggesernya.' : 'Pin mulai di lokasimu. Ketuk peta untuk memindahkan pin ke tempat yang sebenarnya.'}
        </Text>
        <View style={rs.mapWrap}>
          <InteractiveMap center={safePin} zoom={14} style={{ flex: 1 }}
            userLocation={{ lat: place.lat, lon: place.lon }}
            markers={[
              { id: 'safe-pin', lat: safePin.lat, lon: safePin.lon, kind: 'safe', label: 'Titik aman' },
              ...(fires ?? []).map((f) => ({ id: `fire-${f.id}`, lat: f.lat, lon: f.lon, kind: 'fire' as const, label: f.label })),
            ]}
            onMapClick={(lat, lon) => { setSafePin({ lat, lon }); setPinMoved(true); setFires(null); }} />
        </View>
        <View style={[rs.verdict, { backgroundColor: pinVerdict.bg }]}>
          <Feather name="shield" size={17} color={pinVerdict.color} />
          <Text style={[rs.verdictText, { color: pinVerdict.color }]}>
            {pinVerdict.text}{pinSmoke != null ? ` Asap di udara sekitar pin ${pinSmoke}/100.` : ''}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Pakai lokasi saya sekarang"
          onPress={() => { setSafePin({ lat: place.lat, lon: place.lon }); setPinMoved(false); setFires(null); }}
          style={rs.useMine}>
          <Feather name="navigation" size={16} color={C.green} />
          <Text style={rs.useMineText}>Pakai lokasi saya sekarang</Text>
        </Pressable>

        <TextInput value={safeName} onChangeText={setSafeName}
          placeholder="Nama tempat, contoh: Balai Warga RW 04" placeholderTextColor={C.muted} style={[rs.input, { marginTop: 16 }]} />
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
            <View style={[st.btn]}><ActivityIndicator color="#fff" /><Text style={st.btnText}>Mengirim…</Text></View>
          ) : (
            <BigBtn label={safeName.trim() && fac.length ? 'Daftarkan titik aman' : 'Isi nama dan fasilitas dulu'} icon="shield" onPress={submitSafe} />
          )}
        </View>
        <Text style={[st.small, { textAlign: 'center', marginTop: 10 }]}>Titik aman baru tampil untuk warga setelah diverifikasi tim.</Text>
      </FadeIn>
      )}

      {items.length ? (
        <FadeIn delay={260}>
          <Text style={st.h2}>Laporanmu</Text>
          {items.map((it) => (
            <View key={it.id} style={[st.card, { marginTop: 10 }]}>
              <Text style={rs.itemTitle}>{it.kind} · {it.id}</Text>
              {it.smoke != null || it.fire != null ? (
                <>
                  <Score label="Asap" value={it.smoke} color="#5C665F" />
                  <Score label="Api" value={it.fire} color="#D94F1E" />
                  <Text style={st.small}>Penilaian AI membantu urutan periksa, bukan vonis.</Text>
                </>
              ) : <Text style={st.body}>{it.note}</Text>}
            </View>
          ))}
        </FadeIn>
      ) : (
        <FadeIn delay={260}>
          <Empty icon="inbox" title="Belum ada laporan darimu" sub="Laporan yang kamu kirim muncul di sini." />
        </FadeIn>
      )}
    </ScrollView>
  );
}

function GuideLine({ text }: { text: string }) {
  return (
    <View style={rs.guideLine}>
      <Feather name="check" size={16} color={C.leaf} />
      <Text style={[st.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

function ModeBtn({ label, icon, active, onPress }: any) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }}
      onPress={onPress} style={[rs.modeBtn, active && rs.modeBtnActive]}>
      <MaterialCommunityIcons name={icon} size={18} color={active ? C.green : '#fff'} />
      <Text style={[rs.modeText, active && { color: C.green }]}>{label}</Text>
    </Pressable>
  );
}

function Choice({ icon, label, active, onPress }: any) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[rs.choice, active && rs.choiceActive]}>
      <MaterialCommunityIcons name={icon} size={34} color={active ? '#fff' : C.leaf} />
      <Text style={[rs.choiceText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

function Score({ label, value, color }: { label: string; value: number | null; color: string }) {
  const v = value == null ? 0 : Math.max(0, Math.min(100, Math.round(value)));
  return (
    <View style={rs.scoreRow}>
      <Text style={rs.scoreLabel}>{label}</Text>
      <View style={rs.track}><View style={[rs.fill, { width: `${v}%`, backgroundColor: color }]} /></View>
      <Text style={rs.scoreVal}>{value == null ? '—' : `${v}/100`}</Text>
    </View>
  );
}

const rs = StyleSheet.create({
  content: { paddingTop: 0, paddingHorizontal: 20 },
  hero: { marginHorizontal: -20, paddingTop: 58, paddingHorizontal: 20, paddingBottom: 30, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 10 },
  pill: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pillText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: C.ink },
  headline: { fontFamily: F, fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', letterSpacing: -0.5, marginTop: 10, textShadowColor: 'rgba(3,43,32,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 },
  sub: { fontFamily: F, fontSize: 14.5, lineHeight: 21, fontWeight: '600', color: '#fff' },
  // Segmented di atas rel gelap: yang aktif putih penuh, yang tidak aktif
  // teks putih di rel gelap — bedanya terbaca di semua titik gradien.
  modeRow: { flexDirection: 'row', gap: 6, marginTop: 14, backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 999, padding: 6 },
  modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: 999 },
  modeBtnActive: { backgroundColor: '#fff', shadowColor: '#052E22', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  modeText: { fontFamily: F, fontSize: 15, fontWeight: '800', color: 'rgba(255,255,255,0.88)' },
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
  row: { flexDirection: 'row', gap: 12 },
  choice: { flex: 1, minHeight: 118, borderRadius: 24, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center', gap: 8 },
  choiceActive: { backgroundColor: C.green, borderColor: C.green },
  choiceText: { fontFamily: F, fontSize: 17, fontWeight: '800', color: C.ink },
  photo: { minHeight: 132, borderRadius: 24, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B9CFC0', backgroundColor: '#EFF5EE', alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden' },
  photoImg: { width: '100%', height: 190 },
  photoText: { fontFamily: F, fontSize: 16, fontWeight: '800', color: C.ink },
  input: { minHeight: 64, borderRadius: 18, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, padding: 16, fontFamily: F, fontSize: 15, color: C.ink, textAlignVertical: 'top' },
  error: { fontFamily: F, fontSize: 14, color: C.red, marginTop: 10 },
  itemTitle: { fontFamily: F, fontSize: 16, fontWeight: '800', color: C.ink },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scoreLabel: { fontFamily: F, fontSize: 14, fontWeight: '700', color: C.ink, width: 42 },
  track: { flex: 1, height: 9, borderRadius: 5, backgroundColor: '#E8E6DA', overflow: 'hidden' },
  fill: { height: 9, borderRadius: 5 },
  scoreVal: { fontFamily: F, fontSize: 14, fontWeight: '800', color: C.ink, width: 52, textAlign: 'right' },
});
