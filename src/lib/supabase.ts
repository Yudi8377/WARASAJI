import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Klien Supabase — aktif bila VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY diisi.
 * Bila kosong, aplikasi berjalan dalam Mode Demo Lokal (localStorage),
 * sehingga tetap bisa dicoba sebelum proyek Supabase disiapkan.
 * Lihat .env.example dan folder supabase/.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey) : null;

export const isSupabaseConfigured = supabase !== null;

const warungIdFromEnv = import.meta.env.VITE_WARUNG_ID as string | undefined;

/** Ambil warung_id dari env, atau warung pertama di tabel warungs. */
export async function resolveWarungId(): Promise<string | null> {
  if (!supabase) return null;
  if (warungIdFromEnv) return warungIdFromEnv;
  const { data, error } = await supabase
    .from('warungs')
    .select('id')
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return data?.id ?? null;
}
