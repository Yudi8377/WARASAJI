-- ============================================================
-- WARASAJI — Migrasi awal (1): struktur database
-- Jalankan di Supabase Dashboard > SQL Editor pada proyek WARASAJI,
-- atau via Supabase CLI: supabase db push
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Tabel utama ----------
create table if not exists public.warungs (
  id         uuid primary key default gen_random_uuid(),
  nama       text not null,
  alamat     text,
  logo_url   text,
  created_at timestamptz not null default now()
);

-- Profil tim per peran (MVP memakai PIN lokal di aplikasi;
-- ke depan dapat dihubungkan ke Supabase Auth via auth.users)
create table if not exists public.profiles (
  id         uuid primary key default gen_random_uuid(),
  warung_id  uuid not null references public.warungs(id) on delete cascade,
  nama       text not null,
  peran      text not null check (peran in ('owner','kasir','dapur')),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  warung_id  uuid not null references public.warungs(id) on delete cascade,
  nama       text not null,
  stasiun    text not null default 'dapur' check (stasiun in ('dapur','bar')),
  urutan     int  not null default 0,
  created_at timestamptz not null default now(),
  unique (warung_id, nama)
);

create table if not exists public.menus (
  id             uuid primary key default gen_random_uuid(),
  warung_id      uuid not null references public.warungs(id) on delete cascade,
  kategori_id    uuid references public.categories(id) on delete set null,
  nama           text not null,
  deskripsi      text,
  harga          int  not null check (harga >= 0),          -- Rupiah, bulat
  harga_modal    int  not null default 0 check (harga_modal >= 0),
  foto_url       text,
  emoji          text,                                       -- ikon fallback bila belum ada foto
  tersedia       boolean not null default true,             -- false = habis dari semua perangkat
  terlaris       boolean not null default false,
  estimasi_menit int,
  urutan         int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.menu_options (
  id             uuid primary key default gen_random_uuid(),
  menu_id        uuid not null references public.menus(id) on delete cascade,
  tipe           text not null,                              -- 'pedas' | 'tambahan' | 'catatan'
  nama           text not null,
  harga_tambahan int not null default 0,
  created_at     timestamptz not null default now()
);

create table if not exists public.ingredients (
  id            uuid primary key default gen_random_uuid(),
  warung_id     uuid not null references public.warungs(id) on delete cascade,
  nama          text not null,
  satuan        text not null default 'pcs',
  stok          numeric not null default 0,
  stok_minimum  numeric not null default 0,
  created_at    timestamptz not null default now()
);

create table if not exists public.menu_resep (
  menu_id  uuid not null references public.menus(id) on delete cascade,
  bahan_id uuid not null references public.ingredients(id) on delete cascade,
  jumlah   numeric not null default 0,
  primary key (menu_id, bahan_id)
);

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  warung_id      uuid not null references public.warungs(id) on delete cascade,
  kode_antrean   text not null,                               -- mis. 'A-042'
  tipe           text not null default 'dine_in' check (tipe in ('dine_in','takeaway','qr_meja')),
  no_meja        text,
  nama_pemesan   text,
  status         text not null default 'baru'
                   check (status in ('baru','dimasak','siap','selesai','batal')),
  subtotal       int  not null default 0 check (subtotal >= 0),
  diskon         int  not null default 0 check (diskon >= 0),
  total          int  not null default 0 check (total >= 0),
  metode_bayar   text check (metode_bayar in ('tunai','qris','kasbon','transfer')),
  kasir_nama     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  selesai_pada   timestamptz
);

create table if not exists public.order_items (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders(id) on delete cascade,
  menu_id         uuid references public.menus(id) on delete set null,
  nama_snapshot   text not null,                              -- salinan nama saat transaksi
  harga_snapshot  int  not null check (harga_snapshot >= 0),  -- salinan harga saat transaksi
  qty             int  not null check (qty > 0),
  level_pedas     text,
  catatan         text,
  stasiun         text not null default 'dapur',
  status_item     text not null default 'baru',
  created_at      timestamptz not null default now()
);

create table if not exists public.payments (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  metode        text not null check (metode in ('tunai','qris','kasbon','transfer')),
  nominal       int  not null check (nominal >= 0),
  uang_dibayar  int,
  kembalian     int,
  created_at    timestamptz not null default now()
);

create table if not exists public.kasbon (
  id              uuid primary key default gen_random_uuid(),
  warung_id       uuid not null references public.warungs(id) on delete cascade,
  nama_pelanggan  text not null,
  order_id        uuid references public.orders(id) on delete set null,
  nominal         int  not null check (nominal >= 0),
  lunas           boolean not null default false,
  catatan         text,
  created_at      timestamptz not null default now(),
  lunas_pada      timestamptz
);

-- ---------- Index ----------
create index if not exists idx_orders_warung_status_created
  on public.orders (warung_id, status, created_at desc);
create index if not exists idx_order_items_order
  on public.order_items (order_id);
create index if not exists idx_menus_warung_tersedia
  on public.menus (warung_id, tersedia, urutan);

-- ---------- Trigger updated_at ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_menus_updated_at on public.menus;
create trigger trg_menus_updated_at
  before update on public.menus
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------- Row Level Security ----------
-- AWAS (MODE DEMO/DEV): kebijakan permisif untuk anon agar aplikasi MVP
-- (PIN lokal, belum Supabase Auth) bisa membaca/menulis. SEBELUM produksi
-- publik, ganti dengan kebijakan berbasis auth.uid() + peran di profiles.
alter table public.warungs       enable row level security;
alter table public.profiles      enable row level security;
alter table public.categories    enable row level security;
alter table public.menus         enable row level security;
alter table public.menu_options  enable row level security;
alter table public.ingredients   enable row level security;
alter table public.menu_resep    enable row level security;
alter table public.orders        enable row level security;
alter table public.order_items   enable row level security;
alter table public.payments      enable row level security;
alter table public.kasbon        enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'warungs','profiles','categories','menus','menu_options',
    'ingredients','menu_resep','orders','order_items','payments','kasbon'] loop
    execute format(
      'drop policy if exists demo_all on public.%I;', t);
    execute format(
      'create policy demo_all on public.%I for all to anon, authenticated using (true) with check (true);', t);
  end loop;
end $$;

-- ---------- Realtime (kasir -> dapur) ----------
do $$ begin alter publication supabase_realtime add table public.orders;       exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.order_items; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.menus;       exception when duplicate_object then null; end $$;
