// Verifikasi titik aman khusus tim AlertForest.
// Kandidat dari laporan warga dan OpenStreetMap masuk belum terverifikasi;
// tim memeriksa nama, lokasi di peta, dan fasilitasnya, lalu mengesahkan
// atau menolak. Hanya yang disahkan yang jadi tujuan rute warga.
// Kunci tim hanya hidup di memori layar ini, tidak disimpan permanen.
//
// AI Moderation Bagian 1+2 (dihitung di layar dari data asli aplikasi,
// pola sama seperti ui-resmi/critical.tsx dan report-safe):
// 1) Kandidat terpilih menampilkan vonis api/asap: jarak api terdekat
//    (fetchHotspots, FIRMS), indeks asap area (fetchSmokeSpread), vonis
//    hijau/kuning/merah, dan peringatan keras + konfirmasi dua langkah
//    pada tombol Sahkan bila api <5 km. Tim tetap yang memutuskan.
// 2) Antrean diurutkan relevansi kejadian: skor prioritas dari
//    kedekatan api aktif, indeks asap, dan kelengkapan fasilitas,
//    dengan label alasan yang terbaca. Bila data api/asap gagal dimuat,
//    layar menyatakan itu apa adanya dan urutan kembali bawaan.
// Kandidat usulan AI ditandai label 'Usulan AI' di facilities (alasan
// usulannya, bila ada, disimpan sebagai entri 'Alasan AI: ...' atau
// sejenisnya di facilities yang sama): kartunya menampilkan chip
// "Usulan AI" + alasan itu supaya tim tahu asal kandidatnya. Label
// ini hanya penanda asal, tidak mengubah vonis/prioritas/keputusan.
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F } from '../src/elegan';
import InteractiveMap from '../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../src/location';
import { fetchHotspots, type Hotspot } from '../src/hotspots';
import { fetchSmokeSpread } from '../src/smoke';

const FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1/verify-safe-points';

type Candidate = {
  id: number;
  name: string;
  lat: number;
  lon: number;
  facilities: string[] | null;
  created_at: string | null;
};

// Hasil moderasi per kandidat, seluruhnya dari data asli di atas.
type Hazard = {
  nearestKm: number | null; // null = tidak ada api terdeteksi di radius pantau
  smokeIndex: number | null; // null = data asap area ini belum tersedia
  score: number; // skor prioritas 0-100
  reason: string; // label alasan mendesak, terbaca tim
  urgency: 'Mendesak' | 'Prioritas' | 'Rutin';
  level: 'merah' | 'kuning' | 'hijau';
};

const kmFmt = (n: number) => n.toFixed(1).replace('.', ',');

// Pisahkan penanda usulan AI dari daftar fasilitas untuk ditampilkan:
// entri yang mengandung label 'Usulan AI' menandai asal kandidat, dan
// alasan usulannya dibaca dari entri 'Alasan AI: ...', 'Alasan usulan
// AI: ...', 'Alasan: ...', atau teks sesudah 'Usulan AI: ...' bila
// tersimpan di facilities. Entri meta itu tidak ditampilkan sebagai
// fasilitas. Kandidat tanpa label dikembalikan apa adanya.
function aiProposal(c: Candidate): { isAi: boolean; reason: string | null; facilities: string[] } {
  const entries = (c.facilities ?? []).map((f) => f?.trim()).filter(Boolean) as string[];
  const isAi = entries.some((f) => f.toLowerCase().includes('usulan ai'));
  if (!isAi) return { isAi, reason: null, facilities: entries };
  let reason: string | null = null;
  const facilities: string[] = [];
  for (const f of entries) {
    const labelReason = f.match(/^usulan ai\s*[:\-—]\s*(.+)$/i);
    const reasonEntry = f.match(/^alasan(?: usulan)?(?: ai)?\s*[:\-—]\s*(.+)$/i);
    if (labelReason) { if (!reason) reason = labelReason[1].trim(); continue; }
    if (reasonEntry) { if (!reason) reason = reasonEntry[1].trim(); continue; }
    if (f.toLowerCase().includes('usulan ai')) continue; // label murni / penanda sumber
    facilities.push(f);
  }
  return { isAi, reason: reason || null, facilities };
}

function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2
    + Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Ambang vonis mengikuti tangga yang sudah dipakai aplikasi:
