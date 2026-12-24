import { useEffect, useState } from 'react';
import { Image, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { C, F, FadeIn } from '../src/elegan';
const GREEN=C.green, DARK=C.ink;
import InteractiveMap from '../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, refreshPlaceName, type UserPlace } from '../src/location';
import { isSimCritical, setSimCritical } from '../src/risk';
import { setTestLevel, useTestLevel } from '../src/testLevel';

// Critical adalah kejadian: api mendekat (<=3 km), notifikasi menyela,
// satu aksi: rute ke titik aman. Dua tahap visual (keputusan 23 Des 2026):
// B panel merah editorial saat notifikasi dibuka, A peta penuh saat jalan.
// Pemicu asli FIRMS/laporan warga menyusul backend; mode uji = simulasi.
export default function Critical() {
  const [stage, setStage] = useState<'alert' | 'route'>('alert');
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  const ujiMode = useTestLevel();
  const sim = ujiMode != null || isSimCritical();
  const siagaUji = ujiMode === 'siaga';
  // Titik aman contoh relatif lokasimu sampai data asli dari backend.
  const safe = { lat: place.lat + 0.0074, lon: place.lon + 0.0077 };
  const fire = { lat: place.lat - 0.015, lon: place.lon + 0.016 };
  const [route, setRoute] = useState<{ lat: number; lon: number }[]>([
    { lat: place.lat, lon: place.lon }, safe,
  ]);
  const [routeInfo, setRouteInfo] = useState('menghitung rute…');
  // Rute mengikuti jalan asli lewat OSRM (gratis, OpenStreetMap).
  useEffect(() => {
    fetch(`https://router.project-osrm.org/route/v1/driving/${place.lon},${place.lat};${safe.lon},${safe.lat}?overview=full&geometries=geojson`)
      .then((r) => r.json())
      .then((j) => {
        const r0 = j.routes?.[0];
        if (!r0) return;
        setRoute(r0.geometry.coordinates.map(([lon, lat]: number[]) => ({ lat, lon })));
        setRouteInfo(`${(r0.distance / 1000).toFixed(1).replace('.', ',')} km · sekitar ${Math.max(1, Math.round(r0.duration / 60))} menit`);
      }).catch(() => {});
  }, [place.lat, place.lon]);
  // Notifikasi lokal meniru push Critical: muncul di layar kunci.
  // Push jarak jauh dari backend menyusul; format teksnya sama.
  const testNotif = async () => {
    await Notifications.requestPermissionsAsync();
    await Notifications.setNotificationChannelAsync('critical', {
      name: 'Peringatan Critical', importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400], lightColor: '#E52421',
    }).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Api 2,4 km dari lokasimu',
        body: `${place.name}. Bergerak ke titik aman terdekat sekarang, jauhi arah asap.${sim ? ' Mode uji.' : ''}`,
        sound: true, color: '#E52421',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: 'critical' },
    });
  };
  const share = () => Share.share({
    message: `${sim ? 'Mode uji AlertForest: ' : ''}Saya bergerak ke titik aman dari ${place.name}, ${place.region}. Lokasi saya: https://maps.google.com/?q=${place.lat},${place.lon}`,
  }).catch(() => {});

  if (stage === 'route') {
    return (
      <View style={st.full}>
        <InteractiveMap center={{ lat: place.lat + 0.0037, lon: place.lon + 0.0038 }} zoom={15} mode="3d-nav"
          userLocation={{ lat: place.lat, lon: place.lon }} route={route}
          markers={[
            { id: 'safe', lat: safe.lat, lon: safe.lon, kind: 'safe', label: 'Titik aman contoh' },
            { id: 'fire', lat: fire.lat, lon: fire.lon, kind: 'fire', label: 'Api 2,4 km' },
          ]}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={st.routeBar}>
          <MaterialCommunityIcons name="fire" size={20} color="#B3261E" />
          <Text style={st.routeBarText}>Titik aman {routeInfo}</Text>
        </View>
        {sim ? <View style={st.simChip}><Text style={st.simChipText}>{siagaUji ? 'MODE UJI SIAGA · SIMULASI' : 'MODE UJI BAHAYA · SIMULASI'}</Text></View> : null}
        <Pressable style={st.backChip} onPress={() => setStage('alert')}>
          <Feather name="chevron-left" size={18} color={DARK} /><Text style={st.shareText}>Kembali</Text>
        </Pressable>
        <View style={st.routeActions}>
          <Pressable style={st.shareBtn} onPress={share}>
            <Feather name="share-2" size={18} color={DARK} /><Text style={st.shareText}>Bagikan lokasi</Text>
          </Pressable>
          <Pressable style={st.doneBtn} onPress={() => { if (sim) { setSimCritical(false); setTestLevel(null); } router.push('/(tabs)/home' as any); }}>
            <Text style={st.doneText}>Saya sudah aman</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={st.page}>
      <LinearGradient colors={(siagaUji ? ['#7A4A00', '#FFB800', '#F4F3ED'] : ['#7A1E16', '#C22E24', '#F4F3ED']) as any} locations={[0, 0.62, 1]}
        start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={st.hero}>
        <View style={st.heroTop}>
          <View style={st.brandPill}>
            <Image source={require('../assets/logo.png')} style={st.logo} resizeMode="contain" />
            <Text style={st.brand}>AlertForest</Text>
          </View>
          <View style={st.pillRight}>
            <View style={st.critDot} />
            <Text style={st.pillRightText}>{siagaUji ? 'MODE UJI SIAGA' : sim ? 'MODE UJI BAHAYA' : 'BAHAYA'}</Text>
            <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Tutup">
              <Feather name="chevron-down" size={18} color={C.ink} />
            </Pressable>
          </View>
        </View>
        <View style={st.heroRow}>
          <View style={{ flex: 1 }}>
            <Text style={st.headline}>{siagaUji ? 'Api dalam jarak' + String.fromCharCode(10) + 'waspada.' : 'Api 2,4 km' + String.fromCharCode(10) + 'dari lokasimu.'}</Text>
            <View style={st.subPill}><Text style={st.sub}>{siagaUji ? `${place.name}. Siapkan tas, pantau asap, dan bersiap bergerak. Ini simulasi mode uji.` : `${place.name}. Bergerak ke titik aman sekarang, jauhi arah asap.${sim ? ' Ini simulasi mode uji.' : ''}`}</Text></View>
          </View>
          <Image source={siagaUji ? require('../assets/rimba-semi3d-siaga.png') : require('../assets/rimba-semi3d-bahaya.png')} style={st.maskot} resizeMode="contain"
            accessibilityLabel="Rimba melarang mendekati api" />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: -24, top: -24, opacity: 0.12 }}>
          <MaterialCommunityIcons name="leaf" size={150} color="#FFFFFF" />
        </View>
      </LinearGradient>
      <View style={st.map}>
        <InteractiveMap center={{ lat: place.lat + 0.0037, lon: place.lon + 0.0038 }} zoom={14} mode="2d"
          userLocation={{ lat: place.lat, lon: place.lon }} route={route}
          markers={[
            { id: 'safe', lat: safe.lat, lon: safe.lon, kind: 'safe', label: 'Titik aman contoh' },
            { id: 'fire', lat: fire.lat, lon: fire.lon, kind: 'fire', label: 'Api 2,4 km' },
          ]}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      </View>
      <FadeIn delay={80}>
      <View style={st.bottom}>
        <Pressable style={st.startBtn} onPress={() => setStage('route')} accessibilityRole="button" accessibilityLabel="Mulai rute ke titik aman">
          <Feather name="navigation" size={20} color="#fff" />
          <Text style={st.startText}>Mulai rute ke titik aman</Text>
        </Pressable>
        <Text style={st.routeNote}>Titik aman contoh · {routeInfo}</Text>
        <Pressable style={st.shareRow} onPress={testNotif} accessibilityRole="button" accessibilityLabel="Uji notifikasi layar kunci">
          <Feather name="bell" size={16} color={DARK} />
          <Text style={st.shareText}>Uji notifikasi layar kunci (5 detik)</Text>
        </Pressable>
        <Pressable style={st.shareRow} onPress={share} accessibilityRole="button" accessibilityLabel="Bagikan lokasi ke keluarga">
          <Feather name="share-2" size={16} color={DARK} />
          <Text style={st.shareText}>Bagikan lokasi ke keluarga</Text>
        </Pressable>
      </View>
      </FadeIn>
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F3ED' },
  hero: { paddingTop: 58, paddingHorizontal: 20, paddingBottom: 34, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 16, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  brandPill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  pillRight: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  pillRightText: { fontFamily: F, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, color: '#B3261E' },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  maskot: { width: 118, height: 124, marginRight: -10, marginBottom: -28 },
  headline: { fontFamily: F, fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', letterSpacing: -0.5, textShadowColor: 'rgba(60,10,5,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(60,10,5,0.62)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, marginTop: 10 },
  sub: { fontFamily: F, fontSize: 14.5, lineHeight: 21, fontWeight: '600', color: '#fff' },
  routeNote: { fontFamily: F, fontSize: 13, color: C.muted, textAlign: 'center' },
  full: { flex: 1, backgroundColor: '#E7F3EC' },
  card: { marginHorizontal: 16, marginTop: 52, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 18, gap: 8, shadowColor: '#B3261E', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  logo: { width: 26, height: 26 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: GREEN },
  now: { fontFamily: 'PlusJakartaSans', fontSize: 14, color: '#6B7280' },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  title: { fontFamily: 'PlusJakartaSans', fontSize: 23, lineHeight: 29, fontWeight: '800', letterSpacing: -0.3, color: DARK, marginTop: 4 },
  critBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1.5, borderColor: '#E52421', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, marginTop: 4 },
  critDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E52421' },
  critText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '800', letterSpacing: 0.8, color: '#E52421' },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, lineHeight: 21, color: '#4B5563' },
  panelTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 6 },
  badgeText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '800', letterSpacing: 1.2, color: '#fff' },
  headline: { fontFamily: 'PlusJakartaSans', fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff' },
  panelSub: { fontFamily: 'PlusJakartaSans', fontSize: 15, lineHeight: 22, color: '#FBD9D5' },
  map: { flex: 1, backgroundColor: '#E7F3EC' },
  bottom: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 34, gap: 8, backgroundColor: '#F4F3ED' },
  startBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: GREEN, borderRadius: 999, height: 60 },
  startText: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: '#fff' },
  shareRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10 },
  shareText: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '700', color: DARK },
  routeBar: { position: 'absolute', top: 52, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 13 },
  routeBarText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: DARK },
  routeActions: { position: 'absolute', left: 16, right: 16, bottom: 34, flexDirection: 'row', gap: 12 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 20, height: 56 },
  doneBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: GREEN, borderRadius: 999, height: 56 },
  doneText: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: '#fff' },
  simChip: { position: 'absolute', top: 108, alignSelf: 'center', backgroundColor: '#B3261E', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  simChipText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', letterSpacing: 1, color: '#fff' },
  backChip: { position: 'absolute', top: 108, left: 16, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
});
