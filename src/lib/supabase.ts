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

async function firstWarungId(): Promise<string | null> {
  if (!supabase) return null;
  if (warungIdFromEnv) return warungIdFromEnv;
  const { data, error } = await supabase.from('warungs').select('id').limit(1).maybeSingle();
  if (error) return null;
  return data?.id ?? null;
}

export interface UserContext {
  warungId: string | null;
  peran: string | null;
}

/**
 * Konteks tenant dari profil pengguna yang sedang login (profiles.auth_id).
 * Super-admin platform mendapat warung pertama sbg konteks kerja (daftar
 * tenant tetap diambil penuh di tab Platform lewat kebijakan RLS khusus).
 */
export async function resolveUserContext(): Promise<UserContext> {
  if (!supabase) return { warungId: null, peran: null };
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return { warungId: null, peran: null };
  const { data: profile } = await supabase
    .from('profiles')
    .select('warung_id, peran')
    .eq('auth_id', user.id)
    .maybeSingle();
  if (profile?.peran === 'platform_admin') {
    return { warungId: await firstWarungId(), peran: 'platform_admin' };
  }
  if (profile?.warung_id) return { warungId: profile.warung_id, peran: profile.peran };
  // Klaim undangan anggota: profil dibuat pemilik lebih dulu dengan email ini.
  if (user.email) {
    const { data: claimed } = await supabase.rpc('claim_member_profile');
    const row = (Array.isArray(claimed) ? claimed[0] : claimed) as
      | { warung_id?: string; peran?: string }
      | null;
    if (row?.warung_id) return { warungId: row.warung_id, peran: row.peran ?? null };
  }
  return { warungId: null, peran: profile?.peran ?? null };
}

/** Ambil warung_id efektif: konteks login > env > warung pertama (fallback dev). */
export async function resolveWarungId(): Promise<string | null> {
  const ctx = await resolveUserContext();
  return ctx.warungId ?? (await firstWarungId());
}
