// Ingest FIRMS NOAA-20 ke tabel hotspots. Dipicu pg_cron tiap 20 menit.
import { createClient } from 'jsr:@supabase/supabase-js@2';
Deno.serve(async () => {
  const key = Deno.env.get('FIRMS_MAP_KEY');
  if (!key) return Response.json({ error: 'FIRMS_MAP_KEY belum diatur' }, { status: 500 });
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_NOAA20_NRT/106.3,-6.9,107.6,-5.9/2`;
  const res = await fetch(url);
  if (!res.ok) return Response.json({ error: `FIRMS ${res.status}` }, { status: 502 });
  const lines = (await res.text()).trim().split('\n');
  const head = lines[0].split(',');
  const idx = (n: string) => head.indexOf(n);
  const rows = lines.slice(1).filter(Boolean).map((l) => l.split(','));
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let inserted = 0;
  for (const c of rows) {
    const t = String(c[idx('acq_time')]).padStart(4, '0');
    const { error } = await supabase.rpc('insert_hotspot', {
      p_lat: Number(c[idx('latitude')]), p_lon: Number(c[idx('longitude')]),
      p_frp: Number(c[idx('frp')]) || null, p_confidence: c[idx('confidence')],
      p_detected: `${c[idx('acq_date')]}T${t.slice(0,2)}:${t.slice(2)}:00Z`,
    });
    if (!error) inserted++;
  }
  return Response.json({ ingested: inserted });
});
