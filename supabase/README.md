# Supabase WARASAJI — Panduan Penyiapan

Proyek target: **WARASAJI** (`titetbkhxtjbxkvewkmt`) —
https://supabase.com/dashboard/project/titetbkhxtjbxkvewkmt

## Cara menerapkan skema

### Opsi A — Dashboard (paling mudah, tanpa CLI)
1. Buka proyek WARASAJI di Supabase Dashboard.
2. Menu **SQL Editor** → **New query**.
3. Tempel seluruh isi `migrations/0001_init_warasaji.sql` → **Run**.
4. (Opsional, untuk trial) jalankan juga `seed-contoh.sql` — berisi satu
   warung contoh + 10 menu contoh. Hapus/ganti dengan menu asli warung Anda.

### Opsi B — Supabase CLI
```bash
supabase link --project-ref titetbkhxtjbxkvewkmt
supabase db push
```

## Menghubungkan aplikasi
1. Salin `.env.example` menjadi `.env.local`.
2. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari
   **Dashboard → Settings → API**.
3. Jalankan `npm run dev` — badge di header akan berubah menjadi
   **“🟢 Supabase Live”** dan pesanan kasir tampil real-time di dapur.

## Catatan keamanan (penting sebelum produksi publik)
Migrasi awal memakai kebijakan RLS **permisif untuk anon** yang ditandai
`demo_all` karena MVP masih memakai PIN lokal di aplikasi. Sebelum
peluncuran publik:
- aktifkan Supabase Auth (email/PIN),
- hubungkan `profiles` ke `auth.users`,
- ganti kebijakan `demo_all` menjadi kebijakan per-peran
  (owner: semua, kasir: buat pesanan, dapur: ubah status).

## Status koneksi saat dokumen dibuat
Konektor Supabase yang terhubung ke sesi pengembangan hanya menampilkan
proyek lain (`jarimatika 3D`), sehingga proyek WARASAJI di atas **belum
bisa ditulis langsung dari sesi ini**. Skema disiapkan sebagai file agar
bisa dijalankan sekali klik di SQL Editor, atau sambungkan kembali
konektor dengan akun pemilik proyek WARASAJI.
