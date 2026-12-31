-- ============================================================
-- WARASAJI — Migrasi (6): Kedaluwarsa langganan otomatis
-- RPC expire_subscriptions (khusus super-admin) menandai
-- langganan 'aktif'/'trial' yang periodenya sudah lewat
-- menjadi 'jatuh_tempo'. Dipanggil Dashboard Admin saat dibuka.
-- ============================================================

create or replace function public.expire_subscriptions()
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  v_count int;
begin
  if not public.is_platform_admin() then
    raise exception 'Hanya super-admin platform';
  end if;

  update public.subscriptions
  set status = 'jatuh_tempo'
  where status in ('aktif', 'trial')
    and coalesce(periode_berakhir_pada, trial_berakhir_pada) < now();

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.expire_subscriptions() from public;
grant execute on function public.expire_subscriptions() to authenticated;
