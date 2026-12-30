import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Path, Polygon, Circle } from 'react-native-svg';
import { C, F, FadeIn } from '../src/elegan';
const GREEN = C.green, DARK = C.ink;
import InteractiveMap from '../src/InteractiveMap';
import { buildHazardZones, checkRoute, avoidWaypointCandidates, pointInHazard, pointInPolygon } from '../src/hazard';
import { loadSavedPlace, FALLBACK_PLACE, refreshPlaceName, type UserPlace } from '../src/location';
import { fetchHotspots, type Hotspot } from '../src/hotspots';
import { fetchSmokeSpread, type SmokeResult } from '../src/smoke';

// Critical adalah kejadian: api mendekat, notifikasi menyela, satu
// aksi: rute ke titik aman terverifikasi. Dua tahap visual (keputusan
// 23 Des 2026): B panel editorial saat notifikasi dibuka, A peta penuh
// saat jalan. Bahasa visual sama dengan Peta Bahaya terbaru: peta
// mono3d, pin api gradasi merah-oranye, titik user hijau tua, zona
// puff asap hazard, kompas asap terpisah, rute casing putih + hijau
// daun + titik arah lime.
// Versi resmi: seluruh keadaan berasal dari data asli aplikasi —
// titik api FIRMS lewat fetchHotspots, arah/kecepatan asap lewat
// fetchSmokeSpread, titik aman terverifikasi dari endpoint
// safe-points, posisi hidup dari GPS expo-location, langkah dari
// OSRM. Bila data tidak ada (tidak ada api dekat, asap belum
// tersedia, belum ada titik aman terverifikasi), layar menyatakan
// keadaan itu apa adanya dan tidak mengarang angka, arah, atau rute.
// Bagian 3 AI Moderation: endpoint mengembalikan beberapa kandidat
// terverifikasi terdekat; aplikasi menilai tiap kandidat melawan
// kerucut asap, jarak ke api, fasilitas, dan jarak pengguna, lalu
// merekomendasikan titik utama + cadangan beserta alasannya. AI
// hanya merekomendasikan titik yang sudah disahkan tim, tidak
// mengesahkan titik baru. Bila semua kandidat berada di jalur
// api/asap, layar jujur menyuruh hubungi 112 tanpa rute palsu.
const LIME = '#8FE63F';
// Nama arah mata angin dari smoke.wind.toward dipetakan ke bearing
// kompas/kerucut hazard (0=Utara, 45=Timur Laut, dst), sama seperti
// Peta. Arah yang tidak dikenali tidak ditebak: kompas dan kerucut
// asap tidak digambar.
const DIRS = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
const km1 = (n: number) => n.toFixed(1).replace('.', ',');

// Langkah belokan asli OSRM diterjemahkan ke bahasa awam Indonesia.
// Tidak ada langkah karangan: kartu hanya menampilkan steps dari rute.
type RouteStep = { instruction: string; icon: string; distanceM: number; roadName: string; maneuverType: string; maneuverMod: string; lat?: number; lon?: number; bearing?: number; bearingBefore?: number };
function fmtDist(m: number) {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
// Angka ditulis kata bahasa Indonesia supaya teks yang tampil dan
// suara realtime Rimba sama persis (tidak ada digit yang dibaca beda).
const NUM_WORDS = ['nol','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan','sepuluh','sebelas'];
function numWords(n: number): string {
  n = Math.round(n);
  if (n < 12) return NUM_WORDS[n];
  if (n < 20) return `${NUM_WORDS[n - 10]} belas`;
  if (n < 100) return `${NUM_WORDS[Math.floor(n / 10)]} puluh${n % 10 ? ` ${NUM_WORDS[n % 10]}` : ''}`;
  if (n < 200) return `seratus${n % 100 ? ` ${numWords(n % 100)}` : ''}`;
  if (n < 1000) return `${NUM_WORDS[Math.floor(n / 100)]} ratus${n % 100 ? ` ${numWords(n % 100)}` : ''}`;
  if (n < 2000) return `seribu${n % 1000 ? ` ${numWords(n % 1000)}` : ''}`;
  return `${numWords(Math.floor(n / 1000))} ribu${n % 1000 ? ` ${numWords(n % 1000)}` : ''}`;
}
function decimalWords(x: number): string {
  const [a, b] = x.toFixed(1).split('.');
  return b === '0' ? numWords(Number(a)) : `${numWords(Number(a))} koma ${NUM_WORDS[Number(b)]}`;
}
function fmtDistWords(m: number) {
  if (m < 1000) return `${numWords(Math.max(10, Math.round(m / 10) * 10))} meter`;
  return `${decimalWords(m / 1000)} kilometer`;
}
function cardinal(bearing?: number) {
  if (bearing == null) return '';
  const dirs = ['utara', 'timur laut', 'timur', 'tenggara', 'selatan', 'barat daya', 'barat', 'barat laut'];
  return dirs[Math.round(bearing / 45) % 8];
}
function translateStep(step: any): RouteStep {
  const type = step?.maneuver?.type ?? '';
  const mod = step?.maneuver?.modifier ?? '';
  const roadName = (step?.name || '').trim();
  let instruction = 'Ikuti rute hijau';
  let icon = 'arrow-up';
  if (type === 'depart') {
    const dir = cardinal(step?.maneuver?.bearing_after);
    instruction = dir ? `Berangkat ke arah ${dir}` : 'Berangkat mengikuti rute';
    icon = 'navigation';
  } else if (type === 'arrive') {
    instruction = 'Tiba di titik aman';
    icon = 'flag';
  } else if (mod === 'uturn') {
    instruction = 'Putar balik bila aman';
    icon = 'rotate-ccw';
  } else if (type === 'roundabout' || type === 'rotary' || type === 'roundabout turn') {
    instruction = 'Masuk bundaran, ikuti rute hijau';
    icon = 'refresh-cw';
  } else if (type === 'merge') {
    instruction = mod.includes('left') ? 'Gabung jalan ke kiri' : mod.includes('right') ? 'Gabung jalan ke kanan' : 'Gabung ke jalan utama';
    icon = 'git-merge';
  } else if (mod === 'sharp right') { instruction = 'Belok tajam ke kanan'; icon = 'corner-up-right'; }
  else if (mod === 'sharp left') { instruction = 'Belok tajam ke kiri'; icon = 'corner-up-left'; }
  else if (mod === 'slight right') { instruction = 'Ambil arah kanan'; icon = 'arrow-up-right'; }
  else if (mod === 'slight left') { instruction = 'Ambil arah kiri'; icon = 'arrow-up-left'; }
  else if (mod === 'right') { instruction = 'Belok kanan'; icon = 'corner-up-right'; }
  else if (mod === 'left') { instruction = 'Belok kiri'; icon = 'corner-up-left'; }
  else if (mod === 'straight' || type === 'continue' || type === 'new name') { instruction = 'Lurus terus'; icon = 'arrow-up'; }
  else if (type === 'fork') { instruction = mod.includes('left') ? 'Di percabangan ambil kiri' : 'Di percabangan ambil kanan'; icon = mod.includes('left') ? 'arrow-up-left' : 'arrow-up-right'; }
  else if (type === 'end of road') { instruction = mod.includes('left') ? 'Di ujung jalan belok kiri' : 'Di ujung jalan belok kanan'; icon = mod.includes('left') ? 'corner-up-left' : 'corner-up-right'; }
  else if (type === 'ramp') { instruction = mod.includes('left') ? 'Ambil jalan keluar kiri' : 'Ambil jalan keluar kanan'; icon = mod.includes('left') ? 'arrow-up-left' : 'arrow-up-right'; }
  const loc = step?.maneuver?.location; return { instruction, icon, distanceM: step?.distance ?? 0, roadName, maneuverType: type, maneuverMod: mod, lon: Array.isArray(loc) ? loc[0] : undefined, lat: Array.isArray(loc) ? loc[1] : undefined, bearing: step?.maneuver?.bearing_after, bearingBefore: step?.maneuver?.bearing_before };
}

// Geometri rute untuk navigasi hidup: jarak sepanjang garis rute,
// titik pada jarak tertentu di sepanjang rute, dan proyeksi posisi
// GPS ke rute (progres + jarak menyimpang dari garis).
type LatLon = { lat: number; lon: number };
function haversineM(a: LatLon, b: LatLon): number {
  const R = 6371000, dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function routeCumulative(route: LatLon[]): number[] {
  const cum = [0];
  for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + haversineM(route[i - 1], route[i]));
  return cum;
}
function pointAlongRoute(route: LatLon[], cum: number[], distM: number): LatLon {
  if (!route.length) return { lat: 0, lon: 0 };
  const total = cum[cum.length - 1] ?? 0;
  const d = Math.max(0, Math.min(total, distM));
  let i = 1;
  while (i < cum.length - 1 && cum[i] < d) i++;
  const seg = (cum[i] - cum[i - 1]) || 1;
  const t = (d - cum[i - 1]) / seg;
  const a = route[i - 1], b = route[i] ?? a;
  return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
}
function projectOnRoute(route: LatLon[], cum: number[], pos: LatLon): { progressM: number; offM: number } {
  let best = { progressM: 0, offM: Infinity };
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    // Proyeksi lokal sederhana (meter) cukup untuk segmen jalan pendek.
    const kx = 111320 * Math.cos(pos.lat * Math.PI / 180), ky = 110540;
    const ax = (a.lon - pos.lon) * kx, ay = (a.lat - pos.lat) * ky;
    const bx = (b.lon - pos.lon) * kx, by = (b.lat - pos.lat) * ky;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
    const px = ax + dx * t, py = ay + dy * t;
    const off = Math.hypot(px, py);
    if (off < best.offM) best = { progressM: cum[i - 1] + t * ((cum[i] - cum[i - 1]) || 0), offM: off };
  }
  return best;
}

// Rute memasuki bahaya di depan? Bagian awal yang sudah berada di
// dalam zona (user memang dekat api) tidak dihitung: yang berbahaya
// adalah rute yang KELUAR lalu masuk lagi / menembus zona di depan.
// Tanpa ini, user di dalam radius inti akan selalu "tidak ada rute".
function routeEntersHazard(route: LatLon[], zones: ReturnType<typeof buildHazardZones>): boolean {
  let start = 0;
  while (start < route.length && pointInHazard(route[start], zones)) start++;
  if (start >= route.length) return true; // tidak pernah keluar zona
  if (start === 0) return checkRoute(route, zones).intersects;
  return checkRoute(route.slice(start), zones).intersects;
}

