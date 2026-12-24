import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { GREEN, DARK, MUTED } from '../../src/ui';
import InteractiveMap from '../../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, refreshPlaceName, type UserPlace } from '../../src/location';

type ReportItem = { id: string; kind: 'Asap' | 'Titik api'; place: string; time: string; status: string; photoNote?: string; smokeScore?: number | null; fireScore?: number | null; hasPhoto?: boolean };
const SUPABASE_FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1';
const ML_BASE = 'https://fadilahnuryasin-alertforest-ml.hf.space';
const TAGS = ['Asap hitam pekat', 'Dekat permukiman', 'Angin kencang', 'Api terlihat'];

function ScoreBar({ label, value, color }: { label: string; value?: number | null; color: string }) {
  const v = value == null ? null : Math.max(0, Math.min(100, Math.round(value)));
  return (
    <View style={st.scoreRow}>
      <Text style={st.scoreLabel}>{label}</Text>
      <View style={st.scoreTrack}>{v != null ? <View style={[st.scoreFill, { width: `${v}%`, backgroundColor: color }]} /> : null}</View>
      <Text style={st.scoreVal}>{v != null ? `${v}/100` : '—'}</Text>
    </View>
  );
}

export default function Report() {
  const [view, setView] = useState<'list' | 'form' | 'done'>('list');
  const [choice, setChoice] = useState<'smoke' | 'hotspot' | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState('');
  const [desc, setDesc] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  const toggleTag = (t: string) => setTags((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]));

  const pickPhoto = async () => {
    if (photoUri) { setPhotoUri(null); return; }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { setSendError('Izin galeri ditolak, laporan tetap bisa dikirim tanpa foto.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!res.canceled) setPhotoUri(res.assets[0].uri);
  };

  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const submit = async () => {
    setSending(true); setSendError('');
    let serverId = '';
    // Foto opsional: unggah ke bucket privat, lalu triage ML membaca
    // URL bertanda tangan. Gagal di langkah mana pun, laporan teks
    // tetap terkirim dan catatan jujur ditampilkan di layar selesai.
    let photoPath: string | null = null;
    let smokeScore: number | null = null;
    let fireScore: number | null = null;
    let note = '';
    if (photoUri) {
      const ctx = ImageManipulator.manipulate(photoUri); ctx.resize({ width: 1600 });
      const img = await ctx.renderAsync();
      const saved = await img.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
      const up = await fetch(`${SUPABASE_FN}/upload-photo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base64: saved.base64 }) })
        .then(async (r) => (r.ok ? r.json() : { error: (await r.json().catch(() => ({}))).error ?? r.status }));
      if (up?.path) {
        photoPath = up.path;
        if (up.signedUrl) {
          const tri = await fetch(`${ML_BASE}/report/triage`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photo_url: up.signedUrl }),
          }).then(async (r) => (r.ok ? r.json() : { error: (await r.json().catch(() => ({}))).error ?? r.status }));
          smokeScore = tri?.smoke_score ?? null;
          fireScore = tri?.fire_score ?? null;
          note = tri ? `Foto dinilai AI: asap ${smokeScore ?? '-'}/100, api ${fireScore ?? '-'}/100. Tim tetap memeriksa manual.`
                     : 'Foto tersimpan, penilaian AI belum tersedia.';
        } else note = 'Foto tersimpan, penilaian AI belum tersedia.';
      } else note = `Foto gagal diunggah (${up?.error ?? 'jaringan'}), laporan teks tetap terkirim.`;
    }
    setPhotoNote(note);
    try {
      const res = await fetch(`${SUPABASE_FN}/reports`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: choice === 'hotspot' ? 'titik-api' : 'asap', lat: place.lat, lon: place.lon, description: desc || null, tags, photo_path: photoPath, smoke_score: smokeScore, fire_score: fireScore }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'gagal');
      serverId = `#REP-${data.id}`;
    } catch {
      setSending(false);
      setSendError('Laporan belum terkirim, periksa koneksimu lalu coba lagi.');
      return;
    }
    setSending(false);
    const item: ReportItem = {
      id: serverId,
      kind: choice === 'hotspot' ? 'Titik api' : 'Asap',
      place: `${place.name}, ${place.region}`,
      time: 'Baru saja',
      status: 'Terkirim, menunggu ditinjau', photoNote: note, smokeScore, fireScore, hasPhoto: !!photoUri,
    };
    setReports((p) => [item, ...p]);
    setView('done');
  };

  if (view === 'done') {
    const last = reports[0];
    return (
      <ScrollView style={st.page} contentContainerStyle={st.content}>
        <View style={st.successIcon}><Feather name="check" size={34} color="#fff" /></View>
        <Text style={st.doneTitle}>Laporan terkirim</Text>
        <Text style={st.doneBody}>Tim AlertForest menerima laporanmu. Statusnya bisa kamu pantau di daftar laporan.</Text>
        <View style={st.card}>
          <View style={st.rowBetween}><Text style={st.cardTitle}>Detail laporan</Text><Text style={st.idChip}>{last?.id}</Text></View>
          <Text style={st.label}>Jenis</Text><Text style={st.value}>{last?.kind}{photoUri ? ' · 1 foto' : ''}</Text>
          <Text style={st.label}>Lokasi</Text><Text style={st.value}>{last?.place}</Text>
          <Text style={st.label}>Status</Text><Text style={[st.value, { color: GREEN }]}>{last?.status}</Text>
          {last?.smokeScore != null || last?.fireScore != null ? (
            <View style={st.aiBox}>
              <Text style={st.aiTitle}>Penilaian AI foto</Text>
              <ScoreBar label="Asap" value={last.smokeScore} color="#5C665F" />
              <ScoreBar label="Api" value={last.fireScore} color="#C2410C" />
              <Text style={st.aiNote}>Tim tetap memeriksa manual sebelum peringatan resmi.</Text>
            </View>
          ) : last?.photoNote ? <Text style={st.small}>{last.photoNote}</Text> : null}
        </View>
        <Pressable style={st.primaryBtn} onPress={() => setView('list')}><Text style={st.primaryText}>Lihat daftar laporan</Text></Pressable>
        <Pressable style={st.ghostBtn} onPress={() => router.push('/(tabs)/home' as any)}><Text style={st.ghostText}>Kembali ke Beranda</Text></Pressable>
      </ScrollView>
    );
  }

  if (view === 'form') {
    return (
      <ScrollView style={st.page} contentContainerStyle={st.content}>
        <View style={st.header}>
          <Pressable style={st.back} onPress={() => setView('list')}><Feather name="chevron-left" size={20} color={DARK} /></Pressable>
          <Text style={st.headerTitle}>Laporan baru</Text><View style={{ width: 40 }} />
        </View>

        <Text style={st.qTitle}>Apa yang kamu lihat?</Text>
        <View style={st.choiceRow}>
          <Pressable style={[st.choice, choice === 'smoke' && st.choiceActive]} onPress={() => setChoice('smoke')}>
            <MaterialCommunityIcons name="waves" size={28} color={choice === 'smoke' ? GREEN : MUTED} />
            <Text style={[st.choiceText, choice === 'smoke' && { color: GREEN }]}>Asap</Text>
          </Pressable>
          <Pressable style={[st.choice, choice === 'hotspot' && st.choiceActive]} onPress={() => setChoice('hotspot')}>
            <MaterialCommunityIcons name="fire" size={28} color={choice === 'hotspot' ? '#C2410C' : MUTED} />
            <Text style={[st.choiceText, choice === 'hotspot' && { color: '#C2410C' }]}>Titik api</Text>
          </Pressable>
        </View>

        <Text style={st.qTitle}>Lokasi kejadian</Text>
        <View style={st.map}>
          <InteractiveMap center={{ lat: place.lat, lon: place.lon }} zoom={13} mode="2d"
            userLocation={{ lat: place.lat, lon: place.lon }} markers={[]}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        </View>
        <View style={st.locRow}>
          <Feather name="map-pin" size={17} color={GREEN} />
          <View style={{ flex: 1 }}>
            <Text style={st.locName}>{place.name}, {place.region}</Text>
            <Text style={st.small}>{Math.abs(place.lat).toFixed(4)}° {place.lat < 0 ? 'S' : 'N'}, {place.lon.toFixed(4)}° E · dari GPS perangkat</Text>
          </View>
        </View>

        <Text style={st.qTitle}>Foto <Text style={st.optional}>(opsional)</Text></Text>
        <Pressable style={st.upload} onPress={pickPhoto}>
          {photoUri
            ? <Image source={{ uri: photoUri }} style={st.photoThumb} />
            : <Feather name="camera" size={21} color={GREEN} />}
          <Text style={st.uploadText}>{photoUri ? 'Foto terlampir. Ketuk untuk melepas.' : 'Lampirkan foto lokasi'}</Text>
        </Pressable>

        <Text style={st.qTitle}>Keterangan <Text style={st.optional}>(opsional)</Text></Text>
        <TextInput style={st.textarea} multiline value={desc} onChangeText={setDesc}
          placeholder="Contoh: asap hitam dari arah kebun, api belum terlihat." placeholderTextColor={MUTED} />
        <View style={st.tagRow}>
          {TAGS.map((t) => (
            <Pressable key={t} style={[st.tag, tags.includes(t) && st.tagOn]} onPress={() => toggleTag(t)}>
              <Text style={[st.tagText, tags.includes(t) && { color: '#fff' }]}>{t}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={[st.primaryBtn, !choice && { opacity: 0.45 }]} disabled={!choice || sending} onPress={submit}>
          <Text style={st.primaryText}>{sending ? 'Mengirim…' : 'Kirim laporan'}</Text>
        </Pressable>
        {!choice ? <Text style={st.hint}>Pilih Asap atau Titik api dulu.</Text> : null}
        {sendError ? <Text style={[st.hint, { color: '#E52421' }]}>{sendError}</Text> : null}
        <Text style={st.note}>Jaga jarak minimal 150 meter dari api. Laporan masuk ke tim AlertForest untuk ditinjau.</Text>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <Text style={st.h1}>Laporan warga</Text>
      <Text style={st.body}>Lihat asap atau titik api di sekitar {place.name}? Laporkan. Laporanmu membantu tim AlertForest memeriksa lebih cepat.</Text>
      <Pressable style={st.primaryBtn} onPress={() => setView('form')}>
        <Feather name="plus" size={19} color="#fff" /><Text style={st.primaryText}>Buat laporan</Text>
      </Pressable>

      <Text style={st.h2}>Laporanmu</Text>
      {reports.length === 0 ? (
        <View style={st.empty}>
          <Feather name="file-text" size={26} color={MUTED} />
          <Text style={st.emptyText}>Belum ada laporan. Laporan yang kamu kirim muncul di sini beserta statusnya.</Text>
        </View>
      ) : reports.map((r) => (
        <View key={r.id} style={st.report}>
          <View style={st.reportIcon}>
            <MaterialCommunityIcons name={r.kind === 'Titik api' ? 'fire' : 'waves'} size={22} color={r.kind === 'Titik api' ? '#C2410C' : GREEN} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <View style={st.rowBetween}><Text style={st.reportTitle}>{r.kind} · {r.id}</Text><Text style={st.small}>{r.time}</Text></View>
            <Text style={st.small}>{r.place}</Text>
            <Text style={st.status}>{r.status}</Text>
            {r.smokeScore != null || r.fireScore != null ? (
              <View style={st.aiBox}>
                <Text style={st.aiTitle}>Penilaian AI foto</Text>
                <ScoreBar label="Asap" value={r.smokeScore} color="#5C665F" />
                <ScoreBar label="Api" value={r.fireScore} color="#C2410C" />
                <Text style={st.aiNote}>Skor membantu tim memprioritaskan pemeriksaan, bukan vonis. Tim tetap memeriksa manual.</Text>
              </View>
            ) : r.hasPhoto ? <Text style={st.small}>{r.photoNote || 'Foto tersimpan, penilaian AI belum tersedia.'}</Text> : null}
          </View>
        </View>
      ))}

      <View style={st.warning}>
        <Feather name="shield" size={19} color="#B3261E" />
        <Text style={st.warnText}>Jaga jarak minimal 150 meter dari api aktif. Perhatikan arah asap sebelum menandai lokasi.</Text>
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F3ED' },
  content: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 36, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK },
  h1: { fontFamily: 'PlusJakartaSans', fontSize: 24, fontWeight: '800', color: DARK, letterSpacing: -0.4 },
  h2: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK, marginTop: 6 },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, lineHeight: 21, color: '#3D4A42' },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, lineHeight: 17 },
  primaryBtn: { backgroundColor: GREEN, borderRadius: 999, height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  primaryText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: '#fff' },
  ghostBtn: { alignItems: 'center', paddingVertical: 10 },
  ghostText: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '700', color: DARK },
  empty: { backgroundColor: '#fff', borderRadius: 18, padding: 20, alignItems: 'center', gap: 10 },
  emptyText: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, lineHeight: 19, color: MUTED, textAlign: 'center' },
  report: { flexDirection: 'row', gap: 13, backgroundColor: '#fff', borderRadius: 18, padding: 16 },
  reportIcon: { width: 46, height: 46, borderRadius: 13, backgroundColor: '#E7F3EC', alignItems: 'center', justifyContent: 'center' },
  reportTitle: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '800', color: DARK },
  status: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: GREEN },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  warning: { flexDirection: 'row', gap: 11, backgroundColor: '#FDECEA', borderRadius: 16, padding: 15 },
  warnText: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 13, lineHeight: 19, color: '#8F1D16' },
  qTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: DARK, marginTop: 6 },
  optional: { fontWeight: '600', color: MUTED, fontSize: 13 },
  choiceRow: { flexDirection: 'row', gap: 12 },
  choice: { flex: 1, backgroundColor: '#fff', borderRadius: 18, padding: 18, gap: 10, borderWidth: 2, borderColor: 'transparent' },
  choiceActive: { borderColor: GREEN },
  choiceText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: DARK },
  map: { height: 210, borderRadius: 18, overflow: 'hidden', backgroundColor: '#E7F3EC' },
  locRow: { flexDirection: 'row', gap: 11, backgroundColor: '#fff', borderRadius: 16, padding: 15, alignItems: 'center' },
  locName: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '800', color: DARK },
  upload: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B9CFC0', borderRadius: 16, padding: 16, backgroundColor: '#fff' },
  photoThumb: { width: 52, height: 52, borderRadius: 10 },
  uploadText: { fontFamily: 'PlusJakartaSans', fontSize: 14, fontWeight: '700', color: DARK },
  textarea: { backgroundColor: '#fff', borderRadius: 16, padding: 16, minHeight: 96, fontFamily: 'PlusJakartaSans', fontSize: 14.5, lineHeight: 21, color: DARK, textAlignVertical: 'top' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  tag: { borderWidth: 1.5, borderColor: '#C9D4CB', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, backgroundColor: '#fff' },
  tagOn: { backgroundColor: GREEN, borderColor: GREEN },
  tagText: { fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '700', color: DARK },
  hint: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, textAlign: 'center' },
  note: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, lineHeight: 18, color: MUTED, textAlign: 'center' },
  successIcon: { alignSelf: 'center', width: 84, height: 84, borderRadius: 42, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', marginTop: 26 },
  doneTitle: { fontFamily: 'PlusJakartaSans', fontSize: 24, fontWeight: '800', color: DARK, textAlign: 'center' },
  doneBody: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, lineHeight: 21, color: '#3D4A42', textAlign: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 20, gap: 4 },
  cardTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: DARK },
  idChip: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800', color: GREEN, backgroundColor: '#E7F3EC', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, overflow: 'hidden' },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: MUTED, marginTop: 12 },
  value: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: DARK },
  aiBox: { marginTop: 8, backgroundColor: '#F4F3ED', borderRadius: 14, padding: 12, gap: 7 },
  aiTitle: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: MUTED },
  aiNote: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, lineHeight: 16, color: MUTED },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scoreLabel: { width: 36, fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: DARK },
  scoreTrack: { flex: 1, height: 7, borderRadius: 4, backgroundColor: '#E3E6DF', overflow: 'hidden' },
  scoreFill: { height: 7, borderRadius: 4 },
  scoreVal: { width: 52, textAlign: 'right', fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800', color: DARK },
});
