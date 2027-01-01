import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { appUtama, bolehApp, hrefApp, labelPeran, LABEL_APP, MENU_HOME, type AppId } from '../lib/akses';

interface HubApp {
  id: AppId;
  icon: string;
  title: string;
  desc: string;
  tag: string;
}

const APPS: HubApp[] = [
  {
    id: 'menu',
    icon: '🍽️',
    title: 'Menu Pelanggan',
    desc: 'Menu digital untuk meja pelanggan. Pelanggan memilih menu, pesanannya langsung masuk ke dapur.',
    tag: 'Untuk pelanggan • tanpa login',
  },
  {
    id: 'kasir',
    icon: '🧾',
    title: 'Kasir',
    desc: 'Buku menu besar untuk kasir: buat pesanan per meja, kirim ke dapur, lalu terima pembayaran.',
    tag: 'Untuk kasir warung',
  },
  {
    id: 'dapur',
    icon: '👨‍🍳',
    title: 'Dapur',
    desc: 'Layar dapur dengan tiket pesanan besar, timer berwarna, dan bunyi pesanan baru.',
    tag: 'Untuk juru masak',
  },
  {
    id: 'bos',
    icon: '📊',
    title: 'Laporan Bos',
    desc: 'Omzet hari ini & 7 hari, grafik penjualan, menu terlaris, dan transaksi terakhir — untuk pemilik warung.',
    tag: 'Untuk pemilik warung',
  },
  {
    id: 'kelola',
    icon: '🗂️',
    title: 'Manajemen Warung',
    desc: 'Inventori & HPP, SDM & gaji, CRM pelanggan, pembelian supplier, sampai multi-cabang — sesuai paket langganan.',
    tag: 'Fitur paket Pro & Cabang',
  },
  {
    id: 'acara',
    icon: '🎉',
    title: 'Event & Catering',
    desc: 'Pesanan nasi kotak, prasmanan kondangan & catering rutin: DP, rencana bahan dari resep, PO otomatis saat stok kurang, sampai pelunasan yang tercatat di kas.',
    tag: 'Untuk owner & kasir • jadwal tampil di dapur',
  },
  {
    id: 'admin',
    icon: '🗺️',
    title: 'Platform Console',
    desc: 'Konsol enterprise super-admin: ringkasan platform, tenant, billing langganan, paket & harga, kesehatan sistem.',
    tag: 'Platform Console — khusus super-admin',
  },
];

interface SesiHub {
  nama: string;
  peran: string;
  warungNama: string;
}

/**
 * Landing page WARASAJI — menu yang tampil menyesuaikan peran pengguna:
 * belum login hanya melihat Menu Pelanggan (+ pintu masuk), sedangkan
 * owner/kasir/dapur/platform_admin hanya melihat aplikasi sesuai haknya.
 * Mode Demo Lokal (tanpa Supabase) tetap menampilkan semua sebagai playground.
 */
