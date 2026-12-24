import pg from 'pg';
const key = process.env.FIRMS_MAP_KEY;
if (!key) { console.log('FIRMS_MAP_KEY kosong'); process.exit(1); }
const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/${process.env.FIRMS_SOURCE ?? 'VIIRS_NOAA20_NRT'}/${process.env.FIRMS_BBOX ?? '106.3,-6.9,107.6,-5.9'}/2`;
const res = await fetch(url);
const text = await res.text();
if (!res.ok) { console.log('FIRMS gagal', res.status, text.slice(0, 120)); process.exit(1); }
const lines = text.trim().split('\n');
const head = lines[0].split(',');
const idx = (n) => head.indexOf(n);
const rows = lines.slice(1).filter(Boolean).map((l) => l.split(','));
const p = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
let inserted = 0;
for (const c of rows) {
  const t = String(c[idx('acq_time')]).padStart(4, '0');
  const detected = `${c[idx('acq_date')]}T${t.slice(0,2)}:${t.slice(2)}:00Z`;
  await p.query(
    `INSERT INTO hotspots (source, location, frp_mw, confidence, detected_at)
     VALUES ('firms-viirs', ST_SetSRID(ST_MakePoint($2,$1),4326)::geography, $3,$4,$5)`,
    [Number(c[idx('latitude')]), Number(c[idx('longitude')]), Number(c[idx('frp')]) || null, c[idx('confidence')], detected]);
  inserted++;
}
const total = await p.query('select count(*)::int n from hotspots');
console.log('FIRMS OK masuk', inserted, 'total di database', total.rows[0].n);
await p.end();
