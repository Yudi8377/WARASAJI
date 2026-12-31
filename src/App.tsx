import MainApp from './apps/MainApp';
import HubPage from './apps/HubPage';
import MenuApp from './apps/MenuApp';
import KasirApp from './apps/KasirApp';
import DapurApp from './apps/DapurApp';
import AdminApp from './apps/AdminApp';

/**
 * Router WARASAJI berdasarkan pathname:
 *   /        Hub semua aplikasi
 *   /menu    Menu pelanggan (QR meja, publik)
 *   /kasir   Aplikasi kasir
 *   /dapur   Layar dapur
 *   /admin   Dashboard super-admin platform
 *   /app     Aplikasi lengkap 4-tab (Kasir • Dapur • Owner • Platform)
 */
export default function App() {
  const path = window.location.pathname;
  if (path.startsWith('/menu')) return <MenuApp />;
  if (path.startsWith('/kasir')) return <KasirApp />;
  if (path.startsWith('/dapur')) return <DapurApp />;
  if (path.startsWith('/admin')) return <AdminApp />;
  if (path.startsWith('/app')) return <MainApp />;
  return <HubPage />;
}
