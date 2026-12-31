import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

interface HubApp { href: string; icon: string; title: string; desc: string; tag: string; adminOnly?: boolean }
const APPS: HubApp[] = [
  {
    href: `${import.meta.env.BASE_URL}menu`,
    icon: '🍽️',
    title: 'Menu Pelanggan',
    desc: 'Menu digital untuk meja pelanggan. Pelanggan memilih menu, pesanannya langsung masuk ke dapur.',
    tag: 'Untuk pelanggan • tanpa login',
  },
  {
    href: `${import.meta.env.BASE_URL}kasir`,
    icon: '🧾',
    title: 'Kasir',
    desc: 'Buku menu besar untuk kasir: buat pesanan per meja, kirim ke dapur, lalu terima pembayaran.',
    tag: 'Untuk kasir warung',
  },
  {
    href: `${import.meta.env.BASE_URL}dapur`,
    icon: '👨‍🍳',
    title: 'Dapur',
    desc: 'Layar dapur dengan tiket pesanan besar, timer berwarna, dan bunyi pesanan baru.',
    tag: 'Untuk juru masak',
  },
  {
    href: `${import.meta.env.BASE_URL}bos`,
    icon: '📊',
    title: 'Laporan Bos',
    desc: 'Omzet hari ini & 7 hari, grafik penjualan, menu terlaris, dan transaksi terakhir — untuk pemilik warung.',
    tag: 'Untuk pemilik warung',
  },
  {
    href: `${import.meta.env.BASE_URL}kelola`,
    icon: '🗂️',
    title: 'Manajemen Warung',
    desc: 'Inventori & HPP, SDM & gaji, CRM pelanggan, pembelian supplier, sampai multi-cabang — sesuai paket langganan.',
    tag: 'Fitur paket Pro & Cabang',
  },
  {
    href: `${import.meta.env.BASE_URL}admin`,
    icon: '🗺️',
    title: 'Dashboard Admin',
    desc: 'Panel platform: kelola warung tenant, paket langganan, masa trial, dan MRR WARASAJI.',
    tag: 'Platform Console — khusus super-admin',
    adminOnly: true,
  },
];

export default function HubPage() {
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user?.id;
      if (!uid || !alive) return;
      const { data: prof } = await supabase.from('profiles').select('peran').eq('auth_id', uid).maybeSingle();
      if (alive) setIsPlatformAdmin((prof as { peran?: string } | null)?.peran === 'platform_admin');
    })();
    return () => { alive = false; };
  }, []);
  return (
    <div className="app hub-wrap">
      <header className="hub-head">
        <img className="hub-logo" src={`${import.meta.env.BASE_URL}brand/warasaji-logo-nusantara.png`} alt="Logo WARASAJI" />
        <h1>WARASAJI</h1>
        <p className="hub-tagline">Klik di Kasir • Bunyi di Dapur • Omzet Terpantau</p>
        <p className="hub-sub">
          Warung OS untuk warung-warung Nusantara. Pilih aplikasi yang ingin Anda buka:
        </p>
        <span className={`mode-badge ${supabase ? 'live' : ''}`}>
          {supabase ? '🟢 Supabase Live' : '🟠 Mode Demo Lokal'}
        </span>
      </header>

      <main className="hub-grid">
        {APPS.filter((a) => !a.adminOnly || isPlatformAdmin).map((a) => (
          <a key={a.href} className="hub-card" href={a.href}>
            <span className="hub-card-icon" aria-hidden>{a.icon}</span>
            <span className="hub-card-tag">{a.tag}</span>
            <h2>{a.title}</h2>
            <p>{a.desc}</p>
            <span className="hub-open">Buka aplikasi →</span>
          </a>
        ))}
      </main>

      <a className="hub-wide" href={`${import.meta.env.BASE_URL}app`}>
        <span className="hub-card-icon" aria-hidden>📱</span>
        <span>
          <strong>Aplikasi Lengkap (semua tab)</strong>
          <small>Kasir • Dapur • Owner (MenuSnap & laporan) • Platform — dalam satu aplikasi, plus login & pendaftaran warung.</small>
        </span>
        <span className="hub-open">Buka →</span>
      </a>

      <footer className="hub-foot">
        WARASAJI Warung OS — platform langganan multi-tenant untuk warung Indonesia.
      </footer>
    </div>
  );
}
