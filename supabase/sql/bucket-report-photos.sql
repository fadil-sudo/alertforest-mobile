-- Bucket privat foto laporan warga. Jalankan sekali di SQL Editor Supabase.
-- Kuota gratis Storage 1 GB; batas 5 MB/foto, hanya JPEG/PNG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Tanpa policy publik: anon tidak bisa baca/tulis langsung.
-- Hanya service role (Edge Function upload-photo) yang mengakses,
-- dan tim verifikator membaca lewat URL bertanda tangan.
-- (RLS storage.objects aktif bawaan; tidak menambah policy = tertutup.)
