import { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { api } from '../api/client';
import KarangTarunaLogo from './KarangTarunaLogo';

export default function AdminLoginPage({ onLoginSuccess, onBackToSite }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('ID Admin dan password wajib diisi.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await api.login(username.trim(), password);
      if (res.user?.role !== 'admin') {
        await api.logout();
        setError('Akses ditolak. Akun ini bukan akun Administrator.');
        return;
      }
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || 'ID Admin atau password salah.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="admin-login-screen">
      <div className="admin-login-card page-enter">
        <button
          type="button"
          className="admin-back-site-btn"
          onClick={onBackToSite}
        >
          <ArrowLeft size={15} />
          <span>Kembali ke Website JASA KARTA</span>
        </button>

        <div className="admin-login-brand">
          <div className="admin-login-logo">
            <KarangTarunaLogo size={32} />
          </div>
          <div>
            <div className="admin-login-eyebrow">AKSES TERBATAS PENGELOLA</div>
            <h1 className="admin-login-title">Login Admin JASA KARTA</h1>
          </div>
        </div>

        <p className="admin-login-sub">
          Masuk dengan ID Admin resmi untuk mengelola pesanan, penugasan
          anggota Karang Taruna, dan moderasi ulasan pelanggan.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="floating-field">
            <User size={15} className="floating-icon" color="#64748B" />
            <input
              id="admin-id-input"
              type="text"
              autoComplete="username"
              className="form-control floating-input"
              placeholder="Masukkan ID Admin"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <label htmlFor="admin-id-input" className="floating-label">
              Username / ID Admin
            </label>
          </div>

          <div className="floating-field">
            <Lock size={15} className="floating-icon" color="#64748B" />
            <input
              id="admin-pass-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className="form-control floating-input"
              style={{ paddingRight: 42 }}
              placeholder="Masukkan Password Admin"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <label htmlFor="admin-pass-input" className="floating-label">
              Password
            </label>
            <button
              type="button"
              className="toggle-pass-btn"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword ? 'Sembunyikan password' : 'Tampilkan password'
              }
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {error && (
            <div className="form-alert-banner" style={{ marginBottom: 12 }}>
              {error}
            </div>
          )}

          <button type="submit" className="primary-btn" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 size={16} className="spin-icon" />
                <span>Memverifikasi Akses...</span>
              </>
            ) : (
              <>
                <ShieldCheck size={16} />
                <span>Login ke Dashboard Admin</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

