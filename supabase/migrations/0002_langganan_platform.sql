-- ============================================================
-- WARASAJI — Migrasi (2): paket langganan & platform (SaaS)
-- plans + subscriptions + peran platform_admin + auth_id profil
-- Idempotent sebisa mungkin; catatan: kebijakan demo_all tetap
-- dipakai sampai Supabase Auth per-role diterapkan (lihat 0001).
-- ============================================================

-- ---------- Peran platform_admin ----------
alter table public.profiles
  drop constraint if exists profiles_peran_check;
alter table public.profiles
  add constraint profiles_peran_check
  check (peran in ('owner','kasir','dapur','platform_admin'));

alter table public.profiles
  add column if not exists auth_id uuid unique;

-- ---------- Kolom tenant pada warungs ----------
alter table public.warungs
  add column if not exists slug text unique;
alter table public.warungs
  add column if not exists is_active boolean not null default true;

-- ---------- Paket langganan ----------
create table if not exists public.plans (
  id          uuid primary key default gen_random_uuid(),
  nama        text not null unique,
  deskripsi   text,
  harga_bulan int  not null default 0 check (harga_bulan >= 0),
  harga_tahun int  not null default 0 check (harga_tahun >= 0),
  max_perangkat int,                       -- null = tanpa batas wajar
  fitur       jsonb not null default '{}'::jsonb,
  urutan      int  not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id                  uuid primary key default gen_random_uuid(),
  warung_id           uuid not null references public.warungs(id) on delete cascade,
  plan_id             uuid references public.plans(id) on delete set null,
  status              text not null default 'trial'
                        check (status in ('trial','aktif','jatuh_tempo','nonaktif','batal')),
  mulai_pada          timestamptz not null default now(),
  trial_berakhir_pada timestamptz,
  periode_berakhir_pada timestamptz,
  sumber              text not null default 'manual',   -- manual | transfer | qris | gateway
  catatan             text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists idx_subscriptions_warung_status
  on public.subscriptions (warung_id, status);
create index if not exists idx_subscriptions_periode_end
  on public.subscriptions (periode_berakhir_pada);
-- Satu warung hanya boleh memiliki satu langganan berjalan (trial/aktif).
create unique index if not exists uniq_subscription_berjalan_per_warung
  on public.subscriptions (warung_id)
  where status in ('trial','aktif');

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- ---------- RLS (demo_all — lihat catatan keamanan di 0001) ----------
alter table public.plans         enable row level security;
alter table public.subscriptions enable row level security;

drop policy if exists demo_all on public.plans;
create policy demo_all on public.plans
  for all to anon, authenticated using (true) with check (true);

drop policy if exists demo_all on public.subscriptions;
create policy demo_all on public.subscriptions
  for all to anon, authenticated using (true) with check (true);

-- ---------- Seed paket (hipotesis harga — lihat docs blueprint) ----------
insert into public.plans (nama, deskripsi, harga_bulan, harga_tahun, max_perangkat, fitur, urutan) values
  ('Starter', 'Kasir, dapur bersuara, laporan bos, kasbon digital', 49000, 490000, 2,
   '{"kasir":true,"dapur":true,"bos":true,"kasbon":true,"laporan_wa":true,"qr_meja":false,"stok_hpp":false}', 1),
  ('Pro', 'Semua Starter + QR Meja + stok & HPP otomatis', 99000, 990000, 10,
   '{"kasir":true,"dapur":true,"bos":true,"kasbon":true,"laporan_wa":true,"qr_meja":true,"stok_hpp":true}', 2),
  ('Cabang', 'Banyak cabang dalam satu jaringan, menu & laporan gabungan', 249000, 2490000, null,
   '{"kasir":true,"dapur":true,"bos":true,"kasbon":true,"laporan_wa":true,"qr_meja":true,"stok_hpp":true,"multi_cabang":true}', 3)
on conflict (nama) do nothing;
