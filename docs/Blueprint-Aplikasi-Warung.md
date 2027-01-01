# Blueprint Aplikasi Warung — Konsep, Nama & Rancangan Sistem

> **Versi:** 2.3 — Laporan Bos terpisah, CRUD menu lengkap, kedaluwarsa otomatis • clearance merek pending
> **Tanggal:** 31 Desember 2026  
> **Status:** Menunggu repo & proyek Supabase dari pemilik warung untuk tahap pengembangan

> **✅ Keputusan nama — 31 Desember 2026:** Nama aplikasi yang dipilih adalah **WARASAJI**. Nama usulan awal “SajiKu” tetap dibatalkan karena berisiko bentrok dengan merek Sajiku milik PT Ajinomoto Indonesia. WARASAJI dipilih dengan catatan wajib pemeriksaan merek DJKI — khususnya terhadap merek WARASA dan SAJIKU — sebelum peluncuran publik dan pendaftaran merek (lihat Adendum di akhir dokumen).

---

## 1. Nama Aplikasi — WARASAJI ✅ Dipilih

| Aspek | Penjelasan |
|---|---|
| **Nama pilihan** | **WARASAJI** (diputuskan pemilik warung, 31 Desember 2026) |
| **Makna singkat** | Akronim **WA**rung + **RA**sa + **SAJI** — warung, rasa, dan penyajian dalam satu aplikasi |
| **Tagline** | *Klik di Kasir, Bunyi di Dapur, Omzet Terpantau.* |
| **Kesan** | Delapan huruf, khas dan belum ditemukan dipakai persis sebagai aplikasi/merek kuliner dalam penelusuran web awal; tetap terdengar Indonesia dan mudah diucapkan |
| **Package Android (usulan)** | `com.warasaji.app` — perlu dicek ketersediaan package & nama di Play Console sebelum dikunci |
| **Logo (dipilih) 🏆** | Emblem Nusantara: tiga huruf **A** dari WARASAJI menjadi tiga atap **gonjong Rumah Gadang**, matahari-uap di tengah, dan pita motif **tenun** di alas; wordmark indigo. Warna: terakota, kunyit emas, hijau daun, indigo. Asset di folder `warasaji-brand/`: `warasaji-logo-nusantara.png` (logo utama), `warasaji-app-icon-1024.png` / `-512.png` (ikon Android), `warasaji-wordMark.png`, `warasaji-emblem-transparent.png`, `warasaji-logo-mono.png`. |
| **Catatan merek** | **Wajib clearance DJKI sebelum rilis publik.** Nama ini berdekatan dengan merek bumbu WARASA (PT Kemfarm Indonesia) pada enam huruf pertamanya dan memuat unsur SAJI yang juga ada pada SAJIKU (Ajinomoto). Risiko dinilai lampu kuning — lihat Adendum di akhir dokumen. |

### Nama alternatif (jika ingin lebih eksplisit)

| Nama | Tagline | Karakter |
|---|---|---|
| **WarungKu** | Kasir, Dapur & Laporan dalam Satu Aplikasi | Paling jelas untuk pemula |
| **KlikDapur** | Satu Klik Langsung ke Dapur | Menonjolkan fitur klik=langsung masak |
| **TemanWarung** | Teman Harian Pemilik Warung | Hangat, komunitas UMKM |
| **DapurKu POS** | — | Mirip Kitchen Display System profesional |

> Nama WARASAJI adalah pilihan final pemilik; nama alternatif di tabel ini hanya cadangan apabila clearance merek menghasilkan risiko keberatan yang tinggi.

---

## 2. Masalah yang Diselesaikan

Di warung pada umumnya:

1. Kasir mencatat pesanan di kertas/nota → tulisan dapur tidak terbaca / hilang.
2. Pelayan bolak-balik teriak ke dapur → pesanan tertukar antar meja.
3. Pemilik tidak tahu omzet hari ini kecuali datang / tanya kasir, rawan selisih.
4. Menu habis tapi kasir masih menawarkan → pelanggan kecewa.
5. Hitung uang, kembalian, dan kasbon pelanggan manual di buku → sering salah.
6. Tidak tahu menu mana yang paling laris / paling untung.

**Solusi WARASAJI:** satu sistem, tiga layar yang saling terhubung *real-time*.

```
        ┌──────────────────┐
        │  HP Kasir/Pelayan │  Buku menu besar, foto & harga
        │  (layar pesanan)  │
        └────────┬─────────┘
                 │ klik pesanan → langsung terkirim
                 ▼
        ┌──────────────────┐        ┌──────────────────┐
        │ Database & Realtime│◄────►│  HP/Tablet Dapur  │
        │     (Supabase)    │        │  layar antrian masak│
        └────────┬─────────┘        └──────────────────┘
                 │
                 ▼
        ┌──────────────────┐
        │  HP Pemilik (Bos) │  Omzet, laporan, stok, menu habis
        │  (layar manajemen)│
        └──────────────────┘
```

Kuncinya bukan "dua aplikasi terpisah", melainkan **satu aplikasi dengan 3 peran** yang login-nya dibedakan PIN/role. Lebih murah dirawat, data selalu sinkron, dan cukup satu kali install di semua HP Android warung.

---

## 3. Ide Awal + Pengembangan "Lebih Hebat"

### Ide awal dari permintaan
- Daftar menu seperti **buku menu**: foto makanan besar, harga jelas.
- Saat menu **diklik → otomatis diteruskan ke dapur** untuk segera diolah.

### Pengembangan ide tersebut (yang membuat aplikasi ini unggul)

**A. Untuk kasir / pelayan**
1. **Dua mode pesan** (bisa dipilih pemilik di pengaturan):
   - *Mode Pesanan (default):* klik menu masuk keranjang pesanan satu pelanggan/meja → tekan **Kirim ke Dapur** sekali. Cocok untuk pesanan banyak item sekaligus.
   - *Mode Kilat (klik langsung masak):* satu klik = satu tiket dapur. Cocok untuk warung kopi / antrean cepat. Tanpa tombol kirim sama sekali — sesuai ide awal.
2. **Tombol raksasa & foto besar** — jari berminyak/karyawan tidak tech-savvy tetap bisa memencet tanpa salah. Target sentuh minimum 56dp.
3. **Pilihan per item dalam 1 ketuk:** jumlah (+/−), level pedas (Tidak pedas / Sedang / Pedas / Extra), catatan ("tanpa bawang", "nasi setengah"), topping tambahan.
4. **Pencarian + kategori** (Makanan Berat, Gorengan, Minuman, Paket Hemat) dan label: ⭐ Terlaris, 🔥 Pedas, ❌ Habis (otomatis abu-abu & tidak bisa diklik).

**B. Untuk dapur (bagian paling "wow")**
5. **Bunyi + suara panggilan saat pesanan baru masuk**: "ting!" dan TTS opsional: *"Meja 3, nasi goreng pedas dua, es teh satu."* Dapur tidak perlu mengecek HP terus.
6. **Kartu antrian besar per pesanan** dengan timer berjalan: 🟢 <5 menit, 🟡 5–10 menit, 🔴 >10 menit (telat). Urutan otomatis dari yang paling lama menunggu.
7. **Tombol status satu sentuhan:** `Baru → Dimasak → Siap Saji`. Begitu "Siap", kasir langsung dapat notifikasi/papan panggil menyala.
8. **Perutean stasiun (lanjutan):** minuman langsung ke kartu "Bar/Minuman", makanan ke "Dapur" — tidak menunggu satu sama lain. Di MVP bisa digabung dulu.
9. **Kartu resep mini (lanjutan):** klik item menampilkan takaran bumbu singkat → karyawan baru tetap bisa masak konsisten.