// api <5 km peringatan keras, <10 km siaga (report-safe/critical);
// indeks asap >=70 bahaya, >=40 waspada (prediksi/peta).
function hazardFor(c: Candidate, fires: Hotspot[], smokeIndex: number | null): Hazard {
  const nearestKm = fires.length
    ? Math.min(...fires.map((f) => haversineKm(c.lat, c.lon, f.lat, f.lon)))
    : null;
  const facCount = c.facilities?.filter(Boolean).length ?? 0;
  // Skor prioritas relevansi kejadian (bukan skor kelayakan, dan
  // BUKAN dari lokasi admin): kedekatan kandidat ke api aktif
  // 0-50 (meluruh eksponensial, api 5 km jauh lebih mendesak
  // daripada 25 km), asap 0-30, fasilitas lengkap 0-20.
  const firePts = nearestKm == null ? 0 : 50 * Math.exp(-nearestKm / 15);
  const smokePts = smokeIndex == null ? 0 : (30 * smokeIndex) / 100;
  const facPts = (20 * Math.min(facCount, 6)) / 6;
  const score = Math.round(firePts + smokePts + facPts);

  const parts: string[] = [];
  if (nearestKm != null && nearestKm < 5) parts.push(`Api sangat dekat (${kmFmt(nearestKm)} km)`);
  else if (nearestKm != null && nearestKm < 10) parts.push(`Api dekat (${kmFmt(nearestKm)} km)`);
  else if (nearestKm != null && nearestKm < 25) parts.push(`Api ${kmFmt(nearestKm)} km dari sini`);
  if (smokeIndex != null && smokeIndex >= 70) parts.push(`Asap tinggi (${smokeIndex}/100)`);
  else if (smokeIndex != null && smokeIndex >= 40) parts.push(`Asap sedang (${smokeIndex}/100)`);
  if (facCount >= 4) parts.push(`Fasilitas lengkap (${facCount})`);
  else if (facCount === 0) parts.push('Fasilitas belum tercatat');

  const level: Hazard['level'] =
    (nearestKm != null && nearestKm < 5) || (smokeIndex != null && smokeIndex >= 70)
      ? 'merah'
      : (nearestKm != null && nearestKm < 10) || (smokeIndex != null && smokeIndex >= 40)
        ? 'kuning'
        : 'hijau';

  return {
    nearestKm,
    smokeIndex,
    score,
    reason: parts.length ? parts.join(' · ') : 'Tidak ada api atau asap menonjol di sekitarnya',
    urgency: score >= 55 ? 'Mendesak' : score >= 30 ? 'Prioritas' : 'Rutin',
    level,
  };
}

const VERDICT = {
  merah: {
    title: 'Merah — berbahaya',
    color: C.red, bg: C.redBg, icon: 'alert-triangle' as const,
    guide: 'Tempat ini sedang terancam api dan/atau asap berat. Sahkan hanya bila tim yakin tempatnya benar-benar aman; warga akan diarahkan ke sini.',
  },
  kuning: {
    title: 'Kuning — waspada',
    color: '#8A5A00', bg: C.amberBg, icon: 'alert-triangle' as const,
    guide: 'Api atau asap sudah terasa di sekitar tempat ini. Periksa arah angin dan perkembangan api sebelum mengesahkan.',
  },
  hijau: {
    title: 'Hijau — relatif aman',
    color: C.green, bg: C.mint, icon: 'shield' as const,
    guide: 'Tidak ada api dekat dan asap rendah saat ini. Tetap periksa nama, lokasi, dan fasilitasnya sebelum mengesahkan.',
  },
};

