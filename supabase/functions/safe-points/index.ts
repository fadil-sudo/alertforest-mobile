// Titik aman usulan warga, terpisah dari laporan kejadian.
// Masuk sebagai belum terverifikasi, tim yang mengesahkan.
import { createClient } from 'jsr:@supabase/supabase-js@2';
Deno.serve(async (req) => {
  const body = await req.json().catch(() => ({}));
  const { name, lat, lon, facilities } = body;
  if (!name || typeof lat !== 'number' || typeof lon !== 'number')
    return Response.json({ error: 'name, lat, lon wajib' }, { status: 400 });
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await supabase.rpc('insert_safe_point', {
    p_name: name, p_lat: lat, p_lon: lon, p_facilities: facilities ?? [],
  });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ id: data, verified: false });
});
