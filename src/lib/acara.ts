import type { Bahan, KeuanganEntry, Pembelian, PesananAcara, Resep } from './data';

/**
 * Logika inti modul Event & Catering (migrasi 0012) — fungsi MURNI agar bisa diuji:
 * - tipe acara + harga acuan per pax
 * - hitung kebutuhan bahan dari resep menu × jumlah pax × qty per pax
 * - kekurangan stok -> baris PO otomatis
 * - transisi status sesudah pembayaran
 * - helper localStorage mode demo (buku kas + pembelian lintas aplikasi)
 */

export const TIPE_ACARA = [
  { id: 'nasi_kotak', label: '🍱 Nasi Kotak', hargaDefault: 25000, paxLabel: 'box' },
  { id: 'prasmanan', label: '🍽️ Prasmanan / Kondangan', hargaDefault: 45000, paxLabel: 'tamu' },
  { id: 'catering', label: '🍛 Catering Rutin', hargaDefault: 20000, paxLabel: 'porsi' },
  { id: 'snack_box', label: '🧁 Snack Box', hargaDefault: 12000, paxLabel: 'box' },
  { id: 'tumpeng', label: '🎂 Tumpeng', hargaDefault: 350000, paxLabel: 'porsi' },
  { id: 'lainnya', label: '📋 Acara Lainnya', hargaDefault: 0, paxLabel: 'porsi' },
] as const;

export type TipeAcaraId = (typeof TIPE_ACARA)[number]['id'];

export const labelTipe = (t: string): string => TIPE_ACARA.find((x) => x.id === t)?.label ?? t;
export const paxLabel = (t: string): string => TIPE_ACARA.find((x) => x.id === t)?.paxLabel ?? 'porsi';

export const STATUS_ACARA: { id: string; label: string }[] = [
  { id: 'baru', label: '📥 Baru' },
  { id: 'dp', label: '💰 DP Diterima' },
  { id: 'siap', label: '✅ Siap Dikerjakan' },
  { id: 'selesai', label: '🍽️ Acara Selesai' },
  { id: 'lunas', label: '🏁 Lunas' },
  { id: 'batal', label: '🚫 Batal' },
];

export const labelStatusAcara = (s: string): string =>
  STATUS_ACARA.find((x) => x.id === s)?.label ?? s;

export interface BarisKebutuhan {
  bahan_id: string;
  nama: string;
  satuan: string;
  perlu: number;
  stok: number;
  kurang: number;
  harga_satuan: number;
  estimasi: number;
}

const bulat2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Kebutuhan bahan acara = Σ (qty item per pax × jumlah pax × jumlah resep per porsi menu).
 * Item tanpa menu_id (catatan manual) dilewati — tidak punya resep.
 */
export function hitungKebutuhan(
  acara: Pick<PesananAcara, 'jumlah_pax' | 'menu_rincian'>,
  resep: Resep[],
  bahan: Bahan[],
): BarisKebutuhan[] {
  const pax = Math.max(0, acara.jumlah_pax || 0);
  const agg = new Map<string, number>();
  for (const item of acara.menu_rincian ?? []) {
    if (!item.menu_id) continue;
    const porsiMenu = (item.qty ?? 1) * pax;
    if (porsiMenu <= 0) continue;
    for (const r of resep) {
      if (r.menu_id !== item.menu_id) continue;
      agg.set(r.bahan_id, (agg.get(r.bahan_id) ?? 0) + r.jumlah * porsiMenu);
    }
  }
  const rows: BarisKebutuhan[] = [];
  for (const [bahanId, perlu] of agg) {
    const b = bahan.find((x) => x.id === bahanId);
    if (!b) continue;
    const kurang = Math.max(0, perlu - b.stok);
    rows.push({
      bahan_id: bahanId,
      nama: b.nama,
      satuan: b.satuan,
      perlu: bulat2(perlu),
      stok: b.stok,
      kurang: bulat2(kurang),
      harga_satuan: b.harga_satuan || 0,
      estimasi: Math.round(kurang * (b.harga_satuan || 0)),
    });
  }
  rows.sort((a, b2) => b2.kurang - a.kurang || b2.estimasi - a.estimasi);
  return rows;
}

