import { useEffect, useMemo, useRef, useState } from 'react';
import { useWarungData } from '../lib/useWarungData';
import { supabase } from '../lib/supabase';
import LoginGate, { RoleGate } from './LoginGate';
import { bolehApp } from '../lib/akses';
import { useAcara } from '../lib/useAcara';
import { labelStatusAcara, labelTipe } from '../lib/acara';
import { elapsedLabel, elapsedMinutes, type Order, type OrderStatus } from '../lib/data';

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    osc.frequency.value = 880;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
    window.setTimeout(() => void ctx.close(), 300);
  } catch {
    /* audio tidak tersedia — abaikan */
  }
}

type StationFilter = 'semua' | 'dapur' | 'bar';

const COLUMNS: { status: OrderStatus; title: string; actionLabel?: string; next?: OrderStatus; actClass?: string }[] = [
  { status: 'baru', title: '🔔 Pesanan Baru', actionLabel: '▶ Mulai Masak', next: 'dimasak', actClass: 'start' },
  { status: 'dimasak', title: '👨‍🍳 Sedang Dimasak', actionLabel: '✅ Siap!', next: 'siap', actClass: 'ready' },
  { status: 'siap', title: '🍽️ Siap Diambil', actionLabel: 'Selesai', next: 'selesai', actClass: 'done' },
];

