import { useEffect, useMemo, useState } from 'react';
import { useWarungData } from '../lib/useWarungData';
import { supabase } from '../lib/supabase';
import { bolehApp } from '../lib/akses';
import { formatRupiah, type MenuItem } from '../lib/data';
import QRCode from 'qrcode';

const MEJA_OPTIONS = ['Meja 1', 'Meja 2', 'Meja 3', 'Meja 4', 'Meja 5', 'Meja 6', 'Meja 7', 'Meja 8', 'Bawa Pulang'];

function initialMeja(): string {
  const raw = new URLSearchParams(window.location.search).get('meja');
  if (!raw) return 'Meja 1';
  if (/^\d+$/.test(raw.trim())) return `Meja ${raw.trim()}`;
  return raw;
}


interface MemberRow {
  id: string;
  nama: string;
  email: string | null;
  peran: string;
  auth_id: string | null;
}

interface TrackedOrder {
  status: string;
  no_meja: string | null;
  tipe: string;
  total: number;
  items: { nama: string; qty: number }[];
}

const TRACK_LABEL: Record<string, string> = {
  baru: '🔔 Diterima dapur — sedang diantre',
  dimasak: '👨‍🍳 Sedang dimasak',
  siap: '✅ Siap! Silakan diambil',
  selesai: 'Selesai — selamat menikmati',
  batal: 'Dibatalkan',
};

function QrImg({ url, className }: { url: string; className?: string }) {
  const [src, setSrc] = useState<string>('');
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url, { width: 360, margin: 1 })
      .then((u) => { if (alive) setSrc(u); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [url]);
  return src ? <img className={className} src={src} alt="QR WARASAJI" /> : <div className={className}>…</div>;
}

function QrCard({ url, label, index }: { url: string; label: string; index: number }) {
  const [src, setSrc] = useState<string>('');
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url, { width: 320, margin: 1 })
      .then((u) => { if (alive) setSrc(u); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [url]);
  return (
    <div className="qr-card">
      <img className="qr-card-logo" src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="" />
      <div className="qr-card-name">{label}</div>
      {src ? <img className="qr-card-img" src={src} alt={`QR Meja ${index}`} /> : <div className="qr-card-loading">…</div>}
      <div className="qr-card-meja">MEJA {index}</div>
      <div className="qr-card-hint">Pindai untuk melihat menu & memesan</div>
    </div>
  );
}