**C. Untuk pelanggan**
10.28 **QR di meja (Fase 2):** pelanggan scan → melihat buku menu yang sama → pesan sendiri dari HP → masuk kasir & dapur. Antrean kasir hilang, tidak ada salah catat.
11. **Papan panggil digital:** nomor pesanan berubah status "Sedang dibuat… → Siap, silakan ambil". Bisa ditampilkan di TV/HP di depan warung.

**D. Untuk pemilik / manajemen — ini yang biasanya tidak ada di aplikasi menu biasa**
12. **Dashboard hari ini:** omzet, jumlah transaksi, rata-rata belanja, dibanding kemarin.
13. **Menu terlaris & grafik jam ramai** (mis. puncak jam 12.00–13.00) → dasar jadwal karyawan & promo jam sepi.
14. **Tombol "Habis" satu ketuk:** dari HP bos maupun kasir/dapur — menu langsung hilang dari semua perangkat.
15. **Laporan tutup hari otomatis:** total penjualan per menu, tunai vs QRIS, selisih kas. Bisa dibagikan ke WhatsApp.
16. **Modal/HPP & stok sederhana (Fase 2):** tiap menu punya resep (mis. Nasi Goreng = 200g nasi + 1 telur + …). Stok berkurang otomatis tiap terjual; muncul peringatan *"Telur tinggal 2 kg"*.
17. **Kasbon digital (Fase 2):** buku utang pelanggan tercatat rapi per nama, ada tombol ingatkan via WhatsApp — menggantikan buku tulis.
18. **Pembayaran fleksibel + hitung kembalian otomatis:** Tunai (input uang dibayar → kembalian tampil besar), QRIS (catat manual/lihat bukti), Kasbon. Cetak struk Bluetooth opsional.

---

## 4. Tiga Layar Utama (Blueprint Wireframe)

### 4.1 Layar Kasir — "Buku Menu Digital"

```
┌─────────────────────────────────────┐
│ 🏪 WARASAJI  Warung Bu Tini   🔔 2    │  ← header: nama warung, pesanan siap
│ [🔍 Cari menu.......]  [Meja: 3 ▾]  │
│ (Semua)(Nasi)(Mie)(Gorengan)(Minum) │  ← chip kategori
├──────────────┬──────────────────────┤
│  🍛          │  🍜                  │
│  Nasi Goreng │  Mie Goreng          │
│  Rp15.000 ⭐ │  Rp13.000            │
├──────────────┼──────────────────────┤
│  🍗  HABIS   │  🧋                  │
│  Ayam Geprek │  Es Teh Manis        │
│  Rp12.000    │  Rp5.000             │
├─────────────────────────────────────┤
│ 🛒 Meja 3 • 3 item • Rp38.000       │
│ [🔔 KIRIM KE DAPUR ➜]  (besar!)     │
└─────────────────────────────────────┘
```

Alur: klik menu → *bottom sheet* pilihan qty/pedas/catatan → **+ Tambah** → keranjang di bawah bertambah dengan animasi → **Kirim ke Dapur**. Pesanan langsung muncul di dapur (<1 detik via Supabase Realtime) dan berstatus *Baru*.

### 4.2 Layar Dapur — Kitchen Display System (KDS)

```
┌─────────────────────────────────────┐
│ 👨‍🍳 DAPUR        [Baru 3][Dimasak 1]│
├─────────────────────────────────────┤
│ 🔴 MEJA 3 — A-042      ⏱ 07:42      │ ← kartu merah = telat
│ • Nasi Goreng Pedas x2               │
│ • Es Teh Manis x2                    │
│ Catatan: nasi setengah               │
│ [▶ MULAI DIMASAK]                    │
├─────────────────────────────────────┤
│ 🟢 TAKEAWAY — Budi   ⏱ 02:15        │
│ • Mie Goreng Sedang x1               │
│ [▶ MULAI DIMASAK]                    │
└─────────────────────────────────────┘
```

- Font besar, kontras tinggi, bisa mode gelap & *fullscreen* (layar mengunci tetap menyala).
- Suara bel saat kartu baru masuk. Tidak ada menu kecil-kecil.
- Tombol dibuat lebar untuk disentuh tangan basah/berminyak.

### 4.3 Layar Pemilik — Manajemen

```
┌─────────────────────────────────────┐
│ 📊 Hari Ini, Sabtu 31 Des            │
│ Omzet       Rp 845.000  (▲ 12%)      │
│ Transaksi   47          Rata-rata    │
│                           Rp17.979   │
├─────────────────────────────────────┤
│ 🏆 Terlaris: Nasi Goreng (23x)       │
│ Jam ramai: 12.00–13.00  tertinggi    │
├─────────────────────────────────────┤
│ Menu hari ini:                       │
│ Nasi Goreng        [Aktif ●]         │
│ Ayam Geprek        [HABIS ○]         │
│ [Edit Menu & Harga] [Tutup Buku]     │
└─────────────────────────────────────┘
```

Menu: Ringkasan Hari Ini · Riwayat Pesanan · Menu & Harga (tambah/edit/hapus, foto dari galeri) · Stok & HPP · Kasbon · Pengaturan (mode kilat/pesanan, printer, PIN karyawan).

---

## 5. Alur Status Pesanan (State Machine)

```
                 ┌──────────┐
   Klik Kirim ──►│   BARU   │──► Dapur mulai ──► ┌───────────┐ ──► ┌──────────┐
                 └──────────┘                    │ DIMASAK   │     │ SIAP     │
                      │                          └───────────┘     └────┬─────┘
                      └─► Batal (dengan PIN kasir/bos, tercatat)       │
                                       Kasir serahkan + bayar ──► ┌──────────▼─┐
                                                                  │ SELESAI/   │
                                                                  │ DIBAYAR    │
                                                                  └────────────┘
```

Setiap perpindahan status **tercatat waktu & siapa yang menekan** (jejak audit sederhana, anti-salah paham "siapa yang mengubah").

---

## 6. Arsitektur Teknis & Blueprint Supabase

### 6.1 Prinsip
- **Mobile-first Android murah meriah:** HP Android entry-level (RAM 2–3 GB) harus lancar. Tidak ada animasi berat.
- **Offline-tolerant:** internet warung mati → pesanan tetap tercatat di HP kasir, antrean dapur lokal tetap jalan, sinkron otomatis saat online kembali. (Diimplementasikan bertahap; MVP cukup *queue* sederhana.)
- **Satu backend:** Supabase (Postgres + Realtime + Auth + Storage foto) — tidak perlu server sendiri.

### 6.2 Pilihan teknologi (menunggu repo — salah satu dipilih saat repo diterima)

| Opsi | Cocok bila repo… | Cara jadi APK Android | Catatan |
|---|---|---|---|
| **A. Flutter** ⭐ rekomendasi bila repo kosong | Belum ada repo / bebas | Build `.apk`/AAB resmi | Satu kode Android+iOS+web, UI buku menu paling fleksibel |
| **B. React/Next.js + Capacitor** | Repo sudah web (Next/React) | Web dibungkus Capacitor → APK | Tercepat bila sudah ada repo web |
| **C. Kotlin native** | Repo Android native | Langsung Android Studio | Paling native, tapi pengembangan lebih lambat |

> Dokumen ini netral-teknologi: skema database & alur di bawah berlaku untuk opsi apa pun.

### 6.3 Skema database (rancangan Supabase / Postgres)

