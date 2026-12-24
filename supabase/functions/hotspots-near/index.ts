// Daftar titik api FIRMS dalam radius lokasi pengguna. Verify JWT OFF.
import { createClient } from 'jsr:@supabase/supabase-js@2';
Deno.serve(async (req) => {
  const { lat, lon, radiusKm } = await req.json().catch(() => ({}));
  if (typeof lat !== 'number' || typeof lon !== 'number')
    return Response.json({ error: 'lat dan lon wajib' }, { status: 400 });
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await supabase.rpc('hotspots_near', {
    p_lat: lat, p_lon: lon, p_radius_km: Math.min(200, Math.max(1, radiusKm ?? 50)),
  });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ hotspots: data ?? [], checkedAt: new Date().toISOString() });
});
