// Tangga alert 10/5/3 km dari lokasi pengguna.
import { createClient } from 'jsr:@supabase/supabase-js@2';
Deno.serve(async (req) => {
  const { lat, lon } = await req.json().catch(() => ({}));
  if (typeof lat !== 'number' || typeof lon !== 'number')
    return Response.json({ error: 'lat dan lon wajib' }, { status: 400 });
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await supabase.rpc('nearest_hotspot', { p_lat: lat, p_lon: lon });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const nearest = data?.[0] ?? null;
  const km = nearest ? Number(nearest.distance_km) : null;
  const level = km === null ? null : km <= 3 ? 'critical' : km <= 5 ? 'peringatan' : km <= 10 ? 'siaga' : null;
  return Response.json({ level, nearestKm: km, nearest, checkedAt: new Date().toISOString() });
});
