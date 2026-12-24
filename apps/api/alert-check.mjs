import pg from 'pg';
const p = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const lat = Number(process.argv[2] ?? -6.1327), lon = Number(process.argv[3] ?? 107.2739);
const r = await p.query(
 `SELECT round((ST_Distance(location, ST_SetSRID(ST_MakePoint($2,$1),4326)::geography)/1000)::numeric,1) km, detected_at
  FROM hotspots WHERE detected_at > now() - interval '24 hours' ORDER BY km LIMIT 1`, [lat, lon]);
const km = r.rows[0] ? Number(r.rows[0].km) : null;
const level = km === null ? null : km <= 3 ? 'critical' : km <= 5 ? 'peringatan' : km <= 10 ? 'siaga' : null;
console.log(JSON.stringify({ lat, lon, nearestKm: km, level }));
await p.end();
