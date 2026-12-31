-- ============================================================
-- WARASAJI — Migrasi (4): Menu publik pelanggan (QR meja)
-- Akses anon TERBATAS: hanya boleh membaca warung aktif,
-- kategori, dan menu; pemesanan dilakukan lewat RPC
-- `place_public_order` yang menghitung harga dari database
-- (SECURITY DEFINER) sehingga harga tidak bisa dimanipulasi
-- dari sisi klien.
-- ============================================================

alter table public.orders add column if not exists catatan text;

drop policy if exists warungs_select_public on public.warungs;
create policy warungs_select_public on public.warungs
  for select to anon using (is_active);

drop policy if exists categories_select_public on public.categories;
create policy categories_select_public on public.categories
  for select to anon
  using (exists (select 1 from public.warungs w where w.id = warung_id and w.is_active));

drop policy if exists menus_select_public on public.menus;
create policy menus_select_public on public.menus
  for select to anon
  using (exists (select 1 from public.warungs w where w.id = warung_id and w.is_active));

drop policy if exists menu_options_select_public on public.menu_options;
create policy menu_options_select_public on public.menu_options
  for select to anon
  using (exists (
    select 1 from public.menus m
    join public.warungs w on w.id = m.warung_id
    where m.id = menu_id and w.is_active
  ));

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
  v_count int;
begin
  if not exists (select 1 from public.warungs where id = p_warung_id and is_active) then
    raise exception 'Warung tidak ditemukan atau sedang nonaktif';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang kosong';
  end if;

  select count(*) into v_count
  from public.orders
  where warung_id = p_warung_id and created_at >= date_trunc('day', now());
  v_kode := 'A-' || lpad((v_count + 1)::text, 3, '0');

  -- Validasi item & hitung subtotal dari harga resmi di database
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
