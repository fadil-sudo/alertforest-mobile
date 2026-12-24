// Fusion: keyakinan ada api/asap di sekitar titik, dari tiga bukti.
// Bobot adaptasi AirGrid: satelit 0,40, laporan warga 0,40, cuaca kering 0,20.
// Hidden Hotspot: laporan kuat tanpa hotspot satelit di dekatnya.
import { createClient } from 'jsr:@supabase/supabase-js@2';
Deno.serve(async (req) => {
  const { lat, lon } = await req.json().catch(() => ({}));
  if (typeof lat !== 'number' || typeof lon !== 'number')
    return Response.json({ error: 'lat dan lon wajib' }, { status: 400 });
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await supabase.rpc('fusion_evidence', { p_lat: lat, p_lon: lon });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const e = data?.[0] ?? { hotspots_10km: 0, nearest_hotspot_km: null, reports_5km: 0, reports_24h: 0 };
  const wx = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m`).then(r => r.json()).catch(() => null);
  const humidity = wx?.current?.relative_humidity_2m ?? null;
  const satScore = e.hotspots_10km > 0 ? Math.max(0, 1 - (e.nearest_hotspot_km ?? 10) / 10) : 0;
  const citizenScore = Math.min(1, e.reports_5km / 3);
  const dryScore = humidity === null ? 0 : Math.max(0, Math.min(1, (80 - humidity) / 50));
  const confidence = Math.round((satScore * 0.4 + citizenScore * 0.4 + dryScore * 0.2) * 100);
  const hiddenHotspot = e.reports_5km >= 3 && e.hotspots_10km === 0;
  return Response.json({
    confidence, hiddenHotspot,
    evidence: { satellite: e.hotspots_10km, nearestHotspotKm: e.nearest_hotspot_km,
      citizenReports5km: e.reports_5km, citizenReports24h: e.reports_24h, humidity },
    weights: { satellite: 0.4, citizen: 0.4, dryness: 0.2 },
    checkedAt: new Date().toISOString(),
  });
});
