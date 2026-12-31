import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, resolveWarungId } from './lib/supabase';
import {
  elapsedLabel,
  elapsedMinutes,
  formatRupiah,
  loadLocal,
  nextQueueCode,
  onLocalChange,
  saveLocal,
  type Category,
  type LocalState,
  type MenuItem,
  type Order,
  type OrderItem,
  type OrderStatus,
  type Payment,
  type Role,
} from './lib/data';

interface CartLine {
  key: string;
  menu: MenuItem;
  qty: number;
  pedas: string;
  catatan: string;
}

const PEDAS_OPTIONS = ['Tidak pedas', 'Sedang', 'Pedas', 'Extra pedas'];
const PAY_METHODS = ['tunai', 'qris', 'kasbon', 'transfer'] as const;

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const menuEmoji = (m: MenuItem) => m.emoji ?? '🍽️';

export default function App() {
  const [role, setRole] = useState<Role>('kasir');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [warungId, setWarungId] = useState<string | null>(null);

  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [activeCat, setActiveCat] = useState<string>('all');
  const [noMeja, setNoMeja] = useState('');
  const [namaPemesan, setNamaPemesan] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);

  const [selectedMenu, setSelectedMenu] = useState<MenuItem | null>(null);
  const [optQty, setOptQty] = useState(1);
  const [optPedas, setOptPedas] = useState('Sedang');
  const [optCatatan, setOptCatatan] = useState('');

  const [payOrder, setPayOrder] = useState<Order | null>(null);
  const [payMethod, setPayMethod] = useState<string>('tunai');
  const [tendered, setTendered] = useState('');

  const [newMenu, setNewMenu] = useState({ nama: '', harga: '', kategori_id: '', emoji: '🍽️' });

  const [nowMs, setNowMs] = useState(Date.now());
  const roleRef = useRef<Role>('kasir');
  const seenOrderIds = useRef<Set<string>>(new Set());
  const firstLoadDone = useRef(false);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  /* ----------------------------- helpers ----------------------------- */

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

  function detectNewOrders(list: Order[]) {
    const fresh = list.filter((o) => !seenOrderIds.current.has(o.id));
    if (firstLoadDone.current && roleRef.current === 'dapur' && fresh.length > 0) beep();
    list.forEach((o) => seenOrderIds.current.add(o.id));
    firstLoadDone.current = true;
  }

  function applyLocal(state: LocalState) {
    setMenus(state.menus);
    setCategories(state.categories);
    setOrders(state.orders);
    setPayments(state.payments);
    detectNewOrders(state.orders);
  }

  function commitLocal(mutator: (st: LocalState) => LocalState) {
    const next = mutator(loadLocal());
    saveLocal(next);
    applyLocal(next);
  }

  async function loadSupabase(wId: string) {
    if (!supabase) return;
    const [menuRes, catRes, orderRes, payRes] = await Promise.all([
      supabase.from('menus').select('*').eq('warung_id', wId).order('urutan'),
      supabase.from('categories').select('*').eq('warung_id', wId).order('urutan'),
      supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('warung_id', wId)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(200),
    ]);

    if (menuRes.error || orderRes.error) {
      setNotice(`Gagal memuat data Supabase: ${menuRes.error?.message ?? orderRes.error?.message ?? ''}`);
      return;
    }
    setMenus((menuRes.data ?? []) as MenuItem[]);
    setCategories((catRes.data ?? []) as Category[]);
    const mapped: Order[] = ((orderRes.data ?? []) as unknown as Array<Order & { order_items?: OrderItem[] }>).map(
      (r) => ({ ...r, items: r.order_items ?? [] }),
    );
    setOrders(mapped);
    setPayments((payRes.data ?? []) as Payment[]);
    detectNewOrders(mapped);
  }

  /* ----------------------------- init ----------------------------- */

  useEffect(() => {
    let alive = true;
    let unsubscribeLocal: (() => void) | undefined;
    let channel: ReturnType<NonNullable<typeof supabase>['channel']> | undefined;

    (async () => {
      if (supabase) {
        const wId = await resolveWarungId();
        if (!alive) return;
        if (wId) {
          setWarungId(wId);
          await loadSupabase(wId);
          channel = supabase
            .channel('warasaji-live')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `warung_id=eq.${wId}` }, () => void loadSupabase(wId))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, () => void loadSupabase(wId))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'menus', filter: `warung_id=eq.${wId}` }, () => void loadSupabase(wId))
            .subscribe();
        } else {
          setNotice(
            'Supabase terhubung, tetapi belum ada data warung. Jalankan supabase/migrations/0001_init_warasaji.sql lalu supabase/seed-contoh.sql di SQL Editor proyek Anda.',
          );
          applyLocal(loadLocal());
        }
      } else {
        applyLocal(loadLocal());
        unsubscribeLocal = onLocalChange(() => applyLocal(loadLocal()));
      }
      if (alive) setLoading(false);
    })();

    return () => {
      alive = false;
      unsubscribeLocal?.();
      if (supabase && channel) void supabase.removeChannel(channel);
    };
    // loadSupabase sengaja dijalankan sekali saat mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ----------------------------- derivasi ----------------------------- */

  const categoryById = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const filteredMenus = useMemo(
    () =>
      menus
        .filter((m) => activeCat === 'all' || m.kategori_id === activeCat)
        .slice()
        .sort((a, b) => a.urutan - b.urutan),
    [menus, activeCat],
  );

  const cartSubtotal = cart.reduce((sum, l) => sum + l.menu.harga * l.qty, 0);

  const kitchenOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'baru' || o.status === 'dimasak')
        .slice()
        .sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at)),
    [orders],
  );

  const readyOrders = useMemo(() => orders.filter((o) => o.status === 'siap'), [orders]);

  const doneOrders = useMemo(() => orders.filter((o) => o.status === 'selesai'), [orders]);
  const omzet = doneOrders.reduce((s, o) => s + o.total, 0);

  const bestSellers = useMemo(() => {
    const map = new Map<string, number>();
    orders
      .filter((o) => o.status !== 'batal')
      .forEach((o) => o.items.forEach((i) => map.set(i.nama_snapshot, (map.get(i.nama_snapshot) ?? 0) + i.qty)));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [orders]);

  /* ----------------------------- aksi ----------------------------- */

  function openMenu(menu: MenuItem) {
    setSelectedMenu(menu);
    setOptQty(1);
    setOptPedas('Sedang');
    setOptCatatan('');
  }

  function addToCart() {
    if (!selectedMenu) return;
    const isBar = categoryById.get(selectedMenu.kategori_id ?? '')?.stasiun === 'bar';
    const pedas = isBar ? '' : optPedas;
    const key = `${selectedMenu.id}|${pedas}|${optCatatan.trim().toLowerCase()}`;
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + optQty } : l));
      }
      return [...prev, { key, menu: selectedMenu, qty: optQty, pedas, catatan: optCatatan.trim() }];
    });
    setSelectedMenu(null);
  }

  async function sendToKitchen() {
    if (cart.length === 0) return;
    const items: OrderItem[] = cart.map((l) => ({
      menu_id: supabase ? l.menu.id : l.menu.id,
      nama_snapshot: l.menu.nama,
      harga_snapshot: l.menu.harga,
      qty: l.qty,
      level_pedas: l.pedas || null,
      catatan: l.catatan || null,
      stasiun: categoryById.get(l.menu.kategori_id ?? '')?.stasiun ?? 'dapur',
    }));
    const kode = nextQueueCode();

    if (supabase && warungId) {
      const { data, error } = await supabase
        .from('orders')
        .insert({
          warung_id: warungId,
          kode_antrean: kode,
          tipe: noMeja.trim() ? 'dine_in' : 'takeaway',
          no_meja: noMeja.trim() || null,
          nama_pemesan: namaPemesan.trim() || null,
          status: 'baru',
          subtotal: cartSubtotal,
          diskon: 0,
          total: cartSubtotal,
          kasir_nama: 'Kasir',
        })
        .select('id')
        .single();
      if (error || !data) {
        setNotice(`Gagal mengirim ke dapur: ${error?.message ?? ''}`);
        return;
      }
      const itemRows = items.map((i) => ({ ...i, order_id: data.id }));
      const { error: itemErr } = await supabase.from('order_items').insert(itemRows);
      if (itemErr) {
        setNotice(`Pesanan tersimpan tetapi item gagal: ${itemErr.message}`);
        return;
      }
      await loadSupabase(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        orders: [
          ...st.orders,
          {
            id: uid(),
            kode_antrean: kode,
            tipe: noMeja.trim() ? 'dine_in' : 'takeaway',
            no_meja: noMeja.trim() || null,
            nama_pemesan: namaPemesan.trim() || null,
            status: 'baru' as OrderStatus,
            subtotal: cartSubtotal,
            diskon: 0,
            total: cartSubtotal,
            metode_bayar: null,
            kasir_nama: 'Kasir',
            created_at: new Date().toISOString(),
            items,
          },
        ],
      }));
    }
    setCart([]);
    setNotice(`🔔 Pesanan ${kode} terkirim ke dapur.`);
    window.setTimeout(() => setNotice(null), 4000);
  }

  async function updateStatus(order: Order, status: OrderStatus) {
    if (supabase && warungId) {
      await supabase
        .from('orders')
        .update({ status, selesai_pada: status === 'selesai' ? new Date().toISOString() : null })
        .eq('id', order.id);
      await loadSupabase(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        orders: st.orders.map((o) => (o.id === order.id ? { ...o, status } : o)),
      }));
    }
  }

  async function settleOrder() {
    if (!payOrder) return;
    const cash = tendered ? Number(tendered) : null;
    const kembalian = payMethod === 'tunai' && cash !== null ? cash - payOrder.total : null;

    if (supabase && warungId) {
      await supabase.from('payments').insert({
        order_id: payOrder.id,
        metode: payMethod,
        nominal: payOrder.total,
        uang_dibayar: cash,
        kembalian,
      });
      await supabase
        .from('orders')
        .update({ status: 'selesai', metode_bayar: payMethod, selesai_pada: new Date().toISOString() })
        .eq('id', payOrder.id);
      await loadSupabase(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        orders: st.orders.map((o) =>
          o.id === payOrder.id ? { ...o, status: 'selesai' as OrderStatus, metode_bayar: payMethod } : o,
        ),
        payments: [
          ...st.payments,
          { id: uid(), order_id: payOrder.id, metode: payMethod, nominal: payOrder.total, uang_dibayar: cash, kembalian },
        ],
      }));
    }
    setNotice(`✅ Pesanan ${payOrder.kode_antrean} lunas (${payMethod}).`);
    setPayOrder(null);
    setTendered('');
  }

  async function toggleMenu(menu: MenuItem) {
    if (supabase && warungId) {
      await supabase.from('menus').update({ tersedia: !menu.tersedia }).eq('id', menu.id);
      await loadSupabase(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        menus: st.menus.map((m) => (m.id === menu.id ? { ...m, tersedia: !m.tersedia } : m)),
      }));
    }
  }

  async function addMenu(e: React.FormEvent) {
    e.preventDefault();
    const harga = Number(newMenu.harga);
    if (!newMenu.nama.trim() || !Number.isFinite(harga) || harga <= 0) return;
    const kategoriId = newMenu.kategori_id || categories[0]?.id || null;

    if (supabase && warungId) {
      const { error } = await supabase.from('menus').insert({
        warung_id: warungId,
        kategori_id: kategoriId,
        nama: newMenu.nama.trim(),
        harga,
        emoji: newMenu.emoji || '🍽️',
        tersedia: true,
        urutan: menus.length + 1,
      });
      if (error) {
        setNotice(`Gagal menambah menu: ${error.message}`);
        return;
      }
      await loadSupabase(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        menus: [
          ...st.menus,
          {
            id: uid(),
            kategori_id: kategoriId,
            nama: newMenu.nama.trim(),
            deskripsi: null,
            harga,
            harga_modal: 0,
            foto_url: null,
            emoji: newMenu.emoji || '🍽️',
            tersedia: true,
            terlaris: false,
            estimasi_menit: null,
            urutan: st.menus.length + 1,
          },
        ],
      }));
    }
    setNewMenu({ nama: '', harga: '', kategori_id: '', emoji: '🍽️' });
    setNotice('Menu baru ditambahkan.');
  }

  const tenderedNum = tendered ? Number(tendered) : null;
  const changeDue = tenderedNum !== null && !Number.isNaN(tenderedNum) ? tenderedNum - (payOrder?.total ?? 0) : null;

  const orderLabel = (o: Order) =>
    o.no_meja ? `Meja ${o.no_meja}` : o.nama_pemesan ? o.nama_pemesan : 'Takeaway';

  /* ----------------------------- render ----------------------------- */

  return (
    <div className="app">
      <header className="topbar">
        <img className="brand-emblem" src="/brand/warasaji-emblem-transparent.png" alt="Logo WARASAJI" />
        <div className="brand-text">
          <h1>WARASAJI</h1>
          <p>Klik di Kasir • Bunyi di Dapur • Omzet Terpantau</p>
        </div>
        <span className={`mode-badge ${supabase ? 'live' : ''}`}>
          {supabase ? (warungId ? '🟢 Supabase Live' : '🟡 Supabase belum disiapkan') : '🟠 Mode Demo Lokal'}
        </span>
      </header>

      <nav className="role-tabs" aria-label="Pilih peran">
        <button className={role === 'kasir' ? 'active' : ''} onClick={() => setRole('kasir')}>📖 Kasir</button>
        <button className={role === 'dapur' ? 'active' : ''} onClick={() => setRole('dapur')}>
          👨‍🍳 Dapur {kitchenOrders.length > 0 && <span className="count">{kitchenOrders.length}</span>}
        </button>
        <button className={role === 'owner' ? 'active' : ''} onClick={() => setRole('owner')}>📊 Owner</button>
      </nav>

      {notice && <div className="notice">{notice}</div>}
      {loading && <div className="loading">Menyiapkan WARASAJI…</div>}

      {!loading && role === 'kasir' && (
        <main className="kasir-layout">
          <section className="kasir-main">
            <div className="order-meta">
              <label>
                No. Meja / Takeaway
                <input value={noMeja} onChange={(e) => setNoMeja(e.target.value)} placeholder="mis. 3" inputMode="numeric" />
              </label>
              <label>
                Nama pemesan (opsional)
                <input value={namaPemesan} onChange={(e) => setNamaPemesan(e.target.value)} placeholder="mis. Budi" />
              </label>
            </div>

            <div className="chips">
              <button className={activeCat === 'all' ? 'chip active' : 'chip'} onClick={() => setActiveCat('all')}>Semua</button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  className={activeCat === c.id ? 'chip active' : 'chip'}
                  onClick={() => setActiveCat(c.id)}
                >
                  {c.nama}
                </button>
              ))}
            </div>

            <div className="menu-grid">
              {filteredMenus.map((menu) => (
                <button
                  key={menu.id}
                  className={`menu-card ${menu.tersedia ? '' : 'habis'}`}
                  disabled={!menu.tersedia}
                  onClick={() => openMenu(menu)}
                >
                  {menu.foto_url ? (
                    <img className="menu-photo" src={menu.foto_url} alt={menu.nama} />
                  ) : (
                    <div className="menu-emoji">{menuEmoji(menu)}</div>
                  )}
                  <div className="menu-name">{menu.nama}</div>
                  {menu.deskripsi && <div className="menu-desc">{menu.deskripsi}</div>}
                  <div className="menu-foot">
                    <span className="menu-price">{formatRupiah(menu.harga)}</span>
                    {menu.terlaris && <span className="badge-best">⭐ Terlaris</span>}
                  </div>
                  {!menu.tersedia && <span className="habis-overlay">HABIS</span>}
                </button>
              ))}
              {filteredMenus.length === 0 && <p className="empty">Belum ada menu pada kategori ini.</p>}
            </div>

            {readyOrders.length > 0 && (
              <section className="panel ready-panel">
                <h2>🔔 Pesanan Siap Diambil ({readyOrders.length})</h2>
                {readyOrders.map((o) => (
                  <div key={o.id} className="ready-row">
                    <span>
                      <strong>{o.kode_antrean}</strong> — {orderLabel(o)} • {formatRupiah(o.total)}
                    </span>
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setPayOrder(o);
                        setPayMethod('tunai');
                        setTendered('');
                      }}
                    >
                      Bayar &amp; Selesai
                    </button>
                  </div>
                ))}
              </section>
            )}
          </section>

          <aside className="cart-panel">
            <h2>Pesanan — {noMeja.trim() ? `Meja ${noMeja.trim()}` : 'Takeaway'}</h2>
            {cart.length === 0 && <p className="empty">Klik menu untuk menambahkan ke pesanan.</p>}
            <ul className="cart-list">
              {cart.map((l) => (
                <li key={l.key}>
                  <div>
                    <strong>{l.menu.nama}</strong>
                    {(l.pedas || l.catatan) && (
                      <small>{[l.pedas, l.catatan].filter(Boolean).join(' • ')}</small>
                    )}
                  </div>
                  <div className="qty-box">
                    <button
                      onClick={() =>
                        setCart((prev) =>
                          prev
                            .map((x) => (x.key === l.key ? { ...x, qty: x.qty - 1 } : x))
                            .filter((x) => x.qty > 0),
                        )
                      }
                    >
                      −
                    </button>
                    <span>{l.qty}</span>
                    <button onClick={() => setCart((prev) => prev.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)))}>
                      +
                    </button>
                  </div>
                  <span className="cart-line-total">{formatRupiah(l.menu.harga * l.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="cart-total">
              <span>Subtotal</span>
              <strong>{formatRupiah(cartSubtotal)}</strong>
            </div>
            <button className="btn-send" disabled={cart.length === 0} onClick={() => void sendToKitchen()}>
              🔔 Kirim ke Dapur
            </button>
            <small className="cart-note">
              {supabase ? 'Pesanan masuk ke Supabase & tampil langsung di layar dapur.' : 'Mode demo: data tersimpan lokal & tersinkron antar-tab browser.'}
            </small>
          </aside>
        </main>
      )}

      {!loading && role === 'dapur' && (
        <main className="dapur-view">
          <div className="dapur-stats">
            <span>🆕 Baru: <strong>{orders.filter((o) => o.status === 'baru').length}</strong></span>
            <span>🍳 Dimasak: <strong>{orders.filter((o) => o.status === 'dimasak').length}</strong></span>
            <span>✅ Siap: <strong>{readyOrders.length}</strong></span>
          </div>

          {kitchenOrders.length === 0 && (
            <div className="panel empty-big">Belum ada pesanan masuk. Pesanan dari kasir akan muncul di sini.</div>
          )}

          <div className="kitchen-grid">
            {kitchenOrders.map((o) => {
              const mins = elapsedMinutes(o.created_at, nowMs);
              const tone = mins < 5 ? 'ok' : mins < 10 ? 'warn' : 'late';
              return (
                <article key={o.id} className={`ticket ${tone}`}>
                  <header>
                    <div>
                      <div className="ticket-code">{o.kode_antrean}</div>
                      <div className="ticket-label">{orderLabel(o)}</div>
                    </div>
                    <span className={`timer ${tone}`}>⏱ {elapsedLabel(o.created_at, nowMs)}</span>
                  </header>
                  <ul>
                    {o.items.map((i, idx) => (
                      <li key={idx}>
                        <strong>{i.qty}× {i.nama_snapshot}</strong>
                        {i.level_pedas && <span className="tag pedas">🌶 {i.level_pedas}</span>}
                        {i.stasiun === 'bar' && <span className="tag bar">Minuman</span>}
                        {i.catatan && <span className="note">“{i.catatan}”</span>}
                      </li>
                    ))}
                  </ul>
                  {o.status === 'baru' && (
                    <button className="btn-primary wide" onClick={() => void updateStatus(o, 'dimasak')}>
                      ▶ Mulai Dimasak
                    </button>
                  )}
                  {o.status === 'dimasak' && (
                    <button className="btn-primary wide" onClick={() => void updateStatus(o, 'siap')}>
                      ✅ Tandai Siap
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {readyOrders.length > 0 && (
            <section className="panel">
              <h2>✅ Siap Diambil</h2>
              {readyOrders.map((o) => (
                <p key={o.id} className="ready-line">
                  <strong>{o.kode_antrean}</strong> — {orderLabel(o)}
                </p>
              ))}
            </section>
          )}
        </main>
      )}

      {!loading && role === 'owner' && (
        <main className="owner-view">
          <div className="stat-grid">
            <div className="stat-card">
              <span>Omzet (lunas)</span>
              <strong>{formatRupiah(omzet)}</strong>
            </div>
            <div className="stat-card">
              <span>Transaksi selesai</span>
              <strong>{doneOrders.length}</strong>
            </div>
            <div className="stat-card">
              <span>Pesanan aktif</span>
              <strong>{kitchenOrders.length + readyOrders.length}</strong>
            </div>
            <div className="stat-card">
              <span>Menu tersedia</span>
              <strong>{menus.filter((m) => m.tersedia).length}/{menus.length}</strong>
            </div>
          </div>

          <div className="owner-cols">
            <section className="panel">
              <h2>🏆 Menu Terlaris</h2>
              {bestSellers.length === 0 && <p className="empty">Belum ada penjualan.</p>}
              {bestSellers.map(([nama, qty]) => (
                <div key={nama} className="best-row">
                  <span>{nama}</span>
                  <div className="best-bar">
                    <div style={{ width: `${Math.round((qty / (bestSellers[0]?.[1] ?? 1)) * 100)}%` }} />
                  </div>
                  <strong>{qty}×</strong>
                </div>
              ))}
            </section>

            <section className="panel">
              <h2>💳 Pembayaran Terakhir</h2>
              {payments.length === 0 && <p className="empty">Belum ada pembayaran.</p>}
              {payments.slice(0, 6).map((p, idx) => {
                const ord = orders.find((o) => o.id === p.order_id);
                return (
                  <p key={p.id ?? idx} className="ready-line">
                    <strong>{ord?.kode_antrean ?? '—'}</strong> • {p.metode} • {formatRupiah(p.nominal)}
                    {p.kembalian !== null && p.kembalian > 0 ? ` • kembali ${formatRupiah(p.kembalian)}` : ''}
                  </p>
                );
              })}
            </section>
          </div>

          <section className="panel">
            <h2>🍽️ Manajemen Menu</h2>
            <form className="add-menu-form" onSubmit={(e) => void addMenu(e)}>
              <input
                value={newMenu.nama}
                onChange={(e) => setNewMenu({ ...newMenu, nama: e.target.value })}
                placeholder="Nama menu baru"
                required
              />
              <input
                value={newMenu.harga}
                onChange={(e) => setNewMenu({ ...newMenu, harga: e.target.value })}
                placeholder="Harga (Rp)"
                inputMode="numeric"
                required
              />
              <select value={newMenu.kategori_id} onChange={(e) => setNewMenu({ ...newMenu, kategori_id: e.target.value })}>
                <option value="">Kategori…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.nama}</option>
                ))}
              </select>
              <input
                value={newMenu.emoji}
                onChange={(e) => setNewMenu({ ...newMenu, emoji: e.target.value })}
                placeholder="Emoji"
                className="emoji-input"
                maxLength={4}
              />
              <button className="btn-primary" type="submit">+ Tambah Menu</button>
            </form>

            <ul className="manage-list">
              {menus.map((m) => (
                <li key={m.id}>
                  <span className="manage-emoji">{menuEmoji(m)}</span>
                  <span className="manage-name">
                    <strong>{m.nama}</strong>
                    <small>{formatRupiah(m.harga)} • {categoryById.get(m.kategori_id ?? '')?.nama ?? '—'}</small>
                  </span>
                  <button
                    className={`toggle ${m.tersedia ? 'on' : 'off'}`}
                    onClick={() => void toggleMenu(m)}
                  >
                    {m.tersedia ? '● Tersedia' : '○ Habis'}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h2>🧾 Riwayat Pesanan</h2>
            {orders.length === 0 && <p className="empty">Belum ada pesanan.</p>}
            <ul className="history-list">
              {orders.slice(0, 20).map((o) => (
                <li key={o.id}>
                  <span>
                    <strong>{o.kode_antrean}</strong> — {orderLabel(o)} • {o.items.reduce((s, i) => s + i.qty, 0)} item
                  </span>
                  <span>{formatRupiah(o.total)}</span>
                  <span className={`status-chip ${o.status}`}>{o.status}</span>
                </li>
              ))}
            </ul>
          </section>
        </main>
      )}

      {/* Modal pilihan menu */}
      {selectedMenu && (
        <div className="modal-backdrop" onClick={() => setSelectedMenu(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-emoji">{menuEmoji(selectedMenu)}</div>
            <h3>{selectedMenu.nama}</h3>
            <p className="modal-price">{formatRupiah(selectedMenu.harga)}</p>

            <div className="qty-row">
              <span>Jumlah</span>
              <div className="qty-box big">
                <button onClick={() => setOptQty((q) => Math.max(1, q - 1))}>−</button>
                <strong>{optQty}</strong>
                <button onClick={() => setOptQty((q) => q + 1)}>+</button>
              </div>
            </div>

            {categoryById.get(selectedMenu.kategori_id ?? '')?.stasiun !== 'bar' && (
              <div className="option-group">
                <span>Level pedas</span>
                <div className="chips">
                  {PEDAS_OPTIONS.map((p) => (
                    <button key={p} className={optPedas === p ? 'chip active' : 'chip'} onClick={() => setOptPedas(p)}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="modal-label">
              Catatan untuk dapur
              <input
                value={optCatatan}
                onChange={(e) => setOptCatatan(e.target.value)}
                placeholder="mis. nasi setengah, tanpa bawang…"
              />
            </label>

            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setSelectedMenu(null)}>Batal</button>
              <button className="btn-primary" onClick={addToCart}>
                + Tambah • {formatRupiah(selectedMenu.harga * optQty)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal pembayaran */}
      {payOrder && (
        <div className="modal-backdrop" onClick={() => setPayOrder(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>💳 Bayar Pesanan {payOrder.kode_antrean}</h3>
            <p className="modal-price">{formatRupiah(payOrder.total)}</p>
            <div className="option-group">
              <span>Metode</span>
              <div className="chips">
                {PAY_METHODS.map((m) => (
                  <button key={m} className={payMethod === m ? 'chip active' : 'chip'} onClick={() => setPayMethod(m)}>
                    {m === 'tunai' ? '💵 Tunai' : m === 'qris' ? '📱 QRIS' : m === 'kasbon' ? '📒 Kasbon' : '🏦 Transfer'}
                  </button>
                ))}
              </div>
            </div>
            {payMethod === 'tunai' && (
              <>
                <label className="modal-label">
                  Uang dibayar (Rp)
                  <input
                    value={tendered}
                    onChange={(e) => setTendered(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="mis. 50000"
                    inputMode="numeric"
                  />
                </label>
                {changeDue !== null && (
                  <p className={changeDue < 0 ? 'change bad' : 'change good'}>
                    Kembalian: <strong>{formatRupiah(changeDue)}</strong>
                    {changeDue < 0 && ' — uang kurang!'}
                  </p>
                )}
              </>
            )}
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setPayOrder(null)}>Batal</button>
              <button
                className="btn-primary"
                disabled={payMethod === 'tunai' && (changeDue === null || changeDue < 0)}
                onClick={() => void settleOrder()}
              >
                Konfirmasi Lunas
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="footer">
        WARASAJI — Kasir • Dapur • Owner dalam satu sistem. Blueprint: <code>docs/Blueprint-Aplikasi-Warung.md</code>
      </footer>
    </div>
  );
}
