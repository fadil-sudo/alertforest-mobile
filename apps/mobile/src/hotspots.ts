// Titik api asli NASA FIRMS dari Supabase (ingest NOAA-20 tiap 20 menit).
// Endpoint baru hotspots-near mengembalikan daftar dalam radius;
// bila belum ter-deploy, fallback jujur ke alert-check (satu titik terdekat).
// Tidak ada pin karangan: kosong berarti memang tidak ada api terdeteksi.
import type { UserPlace } from './location';
import type { FirePoint } from './hazard';

export type Hotspot = FirePoint & {
  id: number;
  distanceKm: number;
  level: 'kritis' | 'tinggi' | 'sedang';
  color: string;
  label: string;
};

const FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1';

function decorate(h: any): Hotspot {
  const frp = Number(h.frp_mw ?? h.frpMw ?? 0);
  const dist = Number(h.distance_km ?? h.distanceKm ?? 0);
  const level = dist <= 3 || frp >= 50 ? 'kritis' : dist <= 10 || frp >= 10 ? 'tinggi' : 'sedang';
  const color = level === 'kritis' ? '#E52421' : level === 'tinggi' ? '#FF6B00' : '#FFB800';
  const jam = h.detected_at
    ? new Date(h.detected_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    : '';
  return {
    id: Number(h.id ?? 0), lat: Number(h.lat), lon: Number(h.lon),
    frpMw: frp, confidence: h.confidence, detectedAt: h.detected_at,
    distanceKm: dist, level, color,
    label: `${frp.toFixed(1).replace('.', ',')} MW · ${dist.toFixed(1).replace('.', ',')} km${jam ? ` · ${jam}` : ''}`,
  };
}

export async function fetchHotspots(place: UserPlace, radiusKm = 50): Promise<Hotspot[]> {
  try {
    const r = await fetch(`${FN}/hotspots-near`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: place.lat, lon: place.lon, radiusKm }),
    });
    if (r.ok) {
      const d = await r.json();
      if (Array.isArray(d?.hotspots)) return d.hotspots.map(decorate);
    }
  } catch {}
  // Fallback: satu titik terdekat dari alert-check yang sudah hidup.
  try {
    const r = await fetch(`${FN}/alert-check`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: place.lat, lon: place.lon }),
    });
    if (!r.ok) return [];
    const d = await r.json();
    return d?.nearest ? [decorate(d.nearest)] : [];
  } catch {
    return [];
  }
}
