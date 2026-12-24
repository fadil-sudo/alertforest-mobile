import pg from 'pg';
const p = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
try {
  const r = await p.query("select (select count(*) from hotspots) hotspots, (select count(*) from devices) devices, postgis_version() postgis");
  console.log('DB OK', JSON.stringify(r.rows[0]));
} catch (e) { console.log('DB GAGAL', e.message); process.exitCode = 1; }
await p.end();
