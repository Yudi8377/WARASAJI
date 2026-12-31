-- WARASAJI — Migrasi 0008: Jenjang paket nyata + modul Manajemen
-- (Inventori & HPP, SDM & Payroll, CRM Pelanggan, Pembelian/ERP-lite, Cabang)
-- Tabel ingredients/menu_resep/kasbon sudah ada sejak 0001; di sini dilengkapi
-- harga satuan bahan, potong stok otomatis, dan tabel manajemen baru.

-- 1) Harga satuan bahan (untuk HPP per menu)
alter table public.ingredients
  add column if not exists harga_satuan int not null default 0;

-- 2) Tabel manajemen baru
create table if not exists public.karyawan (
  id          uuid primary key default gen_random_uuid(),
  warung_id   uuid not null references public.warungs (id) on delete cascade,
  nama        text not null,
  peran       text not null default 'Karyawan',
  gaji_pokok  int  not null default 0,
  aktif       boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.kasbon_karyawan (
  id          uuid primary key default gen_random_uuid(),
  warung_id   uuid not null references public.warungs (id) on delete cascade,
  karyawan_id uuid not null references public.karyawan (id) on delete cascade,
  nominal     int  not null check (nominal >= 0),
  keterangan  text,
  dipotong    boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.pelanggan (
  id         uuid primary key default gen_random_uuid(),
  warung_id  uuid not null references public.warungs (id) on delete cascade,
  nama       text not null,
  whatsapp   text not null default '',
  poin       int  not null default 0,
  catatan    text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.pembelian (
  id          uuid primary key default gen_random_uuid(),
  warung_id   uuid not null references public.warungs (id) on delete cascade,
  pemasok     text not null default '',
  keterangan  text not null,
  bahan_id    uuid references public.ingredients (id) on delete set null,
  jumlah      numeric not null default 0,
  total       int  not null default 0,
  jatuh_tempo  date,
  lunas       boolean not null default false,
  created_at  timestamptz not null default now()
);

alter table public.karyawan        enable row level security;
alter table public.kasbon_karyawan enable row level security;
alter table public.pelanggan       enable row level security;
alter table public.pembelian       enable row level security;

drop policy if exists karyawan_tenant_all on public.karyawan;
create policy karyawan_tenant_all on public.karyawan
  for all to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

drop policy if exists kasbon_karyawan_tenant_all on public.kasbon_karyawan;
create policy kasbon_karyawan_tenant_all on public.kasbon_karyawan
  for all to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

drop policy if exists pelanggan_tenant_all on public.pelanggan;
create policy pelanggan_tenant_all on public.pelanggan
  for all to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

drop policy if exists pembelian_tenant_all on public.pembelian;
create policy pembelian_tenant_all on public.pembelian
  for all to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

-- 3) Potong stok otomatis: setiap order_item masuk, stok bahan resepnya berkurang.
create or replace function public.kurangi_stok_item()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.menu_id is not null then
    update public.ingredients i
       set stok = i.stok - (r.jumlah * new.qty)
      from public.menu_resep r
     where r.menu_id = new.menu_id and r.bahan_id = i.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_kurangi_stok on public.order_items;
create trigger trg_kurangi_stok
  after insert on public.order_items
  for each row execute function public.kurangi_stok_item();

-- 4) Jenjang fitur paket (sumber kebenaran untuk gating aplikasi)
update public.plans set
  deskripsi = 'Menu QR, kasir, dapur bersuara, laporan bos & kasbon pelanggan — untuk 1 warung.',
  fitur = '{"kasir":true,"dapur":true,"bos":true,"qr_meja":true,"laporan_wa":true,"kasbon":true,
            "inventori":false,"stok_hpp":false,"sdm_payroll":false,"crm":false,"erp_pembelian":false,
            "multi_cabang":false,"konsolidasi":false,"transfer_stok":false,"maks_tim":3,
            "prioritas_support":false}'::jsonb
where nama = 'Starter';

update public.plans set
  deskripsi = 'Semua Starter + inventori & HPP/resep, SDM & gaji, CRM pelanggan, pembelian & hutang supplier.',
  fitur = '{"kasir":true,"dapur":true,"bos":true,"qr_meja":true,"laporan_wa":true,"kasbon":true,
            "inventori":true,"stok_hpp":true,"sdm_payroll":true,"crm":true,"erp_pembelian":true,
            "multi_cabang":false,"konsolidasi":false,"transfer_stok":false,"maks_tim":15,
            "prioritas_support":false}'::jsonb
where nama = 'Pro';

