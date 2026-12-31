-- ============================================================
-- WARASAJI — Migrasi (3): Supabase Auth + RLS per peran/tenant
-- Menggantikan kebijakan permisif `demo_all` (migrasi 0001/0002)
-- dengan kebijakan berbasis keanggotaan warung (profiles.auth_id).
-- IDEMPOTEN: file ini aman dijalankan ulang di SQL Editor
-- (setiap CREATE POLICY didahului DROP POLICY IF EXISTS).
-- Super-admin platform: profiles.peran = 'platform_admin'.
-- ============================================================

-- ---------- Fungsi pembantu (SECURITY DEFINER anti-rekursi RLS) ----------
create or replace function public.current_warung_ids()
returns setof uuid
language sql security definer set search_path = public stable
as $$
  select warung_id from public.profiles where auth_id = auth.uid();
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql security definer set search_path = public stable
as $$
  select exists (
    select 1 from public.profiles
    where auth_id = auth.uid() and peran = 'platform_admin'
  );
$$;

-- ---------- Hapus kebijakan demo_all di semua tabel ----------
do $$
declare t text;
begin
  foreach t in array array[
    'warungs','profiles','categories','menus','menu_options',
    'ingredients','menu_resep','orders','order_items',
    'payments','kasbon','plans','subscriptions'] loop
    execute format('drop policy if exists demo_all on public.%I;', t);
  end loop;
end $$;

-- ---------- warungs (tenant) ----------
drop policy if exists warungs_select_member on public.warungs;
create policy warungs_select_member on public.warungs
  for select to authenticated
  using (public.is_platform_admin() or id in (select public.current_warung_ids()));
drop policy if exists warungs_update_member on public.warungs;
create policy warungs_update_member on public.warungs
  for update to authenticated
  using (public.is_platform_admin() or id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or id in (select public.current_warung_ids()));
drop policy if exists warungs_insert_platform on public.warungs;
create policy warungs_insert_platform on public.warungs
  for insert to authenticated
  with check (public.is_platform_admin());
drop policy if exists warungs_delete_platform on public.warungs;
create policy warungs_delete_platform on public.warungs
  for delete to authenticated
  using (public.is_platform_admin());

-- ---------- profiles (anggota) ----------
drop policy if exists profiles_select_member on public.profiles;
create policy profiles_select_member on public.profiles
  for select to authenticated
  using (
    public.is_platform_admin()
    or auth_id = auth.uid()
    or warung_id in (select public.current_warung_ids())
  );
drop policy if exists profiles_insert_self_or_platform on public.profiles;
create policy profiles_insert_self_or_platform on public.profiles
  for insert to authenticated
  with check (public.is_platform_admin() or auth_id = auth.uid());
drop policy if exists profiles_update_self_or_platform on public.profiles;
create policy profiles_update_self_or_platform on public.profiles
  for update to authenticated
  using (public.is_platform_admin() or auth_id = auth.uid())
  with check (public.is_platform_admin() or auth_id = auth.uid());
drop policy if exists profiles_delete_platform on public.profiles;
create policy profiles_delete_platform on public.profiles
  for delete to authenticated
  using (public.is_platform_admin());

-- ---------- Tabel milik tenant (warung_id langsung) ----------
drop policy if exists categories_tenant_all on public.categories;
create policy categories_tenant_all on public.categories
  for all to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

drop policy if exists menus_tenant_all on public.menus;
create policy menus_tenant_all on public.menus
  for all to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

drop policy if exists ingredients_tenant_all on public.ingredients;
create policy ingredients_tenant_all on public.ingredients
  for all to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

drop policy if exists orders_tenant_all on public.orders;
create policy orders_tenant_all on public.orders
  for all to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

drop policy if exists kasbon_tenant_all on public.kasbon;
create policy kasbon_tenant_all on public.kasbon
  for all to authenticated
  using (public.is_platform_admin() or warung_id in (select public.current_warung_ids()))
  with check (public.is_platform_admin() or warung_id in (select public.current_warung_ids()));

-- ---------- Tabel turunan (lewat induk milik tenant) ----------
drop policy if exists menu_options_tenant_all on public.menu_options;
create policy menu_options_tenant_all on public.menu_options
  for all to authenticated
  using (
    public.is_platform_admin()
    or exists (select 1 from public.menus m where m.id = menu_id)
  )
  with check (
    public.is_platform_admin()
    or exists (select 1 from public.menus m where m.id = menu_id)
  );

