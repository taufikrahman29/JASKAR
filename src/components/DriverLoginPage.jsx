import { useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  User,
} from 'lucide-react';
import { api } from '../api/client';
import KarangTarunaLogo from './KarangTarunaLogo';

export default function DriverLoginPage({ onLoginSuccess, onBackToSite }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Username Driver dan password wajib diisi.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await api.login(username.trim(), password);
      if (res.user?.role !== 'driver') {
        await api.logout();
        setError('Akses ditolak. Akun ini bukan akun JASKAR Driver.');
        return;
      }
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || 'Username atau password driver salah.');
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
          <div className="admin-login-logo" style={{ padding: 0, overflow: 'hidden' }}>
            <img
              src="/logo-jaskar-driver.jpg"
              alt="Logo Driver JASKAR"
              style={{ width: 46, height: 46, objectFit: 'cover', display: 'block', borderRadius: 10 }}
            />
          </div>
          <div>
            <div className="admin-login-eyebrow">PORTAL MITRA PENGEMUDI</div>
            <h1 className="admin-login-title">JASKAR DRIVER</h1>
          </div>
        </div>

        <p className="admin-login-desc">
          Masuk dengan akun driver yang dibuat oleh Admin JASA KARTA untuk menerima tugas antar, update lokasi GPS realtime, dan pantau pendapatan.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="drv-user">
              Username Driver
            </label>
            <div className="input-icon-wrap">
              <User size={16} className="input-icon" />
              <input
                id="drv-user"
                type="text"
                className="form-control with-icon"
                placeholder="Masukkan username driver"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="drv-pass">
              Password
            </label>
            <div className="input-icon-wrap">
              <Lock size={16} className="input-icon" />
              <input
                id="drv-pass"
                type={showPassword ? 'text' : 'password'}
                className="form-control with-icon with-right"
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="input-right-btn"
                onClick={() => setShowPassword((v) => !v)}
                aria-label="Lihat password"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="form-alert-error" style={{ marginBottom: 12 }}>
              {error}
            </div>
          )}

          <button type="submit" className="primary-btn" disabled={isLoading}>
            {isLoading ? (
              <Loader2 size={16} className="spin-icon" />
            ) : (
              <Bike size={16} />
            )}
            <span>{isLoading ? 'Memverifikasi...' : 'Masuk ke Portal Driver'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

