import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { appUtama, hrefApp, LABEL_APP, labelPeran } from '../lib/akses';

/** Layar masuk ringkas untuk halaman Kasir/Dapur/Admin dalam mode Supabase Live. */
export default function LoginGate({ title, subtitle }: { title: string; subtitle?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setMsg('Memproses…');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMsg(`Gagal masuk: ${error.message}`);
  }

  return (
    <div className="app auth-wrap">
      <div className="auth-card">
        <img className="auth-emblem" src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="Logo WARASAJI" />
        <h1>{title}</h1>
        <p className="auth-tag">{subtitle ?? 'Masuk dengan akun anggota warung Anda'}</p>
        <form onSubmit={(ev) => void handleSubmit(ev)}>
          <label>
            Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@warung.id" />
          </label>
          <label>
            Password
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </label>
          <button className="btn-primary wide" type="submit">
            Masuk ke WARASAJI
          </button>
        </form>
        <button
          type="button"
          className="btn-secondary wide"
          onClick={() => {
            if (!supabase) return;
            if (!email.trim()) { setMsg('Isi email Anda di atas terlebih dahulu, lalu klik lupa sandi.'); return; }
            setMsg('Mengirim tautan reset ke email…');
            void supabase.auth.resetPasswordForEmail(email.trim(), {
              redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}reset`,
            }).then(({ error }) => setMsg(error ? `Gagal mengirim: ${error.message}` : '✅ Tautan reset dikirim — buka email Anda.'));
          }}
        >
          Lupa kata sandi? Kirim tautan reset
        </button>
        {msg && <p className="auth-msg">{msg}</p>}
        <p className="auth-note">
          Belum punya akun? <a href={`${import.meta.env.BASE_URL}app`}>Daftar warung baru</a> lewat aplikasi lengkap, atau kembali ke{' '}
          <a href={import.meta.env.BASE_URL}>semua aplikasi</a>.{' '}
          <a href={`${import.meta.env.BASE_URL}syarat`}>Syarat & Ketentuan</a> •{' '}
          <a href={`${import.meta.env.BASE_URL}privasi`}>Kebijakan Privasi</a>
        </p>
      </div>
    </div>
  );
}

/** Layar penolakan saat akun yang masuk tidak memiliki peran untuk halaman ini. */
export function RoleGate({ peran, aplikasi }: { peran: string | null; aplikasi: string }) {
  const utama = appUtama(peran);
  return (
    <div className="app auth-wrap">
      <div className="auth-card">
        <div className="hub-card-icon" aria-hidden>🔒</div>
        <h1>Halaman Khusus Peran</h1>
        <p className="auth-tag">
          {aplikasi} hanya dapat dibuka oleh peran yang berhak. Akun Anda masuk sebagai{' '}
          <strong>{labelPeran(peran)}</strong>.
        </p>
        <p className="auth-note">
          Setiap peran hanya melihat aplikasi sesuai kebutuhannya. Bila ini keliru, hubungi pemilik warung
          untuk menyesuaikan peran akun Anda.
        </p>
        {utama && (
          <a className="btn-primary wide" href={hrefApp(utama)}>
            Buka {LABEL_APP[utama]} →
          </a>
        )}{' '}
        <a className="btn-secondary wide" href={import.meta.env.BASE_URL}>
          Ke Beranda Sesuai Peran
        </a>
        <p className="auth-note">
          <button className="btn-secondary" onClick={() => void supabase?.auth.signOut()}>Keluar</button>
        </p>
      </div>
    </div>
  );
}
