-- WARASAJI — Migrasi 0009: Hak akses tulis per peran di database (RLS)
-- Sebelumnya semua anggota warung bisa menulis semua tabel tenant.
-- Kini (selaras gerbang UI per peran):
--   owner          : semua data warungnya (menu, kategori, pengaturan, manajemen, operasional)
--   kasir          : buat pesanan/item, bayar, kasbon pelanggan, ubah status — TIDAK edit menu/manajemen
--   dapur          : ubah status pesanan — TIDAK buat pesanan / edit menu
--   platform_admin : semua (lewat is_platform_admin)
-- Baca tetap untuk semua anggota warungnya masing-masing.
-- CATATAN: migrasi ini SUDAH diterapkan live (31 Des 2026) via MCP connector.
-- Berkas dibuat idempoten (drop-if-exists sebelum create) sehingga aman
-- dijalankan ulang di SQL Editor; menjalankan ulang TIDAK diperlukan.

create or replace function public.has_peran(p_warung uuid, p_perans text[])
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_platform_admin()
    or exists (
      select 1 from public.profiles
      where auth_id = auth.uid()
        and warung_id = p_warung
        and peran = any (p_perans)
    )
$$;

create or replace function public.is_owner_of(p_warung uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.has_peran(p_warung, array['owner'])
$$;

-- ---------- warungs: pengaturan hanya owner/admin ----------
drop policy if exists warungs_update_member on public.warungs;
drop policy if exists warungs_update_owner on public.warungs;
create policy warungs_update_owner on public.warungs
  for update to authenticated
  using (public.has_peran(id, array['owner']))
  with check (public.has_peran(id, array['owner']));

-- ---------- categories & menus: baca anggota, tulis owner ----------
drop policy if exists categories_tenant_all on public.categories;
drop policy if exists categories_select_member on public.categories;
create policy categories_select_member on public.categories
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists categories_insert_owner on public.categories;
create policy categories_insert_owner on public.categories
  for insert to authenticated
  with check (public.is_owner_of(warung_id));
drop policy if exists categories_update_owner on public.categories;
create policy categories_update_owner on public.categories
  for update to authenticated
  using (public.is_owner_of(warung_id))
  with check (public.is_owner_of(warung_id));
drop policy if exists categories_delete_owner on public.categories;
create policy categories_delete_owner on public.categories
  for delete to authenticated
  using (public.is_owner_of(warung_id));

drop policy if exists menus_tenant_all on public.menus;
drop policy if exists menus_select_member on public.menus;
create policy menus_select_member on public.menus
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists menus_insert_owner on public.menus;
create policy menus_insert_owner on public.menus
  for insert to authenticated
  with check (public.is_owner_of(warung_id));
drop policy if exists menus_update_owner on public.menus;
create policy menus_update_owner on public.menus
  for update to authenticated
  using (public.is_owner_of(warung_id))
  with check (public.is_owner_of(warung_id));
drop policy if exists menus_delete_owner on public.menus;
create policy menus_delete_owner on public.menus
  for delete to authenticated
  using (public.is_owner_of(warung_id));

-- ---------- ingredients / menu_resep / menu_options: tulis owner ----------
drop policy if exists ingredients_tenant_all on public.ingredients;
drop policy if exists ingredients_select_member on public.ingredients;
create policy ingredients_select_member on public.ingredients
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists ingredients_insert_owner on public.ingredients;
create policy ingredients_insert_owner on public.ingredients
  for insert to authenticated
  with check (public.is_owner_of(warung_id));
drop policy if exists ingredients_update_owner on public.ingredients;
create policy ingredients_update_owner on public.ingredients
  for update to authenticated
  using (public.is_owner_of(warung_id))
  with check (public.is_owner_of(warung_id));
drop policy if exists ingredients_delete_owner on public.ingredients;
create policy ingredients_delete_owner on public.ingredients
  for delete to authenticated
  using (public.is_owner_of(warung_id));

drop policy if exists menu_resep_tenant_all on public.menu_resep;
drop policy if exists menu_resep_select_member on public.menu_resep;
create policy menu_resep_select_member on public.menu_resep
  for select to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_resep.menu_id));
drop policy if exists menu_resep_insert_owner on public.menu_resep;
create policy menu_resep_insert_owner on public.menu_resep
  for insert to authenticated
  with check (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_resep.menu_id and public.is_owner_of(m.warung_id)));