export default function HubPage() {
  const [sesi, setSesi] = useState<SesiHub | null>(null);
  const [sudahDiperiksa, setSudahDiperiksa] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user?.id;
      if (!uid) {
        if (alive) setSudahDiperiksa(true);
        return;
      }
      const { data: prof } = await supabase
        .from('profiles')
        .select('nama, peran, warung_id')
        .eq('auth_id', uid)
        .maybeSingle();
      if (!alive) return;
      if (prof) {
        const p = prof as { nama: string; peran: string; warung_id: string };
        const { data: w } = await supabase.from('warungs').select('nama').eq('id', p.warung_id).maybeSingle();
        if (alive) {
          setSesi({
            nama: p.nama,
            peran: p.peran,
            warungNama: (w as { nama?: string } | null)?.nama ?? 'Warung Anda',
          });
        }
      }
      if (alive) setSudahDiperiksa(true);
    })();
    return () => { alive = false; };
  }, []);

  const utama = appUtama(sesi?.peran);

  const visibleApps = useMemo(() => {
    if (!supabase) return APPS;
    if (!sesi) return APPS.filter((a) => a.id === 'menu' || a.id === 'app');
    const urutan = MENU_HOME[sesi.peran] ?? [];
    return APPS
      .filter((a) => bolehApp(sesi.peran, a.id))
      .sort((x, y) => urutan.indexOf(x.id) - urutan.indexOf(y.id));
  }, [sesi]);

  const tampilWideApp = !supabase || !sesi || bolehApp(sesi.peran, 'app');

  return (
    <div className="app hub-wrap">
      <header className="hub-head">
        <img className="hub-logo" src={`${import.meta.env.BASE_URL}brand/warasaji-logo-nusantara.png`} alt="Logo WARASAJI" />
        <h1>WARASAJI</h1>
        <p className="hub-tagline">Klik di Kasir • Bunyi di Dapur • Omzet Terpantau</p>
        {sesi ? (
          <p className="hub-greet">
            Halo, <strong>{sesi.nama}</strong> 👋
            <br />
            <span>
              {labelPeran(sesi.peran)} di <strong>{sesi.warungNama}</strong> — berikut aplikasi sesuai peran Anda.
            </span>
          </p>
        ) : (
          <p className="hub-sub">
            Warung OS untuk warung-warung Nusantara. Pilih aplikasi yang ingin Anda buka:
          </p>
        )}
        <span className={`mode-badge ${supabase ? 'live' : ''}`}>
          {supabase ? '🟢 Supabase Live' : '🟠 Mode Demo Lokal'}
        </span>
        {supabase && sesi && (
          <button className="btn-secondary" onClick={() => void supabase?.auth.signOut().then(() => window.location.reload())}>
            Keluar
          </button>
        )}
      </header>

      {sudahDiperiksa && (
        <>
          <main className="hub-grid">
            {visibleApps.map((a) => (
              <a
                key={a.id}
                className={`hub-card ${utama === a.id ? 'hub-card-primary' : ''}`}
                href={hrefApp(a.id)}
              >
                <span className="hub-card-icon" aria-hidden>{a.icon}</span>
                <span className="hub-card-tag">{a.tag}</span>
                {utama === a.id && <span className="hub-primary-badge">★ Aplikasi utama Anda</span>}
                <h2>{a.title}</h2>
                <p>{a.desc}</p>
                <span className="hub-open">Buka aplikasi →</span>
              </a>
            ))}
          </main>

          {tampilWideApp && (
            <a className="hub-wide" href={hrefApp('app')}>
              <span className="hub-card-icon" aria-hidden>📱</span>
              <span>
                <strong>{sesi ? 'Aplikasi Lengkap (semua tab sesuai peran Anda)' : 'Masuk / Daftar Warung Baru'}</strong>
                <small>
                  {sesi
                    ? `Kasir • Dapur • Owner — tab yang tampil disesuaikan peran ${labelPeran(sesi.peran)} Anda.`
                    : 'Tim warung: masuk dengan akun Anda untuk membuka aplikasi sesuai peran, atau daftarkan warung baru.'}
                </small>
              </span>
              <span className="hub-open">{sesi ? 'Buka →' : 'Masuk →'}</span>
            </a>
          )}

          {supabase && !sesi && (
            <p className="hub-note">
              Anda melihat sebagai pelanggan. Aplikasi Kasir, Dapur, Laporan Bos, dan Manajemen hanya tampil
              setelah masuk dengan akun tim warung.
            </p>
          )}
          {supabase && sesi && utama && (
            <p className="hub-note">
              Aplikasi utama peran {labelPeran(sesi.peran)} adalah <strong>{LABEL_APP[utama]}</strong> — kartu lain
              di atas sesuai hak akses Anda.
            </p>
          )}
        </>
      )}

      <footer className="hub-foot">
        WARASAJI Warung OS — platform langganan multi-tenant untuk warung Indonesia.
      </footer>
    </div>
  );
}
