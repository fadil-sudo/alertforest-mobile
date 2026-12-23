import * as Location from 'expo-location';

export type UserPlace = {
  lat: number;
  lon: number;
  name: string; // mis. "Karawang"
  region: string; // mis. "Jawa Barat"
  label: string; // "Karawang, Jawa Barat"
  source: 'gps' | 'manual' | 'fallback';
};

export const FALLBACK_PLACE: UserPlace = {
  lat: -6.2088,
  lon: 106.8456,
  name: 'Jakarta',
  region: 'DKI Jakarta, Indonesia',
  label: 'Jakarta, DKI Jakarta, Indonesia',
  source: 'fallback',
};

const KEY = 'alertforest.place';
// Cache memori: di HP (Expo Go) tidak ada localStorage, jadi tanpa ini lokasi
// hilang antar-layar dan layar detail jatuh ke fallback Harjosari.
let memoryPlace: UserPlace | null = null;

export function loadSavedPlace(): UserPlace | null {
  if (memoryPlace) return memoryPlace;
  try {
    const raw = (globalThis as any).localStorage?.getItem(KEY);
    memoryPlace = raw ? (JSON.parse(raw) as UserPlace) : null;
    return memoryPlace;
  } catch {
    return null;
  }
}

export function savePlace(place: UserPlace) {
  memoryPlace = place;
  try {
    (globalThis as any).localStorage?.setItem(KEY, JSON.stringify(place));
  } catch {}
}

// Nama lama yang gagal geocode ("Lokasi kamu, Indonesia") diperbaiki ulang
// dari koordinatnya, supaya pengguna lama tidak terjebak label generik.
export async function refreshPlaceName(place: UserPlace): Promise<UserPlace> {
  const outsideId = place.lat < -11 || place.lat > 6 || place.lon < 95 || place.lon > 141;
  if (place.name !== 'Lokasi kamu' && !(outsideId && place.region.includes('Indonesia'))) return place;
  const g = await reverseGeocode(place.lat, place.lon);
  if (g.name === 'Lokasi kamu') return place;
  const fixed: UserPlace = { ...place, name: g.name, region: g.region, label: `${g.name}, ${g.region}` };
  savePlace(fixed);
  return fixed;
}

// Koordinat -> nama daerah lewat Nominatim OpenStreetMap (gratis, tanpa key).
export async function reverseGeocode(lat: number, lon: number): Promise<{ name: string; region: string }> {
  // Geocoder bawaan perangkat dulu: di HP jalur ini yang terbukti jalan,
  // layanan web sering gagal diam-diam dan jatuh ke label generik.
  try {
    const [g] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    if (g) {
      const name = g.district || g.subregion || g.city || g.name;
      const region = [g.subregion !== name ? g.subregion : null, g.city !== name ? g.city : null, g.region]
        .filter(Boolean).join(', ');
      if (name) return { name: String(name), region: [region, g.country].filter(Boolean).join(', ') || 'Indonesia' };
    }
  } catch {}
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 5000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&accept-language=id`,
      { headers: { Accept: 'application/json' }, signal: ctl.signal },
    ).finally(() => clearTimeout(t));
    const j: any = await res.json();
    const a = j.address ?? {};
    // Paling spesifik dulu: desa/kelurahan, lalu kecamatan, lalu kabupaten/kota.
    const desa = a.village || a.suburb || a.neighbourhood || a.hamlet;
    const kecamatan = a.district || a.state_district || a.municipality;
    const kab = a.regency || a.county || a.city || a.town;
    const name = desa || kecamatan || kab || 'Lokasi kamu';
    const regionParts = [kecamatan !== name ? kecamatan : null, kab !== name ? kab : null, a.state]
      .filter(Boolean)
      .map((x: string) => String(x).replace(/^Kab /, 'Kab. '));
    const region = [...regionParts, a.country].filter(Boolean).join(', ') || 'Indonesia';
    return { name: String(name), region };
  } catch {
    // Satu percobaan ulang: jaringan HP sering putus sesaat.
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&accept-language=id`,
        { headers: { Accept: 'application/json' } },
      );
      const j: any = await res.json();
      const a = j.address ?? {};
      const name = a.village || a.suburb || a.district || a.regency || a.city || 'Lokasi kamu';
      const region = [a.regency, a.state, a.country].filter(Boolean).join(', ') || 'Indonesia';
      return { name: String(name), region };
    } catch {
      return { name: 'Lokasi kamu', region: 'Indonesia' };
    }
  }
}

