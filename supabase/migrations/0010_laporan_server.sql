-- WARASAJI — Migrasi 0010: Agregasi Laporan Bos di server
-- Sebelumnya Laporan Bos dihitung di perangkat dari 100 pesanan terakhir,
-- sehingga warung ramai bisa membaca angka kurang akurat. Kini satu RPC
-- menghitung dari seluruh data (zona waktu Asia/Jakarta) dan hanya bisa
-- dipanggil anggota warung yang bersangkutan / super-admin.

create or replace function public.laporan_bos(p_warung uuid, p_hari int default 7)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_start date := v_today - greatest(coalesce(p_hari, 7), 1) + 1;
  v_harian jsonb;
  v_top jsonb;
  v_omzet_hari_ini bigint;
  v_trx_hari_ini bigint;
  v_omzet_periode bigint;
  v_trx_periode bigint;
begin
  if not (public.is_platform_admin() or p_warung in (select public.current_warung_ids())) then
    raise exception 'Akses ditolak: bukan anggota warung ini';
  end if;

  with seri as (
    select generate_series(v_start, v_today, interval '1 day')::date as tanggal
  ),
  per_hari as (
    select (p.created_at at time zone 'Asia/Jakarta')::date as tanggal,
           coalesce(sum(p.nominal), 0)::bigint as omzet,
           count(*)::bigint as transaksi
    from public.payments p
    join public.orders o on o.id = p.order_id
    where o.warung_id = p_warung
      and (p.created_at at time zone 'Asia/Jakarta')::date between v_start and v_today
    group by 1
  )
  select coalesce(jsonb_agg(
           jsonb_build_object('tanggal', to_char(s.tanggal, 'YYYY-MM-DD'),
                              'omzet', coalesce(h.omzet, 0),
                              'transaksi', coalesce(h.transaksi, 0))
           order by s.tanggal), '[]'::jsonb),
         coalesce(sum(coalesce(h.omzet, 0)), 0),
         coalesce(sum(coalesce(h.transaksi, 0)), 0),
         coalesce(max(case when s.tanggal = v_today then h.omzet end), 0),
         coalesce(max(case when s.tanggal = v_today then h.transaksi end), 0)
    into v_harian, v_omzet_periode, v_trx_periode, v_omzet_hari_ini, v_trx_hari_ini
    from seri s
    left join per_hari h on h.tanggal = s.tanggal;

  select coalesce(jsonb_agg(row_to_json(t) order by t.qty desc), '[]'::jsonb)
    into v_top
    from (
      select oi.nama_snapshot as nama,
             sum(oi.qty)::int as qty,
             sum(oi.harga_snapshot * oi.qty)::bigint as omzet
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
      where o.warung_id = p_warung
        and (o.created_at at time zone 'Asia/Jakarta')::date between v_start and v_today
      group by oi.nama_snapshot
      order by qty desc
      limit 5
    ) t;

  return jsonb_build_object(
    'hari_ini', jsonb_build_object('omzet', coalesce(v_omzet_hari_ini, 0), 'transaksi', coalesce(v_trx_hari_ini, 0)),
    'periode', jsonb_build_object(
      'omzet', coalesce(v_omzet_periode, 0),
      'transaksi', coalesce(v_trx_periode, 0),
      'rata_rata', case when coalesce(v_trx_periode, 0) > 0 then round(v_omzet_periode::numeric / v_trx_periode) else 0 end
    ),
    'harian', v_harian,
    'top_menu', v_top
  );
end;
$$;

revoke execute on function public.laporan_bos(uuid, int) from public;
grant execute on function public.laporan_bos(uuid, int) to authenticated;
