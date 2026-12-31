import { useState } from 'react';
import { supabase } from '../lib/supabase';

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
        {msg && <p className="auth-msg">{msg}</p>}
        <p className="auth-note">
          Belum punya akun? <a href={`${import.meta.env.BASE_URL}app`}>Daftar warung baru</a> lewat aplikasi lengkap, atau kembali ke{' '}
          <a href={import.meta.env.BASE_URL}>semua aplikasi</a>.
        </p>
      </div>
    </div>
  );
}
