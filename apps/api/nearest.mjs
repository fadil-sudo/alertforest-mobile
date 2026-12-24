import pg from 'pg';
const p = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const r = await p.query(
 `SELECT ST_Y(location::geometry) lat, ST_X(location::geometry) lon, frp_mw, confidence, detected_at,
  round((ST_Distance(location, ST_SetSRID(ST_MakePoint(107.2739,-6.1327),4326)::geography)/1000)::numeric,1) km
  FROM hotspots ORDER BY km LIMIT 5`);
console.log(JSON.stringify(r.rows, null, 1));
await p.end();