export const totalEstimasiKekurangan = (rows: BarisKebutuhan[]): number =>
  rows.reduce((s, r) => s + r.estimasi, 0);

export const totalKebutuhanBahan = (rows: BarisKebutuhan[]): number =>
  rows.reduce((s, r) => s + r.perlu * (r.harga_satuan || 0), 0);

/** Baris PO siap dibuat dari kekurangan stok. */
export function barisKePO(rows: BarisKebutuhan[]): { bahan_id: string; jumlah: number; total: number }[] {
  return rows
    .filter((r) => r.kurang > 0)
    .map((r) => ({
      bahan_id: r.bahan_id,
      jumlah: Math.ceil(r.kurang * 100) / 100,
      total: r.estimasi,
    }));
}

export const sisaTagihan = (a: Pick<PesananAcara, 'total' | 'terbayar'>): number =>
  Math.max(0, (a.total || 0) - (a.terbayar || 0));

export const persenTerbayar = (a: Pick<PesananAcara, 'total' | 'terbayar'>): number =>
  a.total > 0 ? Math.min(100, Math.round(((a.terbayar || 0) / a.total) * 100)) : 0;

/** Status sesudah pembayaran dicatat: lunas penuh -> lunas; DP pertama dari 'baru' -> 'dp'. */
export function statusSesudahBayar(
  a: Pick<PesananAcara, 'status' | 'total' | 'terbayar'>,
  terbayarBaru: number,
): string {
  if (a.total > 0 && terbayarBaru >= a.total) return 'lunas';
  if (a.status === 'baru' && terbayarBaru > 0) return 'dp';
  return a.status;
}

/* ---------- Mode demo lokal: penyimpanan bersama antar-aplikasi ---------- */

export const LS_ACARA = 'warasaji_acara_v1';
export const LS_KEUANGAN = 'warasaji_keuangan_v1';
export const LS_KELOLA = 'warasaji_kelola_v1';

export function bacaLocal<T>(key: string, def: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : def;
  } catch {
    return def;
  }
}

export function tulisLocal(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* abaikan */
  }
}

const uidLocal = () => `id-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

/** Catat satu mutasi kas ke buku kas lokal (dipakai juga dari useKelola saat PO dilunasi). */
export function catatKeuanganLocal(
  entry: Omit<KeuanganEntry, 'id' | 'created_at'>,
): KeuanganEntry {
  const full: KeuanganEntry = { ...entry, id: uidLocal(), created_at: new Date().toISOString() };
  const list = bacaLocal<KeuanganEntry[]>(LS_KEUANGAN, []);
  tulisLocal(LS_KEUANGAN, [full, ...list]);
  return full;
}

/** Tambah baris pembelian (PO) ke penyimpanan kelola lokal — tanpa mengubah stok (status dipesan). */
export function tambahPembelianLocal(rows: Omit<Pembelian, 'id' | 'created_at'>[]): void {
  interface KelolaLike { pembelian?: Pembelian[] }
  const st = bacaLocal<KelolaLike>(LS_KELOLA, {});
  const baru: Pembelian[] = rows.map((r) => ({ ...r, id: uidLocal(), created_at: new Date().toISOString() }));
  tulisLocal(LS_KELOLA, { ...st, pembelian: [...baru, ...(st.pembelian ?? [])] });
}

/** Kurangi stok bahan di penyimpanan kelola lokal sesuai kebutuhan acara (lantai 0). */
export function kurangStokLocal(rows: BarisKebutuhan[]): void {
  interface KelolaLike { bahan?: Bahan[] }
  const st = bacaLocal<KelolaLike>(LS_KELOLA, {});
  if (!st.bahan) return;
  const perlu = new Map(rows.map((r) => [r.bahan_id, r.perlu]));
  const bahan = st.bahan.map((b) =>
    perlu.has(b.id) ? { ...b, stok: Math.max(0, b.stok - (perlu.get(b.id) ?? 0)) } : b,
  );
  tulisLocal(LS_KELOLA, { ...st, bahan });
}