```sql
warungs        (id, nama, alamat, logo_url, timezone)
users          (id/auth_id, warung_id, nama, peran: owner|kasir|dapur, pin_hash)
categories     (id, warung_id, nama, urutan, stasiun: dapur|bar)
menus          (id, warung_id, kategori_id, nama, harga INT (rupiah),
                harga_modal INT, foto_url, deskripsi, aktif BOOL,
                terlaris BOOL, estimasi_menit INT, urutan)
menu_options   (id, menu_id, tipe: pedas|tambahan|catatan_template, nama, harga_tambahan)
ingredients    (id, warung_id, nama, satuan, stok DECIMAL, stok_minimum)
menu_resep     (menu_id, bahan_id, jumlah)            -- untuk HPP & stok otomatis
orders         (id, warung_id, kode_antrean "A-042", tipe: dine_in|takeaway|qr_meja,
                no_meja, nama_pemesan, status, subtotal, diskon, total,
                kasir_id, dibuat_pada, selesai_pada)
order_items    (id, order_id, menu_id, nama_snapshot, qty, harga_snapshot,
                level_pedas, catatan, stasiun, status_item)
payments       (id, order_id, metode: tunai|qris|kasbon, nominal,
                uang_dibayar, kembalian)
kasbon         (id, warung_id, nama_pelanggan, order_id, nominal, lunas BOOL, catatan)
```

Catatan penting:
- **Harga disimpan sebagai angka bulat rupiah** (bukan float) dan disalin (*snapshot*) ke `order_items` saat transaksi — harga boleh berubah besok, riwayat lama tetap benar.
- **Realtime channel** per warung: tabel `orders` & `order_items` & `menus.aktif` di-*subscribe* layar dapur & kasir. Perubahan status satu HP langsung terlihat di HP lain.
- **Storage:** foto menu di bucket publik `menu-photos`, ukuran dikompresi di HP sebelum upload.
- **Row Level Security (RLS):** user hanya bisa membaca data `warung_id`-nya sendiri. Peran dapur hanya boleh meng-*update* status; kasir membuat pesanan; owner semua akses.

### 6.4 Cetak & perangkat (Fase 2)
Printer struk Bluetooth 58mm (dapur & pelanggan) via plugin Flutter/Capacitor; QRIS tampil sebagai gambar statis warung (pencatatan manual dulu, integrasi payment gateway menyusul bila perlu).

---

## 7. Rencana Pengembangan Bertahap

### Fase 1 — MVP (target inti, harus jalan mulus)
- [ ] Login peran (PIN kasir / dapur / owner)
- [ ] CRUD menu: nama, harga, kategori, foto, label habis/aktif
- [ ] Layar Kasir: grid foto besar, keranjang, qty, level pedas, catatan, meja/nama
- [ ] **Klik kirim → dapur bunyi & kartu muncul real-time**
- [ ] Layar Dapur: antrian, timer warna, tombol Baru→Dimasak→Siap
- [ ] Kasir terima notifikasi "Siap", catat bayar Tunai/QRIS + kembalian otomatis
- [ ] Dashboard owner: omzet hari ini, transaksi, menu terlaris, riwayat & tutup buku

### Fase 2 — Pintar & Hemat Tenaga
- [ ] Mode Kilat (klik langsung masak), mode QR pesan dari meja pelanggan
- [ ] Stok & resep/HPP otomatis, peringatan stok menipis
- [ ] Kasbon digital + pengingat WhatsApp
- [ ] Cetak struk Bluetooth, laporan harian ke WhatsApp owner

### Fase 3 — Skala
- [ ] Multi-cabang, perutean stasiun Bar vs Dapur, program loyalitas/stempel
- [ ] Saran menu mati/promo jam sepi dari data penjualan

---

## 8. Desain & Pengalaman (penting untuk warung)

| Prinsip | Penerapan |
|---|---|
| Huruf & ikon besar | Nama menu ≥18sp, harga tebal & kontras, ikon kategori pakai emoji/foto asli |
| Satu tangan, satu jempol | Keranjang & tombol kirim selalu di bawah; tombol dapur selebar kartu |
| Bahasa Indonesia sederhana | "Kirim ke Dapur", "Habis", "Siap Saji" — tanpa istilah POS asing |
| Kontras dapur | Mode gelap kontras tinggi anti-silau lampu warung |
| Cepat & ringan | Foto menu dikecilkan otomatis; aplikasi harus membuka <3 detik di HP murah |

---

## 9. Yang Perlu Disiapkan Pemilik Sebelum Coding

1. **Repo** (GitHub/GitLab) — kosong atau berisi proyek awal; sebutkan politisi stack-nya bila ada.
2. **Proyek Supabase** warung ini sendiri (jangan dicampur proyek lain) + URL & *anon key* akan dibagikan saat tahap integrasi.
3. **Nama warung resmi, logo** (bila ada), alamat.
4. **Daftar menu pertama:** nama, harga jual, kategori, foto (boleh menyusul), mana yang minuman/makanan.
5. (Opsional Fase 2) Harga modal & resep takaran per menu; nama pelanggan kasbon; printer Bluetooth yang dipakai.

---

## 10. Keputusan yang Perlu Dipastikan Pemilik

1. ✅ Nama final (keputusan pemilik): **WARASAJI** — langkah berikutnya adalah clearance merek DJKI sebelum rilis publik.
2. Mode pesan utama: **Mode Pesanan** (keranjang meja) atau **Mode Kilat** (klik langsung)?
3. Dapur satu layar gabungan dulu, atau pisah Bar (minuman) & Dapur (makanan)?
4. Pembayaran Fase 1 cukup catat Tunai/QRIS manual, atau langsung cetak struk?
5. Stack repo yang disediakan: Flutter, web (Next/React), atau Android native?

*Setelah repo & Supabase diterima, langkah berikutnya: (1) buat migrasi skema di atas, (2) pasang kerangka 3 layar, (3) sambungkan Realtime kasir→dapur, (4) uji di dua HP Android.*

---
**WARASAJI — Klik di Kasir, Bunyi di Dapur, Omzet Terpantau.** 🍛🔔


---

## Adendum — Keputusan Nama WARASAJI (bagian ini mengalahkan Bagian 1 lama)

- **Nama yang dipilih: WARASAJI** — diputuskan pemilik warung pada 31 Desember 2026.
- **SajiKu: tetap dibatalkan.** Nama usulan awal itu identik bunyinya dengan merek Sajiku milik PT Ajinomoto Indonesia (tepung bumbu/bumbu praktis, diluncurkan 1999) sehingga berisiko tinggi. Nama “SajianKu” juga tidak dipakai karena masih berpola SAJI…KU dan merupakan frasa umum.
- **Alasan WARASAJI dipilih:** akronim WARung–RAasa–SAJI yang mewakili fungsi aplikasi (kasir–dapur–penyajian); dalam penelusuran web awal tidak ditemukan aplikasi/merek persis bernama WARASAJI; secara keseluruhan lebih berbeda dari SAJIKU dibandingkan SajianKu.
- **Catatan risiko yang disadari (lampu kuning):**
  - Enam huruf pertama **WARASA** identik dengan merek bumbu Jepang halal WARASA milik PT Kemfarm Indonesia — bidangnya berdekatan (kuliner/dapur), meskipun barangnya berbeda kelas (bumbu vs perangkat lunak/layanan).
  - Unsur akhiran **SAJI** juga terdapat pada SAJIKU (Ajinomoto), merek terkenal di bidang bumbu.
  - Karena itu WARASAJI **belum boleh dianggap bebas merek** hanya dari penelusuran web.
