import { useEffect, useMemo, useState } from 'react';
import { useWarungData } from '../lib/useWarungData';
import { supabase } from '../lib/supabase';
import LoginGate from './LoginGate';
import { FITUR_LABELS, formatRupiah, type Subscription, type TenantWarung } from '../lib/data';

const slugify = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'warung';

const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

const endOf = (s: Subscription | undefined) => s?.periode_berakhir_pada ?? s?.trial_berakhir_pada ?? null;

type ConsoleView = 'ringkasan' | 'warung' | 'langganan' | 'paket' | 'sistem';

const MENU: { id: ConsoleView; label: string; icon: string }[] = [
  { id: 'ringkasan', label: 'Ringkasan', icon: '📊' },
  { id: 'warung', label: 'Warung & Tenant', icon: '🏪' },
  { id: 'langganan', label: 'Langganan & Billing', icon: '💳' },
  { id: 'paket', label: 'Paket & Harga', icon: '🏷️' },
  { id: 'sistem', label: 'Sistem & Kesehatan', icon: '🩺' },
];

interface ProfilRingkas {
  nama: string;
  peran: string;
  email: string | null;
  auth_id: string | null;
}

interface TagihanRow {
  id: string;
  warung_id: string;
  plan_id: string | null;
  siklus: string;
  jumlah: number;
  status: string;
  metode: string;
  external_id: string | null;
  jatuh_tempo: string | null;
  lunas_pada: string | null;
  created_at: string;
}

interface SistemStats {
  totalOrder: number;
  orderHariIni: number;
  totalProfil: number;
  pembayaranHariIni: number;
}

/**
 * WARASAJI Platform Console — lingkungan khusus super-admin platform.
 * Terpisah penuh dari aplikasi/dashboard warung (tenant): sidebar enterprise,
 * menu Ringkasan, Warung & Tenant, Langganan & Billing, Paket & Harga, Sistem.
 */
