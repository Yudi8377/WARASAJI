-- WARASAJI — Migrasi 0007: Kode antrean anti-tabrakan antar perangkat
-- Sebelumnya: RPC publik menghitung count(*) hari ini (race saat pesanan
-- masuk bersamaan) dan kasir menghitung dari localStorage per perangkat
-- (pasti tabrakan antar HP kasir). Kini satu counter atomik di database:
-- insert ... on conflict do update ... returning — mustahil dobel.

create table if not exists public.warung_counters (
  warung_id uuid not null references public.warungs (id) on delete cascade,
  tanggal   date not null,
  last_seq  int  not null default 0,
  updated_at timestamptz not null default now(),
  primary key (warung_id, tanggal)
);

alter table public.warung_counters enable row level security;
-- Tanpa policy = akses langsung ditolak; satu-satunya jalur adalah RPC security definer di bawah.

create or replace function public.next_kode_antrean(p_warung uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_seq int;
begin
  insert into public.warung_counters (warung_id, tanggal, last_seq)
  values (p_warung, current_date, 1)
  on conflict (warung_id, tanggal) do update
    set last_seq = public.warung_counters.last_seq + 1,
        updated_at = now()
  returning last_seq into v_seq;
  return 'A-' || lpad(v_seq::text, 3, '0');
end;
$$;

revoke execute on function public.next_kode_antrean(uuid) from public;
grant execute on function public.next_kode_antrean(uuid) to authenticated;

-- Isi ulang counter hari ini dari jumlah pesanan yang sudah ada hari ini.
insert into public.warung_counters (warung_id, tanggal, last_seq)
select warung_id, current_date, count(*)::int
from public.orders
where created_at >= date_trunc('day', now())
group by warung_id
on conflict (warung_id, tanggal) do update
  set last_seq = greatest(public.warung_counters.last_seq, excluded.last_seq);

-- place_public_order: sama persis dengan 0004, kecuali kode antrean kini
-- diambil dari counter atomik (bukan count(*) yang balapan).
create or replace function public.place_public_order(
  p_warung_id uuid,
  p_no_meja text,
  p_nama_pemesan text,
  p_tipe text,
  p_catatan text,
  p_items jsonb
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_kode text;
  v_subtotal int := 0;
  v_order_id uuid;
  v_item jsonb;
  v_menu record;
begin
  if not exists (select 1 from public.warungs where id = p_warung_id and is_active) then
    raise exception 'Warung tidak ditemukan atau sedang nonaktif';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang kosong';
  end if;

  v_kode := public.next_kode_antrean(p_warung_id);

  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce((v_item->>'qty')::int, 0) < 1 then
      raise exception 'Qty tidak valid';
    end if;
    select m.nama, m.harga into v_menu
    from public.menus m
    where m.id = (v_item->>'menu_id')::uuid
      and m.warung_id = p_warung_id and m.tersedia;
    if not found then
      raise exception 'Menu tidak tersedia: %', coalesce(v_item->>'menu_id', '?');
    end if;
    v_subtotal := v_subtotal + v_menu.harga * (v_item->>'qty')::int;
  end loop;

  insert into public.orders
    (warung_id, kode_antrean, tipe, no_meja, nama_pemesan, catatan,
     status, subtotal, diskon, total, kasir_nama)
  values
    (p_warung_id, v_kode, coalesce(nullif(p_tipe, ''), 'qr_meja'),
     p_no_meja, p_nama_pemesan, p_catatan,
     'baru', v_subtotal, 0, v_subtotal, 'Meja QR')
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    select m.nama, m.harga, c.stasiun into v_menu
    from public.menus m
    left join public.categories c on c.id = m.kategori_id
    where m.id = (v_item->>'menu_id')::uuid;
    insert into public.order_items
      (order_id, menu_id, nama_snapshot, harga_snapshot, qty, level_pedas, catatan, stasiun)
    values
      (v_order_id, (v_item->>'menu_id')::uuid, v_menu.nama, v_menu.harga,
       (v_item->>'qty')::int, v_item->>'level_pedas', v_item->>'catatan',
       coalesce(v_menu.stasiun, 'dapur'));
  end loop;

  return jsonb_build_object('id', v_order_id, 'kode_antrean', v_kode, 'total', v_subtotal);
end;
$$;

revoke execute on function public.place_public_order(uuid, text, text, text, text, jsonb) from public;
grant execute on function public.place_public_order(uuid, text, text, text, text, jsonb) to anon, authenticated;
