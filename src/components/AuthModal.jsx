import { useState } from 'react';
import { Loader2, Lock, ShieldCheck, User, X } from 'lucide-react';
import { api } from '../api/client';

export default function AuthModal({ onClose, onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Masukkan username dan password akun Anda.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await api.login(username.trim(), password);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || 'Login gagal. Periksa kembali kredensial Anda.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="popup-backdrop" onClick={onClose}>
      <div
        className="popup-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Login Portal Admin & Anggota"
        style={{ textAlign: 'left', maxWidth: 390 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="popup-close-x"
          onClick={onClose}
          aria-label="Tutup dialog login"
        >
          <X size={16} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: '#EFF6FF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={22} color="#0C2F75" />
          </div>
          <div>
            <h3 className="section-title">Portal Admin & Anggota</h3>
            <div style={{ fontSize: 11.5, color: '#64748B' }}>
              Autentikasi aman berbasis sesi server
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="floating-field">
            <User size={15} className="floating-icon" color="#64748B" />
            <input
              id="login-user"
              type="text"
              autoComplete="username"
              className="form-control floating-input"
              placeholder="Username (admin / anggota)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <label htmlFor="login-user" className="floating-label">
              Username
            </label>
          </div>

          <div className="floating-field">
            <Lock size={15} className="floating-icon" color="#64748B" />
            <input
              id="login-pass"
              type="password"
              autoComplete="current-password"
              className="form-control floating-input"
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <label htmlFor="login-pass" className="floating-label">
              Password
            </label>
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
                <span>Memverifikasi...</span>
              </>
            ) : (
              <span>Masuk ke Portal</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