export default function VerifySafe() {
  const [teamKey, setTeamKey] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  // Moderasi api/asap: fires untuk penanda peta, hazardById untuk
  // vonis + skor prioritas tiap kandidat.
  const [savedPlace] = useState<UserPlace | null>(() => loadSavedPlace());
  const [place, setPlace] = useState<UserPlace>(() => savedPlace ?? FALLBACK_PLACE);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsNote, setGpsNote] = useState('');
  const [radiusKm, setRadiusKm] = useState<number | null>(5);
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkIds, setBulkIds] = useState<number[]>([]);
  const [bulkConfirm, setBulkConfirm] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkReport, setBulkReport] = useState<string[]>([]);
  const [fires, setFires] = useState<Hotspot[]>([]);
  const [hazardById, setHazardById] = useState<Record<number, Hazard> | null>(null);
  const [hazardState, setHazardState] = useState<'idle' | 'loading' | 'ok' | 'partial' | 'error'>('idle');
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const hazardToken = useRef(0);
  const smokeCache = useRef(new Map<string, number>());

  const select = (id: number) => { setSelectedId(id); setConfirmId(null); };

  // GPS hanya atas ketukan tombol admin. Lokasi tersimpan/manual
  // adalah bawaan dan tidak ditimpa otomatis; tombol ini pilihan
  // eksplisit admin untuk menyaring dari posisi fisiknya sekarang.
  const useGps = async () => {
    if (gpsBusy) return;
    setGpsBusy(true);
    setGpsNote('');
    try {
      const Location = await import('expo-location');
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setGpsNote('Izin lokasi belum diberikan. Saringan tetap memakai lokasi tersimpan/manual.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setPlace({ ...place, lat: loc.coords.latitude, lon: loc.coords.longitude, name: 'Lokasi GPS admin' });
      setGpsNote('Saringan memakai lokasi GPS admin saat ini.');
    } catch {
      setGpsNote('GPS belum tersedia di perangkat ini. Saringan tetap memakai lokasi tersimpan/manual.');
    } finally {
      setGpsBusy(false);
    }
  };

  const useSavedPlace = () => {
    setPlace(savedPlace ?? FALLBACK_PLACE);
    setGpsNote(savedPlace ? 'Saringan kembali memakai lokasi tersimpan/manual.' : 'Belum ada lokasi tersimpan, memakai lokasi cadangan.');
  };

  const toggleBulk = (c: Candidate) => {
    const hz = hazardById?.[c.id];
    if (!hz || hz.level === 'merah') return;
    setBulkConfirm(false);
    setBulkIds((prev) => prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]);
  };

  const approveBulk = async () => {
    if (bulkBusy || !bulkIds.length) return;
    const chosen = (candidates ?? []).filter((c) => bulkIds.includes(c.id)
      && hazardById?.[c.id] && hazardById[c.id].level !== 'merah');
    setBulkBusy(true);
    setError('');
    const report: string[] = [];
    for (const c of chosen) {
      try {
        const res = await fetch(FN, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-team-key': teamKey },
          body: JSON.stringify({ id: c.id, action: 'approve' }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? 'server menolak');
        report.push(`Berhasil: ${c.name} disahkan.`);
      } catch (e: any) {
        report.push(`Gagal: ${c.name} — ${e?.message ?? 'tidak bisa terhubung'}.`);
      }
    }
    setBulkReport(report);
    setBulkIds([]);
    setBulkConfirm(false);
    setBulkMode(false);
    setBulkBusy(false);
    await load(teamKey.trim());
  };

  // Muat data api/asap asli lalu hitung vonis + prioritas di layar.
  // Api: satu panggilan fetchHotspots dari titik tengah kandidat
  // dengan radius menjangkau kandidat terjauh + 50 km (maks 200 km,
  // batas endpoint); jarak tiap kandidat ke api terdekat dihitung
  // haversine dari koordinat titik api, bukan distanceKm titik tengah.
  // Asap: fetchSmokeSpread per sel area 0,1 derajat (sekitar 11 km,
  // sekelas resolusi data CAMS) supaya 100+ kandidat tidak membanjiri
  // ML service; kandidat dalam satu sel berbagi indeks asap areanya.
  // Kegagalan total api atau asap: hazardState 'error', antrean
  // kembali urutan bawaan dan vonis tidak ditampilkan.
  const loadHazard = async (list: Candidate[]) => {
    if (!list.length) { setHazardById(null); setFires([]); setHazardState('idle'); return; }
    const token = ++hazardToken.current;
    setHazardState('loading');
    setHazardById(null);
    const centroid = {
      lat: list.reduce((a, c) => a + c.lat, 0) / list.length,
      lon: list.reduce((a, c) => a + c.lon, 0) / list.length,
    };
    const spreadKm = Math.max(...list.map((c) => haversineKm(centroid.lat, centroid.lon, c.lat, c.lon)));
    const radiusKm = Math.min(200, Math.max(50, Math.ceil(spreadKm + 50)));

    let fireList: Hotspot[] = [];
    let fireFailed = false;
    try {
      fireList = await fetchHotspots({ ...place, lat: centroid.lat, lon: centroid.lon }, radiusKm);
    } catch {
      fireFailed = true;
    }

    const cells = new Map<string, { lat: number; lon: number }>();
    for (const c of list) {
      const lat = Math.round(c.lat * 10) / 10;
      const lon = Math.round(c.lon * 10) / 10;
      cells.set(`${lat},${lon}`, { lat, lon });
    }
    const smokeByCell = new Map<string, number | null>();
    const cellEntries = [...cells.entries()];
    for (let i = 0; i < cellEntries.length; i += 4) {
      await Promise.all(cellEntries.slice(i, i + 4).map(async ([key, cell]) => {
        const cached = smokeCache.current.get(key);
        if (cached != null) { smokeByCell.set(key, cached); return; }
        try {
          const r = await fetchSmokeSpread({ ...place, lat: cell.lat, lon: cell.lon });
          const v = r?.smokeIndex ?? null;
          if (v != null) smokeCache.current.set(key, v);
          smokeByCell.set(key, v);
        } catch {
          smokeByCell.set(key, null);
        }
      }));
      if (token !== hazardToken.current) return;
    }
    if (token !== hazardToken.current) return;

    const smokeValues = [...smokeByCell.values()];
    const smokeAllFailed = smokeValues.length > 0 && smokeValues.every((v) => v == null);
    if (fireFailed || smokeAllFailed) {
      setFires([]);
      setHazardById(null);
      setHazardState('error');
      return;
    }
    const map: Record<number, Hazard> = {};
    for (const c of list) {
      const key = `${Math.round(c.lat * 10) / 10},${Math.round(c.lon * 10) / 10}`;
      map[c.id] = hazardFor(c, fireList, smokeByCell.get(key) ?? null);
    }
    setFires(fireList);
    setHazardById(map);
    setHazardState(smokeValues.some((v) => v == null) ? 'partial' : 'ok');
  };

  const load = async (key: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(FN, { headers: { 'x-team-key': key } });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) throw new Error('Kunci tim salah. Periksa lagi, lalu coba.');
      if (!res.ok) throw new Error(data.error ?? 'Server bermasalah. Coba lagi nanti.');
      const list: Candidate[] = Array.isArray(data.candidates) ? data.candidates : [];
      setCandidates(list);
      setUnlocked(true);
      void loadHazard(list);
    } catch (e: any) {
      setError(e?.message ?? 'Tidak bisa terhubung. Periksa koneksi, lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const decide = async (c: Candidate, action: 'approve' | 'reject') => {
    if (busyId != null) return;
    setBusyId(c.id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(FN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-team-key': teamKey },
        body: JSON.stringify({ id: c.id, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Gagal memproses. Coba lagi.');
      setConfirmId(null);
      setCandidates((prev) => (prev ?? []).filter((x) => x.id !== c.id));
      setNotice(action === 'approve'
        ? `${c.name} disahkan. Sekarang bisa jadi tujuan rute warga.`
        : `${c.name} ditolak dan dihapus dari kandidat.`);
    } catch (e: any) {
      setError(e?.message ?? 'Tidak bisa terhubung. Periksa koneksi, lalu coba lagi.');
    } finally {
      setBusyId(null);
    }
  };

  // Antrean prioritas: skor relevansi tertinggi di atas. Tanpa data
  // api/asap yang berhasil dimuat, urutan bawaan server dipertahankan.
  const orderedAll = useMemo(() => {
    if (!candidates) return [];
    if (!hazardById || (hazardState !== 'ok' && hazardState !== 'partial')) return candidates;
    return [...candidates].sort((a, b) => (hazardById[b.id]?.score ?? 0) - (hazardById[a.id]?.score ?? 0));
  }, [candidates, hazardById, hazardState]);
  const distanceById = useMemo(() => {
    const map: Record<number, number> = {};
    for (const c of candidates ?? []) map[c.id] = haversineKm(place.lat, place.lon, c.lat, c.lon);
    return map;
  }, [candidates, place.lat, place.lon]);
  const ordered = useMemo(() => radiusKm == null
    ? orderedAll
    : orderedAll.filter((c) => (distanceById[c.id] ?? Infinity) <= radiusKm),
  [orderedAll, radiusKm, distanceById]);
  const bulkChosen = ordered.filter((c) => bulkIds.includes(c.id));
  const selected = ordered.find((c) => c.id === selectedId) ?? ordered[0] ?? null;
  const selectedHazard = selected ? hazardById?.[selected.id] ?? null : null;
  const verdict = selectedHazard ? VERDICT[selectedHazard.level] : null;
  // Penanda api di peta: 30 titik terdekat dari kandidat terpilih.
  const mapFires = selected
    ? [...fires]
      .sort((a, b) => haversineKm(selected.lat, selected.lon, a.lat, a.lon)
        - haversineKm(selected.lat, selected.lon, b.lat, b.lon))
      .slice(0, 30)
    : [];

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <LinearGradient colors={['#064E3B', '#15803D', '#BFE3CD', '#F6F3EA'] as any}
        locations={[0, 0.55, 0.85, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={s.hero}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={() => router.back()} style={s.back}>
          <Feather name="arrow-left" size={20} color={C.green} />
        </Pressable>
        <Text style={s.headline}>Verifikasi titik aman</Text>
        <Text style={s.sub}>Khusus tim AlertForest. Periksa kandidat, lalu sahkan yang layak jadi tujuan rute warga.</Text>
      </LinearGradient>

      {!unlocked ? (
        <View style={s.card}>
          <Text style={s.h2}>Masukkan kunci tim</Text>
          <Text style={s.small}>Kunci hanya dipakai selama layar ini terbuka, tidak disimpan di HP.</Text>
          <TextInput
            value={teamKey}
            onChangeText={setTeamKey}
            placeholder="Kunci tim"
            placeholderTextColor={C.muted}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            style={s.input}
          />
          {error ? <Text style={s.error}>{error}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={!teamKey.trim() || loading}
            onPress={() => load(teamKey.trim())}
            style={[s.primaryBtn, (!teamKey.trim() || loading) && s.btnDisabled]}>
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.primaryBtnText}>Buka daftar kandidat</Text>}
          </Pressable>
        </View>
      ) : (
        <>
          {notice ? <View style={s.notice}><Feather name="check-circle" size={18} color={C.green} /><Text style={s.noticeText}>{notice}</Text></View> : null}
          {error ? <Text style={[s.error, s.pad]}>{error}</Text> : null}

          {candidates === null || loading ? (
            <View style={s.center}><ActivityIndicator color={C.green} /><Text style={s.small}>Memuat kandidat…</Text></View>
          ) : candidates.length === 0 ? (
            <View style={s.card}>
              <Text style={s.h2}>Tidak ada kandidat menunggu</Text>
              <Text style={s.small}>Semua titik aman sudah diperiksa. Kandidat baru dari laporan warga akan muncul di sini.</Text>
              <Pressable accessibilityRole="button" onPress={() => load(teamKey.trim())} style={s.secondaryBtn}>
                <Text style={s.secondaryBtnText}>Periksa lagi</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={s.count}>{ordered.length} dari {candidates.length} kandidat menunggu pemeriksaan</Text>
              <View style={s.filterCard}>
                <Text style={s.filterTitle}>Wilayah periksa saya (admin)</Text>
                <Text style={s.small}>Prioritas antrean dari kedekatan ke api aktif, bukan lokasi admin. Saringan ini hanya alat bantu memeriksa wilayah sendiri. Acuan: {place.name} ({place.lat.toFixed(5)}, {place.lon.toFixed(5)}).</Text>
                <View style={s.filterRow}>
                  {([3, 5, 10, null] as (number | null)[]).map((r) => (
                    <Pressable key={String(r)} accessibilityRole="button"
                      accessibilityLabel={r == null ? 'Semua wilayah' : `Radius ${r} kilometer`}
                      onPress={() => { setRadiusKm(r); setBulkIds([]); setBulkConfirm(false); }}
                      style={[s.filterChip, radiusKm === r && s.filterChipActive]}>
                      <Text style={[s.filterChipText, radiusKm === r && s.filterChipTextActive]}>{r == null ? 'Semua wilayah' : `${r} km`}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={s.filterRow}>
                  <Pressable accessibilityRole="button" disabled={gpsBusy} onPress={useGps}
                    style={[s.secondaryBtn, s.filterBtn, gpsBusy && s.btnDisabled]}>
                    {gpsBusy ? <ActivityIndicator color={C.green} /> : <Text style={s.secondaryBtnText}>Pakai GPS saya</Text>}
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={useSavedPlace} style={[s.secondaryBtn, s.filterBtn]}>
                    <Text style={s.secondaryBtnText}>Lokasi tersimpan</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button"
                    onPress={() => { setBulkMode((v) => !v); setBulkIds([]); setBulkConfirm(false); }}
                    style={[s.secondaryBtn, s.filterBtn, bulkMode && s.filterChipActive]}>
                    <Text style={[s.secondaryBtnText, bulkMode && s.filterChipTextActive]}>{bulkMode ? 'Keluar mode pilih' : 'Pilih beberapa'}</Text>
                  </Pressable>
                </View>
                {gpsNote ? <Text style={s.small}>{gpsNote}</Text> : null}
                {bulkMode ? (
                  <Text style={s.small}>Mode pilih massal: hanya vonis Hijau/Kuning yang bisa dipilih. Vonis Merah harus diputuskan satu per satu karena api/asapnya berbahaya.</Text>
                ) : null}
              </View>
              {bulkReport.length ? (
                <View style={s.notice}>
                  <Feather name="check-circle" size={18} color={C.green} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={s.noticeText}>Laporan pengesahan massal:</Text>
                    {bulkReport.map((line) => <Text key={line} style={s.noticeText}>{line}</Text>)}
                  </View>
                </View>
              ) : null}
              {bulkMode && bulkChosen.length ? (
                <View style={s.bulkCard}>
                  <Text style={s.h2}>{bulkChosen.length} kandidat dipilih untuk disahkan</Text>
                  {bulkChosen.map((c) => (
                    <Text key={c.id} style={s.small}>• {c.name} — vonis {hazardById?.[c.id]?.level}, {kmFmt(distanceById[c.id] ?? 0)} km dari admin</Text>
                  ))}
                  {bulkConfirm ? (
                    <>
                      <Text style={s.verdictFact}>Sahkan {bulkChosen.length} kandidat ini sekarang? Semuanya akan bisa jadi tujuan rute warga.</Text>
                      <View style={s.row}>
                        <Pressable accessibilityRole="button" disabled={bulkBusy} onPress={approveBulk}
                          style={[s.approveBtn, bulkBusy && s.btnDisabled]}>
                          {bulkBusy ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryBtnText}>Ya, sahkan semua</Text>}
                        </Pressable>
                        <Pressable accessibilityRole="button" disabled={bulkBusy} onPress={() => setBulkConfirm(false)}
                          style={[s.rejectBtn, bulkBusy && s.btnDisabled]}>
                          <Text style={s.rejectBtnText}>Batal</Text>
                        </Pressable>
                      </View>
                    </>
                  ) : (
                    <Pressable accessibilityRole="button" onPress={() => setBulkConfirm(true)} style={s.primaryBtn}>
                      <Text style={s.primaryBtnText}>Periksa ringkasan dan sahkan</Text>
                    </Pressable>
                  )}
                </View>
              ) : null}
              {ordered.length === 0 ? (
                <View style={s.card}>
                  <Text style={s.h2}>Tidak ada kandidat dalam radius ini</Text>
                  <Text style={s.small}>Perbesar radius atau pilih Semua wilayah untuk melihat kandidat lain.</Text>
                </View>
              ) : null}
              {hazardState === 'loading' ? (
                <View style={s.hazardNote}>
                  <ActivityIndicator color={C.green} />
                  <Text style={s.hazardNoteText}>Memeriksa api dan asap di sekitar kandidat untuk menyusun prioritas…</Text>
                </View>
              ) : hazardState === 'error' ? (
                <View style={[s.hazardNote, { backgroundColor: C.amberBg }]}>
                  <Feather name="alert-triangle" size={17} color="#8A5A00" />
                  <Text style={s.hazardNoteText}>
                    Data api/asap gagal dimuat, jadi vonis dan prioritas tidak tersedia dan antrean memakai urutan bawaan. Periksa keadaan api/asap secara manual sebelum mengesahkan.
                  </Text>
                </View>
              ) : hazardState === 'partial' ? (
                <View style={[s.hazardNote, { backgroundColor: C.amberBg }]}>
                  <Feather name="alert-triangle" size={17} color="#8A5A00" />
                  <Text style={s.hazardNoteText}>
                    Sebagian data asap belum tersedia. Prioritas dihitung dari data api, fasilitas, dan asap area yang berhasil dimuat.
                  </Text>
                </View>
              ) : hazardState === 'ok' ? (
                <Text style={[s.small, s.pad]}>
                  Diurutkan dari yang paling relevan dengan kejadian: api aktif terdekat, indeks asap tertinggi, dan fasilitas terlengkap lebih dulu diperiksa.
                </Text>
              ) : null}
              {selected ? (
                <View style={s.mapWrap}>
                  <InteractiveMap
                    center={{ lat: selected.lat, lon: selected.lon }}
                    zoom={14}
                    markers={[
                      ...ordered.map((c) => ({
                        id: String(c.id), lat: c.lat, lon: c.lon,
                        kind: 'safe' as const, label: c.id === selected.id ? c.name : undefined,
                      })),
                      // Label api hanya kekuatan apinya: f.label memuat
                      // jarak dari titik tengah pencarian, bukan dari
                      // kandidat, jadi tidak ditampilkan di sini.
                      ...mapFires.map((f) => ({
                        id: `fire-${f.id}`, lat: f.lat, lon: f.lon,
                        kind: 'fire' as const,
                        label: `${(f.frpMw ?? 0).toFixed(1).replace('.', ',')} MW`,
                      })),
                    ]}
                    onMarkerPress={(id) => { if (!id.startsWith('fire-')) select(Number(id)); }}
                    style={s.map}
                  />
                </View>
              ) : null}
              {selected && selectedHazard && verdict ? (
                <View style={[s.verdict, { backgroundColor: verdict.bg }]}>
                  <View style={s.verdictHead}>
                    <Feather name={verdict.icon} size={19} color={verdict.color} />
                    <Text style={[s.verdictTitle, { color: verdict.color }]}>
                      Vonis api/asap {selected.name}: {verdict.title}
                    </Text>
                  </View>
                  <Text style={s.verdictFact}>
                    {selectedHazard.nearestKm != null
                      ? `Api terdekat ${kmFmt(selectedHazard.nearestKm)} km dari kandidat ini.`
                      : 'Tidak ada api terdeteksi satelit di sekitar kandidat ini.'}
                    {' '}
                    {selectedHazard.smokeIndex != null
                      ? `Indeks asap area sekitar ${selectedHazard.smokeIndex}/100.`
                      : 'Indeks asap area ini belum tersedia, vonis hanya dari data api.'}
                  </Text>
                  <Text style={s.verdictFact}>{verdict.guide}</Text>
                  <Text style={s.verdictNote}>
                    Data api satelit FIRMS bersifat near-realtime dan bisa terlambat sekitar 3 jam dari kejadian; indeks asap mewakili area sekitar kandidat, bukan titik persisnya. Vonis ini alat bantu, keputusan tetap di tim.
                  </Text>
                </View>
              ) : null}
              {ordered.map((c, idx) => {
                const hz = hazardById?.[c.id] ?? null;
                const ai = aiProposal(c);
                const danger = hz != null && hz.nearestKm != null && hz.nearestKm < 5;
                return (
                <Pressable key={c.id} onPress={() => select(c.id)}
                  style={[s.card, c.id === selected?.id && s.cardSelected]}>
                  {hz || ai.isAi ? (
                    <View style={s.chipRow}>
                      {hz ? (
                        <>
                          <View style={[s.chip, hz.urgency === 'Mendesak' ? s.chipRed : hz.urgency === 'Prioritas' ? s.chipAmber : s.chipMint]}>
                            <Text style={[s.chipText, { color: hz.urgency === 'Mendesak' ? C.red : hz.urgency === 'Prioritas' ? '#8A5A00' : C.green }]}>
                              #{idx + 1} {hz.urgency} · skor {hz.score}
                            </Text>
                          </View>
                          <Text style={[s.chipReason, { color: VERDICT[hz.level].color }]}>
                            {hz.nearestKm != null ? `Api ${kmFmt(hz.nearestKm)} km` : 'Tanpa api terdeteksi'}
                            {hz.smokeIndex != null ? ` · asap ${hz.smokeIndex}/100` : ' · asap belum tersedia'}
                          </Text>
                        </>
                      ) : null}
                      {ai.isAi ? (
                        <View style={[s.chip, s.chipAi]}>
                          <Feather name="cpu" size={12} color="#fff" />
                          <Text style={[s.chipText, { color: '#fff' }]}>Usulan AI</Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                  <Text style={s.h2}>{c.name}</Text>
                  <Text style={s.small}>{kmFmt(distanceById[c.id] ?? 0)} km dari lokasi admin ({place.name})</Text>
                  {ai.isAi && ai.reason ? (
                    <View style={s.aiReason}>
                      <Feather name="cpu" size={15} color={C.green} />
                      <Text style={s.aiReasonText}>Alasan usulan AI: {ai.reason}</Text>
                    </View>
                  ) : null}
                  {bulkMode ? (
                    hz && hz.level !== 'merah' ? (
                      <Pressable accessibilityRole="checkbox"
                        accessibilityState={{ checked: bulkIds.includes(c.id) }}
                        accessibilityLabel={`Pilih ${c.name} untuk pengesahan massal`}
                        onPress={() => toggleBulk(c)} style={s.bulkToggle}>
                        <Feather name={bulkIds.includes(c.id) ? 'check-square' : 'square'} size={20} color={C.green} />
                        <Text style={s.bulkToggleText}>{bulkIds.includes(c.id) ? 'Dipilih untuk disahkan massal' : 'Pilih untuk disahkan massal'}</Text>
                      </Pressable>
                    ) : (
                      <View style={s.bulkToggle}>
                        <Feather name="x-square" size={20} color={C.red} />
                        <Text style={[s.bulkToggleText, { color: C.red }]}>
                          {hz ? 'Vonis Merah: tidak bisa massal, putuskan satu per satu.' : 'Vonis belum tersedia: tidak bisa dipilih massal.'}
                        </Text>
                      </View>
                    )
                  ) : null}
                  {hz ? <Text style={s.small}>{hz.reason}</Text> : null}
                  <Text style={s.small}>{c.lat.toFixed(5)}, {c.lon.toFixed(5)}</Text>
                  <Text style={s.small}>
                    {ai.facilities.length
                      ? `Fasilitas: ${ai.facilities.join(', ')}`
                      : 'Fasilitas belum tercatat. Periksa sebelum mengesahkan.'}
                  </Text>
                  {confirmId === c.id && danger ? (
                    <View style={s.confirmBox}>
                      <View style={s.verdictHead}>
                        <Feather name="alert-triangle" size={18} color={C.red} />
                        <Text style={[s.verdictTitle, { color: C.red }]}>Api hanya {hz?.nearestKm != null ? kmFmt(hz.nearestKm) : ''} km dari sini</Text>
                      </View>
                      <Text style={s.verdictFact}>
                        Mengesahkan titik ini berarti warga bisa diarahkan ke tempat yang sedang terancam api. Sahkan hanya bila tim yakin tempat ini benar-benar aman.
                      </Text>
                      <View style={s.row}>
                        <Pressable accessibilityRole="button" accessibilityLabel={`Ya, tetap sahkan ${c.name} meski api dekat`}
                          disabled={busyId != null}
                          onPress={() => decide(c, 'approve')}
                          style={[s.approveBtn, s.approveDanger, busyId != null && s.btnDisabled]}>
                          {busyId === c.id
                            ? <ActivityIndicator color="#fff" />
                            : <Text style={s.primaryBtnText}>Ya, tetap sahkan</Text>}
                        </Pressable>
                        <Pressable accessibilityRole="button" accessibilityLabel="Batal mengesahkan"
                          disabled={busyId != null}
                          onPress={() => setConfirmId(null)}
                          style={[s.rejectBtn, busyId != null && s.btnDisabled]}>
                          <Text style={s.rejectBtnText}>Batal</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <View style={s.row}>
                      <Pressable accessibilityRole="button"
                        accessibilityLabel={danger ? `Sahkan ${c.name}, peringatan api kurang dari 5 kilometer` : `Sahkan ${c.name}`}
                        disabled={busyId != null}
                        onPress={() => (danger ? setConfirmId(c.id) : decide(c, 'approve'))}
                        style={[s.approveBtn, danger && s.approveDanger, busyId != null && s.btnDisabled]}>
                        {busyId === c.id
                          ? <ActivityIndicator color="#fff" />
                          : danger
                            ? <><Feather name="alert-triangle" size={16} color="#fff" /><Text style={s.primaryBtnText}>Sahkan — api &lt;5 km!</Text></>
                            : <><Feather name="shield" size={16} color="#fff" /><Text style={s.primaryBtnText}>Sahkan</Text></>}
                      </Pressable>
                      <Pressable accessibilityRole="button" disabled={busyId != null}
                        onPress={() => decide(c, 'reject')}
                        style={[s.rejectBtn, busyId != null && s.btnDisabled]}>
                        <Feather name="x" size={16} color="#B42318" />
                        <Text style={s.rejectBtnText}>Tolak</Text>
                      </Pressable>
                    </View>
                  )}
                </Pressable>
                );
              })}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F3EA' },
  content: { paddingBottom: 40, gap: 16 },
  hero: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 28, gap: 10 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,.92)', alignItems: 'center', justifyContent: 'center' },
  headline: { fontFamily: F, fontSize: 28, fontWeight: '800', color: '#fff' },
  sub: { fontFamily: F, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,.92)' },
  card: { marginHorizontal: 20, backgroundColor: C.white, borderRadius: 28, borderWidth: 1, borderColor: C.line, padding: 20, gap: 10 },
  cardSelected: { borderColor: C.green, borderWidth: 2 },
  h2: { fontFamily: F, fontSize: 19, fontWeight: '800', color: C.ink },
  small: { fontFamily: F, fontSize: 13, lineHeight: 19, color: C.muted },
  input: { fontFamily: F, fontSize: 16, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#FBFAF6' },
  error: { fontFamily: F, fontSize: 13, lineHeight: 19, color: '#B42318' },
  pad: { marginHorizontal: 20 },
  primaryBtn: { backgroundColor: C.green, borderRadius: 999, paddingVertical: 15, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  primaryBtnText: { fontFamily: F, fontSize: 15, fontWeight: '800', color: '#fff' },
  secondaryBtn: { borderWidth: 1, borderColor: C.green, borderRadius: 999, paddingVertical: 13, alignItems: 'center' },
  secondaryBtnText: { fontFamily: F, fontSize: 15, fontWeight: '800', color: C.green },
  btnDisabled: { opacity: 0.45 },
  notice: { marginHorizontal: 20, flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.mint, borderRadius: 20, padding: 16 },
  noticeText: { fontFamily: F, fontSize: 13, lineHeight: 19, color: C.ink, flex: 1 },
  center: { alignItems: 'center', gap: 10, paddingVertical: 32 },
  count: { fontFamily: F, fontSize: 14, fontWeight: '700', color: C.ink, marginHorizontal: 20 },
  mapWrap: { marginHorizontal: 20, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  map: { height: 260 },
  row: { flexDirection: 'row', gap: 12, marginTop: 4 },
  approveBtn: { flex: 1, backgroundColor: C.green, borderRadius: 999, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  rejectBtn: { flex: 1, borderWidth: 1, borderColor: 'rgba(180,35,24,.4)', borderRadius: 999, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  rejectBtnText: { fontFamily: F, fontSize: 15, fontWeight: '800', color: '#B42318' },
  hazardNote: { marginHorizontal: 20, flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: C.mint, borderRadius: 20, padding: 16 },
  hazardNoteText: { fontFamily: F, fontSize: 13, lineHeight: 19, color: C.ink, flex: 1 },
  verdict: { marginHorizontal: 20, borderRadius: 24, padding: 18, gap: 8 },
  verdictHead: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  verdictTitle: { fontFamily: F, fontSize: 16, lineHeight: 22, fontWeight: '800', flex: 1 },
  verdictFact: { fontFamily: F, fontSize: 14, lineHeight: 20, color: C.ink },
  verdictNote: { fontFamily: F, fontSize: 12, lineHeight: 17, color: C.muted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  chipRed: { backgroundColor: C.redBg },
  chipAmber: { backgroundColor: C.amberBg },
  chipMint: { backgroundColor: C.mint },
  chipAi: { backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', gap: 5 },
  aiReason: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: '#FBFAF6', borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 12 },
  aiReasonText: { fontFamily: F, fontSize: 13, lineHeight: 19, color: C.ink, flex: 1 },
  chipText: { fontFamily: F, fontSize: 12, fontWeight: '800' },
  chipReason: { fontFamily: F, fontSize: 12, fontWeight: '700' },
  confirmBox: { backgroundColor: C.redBg, borderRadius: 20, padding: 16, gap: 9 },
  approveDanger: { backgroundColor: C.red },
  filterCard: { marginHorizontal: 20, backgroundColor: C.white, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 18, gap: 10 },
  filterTitle: { fontFamily: F, fontSize: 16, fontWeight: '800', color: C.ink },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  filterChip: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#FBFAF6' },
  filterChipActive: { backgroundColor: C.green, borderColor: C.green },
  filterChipText: { fontFamily: F, fontSize: 14, fontWeight: '800', color: C.ink },
  filterChipTextActive: { color: '#fff' },
  filterBtn: { flexGrow: 1, paddingHorizontal: 14 },
  bulkCard: { marginHorizontal: 20, backgroundColor: C.mint, borderRadius: 24, padding: 18, gap: 9 },
  bulkToggle: { flexDirection: 'row', gap: 9, alignItems: 'center', paddingVertical: 6 },
  bulkToggleText: { fontFamily: F, fontSize: 13, lineHeight: 19, fontWeight: '700', color: C.green, flex: 1 },
});
