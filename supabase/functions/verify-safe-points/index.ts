// Verifikasi titik aman khusus tim AlertForest.
// GET  daftar kandidat belum terverifikasi
// POST { id, action: 'approve' | 'reject' } sahkan atau tolak kandidat
// Dilindungi header x-team-key yang dibandingkan dengan secret TEAM_KEY.
// Verify JWT dimatikan seperti fungsi warga lain; kunci tim adalah penjaganya,
// jadi TEAM_KEY wajib panjang dan acak, jangan dibagikan ke warga.
import { createClient } from 'jsr:@supabase/supabase-js@2';

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

Deno.serve(async (req) => {
  const teamKey = Deno.env.get('TEAM_KEY');
  if (!teamKey) return json({ error: 'TEAM_KEY belum diatur di secret' }, 500);
  if (req.headers.get('x-team-key') !== teamKey)
    return json({ error: 'kunci tim salah' }, 401);

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  if (req.method === 'GET') {
    const { data, error } = await supabase.rpc('list_unverified_safe_points', { p_limit: 100 });
    if (error) return json({ error: error.message }, 500);
    return json({ candidates: data ?? [] });
  }

  if (req.method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const id = Number(body.id);
    const action = body.action;
    if (!Number.isFinite(id) || (action !== 'approve' && action !== 'reject'))
      return json({ error: 'id dan action approve/reject wajib' }, 400);
    const { data, error } = await supabase.rpc('set_safe_point_verified', {
      p_id: id,
      p_verified: action === 'approve',
    });
    if (error) return json({ error: error.message }, 500);
    if (data == null) return json({ error: 'kandidat tidak ditemukan' }, 404);
    return json({ id: data, action });
  }

  return json({ error: 'metode tidak didukung' }, 405);
});