drop policy if exists menu_resep_tenant_all on public.menu_resep;
create policy menu_resep_tenant_all on public.menu_resep
  for all to authenticated
  using (
    public.is_platform_admin()
    or exists (select 1 from public.menus m where m.id = menu_resep.menu_id)
  )
  with check (
    public.is_platform_admin()
    or exists (select 1 from public.menus m where m.id = menu_resep.menu_id)
  );

drop policy if exists order_items_tenant_all on public.order_items;
create policy order_items_tenant_all on public.order_items
  for all to authenticated
  using (
    public.is_platform_admin()
    or exists (select 1 from public.orders o where o.id = order_id)
  )
  with check (
    public.is_platform_admin()
    or exists (select 1 from public.orders o where o.id = order_id)
  );

drop policy if exists payments_tenant_all on public.payments;
create policy payments_tenant_all on public.payments
  for all to authenticated
  using (
    public.is_platform_admin()
    or exists (select 1 from public.orders o where o.id = order_id)
  )
  with check (
    public.is_platform_admin()
    or exists (select 1 from public.orders o where o.id = order_id)
  );

-- ---------- plans: baca publik, tulis hanya platform ----------
drop policy if exists plans_select_public on public.plans;
create policy plans_select_public on public.plans
  for select to anon, authenticated
  using (true);
drop policy if exists plans_write_platform on public.plans;
create policy plans_write_platform on public.plans
  for insert to authenticated
  with check (public.is_platform_admin());
drop policy if exists plans_update_platform on public.plans;
create policy plans_update_platform on public.plans
  for update to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());
drop policy if exists plans_delete_platform on public.plans;
create policy plans_delete_platform on public.plans
  for delete to authenticated
  using (public.is_platform_admin());

-- ---------- subscriptions: baca milik sendiri/platform, tulis platform ----------
drop policy if exists subscriptions_select_own on public.subscriptions;
create policy subscriptions_select_own on public.subscriptions
  for select to authenticated
  using (
    public.is_platform_admin()
    or warung_id in (select public.current_warung_ids())
  );
drop policy if exists subscriptions_write_platform on public.subscriptions;
create policy subscriptions_write_platform on public.subscriptions
  for insert to authenticated
  with check (public.is_platform_admin());
drop policy if exists subscriptions_update_platform on public.subscriptions;
create policy subscriptions_update_platform on public.subscriptions
  for update to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());
drop policy if exists subscriptions_delete_platform on public.subscriptions;
create policy subscriptions_delete_platform on public.subscriptions
  for delete to authenticated
  using (public.is_platform_admin());

-- ---------- RPC pendaftaran tenant (dipakai layar Daftar di aplikasi) ----------
create or replace function public.register_tenant(
  p_nama_warung text,
  p_slug text,
  p_nama_owner text,
  p_plan_id uuid,
  p_trial boolean
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_warung_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Harus login terlebih dahulu';
  end if;
  if exists (select 1 from public.profiles where auth_id = auth.uid()) then
    raise exception 'Akun ini sudah terdaftar pada sebuah warung';
  end if;

  insert into public.warungs (nama, slug, is_active)
  values (p_nama_warung, p_slug, true)
  returning id into v_warung_id;

  insert into public.profiles (warung_id, auth_id, nama, peran)
  values (v_warung_id, auth.uid(), coalesce(nullif(p_nama_owner, ''), 'Owner'), 'owner');

  insert into public.subscriptions
    (warung_id, plan_id, status, trial_berakhir_pada, periode_berakhir_pada, sumber, catatan)
  values (
    v_warung_id,
    p_plan_id,
    case when p_trial then 'trial' else 'aktif' end,
    case when p_trial then now() + interval '14 days' else null end,
    case when p_trial then null else now() + interval '30 days' end,
    'manual',
    'Registrasi mandiri via aplikasi'
  );

  return v_warung_id;
end;
$$;

revoke execute on function public.register_tenant(text, text, text, uuid, boolean) from public;
grant execute on function public.register_tenant(text, text, text, uuid, boolean) to authenticated;
