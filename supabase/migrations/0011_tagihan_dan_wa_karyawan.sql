-- WARASAJI — Migrasi 0011: Tagihan langganan (billing) + nomor WA karyawan
-- untuk slip gaji. Tagihan dibaca pemilik warungnya sendiri; tulis khusus
-- platform-admin (konsol) — webhook payment gateway memakai service role.

alter table public.karyawan
  add column if not exists whatsapp text not null default '';

create table if not exists public.tagihan_langganan (
  id          uuid primary key default gen_random_uuid(),
  warung_id   uuid not null references public.warungs (id) on delete cascade,
  plan_id     uuid references public.plans (id) on delete set null,
  siklus      text not null default 'bulanan' check (siklus in ('bulanan','tahunan')),
  jumlah      int  not null check (jumlah >= 0),
  status      text not null default 'menunggu'
              check (status in ('menunggu','lunas','kedaluwarsa','gagal','batal')),
  metode      text not null default 'manual',
  external_id text,
  link_bayar  text,
  jatuh_tempo timestamptz,
  lunas_pada  timestamptz,
  catatan     text,
  created_at  timestamptz not null default now()
);

create index if not exists idx_tagihan_warung on public.tagihan_langganan (warung_id);
create index if not exists idx_tagihan_external on public.tagihan_langganan (external_id);

alter table public.tagihan_langganan enable row level security;

drop policy if exists tagihan_select_own on public.tagihan_langganan;
create policy tagihan_select_own on public.tagihan_langganan
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

drop policy if exists tagihan_write_platform on public.tagihan_langganan;
create policy tagihan_write_platform on public.tagihan_langganan
  for all to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());
