-- ============================================================
-- WARASAJI — Migrasi (5): Undang anggota tim + lacak pesanan
-- 1) profiles.email untuk undangan anggota (kasir/dapur/owner).
-- 2) RPC claim_member_profile: profil undangan tertaut otomatis
--    saat orangnya login dengan email yang sama.
-- 3) RPC get_order_status: pelanggan melacak pesanan hanya
--    dengan kode antrean (tanpa membuka data pesanan lain).
-- ============================================================

alter table public.profiles add column if not exists email text;
create index if not exists profiles_email_pending_idx
  on public.profiles (email) where auth_id is null;

-- Pemilik boleh membuat profil undangan (auth_id null) untuk warungnya
drop policy if exists profiles_insert_self_or_platform on public.profiles;
create policy profiles_insert_self_or_platform on public.profiles
  for insert to authenticated
  with check (
    public.is_platform_admin()
    or auth_id = auth.uid()
    or (auth_id is null and warung_id in (select public.current_warung_ids()))
  );

-- Pemilik boleh mencabut undangan yang belum tertaut di warungnya
drop policy if exists profiles_delete_pending_member on public.profiles;
create policy profiles_delete_pending_member on public.profiles
  for delete to authenticated
  using (auth_id is null and warung_id in (select public.current_warung_ids()));

create or replace function public.claim_member_profile()
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_email text;
  v_row record;
begin
  if auth.uid() is null then return null; end if;
  select email into v_email from auth.users where id = auth.uid();
  if v_email is null then return null; end if;

  update public.profiles set auth_id = auth.uid()
  where id = (
    select id from public.profiles
    where email = lower(v_email) and auth_id is null
    order by id limit 1
  )
  returning warung_id, peran into v_row;

  if not found then return null; end if;
  return jsonb_build_object('warung_id', v_row.warung_id, 'peran', v_row.peran);
end;
$$;

revoke execute on function public.claim_member_profile() from public;
grant execute on function public.claim_member_profile() to authenticated;

create or replace function public.get_order_status(p_warung_id uuid, p_kode text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_order record;
begin
  select o.* into v_order
  from public.orders o
  where o.warung_id = p_warung_id and o.kode_antrean = upper(p_kode);

  if not found then return null; end if;

  return jsonb_build_object(
    'kode_antrean', v_order.kode_antrean,
    'status', v_order.status,
    'no_meja', v_order.no_meja,
    'tipe', v_order.tipe,
    'total', v_order.total,
    'created_at', v_order.created_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('nama', oi.nama_snapshot, 'qty', oi.qty))
      from public.order_items oi where oi.order_id = v_order.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.get_order_status(uuid, text) from public;
grant execute on function public.get_order_status(uuid, text) to anon, authenticated;
