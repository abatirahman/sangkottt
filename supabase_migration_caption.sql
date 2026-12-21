-- ============================================================================
-- sangkottt. — Migrasi: caption foto
-- Tabel  : public.photos
-- Aman dijalankan berulang kali (idempotent). Tidak menghapus / mengubah data.
--
-- Jalankan di Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Baca dulu, lalu jalankan SENDIRI. Skrip ini tidak dijalankan otomatis oleh siapa pun.
-- ============================================================================

-- 1. Kolom caption (opsional, maksimal 300 karakter)
ALTER TABLE public.photos
  ADD COLUMN IF NOT EXISTS caption text;

ALTER TABLE public.photos
  DROP CONSTRAINT IF EXISTS photos_caption_len;
ALTER TABLE public.photos
  ADD CONSTRAINT photos_caption_len
  CHECK (caption IS NULL OR char_length(caption) <= 300);

-- 2. Policy UPDATE: hanya `authenticated`, dengan USING dan WITH CHECK
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "photos_update_authenticated" ON public.photos;
CREATE POLICY "photos_update_authenticated"
  ON public.photos
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 3. (Disarankan) Pengerasan di level kolom:
--    anggota hanya boleh mengubah `caption`, bukan `url` / `path` / `created_at`.
--    Kalau kamu TIDAK mau ini, hapus bagian 3 sebelum menjalankan.
REVOKE UPDATE ON public.photos FROM anon;
REVOKE UPDATE ON public.photos FROM authenticated;
GRANT  UPDATE (caption) ON public.photos TO authenticated;

-- ============================================================================
-- Verifikasi (jalankan terpisah setelah migrasi)
-- ============================================================================
-- a) Kolom tabel:
--    SELECT column_name, data_type, is_nullable
--    FROM information_schema.columns
--    WHERE table_schema = 'public' AND table_name = 'photos'
--    ORDER BY ordinal_position;
--
-- b) Policy yang aktif di tabel & storage:
--    SELECT schemaname, tablename, policyname, cmd, roles
--    FROM pg_policies
--    WHERE (schemaname = 'public'  AND tablename = 'photos')
--       OR (schemaname = 'storage' AND tablename = 'objects')
--    ORDER BY schemaname, tablename, cmd;
--    -- Harapan: SELECT -> public, INSERT/UPDATE/DELETE -> authenticated saja.
--
-- c) Hak UPDATE per kolom:
--    SELECT grantee, column_name, privilege_type
--    FROM information_schema.column_privileges
--    WHERE table_schema = 'public' AND table_name = 'photos' AND privilege_type = 'UPDATE'
--      AND grantee IN ('anon', 'authenticated');
--    -- Harapan: hanya baris (authenticated, caption).
