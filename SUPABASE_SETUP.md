# Panduan Supabase untuk sangkottt.

Semua langkah di bawah dijalankan **manual** di dashboard Supabase. Kode di repo ini tidak mengubah database apa pun sendiri.

## 0. Urutan aman

1. Jalankan SQL migrasi (langkah 2). Situs versi baru tetap jalan walau migrasi belum dijalankan, tapi fitur caption baru aktif setelahnya.
2. Matikan pendaftaran publik (langkah 4).
3. Baru deploy branch ke Vercel.

## 1. Cek skema yang ada (opsional, tapi disarankan)

Buka **SQL Editor → New query**, jalankan:

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'photos'
ORDER BY ordinal_position;
```

Harapannya ada kolom `id`, `url`, `path`, `created_at`. Kalau berbeda, kabari dulu sebelum lanjut.

## 2. Tambah kolom caption + policy UPDATE

1. Buka file `supabase_migration_caption.sql` di repo, baca isinya.
2. **SQL Editor → New query**, tempel isinya, klik **Run**.
3. Bagian 3 di file itu (hak UPDATE per kolom) bersifat opsional. Hapus bagian itu kalau tidak mau.
4. Jalankan query verifikasi (a), (b), (c) yang ada di komentar bawah file. Harapannya:
   - ada kolom `caption`;
   - `SELECT` untuk `public`, sedangkan `INSERT`, `UPDATE`, `DELETE` hanya untuk `authenticated`;
   - hak `UPDATE` hanya `(authenticated, caption)`.

## 3. (Sekali saja) Pastikan RLS sudah aktif

Kalau `supabase_rls.sql` belum pernah dijalankan: buka file itu, baca, lalu jalankan di SQL Editor. File itu sudah memuat policy UPDATE juga.

Kalau ada policy lama yang mengizinkan `anon` / `public` untuk INSERT, UPDATE, atau DELETE, hapus lewat **Database → Policies**.

## 4. Matikan pendaftaran publik

1. **Authentication → Sign In / Providers** (di dashboard lama: **Authentication → Providers → Email**).
2. Matikan **Allow new users to sign up**. Login dengan email dan sandi tetap bisa untuk akun yang sudah ada.
3. Pastikan **Allow anonymous sign-ins** juga mati.
4. Buka **Authentication → Users**, pastikan hanya ada `admin@sangkottt.app`. Hapus akun lain yang tidak dikenal.
5. Kalau mau ganti sandi: klik akun itu, lalu **Send password recovery** atau atur ulang sandi.

## 5. Pengerasan bucket `galeri` (disarankan)

**Storage → galeri → ⋯ → Edit bucket**:

- **Public bucket**: nyala (supaya foto bisa dilihat dan diunduh semua orang).
- **Restrict file size**: misalnya 10 MB. Foto sudah dikecilkan di browser (sisi terpanjang 2000 px), jadi ini hanya pagar pengaman.
- **Allowed MIME types**: `image/jpeg, image/png, image/webp, image/gif`.

Cek juga **Storage → Policies**: untuk bucket `galeri` hanya `SELECT` yang boleh publik.

## 6. Kunci rahasia

- Di front-end hanya ada **anon key** (memang publik). Jangan pernah menempel `service_role` key di file mana pun di repo ini.
- Workflow `keep-supabase-alive.yml` memakai secrets `SUPABASE_URL` dan `SUPABASE_ANON_KEY`. Penambahan kolom `caption` tidak mengganggu ping-nya.

## 7. Cek manual setelah deploy (di HP)

1. Buka situs, foto tampil acak. Muat ulang, urutannya berubah.
2. Tap foto → penampil layar penuh. Geser kiri/kanan, tombol Unduh bekerja, tombol Tutup bekerja.
3. Tanpa masuk: tombol "Caption" dan "Hapus" **tidak** muncul.
4. Tap **Unggah** → masukkan sandi → pilih 1–2 foto percobaan → isi caption → unggah.
5. Buka foto percobaan → **Caption** → ubah → simpan.
6. Tap **Hapus** → konfirmasi muncul → hapus foto percobaan itu.
7. Tap **Kunci** → tombol Caption dan Hapus hilang lagi.