// Ambil GPS asli perangkat, lalu nama daerahnya. Gagal -> null (pakai fallback/manual).
export let lastGpsError = '';
let inFlight: Promise<UserPlace | null> | null = null;
// Satu pemilik permintaan GPS: semua pemanggil berbagi promise yang sama,
// jadi auto-detect dan klik tombol tidak berlomba menulis state yang sama.
export function detectGpsPlace(): Promise<UserPlace | null> {
  if (!inFlight) inFlight = detectGpsPlaceOnce().finally(() => { inFlight = null; });
  return inFlight;
}
async function detectGpsPlaceOnce(): Promise<UserPlace | null> {
  try {
    let lat: number, lon: number;
    const nav: any = (globalThis as any).navigator;
    if (nav?.geolocation && typeof window !== 'undefined') {
      const pos: any = await new Promise((resolve, reject) =>
        nav.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 60000,
          maximumAge: 0,
        }),
      );
      lat = pos.coords.latitude;
      lon = pos.coords.longitude;
    } else {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { lastGpsError = 'Izin lokasi ditolak perangkat.'; return null; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      lat = pos.coords.latitude;
      lon = pos.coords.longitude;
    }
    const { name, region } = await reverseGeocode(lat, lon);
    const place: UserPlace = { lat, lon, name, region, label: `${name}, ${region}`, source: 'gps' };
    // Manual menang: cek ulang saat selesai, bukan hanya saat mulai.
    if (loadSavedPlace()?.source !== 'manual') savePlace(place);
    lastGpsError = '';
    return place;
  } catch (e: any) {
    lastGpsError =
      e?.code === 1 ? 'Izin lokasi diblokir browser. Klik ikon gembok di address bar → Location → Allow, lalu Try Again.'
      : e?.code === 2 ? 'Posisi tidak tersedia dari perangkat (GPS/Wi-Fi location mati).'
      : e?.code === 3 ? 'GPS tidak menjawab dalam 60 detik. Coba lagi atau pilih manual.'
      : `GPS gagal: ${e?.message ?? 'tidak diketahui'}`;
    return null;
  }
}

export type PlaceSuggestion = { name: string; region: string; lat: number; lon: number };
// Pencarian lokasi manual: Nominatim search (gratis), saran langsung saat mengetik.
export async function searchPlaces(query: string): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  // Open-Meteo Geocoding: autocomplete sebagian kata, gratis tanpa key,
  // jalur yang sama dengan data cuaca yang sudah terbukti jalan di HP.
  try {
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=id`,
    );
    const j: any = await res.json();
    const out: PlaceSuggestion[] = (j.results ?? []).map((r: any) => ({
      name: String(r.name),
      region: [r.admin2, r.admin1, r.country].filter(Boolean).join(', '),
      lat: Number(r.latitude),
      lon: Number(r.longitude),
    })).filter((r: PlaceSuggestion) => Number.isFinite(r.lat) && Number.isFinite(r.lon));
    if (out.length) return out;
  } catch {}
  try {
    const hits = await Location.geocodeAsync(q);
    const out: PlaceSuggestion[] = [];
    for (const h of hits.slice(0, 5)) {
      const g = await reverseGeocode(h.latitude, h.longitude);
      out.push({ name: g.name === 'Lokasi kamu' ? q : g.name, region: g.region, lat: h.latitude, lon: h.longitude });
    }
    return out;
  } catch { return []; }
}