- **Checklist sebelum nama dikunci untuk rilis publik:**
  1. Penelusuran PDKI/DJKI untuk WARASAJI dan kemiripannya (WARASA, SAJIKU, SAJIANKU) pada Kelas 9 (perangkat lunak), 35 (layanan bisnis/POS), 42 (SaaS), dan 43 (jasa penyajian makanan/minuman) — status terdaftar dan dalam proses.
  2. Cek nama & package `com.warasaji.app` di Google Play Console.
  3. Cek ketersediaan domain `.id`/`.com` dan username media sosial utama.
  4. Bila hasil pemeriksaan menunjukkan risiko keberatan yang tinggi, pertimbangkan nama cadangan **Sedaku** atau **Rasaji** sebelum logo/domain diproduksi massal.
- Semua penyebutan nama aplikasi dalam dokumen ini selanjutnya merujuk pada **WARASAJI**.


---

## Adendum 2 — Model Bisnis: SaaS Multi-Tenant untuk Banyak Warung (31 Desember 2026)

Klarifikasi pemilik produk: **belum memiliki warung, nama warung, menu, maupun harga sendiri.** WARASAJI dibangun sebagai **produk/platform** yang nantinya ditawarkan kepada banyak warung dengan sistem langganan — bukan aplikasi untuk satu warung milik pemilik platform.

- **Setiap warung pelanggan = satu tenant** (`warungs.id`). Seluruh data tenant (menu, harga, pesanan, pembayaran, kasbon, stok) terisolasi dan tidak tercampur antar-warung; fondasi isolasinya adalah `warung_id` pada setiap tabel + RLS.
- **Dua sisi pengguna:**
  - *Sisi warung pelanggan:* owner warung + kasir + dapur mengelola warungnya sendiri (profil, menu & foto, harga, karyawan, pesanan, laporan).
  - *Sisi platform (Anda):* super-admin mengelola tenant, paket langganan, masa trial, status aktif/nonaktif, dan perpanjangan.
- **Data “Warung Contoh” + 10 menu seed** yang ada di Supabase saat ini adalah **tenant demo/etalase** untuk presentasi ke calon pelanggan dan pengujian — bukan data final. Data tersebut dapat dihapus/diriset sebelum WARASAJI dikomersialkan.
- **Alur onboarding target:** warung mendaftar → masa trial → mengisi profil, menu, harga, dan foto sendiri → mengundang kasir/dapur → memakai HP kasir & dapur → berlangganan bulanan/tahunan.
- **Yang sudah siap dari fondasi saat ini:** skema tenant-aware (`warung_id` di semua tabel inti), pemisahan peran kasir/dapur/owner per warung, Realtime per warung.
- **Yang belum dibangun (tahap komersial):** Supabase Auth per anggota tenant, pemilihan tenant setelah login (fungsi `resolveWarungId()` saat ini hanya memilih warung pertama untuk demo), tabel `plans`/`subscriptions` (status trial/aktif/jatuh-tempo/nonaktif, batas fitur per paket bila perlu), dashboard super-admin platform, dan alur pembayaran langganan (manual QRIS/transfer lebih dulu, payment gateway menyusul).
- Bagian dokumen mana pun yang berbunyi seolah-olah aplikasi ini hanya untuk warung milik pemilik platform (mis. “siapkan daftar menu Anda”) kini cukup dibaca sebagai **“siapkan oleh setiap warung pelanggan pada saat onboarding”**.


---

## Adendum 3 — Konsep Terbaik: WARASAJI sebagai “Warung OS” (31 Desember 2026)

Pemosisian ulang: WARASAJI bukan sekadar aplikasi kasir, melainkan **Warung OS** — karyawan digital warung yang tidak pernah lupa pesanan, tidak pernah salah dengar, dan tidak pernah pulang. Nilai jualnya dibingkai sebagai “lebih murah dari satu kali gaji karyawan, lebih murah dari kerugian salah catat sebulan”.

**Lima modul ekosistem:**
1. **WARASAJI Kasir** — buku menu besar, kirim sekali ke dapur.
2. **WARASAJI Dapur** — layar antrean timer warna + bunyi/TTS pesanan baru.
3. **WARASAJI Bos** — omzet, terlaris, menu habis, tutup buku dari HP owner.
4. **WARASAJI Meja** — QR pesan mandiri pelanggan (Fase 2).
5. **WARASAJI Platform** — dashboard super-admin pemilik platform: daftar tenant, trial jatuh tempo, status langganan, MRR, dan deteksi dini warung yang berisiko berhenti (anti-churn).

**Kejutan pembeda:**
- **MenuSnap** — calon warung memotret buku menu kertas; nama & harga dibantu diekstrak menjadi menu digital. Onboarding target < 15 menit sampai pesanan pertama.
- **Dapur Bersuara** — pesanan dibacakan (TTS) agar dapur tidak perlu menatap layar.
- **Kasbon Pintar via WhatsApp** — catatan utang digital + pengingat sopan + rekap.
- **Laporan Tutup Buku ke WA Bos** — ringkasan harian terkirim tiap tutup hari.
- **Offline-first** untuk kasir/dapur lokal, sinkron otomatis saat online.

**Hipotesis paket langganan (rancangan awal, untuk diuji ke pasar — bukan harga final):**
- Trial 14 hari — Rp 0, semua fitur Pro, tanpa kartu kredit.
- Starter — Rp 49 rb/warung/bulan (tahunan: Rp 490 rb).
- Pro — Rp 99 rb/warung/bulan (tahunan: Rp 990 rb) — termasuk QR Meja, stok/HPP.
- Cabang — Rp 249 rb/jaringan/bulan (tahunan: Rp 2,49 jt).
Pembayaran tahap awal manual QRIS/transfer yang dicatat super-admin; payment gateway menyusul.

**Metrik kunci:** *activation* (warung mencapai pesanan pertama < 15 menit), warung aktif mingguan, MRR langganan, dan konversi trial→berbayar.

**Roadmap 90 hari:** (1) fondasi SaaS — auth tenant, onboarding, MenuSnap v1, clearance merek; (2) Platform + langganan manual, pilot 5 warung, APK Capacitor; (3) QR Meja, laporan WA, kasbon/stok, warung berbayar pertama sebagai bukti & referral.

Presentasi visual konsep ini: `WARASAJI-Konsep-Presentasi.html`.


---

## Adendum 4 — Kemajuan Implementasi (31 Desember 2026)

- **Logo resmi disahkan pemilik:** berkas `logo 1.png` yang dikirim pemilik identik (hash sama) dengan logo Nusantara terpilih sebelumnya (tiga atap gonjong dari huruf A, matahari-uap, pita tenun). Logo ini adalah master resmi di `assets/branding/warasaji-logo-nusantara.png` beserta turunannya (ikon aplikasi, wordmark, transparan, monokrom).
- **Migrasi Supabase (2) diterapkan:** `0002_langganan_platform.sql` — tabel `plans` & `subscriptions`, peran profil `platform_admin`, kolom `auth_id`, `slug`/`is_active` pada warungs, index satu langganan berjalan per warung, RLS demo, dan seed paket Starter/Pro/Cabang. Tenant demo (Warung Contoh) memiliki trial Pro 14 hari sebagai contoh.
- **Tab Platform (super-admin) v1** di aplikasi: statistik tenant/langganan/MRR, daftar warung + status + tanggal berakhir, kartu paket, dan formulir pendaftaran warung baru (membuat warung + profil owner + langganan trial/aktif).
- **MenuSnap v1** di tab Owner: unggah foto buku menu sebagai bukti visual, tempel/ketik hasil bacaan OCR satu baris per menu (`Nama | Harga`), pratinjau hasil parsing, lalu impor massal menjadi menu digital.
- **Tahap berikutnya:** Supabase Auth anggota tenant + pemilihan tenant pasca-login, pengetatan RLS per peran (menggantikan `demo_all`), pengingat jatuh tempo/jatuh-tempo otomatis, lalu QR Meja & laporan WA.


