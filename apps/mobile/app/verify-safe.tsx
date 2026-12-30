// Verifikasi titik aman khusus tim AlertForest.
// Kandidat dari laporan warga dan OpenStreetMap masuk belum terverifikasi;
// tim memeriksa nama, lokasi di peta, dan fasilitasnya, lalu mengesahkan
// atau menolak. Hanya yang disahkan yang jadi tujuan rute warga.
// Kunci tim hanya hidup di memori layar ini, tidak disimpan permanen.
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F } from '../src/elegan';
import InteractiveMap from '../src/InteractiveMap';

const FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1/verify-safe-points';

type Candidate = {
  id: number;
  name: string;
  lat: number;
  lon: number;
  facilities: string[] | null;
  created_at: string | null;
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

  const load = async (key: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(FN, { headers: { 'x-team-key': key } });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) throw new Error('Kunci tim salah. Periksa lagi, lalu coba.');
      if (!res.ok) throw new Error(data.error ?? 'Server bermasalah. Coba lagi nanti.');
      setCandidates(Array.isArray(data.candidates) ? data.candidates : []);
      setUnlocked(true);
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

  const selected = candidates?.find((c) => c.id === selectedId) ?? candidates?.[0] ?? null;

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
              <Text style={s.count}>{candidates.length} kandidat menunggu pemeriksaan</Text>
              {selected ? (
                <View style={s.mapWrap}>
                  <InteractiveMap
                    center={{ lat: selected.lat, lon: selected.lon }}
                    zoom={14}
                    markers={candidates.map((c) => ({
                      id: String(c.id), lat: c.lat, lon: c.lon,
                      kind: 'safe' as const, label: c.id === selected.id ? c.name : undefined,
                    }))}
                    onMarkerPress={(id) => setSelectedId(Number(id))}
                    style={s.map}
                  />
                </View>
              ) : null}
              {candidates.map((c) => (
                <Pressable key={c.id} onPress={() => setSelectedId(c.id)}
                  style={[s.card, c.id === selected?.id && s.cardSelected]}>
                  <Text style={s.h2}>{c.name}</Text>
                  <Text style={s.small}>{c.lat.toFixed(5)}, {c.lon.toFixed(5)}</Text>
                  <Text style={s.small}>
                    {c.facilities && c.facilities.length
                      ? `Fasilitas: ${c.facilities.join(', ')}`
                      : 'Fasilitas belum tercatat. Periksa sebelum mengesahkan.'}
                  </Text>
                  <View style={s.row}>
                    <Pressable accessibilityRole="button" disabled={busyId != null}
                      onPress={() => decide(c, 'approve')}
                      style={[s.approveBtn, busyId != null && s.btnDisabled]}>
                      {busyId === c.id
                        ? <ActivityIndicator color="#fff" />
                        : <><Feather name="shield" size={16} color="#fff" /><Text style={s.primaryBtnText}>Sahkan</Text></>}
                    </Pressable>
                    <Pressable accessibilityRole="button" disabled={busyId != null}
                      onPress={() => decide(c, 'reject')}
                      style={[s.rejectBtn, busyId != null && s.btnDisabled]}>
                      <Feather name="x" size={16} color="#B42318" />
                      <Text style={s.rejectBtnText}>Tolak</Text>
                    </Pressable>
                  </View>
                </Pressable>
              ))}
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
});
