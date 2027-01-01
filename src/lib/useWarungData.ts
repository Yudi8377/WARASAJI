import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, resolveUserContext } from './supabase';
import { catatKeuanganLocal } from './acara';
import {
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
  type Plan,
  type Subscription,
  type TenantWarung,
} from './data';

export interface CartLineInput {
  menu: MenuItem;
  qty: number;
  pedas?: string;
  catatan?: string;
}

export const DEMO_PLANS: Plan[] = [
  { id: 'plan-starter', nama: 'Starter', deskripsi: 'Menu QR, kasir, dapur bersuara, laporan bos & kasbon pelanggan — untuk 1 warung.', harga_bulan: 49000, harga_tahun: 490000, max_perangkat: 2, fitur: { kasir: true, dapur: true, bos: true, qr_meja: true, laporan_wa: true, kasbon: true, inventori: false, stok_hpp: false, sdm_payroll: false, crm: false, erp_pembelian: false, multi_cabang: false, konsolidasi: false, transfer_stok: false, maks_tim: 3, prioritas_support: false }, urutan: 1 },
  { id: 'plan-pro', nama: 'Pro', deskripsi: 'Semua Starter + inventori & HPP/resep, SDM & gaji, CRM pelanggan, pembelian & hutang supplier.', harga_bulan: 99000, harga_tahun: 990000, max_perangkat: 10, fitur: { kasir: true, dapur: true, bos: true, qr_meja: true, laporan_wa: true, kasbon: true, inventori: true, stok_hpp: true, sdm_payroll: true, crm: true, erp_pembelian: true, multi_cabang: false, konsolidasi: false, transfer_stok: false, maks_tim: 15, prioritas_support: false }, urutan: 2 },
  { id: 'plan-cabang', nama: 'Cabang', deskripsi: 'Semua Pro + banyak cabang, laporan konsolidasi, transfer stok antar-cabang, support prioritas.', harga_bulan: 249000, harga_tahun: 2490000, max_perangkat: null, fitur: { kasir: true, dapur: true, bos: true, qr_meja: true, laporan_wa: true, kasbon: true, inventori: true, stok_hpp: true, sdm_payroll: true, crm: true, erp_pembelian: true, multi_cabang: true, konsolidasi: true, transfer_stok: true, maks_tim: 9999, prioritas_support: true }, urutan: 3 },
];

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Hook data bersama untuk semua aplikasi WARASAJI (Menu, Kasir, Dapur, Admin).
 * - Mode Supabase: konteks tenant dari profil login; bila belum login
 *   (halaman publik Menu) memakai warung dari ?warung=slug / env / warung aktif pertama.
 * - Mode Demo Lokal: localStorage + BroadcastChannel (tanpa Supabase).
 */

