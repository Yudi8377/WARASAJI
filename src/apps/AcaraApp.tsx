import { useMemo, useState } from 'react';
import { useWarungData } from '../lib/useWarungData';
import { useKelola } from '../lib/useKelola';
import { useAcara } from '../lib/useAcara';
import { supabase } from '../lib/supabase';
import LoginGate, { RoleGate } from './LoginGate';
import { bolehApp } from '../lib/akses';
import { formatRupiah, type AcaraItem } from '../lib/data';
import {
  TIPE_ACARA,
  labelTipe,
  paxLabel,
  labelStatusAcara,
  hitungKebutuhan,
  barisKePO,
  sisaTagihan,
  persenTerbayar,
  totalEstimasiKekurangan,
  totalKebutuhanBahan,
} from '../lib/acara';

const num = (v: string) => {
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const intVal = (v: string) => Math.round(num(v));
const todayJakarta = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const tambahHari = (tgl: string, hari: number): string => {
  const d = new Date(`${tgl}T00:00:00`);
  d.setDate(d.getDate() + hari);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};
const fmtTgl = (tgl: string) =>
  new Date(`${tgl}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const waLink = (wa: string): string | null => {
  const digits = wa.replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits.startsWith('0') ? `62${digits.slice(1)}` : digits}`;
};
const METODE = ['tunai', 'transfer', 'qris', 'kartu'];

type FilterAcara = 'semua' | 'mendatang' | 'belum' | 'lunas';

/**
 * Event & Catering — pesanan nasi kotak, prasmanan/kondangan, catering rutin,
 * snack box, tumpeng. Terhubung ke CRM, resep/inventori (rencana bahan -> PO),
 * pembelian (PO lunas mendebet kas) dan buku kas (DP/pelunasan tercatat).
 * Dapur membuka halaman ini dalam mode lihat untuk jadwal persiapan.
 */
export default function AcaraApp() {
  const d = useWarungData();
  const k = useKelola(d.warungId);
  const ac = useAcara(d.warungId);

  const [filter, setFilter] = useState<FilterAcara>('semua');
  const [pilihId, setPilihId] = useState<string | null>(null);

  const [form, setForm] = useState({
    pelanggan_id: '',
    nama_pelanggan: '',
    whatsapp: '',
    tipe: 'nasi_kotak',
    nama_acara: '',
    tanggal: todayJakarta(),
    jam_mulai: '',
    jam_kirim: '',
    lokasi: '',
    jumlah_pax: '',
    harga_per_pax: '25000',
    dp: '',
    dp_metode: 'transfer',
    catatan: '',
  });
  const [items, setItems] = useState<AcaraItem[]>([]);
  const [itemMenuId, setItemMenuId] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [seriAktif, setSeriAktif] = useState(false);
  const [seriJumlah, setSeriJumlah] = useState('4');
  const [seriInterval, setSeriInterval] = useState('7');
  const [bayarForm, setBayarForm] = useState({ jumlah: '', metode: 'tunai', jenis: 'dp' as 'dp' | 'pelunasan' | 'bayar' });

  if (supabase && d.authChecked && !d.sessionUser) {
    return <LoginGate title="Event & Catering WARASAJI" subtitle="Nasi kotak, kondangan & catering — DP, rencana bahan, PO, pelunasan" />;
  }
  if (supabase && d.authChecked && d.sessionUser && !bolehApp(d.peran, 'acara')) {
    return <RoleGate peran={d.peran} aplikasi="Event & Catering" />;
  }

  const readOnly = d.peran === 'dapur';
  const hariIni = todayJakarta();

  const terurut = useMemo(
    () =>
      [...ac.acara].sort((a, b2) =>
        a.tanggal === b2.tanggal
          ? (b2.created_at ?? '').localeCompare(a.created_at ?? '')
          : a.tanggal.localeCompare(b2.tanggal),
      ),
    [ac.acara],
  );

  const tampil = useMemo(() => {
    if (filter === 'mendatang') return terurut.filter((a) => a.tanggal >= hariIni && a.status !== 'batal');
    if (filter === 'belum') return terurut.filter((a) => a.status !== 'batal' && sisaTagihan(a) > 0);
    if (filter === 'lunas') return terurut.filter((a) => a.status === 'lunas');
    return terurut;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terurut, filter]);

  const selected = useMemo(
    () =>
      terurut.find((x) => x.id === pilihId) ??
      terurut.find((x) => x.tanggal >= hariIni && x.status !== 'batal') ??
      terurut[0] ??
      null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [terurut, pilihId],
  );

  const needs = useMemo(
    () => (selected ? hitungKebutuhan(selected, k.resep, k.bahan) : []),
    [selected, k.resep, k.bahan],
  );
  const adaKurang = needs.some((r) => r.kurang > 0);
  const poAcara = useMemo(
    () => (selected ? k.pembelian.filter((p) => p.acara_id === selected.id) : []),
    [k.pembelian, selected],
  );
  const kasAcaraIni = useMemo(
    () => (selected ? ac.keuangan.filter((x) => x.referensi_id === selected.id) : []),
    [ac.keuangan, selected],
  );

  const stats = useMemo(() => {
    const aktif = ac.acara.filter((a) => ['baru', 'dp', 'siap'].includes(a.status)).length;
    const piutang = ac.acara
      .filter((a) => a.status !== 'batal' && a.status !== 'lunas')
      .reduce((s, a) => s + sisaTagihan(a), 0);
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const dpBulanIni = ac.keuangan
      .filter((x) => x.tipe === 'masuk' && x.kategori === 'DP Acara' && x.tanggal.startsWith(ym))
      .reduce((s, x) => s + x.jumlah, 0);
    const selesaiBulan = ac.acara.filter(
      (a) => (a.status === 'selesai' || a.status === 'lunas') && a.tanggal.startsWith(ym),
    ).length;
    return { aktif, piutang, dpBulanIni, selesaiBulan };
  }, [ac.acara, ac.keuangan]);

  function tambahItem() {
    const m = d.menus.find((x) => x.id === itemMenuId);
    if (!m) return;
    const qty = num(itemQty);
    if (qty <= 0) return;
    setItems((prev) => [...prev, { menu_id: m.id, nama: m.nama, qty }]);
    setItemQty('1');
  }

  async function submitAcara(e: React.FormEvent) {
    e.preventDefault();
    const pax = intVal(form.jumlah_pax);
    const harga = intVal(form.harga_per_pax);
    if (!form.tanggal || pax <= 0) {
      d.flash('Isi tanggal acara dan jumlah pax/box terlebih dahulu.');
      return;
    }
    const total = pax * harga;
    const dpAwal = intVal(form.dp);
    const seriN = seriAktif ? Math.max(1, intVal(seriJumlah) || 1) : 1;
    const seriId = seriAktif ? `seri-${Date.now()}` : null;
    const base = {
      pelanggan_id: form.pelanggan_id || null,
      nama_pelanggan: form.nama_pelanggan.trim(),
      whatsapp: form.whatsapp.trim(),
      tipe: form.tipe,
      nama_acara: form.nama_acara.trim(),
      jam_mulai: form.jam_mulai || null,
      jam_kirim: form.jam_kirim || null,
      lokasi: form.lokasi.trim(),
      jumlah_pax: pax,
      harga_per_pax: harga,
      total,
      dp: 0,
      terbayar: 0,
      status: 'baru',
      menu_rincian: items,
      seri_id: seriId,
      catatan: form.catatan.trim(),
      stok_dipotong: false,
    };
    let berhasil = 0;
    let idPertama: string | null = null;
    for (let i = 0; i < seriN; i++) {
      const tgl = seriAktif ? tambahHari(form.tanggal, i * (intVal(seriInterval) || 7)) : form.tanggal;
      const id = await ac.buatAcara({ ...base, tanggal: tgl });
      if (!id) continue;
      berhasil += 1;
      if (!idPertama) idPertama = id;
      if (dpAwal > 0 && i === 0) {
        await ac.catatBayar({ ...base, id, tanggal: tgl }, dpAwal, form.dp_metode, 'dp');
      }
    }
    if (berhasil > 0) {
      d.flash(
        `🎉 ${berhasil} pesanan acara tersimpan${seriAktif ? ` (seri ${seriN} pertemuan)` : ''}. Rencana bahan & PO menunggu di panel detail.`,
      );
      setPilihId(idPertama);
      setItems([]);
      setSeriAktif(false);
      setForm((f) => ({ ...f, nama_acara: '', jumlah_pax: '', dp: '', catatan: '', lokasi: '' }));
    } else {
      d.flash('Gagal menyimpan pesanan acara — periksa isian atau izin akun Anda.');
    }
  }

  async function submitBayar(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const j = intVal(bayarForm.jumlah);
    if (j <= 0) {
      d.flash('Isi nominal pembayaran terlebih dahulu.');
      return;
    }
    const ok = await ac.catatBayar(selected, j, bayarForm.metode, bayarForm.jenis);
    if (ok) {
      d.flash(`✅ Pembayaran ${formatRupiah(j)} tercatat di buku kas (Manajemen → Kas & Keuangan).`);
      setBayarForm((f) => ({ ...f, jumlah: '' }));
    } else {
      d.flash('Gagal mencatat pembayaran.');
    }
  }

  async function buatPO() {
    if (!selected) return;
    const rows = barisKePO(needs).map((r) => ({
      ...r,
      namaBahan: needs.find((n) => n.bahan_id === r.bahan_id)?.nama ?? 'Bahan',
    }));
    if (!rows.length) {
      d.flash('Tidak ada kekurangan stok — PO tidak perlu dibuat.');
      return;
    }
    const n = await ac.buatPO(selected, rows);
    if (n > 0) {
      d.flash(`🛒 ${n} PO dibuat berstatus Dipesan. Stok bertambah saat “Terima barang” diklik; pelunasan PO mendebet kas otomatis.`);
      await k.reload();
    } else {
      d.flash('Gagal membuat PO — coba lagi.');
    }
  }

  async function selesaiAcara() {
    if (!selected) return;
    if (!window.confirm(`Tandai acara SELESAI dan potong stok sebesar rencana (${needs.length} bahan)? Stok tidak bisa dikembalikan otomatis.`)) return;
    const ok = await ac.potongStokAcara(selected, needs);
    if (ok) {
      d.flash('✅ Acara selesai — stok dipotong sesuai rencana kebutuhan.');
      await k.reload();
    } else {
      d.flash('Gagal memotong stok.');
    }
  }

  async function ubahStatus(status: string) {
    if (!selected) return;
    const ok = await ac.updateAcara(selected.id, { status });
    d.flash(ok ? `Status acara: ${labelStatusAcara(status)}` : 'Gagal mengubah status.');
  }

  async function hapusAcara() {
    if (!selected) return;
    if (!window.confirm(`Hapus pesanan “${selected.nama_acara || selected.nama_pelanggan}”? Riwayat mutasi kas untuk acara ini tetap tercatat.`)) return;
    const ok = await ac.hapusAcara(selected.id);
    d.flash(ok ? 'Pesanan acara dihapus.' : 'Gagal menghapus (khusus pemilik).');
    if (ok) setPilihId(null);
  }

  const totalPreview = intVal(form.jumlah_pax) * intVal(form.harga_per_pax);
  const bisaBayar = selected && !readOnly && selected.status !== 'lunas' && selected.status !== 'batal';

  return (
    <div className="acara-page">
      <header className="adm-top">
        <div>
          <h1>🎉 Event &amp; Catering</h1>
          <p className="console-note">
            {d.warungName} • {supabase ? '🟢 Live' : '🟠 Demo Lokal'} — nasi kotak, prasmanan kondangan, catering rutin,
            snack box &amp; tumpeng dalam satu alur: DP → rencana bahan → PO otomatis → hari-H → pelunasan.
          </p>
        </div>
        <nav className="adm-top-links">
          <a className="btn-secondary" href={import.meta.env.BASE_URL}>← Semua Aplikasi</a>
          <a className="btn-secondary" href={`${import.meta.env.BASE_URL}kasir`}>🧾 Kasir</a>
          <a className="btn-secondary" href={`${import.meta.env.BASE_URL}dapur`}>👨‍🍳 Dapur</a>
          <a className="btn-secondary" href={`${import.meta.env.BASE_URL}kelola`}>🗂️ Manajemen</a>
        </nav>
      </header>

      {d.notice && <div className="notice-bar">{d.notice}</div>}
      {readOnly && (
        <div className="notice-bar">👀 Mode lihat untuk Dapur — jadwal &amp; rencana bahan saja. Pembuatan pesanan, pembayaran, dan PO dilakukan owner/kasir.</div>
      )}
      {supabase && !d.punyaFitur('inventori') && (
        <div className="notice-bar">
          ℹ️ Paket Anda belum mengaktifkan <strong>Inventori</strong> — rencana bahan &amp; PO memakai data bahan/resep yang ada.
          Paket Pro melengkapi stok + resep + HPP agar hitungan akurat.
        </div>
      )}

      <section className="adm-stats">
        <div className="adm-stat"><b>{stats.aktif}</b><span>Acara aktif (baru/DP/siap)</span></div>
        <div className="adm-stat"><b>{formatRupiah(stats.piutang)}</b><span>Piutang acara belum lunas</span></div>
        <div className="adm-stat"><b>{formatRupiah(stats.dpBulanIni)}</b><span>DP acara diterima bulan ini</span></div>
        <div className="adm-stat"><b>{stats.selesaiBulan}</b><span>Acara selesai bulan ini</span></div>
      </section>

      <div className="acara-grid">
        {!readOnly && (
          <section className="adm-card">
            <h2 className="adm-h2">➕ Pesanan Acara Baru</h2>
            <form className="adm-form" onSubmit={(e) => void submitAcara(e)}>
              <label>
                Jenis acara
                <select
                  value={form.tipe}
                  onChange={(e) => {
                    const t = TIPE_ACARA.find((x) => x.id === e.target.value);
                    setForm({ ...form, tipe: e.target.value, harga_per_pax: t ? String(t.hargaDefault) : form.harga_per_pax });
                  }}
                >
                  {TIPE_ACARA.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </label>
              <label>
                Nama acara
                <input value={form.nama_acara} onChange={(e) => setForm({ ...form, nama_acara: e.target.value })} placeholder="cth: Syukuran rumah baru / Jumat Berkah" />
              </label>
              <label>
                Pelanggan (dari CRM)
                <select
                  value={form.pelanggan_id}
                  onChange={(e) => {
                    const p = k.pelanggan.find((x) => x.id === e.target.value);
                    setForm({
                      ...form,
                      pelanggan_id: e.target.value,
                      nama_pelanggan: p?.nama ?? form.nama_pelanggan,
                      whatsapp: p?.whatsapp ?? form.whatsapp,
                    });
                  }}
                >
                  <option value="">— Pelanggan manual —</option>
                  {k.pelanggan.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
                </select>
              </label>
              <label>
                Nama pelanggan
                <input value={form.nama_pelanggan} onChange={(e) => setForm({ ...form, nama_pelanggan: e.target.value })} placeholder="cth: Bu Ratna" />
              </label>
              <label>
                WhatsApp
                <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder="08xxxxxxxxxx" />
              </label>
              <label>
                Lokasi acara
                <input value={form.lokasi} onChange={(e) => setForm({ ...form, lokasi: e.target.value })} placeholder="cth: Balai RT 03 / Jl. Merdeka No. 8" />
              </label>
              <label>
                Tanggal acara
                <input type="date" required value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />
              </label>
              <label>
                Jam mulai (prasmanan)
                <input type="time" value={form.jam_mulai} onChange={(e) => setForm({ ...form, jam_mulai: e.target.value })} />
              </label>
              <label>
                Jam kirim (nasi kotak)
                <input type="time" value={form.jam_kirim} onChange={(e) => setForm({ ...form, jam_kirim: e.target.value })} />
              </label>
              <label>
                Jumlah {paxLabel(form.tipe)}
                <input inputMode="numeric" required value={form.jumlah_pax} onChange={(e) => setForm({ ...form, jumlah_pax: e.target.value })} placeholder="cth: 150" />
              </label>
              <label>
                Harga per {paxLabel(form.tipe)} (Rp)
                <input inputMode="numeric" value={form.harga_per_pax} onChange={(e) => setForm({ ...form, harga_per_pax: e.target.value })} />
              </label>
              <p className="console-note"><strong>Total: {formatRupiah(totalPreview)}</strong></p>
              <label>
                Uang muka (DP) diterima sekarang (Rp, boleh 0)
                <input inputMode="numeric" value={form.dp} onChange={(e) => setForm({ ...form, dp: e.target.value })} placeholder="cth: 1500000" />
              </label>
              <label>
                Metode DP
                <select value={form.dp_metode} onChange={(e) => setForm({ ...form, dp_metode: e.target.value })}>
                  {METODE.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>

              <div>
                <span className="console-note">Rincian menu (qty = porsi per {paxLabel(form.tipe)}):</span>
                <div className="acara-series" style={{ marginTop: 6 }}>
                  <label>
                    Menu
                    <select value={itemMenuId} onChange={(e) => setItemMenuId(e.target.value)}>
                      <option value="">Pilih menu…</option>
                      {d.menus.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
                    </select>
                  </label>
                  <label>
                    × per {paxLabel(form.tipe)}
                    <input inputMode="decimal" style={{ width: 70 }} value={itemQty} onChange={(e) => setItemQty(e.target.value)} />
                  </label>
                  <button type="button" className="btn-secondary" onClick={tambahItem}>Tambah</button>
                </div>
                {items.length > 0 && (
                  <div className="acara-items">
                    {items.map((it, i) => (
                      <span key={i} className="acara-item-chip">
                        {it.nama} ×{it.qty}
                        <button type="button" aria-label="Hapus" onClick={() => setItems(items.filter((_, j) => j !== i))}>✕</button>
                      </span>
                    ))}
                  </div>
                )}
                <p className="console-note" style={{ marginTop: 6 }}>
                  Kebutuhan bahan dihitung dari <strong>resep menu</strong> di Manajemen → Inventori. Menu tanpa resep tidak ikut terhitung.
                </p>
              </div>

              <label className="trial-check">
                <input type="checkbox" checked={seriAktif} onChange={(e) => setSeriAktif(e.target.checked)} />
                Ini catering rutin / seri pertemuan
              </label>
              {seriAktif && (
                <div className="acara-series">
                  <label>
                    Jumlah pertemuan
                    <input inputMode="numeric" style={{ width: 80 }} value={seriJumlah} onChange={(e) => setSeriJumlah(e.target.value)} />
                  </label>
                  <label>
                    Jarak (hari)
                    <input inputMode="numeric" style={{ width: 80 }} value={seriInterval} onChange={(e) => setSeriInterval(e.target.value)} />
                  </label>
                  <span className="console-note">DP hanya dibukukan pada pertemuan pertama.</span>
                </div>
              )}

              <label>
                Catatan dapur/admin
                <textarea rows={2} value={form.catatan} onChange={(e) => setForm({ ...form, catatan: e.target.value })} placeholder="cth: sambal dipisah, kurir ambil jam 10.30" />
              </label>
              <button className="btn-primary" type="submit">Simpan Pesanan Acara</button>
            </form>
          </section>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="adm-card">
            <h2 className="adm-h2">📋 Daftar Pesanan Acara</h2>
            <div className="adm-form" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {([
                ['semua', 'Semua'], ['mendatang', 'Mendatang'], ['belum', 'Belum Lunas'], ['lunas', 'Lunas'],
              ] as [FilterAcara, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={filter === id ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => setFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {ac.memuat && <p className="console-note">Memuat…</p>}
            <div className="acara-list">
              {tampil.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`acara-card${selected?.id === a.id ? ' on' : ''}`}
                  onClick={() => setPilihId(a.id)}
                >
                  <span className="acara-card-top">
                    <strong>{labelTipe(a.tipe)}</strong>
                    <span className={`adm-chip ${a.status}`}>{labelStatusAcara(a.status)}</span>
                  </span>
                  <span><strong>{a.nama_acara || a.nama_pelanggan || 'Pesanan acara'}</strong></span>
                  <span>
                    📆 {fmtTgl(a.tanggal)}
                    {a.jam_kirim ? ` • kirim ${a.jam_kirim}` : a.jam_mulai ? ` • mulai ${a.jam_mulai}` : ''}
                    {a.lokasi ? ` • 📍 ${a.lokasi}` : ''}
                  </span>
                  <span>👥 {a.jumlah_pax} {paxLabel(a.tipe)} × {formatRupiah(a.harga_per_pax)} = <strong>{formatRupiah(a.total)}</strong></span>
                  <span>Sisa: <strong>{formatRupiah(sisaTagihan(a))}</strong> • terbayar {persenTerbayar(a)}%</span>
                  <span className="acara-progress"><div style={{ width: `${persenTerbayar(a)}%` }} /></span>
                </button>
              ))}
              {tampil.length === 0 && <p className="console-note">Belum ada pesanan acara pada filter ini.</p>}
            </div>
          </section>

          {selected ? (
            <section className="adm-card">
              <h2 className="adm-h2">
                {labelTipe(selected.tipe)} — {selected.nama_acara || selected.nama_pelanggan || 'Pesanan Acara'}{' '}
                <span className={`adm-chip ${selected.status}`}>{labelStatusAcara(selected.status)}</span>
              </h2>

              <div className="acara-kv">
                <div><span>Pelanggan</span><strong>{selected.nama_pelanggan || '—'}</strong>
                  {waLink(selected.whatsapp) && (
                    <> • <a href={waLink(selected.whatsapp) ?? '#'} target="_blank" rel="noreferrer">Chat WA</a></>
                  )}
                </div>
                <div><span>Tanggal</span><strong>{fmtTgl(selected.tanggal)}{selected.jam_kirim ? ` • kirim ${selected.jam_kirim}` : selected.jam_mulai ? ` • mulai ${selected.jam_mulai}` : ''}</strong></div>
                <div><span>Lokasi</span><strong>{selected.lokasi || '—'}</strong></div>
                <div><span>Total</span><strong>{formatRupiah(selected.total)}</strong></div>
                <div><span>Terbayar</span><strong>{formatRupiah(selected.terbayar)}</strong></div>
                <div><span>Sisa tagihan</span><strong>{formatRupiah(sisaTagihan(selected))}</strong></div>
              </div>
              <div className="acara-progress"><div style={{ width: `${persenTerbayar(selected)}%` }} /></div>
              {selected.catatan && <p className="console-note" style={{ marginTop: 8 }}>📝 {selected.catatan}</p>}
              {selected.menu_rincian.length > 0 && (
                <p className="console-note" style={{ marginTop: 6 }}>
                  Rincian: {selected.menu_rincian.map((it) => `${it.nama} ×${it.qty}`).join(' • ')}
                </p>
              )}

              {bisaBayar && (
                <>
                  <h3 className="console-h3">💰 Pembayaran (otomatis masuk buku kas)</h3>
                  <form className="adm-form" onSubmit={(e) => void submitBayar(e)}>
                    <label>
                      Jenis
                      <select value={bayarForm.jenis} onChange={(e) => setBayarForm({ ...bayarForm, jenis: e.target.value as typeof bayarForm.jenis })}>
                        <option value="dp">Uang muka (DP)</option>
                        <option value="bayar">Cicilan</option>
                        <option value="pelunasan">Pelunasan</option>
                      </select>
                    </label>
                    <label>
                      Nominal (Rp)
                      <input inputMode="numeric" value={bayarForm.jumlah} onChange={(e) => setBayarForm({ ...bayarForm, jumlah: e.target.value })} placeholder="cth: 1500000" />
                    </label>
                    <label>
                      Metode
                      <select value={bayarForm.metode} onChange={(e) => setBayarForm({ ...bayarForm, metode: e.target.value })}>
                        {METODE.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </label>
                    <button className="btn-primary" type="submit">Catat Pembayaran</button>
                  </form>
                  <div className="acara-actions" style={{ marginTop: 0 }}>
                    <button type="button" className="btn-secondary" onClick={() => setBayarForm({ jumlah: String(sisaTagihan(selected)), metode: bayarForm.metode, jenis: 'pelunasan' })}>
                      Isi: Lunasi sisa ({formatRupiah(sisaTagihan(selected))})
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => setBayarForm({ jumlah: String(Math.round(sisaTagihan(selected) / 2)), metode: bayarForm.metode, jenis: selected.terbayar === 0 ? 'dp' : 'bayar' })}>
                      Isi: 50% sisa
                    </button>
                  </div>
                </>
              )}

              {kasAcaraIni.length > 0 && (
                <>
                  <h3 className="console-h3">📖 Mutasi kas acara ini</h3>
                  {kasAcaraIni.map((x) => (
                    <p key={x.id} className="console-note" style={{ margin: '2px 0' }}>
                      {x.tanggal} • {x.kategori} • {x.metode} • <strong>+{formatRupiah(x.jumlah)}</strong>
                    </p>
                  ))}
                </>
              )}

              <h3 className="console-h3">🧺 Rencana Kebutuhan Bahan (dari resep)</h3>
              {needs.length === 0 ? (
                <p className="console-note">
                  Belum terhitung — tambahkan menu pada rincian dan pastikan resepnya diatur di Manajemen → Inventori (menu → resep bahan per porsi).
                </p>
              ) : (
                <>
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr><th>Bahan</th><th>Perlu</th><th>Stok</th><th>Kurang</th><th>Estimasi PO</th></tr>
                      </thead>
                      <tbody>
                        {needs.map((r) => (
                          <tr key={r.bahan_id}>
                            <td><strong>{r.nama}</strong> ({r.satuan})</td>
                            <td>{r.perlu} {r.satuan}</td>
                            <td>{r.stok} {r.satuan}</td>
                            <td className={r.kurang > 0 ? 'tagihan-kurang' : undefined}>{r.kurang > 0 ? `${r.kurang} ${r.satuan}` : '✓ cukup'}</td>
                            <td>{r.kurang > 0 ? formatRupiah(r.estimasi) : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="console-note" style={{ marginTop: 8 }}>
                    Nilai seluruh kebutuhan bahan: <strong>{formatRupiah(Math.round(totalKebutuhanBahan(needs)))}</strong> •
                    Estimasi PO dari kekurangan: <strong>{formatRupiah(totalEstimasiKekurangan(needs))}</strong>
                    {selected.stok_dipotong ? ' • Stok sudah dipotong saat acara selesai.' : ''}
                  </p>
                </>
              )}

              <h3 className="console-h3">🛒 PO Otomatis dari Kekurangan Stok</h3>
              {!readOnly && (
                <div className="acara-actions" style={{ marginTop: 0, marginBottom: 8 }}>
                  <button type="button" className="btn-primary" disabled={!adaKurang} onClick={() => void buatPO()}>
                    Buat PO dari Kekurangan {!adaKurang ? '(stok cukup)' : ''}
                  </button>
                  <span className="console-note">Alur: PO dibuat (Dipesan) → “Terima barang” menambah stok → “Tandai lunas” mendebet kas otomatis.</span>
                </div>
              )}
              {poAcara.length === 0 ? (
                <p className="console-note">Belum ada PO untuk acara ini.</p>
              ) : (
                poAcara.map((p) => {
                  const b = k.bahan.find((x) => x.id === p.bahan_id);
                  return (
                    <div key={p.id} className="kelola-line">
                      <span>
                        {p.keterangan} • {p.jumlah} {b?.satuan ?? ''} • <strong>{formatRupiah(p.total)}</strong>
                      </span>
                      <span className="kelola-row-actions">
                        {(p.status ?? 'diterima') === 'dipesan' ? (
                          <>
                            <span className="kelola-pill warn">🛒 Dipesan</span>
                            {!readOnly && <button type="button" onClick={() => void k.terimaPembelian(p.id).then(() => k.reload())}>Terima barang</button>}
                          </>
                        ) : (
                          <span className="kelola-pill ok">✅ Diterima</span>
                        )}
                        {p.lunas ? (
                          <span className="kelola-pill ok">Lunas (kas terdebet)</span>
                        ) : !readOnly ? (
                          <button type="button" onClick={() => void k.lunaskanPembelian(p.id).then(() => ac.reload())}>Tandai lunas</button>
                        ) : (
                          <span className="kelola-pill warn">Belum lunas</span>
                        )}
                      </span>
                    </div>
                  );
                })
              )}

              {!readOnly && (
                <>
                  <h3 className="console-h3">🚦 Alur Acara</h3>
                  <div className="acara-actions">
                    {(selected.status === 'baru' || selected.status === 'dp') && (
                      <button type="button" className="btn-secondary" onClick={() => void ubahStatus('siap')}>✅ Tandai Siap Dikerjakan</button>
                    )}
                    {!selected.stok_dipotong && selected.status !== 'selesai' && selected.status !== 'batal' && selected.status !== 'lunas' && (
                      <button type="button" className="btn-primary" onClick={() => void selesaiAcara()}>🍽️ Selesai Acara — Potong Stok</button>
                    )}
                    {selected.status !== 'batal' && selected.status !== 'lunas' && (
                      <button type="button" className="btn-secondary" onClick={() => { if (window.confirm('Batalkan pesanan acara ini?')) void ubahStatus('batal'); }}>🚫 Batalkan</button>
                    )}
                    <button type="button" className="btn-secondary" onClick={() => void hapusAcara()}>🗑️ Hapus</button>
                  </div>
                  <p className="console-note" style={{ marginTop: 6 }}>
                    “Selesai Acara” mengurangi stok sebesar rencana bahan. Pelunasan dicatat lewat formulir pembayaran (status menjadi Lunas otomatis saat terbayar penuh).
                  </p>
                </>
              )}
            </section>
          ) : (
            <section className="adm-card">
              <h2 className="adm-h2">📋 Detail Acara</h2>
              <p className="console-note">Belum ada pesanan acara. Buat pesanan pertama lewat formulir — untuk nasi kotak, kondangan/prasmanan, catering rutin, snack box, atau tumpeng.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
