import { useEffect, useMemo, useState } from 'react';
import { useWarungData } from '../lib/useWarungData';
import { supabase } from '../lib/supabase';
import LoginGate from './LoginGate';
import { formatRupiah, type Subscription, type TenantWarung } from '../lib/data';

const slugify = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'warung';

const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

const endOf = (s: Subscription | undefined) => s?.periode_berakhir_pada ?? s?.trial_berakhir_pada ?? null;

export default function AdminApp() {
  const d = useWarungData();
  const [form, setForm] = useState({ namaWarung: '', namaOwner: '', emailOwner: '', planId: '', trial: true });
  const [busy, setBusy] = useState(false);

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
  }, [d.peran]);

  function effStatus(s?: Subscription): string {
    if (!s) return 'tanpa langganan';
    const end = endOf(s);
    if (end && (s.status === 'aktif' || s.status === 'trial') && +new Date(end) < Date.now()) return 'jatuh_tempo';
    return s.status;
  }

  const stats = useMemo(() => {
    let aktif = 0;
    let trial = 0;
    let mrr = 0;
    let expiring = 0;
    const now = Date.now();
    let churn = 0;
    for (const t of displayTenants) {
      const s = latestSub.get(t.id);
      if (!s) continue;
      const eff = effStatus(s);
      if (eff === 'aktif') {
        aktif += 1;
        mrr += planById.get(s.plan_id ?? '')?.harga_bulan ?? 0;
      }
      if (eff === 'trial') trial += 1;
      const end = endOf(s);
      if (end && (eff === 'aktif' || eff === 'trial')) {
        const diff = +new Date(end) - now;
        if (diff >= 0 && diff <= 7 * 86400000) expiring += 1;
      }
      if (ordersLoaded && (recentOrders.get(t.id) ?? 0) === 0) churn += 1;
    }
    return { total: displayTenants.length, aktif, trial, mrr, expiring, churn };
  }, [displayTenants, latestSub, planById, recentOrders, ordersLoaded]);

  /* ------------------------------ guard ------------------------------ */
  if (supabase && d.authChecked && !d.sessionUser) {
    return <LoginGate title="Dashboard Admin" subtitle="Khusus super-admin platform WARASAJI" />;
  }

  if (supabase && d.authChecked && d.sessionUser && d.peran !== 'platform_admin') {
    return (
      <div className="app auth-wrap">
        <div className="auth-card">
          <h1>Akses Terbatas</h1>
          <p className="auth-tag">
            Dashboard ini khusus <strong>super-admin platform</strong>. Akun Anda ({d.sessionUser.email}) terdaftar sebagai{' '}
            <strong>{d.peran ?? 'anggota warung'}</strong>.
          </p>
          <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>Keluar</button>{' '}
          <a className="btn-primary" href={import.meta.env.BASE_URL}>Ke Semua Aplikasi</a>
          <p className="auth-note">
            Jadikan akun platform-admin lewat SQL Editor (lihat supabase/README.md), lalu masuk kembali.
          </p>
        </div>
      </div>
    );
  }

  /* ------------------------------ aksi ------------------------------ */
  async function perpanjang(t: TenantWarung) {
    const sub = latestSub.get(t.id);
    if (!supabase || !sub || busy) return;
    setBusy(true);
    const now = new Date();
    const cur = endOf(sub) ? new Date(endOf(sub) as string) : now;
    const base = cur > now ? cur : now;
    const end = new Date(base.getTime() + 30 * 86400000);
    const { error } = await supabase
      .from('subscriptions')
      .update({ status: 'aktif', periode_berakhir_pada: end.toISOString(), trial_berakhir_pada: null })
      .eq('id', sub.id);
    setBusy(false);
    if (error) d.flash(`Gagal memperpanjang: ${error.message}`);
    else {
      d.flash(`✅ ${t.nama} diperpanjang s.d. ${fmtDate(end.toISOString())}.`);
      await d.reload();
    }
  }

  async function jadikanTrial(t: TenantWarung) {
    const sub = latestSub.get(t.id);
    if (!supabase || !sub || busy) return;
    setBusy(true);
    const end = new Date(Date.now() + 14 * 86400000);
    const { error } = await supabase
      .from('subscriptions')
      .update({ status: 'trial', trial_berakhir_pada: end.toISOString(), periode_berakhir_pada: null })
      .eq('id', sub.id);
    setBusy(false);
    if (error) d.flash(`Gagal mengubah ke trial: ${error.message}`);
    else {
      d.flash(`✅ ${t.nama} kini trial s.d. ${fmtDate(end.toISOString())}.`);
      await d.reload();
    }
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
      catatan: 'Didaftarkan super-admin via Dashboard Platform',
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

  return (
    <div className="app">
      <header className="kas-head">
        <img src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="Logo WARASAJI" />
        <div>
          <h1>🗺️ Dashboard Admin</h1>
          <p>Platform WARASAJI — kelola tenant & langganan</p>
        </div>
        <span className={`mode-badge ${supabase ? 'live' : ''}`}>{supabase ? '🟢 Live' : '🟠 Demo Lokal'}</span>
        <nav className="kas-links">
          <a className="btn-secondary" href={import.meta.env.BASE_URL}>← Semua Aplikasi</a>
          <a className="btn-secondary" href={`${import.meta.env.BASE_URL}app`}>📱 Aplikasi Lengkap</a>
          {d.sessionUser && (
            <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>Keluar</button>
          )}
        </nav>
      </header>

      {d.notice && <div className="notice-bar">{d.notice}</div>}
      {!supabase && (
        <p className="adm-warn">Mode Demo Lokal: data di bawah adalah contoh. Hubungkan Supabase (.env) untuk data tenant sungguhan.</p>
      )}
      {d.loading && <p className="kas-empty">Memuat…</p>}

      <section className="adm-stats">
        <div className="adm-stat"><b>{stats.total}</b><span>Warung terdaftar</span></div>
        <div className="adm-stat"><b>{stats.aktif}</b><span>Langganan aktif</span></div>
        <div className="adm-stat"><b>{stats.trial}</b><span>Trial berjalan</span></div>
        <div className="adm-stat"><b>{formatRupiah(stats.mrr)}</b><span>MRR (estimasi)</span></div>
        <div className="adm-stat"><b>{stats.expiring}</b><span>Berakhir ≤ 7 hari</span></div>
        <div className="adm-stat"><b>{stats.churn}</b><span>⚠️ Berisiko churn (0 transaksi 7 hari)</span></div>
      </section>

      <section className="adm-card">
        <h2 className="adm-h2">Warung Tenant</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Warung</th>
                <th>Paket</th>
                <th>Status</th>
                <th>Berakhir</th>
                <th>Warung</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {displayTenants.map((t) => {
                const sub = latestSub.get(t.id);
                const plan = planById.get(sub?.plan_id ?? '');
                return (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.nama}</strong>
                      <br />
                      <small>/{t.slug ?? '—'}</small>
                    </td>
                    <td>{plan ? `${plan.nama} • ${formatRupiah(plan.harga_bulan)}/bln` : sub ? '—' : 'Belum ada paket'}</td>
                    <td>
                      {sub ? (
                        <>
                          <span className={`adm-chip ${effStatus(sub)}`}>{effStatus(sub).replace('_', ' ')}</span>
                          {ordersLoaded && (recentOrders.get(t.id) ?? 0) === 0 && (
                            <>
                              <br />
                              <span className="adm-chip churn">⚠️ 0 transaksi 7 hari</span>
                            </>
                          )}
                        </>
                      ) : (
                        <span className="adm-chip">tanpa langganan</span>
                      )}
                    </td>
                    <td>{fmtDate(endOf(sub))}</td>
                    <td>{t.is_active ? <span className="adm-chip aktif">aktif</span> : <span className="adm-chip nonaktif">nonaktif</span>}</td>
                    <td>
                      <div className="adm-actions">
                        <button className="btn-secondary" disabled={!supabase || busy || !sub} onClick={() => void perpanjang(t)}>Perpanjang +30 hari</button>
                        <button className="btn-secondary" disabled={!supabase || busy || !sub} onClick={() => void jadikanTrial(t)}>Trial 14 hari</button>
                        <button className="btn-secondary" disabled={!supabase || busy} onClick={() => void toggleWarungAktif(t)}>
                          {t.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {displayTenants.length === 0 && (
                <tr><td colSpan={6}>Belum ada warung terdaftar.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="adm-card">
        <h2 className="adm-h2">Paket Langganan</h2>
        <div className="adm-plans">
          {d.plans.map((p) => (
            <article key={p.id} className="adm-plan">
              <h3>{p.nama}</h3>
              <p>{p.deskripsi ?? ''}</p>
              <p className="price">{formatRupiah(p.harga_bulan)}<small>/bulan</small></p>
              <p>atau {formatRupiah(p.harga_tahun)}/tahun</p>
              <p>Perangkat: {p.max_perangkat === null ? 'tanpa batas' : `${p.max_perangkat} perangkat`}</p>
            </article>
          ))}
        </div>
        <p className="mnu-admin-note">Ubah harga/kuota paket lewat SQL Editor (tabel <code>plans</code>) — hanya super-admin yang dapat menulis.</p>
      </section>

      <section className="adm-card">
        <h2 className="adm-h2">Daftarkan Warung Baru</h2>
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
            Email pemilik (untuk login & klaim warung)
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
          Pemilik mendaftar/masuk dengan email yang sama persis seperti di atas — profilnya otomatis tertaut (klaim) saat login pertama. Akun login juga bisa dibuat lewat “Daftar Warung Baru” di <a href={`${import.meta.env.BASE_URL}app`}>Aplikasi Lengkap</a>, lalu tautkan
          <code> auth_id</code>-nya ke profil warung ini (lihat <code>supabase/README.md</code>).
        </p>
      </section>
    </div>
  );
}
