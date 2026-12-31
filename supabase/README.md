# Supabase WARASAJI — Panduan Penyiapan

Proyek target: **WARASAJI** (`tetitbkhxtjbxkvewkmt`) —
https://supabase.com/dashboard/project/tetitbkhxtjbxkvewkmt

## Cara menerapkan skema

### Opsi A — Dashboard (paling mudah, tanpa CLI)
1. Buka proyek WARASAJI di Supabase Dashboard.
2. Menu **SQL Editor** → **New query**.
3. Tempel seluruh isi `migrations/0001_init_warasaji.sql` → **Run**.
4. (Opsional, untuk trial) jalankan juga `seed-contoh.sql` — berisi satu
   warung contoh + 10 menu contoh. Hapus/ganti dengan menu asli warung Anda.

### Opsi B — Supabase CLI
```bash
supabase link --project-ref tetitbkhxtjbxkvewkmt
supabase db push
```

## Menghubungkan aplikasi
1. Salin `.env.example` menjadi `.env.local`.
2. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari
   **Dashboard → Settings → API**.
3. Jalankan `npm run dev` — badge di header akan berubah menjadi
   **“🟢 Supabase Live”** dan pesanan kasir tampil real-time di dapur.

## Auth & RLS per tenant (migrasi 0003 — SUDAH DITERAPKAN)
Seluruh kebijakan `demo_all` lama telah diganti di proyek WARASAJI:
pengguna wajib login (Supabase Auth), dan hanya dapat mengakses data
warung tempat ia menjadi anggota (`profiles.auth_id`). Paket langganan
dapat dibaca publik; penulisan langganan hanya oleh super-admin.

**Menjadikan akun Anda super-admin platform** (setelah akun terdaftar
menjadi owner sebuah warung melalui layar "Daftar Warung Baru"):
```sql
update public.profiles
set peran = 'platform_admin'
where auth_id = (select id from auth.users where email = 'EMAIL_ANDA');
```
Super-admin otomatis diarahkan ke tab **Platform** saat login.

> **⚠️ Jangan menjalankan ulang migrasi 0001/0002 di proyek yang sudah live**
> (sudah terpasang 0001–0003): seed di dalamnya membuat tenant demo
> duplikat dan policy `demo_all` yang permisif hidup lagi. Pemasangan
> dari nol cukup sekali berurutan 0001 → 0002 → 0003; file 0003 kini
> idempoten sehingga aman dijalankan ulang bila perlu.

**Menghubungkan anggota ke warung yang sudah ada** (mis. tenant demo):
```sql
update public.profiles
set auth_id = (select id from auth.users where email = 'EMAIL_ANGGOTA')
where warung_id = '<uuid-warung>' and peran = 'owner';
```

## Status koneksi (terverifikasi 31 Desember 2026)
Proyek **WARASAJI** (`tetitbkhxtjbxkvewkmt`, region `ap-northeast-2`)
berstatus **ACTIVE_HEALTHY** dan terlihat dari konektor Supabase.
Skema sudah diterapkan dan terverifikasi: 11 tabel publik, kebijakan
RLS `demo_all` aktif, Realtime untuk `orders`/`order_items`/`menus`,
serta seed contoh, migrasi (2) langganan, dan migrasi (3) Auth/RLS per tenant (kebijakan `demo_all` sudah tidak ada) (1 warung demo, 3 kategori, 10 menu). Ganti data
contoh tersebut dengan menu warung asli Anda sebelum produksi.
