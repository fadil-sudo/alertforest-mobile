// Peta mono3d lime referensi user, dibingkai pola ui-elegan: hero gradasi
// hutan daun tekstur kiri + pill lokasi kanan, Rimba semi-3D sesuai jarak
// api, panel bawah kartu krem radius besar. Data asli FIRMS + smoke,
// logika data tidak diubah.
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import InteractiveMap from '../../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, type UserPlace } from '../../src/location';
import { fetchHotspots, type Hotspot } from '../../src/hotspots';
import { fetchSmokeSpread, type SmokeResult } from '../../src/smoke';
import { buildHazardZones, destinationPoint } from '../../src/hazard';
import { C, F, FadeIn } from '../../src/elegan';
import { TEST_LEVEL_LABEL, useTestLevel } from '../../src/testLevel';

const FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1';
const DIRS = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
// Panah asap hanya penunjuk arah di sekitar pengguna, bukan garis jarak
// sebenarnya. Tanpa batas ini, sebaran 6 jam pada angin 10 km/jam menjadi
// garis 60 km yang keluar layar dan terbaca seperti rute perjalanan.
const SMOKE_ARROW_MAX_KM = 0.9;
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
  const ujiMode = useTestLevel();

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
  // Mode uji menyuntikkan satu titik api simulasi berlabel MODE UJI supaya
  // Peta konsisten dengan status Bahaya/Siaga: Bahaya 2,4 km, Siaga 7 km
  // di arah berlawanan asap. Data asli tetap ditampilkan sesudahnya.
  const simFire: Hotspot | null = ujiMode ? (() => {
    const dist = ujiMode === 'bahaya' ? 2.4 : 7;
    const pt = destinationPoint(place, ((wind?.towardDeg ?? 135) + 180) % 360, dist);
    return { id: -1, lat: pt.lat, lon: pt.lon, frpMw: ujiMode === 'bahaya' ? 18 : 6, distanceKm: dist, level: ujiMode === 'bahaya' ? 'kritis' : 'tinggi', color: '#E52421', label: `MODE UJI · ${km(dist)} km` } as Hotspot;
  })() : null;
  const firesTampil = simFire ? [simFire, ...fires] : fires;
  const zones = buildHazardZones(firesTampil, wind);
  const polygons = zones.flatMap((z: any, i: number) => [
    { id: `core-${i}`, coordinates: z.core, color: '#DC2626', opacity: 0.22 },
    ...(z.cone ? [{ id: `cone-${i}`, coordinates: z.cone, color: '#F97316', opacity: 0.16, dashed: false }] : []),
  ]);
  const nearest = firesTampil[0];
  // Arah asap digambar sebagai panah pendek + kerucut transparan di sekitar
  // pengguna. Jarak 1/3/6 jam tetap ditulis sebagai angka di panel bawah,
  // tidak digambar penuh: pada zoom lingkungan, 6 jam bisa puluhan km.
  const smokeBearing = wind?.towardDeg ?? 0;
  const smokeArrowKm = smoke && smoke.smokeIndex >= 40 && smoke.wind.speedKmh > 0
    ? Math.min(SMOKE_ARROW_MAX_KM, Math.max(0.45, smoke.wind.speedKmh / 12))
    : 0;
  const smokeTip = smokeArrowKm > 0
    ? destinationPoint(place, smokeBearing, smokeArrowKm)
    : null;
  const smokeWedge = smokeTip ? [{
    id: 'smoke-direction',
    coordinates: [
      [place.lon, place.lat],
      ...[-12, -6, 0, 6, 12].map((offset) => {
        const p = destinationPoint(place, smokeBearing + offset, smokeArrowKm);
        return [p.lon, p.lat];
      }),
      [place.lon, place.lat],
    ],
    color: '#F97316',
    opacity: 0.28,
    dashed: false,
  }] : [];
  const smokeLabel = smoke
    ? `Asap ke ${smoke.wind.toward}`
    : null;
  const status = state === 'loading' ? 'Mencari titik api…'
    : state === 'error' ? 'Data belum bisa dimuat.'
    : nearest ? `Api terdekat ${km(nearest.distanceKm)} km.`
    : 'Tidak ada api di sekitarmu.';
  // Rimba + gradasi mengikuti tangga jarak yang sama dengan alert:
  // <=5 km bahaya, <=10 km siaga, selebihnya aman.
  const levelAsli = state === 'error' ? 'siaga'
    : nearest && nearest.distanceKm <= 5 ? 'bahaya'
    : nearest && nearest.distanceKm <= 10 ? 'siaga' : 'aman';
  // Mode uji mengganti presentasi level + satu titik api simulasi berlabel;
  // data api/asap/angin asli tetap ditampilkan.
  const level = ujiMode ?? levelAsli;
  const maskot = level === 'bahaya'
    ? require('../../assets/rimba-semi3d-bahaya.png')
    : level === 'siaga'
      ? require('../../assets/rimba-semi3d-siaga.png')
      : require('../../assets/rimba-peta.png');
  const heroColors = level === 'bahaya'
    ? ['#7A1E16', '#C2410C', 'rgba(244,243,237,0.92)']
    : level === 'siaga'
      ? ['#064E3B', '#B7791F', 'rgba(244,243,237,0.92)']
      : ['#064E3B', '#15803D', 'rgba(191,227,205,0.92)'];
  const headline = ujiMode === 'bahaya' ? 'Api dekat.\nJauhi area merah.'
    : ujiMode === 'siaga' ? 'Api dalam\njarak waspada.'
    : state === 'loading' ? 'Memeriksa\nsekitarmu…'
    : state === 'error' ? 'Peta belum\ntermuat.'
    : level === 'bahaya' ? 'Api dekat.\nJauhi area merah.'
    : level === 'siaga' ? 'Api dalam\njarak waspada.'
    : 'Sekitarmu\naman.';

  return (
    <View style={ms.page}>
      <InteractiveMap key={`${is3d ? '3d' : '2d'}-${recenter}`}
        variant="mono3d" mode={is3d ? '3d-nav' : '2d'}
        center={{ lat: place.lat, lon: place.lon }} zoom={ujiMode === 'bahaya' ? 12.5 : ujiMode === 'siaga' ? 11 : is3d ? 14.5 : 11}
        userLocation={{ lat: place.lat, lon: place.lon }} polygons={[...smokeWedge, ...polygons]}
        markers={[,
          ...firesTampil.map((h) => ({ id: String(h.id), lat: h.lat, lon: h.lon, kind: 'fire' as const, label: h.id === -1 ? `MODE UJI ${km(h.distanceKm)} km` : `${km(h.distanceKm)} km` })),
        ]}
        onMarkerPress={(id) => setPicked(firesTampil.find((h) => String(h.id) === id) ?? null)}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />

      <LinearGradient colors={heroColors as any} locations={[0, 0.62, 1]}
        start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={ms.hero}>
        <View pointerEvents="none" style={ms.leafTexture}>
          <MaterialCommunityIcons name="leaf" size={150} color="#FFFFFF" />
        </View>
        <View style={ms.heroTop}>
          <View style={ms.levelPill}>
            <View style={[ms.placeDot, { backgroundColor: level === 'aman' ? LIME : level === 'siaga' ? '#FFB800' : '#FF6B00' }]} />
            <Text style={ms.levelText}>{level === 'aman' ? 'Aman' : level === 'siaga' ? 'Waspada' : 'Bahaya'}</Text>
          </View>
          <View style={ms.placePill}>
            <Feather name="map-pin" size={14} color={C.green} />
            <Text style={ms.placeText} numberOfLines={1}>{place.label.split(',')[0]}</Text>
          </View>
        </View>
        {ujiMode ? <View style={[ms.ujiPill, ujiMode === 'bahaya' && ms.ujiPillBahaya]}><Feather name="alert-triangle" size={13} color={ujiMode === 'bahaya' ? '#B42318' : '#7A4A00'} /><Text style={[ms.ujiPillText, ujiMode === 'bahaya' && ms.ujiPillTextBahaya]}>{TEST_LEVEL_LABEL[ujiMode]}</Text></View> : null}
        <View style={ms.heroRow}>
          <View style={{ flex: 1 }}>
            <Text style={ms.headline}>{headline}</Text>
            <View style={ms.subPill}><Text style={ms.sub}>{status}</Text></View>
          </View>
          <Image source={maskot} style={ms.maskot} resizeMode="contain"
            accessibilityLabel={level === 'aman' ? 'Rimba memberi jempol, daerah aman' : level === 'siaga' ? 'Rimba memegang papan peringatan' : 'Rimba melarang mendekati api'} />
        </View>
      </LinearGradient>

      {(smokeTip && smoke) || ujiMode || (nearest && nearest.distanceKm <= 10) ? (
        <SmokeCompass bearing={smoke ? smokeBearing : 135} toward={smoke ? smoke.wind.toward : 'Tenggara'} />
      ) : null}

      <View style={ms.sideBtns}>
        <CircleBtn icon="crosshair" label="Kembali ke lokasiku" onPress={() => setRecenter((x) => x + 1)} />
        <CircleBtn icon={is3d ? 'box' : 'square'} label={is3d ? 'Peta datar' : 'Peta 3D'} active={is3d} onPress={() => setIs3d((v) => !v)} />
        <CircleBtn icon="refresh-cw" label="Muat ulang data" onPress={() => setRetry((x) => x + 1)} />
      </View>

      <FadeIn>
        <View style={ms.sheet}>
          <View style={ms.handle} />
          <View style={ms.sheetTop}>
            <Text style={ms.title}>Pantau sekitar</Text>
            <View style={ms.legend}>
              <Legend color="#C22E24" label="Area api" />
              <Legend color="#E07B24" label="Arah asap" />
              <Legend color={LIME} label="Lokasimu" />
            </View>
          </View>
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
            <Text style={ms.note}>{picked.id === -1 ? 'Titik api simulasi MODE UJI' : 'Titik api'} {km(picked.distanceKm)} km · kekuatan {km(picked.frpMw ?? 0)} MW. Jauhi area merahnya.</Text>
          ) : (
            <Text style={ms.note}>
              {smoke
                ? 'Kompas dan gradasi oranye = arah asap tertiup angin, bukan rute jalan.'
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

// Kompas asap terpisah dari chip label di ujung gradasi. Jarum oranye
// menunjuk bearing asap yang sama dengan kerucut/partikel (wind.towardDeg:
// 0=Utara, 45=Timur Laut, 90=Timur, 135=Tenggara, dst), bukan arah hiasan.
// Huruf U/T/S/B tetap diam sebagai acuan mata angin; hanya jarum berputar.
function SmokeCompass({ bearing, toward }: { bearing: number; toward: string }) {
  const rot = useRef(new Animated.Value(bearing)).current;
  const shown = useRef(bearing);
  useEffect(() => {
    // Putar lewat jalur terpendek (mis. 315 -> 0 cukup +45, bukan -315).
    const delta = ((bearing - shown.current + 540) % 360) - 180;
    const target = shown.current + delta;
    shown.current = target;
    Animated.spring(rot, {
      toValue: target, useNativeDriver: true, speed: 10, bounciness: 6,
    }).start();
  }, [bearing, rot]);
  const rotate = rot.interpolate({
    inputRange: [0, 360], outputRange: ['0deg', '360deg'],
  });
  return (
    <View style={ms.compassWrap}
      accessibilityLabel={`Kompas asap, asap bergerak ke ${toward}`}>
      <LinearGradient colors={['#064E3B', '#04382A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={ms.compass}>
        <View pointerEvents="none" style={ms.compassLeaf}>
          <MaterialCommunityIcons name="leaf" size={54} color="#FFFFFF" />
        </View>
        <Text style={[ms.cardinal, ms.cardinalU]}>U</Text>
        <Text style={[ms.cardinal, ms.cardinalT]}>T</Text>
        <Text style={[ms.cardinal, ms.cardinalS]}>S</Text>
        <Text style={[ms.cardinal, ms.cardinalB]}>B</Text>
        <Animated.View style={[ms.needle, { transform: [{ rotate }] }]}>
          <View style={ms.needleHead} />
          <View style={ms.needleTail} />
        </Animated.View>
        <View style={ms.compassHub} />
      </LinearGradient>
      <View style={ms.compassCaption}>
        <Text style={ms.compassCaptionText} numberOfLines={1}>Asap ke {toward}</Text>
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={ms.legendItem}>
      <View style={[ms.legendDot, { backgroundColor: color }]} />
      <Text style={ms.legendText}>{label}</Text>
    </View>
  );
}

function CircleBtn({ icon, label, onPress, active }: { icon: any; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[ms.circle, active && ms.circleActive]}>
      <Feather name={icon} size={19} color={active ? LIME : C.green} />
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
  page: { flex: 1, backgroundColor: C.cream },
  hero: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 54, paddingHorizontal: 20, paddingBottom: 18, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 10, overflow: 'hidden', shadowColor: '#052E22', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 7 },
  leafTexture: { position: 'absolute', left: -24, top: -24, opacity: 0.12 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  levelPill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 },
  levelText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: '#fff' },
  ujiPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF3D6', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  ujiPillBahaya: { backgroundColor: '#FEE4E2' },
  ujiPillText: { fontFamily: F, fontSize: 11.5, fontWeight: '800', color: '#7A4A00' },
  ujiPillTextBahaya: { color: '#B42318' },
  placePill: { maxWidth: '58%', flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, shadowColor: '#052E22', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  placeDot: { width: 9, height: 9, borderRadius: 5 },
  placeText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: C.ink },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  headline: { fontFamily: F, fontSize: 30, lineHeight: 35, fontWeight: '800', color: '#fff', letterSpacing: -0.5, textShadowColor: 'rgba(3,43,32,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 16, paddingHorizontal: 13, paddingVertical: 8, marginTop: 9 },
  sub: { fontFamily: F, fontSize: 14, lineHeight: 20, fontWeight: '600', color: '#fff' },
  maskot: { width: 104, height: 118, marginRight: -6, marginBottom: -12 },
  compassWrap: { position: 'absolute', top: 356, left: 16, alignItems: 'center', gap: 6 },
  compass: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: 'rgba(143,230,63,0.85)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', shadowColor: '#052E22', shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  compassLeaf: { position: 'absolute', left: -14, top: -14, opacity: 0.10 },
  cardinal: { position: 'absolute', fontFamily: F, fontSize: 10, fontWeight: '800', color: 'rgba(255,255,255,0.85)' },
  cardinalU: { top: 5, left: 0, right: 0, textAlign: 'center', color: LIME },
  cardinalT: { right: 5, top: 21 },
  cardinalS: { bottom: 5, left: 0, right: 0, textAlign: 'center' },
  cardinalB: { left: 5, top: 21 },
  needle: { width: 10, height: 32, alignItems: 'center', justifyContent: 'center' },
  needleHead: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderBottomWidth: 16, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: '#F97316' },
  needleTail: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 16, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: 'rgba(221,238,227,0.9)' },
  compassHub: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: LIME, borderWidth: 2, borderColor: '#04382A' },
  compassCaption: { backgroundColor: 'rgba(255,255,255,0.94)', borderWidth: 1, borderColor: 'rgba(21,128,61,0.35)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, shadowColor: '#052E22', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  compassCaptionText: { fontFamily: F, fontSize: 11, fontWeight: '700', color: C.green },
  sideBtns: { position: 'absolute', top: 252, right: 16, gap: 12 },
  circle: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.96)', alignItems: 'center', justifyContent: 'center', shadowColor: '#052E22', shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  circleActive: { backgroundColor: C.green },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.cream, borderTopLeftRadius: 36, borderTopRightRadius: 36, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 104, gap: 10, shadowColor: '#052E22', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: -4 }, elevation: 8 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#DDD8C8', marginBottom: 2 },
  sheetTop: { gap: 8 },
  title: { fontFamily: F, fontSize: 23, fontWeight: '800', color: C.ink },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { fontFamily: F, fontSize: 12, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 13 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  rowLabel: { fontFamily: F, fontSize: 14.5, fontWeight: '700', color: C.ink },
  rowValue: { fontFamily: F, fontSize: 13.5, fontWeight: '700', color: C.muted, textAlign: 'right' },
  barBg: { height: 6, borderRadius: 3, backgroundColor: C.mint, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  rowArrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  note: { fontFamily: F, fontSize: 12.5, color: C.muted, lineHeight: 18, paddingHorizontal: 4 },
  retry: { alignSelf: 'flex-start', backgroundColor: C.green, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12 },
  retryText: { fontFamily: F, fontSize: 14, fontWeight: '700', color: '#fff' },
});
