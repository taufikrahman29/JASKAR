import { useEffect, useState } from 'react';
import { Bike } from 'lucide-react';
import KarangTarunaLogo from './KarangTarunaLogo';

export default function DriverSplash({ onDone }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 1400);
    const doneTimer = window.setTimeout(() => onDone?.(), 1780);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      className={`driver-splash-overlay ${fading ? 'fading' : ''}`}
      onClick={() => {
        setFading(true);
        window.setTimeout(() => onDone?.(), 260);
      }}
      role="status"
      aria-label="Memuat JASKAR Driver"
    >
      <div className="driver-splash-content">
        <div className="driver-splash-logo-stage">
          <span className="driver-splash-ring r1" />
          <span className="driver-splash-ring r2" />
          <div className="driver-splash-logo-box">
            <img
              src="/logo-jaskar-driver.jpg"
              alt="Logo Driver JASKAR"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
        </div>

        <div className="driver-splash-eyebrow">KARANG TARUNA KECAMATAN CIKANCUNG</div>
        <h1 className="driver-splash-title">JASKAR DRIVER</h1>
        <div className="driver-splash-sub">Mitra Pengemudi • Dekat, Peduli, Siap Membantu</div>

        <div className="driver-splash-bar-track">
          <div className="driver-splash-bar-fill" />
        </div>
      </div>
    </div>
  );
}

