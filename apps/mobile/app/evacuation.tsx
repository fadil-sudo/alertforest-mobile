// Evakuasi elegan dan jujur: belum ada titik aman terverifikasi di server,
// jadi layar tidak mengarang posko, kapasitas, atau rute. Yang ditawarkan
// nyata: keadaan api sekitar, hubungi 112, laporkan titik aman, lihat peta.
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import InteractiveMap from '../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../src/location';
import { fetchHotspots, type Hotspot } from '../src/hotspots';
import { buildHazardZones } from '../src/hazard';
import { C, F, FadeIn, Hero, BigBtn, Empty, st } from '../src/elegan';

const km = (n: number) => n.toFixed(1).replace('.', ',');

export default function Evacuation() {
  const [place] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [fires, setFires] = useState<Hotspot[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    fetchHotspots(place, 50)
      .then((hs) => { if (live) { setFires(hs); setState('ok'); } })
      .catch(() => { if (live) setState('error'); });
    return () => { live = false; };
  }, [place.lat, place.lon, retry]);

  const nearest = fires[0];
  const danger = nearest != null && nearest.distanceKm <= 5;
  const zones = buildHazardZones(fires, null);
  const polygons = zones.map((z: any, i: number) => ({
    id: `core-${i}`, coordinates: z.core, color: '#C22E24', opacity: 0.20,
  }));

  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={() => router.back()} style={es.back}>
        <Feather name="chevron-left" size={20} color={C.ink} />
      </Pressable>

      <FadeIn>
        <Hero tone={danger ? 'bahaya' : 'aman'} kicker={place.label}
          title={state === 'loading' ? 'Memeriksa api sekitar…'
            : danger ? 'Api dekat. Menjauh sekarang.'
            : 'Belum perlu pergi.'}
          sub={state === 'ok'
            ? nearest ? `Api terdekat ${km(nearest.distanceKm)} km. Jauhi area merah di peta.` : 'Tidak ada api terdeteksi di sekitarmu.'
            : state === 'error' ? 'Data api belum bisa dimuat.' : undefined} />
      </FadeIn>

      <FadeIn delay={80}>
        <View style={es.mapWrap}>
          <InteractiveMap center={{ lat: place.lat, lon: place.lon }} zoom={11}
            userLocation={{ lat: place.lat, lon: place.lon }} polygons={polygons}
            markers={fires.map((h) => ({ id: String(h.id), lat: h.lat, lon: h.lon, kind: 'fire' as const, color: h.color, label: `${km(h.distanceKm)} km` }))}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        </View>
      </FadeIn>

      <FadeIn delay={140}>
        <Empty icon="home" title="Titik aman terverifikasi belum ada"
          sub="Kami belum menampilkan posko yang belum diperiksa tim. Untuk sekarang ikuti arahan petugas setempat." />
        <View style={{ gap: 10 }}>
          <BigBtn label="Hubungi 112" icon="phone" tone="red" onPress={() => Linking.openURL('tel:112')} />
          <BigBtn label="Tahu tempat aman? Laporkan" icon="map-pin" tone="ghost"
            onPress={() => router.push('/report-safe' as any)} />
          {state === 'error' ? <BigBtn label="Muat ulang data api" icon="refresh-cw" tone="ghost" onPress={() => setRetry((x) => x + 1)} /> : null}
        </View>
      </FadeIn>

      <FadeIn delay={200}>
        <View style={st.card}>
          <Text style={st.h2}>Sambil menunggu</Text>
          <Text style={st.body}>•  Siapkan dokumen, obat, dan air dalam satu tas.</Text>
          <Text style={st.body}>•  Pakai masker bila asap mulai terasa.</Text>
          <Text style={st.body}>•  Jangan mendekati api untuk melihat atau merekam.</Text>
        </View>
      </FadeIn>
    </ScrollView>
  );
}

const es = StyleSheet.create({
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  mapWrap: { height: 280, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
});
