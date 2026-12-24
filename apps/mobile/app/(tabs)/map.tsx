// Peta 3D gaya referensi: monokrom grayscale, aksen lime, pin menyala,
// rute titik-titik lime = arah asap, panel bawah putih melengkung besar,
// tombol melingkar hitam-putih di sisi. Data asli FIRMS + smoke.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import InteractiveMap from '../../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../../src/location';
import { fetchHotspots, type Hotspot } from '../../src/hotspots';
import { fetchSmokeSpread, type SmokeResult } from '../../src/smoke';
import { buildHazardZones, destinationPoint } from '../../src/hazard';
import { F, FadeIn } from '../../src/elegan';

const FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1';
const DIRS = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
const ARROWS: Record<string, string> = {
  Utara: '↑', 'Timur Laut': '↗', Timur: '→', Tenggara: '↘',
  Selatan: '↓', 'Barat Daya': '↙', Barat: '←', 'Barat Laut': '↖',
};
// Panah asap hanya penunjuk arah di sekitar pengguna, bukan garis jarak
// sebenarnya. Tanpa batas ini, sebaran 6 jam pada angin 10 km/jam menjadi
// garis 60 km yang keluar layar dan terbaca seperti rute perjalanan.
const SMOKE_ARROW_MAX_KM = 2.2;
const LIME = '#8FE63F';
const km = (n: number) => n.toFixed(1).replace('.', ',');

export default function MapScreen() {
  const [place] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [fires, setFires] = useState<Hotspot[]>([]);
  const [smoke, setSmoke] = useState<SmokeResult | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [picked, setPicked] = useState<Hotspot | null>(null);
  const [retry, setRetry] = useState(0);
  const [is3d, setIs3d] = useState(true);
  const [recenter, setRecenter] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    (async () => {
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
    { id: `core-${i}`, coordinates: z.core, color: '#C22E24', opacity: 0.18 },
    ...(z.cone ? [{ id: `cone-${i}`, coordinates: z.cone, color: '#E07B24', opacity: 0.12, dashed: true }] : []),
  ]);
  const nearest = fires[0];
  // Arah asap digambar sebagai panah pendek + kerucut transparan di sekitar
  // pengguna. Jarak 1/3/6 jam tetap ditulis sebagai angka di panel bawah,
  // tidak digambar penuh: pada zoom lingkungan, 6 jam bisa puluhan km.
  const smokeBearing = wind?.towardDeg ?? 0;
  const smokeArrowKm = smoke && smoke.wind.speedKmh > 0
    ? Math.min(SMOKE_ARROW_MAX_KM, Math.max(0.8, smoke.wind.speedKmh))
    : 0;
  const smokeTip = smokeArrowKm > 0
    ? destinationPoint(place, smokeBearing, smokeArrowKm)
    : null;
  const smokeRoute = smokeTip
    ? [{ lat: place.lat, lon: place.lon }, smokeTip]
    : undefined;
  const smokeWedge = smokeTip ? [{
    id: 'smoke-direction',
    coordinates: [
      [place.lon, place.lat],
      ...[-20, -10, 0, 10, 20].map((offset) => {
        const p = destinationPoint(place, smokeBearing + offset, smokeArrowKm);
        return [p.lon, p.lat];
      }),
      [place.lon, place.lat],
    ],
    color: '#E07B24',
    opacity: 0.16,
    dashed: true,
  }] : [];
  const smokeLabel = smoke
    ? `${ARROWS[smoke.wind.toward] ?? '→'} Asap ke ${smoke.wind.toward}`
    : null;
  const spreadText = smoke?.spreadCone?.length
    ? smoke.spreadCone.map((p) => `${p.hours} jam ±${km(p.distanceKm)} km`).join(' · ')
    : null;
  const status = state === 'loading' ? 'Mencari titik api…'
    : state === 'error' ? 'Data belum bisa dimuat.'
    : nearest ? `Api terdekat ${km(nearest.distanceKm)} km.`
    : 'Tidak ada api di sekitarmu.';

  return (
    <View style={ms.page}>
      <InteractiveMap key={`${is3d ? '3d' : '2d'}-${recenter}`}
        variant="mono3d" mode={is3d ? '3d-nav' : '2d'}
        center={{ lat: place.lat, lon: place.lon }} zoom={is3d ? 14.5 : 11}
        userLocation={{ lat: place.lat, lon: place.lon }} polygons={[...smokeWedge, ...polygons]} route={smokeRoute}
        markers={[
          ...(smokeTip && smokeLabel
            ? [{ id: 'smoke-direction-label', lat: smokeTip.lat, lon: smokeTip.lon, kind: 'smoke' as const, label: smokeLabel }]
            : []),
          ...fires.map((h) => ({ id: String(h.id), lat: h.lat, lon: h.lon, kind: 'fire' as const, label: `${km(h.distanceKm)} km` })),
        ]}
        onMarkerPress={(id) => setPicked(fires.find((h) => String(h.id) === id) ?? null)}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />

      <View style={ms.placePill}>
        <View style={ms.placeDot} />
        <Text style={ms.placeText} numberOfLines={1}>{place.label}</Text>
      </View>

      <View style={ms.sideBtns}>
        <CircleBtn icon="crosshair" label="Kembali ke lokasiku" onPress={() => setRecenter((x) => x + 1)} />
        <CircleBtn icon={is3d ? 'box' : 'square'} label={is3d ? 'Peta datar' : 'Peta 3D'} active={is3d} onPress={() => setIs3d((v) => !v)} />
        <CircleBtn icon="refresh-cw" label="Muat ulang data" onPress={() => setRetry((x) => x + 1)} />
      </View>

      <FadeIn>
        <View style={ms.sheet}>
          <View style={ms.handle} />
          <Text style={ms.title}>Pantau sekitar</Text>
          <Text style={ms.status}>{status}</Text>
          <Row label="Api terdekat"
            value={state === 'ok' ? (nearest ? `${km(nearest.distanceKm)} km` : 'Tidak ada') : '…'}
            frac={nearest ? Math.max(0.06, 1 - nearest.distanceKm / 50) : 0}
            danger={!!nearest && nearest.distanceKm <= 10} />
          <Row label="Asap di udara"
            value={smoke ? `${smoke.smokeIndex}/100` : 'Belum ada data'}
            frac={smoke ? smoke.smokeIndex / 100 : 0} />
          <Row label="Angin"
            value={smoke ? `${Math.round(smoke.wind.speedKmh)} km/jam ke ${smoke.wind.toward}` : 'Belum ada data'}
            frac={smoke ? Math.min(1, smoke.wind.speedKmh / 40) : 0} />
          {picked ? (
            <Text style={ms.note}>Titik api {km(picked.distanceKm)} km · kekuatan {km(picked.frpMw ?? 0)} MW. Jauhi area merahnya.</Text>
          ) : (
            <Text style={ms.note}>
              {smoke && spreadText
                ? `Panah pendek menunjukkan arah angin membawa asap ke ${smoke.wind.toward}. Perkiraan jaraknya ${spreadText}; garisnya sengaja tidak digambar penuh agar peta tetap terbaca. Titik api dari satelit NASA, bisa terlambat 3 jam.`
                : 'Titik api dari satelit NASA, bisa terlambat 3 jam.'}
            </Text>
          )}
          {state === 'error' ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Coba lagi" onPress={() => setRetry((x) => x + 1)} style={ms.retry}>
              <Text style={ms.retryText}>Coba lagi</Text>
            </Pressable>
          ) : null}
        </View>
      </FadeIn>
    </View>
  );
}

