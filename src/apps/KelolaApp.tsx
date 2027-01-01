import { useEffect, useMemo, useState } from 'react';
import { useWarungData } from '../lib/useWarungData';
import { useKelola } from '../lib/useKelola';
import { useAcara } from '../lib/useAcara';
import { supabase } from '../lib/supabase';
import LoginGate, { RoleGate } from './LoginGate';
import { bolehApp } from '../lib/akses';
import { FITUR_LABELS, formatRupiah } from '../lib/data';

type TabId = 'inventori' | 'sdm' | 'crm' | 'erp' | 'cabang' | 'kas';

const TABS: { id: TabId; label: string; fitur: string; paket: string; kunciHint: string }[] = [
  { id: 'inventori', label: '📦 Inventori & HPP', fitur: 'inventori', paket: 'Pro', kunciHint: 'Stok bahan, resep menu, HPP & margin otomatis.' },
  { id: 'sdm', label: '👥 SDM & Gaji', fitur: 'sdm_payroll', paket: 'Pro', kunciHint: 'Data karyawan, gaji pokok, kasbon & potong gaji (payroll).' },
  { id: 'crm', label: '🎯 Pelanggan (CRM)', fitur: 'crm', paket: 'Pro', kunciHint: 'Database pelanggan, poin loyalitas, chat WhatsApp & kasbon.' },
  { id: 'erp', label: '🧾 Pembelian & ERP', fitur: 'erp_pembelian', paket: 'Pro', kunciHint: 'Pencatatan pembelian, hutang supplier & jatuh tempo.' },
  { id: 'cabang', label: '🏪 Cabang', fitur: 'multi_cabang', paket: 'Cabang', kunciHint: 'Banyak outlet dalam satu jaringan + laporan konsolidasi.' },
  { id: 'kas', label: '💰 Kas & Keuangan', fitur: 'kasir', paket: 'Semua paket', kunciHint: 'Buku arus kas: penjualan kasir, DP & pelunasan acara, pembelian, dan catatan manual.' },
];

