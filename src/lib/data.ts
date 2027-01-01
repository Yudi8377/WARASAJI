export type Role = 'kasir' | 'dapur' | 'owner' | 'platform';
export type OrderStatus = 'baru' | 'dimasak' | 'siap' | 'selesai' | 'batal';

export interface Category {
  id: string;
  nama: string;
  stasiun: string; // 'dapur' | 'bar'
  urutan: number;
}

export interface MenuItem {
  id: string;
  kategori_id: string | null;
  nama: string;
  deskripsi: string | null;
  harga: number;
  harga_modal: number;
  foto_url: string | null;
  emoji: string | null;
  tersedia: boolean;
  terlaris: boolean;
  estimasi_menit: number | null;
  urutan: number;
}

export interface OrderItem {
  id?: string;
  menu_id: string | null;
  nama_snapshot: string;
  harga_snapshot: number;
  qty: number;
  level_pedas: string | null;
  catatan: string | null;
  stasiun: string;
}

export interface Order {
  id: string;
  kode_antrean: string;
  tipe: string;
  no_meja: string | null;
  nama_pemesan: string | null;
  status: OrderStatus;
  subtotal: number;
  diskon: number;
  total: number;
  metode_bayar: string | null;
  kasir_nama: string | null;
  created_at: string;
  items: OrderItem[];
}

export interface Payment {
  id?: string;
  order_id: string;
  metode: string;
  nominal: number;
  uang_dibayar: number | null;
  kembalian: number | null;
  created_at?: string;
}

export const formatRupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

/* ------------------------------------------------------------------ */
/* Data contoh (dipakai pada Mode Demo Lokal; versi SQL ada di        */
/* supabase/seed-contoh.sql dengan isi yang sama)                      */
/* ------------------------------------------------------------------ */

export const seedCategories: Category[] = [
  { id: 'cat-makanan', nama: 'Makanan Berat', stasiun: 'dapur', urutan: 1 },
  { id: 'cat-minuman', nama: 'Minuman', stasiun: 'bar', urutan: 2 },
  { id: 'cat-camilan', nama: 'Camilan', stasiun: 'dapur', urutan: 3 },
];

export const seedMenus: MenuItem[] = [
  { id: 'menu-1', kategori_id: 'cat-makanan', nama: 'Nasi Goreng Spesial', deskripsi: 'Nasi goreng telur + ayam suwir + kerupuk', harga: 15000, harga_modal: 9000, foto_url: null, emoji: '🍛', tersedia: true, terlaris: true, estimasi_menit: 10, urutan: 1 },
  { id: 'menu-2', kategori_id: 'cat-makanan', nama: 'Mie Goreng', deskripsi: 'Mie goreng bumbu warung, telur mata sapi', harga: 13000, harga_modal: 8000, foto_url: null, emoji: '🍜', tersedia: true, terlaris: false, estimasi_menit: 10, urutan: 2 },
  { id: 'menu-3', kategori_id: 'cat-makanan', nama: 'Ayam Geprek', deskripsi: 'Ayam crispy digeprek sambal bawang', harga: 12000, harga_modal: 7500, foto_url: null, emoji: '🍗', tersedia: true, terlaris: true, estimasi_menit: 12, urutan: 3 },
  { id: 'menu-4', kategori_id: 'cat-makanan', nama: 'Soto Ayam', deskripsi: 'Kuah bening kunyit, soun, telur rebus', harga: 12000, harga_modal: 7000, foto_url: null, emoji: '🍲', tersedia: true, terlaris: false, estimasi_menit: 8, urutan: 4 },
  { id: 'menu-5', kategori_id: 'cat-makanan', nama: 'Bakso Sapi', deskripsi: 'Bakso sapi + mie + bihun kuah kaldu', harga: 15000, harga_modal: 9500, foto_url: null, emoji: '🥣', tersedia: true, terlaris: true, estimasi_menit: 10, urutan: 5 },
  { id: 'menu-6', kategori_id: 'cat-makanan', nama: 'Pecel Lele', deskripsi: 'Lele goreng + sambal + lalapan', harga: 14000, harga_modal: 8000, foto_url: null, emoji: '🐟', tersedia: true, terlaris: false, estimasi_menit: 12, urutan: 6 },
  { id: 'menu-7', kategori_id: 'cat-minuman', nama: 'Es Teh Manis', deskripsi: 'Teh melati manis, gelas besar', harga: 5000, harga_modal: 2000, foto_url: null, emoji: '🧋', tersedia: true, terlaris: true, estimasi_menit: 3, urutan: 7 },
  { id: 'menu-8', kategori_id: 'cat-minuman', nama: 'Es Jeruk', deskripsi: 'Jeruk peras segar', harga: 6000, harga_modal: 2500, foto_url: null, emoji: '🍊', tersedia: true, terlaris: false, estimasi_menit: 3, urutan: 8 },
  { id: 'menu-9', kategori_id: 'cat-minuman', nama: 'Kopi Tubruk', deskripsi: 'Kopi tubruk gula aren', harga: 5000, harga_modal: 2000, foto_url: null, emoji: '☕', tersedia: true, terlaris: false, estimasi_menit: 5, urutan: 9 },
  { id: 'menu-10', kategori_id: 'cat-camilan', nama: 'Tempe Mendoan', deskripsi: 'Tempe goreng tepung gurih', harga: 8000, harga_modal: 4000, foto_url: null, emoji: '🍤', tersedia: false, terlaris: false, estimasi_menit: 8, urutan: 10 },
];

/* ------------------------------------------------------------------ */
/* Mode Demo Lokal: localStorage + BroadcastChannel antar-tab          */
/* ------------------------------------------------------------------ */

const LS_KEY = 'warasaji_state_v1';
const SEQ_KEY = 'warasaji_seq_v1';
const CHANNEL = 'warasaji-sync';