export default function MenuApp() {
  const d = useWarungData();
  const [activeCat, setActiveCat] = useState<string>('all');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [meja, setMeja] = useState<string>(initialMeja());
  const [namaPemesan, setNamaPemesan] = useState('');
  const [catatan, setCatatan] = useState('');
  const [suksesKode, setSuksesKode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [manage, setManage] = useState(false);
  const [qrCount, setQrCount] = useState(8);
  const [qrGenerated, setQrGenerated] = useState(false);
  const [bookGenerated, setBookGenerated] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ nama: '', harga: '', deskripsi: '', kategori_id: '', emoji: '🍽️' });
  const [catForm, setCatForm] = useState({ nama: '', stasiun: 'dapur' });
  const [warungForm, setWarungForm] = useState({ nama: '', alamat: '' });

  useEffect(() => {
    if (manage) setWarungForm({ nama: d.warungName, alamat: d.warungAlamat });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manage]);
  const [memberForm, setMemberForm] = useState({ nama: '', email: '', peran: 'kasir' });
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [trackKode, setTrackKode] = useState(() => {
    try { return localStorage.getItem('warasaji_last_kode') ?? ''; } catch { return ''; }
  });
  const [trackActiveCode, setTrackActiveCode] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);
  const [newMenu, setNewMenu] = useState({ nama: '', harga: '', kategori_id: '', emoji: '🍽️' });

  const categoriesById = useMemo(() => new Map(d.categories.map((c) => [c.id, c])), [d.categories]);
  const visibleMenus = useMemo(
    () =>
      d.menus
        .filter((m) => activeCat === 'all' || m.kategori_id === activeCat)
        .slice()
        .sort((a, b) => a.urutan - b.urutan),
    [d.menus, activeCat],
  );

  const cartLines = useMemo(
    () =>
      d.menus
        .filter((m) => (cart[m.id] ?? 0) > 0)
        .map((m) => ({ menu: m, qty: cart[m.id] })),
    [d.menus, cart],
  );
  const cartCount = cartLines.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cartLines.reduce((s, l) => s + l.qty * l.menu.harga, 0);
  const bawaPulang = meja === 'Bawa Pulang';

  function setQty(menu: MenuItem, qty: number) {
    setCart((prev) => ({ ...prev, [menu.id]: Math.max(0, qty) }));
  }

  async function handlePesan() {
    if (cartLines.length === 0 || busy) return;
    setBusy(true);
    const kode = await d.placePublicOrder(
      cartLines.map((l) => ({ menu: l.menu, qty: l.qty })),
      {
        noMeja: bawaPulang ? undefined : meja,
        namaPemesan: namaPemesan.trim() || undefined,
        tipe: bawaPulang ? 'takeaway' : 'qr_meja',
        catatan: catatan.trim() || undefined,
      },
    );
    setBusy(false);
    if (kode) {
      setSuksesKode(kode);
      setCart({});
      setCatatan('');
      try { localStorage.setItem('warasaji_last_kode', kode); } catch { /* abaikan */ }
      setTrackKode(kode);
      setTrackActiveCode(kode);
      void loadTrackSilent(kode);
    }
  }

  async function handleAddMenu(e: React.FormEvent) {
    e.preventDefault();
    const harga = Number(newMenu.harga);
    if (!newMenu.nama.trim() || !Number.isFinite(harga) || harga <= 0) return;
    await d.addMenu({
      nama: newMenu.nama.trim(),
      harga,
      kategori_id: newMenu.kategori_id || d.categories[0]?.id || null,
      emoji: newMenu.emoji,
    });
    setNewMenu({ nama: '', harga: '', kategori_id: '', emoji: '🍽️' });
  }

  function startEdit(m: MenuItem) {
    setEditId(m.id);
    setEditForm({
      nama: m.nama,
      harga: String(m.harga),
      deskripsi: m.deskripsi ?? '',
      kategori_id: m.kategori_id ?? '',
      emoji: m.emoji ?? '🍽️',
    });
  }

  async function handleEditSave(e: React.FormEvent, m: MenuItem) {
    e.preventDefault();
    const harga = Number(editForm.harga);
    if (!editForm.nama.trim() || !Number.isFinite(harga) || harga < 0) return;
    await d.updateMenu(m, {
      nama: editForm.nama.trim(),
      harga,
      deskripsi: editForm.deskripsi.trim() || null,
      kategori_id: editForm.kategori_id || null,
      emoji: editForm.emoji,
    });
    setEditId(null);
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catForm.nama.trim()) return;
    await d.addCategory(catForm.nama.trim(), catForm.stasiun);
    setCatForm({ nama: '', stasiun: 'dapur' });
  }

  async function handleWarungSave(e: React.FormEvent) {
    e.preventDefault();
    await d.updateWarung({ nama: warungForm.nama, alamat: warungForm.alamat });
  }

  async function loadMembers() {
    if (!supabase || !d.warungId) return;
    const { data } = await supabase
      .from('profiles')
      .select('id, nama, email, peran, auth_id')
      .eq('warung_id', d.warungId);
    if (data) setMembers(data as MemberRow[]);
  }

  useEffect(() => {
    if (manage && supabase) void loadMembers();
  }, [manage, d.warungId]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !d.warungId) return;
    const email = memberForm.email.trim().toLowerCase();
    if (!email) return;
    const { error } = await supabase.from('profiles').insert({
      warung_id: d.warungId,
      nama: memberForm.nama.trim() || 'Anggota',
      email,
      peran: memberForm.peran,
    });
    if (error) {
      d.flash(`Gagal mengundang: ${error.message}`);
      return;
    }
    d.flash(`✅ Undangan untuk ${email} dibuat. Orang tersebut daftar di Aplikasi Lengkap (/app) dengan email ini, lalu masuk — profilnya otomatis tertaut.`);
    setMemberForm({ nama: '', email: '', peran: 'kasir' });
    void loadMembers();
  }

  async function deleteMember(id: string) {
    if (!supabase) return;
    await supabase.from('profiles').delete().eq('id', id);
    void loadMembers();
  }

  async function loadTrackSilent(code: string) {
    const r = await d.getOrderStatus(code);
    if (r) setTracked(r as unknown as TrackedOrder);
  }

  async function loadTrack(code: string) {
    const r = await d.getOrderStatus(code);
    if (!r) {
      setTracked(null);
      d.flash('Kode antrean tidak ditemukan. Periksa lagi ya.');
      return;
    }
    setTracked(r as unknown as TrackedOrder);
  }

  useEffect(() => {
    if (!trackActiveCode) return;
    const t = window.setInterval(() => { void loadTrackSilent(trackActiveCode); }, 5000);
    return () => window.clearInterval(t);
  }, [trackActiveCode]);

  const canManage = !supabase || bolehApp(d.peran, 'bos');

  const qrUrlFor = (n: number) =>
    `${window.location.origin}${import.meta.env.BASE_URL}menu?warung=${encodeURIComponent(d.warungSlug ?? d.warungId ?? '')}&meja=${n}`;
  const warungQrUrl = `${window.location.origin}${import.meta.env.BASE_URL}menu?warung=${encodeURIComponent(d.warungSlug ?? d.warungId ?? '')}`;
  const orphanMenus = d.menus.filter(
    (m) => !m.kategori_id || !d.categories.some((c) => c.id === m.kategori_id),
  );
  const renderBookItems = (items: MenuItem[]) => (
    <div className="book-items">
      {items.map((m) => (
        <div key={m.id} className={`book-item ${m.tersedia ? '' : 'habis'}`}>
          <span className="book-item-emoji">{m.emoji ?? '🍽️'}</span>
          <span className="book-item-info">
            <b>{m.nama}{m.terlaris ? ' ⭐' : ''}</b>
            {m.deskripsi && <small>{m.deskripsi}</small>}
          </span>
          <span className="book-item-price">{m.tersedia ? formatRupiah(m.harga) : 'HABIS'}</span>
        </div>
      ))}
    </div>
  );

  if (d.loading) {
    return (
      <div className="app mnu-wrap">
        <p className="mnu-loading">Memuat menu…</p>
      </div>
    );
  }

  return (
    <div className="app mnu-wrap">
      <header className="mnu-head">
        <img className="mnu-logo" src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="Logo WARASAJI" />
        <div>
          <h1>{d.warungName}</h1>
          <p>Menu Digital • Pesan langsung ke dapur 🍽️</p>
        </div>
        {canManage && (
          <button className={`btn-secondary mnu-manage-btn ${manage ? 'on' : ''}`} onClick={() => setManage((v) => !v)}>
            {manage ? 'Mode Pelanggan' : 'Kelola Menu'}
          </button>
        )}
      </header>

      {d.notice && <div className="notice-bar">{d.notice}</div>}
      {d.antreanOffline > 0 && (
        <div className="notice-bar">
          📴 {d.antreanOffline} pesanan tersimpan offline — akan terkirim otomatis saat sinyal kembali.{' '}
          <button className="btn-secondary" onClick={() => void d.flushAntrean()}>Kirim sekarang</button>
        </div>
      )}

      {suksesKode && (
        <section className="mnu-success">
          <div className="mnu-success-icon">✅</div>
          <h2>Pesanan {suksesKode} diterima!</h2>
          <p>Dapur sedang menyiapkan pesanan Anda. Tunjukkan nomor antrean ini bila ditanya.</p>
          <button className="btn-primary" onClick={() => setSuksesKode(null)}>
            Pesan Lagi
          </button>
        </section>
      )}

      {manage && canManage ? (
        <section className="mnu-admin">
          <h2>Kelola Menu</h2>
          <p className="mnu-admin-note">Aktif/nonaktifkan menu yang habis, ubah harga/nama, atau tambah menu baru. Perubahan langsung tampil di menu pelanggan.</p>
          <form className="mnu-add-form" onSubmit={(e) => void handleWarungSave(e)}>
            <h3>⚙️ Pengaturan Warung</h3>
            <label>
              Nama warung
              <input value={warungForm.nama} onChange={(e) => setWarungForm({ ...warungForm, nama: e.target.value })} placeholder="Nama warung Anda" />
            </label>
            <label>
              Alamat
              <input value={warungForm.alamat} onChange={(e) => setWarungForm({ ...warungForm, alamat: e.target.value })} placeholder="mis. Jl. Merdeka No. 10" />
            </label>
            <button className="btn-primary" type="submit">Simpan Pengaturan</button>
          </form>
          <div className="mnu-admin-list">
            {d.menus.map((m) => (
              <div key={m.id}>
                <div className="mnu-admin-row">
                  <span className="mnu-admin-emoji">{m.emoji ?? '🍽️'}</span>
                  <span className="mnu-admin-name">
                    {m.nama} · {formatRupiah(m.harga)}
                    <small>{categoriesById.get(m.kategori_id ?? '')?.nama ?? 'Tanpa kategori'}</small>
                  </span>
                  <button className="btn-secondary" onClick={() => startEdit(m)}>Ubah</button>
                  <button
                    className={`btn-secondary ${m.tersedia ? '' : 'off'}`}
                    onClick={() => void d.toggleMenu(m)}
                  >
                    {m.tersedia ? 'Tersedia' : 'Habis'}
                  </button>
                </div>
                {editId === m.id && (
                  <form className="menu-edit-form" onSubmit={(e) => void handleEditSave(e, m)}>
                    <label>
                      Nama menu
                      <input value={editForm.nama} onChange={(e) => setEditForm({ ...editForm, nama: e.target.value })} required />
                    </label>
                    <label>
                      Harga (Rp)
                      <input type="number" min={0} value={editForm.harga} onChange={(e) => setEditForm({ ...editForm, harga: e.target.value })} required />
                    </label>
                    <label className="full">
                      Deskripsi
                      <input value={editForm.deskripsi} onChange={(e) => setEditForm({ ...editForm, deskripsi: e.target.value })} placeholder="opsional" />
                    </label>
                    <label>
                      Kategori
                      <select value={editForm.kategori_id} onChange={(e) => setEditForm({ ...editForm, kategori_id: e.target.value })}>
                        <option value="">Tanpa kategori</option>
                        {d.categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.nama}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Emoji
                      <input value={editForm.emoji} onChange={(e) => setEditForm({ ...editForm, emoji: e.target.value })} maxLength={4} />
                    </label>
                    <div className="full qr-controls-btns" style={{ marginTop: 0 }}>
                      <button type="submit" className="btn-primary">Simpan Perubahan</button>
                      <button type="button" className="btn-secondary" onClick={() => setEditId(null)}>Batal</button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
          <form className="mnu-add-form" onSubmit={(e) => void handleAddMenu(e)}>
            <h3>Tambah Menu</h3>
            <label>
              Nama menu
              <input value={newMenu.nama} onChange={(e) => setNewMenu({ ...newMenu, nama: e.target.value })} placeholder="mis. Nasi Padang" required />
            </label>
            <label>
              Harga (Rp)
              <input type="number" min={1} value={newMenu.harga} onChange={(e) => setNewMenu({ ...newMenu, harga: e.target.value })} placeholder="15000" required />
            </label>
            <label>
              Kategori
              <select value={newMenu.kategori_id} onChange={(e) => setNewMenu({ ...newMenu, kategori_id: e.target.value })}>
                <option value="">Otomatis (pertama)</option>
                {d.categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.nama}</option>
                ))}
              </select>
            </label>
            <label>
              Emoji
              <input value={newMenu.emoji} onChange={(e) => setNewMenu({ ...newMenu, emoji: e.target.value })} maxLength={4} />
            </label>
            <button className="btn-primary" type="submit">+ Tambah Menu</button>
          </form>
          <form className="mnu-add-form" onSubmit={(e) => void handleAddCategory(e)}>
            <h3>🗂️ Tambah Kategori</h3>
            <label>
              Nama kategori
              <input required value={catForm.nama} onChange={(e) => setCatForm({ ...catForm, nama: e.target.value })} placeholder="mis. Paket Hemat" />
            </label>
            <label>
              Stasiun
              <select value={catForm.stasiun} onChange={(e) => setCatForm({ ...catForm, stasiun: e.target.value })}>
                <option value="dapur">🍳 Dapur</option>
                <option value="bar">🧋 Bar / Minuman</option>
              </select>
            </label>
            <button className="btn-secondary" type="submit">+ Tambah Kategori</button>
          </form>
          {supabase && (
            <div className="book-controls">
              <h3>👥 Tim Warung (Undang Anggota)</h3>
              <p className="mnu-admin-note">
                Undang kasir/dapur dengan email mereka. Orang tersebut <strong>daftar akun di Aplikasi Lengkap (<a href={`${import.meta.env.BASE_URL}app`}>/app</a>)</strong> memakai
                email yang sama, lalu masuk — profilnya otomatis tertaut ke warung ini dan langsung bisa membuka Kasir/Dapur.
              </p>
              <div className="mnu-admin-list">
                {members.map((mb) => (
                  <div key={mb.id} className="mnu-admin-row">
                    <span className="mnu-admin-emoji">👤</span>
                    <span className="mnu-admin-name">
                      {mb.nama} · {mb.peran}
                      <small>{mb.email ?? 'tanpa email'} • {mb.auth_id ? 'Tertaut ✓' : 'Undangan (belum masuk)'}</small>
                    </span>
                    {!mb.auth_id && (
                      <button className="btn-secondary off" onClick={() => void deleteMember(mb.id)}>Cabut</button>
                    )}
                  </div>
                ))}
                {members.length === 0 && <p className="mnu-admin-note">Belum ada anggota tim.</p>}
              </div>
              <form className="mnu-add-form" onSubmit={(e) => void handleInvite(e)}>
                <label>
                  Nama anggota
                  <input value={memberForm.nama} onChange={(e) => setMemberForm({ ...memberForm, nama: e.target.value })} placeholder="mis. Sari" />
                </label>
                <label>
                  Email
                  <input type="email" required value={memberForm.email} onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })} placeholder="email@anggota.id" />
                </label>
                <label>
                  Peran
                  <select value={memberForm.peran} onChange={(e) => setMemberForm({ ...memberForm, peran: e.target.value })}>
                    <option value="kasir">Kasir</option>
                    <option value="dapur">Dapur</option>
                    <option value="owner">Owner</option>
                  </select>
                </label>
                <button className="btn-primary" type="submit">+ Undang Anggota</button>
              </form>
            </div>
          )}
          <div className="qr-controls">
            <h3>🖨️ Cetak QR Meja</h3>
            <p className="mnu-admin-note">
              Tempel kartu QR di tiap meja. Pelanggan memindai → menu terbuka pada meja tersebut → pesanan langsung ke dapur.
              <strong> QR ini untuk memesan, bukan untuk membayar</strong> — pembayaran tetap di kasir (tunai/QRIS/kasbon/transfer).
            </p>
            <label>
              Jumlah meja
              <input
                type="number"
                min={1}
                max={50}
                value={qrCount}
                onChange={(e) => setQrCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
              />
            </label>
            <div className="qr-controls-btns">
              <button type="button" className="btn-secondary" onClick={() => { setQrGenerated(true); setBookGenerated(false); }}>Tampilkan Kartu QR</button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => { setQrGenerated(true); setBookGenerated(false); window.setTimeout(() => window.print(), 600); }}
              >
                🖨️ Cetak Sekarang
              </button>
            </div>
          </div>
          <div className="book-controls">
            <h3>📖 Cetak Buku Menu</h3>
            <p className="mnu-admin-note">
              Buku menu fisik dari data yang sama dengan menu digital: sampul + halaman terakhir berisi QR warung
              (“pindai untuk memesan dari meja Anda”), tiap kategori satu halaman dengan harga terbaru.
              Buku ini untuk dibaca pelanggan; pemesanan tetap lewat QR — nomor meja dipilih pelanggan di aplikasi,
              atau terkunci bila buku disimpan per-meja dan QR-nya diganti QR meja yang bersangkutan.
            </p>
            <div className="qr-controls-btns">
              <button type="button" className="btn-secondary" onClick={() => { setBookGenerated(true); setQrGenerated(false); }}>Tampilkan Buku Menu</button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => { setBookGenerated(true); setQrGenerated(false); window.setTimeout(() => window.print(), 600); }}
              >
                🖨️ Cetak Buku
              </button>
            </div>
          </div>
          <p className="mnu-admin-note">
            Untuk impor massal dari foto buku menu, gunakan <a href={`${import.meta.env.BASE_URL}app`}>Aplikasi Lengkap → tab Owner → MenuSnap</a>.
          </p>
        </section>
      ) : (
        <>
          <div className="mnu-meja-row" role="tablist" aria-label="Pilih meja">
            {MEJA_OPTIONS.map((m) => (
              <button key={m} className={`mnu-meja-chip ${meja === m ? 'active' : ''}`} onClick={() => setMeja(m)}>
                {m === 'Bawa Pulang' ? '🛍️ Bawa Pulang' : m}
              </button>
            ))}
          </div>

          <div className="mnu-customer-fields">
            <label>
              Nama kamu (opsional)
              <input value={namaPemesan} onChange={(e) => setNamaPemesan(e.target.value)} placeholder="mis. Budi" />
            </label>
            <label>
              Catatan untuk dapur (opsional)
              <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. sambal dipisah" />
            </label>
          </div>

          <nav className="mnu-cats" aria-label="Kategori menu">
            <button className={activeCat === 'all' ? 'active' : ''} onClick={() => setActiveCat('all')}>Semua</button>
            {d.categories.map((c) => (
              <button key={c.id} className={activeCat === c.id ? 'active' : ''} onClick={() => setActiveCat(c.id)}>
                {c.nama}
              </button>
            ))}
          </nav>

          <main className="mnu-grid">
            {visibleMenus.map((m) => {
              const qty = cart[m.id] ?? 0;
              return (
                <article key={m.id} className={`mnu-card ${m.tersedia ? '' : 'habis'}`}>
                  <div className="mnu-card-photo">
                    {m.foto_url ? <img src={m.foto_url} alt={m.nama} /> : <span className="mnu-card-emoji">{m.emoji ?? '🍽️'}</span>}
                    {m.terlaris && <span className="mnu-badge">⭐ Terlaris</span>}
                    {!m.tersedia && <span className="mnu-habis">HABIS</span>}
                  </div>
                  <div className="mnu-card-body">
                    <h3>{m.nama}</h3>
                    {m.deskripsi && <p>{m.deskripsi}</p>}
                    <div className="mnu-card-row">
                      <strong>{formatRupiah(m.harga)}</strong>
                      {qty === 0 ? (
                        <button className="btn-primary mnu-add" disabled={!m.tersedia} onClick={() => setQty(m, 1)}>
                          + Tambah
                        </button>
                      ) : (
                        <span className="mnu-stepper">
                          <button onClick={() => setQty(m, qty - 1)} aria-label="Kurangi">−</button>
                          <b>{qty}</b>
                          <button onClick={() => setQty(m, qty + 1)} aria-label="Tambah">+</button>
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
            {visibleMenus.length === 0 && <p className="mnu-empty">Belum ada menu pada kategori ini.</p>}
          </main>

          <section className="mnu-track">
            <h3>🔎 Lacak Pesanan Saya</h3>
            <div className="mnu-track-row">
              <input
                value={trackKode}
                onChange={(e) => setTrackKode(e.target.value)}
                placeholder="Kode antrean, mis. A-001"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setTrackActiveCode(trackKode.trim().toUpperCase() || null);
                    void loadTrack(trackKode);
                  }
                }}
              />
              <button
                className="btn-primary"
                onClick={() => {
                  setTrackActiveCode(trackKode.trim().toUpperCase() || null);
                  void loadTrack(trackKode);
                }}
              >
                Lacak
              </button>
            </div>
            {tracked && (
              <div className="mnu-track-result">
                <span className={`adm-chip ${tracked.status}`}>{TRACK_LABEL[tracked.status] ?? tracked.status}</span>
                <p>
                  <strong>{trackActiveCode ?? trackKode.toUpperCase()}</strong> •{' '}
                  {tracked.tipe === 'takeaway' ? 'Bawa Pulang' : `Meja ${tracked.no_meja ?? '—'}`} • {formatRupiah(tracked.total)}
                </p>
                <ul>
                  {tracked.items.map((it, i) => (
                    <li key={i}>{it.qty}× {it.nama}</li>
                  ))}
                </ul>
                <p className="mnu-admin-note">Status diperbarui otomatis setiap 5 detik.</p>
              </div>
            )}
          </section>

          {cartCount > 0 && (
            <div className="mnu-cartbar">
              <span className="mnu-cart-summary">
                🛒 {cartCount} item • {bawaPulang ? 'Bawa Pulang' : meja} • <strong>{formatRupiah(cartTotal)}</strong>
              </span>
              <button className="btn-primary mnu-order-btn" disabled={busy} onClick={() => void handlePesan()}>
                {busy ? 'Mengirim…' : '🔔 Pesan ke Dapur'}
              </button>
            </div>
          )}
        </>
      )}

      {qrGenerated && (
        <section className="qr-sheet" aria-label="Kartu QR meja untuk dicetak">
          <div className="qr-grid">
            {Array.from({ length: qrCount }, (_, i) => i + 1).map((n) => (
              <QrCard key={n} index={n} label={d.warungName} url={qrUrlFor(n)} />
            ))}
          </div>
        </section>
      )}

      {bookGenerated && (
        <section className="book-sheet" aria-label="Buku menu untuk dicetak">
          <div className="book-page book-cover">
            <img className="book-cover-logo" src={`${import.meta.env.BASE_URL}brand/warasaji-logo-nusantara.png`} alt="WARASAJI" />
            <h2>{d.warungName}</h2>
            <p className="book-cover-sub">BUKU MENU</p>
            <QrImg url={warungQrUrl} className="book-qr-img" />
            <p className="book-cover-cta">Pindai QR ini dengan HP Anda untuk melihat menu terbaru &amp; memesan dari meja Anda.</p>
            <p className="book-cover-note">Harga di menu digital selalu yang terbaru. Pembayaran di kasir.</p>
          </div>
          {d.categories.map((cat) => {
            const items = d.menus.filter((m) => m.kategori_id === cat.id).slice().sort((a, b) => a.urutan - b.urutan);
            if (items.length === 0) return null;
            return (
              <div key={cat.id} className="book-page">
                <h3 className="book-cat-title">{cat.nama}</h3>
                {renderBookItems(items)}
              </div>
            );
          })}
          {orphanMenus.length > 0 && (
            <div className="book-page">
              <h3 className="book-cat-title">Lainnya</h3>
              {renderBookItems(orphanMenus.slice().sort((a, b) => a.urutan - b.urutan))}
            </div>
          )}
          <div className="book-page book-back">
            <QrImg url={warungQrUrl} className="book-qr-img" />
            <p><strong>Pesan dari meja Anda</strong></p>
            <p>Pindai QR di atas, pilih nomor meja, lalu pesan — makanan langsung disiapkan dapur. Pembayaran di kasir.</p>
            <p className="book-cover-note">Ditenagai WARASAJI — Klik di Kasir • Bunyi di Dapur • Omzet Terpantau</p>
          </div>
        </section>
      )}

      <footer className="mnu-foot">
        Ditenagai <a href={import.meta.env.BASE_URL}>WARASAJI</a> • Klik di Kasir • Bunyi di Dapur • Omzet Terpantau
        {d.warungSlug && <> • Tautan meja: {`${import.meta.env.BASE_URL}menu?warung=${d.warungSlug}&meja=1`}</>}
      </footer>
    </div>
  );
}