const num = (v: string) => {
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const intVal = (v: string) => Math.round(num(v));

export default function KelolaApp() {
  const d = useWarungData();
  const k = useKelola(d.warungId);
  const ac = useAcara(d.warungId);
  const [tab, setTab] = useState<TabId>('inventori');

  // Formulir
  const [bahanForm, setBahanForm] = useState({ nama: '', satuan: 'kg', stok: '', stok_minimum: '', harga_satuan: '' });
  const [menuResepId, setMenuResepId] = useState('');
  const [resepDraft, setResepDraft] = useState<Record<string, string>>({});
  const [karyForm, setKaryForm] = useState({ nama: '', peran: 'Kasir', gaji_pokok: '', whatsapp: '' });
  const [kasbonKForm, setKasbonKForm] = useState({ karyawan_id: '', nominal: '', keterangan: '' });
  const [pelForm, setPelForm] = useState({ nama: '', whatsapp: '', catatan: '' });
  const [kasbonPForm, setKasbonPForm] = useState({ nama_pelanggan: '', nominal: '', catatan: '' });
  const [beliForm, setBeliForm] = useState({ pemasok: '', keterangan: '', bahan_id: '', jumlah: '', total: '', jatuh_tempo: '' });
  const [omzetCabang, setOmzetCabang] = useState<Record<string, number>>({});
  const [promoText, setPromoText] = useState('Halo kak {nama}! Di {warung} sedang ada promo spesial hari ini. Yuk mampir!');
  const [transferForm, setTransferForm] = useState({ bahan_id: '', jumlah: '', tujuan: '' });
  const [kasForm, setKasForm] = useState({ tipe: 'masuk', kategori: 'Operasional', jumlah: '', metode: 'tunai', catatan: '' });

  const menuPilihan = useMemo(() => d.menus.find((m) => m.id === menuResepId) ?? d.menus[0], [d.menus, menuResepId]);

  useEffect(() => {
    if (!menuPilihan) return;
    const draft: Record<string, string> = {};
    k.bahan.forEach((b) => {
      const r = k.resep.find((x) => x.menu_id === menuPilihan.id && x.bahan_id === b.id);
      draft[b.id] = r ? String(r.jumlah) : '';
    });
    setResepDraft(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuPilihan?.id, k.bahan.length]);

  const hitungHPP = (menuId: string, draft?: Record<string, string>) => {
    let total = 0;
    k.resep
      .filter((r) => r.menu_id === menuId)
      .forEach((r) => {
        const b = k.bahan.find((x) => x.id === r.bahan_id);
        if (b) total += r.jumlah * b.harga_satuan;
      });
    if (draft) {
      total = 0;
      Object.entries(draft).forEach(([bid, v]) => {
        const b = k.bahan.find((x) => x.id === bid);
        const j = num(v);
        if (b && j > 0) total += j * b.harga_satuan;
      });
    }
    return total;
  };

  // Omzet hari ini per cabang (tab Cabang)
  useEffect(() => {
    if (tab !== 'cabang' || !d.punyaFitur('multi_cabang')) return;
    let alive = true;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (supabase && d.tenants.length > 0) {
      void (async () => {
        const hasil: Record<string, number> = {};
        for (const t of d.tenants) {
          const { data } = await supabase
            .from('orders')
            .select('total')
            .eq('warung_id', t.id)
            .gte('created_at', start.toISOString());
          hasil[t.id] = (data ?? []).reduce((s, o) => s + (o.total ?? 0), 0);
        }
        if (alive) setOmzetCabang(hasil);
      })();
    } else {
      const today = start.toDateString();
      const sum = d.orders
        .filter((o) => new Date(o.created_at).toDateString() === today)
        .reduce((s, o) => s + o.total, 0);
      setOmzetCabang({ [d.warungId ?? 'demo']: sum });
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, d.punyaFitur, d.tenants.length]);

  if (supabase && d.authChecked && !d.sessionUser) {
    return <LoginGate title="Manajemen WARASAJI" subtitle="Inventori, SDM, CRM & pembelian warung Anda" />;
  }

  if (supabase && d.authChecked && d.sessionUser && !bolehApp(d.peran, 'kelola')) {
    return <RoleGate peran={d.peran} aplikasi="Manajemen Warung" />;
  }

  const kasbonKBelum = (karyId: string) =>
    k.kasbonKaryawan.filter((x) => x.karyawan_id === karyId && !x.dipotong).reduce((s, x) => s + x.nominal, 0);
  const totalPiutang = k.kasbon.filter((x) => !x.lunas).reduce((s, x) => s + x.nominal, 0);
  const totalHutangSupplier = k.pembelian.filter((x) => !x.lunas).reduce((s, x) => s + x.total, 0);
  const daftarWarung = d.tenants.length > 0
    ? d.tenants
    : [{ id: d.warungId ?? 'demo', nama: d.warungName, slug: d.warungSlug, is_active: true }];

  const LockCard = ({ paket, hint }: { paket: string; hint: string }) => (
    <div className="kelola-lock">
      <div className="kelola-lock-icon">🔒</div>
      <h3>Fitur paket {paket}</h3>
      <p>{hint}</p>
      <p className="kelola-lock-paket">
        Paket aktif Anda: <strong>{d.paketAktif?.nama ?? 'Starter'}</strong> — naik ke {paket} untuk membuka modul ini.
        Catatan: fitur inti (Menu QR, Kasir, Dapur, Laporan Bos, Kasbon pelanggan dasar) tetap tersedia di semua paket.
      </p>
      <select
        className="kelola-select"
        value={d.paketAktif?.id ?? ''}
        onChange={(e) => d.setPaketPreview(e.target.value || null)}
        aria-label="Pratinjau paket"
      >
        <option value="">Pratinjau: paket sesuai langganan</option>
        {d.plans.map((p) => (
          <option key={p.id} value={p.id}>Pratinjau paket {p.nama}</option>
        ))}
      </select>
    </div>
  );

  function renderInventori() {
    if (!d.punyaFitur('inventori')) return <LockCard paket="Pro" hint={TABS[0].kunciHint} />;
    return (
      <>
        <div className="kelola-grid">
          {k.bahan.map((b) => {
            const menipis = b.stok <= b.stok_minimum;
            return (
              <div key={b.id} className={`kelola-card ${menipis ? 'kelola-card-alert' : ''}`}>
                <div className="kelola-card-head">
                  <strong>{b.nama}</strong>
                  {menipis && <span className="kelola-badge-alert">⚠️ Stok menipis</span>}
                </div>
                <div className="kelola-big">{b.stok} <small>{b.satuan}</small></div>
                <div className="kelola-sub">
                  Min. {b.stok_minimum} {b.satuan} • {formatRupiah(b.harga_satuan)}/{b.satuan}
                </div>
                <div className="kelola-actions">
                  <button type="button" onClick={() => void k.sesuaikanStok(b.id, -1)}>− 1</button>
                  <button type="button" onClick={() => void k.sesuaikanStok(b.id, 1)}>+ 1</button>
                  <button type="button" onClick={() => void k.sesuaikanStok(b.id, 0, b.stok + 10)}>+10</button>
                </div>
              </div>
            );
          })}
          {k.bahan.length === 0 && <p className="kelola-empty">Belum ada bahan. Tambahkan bahan baku pertama Anda.</p>}
        </div>

        <form
          className="kelola-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!bahanForm.nama.trim()) return;
            void k.tambahBahan({
              nama: bahanForm.nama.trim(),
              satuan: bahanForm.satuan || 'pcs',
              stok: num(bahanForm.stok),
              stok_minimum: num(bahanForm.stok_minimum),
              harga_satuan: intVal(bahanForm.harga_satuan),
            });
            setBahanForm({ nama: '', satuan: 'kg', stok: '', stok_minimum: '', harga_satuan: '' });
          }}
        >
          <h3>➕ Tambah bahan baku</h3>
          <div className="kelola-form-row">
            <input placeholder="Nama bahan (cth: Beras)" value={bahanForm.nama} onChange={(e) => setBahanForm({ ...bahanForm, nama: e.target.value })} required />
            <input placeholder="Satuan" value={bahanForm.satuan} onChange={(e) => setBahanForm({ ...bahanForm, satuan: e.target.value })} />
            <input placeholder="Stok awal" inputMode="decimal" value={bahanForm.stok} onChange={(e) => setBahanForm({ ...bahanForm, stok: e.target.value })} />
            <input placeholder="Stok minimum" inputMode="decimal" value={bahanForm.stok_minimum} onChange={(e) => setBahanForm({ ...bahanForm, stok_minimum: e.target.value })} />
            <input placeholder="Harga satuan (Rp)" inputMode="numeric" value={bahanForm.harga_satuan} onChange={(e) => setBahanForm({ ...bahanForm, harga_satuan: e.target.value })} />
            <button type="submit">Tambah</button>
          </div>
        </form>

        <div className="kelola-panel">
          <h3>🍳 Resep &amp; HPP per menu</h3>
          <p className="kelola-note">
            Isi jumlah bahan per porsi. HPP dihitung otomatis dari harga bahan — stok bahan juga berkurang
            otomatis setiap pesanan berisi menu ini terjual.
          </p>
          <div className="kelola-hpp-list">
            {d.menus.map((m) => {
              const hpp = hitungHPP(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`kelola-hpp-item ${menuPilihan?.id === m.id ? 'on' : ''}`}
                  onClick={() => setMenuResepId(m.id)}
                >
                  <span>{m.emoji} {m.nama}</span>
                  <span>
                    {hpp > 0
                      ? <>HPP {formatRupiah(Math.round(hpp))} • margin <strong>{formatRupiah(m.harga - Math.round(hpp))}</strong></>
                      : <em>belum ada resep</em>}
                  </span>
                </button>
              );
            })}
          </div>

          {menuPilihan && (
            <form
              className="kelola-resep-form"
              onSubmit={(e) => {
                e.preventDefault();
                void k.simpanResep(menuPilihan.id, k.bahan.map((b) => ({ bahan_id: b.id, jumlah: num(resepDraft[b.id] ?? '') })));
                d.flash(`🍳 Resep ${menuPilihan.nama} disimpan.`);
              }}
            >
              <h4>Resep {menuPilihan.nama} — harga jual {formatRupiah(menuPilihan.harga)}</h4>
              {k.bahan.map((b) => (
                <label key={b.id} className="kelola-resep-row">
                  <span>{b.nama} ({b.satuan})</span>
                  <input
                    inputMode="decimal"
                    placeholder="0"
                    value={resepDraft[b.id] ?? ''}
                    onChange={(e) => setResepDraft({ ...resepDraft, [b.id]: e.target.value })}
                  />
                </label>
              ))}
              <div className="kelola-sub">
                Perkiraan HPP dari isian: <strong>{formatRupiah(Math.round(hitungHPP(menuPilihan.id, resepDraft)))}</strong>
                {' '}• margin <strong>{formatRupiah(menuPilihan.harga - Math.round(hitungHPP(menuPilihan.id, resepDraft)))}</strong>
              </div>
              <button type="submit" className="kelola-primary">Simpan resep</button>
            </form>
          )}
        </div>
      </>
    );
  }

  function renderSdm() {
    if (!d.punyaFitur('sdm_payroll')) return <LockCard paket="Pro" hint={TABS[1].kunciHint} />;
    const totalGajiBersih = k.karyawan.filter((x) => x.aktif).reduce((s, x) => s + Math.max(0, x.gaji_pokok - kasbonKBelum(x.id)), 0);
    return (
      <>
        <div className="kelola-stat-row">
          <div className="kelola-stat"><span>Karyawan aktif</span><strong>{k.karyawan.filter((x) => x.aktif).length}</strong></div>
          <div className="kelola-stat"><span>Kasbon belum dipotong</span><strong>{formatRupiah(k.kasbonKaryawan.filter((x) => !x.dipotong).reduce((s, x) => s + x.nominal, 0))}</strong></div>
          <div className="kelola-stat"><span>Estimasi gaji bersih</span><strong>{formatRupiah(totalGajiBersih)}</strong></div>
        </div>

        <div className="kelola-grid">
          {k.karyawan.map((x) => (
            <div key={x.id} className={`kelola-card ${x.aktif ? '' : 'kelola-card-off'}`}>
              <div className="kelola-card-head"><strong>{x.nama}</strong><span className="kelola-pill">{x.peran}</span></div>
              <div className="kelola-big">{formatRupiah(x.gaji_pokok)}</div>
              <div className="kelola-sub">
                Kasbon belum dipotong: {formatRupiah(kasbonKBelum(x.id))}<br />
                Bersih diterima: <strong>{formatRupiah(Math.max(0, x.gaji_pokok - kasbonKBelum(x.id)))}</strong>
              </div>
              <div className="kelola-actions">
                <button type="button" onClick={() => void k.toggleKaryawanAktif(x.id)}>{x.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
                {(() => {
                  const slip = `Slip Gaji — ${d.warungName}\nNama: ${x.nama} (${x.peran})\nGaji pokok: ${formatRupiah(x.gaji_pokok)}\nPotong kasbon: ${formatRupiah(kasbonKBelum(x.id))}\nDiterima bersih: ${formatRupiah(Math.max(0, x.gaji_pokok - kasbonKBelum(x.id)))}`;
                  const no = (x.whatsapp ?? '').replace(/\D/g, '');
                  return no ? (
                    <a className="kelola-wa" href={`https://wa.me/${no}?text=${encodeURIComponent(slip)}`} target="_blank" rel="noreferrer">Slip gaji via WA</a>
                  ) : (
                    <button type="button" onClick={() => { void navigator.clipboard?.writeText(slip); d.flash('📋 Slip gaji disalin — tempel ke WhatsApp karyawan.'); }}>Salin slip gaji</button>
                  );
                })()}
              </div>
            </div>
          ))}
        </div>

        <div className="kelola-two">
          <form
            className="kelola-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!karyForm.nama.trim()) return;
              void k.tambahKaryawan({ nama: karyForm.nama.trim(), peran: karyForm.peran, gaji_pokok: intVal(karyForm.gaji_pokok), whatsapp: karyForm.whatsapp.trim() });
              setKaryForm({ nama: '', peran: 'Kasir', gaji_pokok: '', whatsapp: '' });
            }}
          >
            <h3>➕ Tambah karyawan</h3>
            <div className="kelola-form-row col">
              <input placeholder="Nama karyawan" value={karyForm.nama} onChange={(e) => setKaryForm({ ...karyForm, nama: e.target.value })} required />
              <select value={karyForm.peran} onChange={(e) => setKaryForm({ ...karyForm, peran: e.target.value })}>
                {['Owner', 'Kasir', 'Dapur', 'Pelayan', 'Kurir', 'Lainnya'].map((r) => <option key={r}>{r}</option>)}
              </select>
              <input placeholder="Gaji pokok / bulan (Rp)" inputMode="numeric" value={karyForm.gaji_pokok} onChange={(e) => setKaryForm({ ...karyForm, gaji_pokok: e.target.value })} />
              <input placeholder="No. WhatsApp karyawan (untuk slip gaji)" value={karyForm.whatsapp} onChange={(e) => setKaryForm({ ...karyForm, whatsapp: e.target.value })} />
              <button type="submit">Tambah</button>
            </div>
          </form>

          <form
            className="kelola-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!kasbonKForm.karyawan_id || intVal(kasbonKForm.nominal) <= 0) return;
              void k.tambahKasbonKaryawan({ karyawan_id: kasbonKForm.karyawan_id, nominal: intVal(kasbonKForm.nominal), keterangan: kasbonKForm.keterangan });
              setKasbonKForm({ karyawan_id: '', nominal: '', keterangan: '' });
            }}
          >
            <h3>💸 Catat kasbon karyawan</h3>
            <div className="kelola-form-row col">
              <select value={kasbonKForm.karyawan_id} onChange={(e) => setKasbonKForm({ ...kasbonKForm, karyawan_id: e.target.value })} required>
                <option value="">Pilih karyawan…</option>
                {k.karyawan.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
              </select>
              <input placeholder="Nominal (Rp)" inputMode="numeric" value={kasbonKForm.nominal} onChange={(e) => setKasbonKForm({ ...kasbonKForm, nominal: e.target.value })} required />
              <input placeholder="Keterangan (cth: untuk motor)" value={kasbonKForm.keterangan} onChange={(e) => setKasbonKForm({ ...kasbonKForm, keterangan: e.target.value })} />
              <button type="submit">Catat kasbon</button>
            </div>
          </form>
        </div>

        <div className="kelola-panel">
          <h3>📋 Riwayat kasbon karyawan</h3>
          {k.kasbonKaryawan.length === 0 && <p className="kelola-empty">Belum ada kasbon karyawan.</p>}
          {k.kasbonKaryawan.map((x) => (
            <div key={x.id} className="kelola-line">
              <span>{k.karyawan.find((y) => y.id === x.karyawan_id)?.nama ?? '—'} • {formatRupiah(x.nominal)}{x.keterangan ? ` • ${x.keterangan}` : ''}</span>
              {x.dipotong
                ? <span className="kelola-pill ok">Sudah dipotong</span>
                : <button type="button" onClick={() => void k.potongKasbonKaryawan(x.id)}>Potong dari gaji</button>}
            </div>
          ))}
        </div>
      </>
    );
  }

  function renderCrm() {
    if (!d.punyaFitur('crm')) return <LockCard paket="Pro" hint={TABS[2].kunciHint} />;
    return (
      <>
        <div className="kelola-stat-row">
          <div className="kelola-stat"><span>Pelanggan tercatat</span><strong>{k.pelanggan.length}</strong></div>
          <div className="kelola-stat"><span>Total piutang (kasbon)</span><strong>{formatRupiah(totalPiutang)}</strong></div>
          <div className="kelola-stat"><span>Kasbon belum lunas</span><strong>{k.kasbon.filter((x) => !x.lunas).length}</strong></div>
        </div>

        <div className="kelola-panel">
          <h3>📣 Pesan broadcast (template)</h3>
          <p className="kelola-note">Siapkan satu pesan promo, salin, lalu kirim ke pelanggan lewat tombol Chat WA di kartu masing-masing. Kata {'{nama}'} dan {'{warung}'} akan diganti otomatis saat menyalin per pelanggan.</p>
          <textarea className="kelola-broadcast" rows={3} value={promoText} onChange={(e) => setPromoText(e.target.value)} />
          <div className="kelola-actions">
            <button type="button" onClick={() => { void navigator.clipboard?.writeText(promoText); d.flash('📋 Template broadcast disalin.'); }}>Salin template</button>
          </div>
        </div>

        <div className="kelola-grid">
          {k.pelanggan.map((p) => (
            <div key={p.id} className="kelola-card">
              <div className="kelola-card-head"><strong>{p.nama}</strong><span className="kelola-pill">⭐ {p.poin} poin</span></div>
              <div className="kelola-sub">{p.catatan || '—'}{p.whatsapp ? ` • ${p.whatsapp}` : ''}</div>
              <div className="kelola-actions">
                {p.whatsapp && (
                  <a className="kelola-wa" href={`https://wa.me/${p.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">Chat WA</a>
                )}
                <button type="button" onClick={() => void k.ubahPoinPelanggan(p.id, 10)}>+10 poin</button>
                <button type="button" onClick={() => setKasbonPForm({ ...kasbonPForm, nama_pelanggan: p.nama })}>Catat kasbon</button>
              </div>
            </div>
          ))}
          {k.pelanggan.length === 0 && <p className="kelola-empty">Belum ada pelanggan. Tambahkan pelanggan pertama Anda.</p>}
        </div>

        <div className="kelola-two">
          <form
            className="kelola-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!pelForm.nama.trim()) return;
              void k.tambahPelanggan({ nama: pelForm.nama.trim(), whatsapp: pelForm.whatsapp.trim(), catatan: pelForm.catatan.trim() });
              setPelForm({ nama: '', whatsapp: '', catatan: '' });
            }}
          >
            <h3>➕ Tambah pelanggan</h3>
            <div className="kelola-form-row col">
              <input placeholder="Nama pelanggan" value={pelForm.nama} onChange={(e) => setPelForm({ ...pelForm, nama: e.target.value })} required />
              <input placeholder="No. WhatsApp (cth: 62812…)" value={pelForm.whatsapp} onChange={(e) => setPelForm({ ...pelForm, whatsapp: e.target.value })} />
              <input placeholder="Catatan (cth: suka pedas)" value={pelForm.catatan} onChange={(e) => setPelForm({ ...pelForm, catatan: e.target.value })} />
              <button type="submit">Tambah</button>
            </div>
          </form>

          <form
            className="kelola-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!kasbonPForm.nama_pelanggan.trim() || intVal(kasbonPForm.nominal) <= 0) return;
              void k.tambahKasbonPelanggan({ nama_pelanggan: kasbonPForm.nama_pelanggan.trim(), nominal: intVal(kasbonPForm.nominal), catatan: kasbonPForm.catatan.trim() });
              setKasbonPForm({ nama_pelanggan: '', nominal: '', catatan: '' });
            }}
          >
            <h3>📒 Catat kasbon pelanggan</h3>
            <div className="kelola-form-row col">
              <input placeholder="Nama pelanggan" value={kasbonPForm.nama_pelanggan} onChange={(e) => setKasbonPForm({ ...kasbonPForm, nama_pelanggan: e.target.value })} required />
              <input placeholder="Nominal (Rp)" inputMode="numeric" value={kasbonPForm.nominal} onChange={(e) => setKasbonPForm({ ...kasbonPForm, nominal: e.target.value })} required />
              <input placeholder="Catatan" value={kasbonPForm.catatan} onChange={(e) => setKasbonPForm({ ...kasbonPForm, catatan: e.target.value })} />
              <button type="submit">Catat kasbon</button>
            </div>
          </form>
        </div>

        <div className="kelola-panel">
          <h3>📋 Kasbon pelanggan</h3>
          {k.kasbon.length === 0 && <p className="kelola-empty">Belum ada kasbon pelanggan.</p>}
          {k.kasbon.map((x) => (
            <div key={x.id} className="kelola-line">
              <span>{x.nama_pelanggan} • {formatRupiah(x.nominal)}{x.catatan ? ` • ${x.catatan}` : ''}</span>
              {x.lunas
                ? <span className="kelola-pill ok">Lunas</span>
                : <button type="button" onClick={() => void k.lunaskanKasbon(x.id)}>Tandai lunas</button>}
            </div>
          ))}
        </div>
      </>
    );
  }

  function renderErp() {
    if (!d.punyaFitur('erp_pembelian')) return <LockCard paket="Pro" hint={TABS[3].kunciHint} />;
    return (
      <>
        <div className="kelola-stat-row">
          <div className="kelola-stat"><span>Total hutang supplier</span><strong>{formatRupiah(totalHutangSupplier)}</strong></div>
          <div className="kelola-stat"><span>Pembelian tercatat</span><strong>{k.pembelian.length}</strong></div>
          <div className="kelola-stat"><span>Belum lunas</span><strong>{k.pembelian.filter((x) => !x.lunas).length}</strong></div>
        </div>
        <p className="kelola-note">
          Setiap pembelian yang memilih bahan akan langsung menambah stok inventori. Jatuh tempo membantu
          Anda tidak terlupa membayar pemasok.
        </p>

        <form
          className="kelola-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!beliForm.keterangan.trim()) return;
            void k.tambahPembelian({
              pemasok: beliForm.pemasok.trim(),
              keterangan: beliForm.keterangan.trim(),
              bahan_id: beliForm.bahan_id || null,
              jumlah: num(beliForm.jumlah),
              total: intVal(beliForm.total),
              jatuh_tempo: beliForm.jatuh_tempo || null,
              lunas: false,
            });
            setBeliForm({ pemasok: '', keterangan: '', bahan_id: '', jumlah: '', total: '', jatuh_tempo: '' });
          }}
        >
          <h3>➕ Catat pembelian</h3>
          <div className="kelola-form-row">
            <input placeholder="Pemasok (cth: Toko Beras Jaya)" value={beliForm.pemasok} onChange={(e) => setBeliForm({ ...beliForm, pemasok: e.target.value })} />
            <input placeholder="Keterangan (cth: beras 25kg)" value={beliForm.keterangan} onChange={(e) => setBeliForm({ ...beliForm, keterangan: e.target.value })} required />
            <select value={beliForm.bahan_id} onChange={(e) => setBeliForm({ ...beliForm, bahan_id: e.target.value })}>
              <option value="">Tanpa bahan…</option>
              {k.bahan.map((b) => <option key={b.id} value={b.id}>{b.nama}</option>)}
            </select>
            <input placeholder="Jumlah" inputMode="decimal" value={beliForm.jumlah} onChange={(e) => setBeliForm({ ...beliForm, jumlah: e.target.value })} />
            <input placeholder="Total (Rp)" inputMode="numeric" value={beliForm.total} onChange={(e) => setBeliForm({ ...beliForm, total: e.target.value })} />
            <input type="date" value={beliForm.jatuh_tempo} onChange={(e) => setBeliForm({ ...beliForm, jatuh_tempo: e.target.value })} />
            <button type="submit">Catat</button>
          </div>
        </form>

        <div className="kelola-panel">
          <h3>📋 Riwayat pembelian</h3>
          {k.pembelian.length === 0 && <p className="kelola-empty">Belum ada pembelian tercatat.</p>}
          {k.pembelian.map((x) => (
            <div key={x.id} className="kelola-line">
              <span>
                {x.keterangan} {x.pemasok ? `• ${x.pemasok}` : ''} • {formatRupiah(x.total)}
                {x.jatuh_tempo ? ` • tempo ${x.jatuh_tempo}` : ''}
              </span>
              <span className="kelola-row-actions">
                {x.acara_id && <span className="kelola-pill">🎉 Dari Acara</span>}
                {(x.status ?? 'diterima') === 'dipesan' ? (
                  <>
                    <span className="kelola-pill warn">🛒 Dipesan (stok belum masuk)</span>
                    <button type="button" onClick={() => void k.terimaPembelian(x.id)}>Terima barang</button>
                  </>
                ) : (
                  <span className="kelola-pill ok">✅ Barang diterima</span>
                )}
                {x.lunas
                  ? <span className="kelola-pill ok">Lunas</span>
                  : <button type="button" onClick={() => void k.lunaskanPembelian(x.id)}>Tandai lunas</button>}
              </span>
            </div>
          ))}
        </div>
      </>
    );
  }

  function renderKas() {
    if (!d.punyaFitur('kasir')) return <LockCard paket="Pro" hint={TABS[5].kunciHint} />;
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const bulanIni = ac.keuangan.filter((x) => x.tanggal.startsWith(ym));
    const masuk = bulanIni.filter((x) => x.tipe === 'masuk').reduce((s, x) => s + x.jumlah, 0);
    const keluar = bulanIni.filter((x) => x.tipe === 'keluar').reduce((s, x) => s + x.jumlah, 0);
    const saldoSemua = ac.keuangan.reduce((s, x) => s + (x.tipe === 'masuk' ? x.jumlah : -x.jumlah), 0);
    const piutangAcara = ac.acara
      .filter((a) => a.status !== 'batal' && a.status !== 'lunas')
      .reduce((s, a) => s + Math.max(0, a.total - a.terbayar), 0);
    return (
      <>
        <section className="adm-stats">
          <div className="adm-stat"><b>{formatRupiah(masuk)}</b><span>Kas masuk bulan ini (kasir, acara, lain)</span></div>
          <div className="adm-stat"><b>{formatRupiah(keluar)}</b><span>Kas keluar bulan ini (pembelian & operasional)</span></div>
          <div className="adm-stat"><b>{formatRupiah(masuk - keluar)}</b><span>Bersih bulan ini</span></div>
          <div className="adm-stat"><b>{formatRupiah(saldoSemua)}</b><span>Saldo kas tercatat (semua periode)</span></div>
          <div className="adm-stat"><b>{formatRupiah(piutangAcara)}</b><span>Piutang acara belum lunas</span></div>
        </section>

        <div className="kelola-panel">
          <h3>✍️ Catat kas manual</h3>
          <p className="kelola-empty">
            Untuk mutasi di luar kasir/acara/pembelian — mis. sewa tenda, transport, gaji harian lepas.
            Pelunasan PO otomatis masuk sebagai Kas Keluar; DP &amp; pelunasan acara otomatis sebagai Kas Masuk.
          </p>
          <form
            className="adm-form"
            onSubmit={(e) => {
              e.preventDefault();
              const jumlah = intVal(kasForm.jumlah);
              if (jumlah <= 0) return;
              void ac.catatManual({
                tipe: kasForm.tipe === 'keluar' ? 'keluar' : 'masuk',
                kategori: kasForm.kategori.trim() || 'Lainnya',
                jumlah,
                tanggal: new Date().toISOString().slice(0, 10),
                metode: kasForm.metode,
                referensi_tipe: 'manual',
                referensi_id: null,
                catatan: kasForm.catatan.trim(),
              }).then((ok) => {
                if (ok) {
                  d.flash('✅ Mutasi kas tercatat.');
                  setKasForm({ tipe: 'masuk', kategori: 'Operasional', jumlah: '', metode: 'tunai', catatan: '' });
                }
              });
            }}
          >
            <label>
              Jenis
              <select value={kasForm.tipe} onChange={(e) => setKasForm({ ...kasForm, tipe: e.target.value })}>
                <option value="masuk">💵 Kas masuk</option>
                <option value="keluar">💸 Kas keluar</option>
              </select>
            </label>
            <label>
              Kategori
              <input value={kasForm.kategori} onChange={(e) => setKasForm({ ...kasForm, kategori: e.target.value })} placeholder="cth: Operasional / Transport / Lainnya" />
            </label>
            <label>
              Jumlah (Rp)
              <input inputMode="numeric" value={kasForm.jumlah} onChange={(e) => setKasForm({ ...kasForm, jumlah: e.target.value })} placeholder="cth: 500000" />
            </label>
            <label>
              Metode
              <select value={kasForm.metode} onChange={(e) => setKasForm({ ...kasForm, metode: e.target.value })}>
                <option value="tunai">Tunai</option>
                <option value="transfer">Transfer</option>
                <option value="qris">QRIS</option>
                <option value="kartu">Kartu</option>
              </select>
            </label>
            <label>
              Catatan
              <input value={kasForm.catatan} onChange={(e) => setKasForm({ ...kasForm, catatan: e.target.value })} placeholder="Keterangan singkat" />
            </label>
            <button className="btn-primary" type="submit">Catat kas</button>
          </form>
        </div>

        <div className="kelola-panel">
          <h3>📖 Buku kas terakhir</h3>
          {ac.keuangan.length === 0 && <p className="kelola-empty">Belum ada mutasi kas. Lunaskan pesanan di kasir, catat DP acara, atau lunaskan PO — semuanya mengalir ke sini otomatis.</p>}
          {ac.keuangan.slice(0, 25).map((x) => (
            <div key={x.id} className="kelola-line">
              <span>
                {x.tipe === 'masuk' ? '💵' : '💸'} <strong>{x.kategori}</strong> • {x.tanggal} • {x.metode}
                {x.catatan ? ` • ${x.catatan}` : ''}
              </span>
              <span className={x.tipe === 'masuk' ? 'kas-pos' : 'kas-neg'}>
                {x.tipe === 'masuk' ? '+' : '−'}{formatRupiah(x.jumlah)}
              </span>
            </div>
          ))}
        </div>
      </>
    );
  }

  function renderCabang() {
    if (!d.punyaFitur('multi_cabang')) return <LockCard paket="Cabang" hint={TABS[4].kunciHint} />;
    const totalOmzet = Object.values(omzetCabang).reduce((s, v) => s + v, 0);
    return (
      <>
        <div className="kelola-stat-row">
          <div className="kelola-stat"><span>Cabang terhubung</span><strong>{daftarWarung.length}</strong></div>
          <div className="kelola-stat"><span>Total omzet hari ini (semua cabang)</span><strong>{formatRupiah(totalOmzet)}</strong></div>
        </div>
        <div className="kelola-grid">
          {daftarWarung.map((t) => {
            const sub = d.subscriptions.find((s) => s.warung_id === t.id);
            const plan = d.plans.find((p) => p.id === sub?.plan_id);
            return (
              <div key={t.id} className="kelola-card">
                <div className="kelola-card-head"><strong>🏪 {t.nama}</strong><span className="kelola-pill">{plan?.nama ?? '—'}</span></div>
                <div className="kelola-big">{formatRupiah(omzetCabang[t.id] ?? 0)}</div>
                <div className="kelola-sub">Omzet hari ini{t.slug ? ` • ${t.slug}` : ''}</div>
              </div>
            );
          })}
        </div>
        <form
          className="kelola-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const tujuan = daftarWarung.find((t) => t.id === transferForm.tujuan);
            if (!transferForm.bahan_id || !tujuan) return;
            const ok = await k.transferStok(transferForm.bahan_id, num(transferForm.jumlah), tujuan.id, tujuan.nama);
            d.flash(ok ? `✅ Stok ditransfer ke ${tujuan.nama}.` : '⚠️ Transfer gagal — periksa stok & hak akses cabang tujuan.');
            if (ok) setTransferForm({ bahan_id: '', jumlah: '', tujuan: '' });
          }}
        >
          <h3>🔄 Transfer stok antar-cabang</h3>
          <div className="kelola-form-row">
            <select value={transferForm.bahan_id} onChange={(e) => setTransferForm({ ...transferForm, bahan_id: e.target.value })} required>
              <option value="">Pilih bahan dari cabang ini…</option>
              {k.bahan.map((b) => <option key={b.id} value={b.id}>{b.nama} (stok {b.stok} {b.satuan})</option>)}
            </select>
            <input placeholder="Jumlah" inputMode="decimal" value={transferForm.jumlah} onChange={(e) => setTransferForm({ ...transferForm, jumlah: e.target.value })} required />
            <select value={transferForm.tujuan} onChange={(e) => setTransferForm({ ...transferForm, tujuan: e.target.value })} required>
              <option value="">Kirim ke cabang…</option>
              {daftarWarung.filter((t) => t.id !== (d.warungId ?? 'demo')).map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
            </select>
            <button type="submit">Transfer</button>
          </div>
          <p className="kelola-note">Stok berkurang di cabang asal dan bertambah di cabang tujuan (bahan senama dibuat bila belum ada).</p>
        </form>
        <p className="kelola-note">
          Paket Cabang juga mencakup support prioritas.
        </p>
      </>
    );
  }

  return (
    <div className="app">
      <header className="page-head">
        <img src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="Logo WARASAJI" />
        <div>
          <h1>Manajemen Warung</h1>
          <p>
            {d.warungName} • Paket <strong>{d.paketAktif?.nama ?? 'Starter'}</strong>
            {supabase ? ' • 🟢 Supabase Live' : ' • 🟠 Mode Demo Lokal'}
          </p>
        </div>
        <a className="btn-ghost" href={`${import.meta.env.BASE_URL}`}>← Hub</a>
      </header>

      {d.notice && <div className="notice">{d.notice}</div>}
      {k.memuat && <p className="kelola-note">Memuat data manajemen…</p>}

      <nav className="kelola-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'on' : ''}
            onClick={() => setTab(t.id)}
          >
            {t.label}{!d.punyaFitur(t.fitur) ? ' 🔒' : ''}
          </button>
        ))}
      </nav>

      <section className="kelola-plans">
        {d.plans.map((p) => (
          <div key={p.id} className={`kelola-plan ${d.paketAktif?.id === p.id ? 'active' : ''}`}>
            <h4>{p.nama} {d.paketAktif?.id === p.id && <span className="kelola-pill ok">aktif</span>}</h4>
            <div className="kelola-plan-harga">{formatRupiah(p.harga_bulan)}<small>/bln</small></div>
            <ul>
              {Object.entries(FITUR_LABELS)
                .filter(([key]) => p.fitur[key] === true)
                .map(([key, label]) => <li key={key}>✓ {label}</li>)}
              <li>👥 Tim maks {p.fitur.maks_tim === 9999 ? 'tak terbatas' : `${p.fitur.maks_tim ?? '-'} akun`}</li>
              <li>📱 Perangkat maks {p.max_perangkat ?? 'tak terbatas'}</li>
            </ul>
          </div>
        ))}
      </section>

      <main>
        {tab === 'inventori' && renderInventori()}
        {tab === 'sdm' && renderSdm()}
        {tab === 'crm' && renderCrm()}
        {tab === 'erp' && renderErp()}
        {tab === 'kas' && renderKas()}
        {tab === 'cabang' && renderCabang()}
      </main>
    </div>
  );
}