function CircleBtn({ icon, label, onPress, active }: { icon: any; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[ms.circle, active && ms.circleActive]}>
      <Feather name={icon} size={19} color={active ? LIME : '#111'} />
    </Pressable>
  );
}

function Row({ label, value, frac, danger }: { label: string; value: string; frac: number; danger?: boolean }) {
  return (
    <View style={ms.row}>
      <View style={{ flex: 1, gap: 5 }}>
        <View style={ms.rowTop}>
          <Text style={ms.rowLabel}>{label}</Text>
          <Text style={[ms.rowValue, danger && { color: '#C22E24' }]}>{value}</Text>
        </View>
        <View style={ms.barBg}>
          <View style={[ms.bar, { width: `${Math.round(Math.min(1, Math.max(0, frac)) * 100)}%`, backgroundColor: danger ? '#C22E24' : LIME }]} />
        </View>
      </View>
      <View style={ms.rowArrow}><Feather name="chevron-right" size={16} color="#fff" /></View>
    </View>
  );
}

const ms = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#E9E9E6' },
  placePill: { position: 'absolute', top: 54, left: 16, right: 84, flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: '#111', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  placeDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: LIME },
  placeText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: '#fff' },
  sideBtns: { position: 'absolute', top: 110, right: 16, gap: 12 },
  circle: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.96)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  circleActive: { backgroundColor: '#111' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 104, gap: 12, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: -4 }, elevation: 8 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#DDDCD6', marginBottom: 2 },
  title: { fontFamily: F, fontSize: 24, fontWeight: '800', color: '#111' },
  status: { fontFamily: F, fontSize: 15, color: '#55554F', marginTop: -6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  rowLabel: { fontFamily: F, fontSize: 14.5, fontWeight: '700', color: '#22221F' },
  rowValue: { fontFamily: F, fontSize: 13.5, fontWeight: '700', color: '#55554F' },
  barBg: { height: 5, borderRadius: 3, backgroundColor: '#E7E7E2', overflow: 'hidden' },
  bar: { height: 5, borderRadius: 3 },
  rowArrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' },
  note: { fontFamily: F, fontSize: 12.5, color: '#8A8A84', lineHeight: 18 },
  retry: { alignSelf: 'flex-start', backgroundColor: '#111', borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12 },
  retryText: { fontFamily: F, fontSize: 14, fontWeight: '700', color: LIME },
});