export default function DapurApp() {
  const [layarNyala, setLayarNyala] = useState(false);
  const kunciLayar = useRef<WakeLockSentinel | null>(null);

  // Kunci layar (Wake Lock): tablet/HP dapur tidak tidur saat siaga pesanan.
  async function toggleLayarNyala() {
    try {
      if (kunciLayar.current) {
        await kunciLayar.current.release();
        kunciLayar.current = null;
        setLayarNyala(false);
      } else {
        const kunci = await navigator.wakeLock.request('screen');
        kunciLayar.current = kunci;
        setLayarNyala(true);
        kunci.addEventListener('release', () => {
          if (kunciLayar.current === kunci) kunciLayar.current = null;
          setLayarNyala(false);
        });
      }
    } catch { /* tidak didukung browser ini */ }
  }

  useEffect(() => () => { void kunciLayar.current?.release().catch(() => undefined); }, []);
  const d = useWarungData();
  const ac = useAcara(d.warungId);
  const acaraMendatang = (() => {
    const t0 = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    const t1Date = new Date();
    t1Date.setDate(t1Date.getDate() + 7);
    const t1 = t1Date.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    return ac.acara
      .filter((a) => a.status !== 'batal' && a.tanggal >= t0 && a.tanggal <= t1)
      .sort((x, y) => x.tanggal.localeCompare(y.tanggal))
      .slice(0, 6);
  })();
  const [station, setStation] = useState<StationFilter>('semua');
  const seenRef = useRef<Set<string>>(new Set());
  const primedRef = useRef(false);

  /* Bunyi bila pesanan baru masuk setelah muat pertama */
  useEffect(() => {
    const fresh = d.orders.filter((o) => o.status === 'baru' && !seenRef.current.has(o.id));
    if (primedRef.current && fresh.length > 0) beep();
    d.orders.forEach((o) => {
      if (o.status === 'baru') seenRef.current.add(o.id);
    });
    primedRef.current = true;
  }, [d.orders]);

  const itemsOf = (o: Order) => (station === 'semua' ? o.items : o.items.filter((i) => i.stasiun === station));

  const byStatus = useMemo(() => {
    const map = new Map<OrderStatus, Order[]>();
    for (const col of COLUMNS) {
      map.set(
        col.status,
        d.orders
          .filter((o) => o.status === col.status && itemsOf(o).length > 0)
          .sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at)),
      );
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.orders, station]);

  const needLogin = !!supabase && d.authChecked && !d.sessionUser;
  if (needLogin) return <LoginGate title="Dapur WARASAJI" subtitle="Masuk sebagai tim dapur warung Anda" />;

  if (supabase && d.authChecked && d.sessionUser && !bolehApp(d.peran, 'dapur')) {
    return <RoleGate peran={d.peran} aplikasi="Layar Dapur" />;
  }

  const clock = new Date(d.nowMs).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <div className="dapur-page">
      <header className="dpr-head">
        <div>
          <h1>👨‍🍳 Dapur</h1>
          <p className="dpr-sub">
            {d.warungName} • {supabase ? '🟢 Live' : '🟠 Demo Lokal'}
          </p>
          <nav className="dpr-links">
            <a href={import.meta.env.BASE_URL}>← Semua Aplikasi</a>
            <a href={`${import.meta.env.BASE_URL}kasir`}>🧾 Kasir</a>
            <button
              className="btn-secondary"
              onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)}
            >
              ⛶ Layar Penuh
            </button>
            <button className="btn-secondary" onClick={() => void toggleLayarNyala()}>
              {layarNyala ? '☀️ Layar Terkunci Nyala' : '🌙 Layar Nyala Terus'}
            </button>
            {d.sessionUser && (
              <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>
                Keluar
              </button>
            )}
          </nav>
        </div>
        <div className="clock" aria-label="Jam sekarang">{clock}</div>
      </header>

      {d.notice && <div className="notice-bar">{d.notice}</div>}

      {acaraMendatang.length > 0 && (
        <section className="dpr-acara">
          <h2>📅 Event &amp; Catering Mendatang (7 hari)</h2>
          <div className="dpr-acara-list">
            {acaraMendatang.map((a) => (
              <a key={a.id} className="dpr-acara-card" href={`${import.meta.env.BASE_URL}acara`}>
                <strong>{labelTipe(a.tipe)}</strong>
                <span>{a.nama_acara || a.nama_pelanggan || 'Pesanan acara'}</span>
                <span>
                  📆 {new Date(`${a.tanggal}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
                  {a.jam_kirim ? ` • kirim ${a.jam_kirim}` : a.jam_mulai ? ` • mulai ${a.jam_mulai}` : ''} • {a.jumlah_pax} pax • {labelStatusAcara(a.status)}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      <div className="dpr-station" role="tablist" aria-label="Stasiun">
        {(['semua', 'dapur', 'bar'] as StationFilter[]).map((s) => (
          <button key={s} className={station === s ? 'on' : ''} onClick={() => setStation(s)}>
            {s === 'semua' ? 'Semua Stasiun' : s === 'dapur' ? '🍳 Dapur' : '🧋 Bar / Minuman'}
          </button>
        ))}
      </div>

      {d.loading ? (
        <p className="dpr-empty">Memuat antrean dapur…</p>
      ) : (
        <main className="dpr-cols">
          {COLUMNS.map((col) => {
            const list = byStatus.get(col.status) ?? [];
            return (
              <section key={col.status} className="dpr-col">
                <h2>
                  {col.title} ({list.length})
                </h2>
                {list.length === 0 && <p className="dpr-empty">Tidak ada antrean.</p>}
                {list.map((o) => {
                  const mins = elapsedMinutes(o.created_at, d.nowMs);
                  const timerCls = mins >= 10 ? 'late' : mins >= 5 ? 'warn' : '';
                  return (
                    <article key={o.id} className="dpr-ticket">
                      <div className="top">
                        <span className="kode">{o.kode_antrean}</span>
                        <span className={`timer ${timerCls}`}>{elapsedLabel(o.created_at, d.nowMs)}</span>
                      </div>
                      <p className="dpr-sub">
                        {o.tipe === 'takeaway' ? '🛍️ Bawa Pulang' : o.tipe === 'qr_meja' ? `📱 QR • ${o.no_meja ?? ''}` : `Meja ${o.no_meja ?? '—'}`}
                        {o.nama_pemesan ? ` • ${o.nama_pemesan}` : ''}
                      </p>
                      <ul>
                        {itemsOf(o).map((it, i) => (
                          <li key={i}>
                            <strong>{it.qty}×</strong> {it.nama_snapshot}
                            {it.level_pedas && <span className="dpr-item-pedas">🌶 {it.level_pedas}</span>}
                            {it.catatan && <div className="dpr-item-catatan">🗒 {it.catatan}</div>}
                          </li>
                        ))}
                      </ul>
                      {col.next && col.actionLabel && (
                        <button
                          className={`dpr-act ${col.actClass ?? ''}`}
                          onClick={() => void d.updateStatus(o, col.next as OrderStatus)}
                        >
                          {col.actionLabel}
                        </button>
                      )}
                    </article>
                  );
                })}
              </section>
            );
          })}
        </main>
      )}
    </div>
  );
}
