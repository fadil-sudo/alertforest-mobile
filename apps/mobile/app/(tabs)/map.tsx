// Peta elegan: peta penuh, satu kalimat status, legenda tiga warna.
// Tanpa tombol mati. Gagal muat dibedakan dari tidak ada api.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import InteractiveMap from '../../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../../src/location';
import { fetchHotspots, type Hotspot } from '../../src/hotspots';
import { fetchSmokeSpread, type SmokeResult } from '../../src/smoke';
import { buildHazardZones } from '../../src/hazard';
import { C, F, FadeIn, BigBtn, st } from '../../src/elegan';

const FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1';
const DIRS = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
const km = (n: number) => n.toFixed(1).replace('.', ',');

export default function MapScreen() {
  const [place] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [fires, setFires] = useState<Hotspot[]>([]);
  const [smoke, setSmoke] = useState<SmokeResult | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [picked, setPicked] = useState<Hotspot | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    (async () => {
      // Cek hidup dulu: gagal jaringan tidak boleh terbaca "tidak ada api".
      const probe = await fetch(`${FN}/alert-check`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: place.lat, lon: place.lon }),
      }).catch(() => null);
      if (!live) return;
      if (!probe?.ok) { setState('error'); return; }
      const [hs, sm] = await Promise.all([fetchHotspots(place, 50), fetchSmokeSpread(place)]);
      if (!live) return;
      setFires(hs); setSmoke(sm); setState('ok');
    })();
    return () => { live = false; };
  }, [place.lat, place.lon, retry]);

  const wind = smoke ? { towardDeg: Math.max(0, DIRS.indexOf(smoke.wind.toward)) * 45, speedKmh: smoke.wind.speedKmh } : null;
  const zones = buildHazardZones(fires, wind);
  const polygons = zones.flatMap((z: any, i: number) => [
    { id: `core-${i}`, coordinates: z.core, color: '#C22E24', opacity: 0.20 },
    ...(z.cone ? [{ id: `cone-${i}`, coordinates: z.cone, color: '#E07B24', opacity: 0.14, dashed: true }] : []),
  ]);
  const nearest = fires[0];
  const status = state === 'loading' ? 'Mencari titik api…'
    : state === 'error' ? 'Data api belum bisa dimuat.'
    : nearest ? `Api terdekat ${km(nearest.distanceKm)} km dari sini.`
    : 'Tidak ada api terdeteksi di sekitarmu.';

  return (
    <View style={st.page}>
      <View style={ms.mapWrap}>
        <InteractiveMap center={{ lat: place.lat, lon: place.lon }} zoom={11}
          userLocation={{ lat: place.lat, lon: place.lon }} polygons={polygons}
          markers={fires.map((h) => ({ id: String(h.id), lat: h.lat, lon: h.lon, kind: 'fire' as const, color: h.color, label: `${km(h.distanceKm)} km` }))}
          onMarkerPress={(id) => setPicked(fires.find((h) => String(h.id) === id) ?? null)}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={ms.placePill}>
          <Feather name="map-pin" size={14} color={C.green} />
          <Text style={ms.placeText}>{place.label}</Text>
        </View>
      </View>

      <FadeIn>
        <View style={ms.sheet}>
          <Text style={ms.status}>{status}</Text>
          {picked ? (
            <Text style={st.body}>Titik api {km(picked.distanceKm)} km · kekuatan {km(picked.frpMw ?? 0)} MW. Jauhi area merahnya.</Text>
          ) : smoke ? (
            <Text style={st.body}>Asap bergerak ke {smoke.wind.toward}, angin {Math.round(smoke.wind.speedKmh)} km/jam.</Text>
          ) : null}
          <View style={ms.legend}>
            <Legend color="#C22E24" label="Area api" />
            <Legend color="#E07B24" label="Arah asap" />
            <Legend color={C.leaf} label="Lokasimu" />
          </View>
          {state === 'error' ? <BigBtn label="Coba lagi" icon="refresh-cw" onPress={() => setRetry((x) => x + 1)} /> : null}
          <Text style={st.small}>Titik api dari satelit NASA, bisa terlambat sampai 3 jam.</Text>
        </View>
      </FadeIn>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={ms.legendItem}>
      <View style={[ms.dot, { backgroundColor: color }]} />
      <Text style={st.small}>{label}</Text>
    </View>
  );
}

const ms = StyleSheet.create({
  mapWrap: { flex: 1, margin: 16, marginTop: 52, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  placePill: { position: 'absolute', top: 14, left: 14, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  placeText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: C.ink },
  sheet: { marginHorizontal: 16, marginBottom: 22, backgroundColor: C.white, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 18, gap: 8 },
  status: { fontFamily: F, fontSize: 19, fontWeight: '800', color: C.ink, lineHeight: 26 },
  legend: { flexDirection: 'row', gap: 16, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