// --- Rekomendasi titik terbaik per pengguna (AI Moderation) ------
// Kandidat HANYA titik terverifikasi tim dari endpoint safe-points.
// Penilaian tiap kandidat memakai data asli yang sama dengan peta:
// zona inti + kerucut asap hazard, titik api FIRMS, fasilitas titik,
// dan jarak garis lurus dari pengguna. Kandidat di dalam zona inti
// api atau kerucut asap DIBUANG dari pilihan (bukan sekadar skor
// rendah): mengarahkan warga ke jalur asap tidak boleh menang oleh
// kedekatan. Skor sisanya titik awal metode sendiri, belum
// terkalibrasi: jauh dari api (dibatasi 10 km) x2, berlawanan arah
// asap +6 / searah asap di luar kerucut -6, fasilitas +1,5 per item
// (maks 4), jarak pengguna -2,5 per km. Alasan dibangun dari faktor
// yang benar-benar dinilai, dalam dua bentuk: angka untuk layar dan
// kata untuk suara Rimba, supaya keduanya menyebut alasan yang sama.
type SafePoint = { id: string | number; name: string; lat: number; lon: number; facilities?: any; distance_km?: number; verified: true };
type ScoredSafePoint = {
  point: SafePoint;
  distUserKm: number;
  nearestFireKm: number | null;
  facilities: string[];
  score: number;
  reason: string;
  reasonWords: string;
  shortReason: string;
};
function facilitiesOf(sp: SafePoint): string[] {
  const f = sp?.facilities;
  if (!f) return [];
  if (Array.isArray(f)) return f.filter(Boolean).map(String);
  if (typeof f === 'string') return f ? [f] : [];
  if (typeof f === 'object') return Object.entries(f).filter(([, v]) => v).map(([k]) => k);
  return [];
}
function bearingDeg(from: LatLon, to: LatLon): number {
  const dLon = (to.lon - from.lon) * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(to.lat * Math.PI / 180);
  const x = Math.cos(from.lat * Math.PI / 180) * Math.sin(to.lat * Math.PI / 180)
    - Math.sin(from.lat * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180) * Math.cos(dLon);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
function angleDiffDeg(a: number, b: number): number {
  return Math.abs(((a - b + 540) % 360) - 180);
}
function scoreSafeCandidates(
  candidates: SafePoint[],
  user: LatLon,
  fires: Hotspot[],
  zones: ReturnType<typeof buildHazardZones>,
  smokeBearing: number | null,
  smokeToward: string | null,
  fireState: 'loading' | 'ok' | 'error',
): { ranked: ScoredSafePoint[]; blockedCount: number } {
  const ranked: ScoredSafePoint[] = [];
  let blockedCount = 0;
  for (const point of candidates) {
    const inCore = zones.some((z) => pointInPolygon(point, z.core));
    const inCone = zones.some((z) => z.cone !== null && pointInPolygon(point, z.cone));
    if (inCore || inCone) { blockedCount += 1; continue; }
    const distUserKm = Number.isFinite(point.distance_km)
      ? Number(point.distance_km)
      : haversineM(user, point) / 1000;
    let nearestFire: Hotspot | null = null;
    let nearestFireKm: number | null = null;
    for (const fire of fires) {
      const d = haversineM(point, fire) / 1000;
      if (nearestFireKm == null || d < nearestFireKm) { nearestFireKm = d; nearestFire = fire; }
    }
    const facilities = facilitiesOf(point);
    // Kedudukan terhadap arah asap dari api terdekat: berlawanan
    // arah tiup paling aman, searah tiup (walau di luar kerucut
    // yang digambar) tetap kena penalti karena asap menuju ke sana.
    let smokeScore = 0;
    let smokePart = '';
    let smokePartWords = '';
    let shortReason = '';
    if (smokeBearing != null && smokeToward && nearestFire) {
      const diff = angleDiffDeg(bearingDeg(nearestFire, point), smokeBearing);
      if (diff >= 135) {
        smokeScore = 6;
        smokePart = `berlawanan arah asap ke ${smokeToward}`;
        shortReason = 'berlawanan arah asap';
      } else if (diff <= 25) {
        smokeScore = -6;
        smokePart = `searah asap ke ${smokeToward} tetapi di luar kerucut asap saat ini`;
        shortReason = 'di luar kerucut asap';
      } else {
        smokePart = `di luar jalur asap ke ${smokeToward}`;
        shortReason = 'di luar jalur asap';
      }
      smokePartWords = smokePart.replace(smokeToward, smokeToward.toLowerCase());
    }
    const score = (nearestFireKm != null ? Math.min(nearestFireKm, 10) * 2 : 0)
      + smokeScore
      + Math.min(facilities.length, 4) * 1.5
      - distUserKm * 2.5;
    const facText = facilities.length
      ? `fasilitas ${facilities.slice(0, 3).join(', ')}${facilities.length > 3 ? ', dan lainnya' : ''}`
      : '';
    const parts: string[] = [];
    const partsWords: string[] = [];
    if (smokePart) { parts.push(smokePart); partsWords.push(smokePartWords); }
    if (nearestFireKm != null) {
      parts.push(`${km1(nearestFireKm)} km dari api terdekat`);
      partsWords.push(`${decimalWords(nearestFireKm)} kilometer dari api terdekat`);
      if (!shortReason) shortReason = nearestFireKm >= 5 ? 'jauh dari api' : 'di luar zona api';
    } else if (fireState === 'ok') {
      parts.push('tidak ada api terdeteksi di sekitar');
      partsWords.push('tidak ada api terdeteksi di sekitar');
      if (!shortReason) shortReason = 'tanpa api dekat';
    } else if (fireState === 'error') {
      parts.push('data api belum termuat, pilihan sementara');
      partsWords.push('data api belum termuat, pilihan sementara');
      if (!shortReason) shortReason = 'pilihan sementara';
    }
    parts.push(`${km1(distUserKm)} km dari lokasimu`);
    partsWords.push(`${decimalWords(distUserKm)} kilometer dari lokasimu`);
    if (facText) { parts.push(facText); partsWords.push(facText); }
    if (!shortReason) shortReason = 'terdekat terverifikasi';
    ranked.push({
      point, distUserKm, nearestFireKm, facilities, score,
      reason: parts.join(', '), reasonWords: partsWords.join(', '), shortReason,
    });
  }
  ranked.sort((a, b) => b.score - a.score || a.distUserKm - b.distUserKm);
  return { ranked, blockedCount };
}

// Suara Rimba realtime: teks persis yang tampil dikirim ke endpoint
// suara ML service dan dibacakan apa adanya, termasuk jarak, nama
// jalan, dan instruksi berikutnya. Bila server gagal/timeout,
// cadangan berurutan: rekaman VO opsi 3 antusias lembut (pilihan
// Fadil 29 Des 2026) di assets/rimba, lalu expo-speech perangkat.
// Catatan di layar menyatakan jujur bila cadangan yang dipakai.
const RIMBA_VOICE_ENDPOINT = 'https://fadilahnuryasin-alertforest-ml.hf.space/voice/speak';
const RIMBA_VO = {
  ringkasan: require('../assets/rimba/rimba-ringkasan-bahaya.mp3'),
  belokKanan: require('../assets/rimba/belok-kanan.mp3'),
  belokKiri: require('../assets/rimba/belok-kiri.mp3'),
  lurusTerus: require('../assets/rimba/lurus-terus.mp3'),
  sebentarBelokKanan: require('../assets/rimba/sebentar-belok-kanan.mp3'),
  sebentarBelokKiri: require('../assets/rimba/sebentar-belok-kiri.mp3'),
  belokKananSekarang: require('../assets/rimba/belok-kanan-sekarang.mp3'),
  belokKiriSekarang: require('../assets/rimba/belok-kiri-sekarang.mp3'),
  putarBalik: require('../assets/rimba/putar-balik.mp3'),
  tibaTitikAman: require('../assets/rimba/tiba-titik-aman.mp3'),
  jauhiAsap: require('../assets/rimba/jauhi-asap.mp3'),
  ruteDialihkan: require('../assets/rimba/rute-dialihkan.mp3'),
  menyimpang: require('../assets/rimba/menyimpang.mp3'),
} as const;
type RimbaVoKey = keyof typeof RIMBA_VO;

// Panah belokan besar ala referensi navigasi: bentuk jalan tebal
// semi-transparan di belakang, panah putih tebal dengan kepala jelas
// di depan, terbaca sekilas sambil bergerak. Style tetap AlertForest:
// jalan lime transparan di atas kartu gradasi hijau hutan.
type ArrowKind = 'right' | 'left' | 'sharpRight' | 'sharpLeft' | 'slightRight' | 'slightLeft' | 'straight' | 'uturn' | 'arrive';
function arrowKind(step?: RouteStep | null): ArrowKind {
  if (!step) return 'straight';
  const mod = step.maneuverMod;
  if (step.maneuverType === 'arrive') return 'arrive';
  if (mod === 'uturn') return 'uturn';
  if (mod === 'sharp right') return 'sharpRight';
  if (mod === 'sharp left') return 'sharpLeft';
  if (mod === 'slight right') return 'slightRight';
  if (mod === 'slight left') return 'slightLeft';
  if (mod.includes('right')) return 'right';
  if (mod.includes('left')) return 'left';
  return 'straight';
}
const ARROW_PATHS: Record<ArrowKind, { road: string; head: string }> = {
  right: { road: 'M34 90 V46 Q34 32 48 32 H70', head: '66,16 94,32 66,48' },
  left: { road: 'M66 90 V46 Q66 32 52 32 H30', head: '34,16 6,32 34,48' },
  sharpRight: { road: 'M32 90 V42 Q32 26 46 32 L70 52', head: '56,38 84,62 52,66' },
  sharpLeft: { road: 'M68 90 V42 Q68 26 54 32 L30 52', head: '44,38 16,62 48,66' },
  slightRight: { road: 'M38 90 C40 62 52 42 68 28', head: '52,22 82,16 74,46' },
  slightLeft: { road: 'M62 90 C60 62 48 42 32 28', head: '48,22 18,16 26,46' },
  straight: { road: 'M50 90 V28', head: '32,34 50,6 68,34' },
  uturn: { road: 'M34 90 V44 Q34 24 52 24 Q70 24 70 44 V60', head: '54,56 70,86 86,56' },
  arrive: { road: 'M50 90 V34', head: '34,40 50,14 66,40' },
};
function TurnArrow({ step, size = 76 }: { step?: RouteStep | null; size?: number }) {
  const kind = arrowKind(step);
  const { road, head } = ARROW_PATHS[kind];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d={road} fill="none" stroke="#8FE63F" strokeOpacity={0.32} strokeWidth={27} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={road} fill="none" stroke="#FFFFFF" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
      <Polygon points={head} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
      {kind === 'arrive' ? <Circle cx={50} cy={88} r={7} fill="#8FE63F" stroke="#FFFFFF" strokeWidth={3} /> : null}
    </Svg>
  );
}

// Frasa VO untuk maneuver langkah saat ini. Jarak langkah OSRM dipakai
// sebagai kedekatan: <=60 m "sekarang", <=200 m "sebentar lagi".
function voKeyForStep(step: RouteStep, distM: number = step.distanceM): RimbaVoKey {
  const mod = step.maneuverMod;
  if (step.maneuverType === 'arrive') return 'tibaTitikAman';
  if (mod === 'uturn') return 'putarBalik';
  const right = mod.includes('right');
  const left = mod.includes('left');
  if (right || left) {
    if (distM <= 60) return right ? 'belokKananSekarang' : 'belokKiriSekarang';
    if (distM <= 200) return right ? 'sebentarBelokKanan' : 'sebentarBelokKiri';
    return right ? 'belokKanan' : 'belokKiri';
  }
  return 'lurusTerus';
}

