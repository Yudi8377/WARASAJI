import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { KeuanganEntry, PesananAcara } from './data';
import {
  LS_ACARA,
  LS_KEUANGAN,
  tambahPembelianLocal,
  bacaLocal,
  tulisLocal,
  kurangStokLocal,
  catatKeuanganLocal,
  statusSesudahBayar,
  type BarisKebutuhan,
} from './acara';

/**
 * Hook modul Event & Catering + Buku Kas. Migrasi 0012.
 * - Mode Supabase: tabel pesanan_acara + keuangan (RLS per warung, kasir boleh menulis).
 * - Mode Demo Lokal: localStorage `warasaji_acara_v1` + `warasaji_keuangan_v1`
 *   (kunci kas dipakai bersama KelolaApp agar mutasi kas dari PO terlihat di sini).
 */

const uid = () => `id-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const hariLagi = (n: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

function seedAcaraLocal(): PesananAcara[] {
  return [
    {
      id: 'ac-1',
      pelanggan_id: null,
      nama_pelanggan: 'Bu Ratna (Masjid Al-Ikhlas)',
      whatsapp: '081234567890',
      tipe: 'nasi_kotak',
      nama_acara: 'Jumat Berkah',
      tanggal: hariLagi(3),
      jam_mulai: null,
      jam_kirim: '10:00',
      lokasi: 'Masjid Al-Ikhlas, RT 03',
      jumlah_pax: 150,
      harga_per_pax: 25000,
      total: 3750000,
      dp: 1500000,
      terbayar: 1500000,
      status: 'dp',
      menu_rincian: [
        { menu_id: 'menu-1', nama: 'Paket Nasi Ayam', qty: 1 },
        { menu_id: 'menu-3', nama: 'Ayam Goreng', qty: 1 },
      ],
      catatan: 'Sambal dipisah per 10 box. Kurir ambil jam 10.30.',
      stok_dipotong: false,
    },
    {
      id: 'ac-2',
      pelanggan_id: null,
      nama_pelanggan: 'Keluarga Pak Hadi',
      whatsapp: '081298765432',
      tipe: 'prasmanan',
      nama_acara: 'Syukuran Rumah Baru',
      tanggal: hariLagi(9),
      jam_mulai: '11:00',
      jam_kirim: null,
      lokasi: 'Jl. Merdeka No. 8 (tenda di halaman)',
      jumlah_pax: 200,
      harga_per_pax: 45000,
      total: 9000000,
      dp: 3000000,
      terbayar: 3000000,
      status: 'dp',
      menu_rincian: [
        { menu_id: 'menu-1', nama: 'Paket Nasi Ayam', qty: 1 },
        { menu_id: 'menu-5', nama: 'Rendang Sapi', qty: 1 },
      ],
      catatan: 'Prasmanan 3 meja + pondokan gorengan. Kursi & meja sewa sendiri.',
      stok_dipotong: false,
    },
  ];
}

function muatAcaraLocal(): PesananAcara[] {
  try {
    const raw = localStorage.getItem(LS_ACARA);
    if (raw) return JSON.parse(raw) as PesananAcara[];
  } catch {
    /* abaikan */
  }
  return seedAcaraLocal();
}

function muatKeuanganLocal(): KeuanganEntry[] {
  try {
    const raw = localStorage.getItem(LS_KEUANGAN);
    if (raw) return JSON.parse(raw) as KeuanganEntry[];
  } catch {
    /* abaikan */
  }
  return [
    {
      id: `id-${Date.now() - 5000}`,
      tipe: 'masuk',
      kategori: 'DP Acara',
      jumlah: 1500000,
      tanggal: hariLagi(0),
      metode: 'transfer',
      referensi_tipe: 'acara',
      referensi_id: 'ac-1',
      catatan: 'DP Jumat Berkah — Bu Ratna',
      created_at: new Date().toISOString(),
    },
    {
      id: `id-${Date.now() - 4000}`,
      tipe: 'keluar',
      kategori: 'Pembelian',
      jumlah: 600000,
      tanggal: hariLagi(0),
      metode: 'tunai',
      referensi_tipe: 'pembelian',
      referensi_id: null,
      catatan: 'Beras 50 kg (Pasar Pagi)',
      created_at: new Date().toISOString(),
    },
  ];
}

export function useAcara(warungId: string | null) {
  const live = !!supabase && !!warungId;
  const [acara, setAcara] = useState<PesananAcara[]>(muatAcaraLocal);
  const [keuangan, setKeuangan] = useState<KeuanganEntry[]>(muatKeuanganLocal);
  const [memuat, setMemuat] = useState(false);

  const commitAcaraLocal = useCallback((mut: (prev: PesananAcara[]) => PesananAcara[]) => {
    setAcara((prev) => {
      const next = mut(prev);
      tulisLocal(LS_ACARA, next);
      return next;
    });
  }, []);

  const segarDariLocal = useCallback(() => {
    setAcara(bacaLocal<PesananAcara[]>(LS_ACARA, muatAcaraLocal()));
    setKeuangan(bacaLocal<KeuanganEntry[]>(LS_KEUANGAN, muatKeuanganLocal()));
  }, []);

  const loadLive = useCallback(async () => {
    if (!supabase || !warungId) return;
    setMemuat(true);
    const [a, k] = await Promise.all([
      supabase
        .from('pesanan_acara')
        .select('*')
        .eq('warung_id', warungId)
        .order('tanggal', { ascending: true })
        .order('created_at', { ascending: false }),
      supabase
        .from('keuangan')
        .select('*')
        .eq('warung_id', warungId)
        .order('tanggal', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(300),
    ]);
    if (!a.error) setAcara((a.data ?? []) as PesananAcara[]);
    if (!k.error) setKeuangan((k.data ?? []) as KeuanganEntry[]);
    setMemuat(false);
  }, [warungId]);

  useEffect(() => {
    if (live) void loadLive();
    else segarDariLocal();
  }, [live, loadLive, segarDariLocal]);

  const reload = useCallback(async () => {
    if (live) await loadLive();
    else segarDariLocal();
  }, [live, loadLive, segarDariLocal]);

  /** Buat 1 pesanan acara. Mengembalikan id baru / null bila gagal. */
  const buatAcara = useCallback(
    async (input: Omit<PesananAcara, 'id' | 'created_at'>): Promise<string | null> => {
      if (live && supabase && warungId) {
        const { data, error } = await supabase
          .from('pesanan_acara')
          .insert({ ...input, warung_id: warungId })
          .select('id')
          .single();
        if (error) return null;
        await loadLive();
        return (data?.id as string) ?? null;
      }
      const id = uid();
      commitAcaraLocal((prev) => [{ ...input, id }, ...prev]);
      return id;
    },
    [live, warungId, loadLive, commitAcaraLocal],
  );

  const updateAcara = useCallback(
    async (id: string, patch: Partial<PesananAcara>): Promise<boolean> => {
      if (live && supabase) {
        const { error } = await supabase
          .from('pesanan_acara')
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) return false;
        await loadLive();
        return true;
      }
      commitAcaraLocal((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      return true;
    },
    [live, loadLive, commitAcaraLocal],
  );

  const hapusAcara = useCallback(
    async (id: string): Promise<boolean> => {
      if (live && supabase) {
        const { error } = await supabase.from('pesanan_acara').delete().eq('id', id);
        if (error) return false;
        await loadLive();
        return true;
      }
      commitAcaraLocal((prev) => prev.filter((x) => x.id !== id));
      return true;
    },
    [live, loadLive, commitAcaraLocal],
  );

  /**
   * Catat pembayaran acara (DP / pelunasan / cicilan): perbarui terbayar + status,
   * dan tulis mutasi MASUK ke buku kas. Mengembalikan true bila tercatat.
   */
  const catatBayar = useCallback(
    async (
      target: PesananAcara,
      jumlah: number,
      metode: string,
      jenis: 'dp' | 'pelunasan' | 'bayar',
    ): Promise<boolean> => {
      if (jumlah <= 0) return false;
      const terbayarBaru = (target.terbayar || 0) + jumlah;
      const dpBaru = jenis === 'dp' ? (target.dp || 0) + jumlah : target.dp || 0;
      const statusBaru = statusSesudahBayar(target, terbayarBaru);
      const patch: Partial<PesananAcara> = { terbayar: terbayarBaru, dp: dpBaru, status: statusBaru };
      const kategori = jenis === 'dp' ? 'DP Acara' : 'Pelunasan Acara';
      if (live && supabase && warungId) {
        const { error } = await supabase
          .from('pesanan_acara')
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq('id', target.id);
        if (error) return false;
        await supabase.from('keuangan').insert({
          warung_id: warungId,
          tipe: 'masuk',
          kategori,
          jumlah,
          metode,
          referensi_tipe: 'acara',
          referensi_id: target.id,
          catatan: `${kategori} — ${target.nama_acara || target.nama_pelanggan}`,
        });
        await loadLive();
        return true;
      }
      commitAcaraLocal((prev) => prev.map((x) => (x.id === target.id ? { ...x, ...patch } : x)));
      catatKeuanganLocal({
        tipe: 'masuk',
        kategori,
        jumlah,
        tanggal: hariLagi(0),
        metode,
        referensi_tipe: 'acara',
        referensi_id: target.id,
        catatan: `${kategori} — ${target.nama_acara || target.nama_pelanggan}`,
      });
      segarDariLocal();
      return true;
    },
    [live, warungId, loadLive, commitAcaraLocal, segarDariLocal],
  );

  /** Catat mutasi kas manual (dari panel Keuangan di Kelola). */
  const catatManual = useCallback(
    async (entry: Omit<KeuanganEntry, 'id' | 'created_at' | 'warung_id'>): Promise<boolean> => {
      if (live && supabase && warungId) {
        const { error } = await supabase.from('keuangan').insert({ ...entry, warung_id: warungId });
        if (error) return false;
        await loadLive();
        return true;
      }
      catatKeuanganLocal(entry);
      segarDariLocal();
      return true;
    },
    [live, warungId, loadLive, segarDariLocal],
  );

  /**
   * Buat PO otomatis dari kekurangan bahan: baris pembelian status 'dipesan'
   * (stok belum bertambah sampai "Terima barang" di Manajemen/Pembelian).
   * Acara otomatis naik status ke 'siap' bila masih baru/dp.
   */
  const buatPO = useCallback(
    async (
      target: PesananAcara,
      rows: { bahan_id: string; jumlah: number; total: number; namaBahan: string }[],
    ): Promise<number> => {
      if (!rows.length) return 0;
      const keterangan = `PO Acara: ${target.nama_acara || labelNama(target)} (${target.tanggal})`;
      function labelNama(a: PesananAcara): string {
        return a.nama_pelanggan || 'Pesanan acara';
      }
      if (live && supabase && warungId) {
        const payload = rows.map((r) => ({
          warung_id: warungId,
          pemasok: '',
          keterangan: `${keterangan} — ${r.namaBahan}`,
          bahan_id: r.bahan_id,
          jumlah: r.jumlah,
          total: r.total,
          lunas: false,
          status: 'dipesan',
          sumber: 'po_acara',
          acara_id: target.id,
        }));
        const { data, error } = await supabase.from('pembelian').insert(payload).select('id');
        if (error) return 0;
        if (target.status === 'baru' || target.status === 'dp') {
          await supabase
            .from('pesanan_acara')
            .update({ status: 'siap', updated_at: new Date().toISOString() })
            .eq('id', target.id);
        }
        await loadLive();
        return data?.length ?? rows.length;
      }
      tambahPembelianLocal(
        rows.map((r) => ({
          pemasok: '',
          keterangan: `${keterangan} — ${r.namaBahan}`,
          bahan_id: r.bahan_id,
          jumlah: r.jumlah,
          total: r.total,
          jatuh_tempo: null,
          lunas: false,
          status: 'dipesan',
          sumber: 'po_acara',
          acara_id: target.id,
        })),
      );
      if (target.status === 'baru' || target.status === 'dp') {
        commitAcaraLocal((prev) => prev.map((x) => (x.id === target.id ? { ...x, status: 'siap' } : x)));
      }
      return rows.length;
    },
    [live, warungId, loadLive, commitAcaraLocal],
  );

  /**
   * Hari-H selesai: potong stok sebesar rencana kebutuhan (lantai 0),
   * tandai stok_dipotong + status 'selesai' (kecuali sudah lunas/batal).
   */
  const potongStokAcara = useCallback(
    async (
      target: PesananAcara,
      rows: BarisKebutuhan[],
    ): Promise<boolean> => {
      if (live && supabase && warungId) {
        const { data: bahanNow } = await supabase
          .from('ingredients')
          .select('id, stok')
          .eq('warung_id', warungId);
        const stokMap = new Map<string, number>(((bahanNow ?? []) as { id: string; stok: number }[]).map((b) => [b.id, b.stok]));
        for (const r of rows) {
          const cur = stokMap.get(r.bahan_id);
          if (cur === undefined) continue;
          await supabase
            .from('ingredients')
            .update({ stok: Math.max(0, cur - r.perlu) })
            .eq('id', r.bahan_id);
        }
        const patch: Partial<PesananAcara> = { stok_dipotong: true };
        if (target.status !== 'lunas' && target.status !== 'batal') patch.status = 'selesai';
        await supabase
          .from('pesanan_acara')
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq('id', target.id);
        await loadLive();
        return true;
      }
      kurangStokLocal(rows);
      commitAcaraLocal((prev) =>
        prev.map((x) =>
          x.id === target.id
            ? { ...x, stok_dipotong: true, status: x.status === 'lunas' || x.status === 'batal' ? x.status : 'selesai' }
            : x,
        ),
      );
      return true;
    },
    [live, warungId, loadLive, commitAcaraLocal],
  );

  return {
    acara,
    keuangan,
    memuat,
    reload,
    buatAcara,
    updateAcara,
    hapusAcara,
    catatBayar,
    catatManual,
    buatPO,
    potongStokAcara,
  };
}