---

## Adendum 5 — Auth Tenant & RLS per Peran Diterapkan (31 Desember 2026)

- **Migrasi Supabase (3) `0003_auth_rls.sql` diterapkan:** kebijakan permisif `demo_all` dihapus dari semua tabel dan diganti 25 kebijakan berbasis keanggotaan — anggota hanya dapat mengakses data warungnya sendiri (`current_warung_ids()`), super-admin platform (`peran='platform_admin'`) mengakses semua tenant, `plans` dapat dibaca publik untuk layar daftar, dan penulisan `subscriptions` hanya oleh platform.
- **RPC `register_tenant`** (SECURITY DEFINER, hanya untuk pengguna login) membuat warung + profil owner + langganan (trial 14 hari / aktif) dalam satu transaksi — dipakai layar “Daftar Warung Baru”, sehingga pendaftaran mandiri aman dari celah RLS.
- **Aplikasi:** dalam mode Supabase, pengguna wajib **masuk** (email/password) atau **daftar warung baru**; konteks tenant diambil dari `profiles.auth_id` pengguna (`resolveUserContext`), super-admin otomatis diarahkan ke tab Platform, dan tersedia tombol keluar. Mode Demo Lokal tetap berfungsi bila env Supabase kosong (pengembangan).
- **Mengaktifkan super-admin:** setelah akun Anda terdaftar sebagai owner sebuah warung, jalankan di SQL Editor:
  `update public.profiles set peran='platform_admin' where auth_id = (select id from auth.users where email = 'email@anda');`
  (Detail ada di `supabase/README.md`.)
- **Tahap berikutnya:** undang kasir/dapur sebagai anggota tenant (tautan `auth_id` oleh owner/super-admin), aksi langganan dari Platform (perpanjang/aktifkan/nonaktifkan), pemeriksaan Supabase Email Confirmation di Settings bila pendaftaran meminta konfirmasi, lalu QR Meja & laporan WA.


---

## Adendum 6 — Empat Aplikasi Terpisah (31 Desember 2026)

- Aplikasi kini dapat dibuka sebagai halaman terpisah (routing pathname, satu build):
  - `/` — **Hub** pemilih aplikasi.
  - `/menu` — **Menu Pelanggan** (QR meja): pilih meja, kategori, keranjang, pesan → masuk dapur; mode Kelola Menu untuk pemilik yang login.
  - `/kasir` — **Kasir** mandiri: buku menu besar, modal opsi (qty/pedas/catatan), keranjang, kirim ke dapur, terima pembayaran.
  - `/dapur` — **Dapur** mandiri: tiket gelap layar-penuh, timer berwarna + bunyi, filter stasiun Dapur/Bar.
  - `/admin` — **Dashboard Admin (Platform)**: statistik tenant/MRR, tabel warung dengan aksi perpanjang 30 hari / trial 14 hari / aktif-nonaktifkan, kartu paket, formulir daftar warung.
  - `/app` — aplikasi lengkap 4-tab sebelumnya (termasuk MenuSnap & laporan Owner).
- **Migrasi (4) `0004_menu_publik.sql` diterapkan:** akses anon terbatas ke menu publik (policy `*_select_public` untuk warung/kategori/menu aktif) dan RPC `place_public_order` (SECURITY DEFINER) yang memvalidasi menu + menghitung total dari harga database — pesan dari pelanggan tidak bisa memanipulasi harga. Terverifikasi end-to-end via REST sebagai anon (pesanan uji A-001 terkirim lalu dibersihkan).
- Berkas baru: `src/lib/useWarungData.ts` (hook data bersama, Supabase Live + Demo Lokal), `src/apps/{HubPage,MenuApp,KasirApp,DapurApp,AdminApp,LoginGate}.tsx`; aplikasi lengkap lama menjadi `src/apps/MainApp.tsx`.
- **Tahap berikutnya:** QR Meja sungguhan (cetak kode per meja mengarah ke `/menu?meja=N&warung=slug`), undang anggota (kasir/dapur) oleh owner, pengingat/penagihan langganan via WA, lalu laporan tutup buku ke WA bos.


---

## Adendum 7 — Cetak QR Meja & Klarifikasi QRIS (31 Desember 2026)

- **Klarifikasi penting:** “Cetak QR” = **QR Meja untuk pemesanan** (pelanggan pindai → menu terbuka di meja itu → pesanan ke dapur). Ini **bukan** sistem pembayaran. **QRIS pembayaran** adalah jalur terpisah: QRIS dinamis per transaksi lewat payment gateway (akun Midtrans/Xendit), webhook menandai lunas otomatis. Saat ini pembayaran tetap lewat kasir (tunai/QRIS/kasbon/transfer tercatat manual); QRIS dinamis menyusul bila kredensial gateway tersedia.
- **Fitur baru di Menu → Kelola Menu → “🖨️ Cetak QR Meja”:** atur jumlah meja (1–50), kartu QR per meja digenerate lokal (library `qrcode`) berisi tautan `/menu?warung=<slug>&meja=<n>`, lalu cetak dengan `@media print` (2 kolom kartu A4, logo WARASAJI + nama warung + nomor meja). Hook kini juga menerima `?warung=<uuid>` sebagai cadangan slug.
- **Catatan produksi:** QR berisi origin aplikasi saat dicetak — untuk rilis sungguhan cetak ulang dari domain produksi WARASAJI agar tautan abadi.
- **Tahap berikutnya:** undang anggota oleh owner, QRIS dinamis via gateway (butuh kredensial), laporan tutup buku WA, deteksi churn.


---

## Adendum 8 — Skenario Satu HP Pemilik & Buku Menu Cetak (31 Desember 2026)

- **Asumsi perangkat:** pemilik hanya memiliki **1 HP** (tanpa tablet/kasir terpisah). Arsitektur tetap berjalan karena QR hanyalah tautan; otaknya di cloud Supabase dan HP pelanggan yang memindai.
- **Peran perangkat:** (1) **HP pelanggan** — memindai QR tent meja (`/menu?warung=slug&meja=N`, meja terkunci) atau QR buku (`/menu?warung=slug`, meja dipilih pelanggan), memesan via RPC publik; (2) **1 HP pemilik** — pusat kendali: layar Dapur untuk menerima & memasak (bunyi realtime), tab Kasir di `/app` untuk pembayaran & input pesanan lisan. HP boleh terkunci — pesanan tersimpan di cloud dan tampil saat dibuka (bunyi hanya saat aplikasi terbuka).
- **Tanpa QR pun jalan:** pelanggan tanpa HP/pesan lisan diinput pemilik lewat Kasir dengan nomor meja yang sama.
- **Fitur baru — Cetak Buku Menu** (`/menu` → Kelola Menu → 📖 Cetak Buku Menu): sampul logo + QR warung, satu halaman per kategori (emoji, nama, deskripsi, harga, penanda HABIS), halaman belakang QR + instruksi. Harga cetak bisa basi — menu digital adalah sumber kebenaran; cetak ulang bila harga berubah. Rekomendasi fisik: tent card QR per meja (wajib) + buku cetak sebagai katalog (1 buku bisa dibagi, nomor meja diinput pelanggan).
- **Batasan jujur:** butuh internet di kedua sisi (sarankan WiFi warung), pembayaran tetap di kasir/QRIS statis (QRIS dinamis = gateway, fase lanjut), notifikasi saat HP pemilik terkunci (push/WA) = fase lanjut.