drop policy if exists menu_resep_update_owner on public.menu_resep;
create policy menu_resep_update_owner on public.menu_resep
  for update to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_resep.menu_id and public.is_owner_of(m.warung_id)))
  with check (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_resep.menu_id and public.is_owner_of(m.warung_id)));
drop policy if exists menu_resep_delete_owner on public.menu_resep;
create policy menu_resep_delete_owner on public.menu_resep
  for delete to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_resep.menu_id and public.is_owner_of(m.warung_id)));

drop policy if exists menu_options_tenant_all on public.menu_options;
drop policy if exists menu_options_select_member on public.menu_options;
create policy menu_options_select_member on public.menu_options
  for select to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_options.menu_id));
drop policy if exists menu_options_insert_owner on public.menu_options;
create policy menu_options_insert_owner on public.menu_options
  for insert to authenticated
  with check (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_options.menu_id and public.is_owner_of(m.warung_id)));
drop policy if exists menu_options_update_owner on public.menu_options;
create policy menu_options_update_owner on public.menu_options
  for update to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_options.menu_id and public.is_owner_of(m.warung_id)))
  with check (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_options.menu_id and public.is_owner_of(m.warung_id)));
drop policy if exists menu_options_delete_owner on public.menu_options;
create policy menu_options_delete_owner on public.menu_options
  for delete to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.menus m where m.id = menu_options.menu_id and public.is_owner_of(m.warung_id)));

-- ---------- orders: buat owner|kasir, ubah status owner|kasir|dapur, hapus owner ----------
drop policy if exists orders_tenant_all on public.orders;
drop policy if exists orders_select_member on public.orders;
create policy orders_select_member on public.orders
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists orders_insert_kasir on public.orders;
create policy orders_insert_kasir on public.orders
  for insert to authenticated
  with check (public.has_peran(warung_id, array['owner','kasir']));
drop policy if exists orders_update_member on public.orders;
create policy orders_update_member on public.orders
  for update to authenticated
  using (public.has_peran(warung_id, array['owner','kasir','dapur']))
  with check (public.has_peran(warung_id, array['owner','kasir','dapur']));
drop policy if exists orders_delete_owner on public.orders;
create policy orders_delete_owner on public.orders
  for delete to authenticated
  using (public.is_owner_of(warung_id));

drop policy if exists order_items_tenant_all on public.order_items;
drop policy if exists order_items_select_member on public.order_items;
create policy order_items_select_member on public.order_items
  for select to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = order_items.order_id));
drop policy if exists order_items_insert_kasir on public.order_items;
create policy order_items_insert_kasir on public.order_items
  for insert to authenticated
  with check (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = order_items.order_id and public.has_peran(o.warung_id, array['owner','kasir'])));
drop policy if exists order_items_update_member on public.order_items;
create policy order_items_update_member on public.order_items
  for update to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = order_items.order_id and public.has_peran(o.warung_id, array['owner','kasir','dapur'])))
  with check (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = order_items.order_id and public.has_peran(o.warung_id, array['owner','kasir','dapur'])));
drop policy if exists order_items_delete_owner on public.order_items;
create policy order_items_delete_owner on public.order_items
  for delete to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = order_items.order_id and public.is_owner_of(o.warung_id)));

-- ---------- payments: catat owner|kasir ----------
drop policy if exists payments_tenant_all on public.payments;
drop policy if exists payments_select_member on public.payments;
create policy payments_select_member on public.payments
  for select to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = payments.order_id));
drop policy if exists payments_insert_kasir on public.payments;
create policy payments_insert_kasir on public.payments
  for insert to authenticated
  with check (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = payments.order_id and public.has_peran(o.warung_id, array['owner','kasir'])));
drop policy if exists payments_update_kasir on public.payments;
create policy payments_update_kasir on public.payments
  for update to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = payments.order_id and public.has_peran(o.warung_id, array['owner','kasir'])))
  with check (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = payments.order_id and public.has_peran(o.warung_id, array['owner','kasir'])));
drop policy if exists payments_delete_owner on public.payments;
create policy payments_delete_owner on public.payments
  for delete to authenticated
  using (public.is_platform_admin() or exists (select 1 from public.orders o where o.id = payments.order_id and public.is_owner_of(o.warung_id)));