export interface LocalState {
  menus: MenuItem[];
  categories: Category[];
  orders: Order[];
  payments: Payment[];
}

export function loadLocal(): LocalState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw) as LocalState;
  } catch {
    /* abaikan, pakai seed */
  }
  return { menus: seedMenus, categories: seedCategories, orders: [], payments: [] };
}

export function saveLocal(state: LocalState, broadcast = true) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    /* storage penuh/tidak tersedia — abaikan untuk demo */
  }
  if (broadcast) {
    try {
      new BroadcastChannel(CHANNEL).postMessage({ type: 'change', at: Date.now() });
    } catch {
      /* BroadcastChannel tidak didukung */
    }
  }
}

export function onLocalChange(cb: () => void): () => void {
  try {
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => cb();
    return () => channel.close();
  } catch {
    return () => undefined;
  }
}

export function nextQueueCode(): string {
  let seq = 1;
  try {
    seq = Number(localStorage.getItem(SEQ_KEY) ?? '0') + 1;
    localStorage.setItem(SEQ_KEY, String(seq));
  } catch {
    seq = Math.floor(Math.random() * 900) + 1;
  }
  return `A-${String(seq).padStart(3, '0')}`;
}

export function elapsedLabel(createdAtIso: string, nowMs: number): string {
  const diff = Math.max(0, nowMs - new Date(createdAtIso).getTime());
  const sec = Math.floor(diff / 1000);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}j ${m % 60}m`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function elapsedMinutes(createdAtIso: string, nowMs: number): number {
  return Math.max(0, (nowMs - new Date(createdAtIso).getTime()) / 60000);
}

export interface Plan {
  id: string;
  nama: string;
  deskripsi: string | null;
  harga_bulan: number;
  harga_tahun: number;
  max_perangkat: number | null;
  fitur: Record<string, unknown>;
  urutan: number;
}

/** Label fitur paket (kunci sesuai kolom plans.fitur di database). */
export const FITUR_LABELS: Record<string, string> = {
  kasir: 'Kasir & dapur bersuara',
  dapur: 'Layar dapur',
  bos: 'Laporan Bos',
  qr_meja: 'Menu QR meja & buku menu',
  laporan_wa: 'Tutup buku via WhatsApp',
  kasbon: 'Kasbon pelanggan',
  inventori: 'Inventori bahan baku',
  stok_hpp: 'Resep & HPP otomatis',
  sdm_payroll: 'SDM & payroll (gaji + kasbon karyawan)',
  crm: 'CRM pelanggan (poin & riwayat)',
  erp_pembelian: 'Pembelian & hutang supplier (ERP-lite)',
  multi_cabang: 'Multi-cabang',
  konsolidasi: 'Laporan konsolidasi semua cabang',
  transfer_stok: 'Transfer stok antar-cabang',
  prioritas_support: 'Support prioritas',
};

/** Tipe data modul Manajemen (Inventori, SDM, CRM, Pembelian) — migrasi 0008. */
export interface Bahan {
  id: string;
  nama: string;
  satuan: string;
  stok: number;
  stok_minimum: number;
  harga_satuan: number;
}

export interface Resep {
  menu_id: string;
  bahan_id: string;
  jumlah: number;
}

export interface Karyawan {
  id: string;
  nama: string;
  peran: string;
  gaji_pokok: number;
  aktif: boolean;
  whatsapp?: string;
}

export interface KasbonKaryawan {
  id: string;
  karyawan_id: string;
  nominal: number;
  keterangan: string;
  dipotong: boolean;
  created_at?: string;
}

export interface Pelanggan {
  id: string;
  nama: string;
  whatsapp: string;
  poin: number;
  catatan: string;
}

export interface KasbonPelanggan {
  id: string;
  nama_pelanggan: string;
  nominal: number;
  lunas: boolean;
  catatan: string;
  created_at?: string;
}

export interface Pembelian {
  id: string;
  pemasok: string;
  keterangan: string;
  bahan_id: string | null;
  jumlah: number;
  total: number;
  jatuh_tempo: string | null;
  lunas: boolean;
  status?: string;
  sumber?: string;
  acara_id?: string | null;
  created_at?: string;
}

export interface Subscription {
  id: string;
  warung_id: string;
  plan_id: string | null;
  status: 'trial' | 'aktif' | 'jatuh_tempo' | 'nonaktif' | 'batal';
  mulai_pada: string;
  trial_berakhir_pada: string | null;
  periode_berakhir_pada: string | null;
  sumber: string;
  catatan: string | null;
  created_at: string;
}

export interface TenantWarung {
  id: string;
  nama: string;
  slug: string | null;
  is_active: boolean;
  alamat?: string | null;
}


export interface AcaraItem {
  menu_id: string | null;
  nama: string;
  qty: number;
}

export interface PesananAcara {
  id: string;
  warung_id?: string;
  pelanggan_id: string | null;
  nama_pelanggan: string;
  whatsapp: string;
  tipe: string;
  nama_acara: string;
  tanggal: string;
  jam_mulai: string | null;
  jam_kirim: string | null;
  lokasi: string;
  jumlah_pax: number;
  harga_per_pax: number;
  total: number;
  dp: number;
  terbayar: number;
  status: string;
  menu_rincian: AcaraItem[];
  seri_id?: string | null;
  catatan: string;
  stok_dipotong?: boolean;
  created_at?: string;
}

export interface KeuanganEntry {
  id: string;
  warung_id?: string;
  tipe: 'masuk' | 'keluar';
  kategori: string;
  jumlah: number;
  tanggal: string;
  metode: string;
  referensi_tipe: string | null;
  referensi_id: string | null;
  catatan: string;
  created_at?: string;
}
