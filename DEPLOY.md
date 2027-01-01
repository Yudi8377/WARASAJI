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

## Pasca-Launch Komersial (langkah akun pemilik — tidak bisa dari kode)

### 1. GitHub Pages harus dari GitHub Actions
Settings → Pages → **Source: GitHub Actions** (bukan branch). Lalu Actions → *Deploy WARASAJI ke GitHub Pages* → Run workflow. Jangan ganti ke branch — situs akan menyajikan sumber mentah (`%BASE_URL%`, `/src/main.tsx`) dan semua rute 404.

### 2. Domain produksi
Beli domain (mis. `warasaji.id`) → Settings → Pages → Custom domain → isi domain → konfigurasi DNS di registrar (CNAME `www` → `yudi8377.github.io`, A record root ke IP GitHub Pages) → aktifkan *Enforce HTTPS*. Tambahkan domain ke Supabase Auth: Site URL + redirect `https://domain/**`. **Baru setelah domain final, cetak QR massal.**

### 3. Supabase Pro + SMTP
- Upgrade proyek ke **Pro** (US$25/bln): kuota & backup/PITR.
- SMTP sendiri: Supabase Dashboard → Authentication → SMTP → pasang Resend/SendGrid (host/port/user/pass + sender `no-reply@domain`). Tanpa ini, email reset sandi sangat terbatas.

### 4. Payment gateway (Midtrans)
- Daftar Midtrans (sandbox gratis) → salin Server Key.
- Supabase Dashboard → Edge Functions → Secrets: `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION` (`false` sandbox / `true` produksi), `SITE_URL`.
- Midtrans Dashboard → Settings → Payment Notification URL: `https://<PROJECT_REF>.supabase.co/functions/v1/payment-webhook`.
- Alur aplikasi: pemilik membuat tagihan via edge function `create-invoice` (Snap) → membayar → webhook memverifikasi signature SHA-512 → tagihan lunas & langganan diperpanjang otomatis. Tanpa kunci, tagihan manual tetap jalan dari Konsol Platform.

### 5. Backup mingguan otomatis
Workflow `.github/workflows/backup.yml` mengekspor semua tabel tiap Senin 03:00 UTC ke artefak (retensi 30 hari). Pasang secret repo `SUPABASE_SERVICE_ROLE_KEY` (Settings → Secrets → Actions). Tanpa secret, workflow berhenti sopan.

### 6. Sebelum go-live penuh
- Hapus/perbarui akun demo di proyek produksi (atau pisahkan proyek produksi dari demo).
- Ganti teks placeholder `[nama perusahaan]`/`[email kontak]` di halaman `/syarat` & `/privasi` dan tinjau dengan penasihat hukum.
- Urus clearance merek **DJKI** kelas 9/35/42/43 sebelum promosi besar.

---

## Langkah Detail Eksekusi Pemilik (31 Desember 2026, malam)

### 0) Perbaiki situs live — WAJIB PERTAMA (penyebab error %BASE_URL%)
Situs yang menyajikan `index.html` mentah berarti GitHub Pages **tidak** memakai build Actions.
1. Buka `github.com/Yudi8377/WARASAJI` → **Settings** → **Pages**.
2. **Build and deployment → Source** → pilih **GitHub Actions** (bukan "Deploy from a branch").
3. Tab **Actions** → workflow **Deploy WARASAJI ke GitHub Pages** → **Run workflow** → branch `main` → **Run workflow**.
4. Tunggu run **hijau/centang** (±2–3 menit). Bila merah, klik run-nya dan lihat step yang gagal — kirimkan teks/log merahnya.
5. Buka ulang situs dengan **Ctrl+Shift+R** (atau tab penyamaran). Error `%BASE_URL%favicon.png`/`manifest` hilang bila build yang tersaji.

### 3) Domain produksi
1. Beli domain, mis. di **Cloudflare Registrar**, **Hostinger**, atau **Niagahoster** (`.id` butuh KTP/dokumen; `.com` lebih cepat).
2. Di panel DNS domain tambahkan:
   - A ` @ ` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - CNAME `www` → `yudi8377.github.io`
3. GitHub repo → **Settings → Pages → Custom domain**: isi domain → Save → tunggu verifikasi DNS → centang **Enforce HTTPS**.
4. Workflow harus memakai build **root** (domain disajikan dari `/`, bukan `/WARASAJI/`): pada `.github/workflows/pages.yml` ganti langkah build menjadi `npm run build`. Jalankan workflow lagi.
5. Supabase Dashboard → Authentication → URL Configuration: **Site URL** = `https://domainmu/` dan Redirect URLs tambahkan `https://domainmu/**` (pertahankan juga `https://yudi8377.github.io/WARASAJI/**`).
6. QR meja/buku yang baru dicetak otomatis memakai domain baru (QR dibuat dari origin situs yang sedang dibuka). QR lama ber-domain github.io tetap bekerja, tetapi cetak ulang disarankan.