---

## Adendum 9 — Tim Warung, Pelacakan Pelanggan & Tutup Buku WA (31 Desember 2026)

- **Migrasi (5) `0005_tim_dan_lacak.sql` diterapkan:** kolom `profiles.email`; pemilik dapat membuat profil undangan (`auth_id` null) untuk warungnya dan mencabut undangan yang belum tertaut; RPC `claim_member_profile` menautkan profil secara otomatis saat orang yang diundang login dengan email yang sama (dipanggil dari `resolveUserContext`); RPC `get_order_status` (anon boleh) mengembalikan status satu pesanan hanya berbekal kode antrean.
- **Undang Anggota** di `/menu` → Kelola Menu: formulir nama/email/peran (kasir/dapur/owner), daftar anggota dengan status “Undangan/Tertaut ✓”, cabut undangan. Calon anggota cukup daftar di `/app` dengan email tersebut.
- **Lacak Pesanan Saya** di `/menu`: pelanggan memasukkan kode antrean (tersimpan otomatis di browser setelah memesan), status ditampilkan berlabel (diterima/dimasak/siap/selesai) dan diperbarui tiap 5 detik — tanpa membuka data pesanan lain.
- **Tutup Buku Hari Ini** di `/kasir`: omzet, transaksi, pesanan masuk, menu terlaris, rincian per metode; tombol **Kirim Laporan via WhatsApp** membuka `wa.me` dengan teks laporan siap kirim (nomor bos tersimpan lokal) + tombol Salin Laporan. Tidak butuh gateway WA.
- **Tahap berikutnya:** notifikasi push/WA saat pesanan masuk untuk HP pemilik terkunci (butuh layanan), QRIS dinamis via payment gateway (butuh kredensial), deteksi dini churn di Dashboard Admin, packaging Android (Capacitor).


---

## Adendum 10 — Go-Live (31 Desember 2026)

