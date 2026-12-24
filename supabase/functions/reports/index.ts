// Laporan warga anonim tersimpan. Triage AI dan verifikasi manusia menyusul.
import { createClient } from 'jsr:@supabase/supabase-js@2';
Deno.serve(async (req) => {
  const body = await req.json().catch(() => ({}));
  const { kind, lat, lon, description, tags } = body;
  if ((kind !== 'asap' && kind !== 'titik-api') || typeof lat !== 'number' || typeof lon !== 'number')
    return Response.json({ error: 'kind asap/titik-api, lat, lon wajib' }, { status: 400 });
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await supabase.rpc('insert_report', {
    p_kind: kind, p_lat: lat, p_lon: lon,
    p_description: description ?? null, p_tags: tags ?? [],
  });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ id: data, status: 'terkirim' });
});
