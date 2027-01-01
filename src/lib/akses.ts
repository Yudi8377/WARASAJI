/**
 * Hak akses tampilan per peran (UI) — melengkapi RLS per peran di database.
 * Mode Demo Lokal (tanpa Supabase) tidak terikat aturan ini agar tetap
 * bisa dicoba sebagai semua persona.
 */

export type AppId = 'menu' | 'kasir' | 'dapur' | 'bos' | 'kelola' | 'acara' | 'app' | 'admin';

export const LABEL_PERAN: Record<string, string> = {
  owner: 'Pemilik (Owner)',
  kasir: 'Kasir',
  dapur: 'Dapur',
  platform_admin: 'Super Admin Platform',
};

/** Urutan aplikasi di landing per peran — yang pertama adalah aplikasi utama. */
export const MENU_HOME: Record<string, AppId[]> = {
  owner: ['bos', 'kelola', 'acara', 'menu', 'kasir', 'dapur', 'app'],
  kasir: ['kasir', 'acara', 'menu', 'app'],
  dapur: ['dapur', 'acara', 'menu', 'app'],
  platform_admin: ['admin', 'bos', 'kelola', 'acara', 'menu', 'kasir', 'dapur', 'app'],
};

export function bolehApp(peran: string | null | undefined, app: AppId): boolean {
  if (!peran) return false;
  return (MENU_HOME[peran] ?? []).includes(app);
}

export function appUtama(peran: string | null | undefined): AppId | null {
  if (!peran) return null;
  return MENU_HOME[peran]?.[0] ?? null;
}

export function labelPeran(peran: string | null | undefined): string {
  if (!peran) return 'Pengguna';
  return LABEL_PERAN[peran] ?? peran;
}

export function hrefApp(app: AppId): string {
  return `${import.meta.env.BASE_URL}${app}`;
}

export const LABEL_APP: Record<AppId, string> = {
  menu: 'Menu Pelanggan',
  kasir: 'Kasir',
  dapur: 'Layar Dapur',
  bos: 'Laporan Bos',
  kelola: 'Manajemen Warung',
  acara: 'Event & Catering',
  app: 'Aplikasi Lengkap',
  admin: 'Platform Console',
};
