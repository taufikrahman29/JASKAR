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

export default function DriverLoginPage({ onLoginSuccess, onBackToSite }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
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
      setError(err.message || 'Username atau password salah.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="admin-login-screen">
      <div className="admin-login-card page-enter" style={{ maxWidth: 380 }}>
        <button
          type="button"
          className="admin-back-site-btn"
          onClick={onBackToSite}
        >
          <ArrowLeft size={15} />
          <span>Kembali</span>
        </button>

        <div className="admin-login-brand" style={{ marginBottom: 18 }}>
          <div className="admin-login-logo" style={{ padding: 0, overflow: 'hidden' }}>
            <img
              src="/logo-jaskar-driver.jpg"
              alt="Logo Driver JASKAR"
              style={{ width: 48, height: 48, objectFit: 'cover', display: 'block', borderRadius: 10 }}
            />
          </div>
          <div>
            <div className="admin-login-eyebrow">MITRA PENGEMUDI</div>
            <h1 className="admin-login-title">JASKAR DRIVER</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="drv-user">
              Username
            </label>
            <div className="input-icon-wrap" style={{ position: 'relative' }}>
              <User size={16} className="input-icon" />
              <input
                id="drv-user"
                type="text"
                className="form-control with-icon"
                placeholder="Username driver"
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
            <div className="input-icon-wrap" style={{ position: 'relative' }}>
              <Lock size={16} className="input-icon" />
              <input
                id="drv-pass"
                type={showPassword ? 'text' : 'password'}
                className="form-control with-icon"
                style={{ paddingRight: 40 }}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label="Lihat password"
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  padding: 4,
                  cursor: 'pointer',
                  color: '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                }}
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
            <span>{isLoading ? 'Masuk...' : 'Masuk'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