- **Dashboard Admin diperkuat:** status langganan efektif dihitung otomatis (`jatuh_tempo` bila periode/trial berakhir meski status DB masih aktif/trial — MRR tidak lagi menghitungnya), dan **deteksi churn**: warung dengan 0 transaksi 7 hari terakhir ditandai ⚠️ pada tabel tenant + kartu statistik khusus.
- **PWA:** `manifest.webmanifest` (ikon 192/512 logo resmi, theme #2b2650) + apple-touch-icon — WARASAJI bisa ditambah ke Home Screen HP dan tampil sebagai aplikasi mandiri.
- **Paket deploy:** `WARASAJI-live.zip` berisi build produksi siap unggah ke hosting statis mana pun (termasuk `_redirects` untuk Netlify dan `vercel.json` untuk Vercel), terhubung ke Supabase WARASAJI. Panduan lengkap di `DEPLOY.md` repo (env `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` menempel saat build; checklist pasca-live termasuk cetak ulang QR dari domain produksi).
- **Uji live end-to-end 31 Des 2026:** sebagai pelanggan anonim — baca menu, pesan via RPC (A-002, total dihitung server Rp30.000), lacak status “baru” via RPC — semua berhasil HTTP 200; data uji dibersihkan. Keenam rute aplikasi + manifest + ikon terverifikasi 200 pada server produksi lokal.
- **Sisa tahap komersial (butuh keputusan/kredensial pemilik):** domain produksi + hosting sungguhan, akun payment gateway untuk QRIS dinamis, layanan notifikasi WA/push, clearance merek DJKI kelas 9/35/42/43 sebelum rilis publik luas, packaging Android (Capacitor) bila dibutuhkan.


---

## Adendum 11 — Perbaikan 404 Deep-Link di Vercel (31 Desember 2026)

- **Gejala:** di `warasaji.vercel.app`, hub `/` terbuka tetapi `/app` (dan rute dalam lain) mengembalikan **404**.
- **Penyebab:** zip live awal tidak menyertakan `vercel.json`, dan Vercel tanpa rewrite tidak punya fallback SPA — deep-link tidak menemukan berkas.
- **Perbaikan permanen:** `scripts/spa-routes.mjs` berjalan otomatis setelah `vite build` (`npm run build`) dan menyalin `dist/index.html` ke `dist/{menu,kasir,dapur,admin,app}/index.html`. Setiap rute kini berkas nyata sehingga bekerja di hosting statis mana pun tanpa konfigurasi server. `vercel.json` juga kini ikut di root `WARASAJI-live.zip` sebagai lapisan tambahan. Terverifikasi dengan server statis polos (tanpa rewrite): semua rute 200.
- **Tindak lanjut deploy:** unggah ulang `WARASAJI-live.zip` terbaru ke Vercel (atau timpa isi repo GitHub dengan `WARASAJI.zip` terbaru agar Vercel rebuild otomatis).


---

## Adendum 12 — Perbaikan GitHub Pages Subpath (31 Desember 2026)

- **Gejala:** `yudi8377.github.io/WARASAJI/` terbuka tetapi halaman kosong; asset JS di root domain (`/assets/index-*.js`) berstatus 404.
- **Penyebab:** GitHub Pages proyek menyajikan situs dari subpath `/WARASAJI/`, sedangkan build memakai base `/` (URL asset absolut root).
- **Perbaikan:** semua referensi internal kini sadar-base (`import.meta.env.BASE_URL` untuk logo/hub/tautan/QR, `%BASE_URL%` di index.html, manifest relatif, router memotong prefix base) dan script baru **`npm run build:pages`** (`vite build --base=/WARASAJI/` + salinan rute + `404.html` fallback SPA). Terverifikasi pada server statis subpath lokal: semua rute & asset 200.
- **Deploy:** workflow `.github/workflows/pages.yml` (GitHub Actions, secret `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`) atau paket `WARASAJI-GitHub-Pages.zip` untuk branch `gh-pages`. Build root (Vercel/preview) tidak berubah perilakunya karena BASE_URL default `/`.


---

## Adendum 13 — Laporan Bos, Pengaturan Warung & Kedaluwarsa Otomatis (31 Desember 2026)

- **Halaman baru `/bos` (Laporan Bos):** omzet hari ini, transaksi hari ini, omzet 7 hari, rata-rata per transaksi, menu terlaris, grafik batang omzet 7 hari (hari ini disorot), Top 5 menu, 10 transaksi terakhir, dan tombol Salin Laporan Bos. Kartu ditambahkan di Hub.
- **Kelola Menu lengkap** (`/menu` → Kelola Menu): **Pengaturan Warung** (nama + alamat; tampil di header menu, sampul buku, dan laporan), **Ubah menu** (nama/harga/deskripsi/kategori/emoji), dan **Tambah Kategori** (stasiun dapur/bar). Hook baru: `updateWarung`, `updateMenu`, `addCategory` (Live + Demo Lokal; alamat demo tersimpan lokal).
- **Migrasi (6) `0006_kedaluwarsa_otomatis.sql` diterapkan:** RPC `expire_subscriptions` (khusus super-admin) menandai langganan lewat masa menjadi `jatuh_tempo` di database; Dashboard Admin memanggilnya otomatis saat dibuka dan memberi tahu jumlahnya.
- Semua varian build (root & GitHub Pages) menyertakan rute `/bos`; tidak ada regresi — ketujuh rute terverifikasi 200.

---

## Adendum 14 — Jenjang Paket Nyata & Modul Manajemen (31 Desember 2026)

- **Paket kini membedakan fitur secara nyata** (kolom `plans.fitur` menjadi sumber kebenaran gating; migrasi **0008**):
  - **Starter Rp49.000/bln** (1 warung, maks 2 perangkat, tim 3 akun): Menu QR & buku menu, kasir + dapur bersuara, Laporan Bos, tutup buku WA, kasbon pelanggan dasar.
  - **Pro Rp99.000/bln** (maks 10 perangkat, tim 15 akun): semua Starter **+ Inventori & resep/HPP, SDM & payroll, CRM pelanggan, Pembelian & hutang supplier (ERP-lite)**.
  - **Cabang Rp249.000/bln** (perangkat/tim nyaris tak terbatas): semua Pro **+ multi-cabang, laporan konsolidasi omzet, transfer stok antar-cabang, support prioritas**.
- **Halaman baru `/kelola` (Manajemen Warung)** dengan 5 tab: 📦 Inventori & HPP (stok bahan + alert stok menipis + resep per menu + margin per menu), 👥 SDM & Gaji (karyawan, gaji pokok, kasbon karyawan, potong gaji, estimasi gaji bersih), 🎯 Pelanggan/CRM (poin loyalitas, tombol chat WA, kasbon pelanggan), 🧾 Pembelian/ERP-lite (pemasok, jatuh tempo, hutang supplier; memilih bahan otomatis menambah stok), 🏪 Cabang (daftar outlet + omzet hari ini per cabang). Tab di luar paket menampilkan kartu kunci 🔒 + tawaran naik paket.
- **Database (migrasi 0008 terpasang live):** `ingredients` + kolom `harga_satuan`; tabel baru `karyawan`, `kasbon_karyawan`, `pelanggan`, `pembelian` (RLS tenant per peran); **trigger `kurangi_stok_item`** memotong stok bahan sesuai resep setiap pesanan masuk (QR maupun kasir). Seed demo: 7 bahan, 12 baris resep untuk 5 menu, 3 karyawan, 2 pelanggan.
- **Gating di aplikasi:** hook `useWarungData` mengekspos `paketAktif` & `punyaFitur(key)` dari langganan×paket (mode lokal: paket tersimpan, default Pro); halaman Manajemen menyediakan **simulator pratinjau paket** agar pemilik bisa melihat efek naik/turun paket (hanya memengaruhi tampilan, bukan tagihan).
- **Verifikasi live:** promo `place_public_order` 2× Nasi Goreng Spesial mengurangi Beras 50→49,5 kg, Ayam 8→7,8 kg, Telur & Minyak sesuai resep; data uji dibersihkan. Semua 8 rute (termasuk `/kelola`) terverifikasi 200 pada build root.

---

## Adendum 15 — Pemisahan Dashboard Warung vs Platform Console (31 Desember 2026)

- **Keputusan:** item 🗺️ Platform **tidak perlu** tampil di dashboard/aplikasi warung. Platform adalah wilayah super-admin, bukan tenant.
- **Hub publik:** kartu Dashboard Admin dihapus dari tampilan umum; kartu itu hanya muncul bila sesi login terbukti berprofil `platform_admin` (pengecekan sesi saat Hub dimuat). Pengguna warung biasa tidak lagi melihatnya.
- **Aplikasi Lengkap (`/app`):** tombol tab 🗺️ Platform hanya dirender untuk `platform_admin`; tab tersebut kini hanya cuplikan ringkasan + tautan ke Konsol, bukan tempat pengelolaan penuh.
- **`/admin` dibangun ulang menjadi WARASAJI Platform Console (enterprise system management)** dengan layout konsol tersendiri (sidebar gelap) dan 5 menu:
  - **Ringkasan:** statistik tenant, MRR & MRR per paket, ARR kasar, grafik registrasi 14 hari, daftar “perlu perhatian” (berakhir ≤7 hari, risiko churn).
  - **Warung & Tenant:** pencarian + filter status, tabel tenant dengan aksi (perpanjang +30 hari, trial 14 hari, aktif/nonaktifkan warung), detail tim per warung (klik baris), formulir daftarkan warung baru (termasuk email pemilik untuk klaim login).
  - **Langganan & Billing:** tabel langganan dengan ganti paket langsung, perpanjang/aktifkan/nonaktifkan, dan tombol jalankan kedaluwarsa sekarang.
  - **Paket & Harga:** edit harga bulanan/tahunan & deskripsi paket langsung dari konsol (tersimpan ke `plans`), ringkasan fitur per paket.
  - **Sistem & Kesehatan:** total pesanan, pesanan/pembayaran hari ini, total akun tim, pemeliharaan kedaluwarsa, kartu keamanan/layanan (RLS, Realtime, Auth, migrasi), tautan Supabase Dashboard.
- **Alias rute `/console`** menuju konsol yang sama (`/console` dan `/admin`); folder fisik `console/` ikut dibuat pasca-build untuk hosting statis.
- Akses tetap dijaga: tanpa login → LoginGate “Platform Console”; login non-platform_admin → kartu Akses Terbatas yang mengarahkan kembali ke Hub Warung. Semua rute terverifikasi 200.

---

## Adendum 16 — Landing Page & Menu Sesuai Peran + RLS Tulis per Peran (31 Desember 2026)

- **Sebelumnya:** Hub menampilkan semua aplikasi untuk semua orang; gerbang halaman hanya memeriksa “sudah login”, sehingga akun kasir bisa membuka Laporan Bos/Manajemen dari URL langsung (data sudah dibatasi RLS, tampilan belum).
- **Kini — landing page Hub sesuai peran** (`src/lib/akses.ts` sebagai peta hak akses tampilan):
  - **Belum login:** hanya Menu Pelanggan + kartu Masuk/Daftar (sebagai pelanggan).
  - **Owner:** Laporan Bos (utama ★), Manajemen, Menu & Kelola, Kasir, Dapur, Aplikasi Lengkap.
  - **Kasir:** Kasir (utama ★), Menu Pelanggan, Aplikasi Lengkap.
  - **Dapur:** Layar Dapur (utama ★), Menu Pelanggan, Aplikasi Lengkap.
  - **Platform Admin:** Platform Console (utama ★) + aplikasi tenant.
  - Header Hub menyapa pengguna (“Halo, … — peran di warung …”) dan menandai aplikasi utama perannya; kartu di luar hak tidak ditampilkan sama sekali.
- **Gerbang peran di aplikasi:** `/bos` & `/kelola` khusus owner/platform_admin; `/kasir` owner|kasir|platform_admin; `/dapur` owner|dapur|platform_admin — yang tidak berhak diarahkan pulang lewat layar “Halaman Khusus Peran”. Panel Kelola Menu di `/menu` khusus owner/platform_admin (menu publik tetap untuk pelanggan). Tab Aplikasi Lengkap disesuaikan peran dan tab awal mengikuti peran (dapur→Dapur, owner→Owner).
- **Database (migrasi 0009 terpasang live):** helper `has_peran()`/`is_owner_of()`; kebijakan tulis per peran — menu/kategori/pengaturan warung/manajemen (inventori, SDM, CRM, pembelian) hanya **owner**; pesanan & pembayaran dibuat **owner|kasir**; status pesanan diubah **owner|kasir|dapur**; kasbon pelanggan **owner|kasir**; hapus data operasional hanya owner. Baca tetap sesama anggota warung; RPC publik (definer) & trigger stok tidak terpengaruh.
- **Verifikasi live:** token kasir → INSERT menu **403**, INSERT pesanan **201**; token dapur → INSERT pesanan **403**; token bos → INSERT+DELETE menu **201/204**. Build & semua rute 200.

---

## Adendum 17 — Agregasi Laporan Server & Antrean Offline (31 Desember 2026)

- **Masalah sebelumnya:** Laporan Bos menghitung omzet dari pembayaran dan menu terlaris dari **100 pesanan terakhir yang dimuat perangkat** — warung ramai (>100 pesanan/7 hari) membaca angka kurang akurat, dan labelnya pun harus diakui begitu.
- **Kini (migrasi 0010 `laporan_bos_server` terpasang live):** RPC `laporan_bos(p_warung, p_hari)` menghitung di server dari **seluruh** data: omzet & transaksi hari ini, total & rata-rata periode, seri harian (tanggal kosong tetap muncul bernilai 0), dan top-5 menu — semua dalam zona waktu **Asia/Jakarta**. Akses hanya anggota warung yang bersangkutan / super-admin. Laporan Bos memakainya bila tersedia (dan menyegarkan diri setiap ada pesanan/transaksi baru lewat Realtime), dengan hitungan lokal sebagai cadangan mode demo.
- **Antrean offline pesanan pelanggan:** bila pengiriman pesanan QR gagal karena jaringan (`navigator.offline` / error fetch), pesanan **disimpan di localStorage** (`warasaji_antrean_offline`) alih-alih hilang; banner di menu pelanggan menunjukkannya dengan tombol “Kirim sekarang”, dan pesanan terkirim otomatis saat peristiwa `online` terjadi. Error validasi biasa (menu habis, dsb.) tetap langsung ditampilkan, tidak diantrekan.
- Semua 9 rute terverifikasi 200; situs live GitHub Pages sehat (200).

---

## Adendum 18 — Penyelesaian Otonom Pra-Komando: Billing, Reset Sandi, Legal, OCR (31 Desember 2026)

- **Billing langganan (migrasi 0011 + 2 edge function live):** tabel `tagihan_langganan` (RLS: pemilik membaca tagihan warungnya, tulis khusus platform/service-role); edge `create-invoice` (JWT wajib, hanya owner/admin) membuat tagihan dari harga paket server-side dan — bila `MIDTRANS_SERVER_KEY` terpasang — transaksi Snap; tanpa kunci, tagihan manual tetap dibuat untuk pilot. Edge `payment-webhook` (tanpa JWT) memverifikasi signature SHA-512 Midtrans, menandai lunas, dan memperpanjang langganan (bulanan/tahunan). Konsol Platform mendapat bagian Tagihan untuk pilot manual (buat tagihan → tandai lunas → langganan aktif).
- **Reset kata sandi:** tombol “Lupa kata sandi?” di layar login + halaman `/reset` menangani sesi `PASSWORD_RECOVERY` lalu `updateUser`. Redirect memakai origin situs aktif (sudah masuk allowlist Supabase). Efektivitas email bergantung SMTP yang dipasang pemilik akun.
- **Legal:** halaman publik `/syarat` & `/privasi` (draf Bahasa Indonesia, placeholder perusahaan untuk dilengkapi + ditinjau hukum) tertaut dari layar login.
- **Manajemen lanjutan:** nomor WhatsApp karyawan + tombol slip gaji via WA/salin; template broadcast CRM (kata kunci {nama}/{warung}); transfer stok antar-cabang nyata (kurangi asal, tambah/buat bahan senama di tujuan).
- **Dapur:** toggle Wake Lock agar layar tablet/HP dapur tidak tidur saat siaga.
- **MenuSnap OCR asli:** tombol pindai memuat Tesseract.js dari CDN saat dibutuhkan, membaca foto di browser, dan hasilnya masuk ke parser baris yang ada (format “Nama | Harga” maupun “Nama 15000”); gagal muat → pesan sopan + tetap bisa manual.
- **Operasional:** rotasi seluruh sandi akun demo ke sandi kuat (teruji); workflow backup mingguan beraudit-secret di repo; panduan pasca-launch (Pages Actions, domain, Pro, SMTP, Midtrans, backup, DJKI) di `DEPLOY.md`.
- Sisa yang memang hanya bisa dilakukan pemilik akun SaaS: pemilihan Source GitHub Pages + menjalankan workflow, upgrade Supabase Pro, pembelian/DNS domain, kredensial SMTP & Midtrans, secret service-role untuk backup, serta pengajuan DJKI.

---

## Adendum 19 — Modul Event & Catering + Buku Kas Terintegrasi (31 Desember 2026)

Skenario baru yang diminta pengguna: warung menerima pesanan di luar kasir harian — nasi kotak, prasmanan/kondangan, catering rutin, snack box, tumpeng — dengan seluruh modul terhubung.

- **Migrasi 0012 (live):** tabel `pesanan_acara` (tipe, tanggal/jam kirim/mulai, lokasi, pax, harga/pax, total, DP, terbayar, status terlacak, rincian menu JSON, seri_id untuk catering rutin, flag stok_dipotong) dan `keuangan` (buku kas: masuk/keluar, kategori, metode, referensi ke acara/pembelian/order). `pembelian` mendapat kolom `status` (dipesan→diterima), `sumber`, `acara_id`.
- **Alur integrasi ujung-ke-ujung:** pesanan acara dibuat (pelanggan opsional dari CRM `pelanggan`) → DP tercatat ke buku kas → **rencana bahan** dihitung dari resep menu × qty per pax × jumlah pax → kekurangan vs stok → **PO otomatis** (baris pembelian `dipesan`) → terima barang (stok naik) → **PO lunas mendebet kas keluar otomatis** (sekali, di `lunaskanPembelian`) → hari-H "Selesai Acara" (stok dipotong sebesar rencana) → pelunasan (kas masuk, status lunas otomatis). Penjualan kasir (`settleOrder`) juga otomatis masuk buku kas sebagai "Penjualan Kasir".
- **RLS (mengikuti pola 0009):** baca anggota warung (dapur melihat jadwal); tulis acara/keuangan/PO + update stok oleh owner|kasir (policy 0009 untuk pembelian & ingredients dilonggarkan khusus operasional); hapus/koreksi kas hanya owner.
- **Frontend:** aplikasi baru `/acara` (owner & kasir mengelola; dapur mode lihat) — form pesanan dengan harga acuan per tipe, builder rincian menu, seri catering rutin (N pertemuan × interval hari, DP di pertemuan pertama), panel detail (pembayaran DP/cicilan/pelunasan + preset, rencana bahan vs stok, PO, alur status). Strip "Event Mendatang (7 hari)" di layar dapur. Tab baru Manajemen → "💰 Kas & Keuangan" (ringkasan bulan, saldo, catat manual, buku kas) + status PO & tombol terima barang di Pembelian. Kartu Arus Kas di Laporan Bos. Tile hub per peran otomatis lewat `akses.ts`.
- **Mode demo lokal:** kunci `warasaji_acara_v1`/`warasaji_keuangan_v1` berbagi dengan state kelola lokal agar PO/kas lintas aplikasi tetap konsisten di playground.
- **Batasan v1 (disengaja):** kebutuhan bahan hanya dari menu yang punya resep (item manual dicatat di rincian); qty per item adalah porsi per pax; PO belum terkirim otomatis ke supplier (tekan tombol terima manual saat barang datang); belum ada rekonsiliasi stok negatif (lantai 0 saat potong otomatis).
- Terverifikasi: logika hitung kebutuhan lolos 7 uji numerik (resep berantai, kekurangan, estimasi PO, transisi DP→lunas); build lulus; RLS kasir teruji via REST (insert acara/keuangan + update stok), data uji dibersihkan.
