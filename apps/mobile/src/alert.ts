// Klien alert dini cerdas ML service: POST /alert/assess.
// Tangga jarak api pemicu utama, indeks asap dan skor risiko penguat.
// Fallback jujur null bila Space tidur; UI menulis belum tersedia.
import type { UserPlace } from './location';
export type AlertLevel = 'aman' | 'siaga' | 'peringatan' | 'critical';
export type AlertResult = {
  level: AlertLevel; baseLevelFromDistance: AlertLevel;
  escalatedBySmokeRisk: boolean; confidence: number;
  reasons: string[]; action: string;
  nearestKm: number | null; smokeIndex: number | null; riskScore: number | null;
  sources: string[]; checkedAt: string;
};
const ML_BASE = 'https://fadilahnuryasin-alertforest-ml.hf.space';
export async function fetchAlertAssess(place: UserPlace): Promise<AlertResult | null> {
  try {
    const r = await fetch(`${ML_BASE}/alert/assess`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: place.lat, lon: place.lon }),
    });
    if (!r.ok) return null;
    const d = await r.json();
    return typeof d?.level === 'string' && Array.isArray(d?.reasons) ? d : null;
  } catch { return null; }
}
export const ALERT_LABEL: Record<AlertLevel, string> = {
  aman: 'Aman', siaga: 'Siaga', peringatan: 'Peringatan', critical: 'Critical',
};
