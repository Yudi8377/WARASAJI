# Deploy WARASAJI ke Produksi (Go-Live)

WARASAJI adalah aplikasi web statis (React + Vite) dengan backend cloud
Supabase. Sekali build, folder `dist/` bisa ditaruh di hosting statis apa
pun (Netlify, Vercel, GitHub Pages, server VPS/nginx).

## Cara tercepat — paket jadi

File **`WARASAJI-live.zip`** berisi hasil build siap tayang (sudah
terhubung ke proyek Supabase WARASAJI — anon key memang publik, keamanan
dilindungi RLS):

1. Ekstrak zip.
2. **Netlify**: seret folder hasil ekstrak ke <https://app.netlify.com/drop>
   (file `_redirects` di dalamnya membuat `/menu`, `/kasir`, `/dapur`,
   `/admin`, `/app` langsung bekerja).
3. **Vercel**: buat proyek baru → deploy folder tersebut (atau hubungkan
   repo ini; `vercel.json` sudah berisi rewrite SPA).
4. Selesai — WARASAJI live di URL hosting Anda.

> Catatan routing: build otomatis menyalin `index.html` ke folder tiap rute
> (`app/`, `menu/`, `kasir/`, `dapur/`, `admin/`) lewat
> `scripts/spa-routes.mjs`, sehingga deep-link langsung bekerja di hosting
> statis mana pun tanpa rewrite. `vercel.json` dan `_redirects` tetap
> disertakan sebagai cadangan.

## Cara build sendiri

```bash
npm install
# buat file .env.local (atau set di dashboard hosting, lihat bawah)
npm run build   # menghasilkan dist/
```

### Environment variables (menempel saat build!)

| Variabel | Isi | Wajib |
|---|---|---|
| `VITE_SUPABASE_URL` | URL proyek Supabase (`https://<ref>.supabase.co`) | ya |
| `VITE_SUPABASE_ANON_KEY` | Kunci *publishable/anon* (Supabase → Settings → API) | ya |
| `VITE_WARUNG_ID` | UUID warung default untuk menu publik | tidak |

> ⚠️ Vite menanam nilai env **saat build**. Bila mengubah env di hosting,
> lakukan **redeploy/rebuild** agar ikut. Jangan pernah memakai
> *service-role key* di sisi klien.

### Prasyarat database

Proyek Supabase harus sudah berisi migrasi 0001–0005
(`supabase/migrations/`). Rinciannya di `supabase/README.md`.
**Jangan** menjalankan ulang 0001/0002 di proyek live (akan membuat
tenant demo duplikat + policy permisif).

## Checklist setelah live

- [ ] Buka `/` — hub empat aplikasi tampil.
- [ ] Buka `/menu` — menu pelanggan tampil; uji satu pesanan.
- [ ] Daftar akun super-admin → jalankan SQL peran `platform_admin`
      (lihat `supabase/README.md`) → `/admin` terbuka.
- [ ] Cetak ulang **QR Meja & Buku Menu** dari domain produksi
      (`/menu` → Kelola Menu), karena QR berisi alamat situs saat dicetak.
- [ ] Tambahkan situs ke **Home Screen** HP (manifest PWA sudah disertakan).

## Domain kustom (opsional)

Hubungkan domain sendiri di dashboard hosting (Netlify/Vercel → Domain
settings), arahkan DNS sesuai petunjuk hosting, lalu **cetak ulang QR**
dari domain tersebut.


## GitHub Pages — yudi8377.github.io/WARASAJI

GitHub Pages proyek menyajikan situs dari subpath `/WARASAJI/`, jadi build
**wajib** memakai base tersebut: `npm run build:pages`. Build biasa (base
`/`) menghasilkan URL asset `/assets/...` di root domain → 404 → halaman kosong.

**Cara A — GitHub Actions (disarankan):**
1. Timpa isi repo branch `main` dengan `WARASAJI.zip` terbaru (kode sumber, bukan `dist`).
2. Repo → Settings → Secrets and variables → Actions → tambah secret
   `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (Supabase → Settings → API).
3. Repo → Settings → Pages → Source: **GitHub Actions**.
4. Push ke `main` → workflow `.github/workflows/pages.yml` berjalan →
   situs tayang di https://yudi8377.github.io/WARASAJI/

**Cara B — branch gh-pages:**
1. Buat branch `gh-pages`, unggah seluruh isi `WARASAJI-GitHub-Pages.zip` ke root branch itu.
2. Settings → Pages → Deploy from a branch → `gh-pages` / `(root)`.

Di Supabase (Authentication → URL Configuration → Redirect URLs) tambahkan
`https://yudi8377.github.io/WARASAJI/**` agar konfirmasi email kembali ke sini.
QR meja/buku yang dicetak dari domain ini otomatis berisi subpath yang benar.