export default function Critical() {
  // Pintu tenang dari Beranda (?tenang=1): melihat rekomendasi titik
  // aman yang sama tanpa keadaan darurat. Parameter hanya meminta
  // nada tenang; bahaya asli yang terdeteksi tetap mengambil alih
  // tampilan peringatan di bawah, dan modal menyela global tidak
  // dipicu dari sini.
  const params = useLocalSearchParams<{ tenang?: string | string[] }>();
  const tenangDiminta = params.tenang === '1' || (Array.isArray(params.tenang) && params.tenang.includes('1'));
  const [stage, setStage] = useState<'alert' | 'route'>('alert');
  const [rimbaAudio, setRimbaAudio] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechNote, setSpeechNote] = useState('');
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  // Data api/asap asli, bentuk sama seperti pemakaian di Peta:
  // fetchHotspots(place, 50) mengembalikan titik api terurut dari
  // yang terdekat (distanceKm, frpMw), fetchSmokeSpread(place)
  // mengembalikan indeks asap + angin (wind.toward nama arah,
  // wind.speedKmh) atau null bila belum tersedia. Dimuat ulang
  // diam-diam tiap 5 menit selama layar terbuka supaya zona hazard
  // dan jarak api tidak basi; kegagalan muat dinyatakan jujur,
  // tidak diganti angka karangan.
  const [fires, setFires] = useState<Hotspot[]>([]);
  const [smoke, setSmoke] = useState<SmokeResult | null>(null);
  const [fireState, setFireState] = useState<'loading' | 'ok' | 'error'>('loading');
  useEffect(() => {
    let live = true;
    const load = (silent: boolean) => {
      if (!silent) setFireState('loading');
      fetchHotspots(place, 50)
        .then((hs) => { if (live) { setFires(hs); setFireState('ok'); } })
        .catch(() => { if (live && !silent) setFireState('error'); });
      fetchSmokeSpread(place)
        .then((sm) => { if (live) setSmoke(sm); })
        .catch(() => { if (live && !silent) setSmoke(null); });
    };
    load(false);
    const id = setInterval(() => load(true), 5 * 60 * 1000);
    return () => { live = false; clearInterval(id); };
  }, [place.lat, place.lon]);
  // Zona hazard dihitung di sini (bukan hanya untuk peta) karena
  // penilaian kandidat titik aman memakainya. Kerucut asap hanya
  // bila arah angin asli dikenali; tanpa data asap zona inti api
  // tetap ada tanpa kerucut, dan alasan pilihan tidak mengklaim
  // kedudukan terhadap asap.
  const smokeDirIdx = smoke ? DIRS.indexOf(smoke.wind.toward) : -1;
  const smokeBearing = smokeDirIdx >= 0 ? smokeDirIdx * 45 : null;
  const wind = smoke && smokeBearing != null
    ? { towardDeg: smokeBearing, speedKmh: smoke.wind.speedKmh }
    : null;
  const zones = buildHazardZones(fires, wind);
  // Kandidat titik aman ASLI: daftar titik terverifikasi terdekat
  // dari backend Supabase (tabel safe_points, hanya verified=true;
  // usulan warga belum terverifikasi tidak pernah masuk daftar dan
  // AI tidak mengesahkannya). Endpoint lama yang hanya mengembalikan
  // safePoint tunggal tetap diterima sebagai daftar satu kandidat.
  // Bila tidak ada/gagal: keadaan jujur belum ada titik terverifikasi
  // dan tidak ada rute yang digambar atau dimulai.
  const [safeCandidates, setSafeCandidates] = useState<SafePoint[]>([]);
  const [safeFetch, setSafeFetch] = useState<'loading' | 'ok' | 'none'>('loading');
  useEffect(() => {
    let cancelled = false;
    setSafeFetch('loading');
    fetch(`https://jbreprhampqevtjcnyxg.supabase.co/functions/v1/safe-points?lat=${place.lat}&lon=${place.lon}&radiusKm=25&limit=5`)
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        const raw = Array.isArray(j?.safePoints) ? j.safePoints : j?.safePoint ? [j.safePoint] : [];
        const seen = new Set<string>();
        const list = raw.filter((sp: any) => {
          if (!sp || sp.verified !== true || !Number.isFinite(sp.lat) || !Number.isFinite(sp.lon)) return false;
          const key = String(sp.id ?? `${sp.lat},${sp.lon}`);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setSafeCandidates(list);
        setSafeFetch(list.length ? 'ok' : 'none');
      })
      .catch(() => { if (!cancelled) { setSafeCandidates([]); setSafeFetch('none'); } });
    return () => { cancelled = true; };
  }, [place.lat, place.lon]);
  // Pilihan utama + cadangan dinilai ulang tiap data api/asap
  // berubah (muat ulang 5 menit), jadi titik yang baru masuk jalur
  // asap gugur dan cadangan naik. Saat navigasi berjalan pilihan
  // dikunci (lockedSafeId) supaya tujuan tidak berpindah diam-diam
  // di tengah jalan; perpindahan hanya lewat reroute yang
  // mengumumkannya, atau keadaan semua kandidat terblokir.
  const [lockedSafeId, setLockedSafeId] = useState<string | number | null>(null);
  const { ranked: rankedSafe, blockedCount: blockedSafeCount } = scoreSafeCandidates(
    safeCandidates, place, fires, zones, smokeBearing,
    smoke && smokeBearing != null ? smoke.wind.toward : null, fireState,
  );
  const primarySafe = rankedSafe.find((r) => lockedSafeId != null && r.point.id === lockedSafeId)
    ?? rankedSafe[0] ?? null;
  const backupSafe = rankedSafe.find((r) => r.point.id !== primarySafe?.point.id) ?? null;
  const safePoint = primarySafe?.point ?? null;
  const safeStatus: 'loading' | 'verified' | 'none' | 'blocked' = safeFetch === 'loading'
    ? 'loading'
    : safeFetch === 'none' ? 'none'
    : primarySafe ? 'verified' : 'blocked';
  const safe: LatLon | null = safePoint ? { lat: safePoint.lat, lon: safePoint.lon } : null;
  const safeFacilities = primarySafe ? primarySafe.facilities.join(', ') : '';
  const safeName = safePoint?.name || 'titik aman';
  const safeReason = primarySafe?.reason ?? '';
  const safeReasonWords = primarySafe?.reasonWords ?? '';
  const safeShortReason = primarySafe?.shortReason ?? '';
  const [route, setRoute] = useState<{ lat: number; lon: number }[]>([]);
  const [routeInfo, setRouteInfo] = useState('menghitung rute…');
  const [routeKm, setRouteKm] = useState<number | null>(null);
  const [routeMins, setRouteMins] = useState<number | null>(null);
  const [steps, setSteps] = useState<RouteStep[] | null>(null);
  const [stepsError, setStepsError] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  // Navigasi hidup: stepIndex = indeks maneuver BERIKUTNYA yang dituju
  // (0 = depart, jadi mulai dari 1). Posisi user hidup dari GPS
  // expo-location; tanpa GPS posisi tidak bergerak sendiri.
  const [stepIndex, setStepIndex] = useState(1);
  const [userPos, setUserPos] = useState<LatLon>({ lat: place.lat, lon: place.lon });
  const [arrived, setArrived] = useState(false);
  const [gpsNote, setGpsNote] = useState('');
  const [navCenter, setNavCenter] = useState<LatLon>({ lat: place.lat, lon: place.lon });
  const navCenterRef = useRef(navCenter);
  navCenterRef.current = navCenter;
  const announcedRef = useRef<Set<string>>(new Set());
  // Reroute otomatis: menyimpang >60 m beberapa detik, atau rute di
  // depan memasuki zona api/asap. Satu fetch berjalan, cooldown antar
  // reroute, keadaan berhenti+112 bila tidak ada rute aman.
  const [rerouteState, setRerouteState] = useState<'idle' | 'rerouting' | 'no-safe'>('idle');
  const rerouteBusyRef = useRef(false);
  const lastRerouteRef = useRef(0);
  const offSinceRef = useRef<number | null>(null);
  const hazardCheckedRef = useRef<string>('');
  const noSafeAnnouncedRef = useRef(false);
  const startedRef = useRef(false);
  const voiceOnRef = useRef(true);
  voiceOnRef.current = voiceOn;
  // Selama navigasi berjalan rute dimiliki reroute otomatis; efek
  // rute awal di bawah tidak boleh menimpanya saat tujuan berpindah
  // ke cadangan. Pengecualian: rute kosong (semua kandidat sempat
  // terblokir lalu ada yang bebas lagi) dihitung ulang dari posisi
  // hidup supaya tidak ada keadaan tanpa rute yang menggantung.
  const routeLockedRef = useRef(false);
  const routeLenRef = useRef(0);
  routeLenRef.current = route.length;
  const userPosRef = useRef(userPos);
  userPosRef.current = userPos;
  // Rute mengikuti jalan asli lewat OSRM (gratis, OpenStreetMap),
  // dihitung SETELAH titik utama rekomendasi ditentukan. Tanpa
  // titik terverifikasi yang bebas jalur bahaya tidak ada rute
  // palsu: keadaan none/blocked menghapus rute dan menyuruh 112.
  useEffect(() => {
    if (safeStatus === 'loading') return;
    if (safeStatus === 'none' || safeStatus === 'blocked' || !safe) {
      setRoute([]); setSteps(null); setStepsError(false);
      setRouteKm(null); setRouteMins(null);
      setRouteInfo(safeStatus === 'blocked'
        ? 'semua titik aman terverifikasi di jalur api/asap'
        : 'belum ada titik aman terverifikasi di sekitar');
      return;
    }
    if (routeLockedRef.current && routeLenRef.current > 0) return;
    const origin = routeLockedRef.current ? userPosRef.current : place;
    let cancelled = false;
    fetch(`https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${safe.lon},${safe.lat}?overview=full&geometries=geojson&steps=true`)
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        const r0 = j.routes?.[0];
        if (!r0) { setStepsError(true); return; }
        const rawSteps = r0.legs?.[0]?.steps;
        if (Array.isArray(rawSteps) && rawSteps.length) setSteps(rawSteps.map(translateStep));
        else setStepsError(true);
        // Pemulihan rute kosong di tengah navigasi: langkah mulai
        // lagi dari awal rute baru, bukan indeks rute lama.
        if (routeLockedRef.current) { setStepIndex(1); announcedRef.current = new Set(); }
        setRoute(r0.geometry.coordinates.map(([lon, lat]: number[]) => ({ lat, lon })));
        setRouteKm(r0.distance / 1000); setRouteMins(Math.max(1, Math.round(r0.duration / 60)));
        setRouteInfo(`${(r0.distance / 1000).toFixed(1).replace('.', ',')} km · sekitar ${Math.max(1, Math.round(r0.duration / 60))} menit`);
      }).catch(() => { if (!cancelled) setStepsError(true); });
    return () => { cancelled = true; };
  }, [place.lat, place.lon, safeStatus, safe?.lat, safe?.lon]);

  // Masuk tahap rute = mulai navigasi dari awal.
  useEffect(() => {
    if (stage !== 'route') return;
    setStepIndex(1); setArrived(false); setGpsNote('');
    setUserPos({ lat: place.lat, lon: place.lon });
    setNavCenter({ lat: place.lat, lon: place.lon });
    announcedRef.current = new Set(); startedRef.current = false;
    setRerouteState('idle');
    rerouteBusyRef.current = false; offSinceRef.current = null;
    hazardCheckedRef.current = ''; noSafeAnnouncedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const routeCum = useMemo(() => routeCumulative(route), [route]);
  const totalRouteM = routeCum[routeCum.length - 1] ?? 0;

  // GPS hidup expo-location adalah satu-satunya sumber posisi di
  // tahap rute. Izin ditolak / paket tidak ada = catatan jujur,
  // posisi terakhir dipakai, langkah tidak bergerak sendiri (tidak
  // dikarang). Peta mengikuti hanya bila user sudah bergerak cukup
  // jauh dari pusat peta, supaya tidak melompat tiap pembaruan GPS.
  useEffect(() => {
    if (stage !== 'route') return;
    let sub: any = null; let cancelled = false;
    (async () => {
      try {
        const Location = await import('expo-location');
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') {
          if (!cancelled) setGpsNote('Izin lokasi belum diberikan, langkah belum bergerak otomatis. Aktifkan lokasi untuk panduan hidup.');
          return;
        }
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 2000 },
          (loc: any) => {
            if (cancelled) return;
            const pos = { lat: loc.coords.latitude, lon: loc.coords.longitude };
            setUserPos(pos);
            if (haversineM(pos, navCenterRef.current) > 150) setNavCenter(pos);
          },
        );
        if (cancelled) { try { sub?.remove(); } catch {} }
      } catch {
        if (!cancelled) setGpsNote('GPS belum tersedia di perangkat ini, langkah belum bergerak otomatis.');
      }
    })();
    return () => { cancelled = true; try { sub?.remove(); } catch {} };
  }, [stage]);

  // Zona puff asap hazard di sekitar titik api asli, digambar
  // InteractiveMap persis seperti Peta Bahaya (gradasi + puff, tanpa
  // garis keras). Zona yang sama dipakai penilaian kandidat di atas.
  const polygons = zones.flatMap((z: any, i: number) => [
    { id: `core-${i}`, coordinates: z.core, color: '#DC2626', opacity: 0.22 },
    ...(z.cone ? [{ id: `cone-${i}`, coordinates: z.cone, color: '#F97316', opacity: 0.16, dashed: false }] : []),
  ]);
  const markers = [
    ...(safeStatus === 'verified' && safe
      ? [{ id: 'safe', lat: safe.lat, lon: safe.lon, kind: 'safe' as const, label: safeName }]
      : []),
    // Cadangan hanya ditandai di panel peringatan supaya peta
    // navigasi tetap fokus ke tujuan utama.
    ...(stage === 'alert' && backupSafe
      ? [{ id: 'safe-backup', lat: backupSafe.point.lat, lon: backupSafe.point.lon, kind: 'safe' as const, label: `Cadangan: ${backupSafe.point.name}` }]
      : []),
    ...fires.map((h) => ({ id: String(h.id), lat: h.lat, lon: h.lon, kind: 'fire' as const, label: `Api ${km1(h.distanceKm)} km` })),
  ];
  // Keadaan bahaya dari api terdekat asli mengikuti tangga alert:
  // <=3 km Bahaya, <=5 km peringatan keras, <=10 km waspada,
  // selebihnya / tidak ada titik api = tidak ada bahaya dekat.
  // Tone panel mengikuti tangga yang sama seperti Peta (<=5 merah,
  // <=10 amber, selebihnya hijau) tanpa mengarang kedekatan.
  const nearest = fires[0] ?? null;
  const nearDanger = nearest != null && nearest.distanceKm <= 10;
  const tone: 'bahaya' | 'siaga' | 'aman' = fireState === 'error' ? 'siaga'
    : fireState === 'ok' && nearest
      ? nearest.distanceKm <= 5 ? 'bahaya' : nearest.distanceKm <= 10 ? 'siaga' : 'aman'
      : 'aman';
  // Nada tenang hanya berlaku setelah data api termuat dan tidak ada
  // bahaya dekat (<=10 km). Bila api mendekat atau data gagal dimuat,
  // layar kembali ke bahasa peringatan yang jujur seperti semula.
  const tenang = tenangDiminta && fireState === 'ok' && !nearDanger;
  const ladderText = fireState === 'loading' ? 'Memeriksa titik api di sekitarmu…'
    : fireState === 'error' ? 'Data titik api belum bisa dimuat'
    : !nearest ? 'Tidak ada titik api terdeteksi di sekitar'
    : nearest.distanceKm <= 3 ? `Api ${km1(nearest.distanceKm)} km · masuk Bahaya (≤3 km)`
    : nearest.distanceKm <= 5 ? `Api ${km1(nearest.distanceKm)} km · peringatan keras (≤5 km)`
    : nearest.distanceKm <= 10 ? `Api ${km1(nearest.distanceKm)} km · masuk waspada (≤10 km)`
    : `Api terdekat ${km1(nearest.distanceKm)} km · di luar jarak waspada`;
  const smokeText = smoke && smokeBearing != null
    ? `ke ${smoke.wind.toward} · jauhi arah itu`
    : 'Data arah asap belum tersedia';
  const fireChipText = fireState === 'loading' ? 'Mencari titik api…'
    : fireState === 'error' ? 'Data api belum termuat'
    : nearest ? `Api ${km1(nearest.distanceKm)} km`
    : 'Tidak ada api terdeteksi';
  const headline = tenang ? 'Titik aman\nterdekatmu.'
    : fireState === 'loading' ? 'Memeriksa\napi sekitarmu…'
    : fireState === 'error' ? 'Data api\nbelum termuat.'
    : nearDanger && nearest ? `Api ${km1(nearest.distanceKm)} km\ndari lokasimu.`
    : 'Tidak ada bahaya\ndekat.';
  const subText = tenang
    ? safeStatus === 'verified'
      ? `${place.name}. Rekomendasi utamamu ${safeName}${backupSafe ? `, cadangannya ${backupSafe.point.name}` : ''}. Belum perlu bergerak; lihat alasannya dan rutenya untuk berjaga-jaga.`
      : safeStatus === 'loading'
        ? `${place.name}. Sedang menilai titik aman terverifikasi di sekitarmu.`
        : `${place.name}. Belum ada rekomendasi titik aman terverifikasi yang bisa ditampilkan saat ini.`
    : fireState === 'loading'
    ? `${place.name}. Sedang memeriksa titik api dan arah asap di sekitarmu.`
    : fireState === 'error'
      ? `${place.name}. Data titik api belum bisa dimuat, tetap waspada dan jauhi asap yang terlihat.`
      : nearDanger
        ? tone === 'bahaya'
          ? `${place.name}. Bergerak ke titik aman sekarang, jauhi arah asap.`
          : `${place.name}. Siapkan tas, pantau asap, dan bersiap bergerak.`
        : nearest
          ? `${place.name}. Api terdekat ${km1(nearest.distanceKm)} km, di luar jarak waspada. Belum perlu bergerak; rute ke titik aman tetap bisa kamu mulai bila perlu.`
          : `${place.name}. Tidak ada titik api terdeteksi di sekitarmu. Belum perlu bergerak; rute ke titik aman tetap bisa kamu mulai bila perlu.`;
  // Tanda tangan keadaan api/asap: berubah hanya bila data asli
  // berubah, dipakai memicu cek ulang rute terhadap zona hazard.
  const hazardSig = fires.map((h) => `${h.id}:${h.lat.toFixed(4)},${h.lon.toFixed(4)}`).join('|')
    + `#${smoke ? `${smoke.wind.toward}:${Math.round(smoke.wind.speedKmh)}` : 'tanpa-asap'}`;
  const kmText = routeKm != null ? `${routeKm.toFixed(1).replace('.', ',')} km` : '— km';
  const minsText = routeMins != null ? `${routeMins} mnt` : '— mnt';
  const arriveText = routeMins != null ? new Date(Date.now() + routeMins * 60000).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.') : '--.--';
  // Progres hidup di sepanjang rute: posisi GPS diproyeksikan ke
  // garis rute (sekalian jarak menyimpangnya).
  const projection = useMemo(
    () => (route.length > 1 ? projectOnRoute(route, routeCum, userPos) : { progressM: 0, offM: 0 }),
    [route, routeCum, userPos],
  );
  const progressM = projection.progressM;
  const offRouteM = projection.offM;
  const offRoute = stage === 'route' && offRouteM > 60 && !arrived;
  const remainingM = Math.max(0, totalRouteM - progressM);
  const navKmText = totalRouteM > 0 ? `${(remainingM / 1000).toFixed(1).replace('.', ',')} km` : kmText;
  const navMins = routeMins != null && totalRouteM > 0 ? Math.max(0, Math.ceil(routeMins * remainingM / totalRouteM)) : routeMins;
  const navMinsText = navMins != null ? `${navMins} mnt` : minsText;
  const navArriveText = navMins != null ? new Date(Date.now() + navMins * 60000).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.') : arriveText;
  const [rimbaSnapshot, setRimbaSnapshot] = useState('');
  // Player VO Rimba (expo-audio). Satu player aktif; generasi mencegah
  // klip lama lanjut setelah modal ditutup / suara dimatikan.
  const voPlayer = useRef<any>(null);
  const voGen = useRef(0);
  const stopRimbaVoice = async () => {
    voGen.current += 1;
    try { voPlayer.current?.pause(); voPlayer.current?.remove(); } catch {}
    voPlayer.current = null;
    try { const Speech = await import('expo-speech'); Speech.stop(); } catch {}
    setSpeaking(false);
  };
  // Putar rangkaian klip VO berurutan. Bila expo-audio/aset gagal,
  // fallback jujur ke expo-speech dengan catatan di layar.
  const playRimbaVo = async (keys: RimbaVoKey[], fallbackText: string, keepNote = '') => {
    await stopRimbaVoice();
    const gen = voGen.current;
    setSpeaking(true); setSpeechNote(keepNote);
    try {
      const Audio = await import('expo-audio');
      try { await Audio.setAudioModeAsync({ playsInSilentMode: true }); } catch {}
      for (const key of keys) {
        if (voGen.current !== gen) return;
        await new Promise<void>((resolve, reject) => {
          let settled = false;
          const done = (err?: any) => { if (!settled) { settled = true; err ? reject(err) : resolve(); } };
          try {
            const player = Audio.createAudioPlayer(RIMBA_VO[key]);
            voPlayer.current = player;
            const sub = player.addListener('playbackStatusUpdate', (status: any) => {
              if (status?.didJustFinish) { try { sub?.remove(); } catch {} done(); }
            });
            // Pengaman bila event selesai tidak datang.
            setTimeout(() => done(), 30000);
            player.play();
          } catch (e) { done(e); }
        });
        try { voPlayer.current?.remove(); } catch {}
        voPlayer.current = null;
      }
      if (voGen.current === gen) setSpeaking(false);
    } catch {
      if (voGen.current !== gen) return;
      setSpeechNote('Suara realtime dan rekaman VO Rimba gagal diputar, memakai suara perangkat sebagai cadangan.');
      speakText(fallbackText, true);
    }
  };
  const speakText = async (text: string, keepNote = false) => {
    try {
      const Speech = await import('expo-speech');
      Speech.stop();
      setSpeaking(true); if (!keepNote) setSpeechNote('');
      // Suara khas Rimba: pilih suara Indonesia laki-laki yang ada di
      // perangkat, pitch sedikit naik agar terdengar anak laki-laki berani seperti
      // maskot daun, tempo sedikit pelan, dan ucapkan per kalimat dengan
      // jeda alami supaya tidak datar seperti robot.
      let voice: string | undefined;
      try {
        const voices = await Speech.getAvailableVoicesAsync();
        const idVoices = voices.filter((v: any) => (v.language || '').toLowerCase().startsWith('id'));
        const soft = idVoices.find((v: any) => /male|laki|pria|budi|andi|dimas|rizki/i.test(v.name || ''));
        voice = (soft || idVoices[0])?.identifier;
      } catch {}
      const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
      sentences.forEach((sentence, i) => {
        Speech.speak(sentence, {
          language: 'id-ID', voice, pitch: 1.15, rate: 0.98,
          onDone: i === sentences.length - 1 ? () => setSpeaking(false) : undefined,
          onStopped: () => setSpeaking(false),
          onError: () => { setSpeaking(false); setSpeechNote('Suara belum bisa diputar, baca teksnya ya.'); },
        });
      });
    } catch { setSpeaking(false); setSpeechNote('Paket suara belum terpasang, baca teksnya ya.'); }
  };
  // VO realtime: server membacakan teks persis yang tampil. Timeout
  // muat 15 detik (Space gratis bisa tidur), lalu fallback rekaman VO.
  const speakRealtime = async (text: string, fallbackKeys: RimbaVoKey[]) => {
    await stopRimbaVoice();
    const gen = voGen.current;
    setSpeaking(true); setSpeechNote('');
    try {
      const Audio = await import('expo-audio');
      try { await Audio.setAudioModeAsync({ playsInSilentMode: true }); } catch {}
      const uri = `${RIMBA_VOICE_ENDPOINT}?text=${encodeURIComponent(text)}`;
      await new Promise<void>((resolve, reject) => {
        let settled = false;
        let started = false;
        const done = (err?: any) => { if (!settled) { settled = true; err ? reject(err) : resolve(); } };
        try {
          const player = Audio.createAudioPlayer({ uri });
          voPlayer.current = player;
          const sub = player.addListener('playbackStatusUpdate', (status: any) => {
            if (status?.isLoaded || status?.playing) started = true;
            if (status?.error) { try { sub?.remove(); } catch {} done(new Error(String(status.error))); }
            else if (status?.didJustFinish) { try { sub?.remove(); } catch {} done(); }
          });
          setTimeout(() => { if (!started) done(new Error('timeout memuat suara realtime')); }, 15000);
          setTimeout(() => done(), 90000);
          player.play();
        } catch (e) { done(e); }
      });
      try { voPlayer.current?.remove(); } catch {}
      voPlayer.current = null;
      if (voGen.current === gen) setSpeaking(false);
    } catch {
      if (voGen.current !== gen) return;
      try { voPlayer.current?.remove(); } catch {}
      voPlayer.current = null;
      playRimbaVo(fallbackKeys, text, 'Suara realtime server belum terjangkau, memakai rekaman VO Rimba sebagai cadangan.');
    }
  };
  const closeRimba = async () => { await stopRimbaVoice(); setRimbaAudio(false); };
  const curIdx = steps ? Math.min(stepIndex, steps.length - 1) : 0;
  const curStep = steps?.[curIdx] ?? null;
  const nextStep = steps?.[curIdx + 1] ?? null;
  // Jarak tersisa ke maneuver berikutnya: sepanjang rute bila di jalur,
  // garis lurus GPS bila menyimpang.
  const maneuverProgressM = curStep?.lat != null && curStep?.lon != null && route.length > 1
    ? projectOnRoute(route, routeCum, { lat: curStep.lat, lon: curStep.lon }).progressM
    : null;
  const distToManeuverM = curStep == null ? null
    : offRoute && curStep.lat != null && curStep.lon != null
      ? haversineM(userPos, { lat: curStep.lat, lon: curStep.lon })
      : maneuverProgressM != null
        ? Math.max(0, maneuverProgressM - progressM)
        : curStep.distanceM;
  // Teks suara = isi kartu belokan persis, jarak ditulis kata.
  const stepSpeech = curStep
    ? `${fmtDistWords(distToManeuverM ?? curStep.distanceM)}. ${curStep.instruction}${curStep.roadName ? ` ke ${curStep.roadName}` : ''}.${nextStep ? ` Kemudian ${nextStep.instruction.toLowerCase()}, ${fmtDistWords(nextStep.distanceM)}.` : ` Ke ${safeName}.`} Jauhi area merah dan arah asap.`
    : '';
  // Ringkasan Rimba bawah REALTIME: dibangun dari keadaan navigasi
  // saat tombol diketuk / Dengarkan ulang ditekan, bukan ringkasan
  // lama. Teks tampil = snapshot yang sama persis dengan yang
  // dibacakan VO realtime, supaya suara dan teks tidak berbeda saat
  // GPS terus bergerak di belakang modal.
  const arriveWords = (() => {
    const [hh, mm] = navArriveText.split('.');
    const h = Number(hh), m = Number(mm);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return '';
    return `, tiba pukul ${numWords(h)}${m ? ` ${numWords(m)}` : ''}`;
  })();
  const remainingWords = totalRouteM > 0
    ? `Sisa rute ${fmtDistWords(remainingM)}${navMins != null ? `, sekitar ${numWords(navMins)} menit` : ''}${arriveWords}.`
    : 'Rute sedang dihitung.';
  const rimbaSummaryLive = (() => {
    // Jarak api disebut dari posisi hidup user ke titik api asli
    // terdekat, ditulis kata; tanpa api dekat dinyatakan apa adanya.
    const liveFireKm = nearest ? haversineM(userPos, nearest) / 1000 : null;
    const fireWords = fireState === 'loading'
      ? 'Aku sedang memeriksa titik api di sekitarmu.'
      : fireState === 'error'
        ? 'Data titik api belum bisa dimuat, tetap waspada dan jauhi asap yang terlihat.'
        : nearest && liveFireKm != null
          ? liveFireKm <= 10
            ? `Api ${fmtDistWords(liveFireKm * 1000)} dari lokasimu.`
            : `Tidak ada bahaya dekat. Api terdekat ${fmtDistWords(liveFireKm * 1000)} dari lokasimu.`
          : 'Tidak ada titik api terdeteksi di sekitarmu.';
    const smokeWords = smoke && smokeBearing != null
      ? ` Asap bergerak ke ${smoke.wind.toward.toLowerCase()}, jauhi arah itu.`
      : ' Data arah asap belum tersedia, jauhi asap yang terlihat.';
    const head = `Halo, aku Rimba. ${fireWords}${smokeWords}`;
    // Rimba menyebut alasan pilihan yang sama dengan detail layar
    // (bentuk kata), plus cadangan bila ada, supaya pengguna tahu
    // kenapa tujuan itu yang dipilih dan ke mana bila tertutup.
    const tail = safeStatus === 'verified'
      ? `Tujuanmu ${safeName}, titik aman terverifikasi tim. Dipilih karena ${safeReasonWords}.${backupSafe ? ` Cadangannya ${backupSafe.point.name} bila tujuan utama tertutup.` : ''} Bila rute tertutup api, berhenti dan hubungi satu satu dua.`
      : safeStatus === 'blocked'
        ? 'Semua titik aman terverifikasi di sekitarmu sedang berada di jalur api atau asap, jadi aku tidak membuat rute ke sana. Berhenti di tempat terbuka yang aman dan hubungi satu satu dua.'
        : 'Belum ada titik aman terverifikasi di sekitarmu. Berhenti di tempat terbuka yang aman dan hubungi satu satu dua.';
    if (safeStatus === 'none' || safeStatus === 'blocked') return `${head} ${tail}`;
    if (safeStatus === 'loading') return `${head} Sedang menilai titik aman terverifikasi terdekat melawan arah asap. Tetap jauhi arah asap.`;
    if (rerouteState === 'no-safe') return `${head} Tidak ada rute aman menjauhi api dan asap. Berhenti di tempat terbuka yang aman, dan hubungi satu satu dua. ${tail}`;
    if (rerouteState === 'rerouting') return `${head} Rute sedang dihitung ulang menjauhi asap. Tetap jauhi arah asap. ${remainingWords} ${tail}`;
    if (arrived) return `${head} Kamu sudah sampai di titik aman. ${remainingWords} Tetap waspada. ${tail}`;
    if (offRoute) return `${head} Kamu menyimpang ${fmtDistWords(offRouteM)} dari garis rute. Kembali ke garis hijau, jauhi arah asap. ${remainingWords} ${tail}`;
    if (curStep) {
      const road = curStep.roadName ? ` ke ${curStep.roadName}` : '';
      const then = nextStep ? ` Kemudian ${nextStep.instruction.toLowerCase()}, ${fmtDistWords(nextStep.distanceM)}.` : '';
      return `${head} ${fmtDistWords(distToManeuverM ?? curStep.distanceM)} lagi, ${curStep.instruction.toLowerCase()}${road}.${then} ${remainingWords} ${tail}`;
    }
    return `${head} ${stepsError ? 'Langkah belokan belum tersedia, ikuti garis rute hijau ke titik aman.' : 'Langkah rute sedang dihitung.'} ${remainingWords} ${tail}`;
  })();
  const rimbaFallbackKeys: RimbaVoKey[] = arrived
    ? ['tibaTitikAman', 'jauhiAsap']
    : offRoute
      ? ['menyimpang', 'jauhiAsap']
      : curStep
        ? [voKeyForStep(curStep, distToManeuverM ?? curStep.distanceM), 'jauhiAsap']
        : ['ringkasan'];
  const speakRimba = () => {
    const text = rimbaSummaryLive;
    setRimbaSnapshot(text);
    speakRealtime(text, rimbaFallbackKeys);
  };
  const openRimba = () => {
    setRimbaSnapshot(rimbaSummaryLive);
    setRimbaAudio(true);
    setTimeout(speakRimba, 350);
  };
  const toggleVoice = async () => {
    if (voiceOn) await stopRimbaVoice();
    setVoiceOn(!voiceOn);
  };
  // Ketuk kartu belokan: Rimba membacakan teks kartu persis secara
  // realtime; rekaman VO maneuver + jauhi asap hanya cadangan.
  const speakStep = () => {
    if (!voiceOn || !curStep) return;
    speakRealtime(stepSpeech, [voKeyForStep(curStep, distToManeuverM ?? curStep.distanceM), 'jauhiAsap']);
  };
  // --- Reroute otomatis -------------------------------------------------
  // Ambil rute OSRM dari posisi saat ini (opsional lewat waypoint
  // penghindar) ke titik tujuan (utama atau cadangan). Mengembalikan
  // null bila gagal.
  const fetchOsrmRoute = async (from: LatLon, via?: LatLon, dest: LatLon | null = safe) => {
    if (!dest) return null;
    const coords = via
      ? `${from.lon},${from.lat};${via.lon},${via.lat};${dest.lon},${dest.lat}`
      : `${from.lon},${from.lat};${dest.lon},${dest.lat}`;
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`);
    const j = await res.json();
    const r0 = j.routes?.[0];
    if (!r0?.geometry?.coordinates?.length) return null;
    const rawSteps = (r0.legs ?? []).flatMap((leg: any) => leg.steps ?? []);
    return {
      route: r0.geometry.coordinates.map(([lon, lat]: number[]) => ({ lat, lon })) as LatLon[],
      steps: rawSteps.length ? rawSteps.map(translateStep) : null,
      km: r0.distance / 1000,
      mins: Math.max(1, Math.round(r0.duration / 60)),
    };
  };
  const applyReroute = (data: NonNullable<Awaited<ReturnType<typeof fetchOsrmRoute>>>, from: LatLon, reason: 'deviate' | 'hazard', announcePrefix?: string) => {
    setRoute(data.route);
    if (data.steps) { setSteps(data.steps); setStepsError(false); }
    setRouteKm(data.km); setRouteMins(data.mins);
    setRouteInfo(`${data.km.toFixed(1).replace('.', ',')} km · sekitar ${data.mins} menit`);
    setStepIndex(1);
    setUserPos(from);
    setNavCenter({ lat: from.lat, lon: from.lon });
    announcedRef.current = new Set(); startedRef.current = true;
    hazardCheckedRef.current = '';
    setRerouteState('idle');
    const first = data.steps?.[1] ?? data.steps?.[0];
    const firstText = first
      ? ` ${fmtDistWords(first.distanceM)} lagi, ${first.instruction.toLowerCase()}${first.roadName ? ` ke ${first.roadName}` : ''}.`
      : ' Ikuti garis rute hijau yang baru.';
    const text = announcePrefix
      ? `${announcePrefix}${firstText} Jauhi arah asap.`
      : reason === 'deviate'
        ? `Kamu menyimpang, rute dihitung ulang.${firstText} Jauhi arah asap.`
        : `Rute dialihkan menjauhi asap.${firstText} Jauhi area merah dan arah asap.`;
    if (voiceOnRef.current) {
      speakRealtime(text, reason === 'deviate' ? ['menyimpang', 'ruteDialihkan', 'jauhiAsap'] : ['ruteDialihkan', 'jauhiAsap']);
    }
  };
  const enterNoSafeRoute = () => {
    setRerouteState('no-safe');
    if (voiceOnRef.current && !noSafeAnnouncedRef.current) {
      noSafeAnnouncedRef.current = true;
      speakRealtime('Tidak ada rute aman menjauhi api dan asap. Berhenti di tempat terbuka yang aman, dan hubungi satu satu dua.', ['jauhiAsap']);
    }
  };
  const reroute = async (reason: 'deviate' | 'hazard') => {
    if (rerouteBusyRef.current || arrived || stage !== 'route') return;
    const now = Date.now();
    if (now - lastRerouteRef.current < 15000) return; // cooldown anti berulang
    rerouteBusyRef.current = true;
    lastRerouteRef.current = now;
    setRerouteState('rerouting');
    const from = userPos;
    try {
      // Semua kandidat terverifikasi di jalur bahaya (atau tidak
      // ada): jangan memaksa rute, berhenti + 112.
      if (!primarySafe) { enterNoSafeRoute(); return; }
      // Tujuan dicoba berurutan: utama dulu, lalu cadangan bila rute
      // ke utama tidak ada yang aman. Perpindahan tujuan selalu
      // diumumkan Rimba beserta alasannya, tidak diam-diam.
      const destinations = backupSafe ? [primarySafe, backupSafe] : [primarySafe];
      for (const dest of destinations) {
        const destPoint = { lat: dest.point.lat, lon: dest.point.lon };
        if (pointInHazard(destPoint, zones)) continue;
        const switched = lockedSafeId != null && dest.point.id !== lockedSafeId;
        const announcePrefix = !switched ? undefined
          : dest === primarySafe
            ? `Tujuan utama masuk jalur bahaya, pindah ke ${dest.point.name}, titik aman terverifikasi. Dipilih karena ${dest.reasonWords}.`
            : `Rute ke tujuan utama tidak aman, pindah ke cadangan ${dest.point.name}, titik aman terverifikasi. Dipilih karena ${dest.reasonWords}.`;
        const direct = await fetchOsrmRoute(from, undefined, destPoint).catch(() => null);
        if (direct && !routeEntersHazard(direct.route, zones)) {
          if (switched) setLockedSafeId(dest.point.id);
          applyReroute(direct, from, reason, announcePrefix);
          return;
        }
        // Rute langsung gagal / memasuki zona: coba waypoint
        // penghindar bertingkat kedua sisi api, tiap kandidat
        // dicek ulang sebelum dipakai.
        const hit = direct ? checkRoute(direct.route, zones) : null;
        const zone = zones[hit?.hitZoneIndex ?? 0];
        if (zone) {
          for (const via of avoidWaypointCandidates(from, zone)) {
            const cand = await fetchOsrmRoute(from, via, destPoint).catch(() => null);
            if (cand && !routeEntersHazard(cand.route, zones)) {
              if (switched) setLockedSafeId(dest.point.id);
              applyReroute(cand, from, reason, announcePrefix);
              return;
            }
          }
        }
      }
      enterNoSafeRoute();
    } finally {
      rerouteBusyRef.current = false;
    }
  };
  const rerouteRef = useRef(reroute);
  rerouteRef.current = reroute;
  // Pemicu 1: menyimpang >60 m selama >=3 detik berturut-turut.
  useEffect(() => {
    if (stage !== 'route' || arrived || rerouteState !== 'idle') { offSinceRef.current = null; return; }
    if (offRouteM <= 60) { offSinceRef.current = null; return; }
    if (offSinceRef.current == null) offSinceRef.current = Date.now();
    if (Date.now() - offSinceRef.current >= 3000) {
      offSinceRef.current = null;
      rerouteRef.current('deviate');
    }
  }, [stage, arrived, rerouteState, offRouteM, userPos]);
  // Pemicu 2: segmen rute di depan memasuki zona api/asap. Dicek sekali
  // per rute + keadaan data api/asap (kunci dari ujung+panjang rute
  // dan tanda tangan hazard) agar tidak berulang, tetapi titik api
  // baru yang muncul di jalur rute tetap memicu hitung ulang.
  useEffect(() => {
    if (stage !== 'route' || arrived || rerouteState !== 'idle' || route.length < 2 || totalRouteM <= 0) return;
    const key = `${route.length}:${route[0].lat.toFixed(5)},${route[0].lon.toFixed(5)}:${route[route.length - 1].lat.toFixed(5)},${route[route.length - 1].lon.toFixed(5)}:${Math.round(totalRouteM)}:${hazardSig}`;
    if (hazardCheckedRef.current === key) return;
    hazardCheckedRef.current = key;
    const ahead: LatLon[] = [pointAlongRoute(route, routeCum, progressM)];
    route.forEach((pt, i) => { if (routeCum[i] > progressM) ahead.push(pt); });
    if (ahead.length > 1 && routeEntersHazard(ahead, zones)) {
      rerouteRef.current('hazard');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, arrived, rerouteState, route, totalRouteM, hazardSig]);
  // Suara Rimba OTOMATIS (keputusan terkunci): tanpa ditekan, sekali
  // per ambang per langkah. Ketuk kartu hanya mengulang, tombol
  // speaker mematikan. Langkah pindah saat <25 m dari maneuver atau
  // posisi melewatinya (progres >= titik maneuver => jarak 0).
  useEffect(() => {
    if (stage !== 'route' || !steps || !curStep || distToManeuverM == null || arrived) return;
    const road = curStep.roadName ? ` ke ${curStep.roadName}` : '';
    const instrLower = curStep.instruction.toLowerCase();
    const announce = (key: string, text: string, fallback: RimbaVoKey[]) => {
      if (!voiceOnRef.current || announcedRef.current.has(key)) return;
      announcedRef.current.add(key);
      speakRealtime(text, fallback);
    };
    if (distToManeuverM <= 25) {
      if (curStep.maneuverType === 'arrive') {
        announce(`${curIdx}:arrive`, `Kamu sudah sampai di ${safeName}. Tetap waspada, jauhi arah asap.`, ['tibaTitikAman']);
        setArrived(true);
        return;
      }
      const nowText = curStep.maneuverMod === 'uturn'
        ? `Putar balik sekarang bila aman.${nextStep ? ` Kemudian ${nextStep.instruction.toLowerCase()}, ${fmtDistWords(nextStep.distanceM)}.` : ''}`
        : `${curStep.instruction} sekarang${road}.${nextStep ? ` Kemudian ${nextStep.instruction.toLowerCase()}, ${fmtDistWords(nextStep.distanceM)}.` : ''} Jauhi arah asap.`;
      announce(`${curIdx}:now`, nowText, [voKeyForStep(curStep, 0), 'jauhiAsap']);
      // Segmen berikutnya pendek: pengingat 300 m-nya sudah tercakup
      // kalimat "Kemudian ..." di atas, jangan tumpang tindih.
      if (nextStep && nextStep.distanceM <= 300) announcedRef.current.add(`${curIdx + 1}:300`);
      setStepIndex(curIdx + 1);
      setNavCenter({ lat: userPos.lat, lon: userPos.lon });
      return;
    }
    if (!voiceOn) return;
    if (!startedRef.current) {
      startedRef.current = true;
      const depart = steps[0]?.instruction ?? 'Berangkat mengikuti rute';
      const firstText = curStep.maneuverType === 'arrive'
        ? `${depart}. Ikuti rute hijau, ${fmtDistWords(distToManeuverM)} lagi ke titik aman. Jauhi area merah dan arah asap.`
        : `${depart}. ${fmtDistWords(distToManeuverM)} lagi, ${instrLower}${road}. Jauhi area merah dan arah asap.`;
      announce('start', firstText, [voKeyForStep(curStep, distToManeuverM), 'jauhiAsap']);
      if (distToManeuverM <= 300) announcedRef.current.add(`${curIdx}:300`);
      if (distToManeuverM <= 50) announcedRef.current.add(`${curIdx}:50`);
      return;
    }
    if (distToManeuverM <= 50) {
      announcedRef.current.add(`${curIdx}:300`);
      announce(`${curIdx}:50`, `Sebentar lagi, ${instrLower}${road}.`, [voKeyForStep(curStep, 50)]);
    } else if (distToManeuverM <= 300) {
      announce(`${curIdx}:300`, `${fmtDistWords(distToManeuverM)} lagi, ${instrLower}${road}. Jauhi arah asap.`,
        [voKeyForStep(curStep, distToManeuverM), 'jauhiAsap']);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, steps, curIdx, distToManeuverM, voiceOn, arrived]);

  if (stage === 'route') {
    return (
      <View style={st.full}>
        <InteractiveMap variant="mono3d" center={navCenter} zoom={14.5} mode="3d-nav"
          userLocation={userPos} route={route} turnPoint={curStep?.lat != null && curStep?.lon != null ? { lat: curStep.lat, lon: curStep.lon, bearing: curStep.bearingBefore ?? curStep.bearing ?? 0, kind: arrowKind(curStep) } : null}
          polygons={polygons} markers={markers}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />

        {/* Kartu belokan besar di atas peta: maneuver berikutnya dari
            langkah asli OSRM, jarak tersisa hidup. Rimba bersuara
            otomatis per ambang; ketuk kartu hanya mengulang. */}
        <FadeIn>
          <Pressable onPress={speakStep}
            accessibilityRole="button"
            accessibilityLabel={curStep ? `Instruksi belokan: ${curStep.instruction}, ${fmtDist(distToManeuverM ?? curStep.distanceM)}. Ketuk untuk dengar Rimba` : 'Langkah belokan belum tersedia'}>
            <LinearGradient colors={['#064E3B', '#0B2E23']} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={st.turnCard}>
              <View style={st.turnArrow}>
                <TurnArrow step={curStep} size={76} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                {curStep ? (
                  <>
                    <Text style={st.turnDist}>{arrived ? 'Tiba' : fmtDist(distToManeuverM ?? curStep.distanceM)}</Text>
                    <Text style={st.turnInstr} numberOfLines={2}>{arrived ? 'Kamu sudah di titik aman' : rerouteState === 'no-safe' ? 'Berhenti, hubungi 112' : rerouteState === 'rerouting' ? 'Menghitung rute baru…' : offRoute ? 'Kamu menyimpang dari rute' : `${curStep.instruction}${curStep.roadName ? ` · ${curStep.roadName}` : ''}`}</Text>
                    {rerouteState === 'no-safe' ? (
                      <Text style={st.navWarn} numberOfLines={2}>Tidak ada rute aman menjauhi api dan asap. Berhenti di tempat terbuka yang aman, hubungi 112.</Text>
                    ) : rerouteState === 'rerouting' ? (
                      <Text style={st.navWarn} numberOfLines={2}>Rimba menghitung rute baru yang aman, tetap jauhi arah asap.</Text>
                    ) : offRoute ? (
                      <Text style={st.navWarn} numberOfLines={2}>Posisimu {fmtDist(offRouteM)} dari garis rute. Rute dihitung ulang otomatis, jauhi arah asap.</Text>
                    ) : gpsNote ? (
                      <Text style={st.navWarn} numberOfLines={2}>{gpsNote}</Text>
                    ) : null}
                    {nextStep ? (
                      <View style={st.thenRow}>
                        <Text style={st.thenLabel}>Kemudian</Text>
                        <TurnArrow step={nextStep} size={30} />
                        <Text style={st.turnNext} numberOfLines={1}>{nextStep.instruction.toLowerCase()} · {fmtDist(nextStep.distanceM)}</Text>
                      </View>
                    ) : (
                      <Text style={st.turnNext} numberOfLines={1}>{tenang ? `Ke ${safeName}` : `Ke ${safeName} · jauhi arah asap`}</Text>
                    )}
                  </>
                ) : (
                  <>
                    <Text style={st.turnInstr}>{safeStatus === 'blocked' ? 'Semua titik aman di jalur bahaya' : safeStatus === 'none' ? 'Belum ada titik aman terverifikasi' : safeStatus === 'loading' ? 'Menilai titik aman terverifikasi…' : stepsError ? 'Langkah belokan belum tersedia' : 'Menghitung langkah rute…'}</Text>
                    <Text style={st.turnNext} numberOfLines={2}>{safeStatus === 'blocked' ? 'Semua titik aman terverifikasi sedang di jalur api/asap. Berhenti di tempat terbuka yang aman, hubungi 112.' : safeStatus === 'none' ? 'Di sekitarmu belum ada titik aman terverifikasi tim. Berhenti di tempat terbuka yang aman, hubungi 112.' : stepsError ? 'Ikuti garis rute hijau ke titik aman, jauhi area merah dan arah asap.' : routeInfo}</Text>
                  </>
                )}
              </View>
              <Pressable style={st.voiceToggle} onPress={toggleVoice} hitSlop={8}
                accessibilityRole="button" accessibilityLabel={voiceOn ? 'Matikan suara Rimba' : 'Nyalakan suara Rimba'}>
                <Feather name={voiceOn ? 'volume-2' : 'volume-x'} size={18} color="#fff" />
              </Pressable>
            </LinearGradient>
          </Pressable>
        </FadeIn>

        {/* Kompas asap hanya bila arah angin asli tersedia; tanpa
            data asap tidak ada arah yang ditampilkan. */}
        {smoke && smokeBearing != null ? (
          <SmokeCompass bearing={smokeBearing} toward={smoke.wind.toward} top={232} side="right" />
        ) : null}

        <View style={st.routeSheet}>
          <DraggableDetail><DetailRows ladderText={ladderText} smokeText={smokeText} safeStatus={safeStatus} safeName={safeName} safeFacilities={safeFacilities} safeReason={safeReason} backupName={backupSafe?.point.name ?? ''} backupReason={backupSafe?.reason ?? ''} blockedCount={blockedSafeCount} tenang={tenang} /></DraggableDetail>
          <View style={st.navBar}>
            <Pressable style={st.navCircle} onPress={() => { routeLockedRef.current = false; setLockedSafeId(null); setStage('alert'); }}
              accessibilityRole="button" accessibilityLabel={tenang ? 'Tutup rute, kembali ke panel titik aman' : 'Tutup rute, kembali ke panel peringatan'}>
              <Feather name="x" size={24} color="#fff" />
            </Pressable>
            <View style={st.navCenter}>
              <View style={st.navTimeRow}>
                <Text style={st.navTime}>{navMinsText}</Text>
                <MaterialCommunityIcons name="leaf" size={20} color="#8FE63F" />
              </View>
              <Text style={st.navSub}>{navKmText} · tiba {navArriveText}</Text>
            </View>
            <Pressable style={st.navCircle} onPress={openRimba}
              accessibilityRole="button" accessibilityLabel="Bicara dengan Rimba, dengarkan ringkasan keselamatan">
              <Image source={require('../assets/rimba.png')} style={st.navRimba} resizeMode="cover" />
            </Pressable>
          </View>
        </View>
        <Modal visible={rimbaAudio} transparent animationType="slide" onRequestClose={closeRimba}>
          <View style={st.audioBackdrop}>
            <LinearGradient colors={['#064E3B', '#0B2E23']} start={{x:0,y:0}} end={{x:0.4,y:1}} style={st.audioCard}>
              <View style={st.audioPill}><Feather name="volume-2" size={13} color="#fff" /><Text style={st.audioPillText}>RIMBA AUDIO NAVIGASI</Text></View>
              <Image source={require('../assets/rimba.png')} style={st.audioRimba} resizeMode="cover" accessibilityLabel="Rimba" />
              <Text style={st.audioTitle}>{speaking ? 'Rimba sedang bicara…' : 'Halo, aku Rimba'}</Text>
              <Text style={st.audioBody}>{rimbaSnapshot || rimbaSummaryLive}</Text>
              <Text style={st.audioNote}>Informasi Rimba realtime dari keadaan navigasi saat ini, dibacakan persis seperti teks di atas. Dengarkan ulang membaca data terbaru. Bila server belum terjangkau, rekaman VO Rimba jadi cadangan. Pengenalan suara untuk bertanya balik belum aktif.</Text>
              {speechNote ? <Text style={st.audioWarn}>{speechNote}</Text> : null}
              <Pressable style={st.audioPrimary} onPress={speakRimba} accessibilityRole="button" accessibilityLabel="Dengarkan ulang ringkasan Rimba">
                <Feather name="volume-2" size={18} color="#064E3B" /><Text style={st.audioPrimaryText}>Dengarkan ulang</Text>
              </Pressable>
              <Pressable onPress={closeRimba} accessibilityRole="button" accessibilityLabel="Tutup Rimba audio">
                <Text style={st.audioClose}>Tutup, kembali ke rute</Text>
              </Pressable>
            </LinearGradient>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={st.page}>
      <LinearGradient colors={(tone === 'bahaya' ? ['#7A1E16', '#C2410C', '#F4F3ED'] : tone === 'siaga' ? ['#7A4A00', '#FFB800', '#F4F3ED'] : ['#064E3B', '#15803D', '#F4F3ED']) as any} locations={[0, 0.62, 1]}
        start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={st.hero}>
        <View pointerEvents="none" style={st.leafTexture}>
          <MaterialCommunityIcons name="leaf" size={150} color="#FFFFFF" />
        </View>
        <View style={st.heroTop}>
          <View style={st.brandPill}>
            <Image source={require('../assets/logo.png')} style={st.logo} resizeMode="contain" />
            <Text style={st.brand}>AlertForest</Text>
          </View>
          <View style={st.pillRight}>
            <View style={[st.critDot, { backgroundColor: tone === 'bahaya' ? '#E52421' : tone === 'siaga' ? '#D99A16' : '#15803D' }]} />
            <Text style={[st.pillRightText, { color: tone === 'bahaya' ? '#B42318' : tone === 'siaga' ? '#7A4A00' : '#064E3B' }]}>{tenang ? 'TITIK AMAN TERDEKAT' : fireState === 'loading' ? 'MEMERIKSA' : fireState === 'error' ? 'DATA BELUM TERMUAT' : tone === 'bahaya' ? 'BAHAYA' : tone === 'siaga' ? 'WASPADA' : 'TIDAK ADA BAHAYA DEKAT'}</Text>
            <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Tutup">
              <Feather name="chevron-down" size={18} color={C.ink} />
            </Pressable>
          </View>
        </View>
        <View style={st.heroRow}>
          <View style={{ flex: 1 }}>
            <Text style={st.headline}>{headline}</Text>
            <View style={st.subPill}><Text style={st.sub}>{subText}</Text></View>
          </View>
          <Image source={tone === 'bahaya' ? require('../assets/rimba-semi3d-bahaya.png') : tone === 'siaga' ? require('../assets/rimba-semi3d-siaga.png') : require('../assets/rimba-semi3d-aman.png')} style={st.maskot} resizeMode="contain"
            accessibilityLabel={tone === 'aman' ? 'Rimba memberi jempol, tidak ada bahaya dekat' : 'Rimba melarang mendekati api'} />
        </View>
      </LinearGradient>

      <View style={st.map}>
        <InteractiveMap variant="mono3d" center={safe ? { lat: (place.lat + safe.lat) / 2, lon: (place.lon + safe.lon) / 2 } : { lat: place.lat, lon: place.lon }} zoom={nearest && nearest.distanceKm <= 5 ? 13.5 : nearest && nearest.distanceKm <= 10 ? 12 : 11.5} mode="2d"
          userLocation={{ lat: place.lat, lon: place.lon }} route={route}
          polygons={polygons} markers={markers}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      </View>

      <FadeIn delay={80}>
        <View style={st.bottom}>
          <DraggableDetail><DetailRows ladderText={ladderText} smokeText={smokeText} safeStatus={safeStatus} safeName={safeName} safeFacilities={safeFacilities} safeReason={safeReason} backupName={backupSafe?.point.name ?? ''} backupReason={backupSafe?.reason ?? ''} blockedCount={blockedSafeCount} tenang={tenang} /></DraggableDetail>
          <View style={st.infoRow}>
            <View style={st.infoChip}>
              <MaterialCommunityIcons name="shield-check" size={15} color={GREEN} />
              <Text style={st.infoChipText} numberOfLines={1}>{safeStatus === 'verified' ? `${safeName} · ${safeShortReason}` : safeStatus === 'loading' ? 'Menilai titik aman…' : safeStatus === 'blocked' ? 'Semua titik aman di jalur bahaya' : 'Belum ada titik aman terverifikasi'}</Text>
            </View>
            <View style={[st.infoChip, nearDanger && st.infoChipDanger]}>
              <MaterialCommunityIcons name="fire" size={15} color={nearDanger ? '#B42318' : GREEN} />
              <Text style={[st.infoChipText, nearDanger && { color: '#B42318' }]} numberOfLines={1}>{fireChipText}</Text>
            </View>
          </View>
          {safeStatus === 'none' || safeStatus === 'blocked' ? (
            <View style={[st.startBtn, { backgroundColor: tenang ? '#5B6B62' : '#7A1E16' }]}>
              <Feather name={tenang ? 'shield' : 'phone-call'} size={20} color="#fff" />
              <Text style={st.startText}>{tenang ? (safeStatus === 'blocked' ? 'Titik terverifikasi sedang di jalur asap' : 'Belum ada titik aman terverifikasi di sekitarmu') : safeStatus === 'blocked' ? 'Semua titik aman di jalur bahaya · hubungi 112' : 'Belum ada titik aman terverifikasi · hubungi 112'}</Text>
            </View>
          ) : (
            <Pressable onPress={() => { if (safeStatus !== 'loading' && primarySafe) { setLockedSafeId(primarySafe.point.id); routeLockedRef.current = true; setStage('route'); } }} accessibilityRole="button" accessibilityLabel={tenang ? `Lihat rute ke ${safeName}` : 'Mulai rute ke titik aman'}>
              <LinearGradient colors={['#15803D', '#064E3B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.startBtn}>
                <Feather name="navigation" size={20} color="#fff" />
                <Text style={st.startText}>{safeStatus === 'loading' ? 'Menilai titik aman terverifikasi…' : tenang ? `Lihat rute ke ${safeName}` : `Mulai rute ke ${safeName}`}</Text>
              </LinearGradient>
            </Pressable>
          )}
        </View>
      </FadeIn>
    </View>
  );
}


// Bottom sheet draggable sungguhan: seret handle ke atas untuk detail
// secukupnya, ke bawah untuk ringkas. Snap dua posisi, tombol utama
// selalu terjangkau karena detail membuka di atas tombol.
function DraggableDetail({ children }: { children: React.ReactNode }) {
  const h = useRef(new Animated.Value(0)).current;
  const open = useRef(false);
  const start = useRef(0);
  const DETAIL_H = 264;
  const snap = (toOpen: boolean) => {
    open.current = toOpen;
    Animated.spring(h, { toValue: toOpen ? DETAIL_H : 0, useNativeDriver: false, speed: 14, bounciness: 4 }).start();
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 4,
    onPanResponderGrant: () => { start.current = open.current ? DETAIL_H : 0; },
    onPanResponderMove: (_e, g) => {
      h.setValue(Math.max(0, Math.min(DETAIL_H, start.current - g.dy)));
    },
    onPanResponderRelease: (_e, g) => {
      const cur = start.current - g.dy;
      snap(g.vy < -0.4 || cur > DETAIL_H / 2);
    },
  })).current;
  return (
    <View>
      <View {...pan.panHandlers} style={st.handleZone} accessibilityRole="button"
        accessibilityLabel="Seret untuk detail" accessibilityHint="Geser ke atas untuk melihat detail, ke bawah untuk ringkas">
        <View style={st.handle} />
        <Text style={st.handleHint}>Seret untuk detail</Text>
      </View>
      <Animated.View style={{ height: h, overflow: 'hidden' }}>
        <View style={st.detailBox}>{children}</View>
      </Animated.View>
    </View>
  );
}

function DetailRows({ ladderText, smokeText, safeStatus, safeName, safeFacilities, safeReason, backupName, backupReason, blockedCount, tenang }: { ladderText: string; smokeText: string; safeStatus: string; safeName: string; safeFacilities: string; safeReason: string; backupName: string; backupReason: string; blockedCount: number; tenang?: boolean }) {
  // Detail TIDAK mengulang chip/kartu (jarak/waktu rute): isinya konteks
  // lain yang membantu keputusan — tangga alert dari api terdekat asli,
  // arah asap asli, status verifikasi titik aman, alasan rekomendasi
  // titik utama + cadangan, dan darurat. Alasan yang sama disebut
  // Rimba dalam bentuk kata.
  const rows: [string, string][] = [
    [tenang ? 'Keadaan api' : 'Tangga alert', ladderText],
    ['Arah asap', smokeText],
    ['Status titik aman', safeStatus === 'verified' ? `${safeName} · terverifikasi tim${safeFacilities ? ` · ${safeFacilities}` : ''}` : safeStatus === 'loading' ? 'Menilai titik aman terverifikasi…' : safeStatus === 'blocked' ? 'Semua yang terverifikasi di jalur api/asap' : 'Belum ada yang terverifikasi di sekitar'],
    ['Alasan pilihan', safeStatus === 'verified' ? safeReason : safeStatus === 'loading' ? 'Menilai kandidat melawan arah asap…' : safeStatus === 'blocked' ? (tenang ? `${blockedCount} titik terverifikasi sedang di jalur asap` : `${blockedCount} titik terverifikasi gugur di jalur bahaya, hubungi 112`) : 'Tidak ada kandidat terverifikasi'],
    ['Cadangan', backupName ? `${backupName} · ${backupReason}` : safeStatus === 'verified' ? 'Tidak ada cadangan bebas jalur bahaya' : '—'],
    tenang
      ? ['Catatan', 'Rekomendasi berubah mengikuti api dan asap terbaru']
      : ['Darurat', 'Rute tertutup api? Berhenti, hubungi 112'],
  ];
  return (
    <View style={{ gap: 7 }}>
      {rows.map(([k, v]) => (
        <View key={k} style={st.detailRow}>
          <Text style={st.detailKey}>{k}</Text>
          <Text style={st.detailVal} numberOfLines={k === 'Alasan pilihan' || k === 'Cadangan' ? 2 : 1}>{v}</Text>
        </View>
      ))}
    </View>
  );
}

// Kompas asap kecil terpisah, sama seperti Peta: jarum oranye menunjuk
// arah asap, huruf mata angin diam, caption di bawah kompas.
function SmokeCompass({ bearing, toward, top, side = 'left' }: { bearing: number; toward: string; top: number; side?: 'left' | 'right' }) {
  const rot = useRef(new Animated.Value(bearing)).current;
  const shown = useRef(bearing);
  useEffect(() => {
    const delta = ((bearing - shown.current + 540) % 360) - 180;
    const target = shown.current + delta;
    shown.current = target;
    Animated.spring(rot, { toValue: target, useNativeDriver: true, speed: 10, bounciness: 6 }).start();
  }, [bearing, rot]);
  const rotate = rot.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] });
  return (
    <View style={[st.compassWrap, { top }, side === 'right' && st.compassWrapRight]} accessibilityLabel={`Kompas asap, asap bergerak ke ${toward}`}>
      <LinearGradient colors={['#064E3B', '#04382A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.compass}>
        <View pointerEvents="none" style={st.compassLeaf}>
          <MaterialCommunityIcons name="leaf" size={46} color="#FFFFFF" />
        </View>
        <Text style={[st.cardinal, st.cardinalU]}>U</Text>
        <Text style={[st.cardinal, st.cardinalT]}>T</Text>
        <Text style={[st.cardinal, st.cardinalS]}>S</Text>
        <Text style={[st.cardinal, st.cardinalB]}>B</Text>
        <Animated.View style={[st.needle, { transform: [{ rotate }] }]}>
          <View style={st.needleHead} />
          <View style={st.needleTail} />
        </Animated.View>
        <View style={st.compassHub} />
      </LinearGradient>
      <View style={st.compassCaption}>
        <Text style={st.compassCaptionText} numberOfLines={1}>Asap ke {toward}</Text>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F3ED' },
  hero: { paddingTop: 58, paddingHorizontal: 20, paddingBottom: 30, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 16, overflow: 'hidden', shadowColor: '#052E22', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 7, zIndex: 2 },
  leafTexture: { position: 'absolute', left: -24, top: -24, opacity: 0.12 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  brandPill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, shadowColor: '#052E22', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  pillRight: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, shadowColor: '#052E22', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  pillRightText: { fontFamily: F, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, color: '#B42318' },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  maskot: { width: 112, height: 118, marginRight: -8, marginBottom: -24 },
  headline: { fontFamily: F, fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', letterSpacing: -0.5, textShadowColor: 'rgba(60,10,5,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(60,10,5,0.62)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, marginTop: 10 },
  sub: { fontFamily: F, fontSize: 14.5, lineHeight: 21, fontWeight: '600', color: '#fff' },
  logo: { width: 26, height: 26 },
  brand: { fontFamily: F, fontSize: 16, fontWeight: '800', color: GREEN },
  critDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E52421' },
  map: { flex: 1, minHeight: 220, backgroundColor: '#E9E9E6' },
  bottom: { backgroundColor: '#F4F3ED', borderTopLeftRadius: 36, borderTopRightRadius: 36, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32, gap: 10, marginTop: -28, shadowColor: '#052E22', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: -4 }, elevation: 8 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#C9C2AE' },
  handleZone: { alignItems: 'center', gap: 4, paddingTop: 2, paddingBottom: 8 },
  handleHint: { fontFamily: F, fontSize: 11, fontWeight: '700', color: C.muted },
  detailBox: { paddingBottom: 10 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  detailKey: { fontFamily: F, fontSize: 12.5, fontWeight: '800', color: GREEN },
  detailVal: { flex: 1, textAlign: 'right', fontFamily: F, fontSize: 12.5, fontWeight: '600', color: DARK },
  infoRow: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  infoChip: { flex: 1, height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(21,128,61,0.35)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  infoChipDanger: { flex: 1, height: 42, borderColor: 'rgba(220,38,38,0.3)' },
  infoChipText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: DARK },
  startBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 999, height: 60, shadowColor: '#064E3B', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  startText: { fontFamily: F, fontSize: 17, fontWeight: '800', color: '#fff' },
  // Tahap 2: peta penuh + kartu instruksi + sheet bawah krem.
  full: { flex: 1, backgroundColor: '#E9E9E6' },
  instructCard: { position: 'absolute', top: 52, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 28, paddingHorizontal: 16, paddingVertical: 14, shadowColor: '#052E22', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 7 },
  instructIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  instructTitle: { fontFamily: F, fontSize: 17, fontWeight: '800', color: DARK },
  instructSub: { fontFamily: F, fontSize: 13, lineHeight: 18, fontWeight: '600', color: C.muted },
  instructMascot: { width: 52, height: 58, marginRight: -4 },
  turnCard: { position: 'absolute', top: 52, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 28, paddingHorizontal: 18, paddingVertical: 16, shadowColor: '#052E22', shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  turnArrow: { width: 84, height: 84, borderRadius: 26, backgroundColor: 'rgba(143,230,63,0.14)', borderWidth: 1.5, borderColor: 'rgba(143,230,63,0.35)', alignItems: 'center', justifyContent: 'center' },
  thenRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  thenLabel: { fontFamily: F, fontSize: 13, lineHeight: 18, fontWeight: '800', color: '#8FE63F' },
  turnDist: { fontFamily: F, fontSize: 30, lineHeight: 34, fontWeight: '800', color: '#8FE63F' },
  turnInstr: { fontFamily: F, fontSize: 17, lineHeight: 22, fontWeight: '800', color: '#fff' },
  turnNext: { fontFamily: F, fontSize: 13, lineHeight: 18, fontWeight: '600', color: 'rgba(255,255,255,0.78)' },
  navWarn: { fontFamily: F, fontSize: 12.5, lineHeight: 17, fontWeight: '700', color: '#FFD9A8' },
  voiceToggle: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)', backgroundColor: 'rgba(255,255,255,0.10)', alignItems: 'center', justifyContent: 'center' },
  routeSheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#F4F3ED', borderTopLeftRadius: 36, borderTopRightRadius: 36, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 34, gap: 10, shadowColor: '#052E22', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: -4 }, elevation: 8 },
  sheetNote: { fontFamily: F, fontSize: 12.5, lineHeight: 18, color: C.muted, textAlign: 'center' },
  // Bottom bar navigasi ala referensi Google Maps, style AlertForest:
  // X lingkaran kiri, estimasi waktu besar hijau tengah, Rimba kanan.
  navBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: '#0B2E23', borderRadius: 32, paddingHorizontal: 16, paddingVertical: 14, shadowColor: '#052E22', shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  navCircle: { width: 54, height: 54, borderRadius: 27, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)' },
  navRimba: { width: 54, height: 54 },
  navCenter: { flex: 1, alignItems: 'center', gap: 1 },
  navTimeRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  navTime: { fontFamily: F, fontSize: 30, lineHeight: 34, fontWeight: '800', color: '#8FE63F' },
  navSub: { fontFamily: F, fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.82)' },
  audioBackdrop: { flex: 1, backgroundColor: 'rgba(4,32,24,0.62)', justifyContent: 'flex-end', padding: 16 },
  audioCard: { borderRadius: 32, padding: 24, alignItems: 'center', gap: 12 },
  audioPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.32)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  audioPillText: { color: '#fff', fontFamily: F, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  audioRimba: { width: 104, height: 104, borderRadius: 52, borderWidth: 3, borderColor: 'rgba(143,230,63,0.85)' },
  audioTitle: { color: '#fff', fontFamily: F, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  audioBody: { color: 'rgba(255,255,255,0.94)', fontFamily: F, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  audioNote: { color: 'rgba(255,255,255,0.72)', fontFamily: F, fontSize: 12.5, lineHeight: 18, textAlign: 'center' },
  audioWarn: { color: '#FFD9A8', fontFamily: F, fontSize: 12.5, fontWeight: '700', textAlign: 'center' },
  audioPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 999, paddingVertical: 15, alignSelf: 'stretch', marginTop: 4 },
  audioPrimaryText: { color: '#064E3B', fontFamily: F, fontSize: 16, fontWeight: '800' },
  audioClose: { color: 'rgba(255,255,255,0.88)', fontFamily: F, fontSize: 13, fontWeight: '700', paddingVertical: 6 },
  // Kompas asap kecil (acuan Peta, sedikit lebih ramping).
  compassWrap: { position: 'absolute', left: 16, alignItems: 'center', gap: 6 },
  // Tahap full map: kompas kanan di bawah kartu belokan; tidak
  // menimpa kartu instruksi/rute/sheet.
  compassWrapRight: { left: undefined, right: 16 },
  compass: { width: 50, height: 50, borderRadius: 25, borderWidth: 2, borderColor: 'rgba(143,230,63,0.85)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', shadowColor: '#052E22', shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  compassLeaf: { position: 'absolute', left: -12, top: -12, opacity: 0.10 },
  cardinal: { position: 'absolute', fontFamily: F, fontSize: 9.5, fontWeight: '800', color: 'rgba(255,255,255,0.85)' },
  cardinalU: { top: 4, left: 0, right: 0, textAlign: 'center', color: LIME },
  cardinalT: { right: 4, top: 19 },
  cardinalS: { bottom: 4, left: 0, right: 0, textAlign: 'center' },
  cardinalB: { left: 4, top: 19 },
  needle: { width: 10, height: 28, alignItems: 'center', justifyContent: 'center' },
  needleHead: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderBottomWidth: 14, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: '#F97316' },
  needleTail: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 14, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: 'rgba(221,238,227,0.9)' },
  compassHub: { position: 'absolute', width: 11, height: 11, borderRadius: 6, backgroundColor: LIME, borderWidth: 2, borderColor: '#04382A' },
  compassCaption: { backgroundColor: 'rgba(255,255,255,0.94)', borderWidth: 1, borderColor: 'rgba(21,128,61,0.35)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, shadowColor: '#052E22', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  compassCaptionText: { fontFamily: F, fontSize: 11, fontWeight: '700', color: GREEN },
});
