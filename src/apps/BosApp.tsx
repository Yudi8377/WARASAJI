import { useEffect, useMemo, useState } from 'react';
import { useWarungData } from '../lib/useWarungData';
import { supabase } from '../lib/supabase';
import LoginGate, { RoleGate } from './LoginGate';
import { bolehApp } from '../lib/akses';
import { useAcara } from '../lib/useAcara';
import { sisaTagihan } from '../lib/acara';
import { formatRupiah, type Payment } from '../lib/data';

const fmtShort = (v: number) => (v >= 1000 ? `Rp${Math.round(v / 1000)}rb` : formatRupiah(v));
const MEDALS = ['🥇', '🥈', '🥉', '4.', '5.'];

/** Laporan Bos — halaman khusus pemilik: omzet, grafik 7 hari, terlaris, transaksi terakhir. */
interface SrvLaporan {
  hari_ini: { omzet: number; transaksi: number };
  periode: { omzet: number; transaksi: number; rata_rata: number };
  harian: { tanggal: string; omzet: number; transaksi: number }[];
  top_menu: { nama: string; qty: number; omzet: number }[];
}

export default function BosApp() {
  const d = useWarungData();
  const ac = useAcara(d.warungId);
  const kasBulanIni = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const list = ac.keuangan.filter((x) => x.tanggal.startsWith(ym));
    const masuk = list.filter((x) => x.tipe === 'masuk').reduce((s, x) => s + x.jumlah, 0);
    const keluar = list.filter((x) => x.tipe === 'keluar').reduce((s, x) => s + x.jumlah, 0);
    const piutang = ac.acara
      .filter((a) => a.status !== 'batal' && a.status !== 'lunas')
      .reduce((s, a) => s + sisaTagihan(a), 0);
    const jmlPiutang = ac.acara.filter((a) => a.status !== 'batal' && a.status !== 'lunas' && sisaTagihan(a) > 0).length;
    return { masuk, keluar, bersih: masuk - keluar, piutang, jmlPiutang };
  }, [ac.keuangan, ac.acara]);
  const [srv, setSrv] = useState<SrvLaporan | null>(null);

  // Agregasi server (migrasi 0010): akurat untuk warung ramai, bukan 100 pesanan terakhir.
  useEffect(() => {
    if (!supabase || !d.warungId) return;
    let alive = true;
    void supabase
      .rpc('laporan_bos', { p_warung: d.warungId, p_hari: 7 })
      .then(({ data, error }) => {
        if (alive && !error && data) setSrv(data as unknown as SrvLaporan);
      });
    return () => { alive = false; };
  }, [d.warungId, d.orders.length, d.payments.length]);

  function payDayKey(p: Payment): string {
    if (p.created_at) return new Date(p.created_at).toDateString();
    const o = d.orders.find((x) => x.id === p.order_id);
    return o ? new Date(o.created_at).toDateString() : '';
  }

  const days = useMemo(() => {
    const arr: { key: string; label: string; value: number; today: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date();
      dt.setHours(0, 0, 0, 0);
      dt.setDate(dt.getDate() - i);
      arr.push({
        key: dt.toDateString(),
        label: dt.toLocaleDateString('id-ID', { weekday: 'short' }),
        value: 0,
        today: i === 0,
      });
    }
    d.payments.forEach((p) => {
      const day = arr.find((x) => x.key === payDayKey(p));
      if (day) day.value += p.nominal;
    });
    return arr;
    // payDayKey membaca d.orders — perubahan orders ikut memicu hitung ulang lewat deps di bawah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.payments, d.orders]);

    const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const daysTampil = srv
    ? srv.harian.map((h) => ({
        key: h.tanggal,
        label: new Date(`${h.tanggal}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short' }),
        value: Number(h.omzet),
        today: h.tanggal === todayIso,
      }))
    : days;
const maxDay = Math.max(1, ...daysTampil.map((x) => x.value));
  const todayKey = new Date(d.nowMs).toDateString();
  const todayPays = d.payments.filter((p) => payDayKey(p) === todayKey);
  const todayOmzet = srv ? Number(srv.hari_ini.omzet) : todayPays.reduce((s, p) => s + p.nominal, 0);
  const transaksiHariIni = srv ? Number(srv.hari_ini.transaksi) : todayPays.length;
  const sum7 = srv ? Number(srv.periode.omzet) : days.reduce((s, x) => s + x.value, 0);
  const avgTicket = srv
    ? Number(srv.periode.rata_rata)
    : todayPays.length
      ? Math.round(todayOmzet / todayPays.length)
      : 0;

  const topMenus = useMemo(() => {
    if (srv) return srv.top_menu.map((t) => [t.nama, Number(t.qty)]) as [string, number][];
    const m = new Map<string, number>();
    d.orders.forEach((o) => o.items.forEach((it) => m.set(it.nama_snapshot, (m.get(it.nama_snapshot) ?? 0) + it.qty)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [d.orders, srv]);

  const orderById = useMemo(() => new Map(d.orders.map((o) => [o.id, o])), [d.orders]);
  const hasDates = d.payments.some((p) => !!p.created_at);
  const recent = (
    hasDates
      ? [...d.payments].sort((a, b) => +new Date(b.created_at ?? 0) - +new Date(a.created_at ?? 0))
      : [...d.payments].reverse()
  ).slice(0, 10);

  function copyReport() {
    const txt = [
      `📊 Laporan Bos — ${d.warungName}`,
      `Omzet hari ini: ${formatRupiah(todayOmzet)}`,
      `Omzet 7 hari: ${formatRupiah(sum7)}`,
      `Transaksi hari ini: ${transaksiHariIni}`,
      topMenus[0] ? `Terlaris: ${topMenus[0][0]} ×${topMenus[0][1]}` : 'Terlaris: —',
    ].join('\n');
    navigator.clipboard
      ?.writeText(txt)
      .then(() => d.flash('📋 Laporan disalin.'))
      .catch(() => undefined);
  }

  if (supabase && d.authChecked && !d.sessionUser) {
    return <LoginGate title="Bos WARASAJI" subtitle="Masuk sebagai pemilik warung" />;
  }

  if (supabase && d.authChecked && d.sessionUser && !bolehApp(d.peran, 'bos')) {
    return <RoleGate peran={d.peran} aplikasi="Laporan Bos" />;
  }

  if (supabase && d.authChecked && d.sessionUser && !d.warungId) {
    return (
      <div className="app auth-wrap">
        <div className="auth-card">
          <h1>Belum Terhubung</h1>
          <p className="auth-tag">Akun Anda belum menjadi anggota warung mana pun. Hubungi super-admin platform, atau daftar warung baru.</p>
          <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>Keluar</button>{' '}
          <a className="btn-primary" href={`${import.meta.env.BASE_URL}app`}>Ke Aplikasi Lengkap</a>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="kas-head">
        <img src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="Logo WARASAJI" />
        <div>
          <h1>📊 Bos — Laporan Warung</h1>
          <p>
            {d.warungName}
            {d.warungAlamat ? ` • ${d.warungAlamat}` : ''}
          </p>
        </div>
        <span className={`mode-badge ${supabase ? 'live' : ''}`}>{supabase ? '🟢 Live' : '🟠 Demo Lokal'}</span>
        <nav className="kas-links">
          <a className="btn-secondary" href={import.meta.env.BASE_URL}>← Semua Aplikasi</a>
          <a className="btn-secondary" href={`${import.meta.env.BASE_URL}kasir`}>🧾 Kasir</a>
          {d.sessionUser && (
            <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>Keluar</button>
          )}
        </nav>
      </header>

      {d.notice && <div className="notice-bar">{d.notice}</div>}
      {d.loading && <p className="kas-empty">Memuat laporan…</p>}

      <section className="adm-stats">
        <div className="adm-stat"><b>{formatRupiah(todayOmzet)}</b><span>Omzet hari ini</span></div>
        <div className="adm-stat"><b>{transaksiHariIni}</b><span>Transaksi hari ini</span></div>
        <div className="adm-stat"><b>{formatRupiah(sum7)}</b><span>Omzet 7 hari terakhir</span></div>
        <div className="adm-stat"><b>{formatRupiah(avgTicket)}</b><span>Rata-rata per transaksi</span></div>
        <div className="adm-stat">
          <b style={{ fontSize: '1.05rem' }}>{topMenus[0] ? `${topMenus[0][0]} ×${topMenus[0][1]}` : '—'}</b>
          <span>{srv ? 'Menu terlaris 7 hari (server)' : 'Menu terlaris (100 pesanan terakhir)'}</span>
        </div>
      </section>

      <section className="adm-card">
        <h2 className="adm-h2">Omzet 7 Hari Terakhir</h2>
        <div className="bos-chart">
          {daysTampil.map((x) => (
            <div key={x.key} className={`bos-bar ${x.today ? 'today' : ''}`} title={`${x.label}: ${formatRupiah(x.value)}`}>
              <span className="bos-bar-value">{x.value > 0 ? fmtShort(x.value) : ''}</span>
              <div className="bos-bar-fill" style={{ height: `${Math.max(4, Math.round((x.value / maxDay) * 140))}px` }} />
              <span className="bos-bar-label">{x.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="adm-card">
        <h2 className="adm-h2">Menu Terlaris</h2>
        {topMenus.length === 0 ? (
          <p className="kas-empty">Belum ada penjualan tercatat.</p>
        ) : (
          topMenus.map(([nama, qty], i) => (
            <div key={nama} className="bos-top-row">
              <span>{MEDALS[i]} {nama}</span>
              <b>{qty} terjual</b>
            </div>
          ))
        )}
      </section>

      <section className="adm-card">
        <h2 className="adm-h2">💰 Arus Kas Bulan Ini</h2>
        <div className="adm-table-wrap">
          <table className="adm-table" style={{ minWidth: 420 }}>
            <tbody>
              <tr><td>Kas masuk (penjualan kasir, DP &amp; pelunasan acara, lain)</td><td><strong>{formatRupiah(kasBulanIni.masuk)}</strong></td></tr>
              <tr><td>Kas keluar (pembelian/PO lunas &amp; operasional)</td><td><strong>{formatRupiah(kasBulanIni.keluar)}</strong></td></tr>
              <tr><td>Bersih bulan ini</td><td><strong>{formatRupiah(kasBulanIni.bersih)}</strong></td></tr>
              <tr><td>Piutang acara belum lunas ({kasBulanIni.jmlPiutang} acara)</td><td><strong>{formatRupiah(kasBulanIni.piutang)}</strong></td></tr>
            </tbody>
          </table>
        </div>
        <p className="console-note" style={{ marginTop: 10 }}>
          Rincian mutasi ada di Manajemen Warung → tab <strong>💰 Kas &amp; Keuangan</strong>; jadwal &amp; pembayaran acara ada di <strong>🎉 Event &amp; Catering</strong>.
          Setiap PO yang dilunasi otomatis mendebet kas keluar di sini.
        </p>
      </section>

      <section className="adm-card">
        <h2 className="adm-h2">Transaksi Terakhir</h2>
        {recent.length === 0 ? (
          <p className="kas-empty">Belum ada transaksi.</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table" style={{ minWidth: 480 }}>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Pesanan</th>
                  <th>Metode</th>
                  <th>Nominal</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((p, i) => (
                  <tr key={p.id ?? i}>
                    <td>
                      {p.created_at
                        ? new Date(p.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                        : '—'}
                    </td>
                    <td>{orderById.get(p.order_id)?.kode_antrean ?? '—'}</td>
                    <td>{p.metode}</td>
                    <td><strong>{formatRupiah(p.nominal)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button className="btn-primary wide" style={{ marginTop: 14 }} onClick={copyReport}>
          📋 Salin Laporan Bos
        </button>
      </section>
    </div>
  );
}