update public.plans set
  deskripsi = 'Semua Pro + banyak cabang, laporan konsolidasi, transfer stok antar-cabang, support prioritas.',
  fitur = '{"kasir":true,"dapur":true,"bos":true,"qr_meja":true,"laporan_wa":true,"kasbon":true,
            "inventori":true,"stok_hpp":true,"sdm_payroll":true,"crm":true,"erp_pembelian":true,
            "multi_cabang":true,"konsolidasi":true,"transfer_stok":true,"maks_tim":9999,
            "prioritas_support":true}'::jsonb
where nama = 'Cabang';

-- 5) Seed demo warung contoh: bahan, resep (HPP), karyawan, pelanggan
do $$
declare
  w uuid := '7c300c43-a131-4115-a00e-e25934619def';
  b_beras uuid; b_ayam uuid; b_telur uuid; b_minyak uuid; b_cabai uuid; b_mie uuid; b_daging uuid;
begin
  if not exists (select 1 from public.ingredients where warung_id = w and nama = 'Beras') then
    insert into public.ingredients (warung_id, nama, satuan, stok, stok_minimum, harga_satuan) values
      (w, 'Beras', 'kg', 50, 10, 12000),
      (w, 'Ayam', 'kg', 8, 3, 32000),
      (w, 'Telur', 'kg', 5, 2, 26000),
      (w, 'Minyak goreng', 'liter', 12, 4, 18000),
      (w, 'Cabai merah', 'kg', 3, 1, 40000),
      (w, 'Mie kering', 'kg', 6, 2, 14000),
      (w, 'Daging sapi', 'kg', 2, 1, 130000)
    returning id into b_beras;
  end if;
  select id into b_beras  from public.ingredients where warung_id = w and nama = 'Beras';
  select id into b_ayam   from public.ingredients where warung_id = w and nama = 'Ayam';
  select id into b_telur  from public.ingredients where warung_id = w and nama = 'Telur';
  select id into b_minyak from public.ingredients where warung_id = w and nama = 'Minyak goreng';
  select id into b_cabai  from public.ingredients where warung_id = w and nama = 'Cabai merah';
  select id into b_mie    from public.ingredients where warung_id = w and nama = 'Mie kering';
  select id into b_daging from public.ingredients where warung_id = w and nama = 'Daging sapi';

  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_beras, 0.25 from public.menus m where m.warung_id = w and m.nama = 'Nasi Goreng Spesial'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_ayam, 0.10 from public.menus m where m.warung_id = w and m.nama = 'Nasi Goreng Spesial'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_telur, 0.05 from public.menus m where m.warung_id = w and m.nama = 'Nasi Goreng Spesial'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_minyak, 0.02 from public.menus m where m.warung_id = w and m.nama = 'Nasi Goreng Spesial'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_mie, 0.12 from public.menus m where m.warung_id = w and m.nama = 'Mie Goreng'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_telur, 0.05 from public.menus m where m.warung_id = w and m.nama = 'Mie Goreng'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_ayam, 0.25 from public.menus m where m.warung_id = w and m.nama = 'Ayam Geprek'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_cabai, 0.03 from public.menus m where m.warung_id = w and m.nama = 'Ayam Geprek'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_beras, 0.15 from public.menus m where m.warung_id = w and m.nama = 'Soto Ayam'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_ayam, 0.12 from public.menus m where m.warung_id = w and m.nama = 'Soto Ayam'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_daging, 0.15 from public.menus m where m.warung_id = w and m.nama = 'Bakso Sapi'
  on conflict do nothing;
  insert into public.menu_resep (menu_id, bahan_id, jumlah)
  select m.id, b_beras, 0.15 from public.menus m where m.warung_id = w and m.nama = 'Bakso Sapi'
  on conflict do nothing;

  insert into public.karyawan (warung_id, nama, peran, gaji_pokok)
  select w, 'Budi Santoso', 'Kasir', 2000000
  where not exists (select 1 from public.karyawan where warung_id = w and nama = 'Budi Santoso');
  insert into public.karyawan (warung_id, nama, peran, gaji_pokok)
  select w, 'Sari Dewi', 'Dapur', 1800000
  where not exists (select 1 from public.karyawan where warung_id = w and nama = 'Sari Dewi');
  insert into public.karyawan (warung_id, nama, peran, gaji_pokok)
  select w, 'Andi Pratama', 'Pelayan', 1700000
  where not exists (select 1 from public.karyawan where warung_id = w and nama = 'Andi Pratama');

  insert into public.pelanggan (warung_id, nama, whatsapp, poin, catatan)
  select w, 'Bu Tini', '6281234567890', 120, 'Pesan antar tiap Jumat'
  where not exists (select 1 from public.pelanggan where warung_id = w and nama = 'Bu Tini');
  insert into public.pelanggan (warung_id, nama, whatsapp, poin, catatan)
  select w, 'Pak Haji Mahmud', '6289876543210', 340, 'Langganan lama, suka pedas'
  where not exists (select 1 from public.pelanggan where warung_id = w and nama = 'Pak Haji Mahmud');
end $$;
