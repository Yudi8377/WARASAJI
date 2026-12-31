import { useMemo, useState } from 'react';
import { useWarungData } from '../lib/useWarungData';
import { supabase } from '../lib/supabase';
import LoginGate, { RoleGate } from './LoginGate';
import { bolehApp } from '../lib/akses';
import { formatRupiah, type MenuItem, type Order } from '../lib/data';

interface CartLine {
  key: string;
  menu: MenuItem;
  qty: number;
  pedas: string;
  catatan: string;
}

const PEDAS_OPTIONS = ['Tidak pedas', 'Sedang', 'Pedas', 'Extra pedas'];
const PAY_METHODS = [
  { id: 'tunai', label: '💵 Tunai' },
  { id: 'qris', label: '📱 QRIS' },
  { id: 'kasbon', label: '📒 Kasbon' },
  { id: 'transfer', label: '🏦 Transfer' },
];

export default function KasirApp() {
  const d = useWarungData();
  const [activeCat, setActiveCat] = useState<string>('all');
  const [noMeja, setNoMeja] = useState('');
  const [namaPemesan, setNamaPemesan] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedMenu, setSelectedMenu] = useState<MenuItem | null>(null);
  const [optQty, setOptQty] = useState(1);
  const [optPedas, setOptPedas] = useState('Sedang');
  const [optCatatan, setOptCatatan] = useState('');
  const [payOrder, setPayOrder] = useState<Order | null>(null);
  const [payMethod, setPayMethod] = useState('tunai');
  const [tendered, setTendered] = useState('');
  const [busy, setBusy] = useState(false);
  const [bosWa, setBosWa] = useState(() => {
    try { return localStorage.getItem('warasaji_bos_wa') ?? ''; } catch { return ''; }
  });

  const visibleMenus = useMemo(
    () => d.menus.filter((m) => activeCat === 'all' || m.kategori_id === activeCat).slice().sort((a, b) => a.urutan - b.urutan),
    [d.menus, activeCat],
  );
  const cartSubtotal = cart.reduce((s, l) => s + l.menu.harga * l.qty, 0);
  const pendingOrders = useMemo(
    () => d.orders.filter((o) => o.status !== 'selesai' && o.status !== 'batal'),
    [d.orders],
  );
  const tenderedNum = tendered ? Number(tendered) : null;

  const report = useMemo(() => {
    const today = new Date(d.nowMs).toDateString();
    const ordersToday = d.orders.filter((o) => new Date(o.created_at).toDateString() === today);
    const paysToday = d.payments.filter((p) =>
      p.created_at
        ? new Date(p.created_at).toDateString() === today
        : ordersToday.some((o) => o.id === p.order_id),
    );
    const omzet = paysToday.reduce((sum, p) => sum + p.nominal, 0);
    const byMethod = new Map<string, number>();
    paysToday.forEach((p) => byMethod.set(p.metode, (byMethod.get(p.metode) ?? 0) + p.nominal));
    const itemMap = new Map<string, number>();
    ordersToday.forEach((o) =>
      o.items.forEach((it) => itemMap.set(it.nama_snapshot, (itemMap.get(it.nama_snapshot) ?? 0) + it.qty)),
    );
    const topItems = [...itemMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    return {
      omzet,
      count: paysToday.length,
      ordersToday: ordersToday.length,
      breakdown:
        [...byMethod.entries()].map(([m, v]) => `${m}: ${formatRupiah(v)}`).join(' • ') || 'belum ada pembayaran',
      top: topItems[0] ? `${topItems[0][0]} ×${topItems[0][1]}` : '—',
      topItems,
    };
  }, [d.orders, d.payments, d.nowMs]);

  function buildReportText(): string {
    const tgl = new Date(d.nowMs).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return [
      '📊 *LAPORAN TUTUP BUKU WARASAJI*',
      d.warungName,
      tgl,
      `Omzet hari ini: *${formatRupiah(report.omzet)}*`,
      `Transaksi lunas: ${report.count} • Pesanan masuk: ${report.ordersToday}`,
      `Pembayaran: ${report.breakdown}`,
      report.topItems.length
        ? `Terlaris: ${report.topItems.map(([n, q]) => `${n} ×${q}`).join(', ')}`
        : 'Terlaris: —',
      '— dari WARASAJI (Klik di Kasir • Bunyi di Dapur • Omzet Terpantau)',
    ].join('\n');
  }

  function handleSendWa() {
    const digits = bosWa.replace(/\D/g, '');
    const num = digits.startsWith('62') ? digits : digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
    if (!num) return;
    try { localStorage.setItem('warasaji_bos_wa', bosWa); } catch { /* abaikan */ }
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(buildReportText())}`, '_blank');
  }

  function handleCopyReport() {
    navigator.clipboard
      ?.writeText(buildReportText())
      .then(() => d.flash('📋 Laporan disalin — tempel ke WhatsApp.'))
      .catch(() => undefined);
  }

  const needLogin = !!supabase && d.authChecked && !d.sessionUser;
  if (needLogin) return <LoginGate title="Kasir WARASAJI" subtitle="Masuk sebagai kasir warung Anda" />;

  if (supabase && d.authChecked && d.sessionUser && !bolehApp(d.peran, 'kasir')) {
    return <RoleGate peran={d.peran} aplikasi="Kasir" />;
  }

  if (supabase && d.authChecked && d.sessionUser && !d.warungId) {
    return (
      <div className="app auth-wrap">
        <div className="auth-card">
          <h1>Belum Terhubung</h1>
          <p className="auth-tag">Akun Anda belum menjadi anggota warung mana pun. Hubungi super-admin platform untuk ditautkan, atau daftar warung baru.</p>
          <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>Keluar</button>{' '}
          <a className="btn-primary" href={`${import.meta.env.BASE_URL}app`}>Ke Aplikasi Lengkap</a>
        </div>
      </div>
    );
  }

  function openMenu(menu: MenuItem) {
    if (!menu.tersedia) return;
    setSelectedMenu(menu);
    setOptQty(1);
    setOptPedas('Sedang');
    setOptCatatan('');
  }

  function addToCart() {
    if (!selectedMenu) return;
    const key = `${selectedMenu.id}|${optPedas}|${optCatatan.trim()}`;
    setCart((prev) => {
      const found = prev.find((l) => l.key === key);
      if (found) return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + optQty } : l));
      return [...prev, { key, menu: selectedMenu, qty: optQty, pedas: optPedas, catatan: optCatatan.trim() }];
    });
    setSelectedMenu(null);
  }

  async function handleSend() {
    if (cart.length === 0 || busy) return;
    setBusy(true);
    const kode = await d.placeOrder(
      cart.map((l) => ({ menu: l.menu, qty: l.qty, pedas: l.pedas, catatan: l.catatan })),
      { noMeja: noMeja.trim() || undefined, namaPemesan: namaPemesan.trim() || undefined },
    );
    setBusy(false);
    if (kode) {
      setCart([]);
      setNoMeja('');
      setNamaPemesan('');
    }
  }

  async function handleSettle() {
    if (!payOrder || busy) return;
    setBusy(true);
    const ok = await d.settleOrder(payOrder, payMethod, tendered);
    setBusy(false);
    if (ok) {
      setPayOrder(null);
      setTendered('');
    }
  }

  return (
    <div className="app">
      <header className="kas-head">
        <img src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="Logo WARASAJI" />
        <div>
          <h1>🧾 Kasir</h1>
          <p>{d.warungName}</p>
        </div>
        <span className={`mode-badge ${supabase ? 'live' : ''}`}>{supabase ? '🟢 Live' : '🟠 Demo Lokal'}</span>
        <nav className="kas-links">
          <a className="btn-secondary" href={import.meta.env.BASE_URL}>← Semua Aplikasi</a>
          <a className="btn-secondary" href={`${import.meta.env.BASE_URL}dapur`}>👨‍🍳 Dapur</a>
          {d.sessionUser && (
            <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>Keluar</button>
          )}
        </nav>
      </header>

      {d.notice && <div className="notice-bar">{d.notice}</div>}
      {d.loading && <p className="kas-empty">Memuat…</p>}

      <div className="kas-layout">
        <section>
          <nav className="kas-cats" aria-label="Kategori menu">
            <button className={activeCat === 'all' ? 'active' : ''} onClick={() => setActiveCat('all')}>Semua</button>
            {d.categories.map((c) => (
              <button key={c.id} className={activeCat === c.id ? 'active' : ''} onClick={() => setActiveCat(c.id)}>
                {c.nama}
              </button>
            ))}
          </nav>

          <main className="kas-mgrid">
            {visibleMenus.map((m) => (
              <button key={m.id} className={`kas-mcard ${m.tersedia ? '' : 'habis'}`} onClick={() => openMenu(m)} disabled={!m.tersedia}>
                <span className="em">{m.emoji ?? '🍽️'}</span>
                <span className="nm">{m.nama}</span>
                {m.terlaris && <span className="star">⭐ Terlaris</span>}
                {!m.tersedia && <span className="star">HABIS</span>}
                <span className="hr">{formatRupiah(m.harga)}</span>
              </button>
            ))}
            {visibleMenus.length === 0 && <p className="kas-empty">Belum ada menu.</p>}
          </main>
        </section>

        <aside className="kas-panel">
          <h2>Keranjang</h2>
          <label>
            No. meja / tipe
            <input value={noMeja} onChange={(e) => setNoMeja(e.target.value)} placeholder="mis. 3 (kosong = bawa pulang)" />
          </label>
          <label>
            Nama pemesan
            <input value={namaPemesan} onChange={(e) => setNamaPemesan(e.target.value)} placeholder="opsional" />
          </label>

          {cart.length === 0 ? (
            <p className="kas-empty">Keranjang kosong — klik menu untuk menambah.</p>
          ) : (
            <>
              {cart.map((l) => (
                <div key={l.key} className="kas-line">
                  <span className="info">
                    <b>{l.menu.nama}</b>
                    <small>{l.pedas}{l.catatan ? ` • ${l.catatan}` : ''}</small>
                  </span>
                  <span className="mnu-stepper">
                    <button onClick={() => setCart((p) => p.map((x) => (x.key === l.key ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))} aria-label="Kurangi">−</button>
                    <b>{l.qty}</b>
                    <button onClick={() => setCart((p) => p.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)))} aria-label="Tambah">+</button>
                  </span>
                  <span className="sub">{formatRupiah(l.menu.harga * l.qty)}</span>
                  <button className="btn-secondary" onClick={() => setCart((p) => p.filter((x) => x.key !== l.key))} aria-label="Hapus">✕</button>
                </div>
              ))}
              <div className="kas-total">
                <span>Total</span>
                <span>{formatRupiah(cartSubtotal)}</span>
              </div>
              <button className="btn-primary wide" disabled={busy} onClick={() => void handleSend()}>
                {busy ? 'Mengirim…' : '🔔 Kirim ke Dapur'}
              </button>
            </>
          )}
        </aside>

        <section className="kas-orders">
          <h2 className="adm-h2">Pesanan Belum Lunas</h2>
          {pendingOrders.length === 0 ? (
            <p className="kas-empty">Tidak ada pesanan terbuka.</p>
          ) : (
            <div className="kas-order-grid">
              {pendingOrders.map((o) => (
                <article key={o.id} className="kas-order">
                  <h3>{o.kode_antrean} • {formatRupiah(o.total)}</h3>
                  <p className="meta">
                    {o.tipe === 'takeaway' ? 'Bawa Pulang' : o.no_meja ? `Meja ${o.no_meja}` : o.tipe}
                    {o.nama_pemesan ? ` • ${o.nama_pemesan}` : ''} • status: {o.status}
                  </p>
                  <ul>
                    {o.items.map((it, i) => (
                      <li key={i}>{it.qty}× {it.nama_snapshot}{it.level_pedas ? ` (${it.level_pedas})` : ''}</li>
                    ))}
                  </ul>
                  <button
                    className="btn-primary wide"
                    onClick={() => { setPayOrder(o); setPayMethod('tunai'); setTendered(''); }}
                  >
                    💵 Terima Pembayaran
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="kas-panel kas-orders">
          <h2>📊 Tutup Buku Hari Ini</h2>
          <div className="kas-report-stats">
            <div><b>{formatRupiah(report.omzet)}</b><span>Omzet hari ini</span></div>
            <div><b>{report.count}</b><span>Transaksi lunas</span></div>
            <div><b>{report.ordersToday}</b><span>Pesanan masuk</span></div>
            <div><b>{report.top}</b><span>Menu terlaris</span></div>
          </div>
          <p className="kas-report-text">{`Pembayaran: ${report.breakdown}`}</p>
          <label>
            Nomor WhatsApp bos
            <input value={bosWa} onChange={(e) => setBosWa(e.target.value)} placeholder="08xxxxxxxxxx" inputMode="tel" />
          </label>
          <button className="btn-primary wide" disabled={!bosWa.trim()} onClick={handleSendWa}>
            📲 Kirim Laporan via WhatsApp
          </button>
          <button className="btn-secondary wide" style={{ marginTop: 10 }} onClick={handleCopyReport}>
            Salin Laporan
          </button>
        </section>
      </div>

      {selectedMenu && (
        <div className="kas-ovl" role="dialog" aria-modal="true">
          <div className="kas-modal">
            <h2>{selectedMenu.emoji ?? '🍽️'} {selectedMenu.nama}</h2>
            <p>{formatRupiah(selectedMenu.harga)}{selectedMenu.deskripsi ? ` — ${selectedMenu.deskripsi}` : ''}</p>
            <label>Jumlah</label>
            <span className="mnu-stepper">
              <button onClick={() => setOptQty((q) => Math.max(1, q - 1))}>−</button>
              <b>{optQty}</b>
              <button onClick={() => setOptQty((q) => q + 1)}>+</button>
            </span>
            <label>Level pedas</label>
            <div className="kas-opt-row">
              {PEDAS_OPTIONS.map((p) => (
                <button key={p} className={`kas-opt ${optPedas === p ? 'on' : ''}`} onClick={() => setOptPedas(p)}>{p}</button>
              ))}
            </div>
            <label>Catatan</label>
            <input value={optCatatan} onChange={(e) => setOptCatatan(e.target.value)} placeholder="mis. tanpa bawang" />
            <div className="kas-modal-actions">
              <button className="btn-secondary" onClick={() => setSelectedMenu(null)}>Batal</button>
              <button className="btn-primary" onClick={addToCart}>Tambah ke Keranjang • {formatRupiah(selectedMenu.harga * optQty)}</button>
            </div>
          </div>
        </div>
      )}

      {payOrder && (
        <div className="kas-ovl" role="dialog" aria-modal="true">
          <div className="kas-modal">
            <h2>Pembayaran {payOrder.kode_antrean}</h2>
            <p>Total tagihan: <strong>{formatRupiah(payOrder.total)}</strong></p>
            <label>Metode</label>
            <div className="kas-opt-row">
              {PAY_METHODS.map((m) => (
                <button key={m.id} className={`kas-opt ${payMethod === m.id ? 'on' : ''}`} onClick={() => setPayMethod(m.id)}>{m.label}</button>
              ))}
            </div>
            {payMethod === 'tunai' && (
              <>
                <label>Uang dibayar (Rp)</label>
                <input type="number" min={0} value={tendered} onChange={(e) => setTendered(e.target.value)} placeholder="mis. 50000" />
                {tenderedNum !== null && tenderedNum >= payOrder.total && (
                  <p>Kembalian: <strong>{formatRupiah(tenderedNum - payOrder.total)}</strong></p>
                )}
                {tenderedNum !== null && tenderedNum < payOrder.total && (
                  <p>Kurang {formatRupiah(payOrder.total - tenderedNum)}</p>
                )}
              </>
            )}
            {payMethod === 'kasbon' && <p className="kas-empty">Pesanan dicatat sebagai kasbon pelanggan.</p>}
            <div className="kas-modal-actions">
              <button className="btn-secondary" onClick={() => setPayOrder(null)}>Batal</button>
              <button className="btn-primary" disabled={busy} onClick={() => void handleSettle()}>
                {busy ? 'Memproses…' : '✅ Lunas & Selesai'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
