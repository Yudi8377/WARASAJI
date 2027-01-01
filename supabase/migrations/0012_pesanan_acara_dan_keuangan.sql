-- WARASAJI — Migrasi 0012: Pesanan Acara & Catering + Buku Kas (keuangan)
-- Skenario: nasi kotak, prasmanan/kondangan, catering rutin, snack box, tumpeng.
-- Alur terintegrasi:
--   pesanan_acara (DP tercatat) -> rencana bahan dari resep menu ->
--   kekurangan stok -> PO otomatis (pembelian status 'dipesan') ->
--   barang diterima (stok naik) -> PO lunas (KEUANGAN keluar otomatis) ->
--   hari-H selesai (stok dipotong sesuai rencana) -> pelunasan (KEUANGAN masuk).
-- RLS mengikuti pola 0009: baca anggota warung; tulis acara/PO oleh owner|kasir;
-- hapus & koreksi kas hanya owner; platform_admin selalu lolos.

create table if not exists public.pesanan_acara (
  id             uuid primary key default gen_random_uuid(),
  warung_id      uuid not null references public.warungs (id) on delete cascade,
  pelanggan_id   uuid references public.pelanggan (id) on delete set null,
  nama_pelanggan text not null default '',
  whatsapp       text not null default '',
  tipe           text not null default 'nasi_kotak'
                 check (tipe in ('nasi_kotak', 'prasmanan', 'catering', 'snack_box', 'tumpeng', 'lainnya')),
  nama_acara     text not null default '',
  tanggal        date not null,
  jam_mulai      text,
  jam_kirim      text,
  lokasi         text not null default '',
  jumlah_pax     int  not null default 0,
  harga_per_pax  int  not null default 0,
  total          int  not null default 0,
  dp             int  not null default 0,
  terbayar       int  not null default 0,
  status         text not null default 'baru'
                 check (status in ('baru', 'dp', 'siap', 'selesai', 'lunas', 'batal')),
  menu_rincian   jsonb not null default '[]'::jsonb,
  seri_id        text,
  catatan        text not null default '',
  stok_dipotong  boolean not null default false,
  created_by     uuid,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists pesanan_acara_warung_tanggal_idx
  on public.pesanan_acara (warung_id, tanggal);

create table if not exists public.keuangan (
  id             uuid primary key default gen_random_uuid(),
  warung_id      uuid not null references public.warungs (id) on delete cascade,
  tipe           text not null check (tipe in ('masuk', 'keluar')),
  kategori       text not null default 'Lainnya',
  jumlah         int  not null default 0 check (jumlah >= 0),
  tanggal        date not null default current_date,
  metode         text not null default 'tunai',
  referensi_tipe text,
  referensi_id   uuid,
  catatan        text not null default '',
  created_at     timestamptz not null default now()
);

create index if not exists keuangan_warung_tanggal_idx
  on public.keuangan (warung_id, tanggal desc);

-- Pembelian: status PO (dipesan -> diterima) + jejak ke acara asal.
-- Baris lama & pembelian manual tetap 'diterima' (stok langsung masuk, perilaku lama).
alter table public.pembelian add column if not exists status  text not null default 'diterima';
alter table public.pembelian add column if not exists sumber  text not null default '';
alter table public.pembelian add column if not exists acara_id uuid references public.pesanan_acara (id) on delete set null;

-- ---------- RLS ----------
alter table public.pesanan_acara enable row level security;
alter table public.keuangan      enable row level security;

drop policy if exists pesanan_acara_select_member on public.pesanan_acara;
create policy pesanan_acara_select_member on public.pesanan_acara
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists pesanan_acara_insert_kasir on public.pesanan_acara;
create policy pesanan_acara_insert_kasir on public.pesanan_acara
  for insert to authenticated
  with check (public.has_peran(warung_id, array['owner', 'kasir']));
drop policy if exists pesanan_acara_update_kasir on public.pesanan_acara;
create policy pesanan_acara_update_kasir on public.pesanan_acara
  for update to authenticated
  using (public.has_peran(warung_id, array['owner', 'kasir']))
  with check (public.has_peran(warung_id, array['owner', 'kasir']));
drop policy if exists pesanan_acara_delete_owner on public.pesanan_acara;
create policy pesanan_acara_delete_owner on public.pesanan_acara
  for delete to authenticated
  using (public.is_platform_admin() or public.is_owner_of(warung_id));

drop policy if exists keuangan_select_member on public.keuangan;
create policy keuangan_select_member on public.keuangan
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists keuangan_insert_kasir on public.keuangan;
create policy keuangan_insert_kasir on public.keuangan
  for insert to authenticated
  with check (public.has_peran(warung_id, array['owner', 'kasir']));
drop policy if exists keuangan_update_owner on public.keuangan;
create policy keuangan_update_owner on public.keuangan
  for update to authenticated
  using (public.is_platform_admin() or public.is_owner_of(warung_id))
  with check (public.is_platform_admin() or public.is_owner_of(warung_id));
drop policy if exists keuangan_delete_owner on public.keuangan;
create policy keuangan_delete_owner on public.keuangan
  for delete to authenticated
  using (public.is_platform_admin() or public.is_owner_of(warung_id));

-- ---------- Pelonggaran operasional untuk kasir (PO & stok) ----------
-- Kasir boleh membuat PO (pembelian) dan memperbarui stok saat barang diterima.
-- Policy lama (owner) tetap ada bila belum terganti -> OR permissive, hasil akhir owner|kasir.
drop policy if exists pembelian_insert_owner on public.pembelian;
drop policy if exists pembelian_insert_kasir on public.pembelian;
create policy pembelian_insert_kasir on public.pembelian
  for insert to authenticated
  with check (public.has_peran(warung_id, array['owner', 'kasir']));
drop policy if exists pembelian_update_owner on public.pembelian;
drop policy if exists pembelian_update_kasir on public.pembelian;
create policy pembelian_update_kasir on public.pembelian
  for update to authenticated
  using (public.has_peran(warung_id, array['owner', 'kasir']))
  with check (public.has_peran(warung_id, array['owner', 'kasir']));

drop policy if exists ingredients_update_owner on public.ingredients;
drop policy if exists ingredients_update_kasir on public.ingredients;
create policy ingredients_update_kasir on public.ingredients
  for update to authenticated
  using (public.has_peran(warung_id, array['owner', 'kasir']))
  with check (public.has_peran(warung_id, array['owner', 'kasir']));

-- Realtime: jadwal acara segar di layar dapur.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.pesanan_acara;
  end if;
exception when others then null;
end $$;
