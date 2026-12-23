import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Terjadi kesalahan tampilan.' };
  }

  componentDidCatch(error) {
    // eslint-disable-next-line no-console
    console.error('[JASKAR ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#F1F5F9' }}>
          <div style={{ maxWidth: 380, width: '100%', background: '#FFFFFF', borderRadius: 16, padding: 24, textAlign: 'center', boxShadow: '0 10px 30px rgba(15,23,42,0.08)' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: 18, color: '#0C2F75' }}>Terjadi Gangguan Tampilan</h2>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#475569' }}>
              Aplikasi mengalami kesalahan sementara. Tekan tombol di bawah untuk memuat ulang halaman.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{ width: '100%', padding: '11px 16px', borderRadius: 10, border: 'none', background: '#0B63F6', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
