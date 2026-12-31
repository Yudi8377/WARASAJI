# Blueprint Aplikasi Warung — Konsep, Nama & Rancangan Sistem

> **Versi:** 1.1 — Tahap Konsep, nama dipilih: WARASAJI (clearance merek pending)  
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
