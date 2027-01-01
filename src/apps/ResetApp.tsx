import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Halaman reset kata sandi — tujuan tautan email "lupa sandi" Supabase.
 * 1) Minta tautan lewat formulir email. 2) Buka tautan dari email:
 * Supabase membuka sesi pemulihan (PASSWORD_RECOVERY), lalu pengguna
 * menetapkan kata sandi baru di sini.
 */
export default function ResetApp() {
  const [email, setEmail] = useState('');
  const [baru, setBaru] = useState('');
  const [konfirmasi, setKonfirmasi] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pemulihan, setPemulihan] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setPemulihan(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function mintaTautan(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !email.trim()) return;
    setSibuk(true);
    setMsg('Mengirim tautan reset…');
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}reset`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    setSibuk(false);
    setMsg(error ? `Gagal mengirim: ${error.message}` : '✅ Tautan reset dikirim. Buka email Anda lalu klik tautannya.');
  }

  async function simpanBaru(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (baru.length < 6) {
      setMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    if (baru !== konfirmasi) {
      setMsg('Konfirmasi kata sandi tidak sama.');
      return;
    }
    setSibuk(true);
    const { error } = await supabase.auth.updateUser({ password: baru });
    setSibuk(false);
    if (error) {
      setMsg(`Gagal menyimpan: ${error.message}`);
      return;
    }
    setMsg('✅ Kata sandi berhasil diubah. Anda akan diarahkan ke beranda…');
    window.setTimeout(() => { window.location.href = import.meta.env.BASE_URL; }, 1200);
  }

  if (!supabase) {
    return (
      <div className="app auth-wrap">
        <div className="auth-card">
          <h1>Reset Kata Sandi</h1>
          <p className="auth-tag">Mode Demo Lokal tidak memiliki akun email — reset sandi hanya untuk mode Supabase Live.</p>
          <a className="btn-primary wide" href={import.meta.env.BASE_URL}>Ke Beranda</a>
        </div>
      </div>
    );
  }

  return (
    <div className="app auth-wrap">
      <div className="auth-card">
        <img className="auth-emblem" src={`${import.meta.env.BASE_URL}brand/warasaji-emblem-transparent.png`} alt="Logo WARASAJI" />
        <h1>Reset Kata Sandi</h1>
        <p className="auth-tag">
          {pemulihan
            ? 'Tetapkan kata sandi baru untuk akun Anda.'
            : 'Masih ingat sandinya? Masuk seperti biasa dari halaman aplikasi.'}
        </p>

        {!pemulihan ? (
          <form onSubmit={(e) => void mintaTautan(e)}>
            <label>
              Email akun Anda
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@warung.id" />
            </label>
            <button className="btn-primary wide" type="submit" disabled={sibuk}>
              Kirim Tautan Reset
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void simpanBaru(e)}>
            <label>
              Kata sandi baru
              <input type="password" required autoComplete="new-password" value={baru} onChange={(e) => setBaru(e.target.value)} placeholder="Minimal 6 karakter" />
            </label>
            <label>
              Konfirmasi kata sandi baru
              <input type="password" required autoComplete="new-password" value={konfirmasi} onChange={(e) => setKonfirmasi(e.target.value)} placeholder="Ulangi kata sandi baru" />
            </label>
            <button className="btn-primary wide" type="submit" disabled={sibuk}>
              Simpan Kata Sandi Baru
            </button>
          </form>
        )}

        {msg && <p className="auth-msg">{msg}</p>}
        <p className="auth-note">
          <a href={import.meta.env.BASE_URL}>← Kembali ke semua aplikasi</a>
        </p>
      </div>
    </div>
  );
}
