import express from 'express';
import cors from 'cors';
import { levelFromScore, type Hotspot, type RiskAssessment, type SafePoint } from '@alertforest/shared';
import { pool, dbReady } from './db.js';
import { fetchFirms } from './firms.js';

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

app.get('/health', (_req, res) => res.json({ ok: true, service: 'alertforest-api', database: dbReady() }));

// Perangkat warga tanpa akun: daftar token push + lokasi terakhir.
app.post('/devices', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'database belum tersambung' });
  const { pushToken, platform, lat, lon } = req.body ?? {};
  const r = await pool.query(
    `INSERT INTO devices (push_token, platform, last_location)
     VALUES ($1,$2, ST_SetSRID(ST_MakePoint($4,$3),4326)::geography)
     ON CONFLICT (push_token) DO UPDATE SET last_location=EXCLUDED.last_location, last_seen_at=now()
     RETURNING id`, [pushToken ?? null, platform ?? null, lat ?? null, lon ?? null]);
  res.json({ deviceId: r.rows[0].id });
});

// Hotspot asli terdekat dari titik pengguna (PostGIS).
app.get('/hotspots/near', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'database belum tersambung' });
  const lat = Number(req.query.lat), lon = Number(req.query.lon), radiusKm = Number(req.query.radiusKm ?? 10);
  const r = await pool.query(
    `SELECT id, source, frp_mw, confidence, detected_at,
            ST_Y(location::geometry) lat, ST_X(location::geometry) lon,
            ST_Distance(location, ST_SetSRID(ST_MakePoint($2,$1),4326)::geography)/1000 distance_km
     FROM hotspots
     WHERE ST_DWithin(location, ST_SetSRID(ST_MakePoint($2,$1),4326)::geography, $3)
     ORDER BY distance_km LIMIT 50`, [lat, lon, radiusKm * 1000]);
  res.json({ hotspots: r.rows });
});

// Ingest FIRMS (dipanggil penjadwal tiap 15-30 menit, kunci rahasia).
app.post('/ingest/firms', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'database belum tersambung' });
  if (req.headers['x-ingest-key'] !== process.env.INGEST_KEY) return res.status(401).json({ error: 'kunci salah' });
  const spots = await fetchFirms();
  for (const h of spots) {
    await pool.query(
      `INSERT INTO hotspots (source, location, frp_mw, confidence, detected_at)
       VALUES ('firms-viirs', ST_SetSRID(ST_MakePoint($2,$1),4326)::geography, $3,$4,$5)`,
      [h.lat, h.lon, h.frpMw, h.confidence, h.detectedAt]);
  }
  res.json({ ingested: spots.length });
});

// Tangga alert 10/5/3 km: level dari jarak api terdekat ke perangkat.
// 10 km siaga siapkan tas, 5 km peringatan keras + rute, 3 km critical menyela.
export function alertLevel(distanceKm: number): 'siaga' | 'peringatan' | 'critical' | null {
  if (distanceKm <= 3) return 'critical';
  if (distanceKm <= 5) return 'peringatan';
  if (distanceKm <= 10) return 'siaga';
  return null;
}

app.get('/alerts/check', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'database belum tersambung' });
  const lat = Number(req.query.lat), lon = Number(req.query.lon);
  const r = await pool.query(
    `SELECT id, frp_mw, confidence, detected_at,
            ST_Y(location::geometry) lat, ST_X(location::geometry) lon,
            ST_Distance(location, ST_SetSRID(ST_MakePoint($2,$1),4326)::geography)/1000 distance_km
     FROM hotspots
     WHERE detected_at > now() - interval '24 hours'
     ORDER BY distance_km LIMIT 1`, [lat, lon]);
  const nearest = r.rows[0] ?? null;
  res.json({
    level: nearest ? alertLevel(Number(nearest.distance_km)) : null,
    nearest: nearest ? { ...nearest, distance_km: Number(nearest.distance_km) } : null,
    checkedAt: new Date().toISOString(),
  });
});

// Laporan warga tersimpan.
app.post('/reports', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'database belum tersambung' });
  const { deviceId, kind, lat, lon, description, tags } = req.body ?? {};
  const r = await pool.query(
    `INSERT INTO reports (device_id, kind, location, description, tags)
     VALUES ($1,$2, ST_SetSRID(ST_MakePoint($4,$3),4326)::geography, $5,$6) RETURNING id, status`,
    [deviceId ?? null, kind, lat, lon, description ?? null, tags ?? []]);
  res.json(r.rows[0]);
});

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
