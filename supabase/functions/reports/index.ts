// Laporan warga anonim tersimpan, kini menerima hasil foto opsional:
// photo_path (path bucket privat), smoke_score, fire_score dari
// triage ML. Tanpa foto, ketiganya null dan laporan tetap sah.
// Verify JWT: OFF (sama seperti fungsi lain), tabel terkunci RLS.
import { createClient } from 'jsr:@supabase/supabase-js@2';
Deno.serve(async (req) => {
  const body = await req.json().catch(() => ({}));
  const { kind, lat, lon, description, tags, photo_path, smoke_score, fire_score } = body;
  if ((kind !== 'asap' && kind !== 'titik-api') || typeof lat !== 'number' || typeof lon !== 'number')
    return Response.json({ error: 'kind asap/titik-api, lat, lon wajib' }, { status: 400 });
  const score = (v: unknown) =>
    typeof v === 'number' && v >= 0 && v <= 100 ? v : null;
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await supabase.rpc('insert_report', {
    p_kind: kind, p_lat: lat, p_lon: lon,
    p_description: description ?? null, p_tags: tags ?? [],
    p_photo_path: typeof photo_path === 'string' ? photo_path : null,
    p_smoke_score: score(smoke_score), p_fire_score: score(fire_score),
  });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ id: data, status: 'terkirim' });
});
