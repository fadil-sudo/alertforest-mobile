// Unggah foto laporan warga ke bucket privat report-photos.
// Warga tanpa akun: unggah lewat Edge Function service role, bukan
// langsung ke Storage. Mengembalikan path foto dan URL bertanda
// tangan 1 jam untuk triage ML. Foto tidak pernah publik.
// Verify JWT: OFF (sama seperti fungsi lain), bucket terkunci RLS.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png'];

Deno.serve(async (req) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get('photo');
  if (!(file instanceof File)) return Response.json({ error: 'photo wajib' }, { status: 400 });
  if (!ALLOWED.includes(file.type)) return Response.json({ error: 'hanya JPEG/PNG' }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: 'foto maks 5 MB' }, { status: 400 });

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const ext = file.type === 'image/png' ? 'png' : 'jpg';
  const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('report-photos').upload(path, file, { contentType: file.type });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const { data: signed } = await supabase.storage.from('report-photos').createSignedUrl(path, 3600);
  return Response.json({ path, signedUrl: signed?.signedUrl ?? null });
});
