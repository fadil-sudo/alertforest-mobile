// Titik aman: POST usulan warga (belum terverifikasi, tim mengesahkan),
// GET titik aman terverifikasi terdekat untuk tujuan navigasi evakuasi.
import { createClient } from 'jsr:@supabase/supabase-js@2';
Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  if (req.method === 'GET') {
    const url = new URL(req.url);
    const lat = Number(url.searchParams.get('lat'));
    const lon = Number(url.searchParams.get('lon'));
    const radiusKm = Number(url.searchParams.get('radiusKm') ?? 25);
    if (!Number.isFinite(lat) || !Number.isFinite(lon))
      return Response.json({ error: 'lat, lon wajib' }, { status: 400 });
    const { data, error } = await supabase.rpc('nearest_safe_point', {
      p_lat: lat, p_lon: lon, p_radius_km: radiusKm,
    });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return Response.json({ safePoint: null });
    return Response.json({ safePoint: { ...row, verified: true } });
  }
  const body = await req.json().catch(() => ({}));
  const { name, lat, lon, facilities } = body;
  if (!name || typeof lat !== 'number' || typeof lon !== 'number')
    return Response.json({ error: 'name, lat, lon wajib' }, { status: 400 });
  const { data, error } = await supabase.rpc('insert_safe_point', {
    p_name: name, p_lat: lat, p_lon: lon, p_facilities: facilities ?? [],
  });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ id: data, verified: false });
});
