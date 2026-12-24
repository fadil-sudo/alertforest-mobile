import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { GREEN, DARK, MUTED } from '../src/ui';
import InteractiveMap from '../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, refreshPlaceName, type UserPlace } from '../src/location';

const FACILITIES = [
  { name: 'Air bersih', icon: 'droplet' },
  { name: 'Masker', icon: 'wind' },
  { name: 'Ruang tertutup ber-AC', icon: 'home' },
  { name: 'P3K dan obat', icon: 'plus-square' },
  { name: 'Listrik atau genset', icon: 'zap' },
  { name: 'Toilet', icon: 'droplet' },
];
const DISTANCES = ['< 1 km', '1–3 km', '> 3 km'] as const;

export default function ReportSafe() {
  const [step, setStep] = useState<'form' | 'done'>('form');
  const [name, setName] = useState('');
  const [reporter, setReporter] = useState('');
  const [dist, setDist] = useState<(typeof DISTANCES)[number]>('> 3 km');
  const [fac, setFac] = useState<string[]>([]);
  const [photo, setPhoto] = useState(false);
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  const toggle = (f: string) => setFac((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]));
  const valid = name.trim().length > 0 && fac.length > 0;
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [serverId, setServerId] = useState('');
  const submit = async () => {
    setSending(true); setSendError('');
    try {
      const res = await fetch('https://jbreprhampqevtjcnyxg.supabase.co/functions/v1/safe-points', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), lat: place.lat, lon: place.lon, facilities: fac }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'gagal');
      setServerId(`#SP-${data.id}`);
      setStep('done');
    } catch {
      setSendError('Titik aman belum terkirim, periksa koneksimu lalu coba lagi.');
    }
    setSending(false);
  };

  if (step === 'done') {
    return (
      <ScrollView style={st.page} contentContainerStyle={st.content}>
        <View style={st.successIcon}><Feather name="shield" size={34} color="#fff" /></View>
        <Text style={st.doneTitle}>Titik aman terdaftar</Text>
        <Text style={st.doneBody}>Warga di sekitar {place.name} bisa melihat titik ini sebagai tempat berlindung.</Text>
        <View style={st.card}>
          <View style={st.rowBetween}><Text style={st.cardTitle}>Detail titik aman</Text><Text style={st.idChip}>{serverId}</Text></View>
          <Text style={st.label}>Nama tempat</Text><Text style={st.value}>{name}</Text>
          <Text style={st.label}>Wilayah</Text><Text style={st.value}>{place.name}, {place.region}</Text>
          <Text style={st.label}>Jarak dari asap atau api</Text><Text style={[st.value, { color: GREEN }]}>{dist}</Text>
          <Text style={st.label}>Fasilitas</Text>
          <View style={st.facRow}>
            {fac.map((f) => <View key={f} style={st.facChip}><Text style={st.facChipText}>{f}</Text></View>)}
          </View>
        </View>
        <Pressable style={st.primaryBtn} onPress={() => router.push('/(tabs)/home' as any)}><Text style={st.primaryText}>Kembali ke Beranda</Text></Pressable>
        <Pressable style={st.ghostBtn} onPress={() => setStep('form')}><Text style={st.ghostText}>Daftarkan titik lain</Text></Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.header}>
        <Pressable style={st.back} onPress={() => router.back()}><Feather name="chevron-left" size={20} color={DARK} /></Pressable>
        <Text style={st.headerTitle}>Daftarkan titik aman</Text><View style={{ width: 40 }} />
      </View>
      <Text style={st.body}>Tahu tempat yang aman dari asap di sekitar {place.name}? Daftarkan. Warga lain bisa memakainya untuk berlindung.</Text>

      <Text style={st.qTitle}>Nama tempat</Text>
      <TextInput style={st.input} value={name} onChangeText={setName}
        placeholder="Contoh: Balai Warga RW 04" placeholderTextColor={MUTED} />

      <Text style={st.qTitle}>Lokasi</Text>
      <View style={st.map}>
        <InteractiveMap center={{ lat: place.lat, lon: place.lon }} zoom={13} mode="2d"
          userLocation={{ lat: place.lat, lon: place.lon }} markers={[]}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      </View>
      <View style={st.locRow}>
        <Feather name="map-pin" size={17} color={GREEN} />
        <View style={{ flex: 1 }}>
          <Text style={st.locName}>{place.name}, {place.region}</Text>
          <Text style={st.small}>Titik mengikuti GPS perangkatmu.</Text>
        </View>
      </View>

      <Text style={st.qTitle}>Jarak dari asap atau api</Text>
      <View style={st.chipRow}>
        {DISTANCES.map((d) => (
          <Pressable key={d} style={[st.chip, dist === d && st.chipOn]} onPress={() => setDist(d)}>
            <Text style={[st.chipText, dist === d && { color: '#fff' }]}>{d}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={st.small}>
        {dist === '> 3 km' ? 'Jarak ini yang paling aman untuk berlindung.'
          : dist === '1–3 km' ? 'Masih perlu waspada. Pantau arah asap.'
          : 'Sangat dekat dengan api. Daftarkan hanya jika tempatnya benar-benar terlindung.'}
      </Text>

      <Text style={st.qTitle}>Fasilitas yang tersedia</Text>
      <View style={st.facGrid}>
        {FACILITIES.map((f) => (
          <Pressable key={f.name} style={[st.fac, fac.includes(f.name) && st.facOn]} onPress={() => toggle(f.name)}>
            <Feather name={f.icon as any} size={18} color={fac.includes(f.name) ? GREEN : MUTED} />
            <Text style={[st.facText, fac.includes(f.name) && { color: GREEN }]}>{f.name}</Text>
            {fac.includes(f.name) ? <Feather name="check" size={15} color={GREEN} /> : null}
          </Pressable>
        ))}
      </View>

      <Text style={st.qTitle}>Nama pelapor <Text style={st.optional}>(opsional)</Text></Text>
      <TextInput style={st.input} value={reporter} onChangeText={setReporter}
        placeholder="Contoh: Pak Budi" placeholderTextColor={MUTED} />

      <Pressable style={st.upload} onPress={() => setPhoto(!photo)}>
        <Feather name={photo ? 'check-circle' : 'camera'} size={21} color={GREEN} />
        <Text style={st.uploadText}>{photo ? 'Foto terlampir. Ketuk untuk melepas.' : 'Lampirkan foto tempat (opsional)'}</Text>
      </Pressable>

      <Pressable style={[st.primaryBtn, !valid && { opacity: 0.45 }]} disabled={!valid || sending} onPress={submit}>
        <Text style={st.primaryText}>{sending ? 'Mengirim…' : 'Daftarkan titik aman'}</Text>
      </Pressable>
      {!valid ? <Text style={st.hint}>Isi nama tempat dan pilih minimal satu fasilitas.</Text> : null}
      {sendError ? <Text style={[st.hint, { color: '#E52421' }]}>{sendError}</Text> : null}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F3ED' },
  content: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 36, gap: 13 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, lineHeight: 21, color: '#3D4A42' },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, lineHeight: 17 },
  qTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: DARK, marginTop: 7 },
  optional: { fontWeight: '600', color: MUTED, fontSize: 13 },
  input: { backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 17, paddingVertical: 15, fontFamily: 'PlusJakartaSans', fontSize: 15, color: DARK },
  map: { height: 205, borderRadius: 18, overflow: 'hidden', backgroundColor: '#E7F3EC' },
  locRow: { flexDirection: 'row', gap: 11, backgroundColor: '#fff', borderRadius: 16, padding: 15, alignItems: 'center' },
  locName: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '800', color: DARK },
  chipRow: { flexDirection: 'row', gap: 10 },
  chip: { flex: 1, alignItems: 'center', backgroundColor: '#fff', borderRadius: 999, paddingVertical: 12, borderWidth: 1.5, borderColor: '#E5E7EB' },
  chipOn: { backgroundColor: GREEN, borderColor: GREEN },
  chipText: { fontFamily: 'PlusJakartaSans', fontSize: 14, fontWeight: '800', color: DARK },
  facGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fac: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1.5, borderColor: 'transparent' },
  facOn: { borderColor: GREEN, backgroundColor: '#E7F3EC' },
  facText: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, fontWeight: '700', color: DARK },
  upload: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B9CFC0', borderRadius: 16, padding: 16, backgroundColor: '#fff', marginTop: 4 },
  uploadText: { fontFamily: 'PlusJakartaSans', fontSize: 14, fontWeight: '700', color: DARK },
  primaryBtn: { backgroundColor: GREEN, borderRadius: 999, height: 56, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  primaryText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: '#fff' },
  ghostBtn: { alignItems: 'center', paddingVertical: 10 },
  ghostText: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '700', color: DARK },
  hint: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, textAlign: 'center' },
  successIcon: { alignSelf: 'center', width: 84, height: 84, borderRadius: 42, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', marginTop: 26 },
  doneTitle: { fontFamily: 'PlusJakartaSans', fontSize: 24, fontWeight: '800', color: DARK, textAlign: 'center' },
  doneBody: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, lineHeight: 21, color: '#3D4A42', textAlign: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 20, gap: 4 },
  cardTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: DARK },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  idChip: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800', color: GREEN, backgroundColor: '#E7F3EC', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, overflow: 'hidden' },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: MUTED, marginTop: 12 },
  value: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: DARK },
  facRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  facChip: { backgroundColor: '#E7F3EC', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  facChipText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: GREEN },
});
