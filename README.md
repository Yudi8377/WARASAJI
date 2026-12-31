# WARASAJI 🏪🍛

**Klik di Kasir, Bunyi di Dapur, Omzet Terpantau.**

Aplikasi kasir warung dengan buku menu bergambar besar, layar dapur
(KDS) real-time, dan manajemen warung (menu, stok-ready, omzet, menu
terlaris) dalam satu sistem — target Android melalui PWA yang dapat
dibungkus menjadi APK dengan Capacitor.

> Konsep, blueprint lengkap, dan keputusan nama ada di
> [`docs/Blueprint-Aplikasi-Warung.md`](docs/Blueprint-Aplikasi-Warung.md).

## Fitur MVP

- **📖 Kasir** — grid menu foto/emoji besar + harga, pilihan jumlah,
  level pedas, dan catatan per item; kirim pesanan ke dapur.
- **👨‍🍳 Dapur** — kartu antrean dengan timer warna (🟢 <5 mnt,
  🟡 5–10 mnt, 🔴 >10 mnt), tombol *Mulai Dimasak → Tandai Siap*,
  bunyi bel pesanan baru.
- **📊 Owner** — omzet lunas, transaksi, menu terlaris, pembayaran
  terakhir, tambah menu, dan sakelar **Tersedia/Habis** yang langsung
  berlaku di layar kasir.
- **Pembayaran** — tunai dengan hitung kembalian otomatis, QRIS,
  kasbon, transfer.
- **🗺️ Platform (super-admin)** — daftar tenant warung, paket langganan
  (Starter/Pro/Cabang), status trial/aktif & tanggal berakhir, MRR,
  dan pendaftaran warung baru oleh platform.
- **📸 MenuSnap v1** — foto buku menu + tempel hasil OCR
  (`Nama | Harga` per baris) menjadi menu digital sekaligus.
- **🔐 Login tenant** — daftar warung baru (trial 14 hari) atau masuk;
  data tiap warung terisolasi RLS per keanggotaan, super-admin ke tab Platform.
- **Dua mode data**: Supabase (multi-device real-time) atau **Mode
  Demo Lokal** (localStorage + sinkron antar-tab) bila kunci Supabase
  belum diisi.

## Struktur repo

```
├── docs/            Blueprint & keputusan produk
├── assets/branding/ Logo utama, ikon aplikasi, wordmark, monokrom
├── public/brand/    Aset yang dipakai langsung oleh web app
├── supabase/
│   ├── migrations/0001_init_warasaji.sql   Skema database + RLS + Realtime
│   ├── seed-contoh.sql                     Data warung/menu contoh (opsional)
│   └── README.md                           Panduan penyiapan proyek
├── src/
│   ├── lib/supabase.ts                     Klien Supabase (env-driven)
│   ├── lib/data.ts                         Tipe, data contoh, store lokal
│   ├── App.tsx                             UI Kasir / Dapur / Owner
│   └── index.css                           Desain (palet brand WARASAJI)
├── .env.example       Contoh konfigurasi Supabase
└── index.html
```

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # isi kunci Supabase bila ingin mode Live;
                              # kosongkan untuk Mode Demo Lokal
npm run dev
```

Build produksi: `npm run build` · Pratinjau build: `npm run preview`

## Menyiapkan Supabase

Detail langkah demi langkah ada di [`supabase/README.md`](supabase/README.md).
Ringkasan: jalankan `supabase/migrations/0001_init_warasaji.sql` di
SQL Editor proyek WARASAJI, lalu (opsional) `seed-contoh.sql`, isi
`.env.local` dari **Settings → API**, dan aplikasi menjadi Live.

## Identitas visual

Logo utama bernuansa Nusantara: tiga huruf **A** dari WARASAJI menjadi
atap **gonjong Rumah Gadang**, matahari-uap, dan pita motif **tenun**.
Warna resmi: terakota `#bf5a39`, kunyit `#dd9426`, hijau daun
`#4f7c38`, indigo `#2b2650`, latar krem `#fcf0d6`.
Semua berkas di `assets/branding/`.

## Roadmap

- [x] Fase 1 MVP: kasir → dapur real-time, bayar, laporan owner, menu habis
- [ ] Supabase Auth + RLS per peran (ganti kebijakan demo)
- [ ] Fase 2: mode kilat klik-langsung, QR pesan dari meja, stok & HPP
      otomatis, kasbon digital, cetak struk Bluetooth
- [ ] Bungkus Android dengan Capacitor → APK/AAB (`com.warasaji.app`)
- [ ] Fase 3: multi-cabang, stasiun Bar vs Dapur, laporan WA

## Teknologi

React 19 + TypeScript + Vite · Supabase (Postgres, Realtime, Storage) ·
PWA siap Capacitor untuk Android.


## Halaman Aplikasi Terpisah

| Alamat | Aplikasi | Untuk siapa |
|---|---|---|
| `/` | Hub pemilih aplikasi | semua |
| `/menu` | Menu Pelanggan (QR meja) | pelanggan, tanpa login |
| `/kasir` | Kasir | kasir warung (login anggota) |
| `/dapur` | Dapur | juru masak (login anggota) |
| `/admin` | Dashboard Admin Platform | super-admin |
| `/app` | Aplikasi lengkap 4-tab + MenuSnap | semua peran |

## 🚀 Go-Live / Deploy

Lihat **[DEPLOY.md](DEPLOY.md)** — paket `WARASAJI-live.zip` (build siap unggah ke Netlify/Vercel/hosting statis mana pun) beserta checklist pasca-deploy.
