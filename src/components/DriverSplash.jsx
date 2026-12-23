import { useEffect, useState } from 'react';

export default function DriverSplash({ onDone }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 1300);
    const doneTimer = window.setTimeout(() => onDone?.(), 1680);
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
        window.setTimeout(() => onDone?.(), 240);
      }}
      role="status"
      aria-label="Memuat JASKAR Driver"
    >
      <div className="driver-splash-content">
        <div className="driver-splash-hero-wrap">
          <img
            src="/logo-jaskar-driver.jpg"
            alt="Driver JASKAR"
            className="driver-splash-hero-img"
          />
        </div>

        <div className="driver-splash-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
  );
}
