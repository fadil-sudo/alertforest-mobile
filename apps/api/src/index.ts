import express from 'express';
import cors from 'cors';
import { levelFromScore, type Hotspot, type RiskAssessment, type SafePoint } from '@alertforest/shared';

// Tahap 1: simulasi wilayah Harjosari, Pekanbaru (keputusan 16 Des 2026).
// Data satelit FIRMS asli menggantikan simulasi ini di tahap berikutnya.
const HARJOSARI = { lat: 0.5071, lon: 101.4478 };

const hotspots: Hotspot[] = [
  { id: 'sim-1', location: { lat: 0.5290, lon: 101.4230 }, confidence: 87, frpMw: 38, detectedAt: new Date().toISOString(), source: 'simulation', distanceKm: 3.6, bearingDeg: 315 },
  { id: 'sim-2', location: { lat: 0.4890, lon: 101.4710 }, confidence: 64, frpMw: 12, detectedAt: new Date().toISOString(), source: 'simulation', distanceKm: 3.3, bearingDeg: 135 },
];

const safePoints: SafePoint[] = [
  { id: 'sp-1', name: 'GOR Harjosari', location: { lat: 0.5105, lon: 101.4520 }, capacity: 500, occupancy: 142, status: 'active', facilities: ['air bersih', 'medis', 'dapur umum'], verified: true },
];

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true, service: 'alertforest-api' }));

app.get('/risk/current', (_req, res) => {
  const score = 52;
  const body: RiskAssessment = {
    areaName: 'Harjosari, Pekanbaru',
    center: HARJOSARI,
    score,
    level: levelFromScore(score),
    reasons: ['2 hotspot dalam radius 5 km', 'Hotspot terdekat 3,3 km', 'Angin 14 km/jam menuju area'],
    nearestHotspotKm: 3.3,
    hotspotCountInRadius: hotspots.length,
    radiusKm: 5,
    wind: { speedKmh: 14, directionDeg: 315, towardArea: true },
    updatedAt: new Date().toISOString(),
    dataAgeMinutes: 0,
    model: 'simulation',
  };
  res.json(body);
});

app.get('/hotspots', (_req, res) => res.json(hotspots));
app.get('/safe-points', (_req, res) => res.json(safePoints));

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`alertforest-api listening on :${port}`));