/** Antrean pesanan pelanggan saat offline (dikirim ulang otomatis saat online). */
const OFFLINE_KEY = 'warasaji_antrean_offline';
interface AntreanOffline {
  p_warung_id: string;
  p_no_meja: string | null;
  p_nama_pemesan: string | null;
  p_tipe: string;
  p_catatan: string | null;
  p_items: unknown[];
  ts: number;
}
function bacaAntrean(): AntreanOffline[] {
  try {
    const raw = JSON.parse(localStorage.getItem(OFFLINE_KEY) ?? '[]') as AntreanOffline[];
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function tulisAntrean(a: AntreanOffline[]) {
  try { localStorage.setItem(OFFLINE_KEY, JSON.stringify(a)); } catch { /* abaikan */ }
}

export function useWarungData() {
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [warungId, setWarungId] = useState<string | null>(null);
  const [warungName, setWarungName] = useState('Warung Contoh — WARASAJI Demo');
  const [warungSlug, setWarungSlug] = useState<string | null>(null);
  const [warungAlamat, setWarungAlamat] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [plans, setPlans] = useState<Plan[]>(DEMO_PLANS);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  // Pratinjau paket (simulator jenjang) — hanya memengaruhi tampilan fitur.
  const [paketPreview, setPaketPreviewState] = useState<string | null>(() => {
    try { return localStorage.getItem('warasaji_paket_preview'); } catch { return null; }
  });
  const setPaketPreview = useCallback((id: string | null) => {
    setPaketPreviewState(id);
    try {
      if (id) localStorage.setItem('warasaji_paket_preview', id);
      else localStorage.removeItem('warasaji_paket_preview');
    } catch { /* abaikan */ }
  }, []);
  const [tenants, setTenants] = useState<TenantWarung[]>([]);
  const [sessionUser, setSessionUser] = useState<User | null>(null);
  const [peran, setPeran] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());

  const [antreanOffline, setAntreanOffline] = useState<number>(() => bacaAntrean().length);
  const warungIdRef = useRef<string | null>(null);


  const flashTimer = useRef<number | undefined>(undefined);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setNotice(null), 4500);
  }, []);

  const flushAntrean = useCallback(async () => {
    if (!supabase) return;
    const sisa: AntreanOffline[] = [];
    let terkirim = 0;
    for (const item of bacaAntrean()) {
      const { p_warung_id, p_no_meja, p_nama_pemesan, p_tipe, p_catatan, p_items } = item;
      const { error } = await supabase.rpc('place_public_order', {
        p_warung_id, p_no_meja, p_nama_pemesan, p_tipe, p_catatan, p_items,
      });
      if (error) sisa.push(item);
      else terkirim += 1;
    }
    tulisAntrean(sisa);
    setAntreanOffline(sisa.length);
    if (terkirim > 0) flash(`📤 ${terkirim} pesanan offline berhasil terkirim ke dapur.`);
  }, [flash]);

  useEffect(() => {
    const onOnline = () => void flushAntrean();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushAntrean]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const applyLocal = useCallback((state: LocalState) => {
    setMenus(state.menus);
    setCategories(state.categories);
    setOrders(state.orders);
    setPayments(state.payments);
  }, []);

  const commitLocal = useCallback(
    (mutator: (st: LocalState) => LocalState) => {
      const next = mutator(loadLocal());
      saveLocal(next);
      applyLocal(next);
    },
    [applyLocal],
  );

  const loadAll = useCallback(
    async (wId: string) => {
      if (!supabase) return;
      const [menuRes, catRes, orderRes, payRes, planRes, subRes, warungRes] = await Promise.all([
        supabase.from('menus').select('*').eq('warung_id', wId).order('urutan'),
        supabase.from('categories').select('*').eq('warung_id', wId).order('urutan'),
        supabase
          .from('orders')
          .select('*, order_items(*)')
          .eq('warung_id', wId)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('plans').select('*').order('urutan'),
        supabase.from('subscriptions').select('*').order('created_at', { ascending: false }),
        supabase.from('warungs').select('id, nama, slug, is_active, alamat').order('created_at'),
      ]);

      if (menuRes.error) {
        flash(`Gagal memuat menu: ${menuRes.error.message}`);
        return;
      }
      setMenus((menuRes.data ?? []) as MenuItem[]);
      if (!catRes.error) setCategories((catRes.data ?? []) as Category[]);
      if (!orderRes.error) {
        const mapped: Order[] = ((orderRes.data ?? []) as unknown as Array<Order & { order_items?: OrderItem[] }>).map(
          (r) => ({ ...r, items: r.order_items ?? [] }),
        );
        setOrders(mapped);
      }
      if (!payRes.error) setPayments((payRes.data ?? []) as Payment[]);
      if (!planRes.error && planRes.data && planRes.data.length > 0) setPlans(planRes.data as Plan[]);
      if (!subRes.error) setSubscriptions((subRes.data ?? []) as Subscription[]);
      if (!warungRes.error && warungRes.data) {
        const list = warungRes.data as TenantWarung[];
        setTenants(list);
        const mine = list.find((w) => w.id === wId);
        if (mine) {
          setWarungName(mine.nama);
          setWarungSlug(mine.slug);
          setWarungAlamat(mine.alamat ?? '');
        }
      }
    },
    [flash],
  );

  const resolvePublicWarungId = useCallback(async (): Promise<string | null> => {
    if (!supabase) return null;
    const slugQ = new URLSearchParams(window.location.search).get('warung');
    if (slugQ) {
      const { data } = await supabase
        .from('warungs')
        .select('id')
        .eq('slug', slugQ)
        .eq('is_active', true)
        .maybeSingle();
      if (data?.id) return data.id;
    }
    if (slugQ && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugQ)) {
      const { data } = await supabase
        .from('warungs')
        .select('id')
        .eq('id', slugQ)
        .eq('is_active', true)
        .maybeSingle();
      if (data?.id) return data.id;
    }
    const envId = import.meta.env.VITE_WARUNG_ID as string | undefined;
    if (envId) return envId;
    const { data } = await supabase
      .from('warungs')
      .select('id')
      .eq('is_active', true)
      .order('created_at')
      .limit(1)
      .maybeSingle();
    return data?.id ?? null;
  }, []);

  useEffect(() => {
    let alive = true;
    let unsubLocal: (() => void) | undefined;

    const boot = async () => {
      if (!supabase) return;
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user ?? null;
      if (!alive) return;
      setSessionUser(user);
      setAuthChecked(true);
      let wId: string | null = null;
      let p: string | null = null;
      if (user) {
        const ctx = await resolveUserContext();
        wId = ctx.warungId;
        p = ctx.peran;
      }
      if (!alive) return;
      if (!wId) wId = await resolvePublicWarungId();
      if (!alive) return;
      setPeran(p);
      warungIdRef.current = wId;
      setWarungId(wId);
      if (wId) await loadAll(wId);
      if (alive) setLoading(false);
    };

    if (!supabase) {
      applyLocal(loadLocal());
      try {
        const saved = JSON.parse(localStorage.getItem('warasaji_warung_settings') ?? '{}') as { nama?: string; alamat?: string };
        if (saved.nama) setWarungName(saved.nama);
        if (saved.alamat) setWarungAlamat(saved.alamat);
      } catch { /* abaikan */ }
      unsubLocal = onLocalChange(() => applyLocal(loadLocal()));
      setAuthChecked(true);
      setLoading(false);
      return () => unsubLocal?.();
    }

    const authSub = supabase.auth.onAuthStateChange((event, session) => {
      setSessionUser(session?.user ?? null);
      if (event === 'SIGNED_IN') void boot();
      if (event === 'SIGNED_OUT') {
        warungIdRef.current = null;
        setWarungId(null);
        setPeran(null);
        setOrders([]);
        setPayments([]);
        setSubscriptions([]);
        void boot();
      }
    }).data.subscription;

    const channel = supabase
      .channel('warasaji-pages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menus' }, () => {
        if (warungIdRef.current) void loadAll(warungIdRef.current);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        if (warungIdRef.current) void loadAll(warungIdRef.current);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, () => {
        if (warungIdRef.current) void loadAll(warungIdRef.current);
      })
      .subscribe();

    void boot();
    return () => {
      alive = false;
      authSub.unsubscribe();
      void supabase?.removeChannel(channel);
      unsubLocal?.();
    };
  }, [applyLocal, loadAll, resolvePublicWarungId]);

  /* ------------------------------ aksi ------------------------------ */

  function buildItems(lines: CartLineInput[]): OrderItem[] {
    return lines.map((l) => ({
      menu_id: l.menu.id,
      nama_snapshot: l.menu.nama,
      harga_snapshot: l.menu.harga,
      qty: l.qty,
      level_pedas: l.pedas || null,
      catatan: l.catatan || null,
      stasiun: categories.find((c) => c.id === l.menu.kategori_id)?.stasiun ?? 'dapur',
    }));
  }

  async function placeOrder(
    lines: CartLineInput[],
    opts: { noMeja?: string; namaPemesan?: string; tipe?: string; catatan?: string } = {},
  ): Promise<string | null> {
    if (lines.length === 0) return null;
    const subtotal = lines.reduce((s, l) => s + l.menu.harga * l.qty, 0);
    let kode = nextQueueCode();
    const items = buildItems(lines);
    const noMeja = opts.noMeja?.trim() ? opts.noMeja.trim() : null;
    const tipe = opts.tipe ?? (noMeja ? 'dine_in' : 'takeaway');

    if (supabase && warungId) {
      // Kode antrean wajib dari counter atomik di server (migrasi 0007) —
      // hitungan lokal per-perangkat pasti tabrakan antar HP kasir.
      const { data: kodeServer } = await supabase.rpc('next_kode_antrean', { p_warung: warungId });
      if (typeof kodeServer === 'string' && kodeServer) kode = kodeServer;
      const { data, error } = await supabase
        .from('orders')
        .insert({
          warung_id: warungId,
          kode_antrean: kode,
          tipe,
          no_meja: noMeja,
          nama_pemesan: opts.namaPemesan?.trim() || null,
          catatan: opts.catatan?.trim() || null,
          status: 'baru',
          subtotal,
          diskon: 0,
          total: subtotal,
          kasir_nama: 'Kasir',
        })
        .select('id')
        .single();
      if (error || !data) {
        flash(`Gagal mengirim ke dapur: ${error?.message ?? ''}`);
        return null;
      }
      const { error: itemErr } = await supabase
        .from('order_items')
        .insert(items.map((i) => ({ ...i, order_id: data.id })));
      if (itemErr) {
        flash(`Pesanan tersimpan tetapi item gagal: ${itemErr.message}`);
        return null;
      }
      await loadAll(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        orders: [
          ...st.orders,
          {
            id: uid(),
            kode_antrean: kode,
            tipe,
            no_meja: noMeja,
            nama_pemesan: opts.namaPemesan?.trim() || null,
            status: 'baru' as OrderStatus,
            subtotal,
            diskon: 0,
            total: subtotal,
            metode_bayar: null,
            kasir_nama: 'Kasir',
            created_at: new Date().toISOString(),
            items,
          },
        ],
      }));
    }
    flash(`🔔 Pesanan ${kode} terkirim ke dapur.`);
    return kode;
  }

  /** Pesanan dari menu publik pelanggan — harga dihitung ulang server via RPC. */
  async function placePublicOrder(
    lines: CartLineInput[],
    opts: { noMeja?: string; namaPemesan?: string; tipe?: string; catatan?: string } = {},
  ): Promise<string | null> {
    if (supabase && warungId) {
      const { data, error } = await supabase.rpc('place_public_order', {
        p_warung_id: warungId,
        p_no_meja: opts.noMeja?.trim() || null,
        p_nama_pemesan: opts.namaPemesan?.trim() || null,
        p_tipe: opts.tipe ?? (opts.noMeja?.trim() ? 'qr_meja' : 'takeaway'),
        p_catatan: opts.catatan?.trim() || null,
        p_items: lines.map((l) => ({
          menu_id: l.menu.id,
          qty: l.qty,
          level_pedas: l.pedas ?? null,
          catatan: l.catatan ?? null,
        })),
      });
      if (error) {
        const tampaknyaOffline = !navigator.onLine || /fetch|network|failed/i.test(error.message ?? '');
        if (tampaknyaOffline) {
          const antrean = bacaAntrean();
          antrean.push({
            p_warung_id: warungId,
            p_no_meja: opts.noMeja?.trim() || null,
            p_nama_pemesan: opts.namaPemesan?.trim() || null,
            p_tipe: opts.tipe ?? (opts.noMeja?.trim() ? 'qr_meja' : 'takeaway'),
            p_catatan: opts.catatan?.trim() || null,
            p_items: lines.map((l) => ({
              menu_id: l.menu.id,
              qty: l.qty,
              level_pedas: l.pedas ?? null,
              catatan: l.catatan ?? null,
            })),
            ts: Date.now(),
          });
          tulisAntrean(antrean);
          setAntreanOffline(antrean.length);
          flash('📴 Tidak ada sinyal — pesanan disimpan dan akan otomatis terkirim ke dapur saat online lagi.');
          return null;
        }
        flash(`Gagal memesan: ${error.message}`);
        return null;
      }
      const kode = (data as { kode_antrean?: string } | null)?.kode_antrean ?? '—';
      flash(`🔔 Pesanan ${kode} terkirim ke dapur. Terima kasih!`);
      return kode;
    }
    return placeOrder(lines, opts);
  }

  async function updateStatus(order: Order, status: OrderStatus) {
    if (supabase && warungId) {
      await supabase
        .from('orders')
        .update({ status, selesai_pada: status === 'selesai' ? new Date().toISOString() : null })
        .eq('id', order.id);
      await loadAll(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        orders: st.orders.map((o) => (o.id === order.id ? { ...o, status } : o)),
      }));
    }
  }

  async function settleOrder(order: Order, metode: string, tenderedStr: string): Promise<boolean> {
    const cash = tenderedStr ? Number(tenderedStr) : null;
    const kembalian = metode === 'tunai' && cash !== null ? cash - order.total : null;
    if (supabase && warungId) {
      const { error } = await supabase.from('payments').insert({
        order_id: order.id,
        metode,
        nominal: order.total,
        uang_dibayar: cash,
        kembalian,
      });
      if (error) {
        flash(`Gagal mencatat pembayaran: ${error.message}`);
        return false;
      }
      await supabase
        .from('orders')
        .update({ status: 'selesai', metode_bayar: metode, selesai_pada: new Date().toISOString() })
        .eq('id', order.id);
      // Buku kas: penjualan kasir tercatat otomatis (best-effort, tidak menggagalkan pelunasan).
      void supabase.from('keuangan').insert({
        warung_id: warungId,
        tipe: 'masuk',
        kategori: 'Penjualan Kasir',
        jumlah: order.total,
        metode,
        referensi_tipe: 'order',
        referensi_id: order.id,
        catatan: `Pelunasan pesanan ${order.kode_antrean}`,
      });
      await loadAll(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        orders: st.orders.map((o) =>
          o.id === order.id ? { ...o, status: 'selesai' as OrderStatus, metode_bayar: metode } : o,
        ),
        payments: [
          ...st.payments,
          { id: uid(), order_id: order.id, metode, nominal: order.total, uang_dibayar: cash, kembalian },
        ],
      }));
      catatKeuanganLocal({
        tipe: 'masuk',
        kategori: 'Penjualan Kasir',
        jumlah: order.total,
        tanggal: new Date().toISOString().slice(0, 10),
        metode,
        referensi_tipe: 'order',
        referensi_id: order.id,
        catatan: `Pelunasan pesanan ${order.kode_antrean}`,
      });
    }
    flash(`✅ Pesanan ${order.kode_antrean} lunas (${metode}).`);
    return true;
  }

  async function toggleMenu(menu: MenuItem) {
    if (supabase && warungId) {
      await supabase.from('menus').update({ tersedia: !menu.tersedia }).eq('id', menu.id);
      await loadAll(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        menus: st.menus.map((m) => (m.id === menu.id ? { ...m, tersedia: !m.tersedia } : m)),
      }));
    }
  }

  async function addMenu(payload: { nama: string; harga: number; kategori_id: string | null; emoji: string }) {
    if (supabase && warungId) {
      const { error } = await supabase.from('menus').insert({
        warung_id: warungId,
        nama: payload.nama,
        harga: payload.harga,
        harga_modal: 0,
        kategori_id: payload.kategori_id,
        emoji: payload.emoji || '🍽️',
        tersedia: true,
        terlaris: false,
        urutan: menus.length + 1,
      });
      if (error) {
        flash(`Gagal menambah menu: ${error.message}`);
        return;
      }
      await loadAll(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        menus: [
          ...st.menus,
          {
            id: uid(),
            kategori_id: payload.kategori_id,
            nama: payload.nama,
            deskripsi: null,
            harga: payload.harga,
            harga_modal: 0,
            foto_url: null,
            emoji: payload.emoji || '🍽️',
            tersedia: true,
            terlaris: false,
            estimasi_menit: null,
            urutan: st.menus.length + 1,
          },
        ],
      }));
    }
    flash(`Menu “${payload.nama}” ditambahkan.`);
  }

  async function getOrderStatus(kode: string): Promise<Record<string, unknown> | null> {
    const code = kode.trim().toUpperCase();
    if (!code) return null;
    if (supabase && warungId) {
      const { data, error } = await supabase.rpc('get_order_status', {
        p_warung_id: warungId,
        p_kode: code,
      });
      if (error) {
        flash(`Gagal melacak pesanan: ${error.message}`);
        return null;
      }
      return (data as Record<string, unknown> | null) ?? null;
    }
    const found = orders.find((o) => o.kode_antrean.toUpperCase() === code);
    if (!found) return null;
    return {
      kode_antrean: found.kode_antrean,
      status: found.status,
      no_meja: found.no_meja,
      tipe: found.tipe,
      total: found.total,
      created_at: found.created_at,
      items: found.items.map((i) => ({ nama: i.nama_snapshot, qty: i.qty })),
    };
  }

  async function updateWarung(patch: { nama?: string; alamat?: string }) {
    const nama = patch.nama?.trim();
    const alamat = patch.alamat?.trim();
    if (supabase && warungId) {
      const payload: Record<string, string | null> = {};
      if (nama) payload.nama = nama;
      if (alamat !== undefined) payload.alamat = alamat || null;
      const { error } = await supabase.from('warungs').update(payload).eq('id', warungId);
      if (error) {
        flash(`Gagal menyimpan pengaturan: ${error.message}`);
        return;
      }
      await loadAll(warungId);
    } else {
      try {
        const prev = JSON.parse(localStorage.getItem('warasaji_warung_settings') ?? '{}') as { nama?: string; alamat?: string };
        localStorage.setItem('warasaji_warung_settings', JSON.stringify({
          nama: nama || prev.nama || warungName,
          alamat: alamat !== undefined ? alamat : prev.alamat ?? '',
        }));
      } catch { /* abaikan */ }
      if (nama) setWarungName(nama);
      if (alamat !== undefined) setWarungAlamat(alamat);
    }
    flash('✅ Pengaturan warung disimpan.');
  }

  async function updateMenu(menu: MenuItem, patch: Partial<MenuItem>) {
    if (supabase && warungId) {
      const fields: Record<string, unknown> = {};
      (['nama', 'harga', 'deskripsi', 'kategori_id', 'emoji', 'tersedia', 'terlaris'] as const).forEach((k) => {
        if (patch[k] !== undefined) fields[k] = patch[k];
      });
      const { error } = await supabase.from('menus').update(fields).eq('id', menu.id);
      if (error) {
        flash(`Gagal mengubah menu: ${error.message}`);
        return;
      }
      await loadAll(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        menus: st.menus.map((m) => (m.id === menu.id ? { ...m, ...patch } : m)),
      }));
    }
    flash(`Menu "${patch.nama ?? menu.nama}" diperbarui.`);
  }

  async function addCategory(nama: string, stasiun: string) {
    if (supabase && warungId) {
      const { error } = await supabase.from('categories').insert({
        warung_id: warungId,
        nama,
        stasiun,
        urutan: categories.length + 1,
      });
      if (error) {
        flash(`Gagal menambah kategori: ${error.message}`);
        return;
      }
      await loadAll(warungId);
    } else {
      commitLocal((st) => ({
        ...st,
        categories: [...st.categories, { id: uid(), nama, stasiun, urutan: st.categories.length + 1 }],
      }));
    }
    flash(`Kategori "${nama}" ditambahkan.`);
  }

  async function reload() {
    if (warungId) await loadAll(warungId);
  }

  // Paket efektif: pratinjau simulator > langganan live > paket demo lokal (default Pro).
  const paketAktif: Plan | null = useMemo(() => {
    const byId = (id?: string | null) => plans.find((p) => p.id === id) ?? null;
    if (paketPreview) return byId(paketPreview) ?? plans[0] ?? null;
    if (supabase) {
      const sub =
        subscriptions.find((s) => s.warung_id === warungId && (s.status === 'aktif' || s.status === 'trial')) ??
        subscriptions.find((s) => s.warung_id === warungId);
      return byId(sub?.plan_id) ?? plans.find((p) => p.nama === 'Starter') ?? plans[0] ?? null;
    }
    let saved: string | null = null;
    try { saved = localStorage.getItem('warasaji_plan'); } catch { /* abaikan */ }
    return byId(saved) ?? plans.find((p) => p.nama === 'Pro') ?? plans[0] ?? null;
  }, [plans, subscriptions, warungId, paketPreview]);

  const punyaFitur = useCallback(
    (kunci: string) => paketAktif?.fitur?.[kunci] === true,
    [paketAktif],
  );

  return {
    loading,
    notice,
    flash,
    paketAktif,
    punyaFitur,
    paketPreview,
    setPaketPreview,
    warungId,
    warungName,
    warungSlug,
    warungAlamat,
    categories,
    menus,
    orders,
    payments,
    plans,
    subscriptions,
    tenants,
    sessionUser,
    peran,
    authChecked,
    nowMs,
    placeOrder,
    placePublicOrder,
    antreanOffline,
    flushAntrean,
    updateStatus,
    settleOrder,
    toggleMenu,
    addMenu,
    getOrderStatus,
    updateWarung,
    updateMenu,
    addCategory,
    reload,
  };
}