export default function AdminApp() {
  const d = useWarungData();
  const [view, setView] = useState<ConsoleView>('ringkasan');
  const [form, setForm] = useState({ namaWarung: '', namaOwner: '', emailOwner: '', planId: '', trial: true });
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [detailWarung, setDetailWarung] = useState<string | null>(null);
  const [detailProfil, setDetailProfil] = useState<ProfilRingkas[]>([]);
  const [planDraft, setPlanDraft] = useState<Record<string, { harga_bulan: string; harga_tahun: string; deskripsi: string }>>({});
  const [sistem, setSistem] = useState<SistemStats | null>(null);
  const [tagihanList, setTagihanList] = useState<TagihanRow[]>([]);
  const [tagihanForm, setTagihanForm] = useState({ warung_id: '', plan_id: '', siklus: 'bulanan' });

  const demoSubs: Subscription[] = useMemo(
    () =>
      supabase
        ? []
        : [
            {
              id: 'sub-demo',
              warung_id: 'demo',
              plan_id: 'plan-pro',
              status: 'trial',
              mulai_pada: new Date().toISOString(),
              trial_berakhir_pada: new Date(Date.now() + 13 * 86400000).toISOString(),
              periode_berakhir_pada: null,
              sumber: 'manual',
              catatan: 'Mode Demo Lokal',
              created_at: new Date().toISOString(),
            },
          ],
    [],
  );

  const displayTenants: TenantWarung[] = supabase
    ? d.tenants
    : [{ id: 'demo', nama: 'Warung Contoh — WARASAJI Demo', slug: 'contoh', is_active: true }];
  const displaySubs: Subscription[] = supabase ? d.subscriptions : demoSubs;

  const latestSub = useMemo(() => {
    const map = new Map<string, Subscription>();
    for (const s of displaySubs) if (!map.has(s.warung_id)) map.set(s.warung_id, s);
    return map;
  }, [displaySubs]);

  const planById = useMemo(() => new Map(d.plans.map((p) => [p.id, p])), [d.plans]);

  const [recentOrders, setRecentOrders] = useState<Map<string, number>>(new Map());
  const [ordersLoaded, setOrdersLoaded] = useState(false);

  useEffect(() => {
    if (!supabase || d.peran !== 'platform_admin') return;
    let alive = true;
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    supabase
      .from('orders')
      .select('warung_id')
      .gte('created_at', since)
      .then(({ data }) => {
        if (!alive) return;
        const m = new Map<string, number>();
        (data ?? []).forEach((r) => m.set(r.warung_id as string, (m.get(r.warung_id as string) ?? 0) + 1));
        setRecentOrders(m);
        setOrdersLoaded(true);
      });
    return () => { alive = false; };
  }, [d.peran]);

  // Kedaluwarsa otomatis: tandai langganan lewat masa di database.
  useEffect(() => {
    if (!supabase || d.peran !== 'platform_admin') return;
    let alive = true;
    void (async () => {
      const { data, error } = await supabase.rpc('expire_subscriptions');
      if (alive && !error && typeof data === 'number' && data > 0) {
        d.flash(`⏰ ${data} langganan ditandai jatuh tempo.`);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.peran]);

  useEffect(() => {
    if (!supabase || d.peran !== 'platform_admin' || view !== 'sistem') return;
    let alive = true;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    void (async () => {
      const [oAll, oToday, prof, pay] = await Promise.all([
        supabase.from('orders').select('*', { count: 'exact', head: true }),
        supabase.from('orders').select('*', { count: 'exact', head: true }).gte('created_at', start.toISOString()),
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('payments').select('nominal').gte('created_at', start.toISOString()),
      ]);
      if (!alive) return;
      setSistem({
        totalOrder: oAll.count ?? 0,
        orderHariIni: oToday.count ?? 0,
        totalProfil: prof.count ?? 0,
        pembayaranHariIni: (pay.data ?? []).reduce((s, p) => s + ((p as { nominal?: number }).nominal ?? 0), 0),
      });
    })();
    return () => { alive = false; };
  }, [d.peran, view]);

  useEffect(() => {
    if (!supabase || d.peran !== 'platform_admin' || view !== 'langganan') return;
    let alive = true;
    void supabase
      .from('tagihan_langganan')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => { if (alive) setTagihanList((data ?? []) as unknown as TagihanRow[]); });
    return () => { alive = false; };
  }, [d.peran, view]);

  function effStatus(s?: Subscription): string {
    if (!s) return 'tanpa langganan';
    const end = endOf(s);
    if (end && (s.status === 'aktif' || s.status === 'trial') && +new Date(end) < Date.now()) return 'jatuh_tempo';
    return s.status;
  }

  const stats = useMemo(() => {
    let aktif = 0;
    let trial = 0;
    let tanpa = 0;
    let mrr = 0;
    let expiring = 0;
    const now = Date.now();
    let churn = 0;
    const expiringNames: string[] = [];
    const churnNames: string[] = [];
    const mrrPerPlan = new Map<string, { nama: string; mrr: number; jumlah: number }>();
    for (const t of displayTenants) {
      const s = latestSub.get(t.id);
      if (!s) { tanpa += 1; continue; }
      const eff = effStatus(s);
      const plan = planById.get(s.plan_id ?? '');
      if (eff === 'aktif') {
        aktif += 1;
        mrr += plan?.harga_bulan ?? 0;
        if (plan) {
          const cur = mrrPerPlan.get(plan.id) ?? { nama: plan.nama, mrr: 0, jumlah: 0 };
          cur.mrr += plan.harga_bulan;
          cur.jumlah += 1;
          mrrPerPlan.set(plan.id, cur);
        }
      }
      if (eff === 'trial') trial += 1;
      const end = endOf(s);
      if (end && (eff === 'aktif' || eff === 'trial')) {
        const diff = +new Date(end) - now;
        if (diff >= 0 && diff <= 7 * 86400000) {
          expiring += 1;
          expiringNames.push(t.nama);
        }
      }
      if (ordersLoaded && (recentOrders.get(t.id) ?? 0) === 0) {
        churn += 1;
        churnNames.push(t.nama);
      }
    }
    return { total: displayTenants.length, aktif, trial, tanpa, mrr, expiring, churn, expiringNames, churnNames, mrrPerPlan: [...mrrPerPlan.values()] };
  }, [displayTenants, latestSub, planById, recentOrders, ordersLoaded]);

  // Registrasi per hari (14 hari terakhir, dari mulai_pada langganan)
  const registrasi14 = useMemo(() => {
    const days: { label: string; value: number; today: boolean }[] = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date();
      dt.setHours(0, 0, 0, 0);
      dt.setDate(dt.getDate() - i);
      days.push({
        label: dt.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
        value: 0,
        today: i === 0,
      });
    }
    displaySubs.forEach((s) => {
      const key = new Date(s.mulai_pada).toDateString();
      const slot = days.find((x) => new Date(x.label).toDateString() === key || x.label === key);
      if (slot) slot.value += 1;
    });
    // pencocokan aman via tanggal langsung
    days.forEach((x) => { x.value = 0; });
    displaySubs.forEach((s) => {
      const d0 = new Date(s.mulai_pada);
      d0.setHours(0, 0, 0, 0);
      const idx = days.findIndex((_, i) => {
        const dt = new Date();
        dt.setHours(0, 0, 0, 0);
        dt.setDate(dt.getDate() - (13 - i));
        return dt.getTime() === d0.getTime();
      });
      if (idx >= 0) days[idx].value += 1;
    });
    return days;
  }, [displaySubs]);

  const maxReg = Math.max(1, ...registrasi14.map((x) => x.value));
  const maxMrrPlan = Math.max(1, ...stats.mrrPerPlan.map((x) => x.mrr));

  /* ------------------------------ guard ------------------------------ */
  if (supabase && d.authChecked && !d.sessionUser) {
    return <LoginGate title="WARASAJI Platform Console" subtitle="Khusus super-admin platform — bukan dashboard warung" />;
  }

  if (supabase && d.authChecked && d.sessionUser && d.peran !== 'platform_admin') {
    return (
      <div className="app auth-wrap">
        <div className="auth-card">
          <h1>Akses Terbatas</h1>
          <p className="auth-tag">
            Konsol ini khusus <strong>super-admin platform</strong>. Akun Anda ({d.sessionUser.email}) terdaftar sebagai{' '}
            <strong>{d.peran ?? 'anggota warung'}</strong> — gunakan Hub warung untuk aplikasi warung Anda.
          </p>
          <a className="btn-primary" href={import.meta.env.BASE_URL}>Ke Hub Warung</a>{' '}
          <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>Keluar</button>
        </div>
      </div>
    );
  }

  /* ------------------------------ aksi ------------------------------ */
  async function updateSub(id: string, patch: Partial<Subscription>, sukses: string) {
    if (!supabase || busy) return;
    setBusy(true);
    const { error } = await supabase.from('subscriptions').update(patch).eq('id', id);
    setBusy(false);
    if (error) d.flash(`Gagal: ${error.message}`);
    else {
      d.flash(sukses);
      await d.reload();
    }
  }

  async function perpanjang(t: TenantWarung) {
    const sub = latestSub.get(t.id);
    if (!sub) return;
    const now = new Date();
    const cur = endOf(sub) ? new Date(endOf(sub) as string) : now;
    const base = cur > now ? cur : now;
    const end = new Date(base.getTime() + 30 * 86400000);
    await updateSub(sub.id, { status: 'aktif', periode_berakhir_pada: end.toISOString(), trial_berakhir_pada: null }, `✅ ${t.nama} diperpanjang s.d. ${fmtDate(end.toISOString())}.`);
  }

  async function jadikanTrial(t: TenantWarung) {
    const sub = latestSub.get(t.id);
    if (!sub) return;
    const end = new Date(Date.now() + 14 * 86400000);
    await updateSub(sub.id, { status: 'trial', trial_berakhir_pada: end.toISOString(), periode_berakhir_pada: null }, `✅ ${t.nama} kini trial s.d. ${fmtDate(end.toISOString())}.`);
  }

  async function toggleWarungAktif(t: TenantWarung) {
    if (!supabase || busy) return;
    setBusy(true);
    const { error } = await supabase.from('warungs').update({ is_active: !t.is_active }).eq('id', t.id);
    setBusy(false);
    if (error) d.flash(`Gagal: ${error.message}`);
    else {
      d.flash(`${t.nama} kini ${!t.is_active ? 'AKTIF' : 'NONAKTIF'}.`);
      await d.reload();
    }
  }

  async function jalankanKedaluwarsa() {
    if (!supabase || busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('expire_subscriptions');
    setBusy(false);
    if (error) d.flash(`Gagal: ${error.message}`);
    else {
      d.flash(`⏰ Kedaluwarsa diperiksa — ${typeof data === 'number' ? data : 0} langganan ditandai jatuh tempo.`);
      await d.reload();
    }
  }

  async function buatTagihan(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || busy || !tagihanForm.warung_id || !tagihanForm.plan_id) return;
    const plan = planById.get(tagihanForm.plan_id);
    if (!plan) return;
    setBusy(true);
    const jumlah = tagihanForm.siklus === 'tahunan' ? plan.harga_tahun : plan.harga_bulan;
    const { error } = await supabase.from('tagihan_langganan').insert({
      warung_id: tagihanForm.warung_id,
      plan_id: plan.id,
      siklus: tagihanForm.siklus,
      jumlah,
      status: 'menunggu',
      metode: 'manual',
      external_id: `WSJ-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      jatuh_tempo: new Date(Date.now() + 3 * 86400000).toISOString(),
      catatan: `Tagihan ${plan.nama} ${tagihanForm.siklus} via konsol (manual)`,
    });
    setBusy(false);
    if (error) d.flash(`Gagal membuat tagihan: ${error.message}`);
    else {
      d.flash('✅ Tagihan dibuat. Tandai lunas setelah pembayaran diterima.');
      const { data } = await supabase.from('tagihan_langganan').select('*').order('created_at', { ascending: false }).limit(50);
      setTagihanList((data ?? []) as unknown as TagihanRow[]);
    }
  }

  async function tandaiLunasTagihan(t: TagihanRow) {
    if (!supabase || busy) return;
    setBusy(true);
    const { error } = await supabase
      .from('tagihan_langganan')
      .update({ status: 'lunas', metode: 'manual', lunas_pada: new Date().toISOString() })
      .eq('id', t.id);
    if (error) {
      setBusy(false);
      d.flash(`Gagal: ${error.message}`);
      return;
    }
    const sub = latestSub.get(t.warung_id);
    const now = new Date();
    const cur = endOf(sub) ? new Date(endOf(sub) as string) : now;
    const dasar = cur > now ? cur : now;
    const akhirBaru = new Date(dasar.getTime() + (t.siklus === 'tahunan' ? 365 : 30) * 86400000);
    if (sub) {
      await supabase.from('subscriptions').update({
        plan_id: t.plan_id ?? sub.plan_id,
        status: 'aktif',
        periode_berakhir_pada: akhirBaru.toISOString(),
        trial_berakhir_pada: null,
      }).eq('id', sub.id);
    }
    setBusy(false);
    d.flash(`✅ Tagihan lunas — langganan aktif s.d. ${fmtDate(akhirBaru.toISOString())}.`);
    await d.reload();
    const { data } = await supabase.from('tagihan_langganan').select('*').order('created_at', { ascending: false }).limit(50);
    setTagihanList((data ?? []) as unknown as TagihanRow[]);
  }

  async function bukaDetail(t: TenantWarung) {
    if (detailWarung === t.id) {
      setDetailWarung(null);
      return;
    }
    setDetailWarung(t.id);
    setDetailProfil([]);
    if (supabase) {
      const { data } = await supabase
        .from('profiles')
        .select('nama, peran, email, auth_id')
        .eq('warung_id', t.id)
        .order('created_at');
      setDetailProfil((data ?? []) as ProfilRingkas[]);
    }
  }

  async function simpanPaket(planId: string) {
    const plan = planById.get(planId);
    const draft = planDraft[planId];
    if (!supabase || !plan || !draft || busy) return;
    setBusy(true);
    const { error } = await supabase
      .from('plans')
      .update({
        harga_bulan: Math.round(parseFloat(draft.harga_bulan.replace(',', '.')) || plan.harga_bulan),
        harga_tahun: Math.round(parseFloat(draft.harga_tahun.replace(',', '.')) || plan.harga_tahun),
        deskripsi: draft.deskripsi,
      })
      .eq('id', planId);
    setBusy(false);
    if (error) d.flash(`Gagal menyimpan paket: ${error.message}`);
    else {
      d.flash(`✅ Paket ${plan.nama} diperbarui.`);
      await d.reload();
    }
  }

  async function handleCreateTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    if (!form.namaWarung.trim()) return;
    setBusy(true);
    const planId = form.planId || d.plans[0]?.id || null;
    const slug = slugify(form.namaWarung);
    const { data: warung, error: wErr } = await supabase
      .from('warungs')
      .insert({ nama: form.namaWarung.trim(), slug, is_active: true })
      .select('id')
      .single();
    if (wErr || !warung) {
      setBusy(false);
      d.flash(`Gagal membuat warung: ${wErr?.message ?? ''}`);
      return;
    }
    const { error: pErr } = await supabase.from('profiles').insert({
      warung_id: warung.id,
      nama: form.namaOwner.trim() || 'Owner',
      peran: 'owner',
      email: form.emailOwner.trim() ? form.emailOwner.trim().toLowerCase() : null,
    });
    if (pErr) {
      setBusy(false);
      d.flash(`Warung dibuat, tetapi profil owner gagal: ${pErr.message}`);
      return;
    }
    const { error: sErr } = await supabase.from('subscriptions').insert({
      warung_id: warung.id,
      plan_id: planId,
      status: form.trial ? 'trial' : 'aktif',
      trial_berakhir_pada: form.trial ? new Date(Date.now() + 14 * 86400000).toISOString() : null,
      periode_berakhir_pada: form.trial ? null : new Date(Date.now() + 30 * 86400000).toISOString(),
      sumber: 'manual',
      catatan: 'Didaftarkan super-admin via Platform Console',
    });
    setBusy(false);
    if (sErr) {
      d.flash(`Warung & owner dibuat, tetapi langganan gagal: ${sErr.message}`);
      return;
    }
    d.flash(`✅ Warung “${form.namaWarung.trim()}” terdaftar (slug: ${slug}).`);
    setForm({ namaWarung: '', namaOwner: '', emailOwner: '', planId: '', trial: true });
    await d.reload();
  }

  /* ------------------------------ tampilan ------------------------------ */
  const filteredTenants = displayTenants.filter((t) => {
    const q = search.trim().toLowerCase();
    const cocokQ = !q || t.nama.toLowerCase().includes(q) || (t.slug ?? '').includes(q);
    const cocokS = !filterStatus || effStatus(latestSub.get(t.id)) === filterStatus;
    return cocokQ && cocokS;
  });

  const projectRef = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.split('//')[1]?.split('.')[0] ?? '';

  function renderRingkasan() {
    return (
      <>
        <section className="console-stats">
          <div className="console-stat"><b>{stats.total}</b><span>Warung terdaftar</span></div>
          <div className="console-stat"><b>{stats.aktif}</b><span>Langganan aktif</span></div>
          <div className="console-stat"><b>{stats.trial}</b><span>Trial berjalan</span></div>
          <div className="console-stat highlight"><b>{formatRupiah(stats.mrr)}</b><span>MRR (langganan aktif)</span></div>
          <div className="console-stat"><b>{stats.expiring}</b><span>Berakhir ≤ 7 hari</span></div>
          <div className="console-stat warn"><b>{stats.churn}</b><span>⚠️ Risiko churn (0 transaksi 7 hari)</span></div>
        </section>

        <div className="console-two">
          <section className="console-card">
            <h3>💰 MRR per paket</h3>
            {stats.mrrPerPlan.length === 0 && <p className="console-empty">Belum ada langganan aktif.</p>}
            {stats.mrrPerPlan.map((x) => (
              <div key={x.nama} className="console-bar-row">
                <span className="console-bar-label">{x.nama} ({x.jumlah})</span>
                <span className="console-bar-track"><span className="console-bar-fill" style={{ width: `${Math.round((x.mrr / maxMrrPlan) * 100)}%` }} /></span>
                <span className="console-bar-value">{formatRupiah(x.mrr)}</span>
              </div>
            ))}
            <p className="console-note">ARR kasar: {formatRupiah(stats.mrr * 12)}/tahun (dari langganan aktif saat ini).</p>
          </section>

          <section className="console-card">
            <h3>📈 Registrasi warung — 14 hari terakhir</h3>
            <div className="console-mini-chart">
              {registrasi14.map((day, i) => (
                <div key={i} className={`console-mini-col ${day.today ? 'today' : ''}`} title={`${day.label}: ${day.value} warung`}>
                  <span className="console-mini-bar" style={{ height: `${Math.max(4, Math.round((day.value / maxReg) * 64))}px` }} />
                  <small>{day.label}</small>
                </div>
              ))}
            </div>
            <p className="console-note">Total {registrasi14.reduce((s, x) => s + x.value, 0)} warung baru dalam 14 hari.</p>
          </section>
        </div>

        <section className="console-card">
          <h3>🚨 Perlu perhatian</h3>
          {stats.expiringNames.length === 0 && stats.churnNames.length === 0 && (
            <p className="console-empty">Tidak ada warung yang perlu perhatian saat ini. 🎉</p>
          )}
          {stats.expiringNames.length > 0 && (
            <p>⏰ <strong>Berakhir ≤ 7 hari:</strong> {stats.expiringNames.join(', ')}</p>
          )}
          {stats.churnNames.length > 0 && (
            <p>⚠️ <strong>0 transaksi 7 hari:</strong> {stats.churnNames.join(', ')}</p>
          )}
        </section>
      </>
    );
  }

  function renderWarung() {
    return (
      <>
        <section className="console-card">
          <div className="console-card-head">
            <h3>🏪 Warung &amp; Tenant ({filteredTenants.length})</h3>
            <div className="console-filters">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama / slug warung…"
              />
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="">Semua status langganan</option>
                <option value="aktif">Aktif</option>
                <option value="trial">Trial</option>
                <option value="jatuh_tempo">Jatuh tempo</option>
                <option value="nonaktif">Nonaktif</option>
                <option value="tanpa langganan">Tanpa langganan</option>
              </select>
            </div>
          </div>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Warung</th>
                  <th>Paket</th>
                  <th>Status langganan</th>
                  <th>Berakhir</th>
                  <th>Warung</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredTenants.map((t) => {
                  const sub = latestSub.get(t.id);
                  const plan = planById.get(sub?.plan_id ?? '');
                  const terbuka = detailWarung === t.id;
                  return (
                    <>
                      <tr key={t.id}>
                        <td onClick={() => void bukaDetail(t)} className="console-clickable">
                          <strong>{t.nama}</strong>
                          <br />
                          <small>/{t.slug ?? '—'} • klik untuk detail ▾</small>
                        </td>
                        <td>{plan ? `${plan.nama} • ${formatRupiah(plan.harga_bulan)}/bln` : sub ? '—' : 'Belum ada paket'}</td>
                        <td>
                          {sub ? (
                            <>
                              <span className={`adm-chip ${effStatus(sub)}`}>{effStatus(sub).replace('_', ' ')}</span>
                              {ordersLoaded && (recentOrders.get(t.id) ?? 0) === 0 && (
                                <><br /><span className="adm-chip churn">⚠️ 0 transaksi 7 hari</span></>
                              )}
                            </>
                          ) : (
                            <span className="adm-chip">tanpa langganan</span>
                          )}
                        </td>
                        <td>{fmtDate(endOf(sub))}</td>
                        <td>{t.is_active ? <span className="adm-chip aktif">aktif</span> : <span className="adm-chip nonaktif">nonaktif</span>}</td>
                        <td>
                          <div className="console-row-actions">
                            <button className="btn-secondary" disabled={!sub || busy} onClick={() => void perpanjang(t)}>Perpanjang +30 hari</button>
                            <button className="btn-secondary" disabled={!sub || busy} onClick={() => void jadikanTrial(t)}>Trial 14 hari</button>
                            <button className="btn-danger" disabled={busy} onClick={() => void toggleWarungAktif(t)}>
                              {t.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {terbuka && (
                        <tr key={`${t.id}-detail`} className="console-detail-row">
                          <td colSpan={6}>
                            <strong>Tim warung ini:</strong>{' '}
                            {detailProfil.length === 0
                              ? '(memuat / belum ada profil)'
                              : detailProfil.map((p) => `${p.nama} (${p.peran}${p.email ? ` • ${p.email}` : ''}${p.auth_id ? '' : ' • belum tertaut login'})`).join(' · ')}
                            <br />
                            <small>
                              Menu pelanggan: {`${import.meta.env.BASE_URL}menu?warung=${t.slug ?? t.id}`} • Transaksi 7 hari terakhir: {ordersLoaded ? (recentOrders.get(t.id) ?? 0) : '…'}
                            </small>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
                {filteredTenants.length === 0 && (
                  <tr><td colSpan={6} className="console-empty">Tidak ada warung yang cocok dengan pencarian/filter.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="console-card">
          <h2 className="adm-h2">➕ Daftarkan Warung Baru</h2>
          <form className="adm-form" onSubmit={(e) => void handleCreateTenant(e)}>
            <label>
              Nama warung
              <input required value={form.namaWarung} onChange={(e) => setForm({ ...form, namaWarung: e.target.value })} placeholder="mis. Warung Bu Tini" />
            </label>
            <label>
              Nama pemilik
              <input value={form.namaOwner} onChange={(e) => setForm({ ...form, namaOwner: e.target.value })} placeholder="Nama pemilik" />
            </label>
            <label>
              Email pemilik (untuk login &amp; klaim warung)
              <input type="email" value={form.emailOwner} onChange={(e) => setForm({ ...form, emailOwner: e.target.value })} placeholder="mis. bu.tini@email.com" />
            </label>
            <label>
              Paket awal
              <select value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })}>
                <option value="">Pilih paket…</option>
                {d.plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.nama} — {formatRupiah(p.harga_bulan)}/bln</option>
                ))}
              </select>
            </label>
            <label className="trial-check">
              <input type="checkbox" checked={form.trial} onChange={(e) => setForm({ ...form, trial: e.target.checked })} />
              Mulai dengan trial 14 hari gratis
            </label>
            <button className="btn-primary wide" type="submit" disabled={!supabase || busy}>
              {busy ? 'Memproses…' : '+ Daftarkan Warung'}
            </button>
          </form>
          <p className="mnu-admin-note">
            Pemilik mendaftar/masuk dengan email yang sama persis seperti di atas — profilnya otomatis tertaut (klaim) saat login pertama.
          </p>
        </section>
      </>
    );
  }

  function renderLangganan() {
    return (
      <>
      <section className="console-card">
        <div className="console-card-head">
          <h3>💳 Langganan &amp; Billing ({displaySubs.length})</h3>
          <button className="btn-secondary" disabled={!supabase || busy} onClick={() => void jalankanKedaluwarsa()}>
            ⏰ Jalankan kedaluwarsa sekarang
          </button>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Warung</th>
                <th>Paket</th>
                <th>Status</th>
                <th>Mulai</th>
                <th>Berakhir</th>
                <th>Sumber</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {displaySubs.map((s) => {
                const t = displayTenants.find((x) => x.id === s.warung_id);
                return (
                  <tr key={s.id}>
                    <td><strong>{t?.nama ?? s.warung_id}</strong></td>
                    <td>
                      <select
                        value={s.plan_id ?? ''}
                        disabled={!supabase || busy}
                        onChange={(e) => void updateSub(s.id, { plan_id: e.target.value || null }, `✅ Paket ${t?.nama ?? 'warung'} diubah.`)}
                      >
                        <option value="">— tanpa paket —</option>
                        {d.plans.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
                      </select>
                    </td>
                    <td><span className={`adm-chip ${effStatus(s)}`}>{effStatus(s).replace('_', ' ')}</span></td>
                    <td>{fmtDate(s.mulai_pada)}</td>
                    <td>{fmtDate(endOf(s))}</td>
                    <td><small>{s.sumber}</small></td>
                    <td>
                      <div className="console-row-actions">
                        <button className="btn-secondary" disabled={!supabase || busy} onClick={() => t && void perpanjang(t)}>+30 hari</button>
                        {s.status === 'nonaktif' ? (
                          <button className="btn-secondary" disabled={!supabase || busy} onClick={() => void updateSub(s.id, { status: 'aktif', periode_berakhir_pada: new Date(Date.now() + 30 * 86400000).toISOString(), trial_berakhir_pada: null }, '✅ Langganan diaktifkan kembali.')}>Aktifkan</button>
                        ) : (
                          <button className="btn-danger" disabled={!supabase || busy} onClick={() => void updateSub(s.id, { status: 'nonaktif' }, 'Langganan dinonaktifkan.')}>Nonaktifkan</button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {displaySubs.length === 0 && (
                <tr><td colSpan={7} className="console-empty">Belum ada langganan.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="console-card">
        <h3>🧾 Tagihan Langganan ({tagihanList.length})</h3>
        <p className="console-note">
          Pilot manual: buat tagihan → terima transfer → tandai lunas (langganan langsung aktif).
          Bila kunci Midtrans sudah dipasang di Supabase Secrets, pemilik membayar sendiri via edge function
          <code> create-invoice</code> dan webhook <code>payment-webhook</code> menandai lunas otomatis.
        </p>
        <form className="adm-form" onSubmit={(e) => void buatTagihan(e)}>
          <label>
            Warung
            <select required value={tagihanForm.warung_id} onChange={(e) => setTagihanForm({ ...tagihanForm, warung_id: e.target.value })}>
              <option value="">Pilih warung…</option>
              {displayTenants.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
            </select>
          </label>
          <label>
            Paket
            <select required value={tagihanForm.plan_id} onChange={(e) => setTagihanForm({ ...tagihanForm, plan_id: e.target.value })}>
              <option value="">Pilih paket…</option>
              {d.plans.map((p) => <option key={p.id} value={p.id}>{p.nama} — {formatRupiah(p.harga_bulan)}/bln</option>)}
            </select>
          </label>
          <label className="trial-check">
            <input type="checkbox" checked={tagihanForm.siklus === 'tahunan'} onChange={(e) => setTagihanForm({ ...tagihanForm, siklus: e.target.checked ? 'tahunan' : 'bulanan' })} />
            Siklus tahunan
          </label>
          <button className="btn-primary" type="submit" disabled={!supabase || busy}>Buat tagihan</button>
        </form>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr><th>Warung</th><th>Paket</th><th>Jumlah</th><th>Status</th><th>Jatuh tempo</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {tagihanList.map((t) => (
                <tr key={t.id}>
                  <td><strong>{displayTenants.find((x) => x.id === t.warung_id)?.nama ?? t.warung_id}</strong><br /><small>{t.external_id ?? '—'} • {t.metode}</small></td>
                  <td>{planById.get(t.plan_id ?? '')?.nama ?? '—'} ({t.siklus})</td>
                  <td>{formatRupiah(t.jumlah)}</td>
                  <td><span className={`adm-chip ${t.status === 'lunas' ? 'aktif' : t.status}`}>{t.status}</span></td>
                  <td>{fmtDate(t.jatuh_tempo)}</td>
                  <td>
                    {t.status === 'lunas' ? (
                      <span className="console-pill ok">Lunas {fmtDate(t.lunas_pada)}</span>
                    ) : (
                      <button className="btn-secondary" disabled={!supabase || busy} onClick={() => void tandaiLunasTagihan(t)}>Tandai lunas (transfer diterima)</button>
                    )}
                  </td>
                </tr>
              ))}
              {tagihanList.length === 0 && (
                <tr><td colSpan={6} className="console-empty">Belum ada tagihan.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      </>
    );
  }

  function renderPaket() {
    return (
      <div className="console-plan-grid">
        {d.plans.map((p) => {
          const draft = planDraft[p.id] ?? { harga_bulan: String(p.harga_bulan), harga_tahun: String(p.harga_tahun), deskripsi: p.deskripsi ?? '' };
          const jumlahAktif = displaySubs.filter((s) => s.plan_id === p.id && effStatus(s) === 'aktif').length;
          return (
            <section key={p.id} className="console-card">
              <h3>{p.nama} <span className="console-pill">{jumlahAktif} aktif</span></h3>
              <label className="console-field">
                Harga / bulan (Rp)
                <input
                  value={draft.harga_bulan}
                  disabled={!supabase}
                  onChange={(e) => setPlanDraft({ ...planDraft, [p.id]: { ...draft, harga_bulan: e.target.value } })}
                />
              </label>
              <label className="console-field">
                Harga / tahun (Rp)
                <input
                  value={draft.harga_tahun}
                  disabled={!supabase}
                  onChange={(e) => setPlanDraft({ ...planDraft, [p.id]: { ...draft, harga_tahun: e.target.value } })}
                />
              </label>
              <label className="console-field">
                Deskripsi
                <textarea
                  rows={3}
                  value={draft.deskripsi}
                  disabled={!supabase}
                  onChange={(e) => setPlanDraft({ ...planDraft, [p.id]: { ...draft, deskripsi: e.target.value } })}
                />
              </label>
              <ul className="console-plan-fitur">
                {Object.entries(FITUR_LABELS).filter(([k]) => p.fitur[k] === true).map(([k, label]) => (
                  <li key={k}>✓ {label}</li>
                ))}
                <li>👥 Tim maks {p.fitur.maks_tim === 9999 ? 'tak terbatas' : `${p.fitur.maks_tim ?? '-'} akun`}</li>
                <li>📱 Perangkat maks {p.max_perangkat ?? 'tak terbatas'}</li>
              </ul>
              <button className="btn-primary" disabled={!supabase || busy} onClick={() => void simpanPaket(p.id)}>
                Simpan paket {p.nama}
              </button>
            </section>
          );
        })}
      </div>
    );
  }

  function renderSistem() {
    return (
      <>
        <section className="console-stats">
          <div className="console-stat"><b>{sistem ? sistem.totalOrder : '…'}</b><span>Total pesanan</span></div>
          <div className="console-stat"><b>{sistem ? sistem.orderHariIni : '…'}</b><span>Pesanan hari ini (semua warung)</span></div>
          <div className="console-stat highlight"><b>{sistem ? formatRupiah(sistem.pembayaranHariIni) : '…'}</b><span>Pembayaran tercatat hari ini</span></div>
          <div className="console-stat"><b>{sistem ? sistem.totalProfil : '…'}</b><span>Total akun tim</span></div>
          <div className="console-stat"><b>{stats.tanpa}</b><span>Warung tanpa langganan</span></div>
          <div className="console-stat"><b>{stats.expiring}</b><span>Berakhir ≤ 7 hari</span></div>
        </section>

        <div className="console-two">
          <section className="console-card">
            <h3>🛠️ Pemeliharaan</h3>
            <p className="console-note">
              Kedaluwarsa otomatis berjalan setiap Konsol Platform dibuka. Tombol ini memeriksanya sekarang juga
              (langganan <em>aktif/trial</em> yang lewat masa → <em>jatuh_tempo</em>).
            </p>
            <button className="btn-primary" disabled={!supabase || busy} onClick={() => void jalankanKedaluwarsa()}>
              ⏰ Jalankan kedaluwarsa sekarang
            </button>
          </section>

          <section className="console-card">
            <h3>🔐 Keamanan &amp; layanan</h3>
            <ul className="console-plan-fitur">
              <li>🛡️ RLS per peran aktif (owner/kasir/dapur/platform_admin)</li>
              <li>⚡ Realtime sinkron antar-perangkat aktif</li>
              <li>🔑 Autentikasi Supabase (email) + konfirmasi otomatis (mode demo)</li>
              <li>📦 Database Postgres multi-tenant dengan migrasi terversi (0001–0008)</li>
            </ul>
            {projectRef && (
              <p>
                <a className="btn-secondary" href={`https://supabase.com/dashboard/project/${projectRef}`} target="_blank" rel="noreferrer">
                  Buka Supabase Dashboard ↗
                </a>
              </p>
            )}
          </section>
        </div>
      </>
    );
  }

  const viewTitle = MENU.find((m) => m.id === view)?.label ?? 'Konsol Platform';

  return (
    <div className="console-wrap">
      <aside className="console-side">
        <div className="console-brand">
          <img src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="Logo WARASAJI" />
          <div>
            <strong>WARASAJI</strong>
            <small>Platform Console</small>
          </div>
        </div>
        <nav className="console-nav">
          {MENU.map((m) => (
            <button key={m.id} type="button" className={view === m.id ? 'on' : ''} onClick={() => setView(m.id)}>
              <span aria-hidden>{m.icon}</span> {m.label}
            </button>
          ))}
        </nav>
        <div className="console-side-foot">
          <span className={`mode-badge ${supabase ? 'live' : ''}`}>{supabase ? '🟢 Live' : '🟠 Demo Lokal'}</span>
          <p className="console-note">Enterprise System Management — khusus super-admin platform. Aplikasi warung tenant tidak memiliki akses ke konsol ini.</p>
          <a className="btn-secondary" href={import.meta.env.BASE_URL}>← Ke Hub Warung</a>
          {d.sessionUser && (
            <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>Keluar ({d.sessionUser.email})</button>
          )}
        </div>
      </aside>

      <div className="console-main">
        <header className="console-head">
          <div>
            <h1>{viewTitle}</h1>
            <p>WARASAJI Platform Console • {formatRupiah(stats.mrr)}/bln MRR • {stats.total} warung terdaftar</p>
          </div>
        </header>

        {d.notice && <div className="notice-bar">{d.notice}</div>}
        {!supabase && (
          <p className="adm-warn">Mode Demo Lokal: data di bawah adalah contoh. Hubungkan Supabase (.env) untuk data tenant sungguhan.</p>
        )}
        {d.loading && <p className="kas-empty">Memuat…</p>}

        {view === 'ringkasan' && renderRingkasan()}
        {view === 'warung' && renderWarung()}
        {view === 'langganan' && renderLangganan()}
        {view === 'paket' && renderPaket()}
        {view === 'sistem' && renderSistem()}
      </div>
    </div>
  );
}
