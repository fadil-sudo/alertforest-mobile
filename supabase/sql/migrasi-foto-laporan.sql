-- Migrasi foto laporan warga. Jalankan di SQL Editor Supabase
-- SETELAH SQL bucket report-photos. Aman dijalankan ulang.
-- Catatan: skema awal sudah punya photo_url dan ai_smoke_score;
-- kolom baru di bawah menyimpan path bucket privat (bukan URL
-- publik) dan skor triage asap/api terpisah. Kolom lama dibiarkan.

alter table reports add column if not exists photo_path text;
alter table reports add column if not exists smoke_score real
  check (smoke_score is null or (smoke_score >= 0 and smoke_score <= 100));
alter table reports add column if not exists fire_score real
  check (fire_score is null or (fire_score >= 0 and fire_score <= 100));

-- Perluasan insert_report: parameter foto opsional dengan default,
-- panggilan lama 5 parameter tetap jalan.
create or replace function insert_report(
  p_kind text, p_lat float, p_lon float, p_description text, p_tags text[],
  p_photo_path text default null,
  p_smoke_score real default null,
  p_fire_score real default null
)
returns bigint language sql security definer as $$
  insert into reports (kind, location, description, tags,
                       photo_path, smoke_score, fire_score)
  values (p_kind,
          ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography,
          p_description, p_tags,
          p_photo_path, p_smoke_score, p_fire_score)
  returning id;
$$;
