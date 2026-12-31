-- ============================================================
-- WARASAJI — Data contoh (OPSIONAL, untuk trial/dev)
-- Jalankan HANYA bila ingin warung & menu contoh terisi otomatis.
-- Hapus/edit baris-baris di bawah sesuai menu warung Anda yang asli,
-- lalu jalankan sekali di SQL Editor setelah 0001_init_warasaji.sql.
-- ============================================================

with w as (
  insert into public.warungs (nama, alamat)
  values ('Warung Contoh — WARASAJI Demo', 'Mojokerto, Jawa Timur')
  returning id
),
k1 as (
  insert into public.categories (warung_id, nama, stasiun, urutan)
  select id, 'Makanan Berat', 'dapur', 1 from w returning id
),
k2 as (
  insert into public.categories (warung_id, nama, stasiun, urutan)
  select id, 'Minuman', 'bar', 2 from w returning id
),
k3 as (
  insert into public.categories (warung_id, nama, stasiun, urutan)
  select id, 'Camilan', 'dapur', 3 from w returning id
)
insert into public.menus
  (warung_id, kategori_id, nama, deskripsi, harga, harga_modal, emoji, tersedia, terlaris, estimasi_menit, urutan)
values
  ((select id from w), (select id from k1), 'Nasi Goreng Spesial', 'Nasi goreng telur + ayam suwir + kerupuk', 15000, 9000, '🍛', true,  true,  10, 1),
  ((select id from w), (select id from k1), 'Mie Goreng',         'Mie goreng bumbu warung, telur mata sapi',    13000, 8000, '🍜', true,  false, 10, 2),
  ((select id from w), (select id from k1), 'Ayam Geprek',        'Ayam crispy digeprek sambal bawang',          12000, 7500, '🍗', true,  true,  12, 3),
  ((select id from w), (select id from k1), 'Soto Ayam',          'Kuah bening kunyit, soun, telur rebus',       12000, 7000, '🍲', true,  false, 8,  4),
  ((select id from w), (select id from k1), 'Bakso Sapi',         'Bakso sapi + mie + bihun kuah kaldu',         15000, 9500, '🥣', true,  true,  10, 5),
  ((select id from w), (select id from k1), 'Pecel Lele',         'Lele goreng + sambal + lalapan',              14000, 8000, '🐟', true,  false, 12, 6),
  ((select id from w), (select id from k2), 'Es Teh Manis',       'Teh melati manis, gelas besar',                5000, 2000, '🧋', true,  true,   3, 7),
  ((select id from w), (select id from k2), 'Es Jeruk',           'Jeruk peras segar',                            6000, 2500, '🍊', true,  false,  3, 8),
  ((select id from w), (select id from k2), 'Kopi Tubruk',        'Kopi tubruk gula aren',                        5000, 2000, '☕', true,  false,  5, 9),
  ((select id from w), (select id from k3), 'Tempe Mendoan',      'Tempe goreng tepung gurih',                    8000, 4000, '🍤', false, false,  8, 10);
-- Catatan: Tempe Mendoan sengaja tersedia=false sebagai contoh status "Habis".
