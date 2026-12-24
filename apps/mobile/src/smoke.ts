// Sebaran asap dari ML service AlertForest (router smoke).
// Indeks asap 0-100 dari CO + PM2.5 + aerosol CAMS, NO2 membedakan
// polusi industri dari asap pembakaran, kerucut sebaran dari angin.
// Fallback jujur: bila service tidak terjangkau, kembalikan null dan
// UI menulis "data asap belum tersedia", bukan angka karangan.
import type { UserPlace } from './location';

export type SpreadPoint = { hours: number; distanceKm: number; lat: number; lon: number };
export type SmokeResult = {
  smokeIndex: number;
  indication: string;
  industrialPollutionLikely: boolean;
  air: { co: number; pm25: number; aod: number; no2: number; source: string };
  wind: { speedKmh: number; from: string; toward: string };
  spreadCone: SpreadPoint[];
  source: string;
};

const ML_BASE = 'https://fadilahnuryasin-alertforest-ml.hf.space';

export async function fetchSmokeSpread(place: UserPlace): Promise<SmokeResult | null> {
  try {
    const r = await fetch(`${ML_BASE}/smoke/spread`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: place.lat, lon: place.lon }),
    });
    if (!r.ok) return null;
    const d = await r.json();
    if (typeof d?.smokeIndex !== 'number') return null;
    return { ...d, source: 'ML service AlertForest, CAMS via Open-Meteo' };
  } catch {
    return null; // Space tidur / jaringan putus: UI jujur belum tersedia.
  }
}

// Teks ringkas untuk kartu Beranda / Alert Details.
export function smokeSummary(s: SmokeResult | null): string {
  if (!s) return 'Data asap belum tersedia';
  if (s.industrialPollutionLikely)
    return `Indeks asap ${s.smokeIndex}, kemungkinan polusi industri (NO2 ${s.air.no2})`;
  return `Indeks asap ${s.smokeIndex}, ${s.indication}, angin ${s.wind.speedKmh} km/jam ke ${s.wind.toward}`;
}
