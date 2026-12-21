-- ============================================================================
-- sangkottt. — Supabase Row Level Security (RLS) Policies
-- Detected Gallery Table : public.photos
-- Detected Storage Bucket: galeri
--
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor.
-- Catatan: Pastikan akun admin (admin@sangkottt.app) sudah dibuat di
--          Authentication -> Users, dan hapus policy INSERT/DELETE lama yang
--          masih mengizinkan role `anon` / `public` jika sebelumnya pernah dibuat.
-- ============================================================================

-- 1. Aktifkan RLS pada tabel galeri `public.photos`
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;

-- 2. Policies untuk tabel `public.photos`
-- Izinkan SELECT untuk publik (role `anon` dan `authenticated`)
DROP POLICY IF EXISTS "photos_select_public" ON public.photos;
CREATE POLICY "photos_select_public"
  ON public.photos
  FOR SELECT
  TO public
  USING (true);

-- Batasi INSERT hanya untuk pengguna terautentikasi (`authenticated`)
DROP POLICY IF EXISTS "photos_insert_authenticated" ON public.photos;
CREATE POLICY "photos_insert_authenticated"
  ON public.photos
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Batasi DELETE hanya untuk pengguna terautentikasi (`authenticated`)
DROP POLICY IF EXISTS "photos_delete_authenticated" ON public.photos;
CREATE POLICY "photos_delete_authenticated"
  ON public.photos
  FOR DELETE
  TO authenticated
  USING (true);


-- Batasi UPDATE (mis. edit caption) hanya untuk pengguna terautentikasi (`authenticated`)
DROP POLICY IF EXISTS "photos_update_authenticated" ON public.photos;
CREATE POLICY "photos_update_authenticated"
  ON public.photos
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);


-- 3. Policies untuk Storage (`storage.objects` pada bucket `galeri`)
--Catatan: RLS pada `storage.objects` sudah aktif secara bawaan di Supabase.

-- Izinkan SELECT objek pada bucket `galeri` untuk publik (`anon` dan `authenticated`)
DROP POLICY IF EXISTS "galeri_storage_select_public" ON storage.objects;
CREATE POLICY "galeri_storage_select_public"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'galeri');

-- Batasi INSERT objek pada bucket `galeri` hanya untuk `authenticated`
DROP POLICY IF EXISTS "galeri_storage_insert_authenticated" ON storage.objects;
CREATE POLICY "galeri_storage_insert_authenticated"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'galeri');

-- Batasi DELETE objek pada bucket `galeri` hanya untuk `authenticated`
DROP POLICY IF EXISTS "galeri_storage_delete_authenticated" ON storage.objects;
CREATE POLICY "galeri_storage_delete_authenticated"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'galeri');
