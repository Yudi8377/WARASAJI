import MainApp from './apps/MainApp';
import HubPage from './apps/HubPage';
import MenuApp from './apps/MenuApp';
import KasirApp from './apps/KasirApp';
import DapurApp from './apps/DapurApp';
import AdminApp from './apps/AdminApp';
import BosApp from './apps/BosApp';
import KelolaApp from './apps/KelolaApp';
import AcaraApp from './apps/AcaraApp';
import ResetApp from './apps/ResetApp';
import { SyaratPenggunaan, KebijakanPrivasi } from './apps/LegalPages';

/**
 * Router WARASAJI berdasarkan pathname:
 *   /        Hub semua aplikasi
 *   /menu    Menu pelanggan (QR meja, publik)
 *   /kasir   Aplikasi kasir
 *   /dapur   Layar dapur
 *   /admin   Dashboard super-admin platform
 *   /bos     Laporan pemilik warung
 *   /app     Aplikasi lengkap 4-tab (Kasir • Dapur • Owner • Platform)
 */
export default function App() {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const rawPath = window.location.pathname;
  const path = base && rawPath.startsWith(base) ? rawPath.slice(base.length) || '/' : rawPath;
  if (path.startsWith('/menu')) return <MenuApp />;
  if (path.startsWith('/kasir')) return <KasirApp />;
  if (path.startsWith('/dapur')) return <DapurApp />;
  if (path.startsWith('/admin') || path.startsWith('/console')) return <AdminApp />;
  if (path.startsWith('/bos')) return <BosApp />;
  if (path.startsWith('/kelola')) return <KelolaApp />;
  if (path.startsWith('/acara')) return <AcaraApp />;
  if (path.startsWith('/reset')) return <ResetApp />;
  if (path.startsWith('/syarat')) return <SyaratPenggunaan />;
  if (path.startsWith('/privasi')) return <KebijakanPrivasi />;
  if (path.startsWith('/app')) return <MainApp />;
  return <HubPage />;
}