-- ---------- kasbon pelanggan: catat/lunaskan owner|kasir, hapus owner ----------
drop policy if exists kasbon_tenant_all on public.kasbon;
drop policy if exists kasbon_select_member on public.kasbon;
create policy kasbon_select_member on public.kasbon
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists kasbon_insert_kasir on public.kasbon;
create policy kasbon_insert_kasir on public.kasbon
  for insert to authenticated
  with check (public.has_peran(warung_id, array['owner','kasir']));
drop policy if exists kasbon_update_kasir on public.kasbon;
create policy kasbon_update_kasir on public.kasbon
  for update to authenticated
  using (public.has_peran(warung_id, array['owner','kasir']))
  with check (public.has_peran(warung_id, array['owner','kasir']));
drop policy if exists kasbon_delete_owner on public.kasbon;
create policy kasbon_delete_owner on public.kasbon
  for delete to authenticated
  using (public.is_owner_of(warung_id));

-- ---------- Manajemen (0008): baca anggota, tulis owner ----------
drop policy if exists karyawan_tenant_all on public.karyawan;
drop policy if exists karyawan_select_member on public.karyawan;
create policy karyawan_select_member on public.karyawan
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists karyawan_insert_owner on public.karyawan;
create policy karyawan_insert_owner on public.karyawan
  for insert to authenticated with check (public.is_owner_of(warung_id));
drop policy if exists karyawan_update_owner on public.karyawan;
create policy karyawan_update_owner on public.karyawan
  for update to authenticated
  using (public.is_owner_of(warung_id)) with check (public.is_owner_of(warung_id));
drop policy if exists karyawan_delete_owner on public.karyawan;
create policy karyawan_delete_owner on public.karyawan
  for delete to authenticated using (public.is_owner_of(warung_id));

drop policy if exists kasbon_karyawan_tenant_all on public.kasbon_karyawan;
drop policy if exists kasbon_karyawan_select_member on public.kasbon_karyawan;
create policy kasbon_karyawan_select_member on public.kasbon_karyawan
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists kasbon_karyawan_insert_owner on public.kasbon_karyawan;
create policy kasbon_karyawan_insert_owner on public.kasbon_karyawan
  for insert to authenticated with check (public.is_owner_of(warung_id));
drop policy if exists kasbon_karyawan_update_owner on public.kasbon_karyawan;
create policy kasbon_karyawan_update_owner on public.kasbon_karyawan
  for update to authenticated
  using (public.is_owner_of(warung_id)) with check (public.is_owner_of(warung_id));
drop policy if exists kasbon_karyawan_delete_owner on public.kasbon_karyawan;
create policy kasbon_karyawan_delete_owner on public.kasbon_karyawan
  for delete to authenticated using (public.is_owner_of(warung_id));

drop policy if exists pelanggan_tenant_all on public.pelanggan;
drop policy if exists pelanggan_select_member on public.pelanggan;
create policy pelanggan_select_member on public.pelanggan
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists pelanggan_insert_owner on public.pelanggan;
create policy pelanggan_insert_owner on public.pelanggan
  for insert to authenticated with check (public.is_owner_of(warung_id));
drop policy if exists pelanggan_update_owner on public.pelanggan;
create policy pelanggan_update_owner on public.pelanggan
  for update to authenticated
  using (public.is_owner_of(warung_id)) with check (public.is_owner_of(warung_id));
drop policy if exists pelanggan_delete_owner on public.pelanggan;
create policy pelanggan_delete_owner on public.pelanggan
  for delete to authenticated using (public.is_owner_of(warung_id));

drop policy if exists pembelian_tenant_all on public.pembelian;
drop policy if exists pembelian_select_member on public.pembelian;
create policy pembelian_select_member on public.pembelian
  for select to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));
drop policy if exists pembelian_insert_owner on public.pembelian;
create policy pembelian_insert_owner on public.pembelian
  for insert to authenticated with check (public.is_owner_of(warung_id));
drop policy if exists pembelian_update_owner on public.pembelian;
create policy pembelian_update_owner on public.pembelian
  for update to authenticated
  using (public.is_owner_of(warung_id)) with check (public.is_owner_of(warung_id));
drop policy if exists pembelian_delete_owner on public.pembelian;
create policy pembelian_delete_owner on public.pembelian
  for delete to authenticated using (public.is_owner_of(warung_id));