### 4a) SMTP untuk email reset sandi (Resend — gratis 100 email/hari)
1. Daftar di **resend.com** → **Domains → Add Domain** → masukkan domainmu → tambahkan record SPF/DKIM (dan DMARC bila diminta) di DNS → **Verify**.
2. **API Keys → Create API Key** → salin kunci (`re_...`).
3. Supabase Dashboard → **Project Settings → Authentication → SMTP Settings** → Enable custom SMTP:
   - Host: `smtp.resend.com` · Port: `465` · Username: `resend` · Password: API key Resend
   - Sender email: `no-reply@domainmu` · Sender name: `WARASAJI`
4. Uji: dari aplikasi klik **Lupa kata sandi** → email reset harus tiba → buka → tetapkan sandi baru di halaman `/reset`.

### 4b) Payment gateway Midtrans (sandbox dulu)
1. Daftar di **midtrans.com** (sandbox langsung aktif) → Dashboard → **Settings → Access Keys** → salin **Server Key** (dan Client Key bila perlu).
2. Supabase Dashboard → **Edge Functions → Secrets** → tambahkan:
   - `MIDTRANS_SERVER_KEY` = server key sandbox
   - `MIDTRANS_IS_PRODUCTION` = `false`
   - `SITE_URL` = `https://domainmu/` (sementara boleh URL GitHub Pages)
3. Midtrans Dashboard (sandbox) → **Settings → Configuration**:
   - Payment Notification URL: `https://tetitbkhxtjbxkvewkmt.supabase.co/functions/v1/payment-webhook`
   - Payment Finish Redirect URL: `https://domainmu/`
4. Uji sandbox: buat tagihan paket dari aplikasi/konsol → Snap terbuka → bayar dengan kartu uji `4811 1111 1111 1114` → webhook menandai tagihan **lunas** dan langganan diperpanjang otomatis.
5. Go-live: selesaikan verifikasi/KYU akun Midtrans → ganti Server Key production → set `MIDTRANS_IS_PRODUCTION=true` → ulangi uji nominal kecil sungguhan.

### 4c) Secret backup mingguan (GitHub)
1. Supabase Dashboard → **Project Settings → API** → salin **service_role** key.
2. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**: nama `SUPABASE_SERVICE_ROLE_KEY`, isi kunci tersebut.
3. Workflow `backup.yml` akan berjalan tiap Senin 03:00 UTC (atau manual via Actions → Run workflow) dan mengunggah ekspor semua tabel sebagai artefak (retensi 30 hari).

### Catatan nomor 2 (Supabase Pro) — ditunda sampai ada pemasukan
Aman untuk pilot: kuota gratis (DB 500 MB, egress 5 GB/bulan) cukup untuk beberapa warung. Naik ke Pro (US$25/bln) begitu warung aktif mendekati puluhan atau egress >3 GB/bulan — pantau di Supabase Dashboard → Usage.

---

## Jalur Live Paralel: Vercel (31 Desember 2026, sore)

- **https://warasaji.vercel.app sudah LIVE** dan terhubung ke Supabase (env var proyek `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` terpasang). Ini jalur paralel selama GitHub Pages diperbaiki — tidak perlu menunggu langkah nomor 1.
- **Penting — versi kode**: Vercel men-deploy dari repo GitHub `Yudi8377/WARASAJI`. Kode yang tayang = commit terakhir yang diunggah ke GitHub. Setelah mengunggah `WARASAJI.zip` terbaru ke GitHub, deploy harus dipicu ulang: kabari operator (deploy via API), atau tautkan ulang Git proyek di dashboard Vercel (Settings → Git → Connect Repository → `Yudi8377/WARASAJI`) agar deploy otomatis tiap push.
- **Secrets GitHub yang wajib** (Settings → Secrets and variables → Actions) agar workflow Pages menghasilkan build berkredensial — tanpa ini situs Pages hanya mode lokal:
  - `VITE_SUPABASE_URL` = `https://tetitbkhxtjbxkvewkmt.supabase.co`
  - `VITE_SUPABASE_ANON_KEY` = anon/publishable key dari Supabase Dashboard → Settings → API
  - `SUPABASE_SERVICE_ROLE_KEY` = service_role key (untuk workflow backup mingguan)
- Alur rilis kini: **unggah ZIP ke GitHub → (Pages: jalankan workflow) → (Vercel: deploy ulang/otomatis)**. Keduanya melayani basis kode yang sama.
