import Constants from 'expo-constants';
import type { UserPlace } from './location';

export type RiskLevel = 'low' | 'moderate' | 'critical';

export type RiskResult = {
  score: number;
  level: RiskLevel;
  tempC: number;
  humidity: number;
  windKmh: number;
  windDir: string;
  aqi: number;
  pm25: number;
  precipMm: number;
  reasons: string[];
  updatedAt: string;
  source: string;
  nearestKm: number | null;
  alertLevel: string | null;
};

const DIRS = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];

// Risk engine v1 (rumus deterministik, blueprint 16 Des):
// skor 0-100 dari kekeringan cuaca + angin + asap (AQI/PM2.5) di titik GPS user.
// Hotspot FIRMS asli menyusul (butuh MAP_KEY); sampai itu masuk, komponen
// hotspot belum dihitung dan sumber data ditulis jujur di UI.
// Mode uji Critical: simulasi berlabel untuk menilai tampilan level kritis,
// karena skor >=75 tidak tercapai lokasi nyata tanpa komponen hotspot FIRMS.
let simCritical = false;
export function setSimCritical(on: boolean) { simCritical = on; }
export function isSimCritical() { return simCritical; }

export async function computeRisk(place: UserPlace): Promise<RiskResult> {
  if (simCritical) {
    return {
      score: 88, level: 'critical', tempC: 36, humidity: 32, windKmh: 34,
      windDir: 'Tenggara', aqi: 168, pm25: 92, precipMm: 0,
      reasons: ['Mode uji: data simulasi, bukan kondisi asli', 'Kelembapan rendah 32% — vegetasi mudah terbakar', 'Angin kencang 34 km/jam mempercepat sebaran api'],
      updatedAt: new Date().toISOString(), source: 'Simulasi uji Critical', nearestKm: 2.4, alertLevel: 'critical',
    };
  }
  // ML service lokal dulu; host mengikuti alamat Expo agar HP bisa menjangkau laptop.
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  const mlPromise = fetch('https://fadilahnuryasin-alertforest-ml.hf.space/predict/risk', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat: place.lat, lon: place.lon }),
  }).then(async (r) => (r.ok ? r.json() : null)).catch(() => null);
  const wxUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation` +
    `&daily=precipitation_sum&past_days=7&forecast_days=1&timezone=auto`;
  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${place.lat}&longitude=${place.lon}` +
    `&current=pm2_5,us_aqi`;
  const [wx, aq] = await Promise.all([
    fetch(wxUrl).then(async (r) => { if (!r.ok) throw new Error(`Open-Meteo ${r.status}`); return r.json(); }),
    fetch(aqUrl).then(async (r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  const alert = await fetch('https://jbreprhampqevtjcnyxg.supabase.co/functions/v1/alert-check', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat: place.lat, lon: place.lon }),
  }).then(async (r) => (r.ok ? r.json() : null)).catch(() => null);
  const ml = await mlPromise;
  if (!wx.current) throw new Error('Data cuaca tidak tersedia untuk lokasi ini');
  const c = wx.current;
  const tempC = c.temperature_2m ?? 30;
  const humidity = c.relative_humidity_2m ?? 70;
  const windKmh = c.wind_speed_10m ?? 10;
  const windDir = DIRS[Math.round(((c.wind_direction_10m ?? 0) % 360) / 45) % 8];
  const precipMm = c.precipitation ?? 0;
  const rain7d = (wx.daily?.precipitation_sum ?? []).reduce((a: number, b: number) => a + (b || 0), 0);
  const pm25 = aq?.current?.pm2_5 ?? 0;
  const aqi = aq?.current?.us_aqi ?? 0;

  const reasons: string[] = [];
  let score = 0;
  // Kekeringan udara (maks 30)
  const dry = Math.max(0, Math.min(30, ((85 - humidity) / 55) * 30));
  score += dry;
  if (humidity < 50) reasons.push(`Kelembapan rendah ${Math.round(humidity)}% — vegetasi mudah terbakar`);
  // Panas (maks 20)
  score += Math.max(0, Math.min(20, ((tempC - 26) / 12) * 20));
  if (tempC >= 33) reasons.push(`Suhu tinggi ${Math.round(tempC)}°C di ${place.name}`);
  // Angin (maks 20)
  score += Math.max(0, Math.min(20, (windKmh / 40) * 20));
  if (windKmh >= 20) reasons.push(`Angin ${Math.round(windKmh)} km/jam dari ${windDir} mempercepat penyebaran api`);
  // Kering berkepanjangan: hujan 7 hari (maks 15)
  score += rain7d < 2 ? 15 : rain7d < 10 ? 10 : rain7d < 25 ? 5 : 0;
  if (rain7d < 10) reasons.push(`Hujan 7 hari terakhir hanya ${rain7d.toFixed(1)} mm`);
  // Asap/partikulat (maks 15)
  score += Math.max(0, Math.min(15, (pm25 / 100) * 15));
  if (pm25 >= 35) reasons.push(`PM2.5 ${Math.round(pm25)} µg/m³ — ada indikasi asap di udara`);
  if (precipMm > 0) {
    score -= 10;
    reasons.push('Sedang hujan di lokasimu — risiko turun');
  }
  score = Math.round(Math.max(2, Math.min(98, score)));
  if (ml?.score != null) {
    reasons.unshift(`Skor model LightGBM ${ml.score}/100 dari pola cuaca dan kekeringan 14 hari`);
    score = ml.score;
  }
  const level: RiskLevel = score >= 75 ? 'critical' : score >= 40 ? 'moderate' : 'low';
  if (!reasons.length) reasons.push(`Cuaca di ${place.name} relatif lembap dan tenang`);
  return {
    score,
    level,
    tempC,
    humidity,
    windKmh,
    windDir,
    aqi,
    pm25,
    precipMm,
    reasons,
    updatedAt: new Date().toISOString(),
    source: ml?.score != null ? 'Model LightGBM AlertForest + Open-Meteo' : 'Open-Meteo (cuaca + kualitas udara CAMS)',
    nearestKm: alert?.nearestKm ?? null, alertLevel: alert?.level ?? null,
  };
}
