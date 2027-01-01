import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { catatKeuanganLocal } from './acara';
import type {
  Bahan,
  Karyawan,
  KasbonKaryawan,
  KasbonPelanggan,
  Pelanggan,
  Pembelian,
  Resep,
} from './data';

/**
 * Hook modul Manajemen: Inventori & resep/HPP, SDM & payroll,
 * CRM pelanggan + kasbon, Pembelian (ERP-lite). Migrasi 0008.
 * - Mode Supabase: tabel ingredients/menu_resep/karyawan/kasbon_karyawan/
 *   pelanggan/kasbon/pembelian dengan RLS per warung.
 * - Mode Demo Lokal: localStorage `warasaji_kelola_v1` dengan seed contoh.
 */

export interface KelolaState {
  bahan: Bahan[];
  resep: Resep[];
  karyawan: Karyawan[];
  kasbonKaryawan: KasbonKaryawan[];
  pelanggan: Pelanggan[];
  kasbon: KasbonPelanggan[];
  pembelian: Pembelian[];
}

const KEY = 'warasaji_kelola_v1';
const uid = () => `id-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

function seedLocal(): KelolaState {
  const bahan: Bahan[] = [
    { id: 'b-beras', nama: 'Beras', satuan: 'kg', stok: 50, stok_minimum: 10, harga_satuan: 12000 },
    { id: 'b-ayam', nama: 'Ayam', satuan: 'kg', stok: 8, stok_minimum: 3, harga_satuan: 32000 },
    { id: 'b-telur', nama: 'Telur', satuan: 'kg', stok: 5, stok_minimum: 2, harga_satuan: 26000 },
    { id: 'b-minyak', nama: 'Minyak goreng', satuan: 'liter', stok: 12, stok_minimum: 4, harga_satuan: 18000 },
    { id: 'b-cabai', nama: 'Cabai merah', satuan: 'kg', stok: 3, stok_minimum: 1, harga_satuan: 40000 },
    { id: 'b-mie', nama: 'Mie kering', satuan: 'kg', stok: 6, stok_minimum: 2, harga_satuan: 14000 },
    { id: 'b-daging', nama: 'Daging sapi', satuan: 'kg', stok: 2, stok_minimum: 1, harga_satuan: 130000 },
  ];
  const resep: Resep[] = [
    { menu_id: 'menu-1', bahan_id: 'b-beras', jumlah: 0.25 },
    { menu_id: 'menu-1', bahan_id: 'b-ayam', jumlah: 0.1 },
    { menu_id: 'menu-1', bahan_id: 'b-telur', jumlah: 0.05 },
    { menu_id: 'menu-1', bahan_id: 'b-minyak', jumlah: 0.02 },
    { menu_id: 'menu-3', bahan_id: 'b-ayam', jumlah: 0.25 },
    { menu_id: 'menu-3', bahan_id: 'b-cabai', jumlah: 0.03 },
    { menu_id: 'menu-3', bahan_id: 'b-minyak', jumlah: 0.03 },
    { menu_id: 'menu-5', bahan_id: 'b-daging', jumlah: 0.15 },
    { menu_id: 'menu-5', bahan_id: 'b-beras', jumlah: 0.15 },
  ];
  return {
    bahan,
    resep,
    karyawan: [
      { id: 'k-budi', nama: 'Budi Santoso', peran: 'Kasir', gaji_pokok: 2000000, aktif: true },
      { id: 'k-sari', nama: 'Sari Dewi', peran: 'Dapur', gaji_pokok: 1800000, aktif: true },
      { id: 'k-andi', nama: 'Andi Pratama', peran: 'Pelayan', gaji_pokok: 1700000, aktif: true },
    ],
    kasbonKaryawan: [],
    pelanggan: [
      { id: 'p-tini', nama: 'Bu Tini', whatsapp: '6281234567890', poin: 120, catatan: 'Pesan antar tiap Jumat' },
      { id: 'p-mahmud', nama: 'Pak Haji Mahmud', whatsapp: '6289876543210', poin: 340, catatan: 'Langganan lama, suka pedas' },
    ],
    kasbon: [],
    pembelian: [],
  };
}

function loadLocal(): KelolaState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as KelolaState;
      if (parsed && Array.isArray(parsed.bahan)) {
        parsed.karyawan = (parsed.karyawan ?? []).map((x) => ({ whatsapp: '', ...x }));
        return parsed;
      }
    }
  } catch { /* abaikan */ }
  return seedLocal();
}

function saveLocal(st: KelolaState) {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* abaikan */ }
}

export function useKelola(warungId: string | null) {
  const live = !!supabase && !!warungId;
  const [st, setSt] = useState<KelolaState>(() => loadLocal());
  const [memuat, setMemuat] = useState(false);

  const commitLocal = useCallback((mut: (prev: KelolaState) => KelolaState) => {
    setSt((prev) => {
      const next = mut(prev);
      saveLocal(next);
      return next;
    });
  }, []);

  const loadLive = useCallback(async () => {
    if (!supabase || !warungId) return;
    setMemuat(true);
    const [b, r, k, kk, p, kb, pb] = await Promise.all([
      supabase.from('ingredients').select('*').eq('warung_id', warungId).order('nama'),
      supabase.from('menu_resep').select('menu_id, bahan_id, jumlah'),
      supabase.from('karyawan').select('*').eq('warung_id', warungId).order('nama'),
      supabase.from('kasbon_karyawan').select('*').eq('warung_id', warungId).order('created_at', { ascending: false }),
      supabase.from('pelanggan').select('*').eq('warung_id', warungId).order('nama'),
      supabase.from('kasbon').select('*').eq('warung_id', warungId).order('created_at', { ascending: false }),
      supabase.from('pembelian').select('*').eq('warung_id', warungId).order('created_at', { ascending: false }),
    ]);
    if (!b.error) setSt((prev) => ({ ...prev, bahan: (b.data ?? []) as Bahan[] }));
    if (!r.error) setSt((prev) => ({ ...prev, resep: (r.data ?? []) as Resep[] }));
    if (!k.error) setSt((prev) => ({ ...prev, karyawan: (k.data ?? []) as Karyawan[] }));
    if (!kk.error) setSt((prev) => ({ ...prev, kasbonKaryawan: (kk.data ?? []) as KasbonKaryawan[] }));
    if (!p.error) setSt((prev) => ({ ...prev, pelanggan: (p.data ?? []) as Pelanggan[] }));
    if (!kb.error) setSt((prev) => ({ ...prev, kasbon: (kb.data ?? []) as KasbonPelanggan[] }));
    if (!pb.error) setSt((prev) => ({ ...prev, pembelian: (pb.data ?? []) as Pembelian[] }));
    setMemuat(false);
  }, [warungId]);

  useEffect(() => {
    if (live) void loadLive();
  }, [live, loadLive]);

  const reload = useCallback(() => {
    if (live) void loadLive();
    else setSt(loadLocal());
  }, [live, loadLive]);

  /* ---------- Inventori ---------- */
  const tambahBahan = useCallback(async (input: Omit<Bahan, 'id'>) => {
    if (live && supabase && warungId) {
      await supabase.from('ingredients').insert({ warung_id: warungId, ...input });
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, bahan: [...p.bahan, { ...input, id: uid() }] }));
    }
  }, [live, warungId, loadLive, commitLocal]);

  const sesuaikanStok = useCallback(async (id: string, delta: number, stokBaru?: number) => {
    const target = stokBaru ?? (st.bahan.find((b) => b.id === id)?.stok ?? 0) + delta;
    if (live && supabase) {
      await supabase.from('ingredients').update({ stok: target }).eq('id', id);
      await loadLive();
    } else {
      commitLocal((p) => ({
        ...p,
        bahan: p.bahan.map((b) => (b.id === id ? { ...b, stok: stokBaru ?? b.stok + delta } : b)),
      }));
    }
  }, [live, st.bahan, loadLive, commitLocal]);

  const simpanResep = useCallback(async (menuId: string, rows: { bahan_id: string; jumlah: number }[]) => {
    if (live && supabase) {
      const bersih = rows.filter((r) => r.jumlah > 0);
      await supabase.from('menu_resep').delete().eq('menu_id', menuId);
      if (bersih.length) {
        await supabase.from('menu_resep').insert(bersih.map((r) => ({ menu_id: menuId, ...r })));
      }
      await loadLive();
    } else {
      commitLocal((p) => ({
        ...p,
        resep: [
          ...p.resep.filter((r) => r.menu_id !== menuId),
          ...rows.filter((r) => r.jumlah > 0).map((r) => ({ menu_id: menuId, ...r })),
        ],
      }));
    }
  }, [live, loadLive, commitLocal]);

  /* ---------- SDM & Payroll ---------- */
  const tambahKaryawan = useCallback(async (input: { nama: string; peran: string; gaji_pokok: number; whatsapp?: string }) => {
    if (live && supabase && warungId) {
      await supabase.from('karyawan').insert({ warung_id: warungId, ...input, aktif: true });
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, karyawan: [...p.karyawan, { ...input, id: uid(), aktif: true }] }));
    }
  }, [live, warungId, loadLive, commitLocal]);

  const toggleKaryawanAktif = useCallback(async (id: string) => {
    const k = st.karyawan.find((x) => x.id === id);
    if (!k) return;
    if (live && supabase) {
      await supabase.from('karyawan').update({ aktif: !k.aktif }).eq('id', id);
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, karyawan: p.karyawan.map((x) => (x.id === id ? { ...x, aktif: !x.aktif } : x)) }));
    }
  }, [live, st.karyawan, loadLive, commitLocal]);

  const tambahKasbonKaryawan = useCallback(async (input: { karyawan_id: string; nominal: number; keterangan: string }) => {
    if (live && supabase && warungId) {
      await supabase.from('kasbon_karyawan').insert({ warung_id: warungId, ...input, dipotong: false });
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, kasbonKaryawan: [{ ...input, id: uid(), dipotong: false }, ...p.kasbonKaryawan] }));
    }
  }, [live, warungId, loadLive, commitLocal]);

  const potongKasbonKaryawan = useCallback(async (id: string) => {
    if (live && supabase) {
      await supabase.from('kasbon_karyawan').update({ dipotong: true }).eq('id', id);
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, kasbonKaryawan: p.kasbonKaryawan.map((x) => (x.id === id ? { ...x, dipotong: true } : x)) }));
    }
  }, [live, loadLive, commitLocal]);

  /* ---------- CRM Pelanggan ---------- */
  const tambahPelanggan = useCallback(async (input: { nama: string; whatsapp: string; catatan: string }) => {
    if (live && supabase && warungId) {
      await supabase.from('pelanggan').insert({ warung_id: warungId, ...input, poin: 0 });
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, pelanggan: [...p.pelanggan, { ...input, id: uid(), poin: 0 }] }));
    }
  }, [live, warungId, loadLive, commitLocal]);

  const ubahPoinPelanggan = useCallback(async (id: string, delta: number) => {
    const target = Math.max(0, (st.pelanggan.find((p) => p.id === id)?.poin ?? 0) + delta);
    if (live && supabase) {
      await supabase.from('pelanggan').update({ poin: target }).eq('id', id);
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, pelanggan: p.pelanggan.map((x) => (x.id === id ? { ...x, poin: Math.max(0, x.poin + delta) } : x)) }));
    }
  }, [live, st.pelanggan, loadLive, commitLocal]);

  const tambahKasbonPelanggan = useCallback(async (input: { nama_pelanggan: string; nominal: number; catatan: string }) => {
    if (live && supabase && warungId) {
      await supabase.from('kasbon').insert({ warung_id: warungId, ...input, lunas: false });
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, kasbon: [{ ...input, id: uid(), lunas: false }, ...p.kasbon] }));
    }
  }, [live, warungId, loadLive, commitLocal]);

  const lunaskanKasbon = useCallback(async (id: string) => {
    if (live && supabase) {
      await supabase.from('kasbon').update({ lunas: true, lunas_pada: new Date().toISOString() }).eq('id', id);
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, kasbon: p.kasbon.map((x) => (x.id === id ? { ...x, lunas: true } : x)) }));
    }
  }, [live, loadLive, commitLocal]);

  /* ---------- Pembelian (ERP-lite) ---------- */
  const tambahPembelian = useCallback(async (input: Omit<Pembelian, 'id' | 'created_at'>) => {
    if (live && supabase && warungId) {
      await supabase.from('pembelian').insert({ warung_id: warungId, ...input });
      if (input.bahan_id && input.jumlah > 0 && input.status !== 'dipesan') {
        const b = st.bahan.find((x) => x.id === input.bahan_id);
        if (b) await supabase.from('ingredients').update({ stok: b.stok + input.jumlah }).eq('id', b.id);
      }
      await loadLive();
    } else {
      commitLocal((p) => ({
        ...p,
        pembelian: [{ ...input, id: uid() }, ...p.pembelian],
        bahan: input.bahan_id && input.jumlah > 0 && input.status !== 'dipesan'
          ? p.bahan.map((b) => (b.id === input.bahan_id ? { ...b, stok: b.stok + input.jumlah } : b))
          : p.bahan,
      }));
    }
  }, [live, warungId, st.bahan, loadLive, commitLocal]);

  const lunaskanPembelian = useCallback(async (id: string) => {
    const item = st.pembelian.find((x) => x.id === id);
    // Pelunasan PO otomatis mendebet buku kas (sekali saja, saat transisi belum lunas -> lunas).
    const catatKas = async () => {
      if (!item || item.lunas || !item.total) return;
      const entry = {
        tipe: 'keluar' as const,
        kategori: 'Pembelian',
        jumlah: item.total,
        tanggal: new Date().toISOString().slice(0, 10),
        metode: 'transfer',
        referensi_tipe: 'pembelian',
        referensi_id: item.id,
        catatan: `Lunas PO — ${item.keterangan}`,
      };
      if (live && supabase && warungId) {
        await supabase.from('keuangan').insert({ ...entry, warung_id: warungId });
      } else if (!live) {
        catatKeuanganLocal(entry);
      }
    };
    if (live && supabase) {
      await supabase.from('pembelian').update({ lunas: true }).eq('id', id);
      await catatKas();
      await loadLive();
    } else {
      commitLocal((p) => ({ ...p, pembelian: p.pembelian.map((x) => (x.id === id ? { ...x, lunas: true } : x)) }));
      await catatKas();
    }
  }, [live, warungId, st.pembelian, loadLive, commitLocal]);

  /** Terima barang PO yang masih 'dipesan': status -> diterima + stok bahan bertambah. */
  const terimaPembelian = useCallback(async (id: string) => {
    const item = st.pembelian.find((x) => x.id === id);
    if (!item || item.status !== 'dipesan') return;
    if (live && supabase && warungId) {
      await supabase.from('pembelian').update({ status: 'diterima' }).eq('id', id);
      if (item.bahan_id && item.jumlah > 0) {
        const b = st.bahan.find((x) => x.id === item.bahan_id);
        if (b) await supabase.from('ingredients').update({ stok: b.stok + item.jumlah }).eq('id', b.id);
      }
      await loadLive();
    } else {
      commitLocal((p) => ({
        ...p,
        pembelian: p.pembelian.map((x) => (x.id === id ? { ...x, status: 'diterima' } : x)),
        bahan:
          item.bahan_id && item.jumlah > 0
            ? p.bahan.map((b) => (b.id === item.bahan_id ? { ...b, stok: b.stok + item.jumlah } : b))
            : p.bahan,
      }));
    }
  }, [live, warungId, st.pembelian, st.bahan, loadLive, commitLocal]);


  /**
   * Transfer stok ke warung cabang lain (batch bahan yang sama).
   * Live: kurangi stok sumber, lalu tambah/buat bahan senama di warung tujuan.
   * Mengembalikan true bila berhasil.
   */
  const transferStok = useCallback(async (
    bahanId: string,
    qty: number,
    tujuanWarungId: string,
    tujuanWarungNama: string,
  ): Promise<boolean> => {
    const b = st.bahan.find((x) => x.id === bahanId);
    if (!b || qty <= 0 || b.stok < qty) return false;
    if (live && supabase) {
      const { error: e1 } = await supabase.from('ingredients').update({ stok: b.stok - qty }).eq('id', b.id);
      if (e1) return false;
      const { data: ada } = await supabase
        .from('ingredients')
        .select('id, stok')
        .eq('warung_id', tujuanWarungId)
        .eq('nama', b.nama)
        .maybeSingle();
      if (ada) {
        const { error: e2 } = await supabase.from('ingredients').update({ stok: (ada as { stok: number }).stok + qty }).eq('id', (ada as { id: string }).id);
        if (e2) return false;
      } else {
        const { error: e3 } = await supabase.from('ingredients').insert({
          warung_id: tujuanWarungId, nama: b.nama, satuan: b.satuan, stok: qty,
          stok_minimum: b.stok_minimum, harga_satuan: b.harga_satuan,
        });
        if (e3) return false;
      }
      await loadLive();
      return true;
    }
    commitLocal((p) => ({
      ...p,
      bahan: p.bahan.map((x) => (x.id === bahanId ? { ...x, stok: x.stok - qty } : x)),
    }));
    void tujuanWarungNama;
    return true;
  }, [live, st.bahan, loadLive, commitLocal]);

  return {
    ...st,
    memuat,
    reload,
    tambahBahan,
    sesuaikanStok,
    simpanResep,
    tambahKaryawan,
    toggleKaryawanAktif,
    tambahKasbonKaryawan,
    potongKasbonKaryawan,
    tambahPelanggan,
    ubahPoinPelanggan,
    tambahKasbonPelanggan,
    lunaskanKasbon,
    tambahPembelian,
    lunaskanPembelian,
    terimaPembelian,
    transferStok,
  };
}
