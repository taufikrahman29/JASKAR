export default function Service3DIcon({ id, size = 34 }) {
  const uid = id;

  switch (id) {
    /* 0A. JASKAR PULSA — 3D Smartphone & Signal Bolt */
    case 'srv-pulsa':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-phone`} x1="12" y1="6" x2="36" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="50%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#0C2F75" />
            </linearGradient>
            <linearGradient id={`${uid}-bolt`} x1="18" y1="14" x2="30" y2="33" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#1E3A8A" floodOpacity="0.32" />
            </filter>
          </defs>
          <ellipse cx="24" cy="42" rx="12" ry="2.6" fill="#1E3A8A" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            <rect x="13" y="6" width="22" height="34" rx="5.5" fill={`url(#${uid}-phone)`} />
            <rect x="15.5" y="9.5" width="17" height="24.5" rx="3" fill="#EFF6FF" />
            <path d="M25.5 13L18.5 23H23.5L21.8 31L29.5 20.5H24.2L25.5 13Z" fill={`url(#${uid}-bolt)`} />
            <circle cx="24" cy="36.8" r="1.4" fill="#93C5FD" />
          </g>
        </svg>
      );

    /* 0B. JASA KEBERSIHAN — 3D Sparkle Broom & Bucket */
    case 'srv-kebersihan':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-clean`} x1="10" y1="10" x2="38" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6EE7B7" />
              <stop offset="55%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#065F46" floodOpacity="0.3" />
            </filter>
          </defs>
          <ellipse cx="24" cy="41.5" rx="13" ry="2.6" fill="#065F46" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            <path d="M12 18H36L33 38C32.7 39.7 31.3 41 29.5 41H18.5C16.7 41 15.3 39.7 15 38L12 18Z" fill={`url(#${uid}-clean)`} />
            <ellipse cx="24" cy="18" rx="12.5" ry="3.5" fill="#A7F3D0" stroke="#059669" strokeWidth="1.5" />
            <path d="M16 17C16 11.5 19.6 8 24 8C28.4 8 32 11.5 32 17" stroke="#047857" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M24 23L25.6 26.8L29.5 28.2L25.6 29.6L24 33.5L22.4 29.6L18.5 28.2L22.4 26.8L24 23Z" fill="#FEF08A" />
            <circle cx="35" cy="11" r="2.2" fill="#FDE047" />
          </g>
        </svg>
      );

    /* 1. Ojek Lokal Cikancung — 3D Glossy Helmet / Motor */
    case 'srv-ojek':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-body`} cx="35%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#A78BFA" />
              <stop offset="55%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#4C1D95" />
            </radialGradient>
            <linearGradient id={`${uid}-visor`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="45%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#4C1D95" floodOpacity="0.32" />
            </filter>
          </defs>
          <ellipse cx="24" cy="41" rx="14" ry="3" fill="#4C1D95" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            {/* Helmet Dome */}
            <path
              d="M9 25C9 15.5 16 9 25.5 9C34.5 9 40 15.2 40 23.5C40 31.5 34.5 36.5 24 36.5C15.5 36.5 9 32 9 25Z"
              fill={`url(#${uid}-body)`}
            />
            {/* Rim Chin Guard */}
            <path
              d="M10.5 27C10.5 32.5 16 36.5 24.5 36.5H33.5C36.8 36.5 39 34.3 39 31.5C39 29.8 37.8 28.5 36 28.5H20.5C15 28.5 12 26.5 10.5 27Z"
              fill="#5B21B6"
            />
            {/* 3D Glossy Visor */}
            <path
              d="M21 15.5C29 14.5 37 17.5 39.2 22.8C39.6 23.8 38.8 25.2 37.5 25.4L22.5 26.6C19.8 26.8 18 24.6 18 21.8C18 18.6 19.2 15.8 21 15.5Z"
              fill={`url(#${uid}-visor)`}
            />
            {/* Specular Highlights */}
            <ellipse cx="18" cy="14" rx="5.5" ry="2.2" transform="rotate(-24 18 14)" fill="#FFFFFF" opacity="0.45" />
            <path d="M23 18.5C27.5 18 32 19 34.5 21" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
            {/* Side Rivet */}
            <circle cx="15.5" cy="24.5" r="2.6" fill="#FDE047" />
            <circle cx="15.5" cy="24.5" r="1.1" fill="#CA8A04" />
          </g>
        </svg>
      );

    /* 2. Antar Jemput Sekolah — 3D School Backpack */
    case 'srv-sekolah':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bag`} x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDBA74" />
              <stop offset="45%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#C2410C" />
            </linearGradient>
            <linearGradient id={`${uid}-pocket`} x1="14" y1="24" x2="34" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#9A3412" floodOpacity="0.32" />
            </filter>
          </defs>
          <ellipse cx="24" cy="41.5" rx="13" ry="2.8" fill="#9A3412" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            {/* Top Handle */}
            <path d="M19 12V9.5C19 7.8 20.4 6.5 22 6.5H26C27.6 6.5 29 7.8 29 9.5V12" stroke="#9A3412" strokeWidth="3.2" strokeLinecap="round" />
            {/* Side Pockets */}
            <rect x="8.5" y="23" width="6" height="12" rx="3" fill="#EA580C" />
            <rect x="33.5" y="23" width="6" height="12" rx="3" fill="#C2410C" />
            {/* Main Bag Body */}
            <rect x="12" y="11" width="24" height="27.5" rx="8" fill={`url(#${uid}-bag)`} />
            {/* Top Flap */}
            <path d="M12 19C12 14.5 15.6 11 20 11H28C32.4 11 36 14.5 36 19V20.5C36 22.2 34.6 23.5 32.9 23.5H15.1C13.4 23.5 12 22.2 12 20.5V19Z" fill="#FB923C" />
            {/* Front 3D Pocket */}
            <rect x="15.5" y="25" width="17" height="11" rx="4.5" fill={`url(#${uid}-pocket)`} />
            {/* Buckle & Gloss */}
            <rect x="21.5" y="22" width="5" height="4" rx="1.5" fill="#FFFFFF" />
            <ellipse cx="19" cy="15" rx="5" ry="1.8" fill="#FFFFFF" opacity="0.45" />
          </g>
        </svg>
      );

    /* 3. Titip Belanja Pasar — 3D Shopping Basket with Fresh Groceries */
    case 'srv-pasar':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bsk`} x1="8" y1="20" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="55%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#075985" />
            </linearGradient>
            <radialGradient id={`${uid}-apple`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FCA5A5" />
              <stop offset="55%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#B91C1C" />
            </radialGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#075985" floodOpacity="0.3" />
            </filter>
          </defs>
          <ellipse cx="24" cy="41.5" rx="14" ry="2.8" fill="#075985" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            {/* Green Veggie & Orange Carrot */}
            <circle cx="29" cy="16.5" r="6" fill="#22C55E" />
            <circle cx="31" cy="15" r="3" fill="#4ADE80" opacity="0.7" />
            <path d="M16 11L21 21H14L16 11Z" fill="#FB923C" />
            {/* 3D Red Apple */}
            <circle cx="20.5" cy="17.5" r="5.5" fill={`url(#${uid}-apple)`} />
            <ellipse cx="18.8" cy="15.4" rx="1.6" ry="0.9" transform="rotate(-30 18.8 15.4)" fill="#FFFFFF" opacity="0.7" />
            {/* Basket Body */}
            <path d="M9 21H39L35.5 37.5C35.1 39.2 33.6 40.3 31.9 40.3H16.1C14.4 40.3 12.9 39.2 12.5 37.5L9 21Z" fill={`url(#${uid}-bsk)`} />
            {/* Rim */}
            <rect x="7" y="19" width="34" height="4.5" rx="2.25" fill="#7DD3FC" />
            {/* 3D Basket Ribs */}
            <rect x="16" y="26.5" width="2.6" height="9.5" rx="1.3" fill="#E0F2FE" opacity="0.75" />
            <rect x="22.7" y="26.5" width="2.6" height="9.5" rx="1.3" fill="#E0F2FE" opacity="0.75" />
            <rect x="29.4" y="26.5" width="2.6" height="9.5" rx="1.3" fill="#E0F2FE" opacity="0.75" />
          </g>
        </svg>
      );

    /* 4. Pesan Antar Kuliner — 3D Glossy Serving Cloche & Dish */
    case 'srv-kuliner':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-dome`} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#6EE7B7" />
              <stop offset="52%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#047857" />
            </radialGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#065F46" floodOpacity="0.3" />
            </filter>
          </defs>
          <ellipse cx="24" cy="40" rx="15.5" ry="2.8" fill="#065F46" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            {/* Steam Swirls */}
            <path d="M18 11C18 9.2 19.5 8.5 19.5 7" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M24 10C24 8 25.5 7.2 25.5 5.5" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M30 11C30 9.2 31.5 8.5 31.5 7" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
            {/* Top Knob */}
            <circle cx="24" cy="14" r="3.4" fill="#FBBF24" />
            <circle cx="23" cy="13" r="1.2" fill="#FEF3C7" />
            {/* 3D Cloche Dome */}
            <path d="M9.5 31C9.5 22.5 16 16 24 16C32 16 38.5 22.5 38.5 31H9.5Z" fill={`url(#${uid}-dome)`} />
            <ellipse cx="18" cy="22" rx="4.5" ry="2" transform="rotate(-28 18 22)" fill="#FFFFFF" opacity="0.48" />
            {/* Plate Base */}
            <rect x="6.5" y="31" width="35" height="4.8" rx="2.4" fill="#FDE68A" />
            <rect x="9.5" y="35.2" width="29" height="2.4" rx="1.2" fill="#D97706" opacity="0.55" />
          </g>
        </svg>
      );

    /* 5. Kirim Dokumen & Paket — 3D Isometric Parcel Box */
    case 'srv-dokumen':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-top`} x1="10" y1="8" x2="38" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="100%" stopColor="#FB7185" />
            </linearGradient>
            <linearGradient id={`${uid}-left`} x1="9" y1="18" x2="24" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F43F5E" />
              <stop offset="100%" stopColor="#BE123C" />
            </linearGradient>
            <linearGradient id={`${uid}-right`} x1="24" y1="18" x2="39" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#881337" />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#881337" floodOpacity="0.3" />
            </filter>
          </defs>
          <ellipse cx="24" cy="41.5" rx="14" ry="2.8" fill="#881337" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            {/* Top Face */}
            <path d="M24 8.5L39 16.5L24 24.5L9 16.5L24 8.5Z" fill={`url(#${uid}-top)`} />
            {/* Left Face */}
            <path d="M9 16.5L24 24.5V40L9 32V16.5Z" fill={`url(#${uid}-left)`} />
            {/* Right Face */}
            <path d="M39 16.5L24 24.5V40L39 32V16.5Z" fill={`url(#${uid}-right)`} />
            {/* 3D Packing Tape */}
            <path d="M16.5 12.5L31.5 20.5L27.5 22.6L12.5 14.6L16.5 12.5Z" fill="#FEF08A" />
            <path d="M31.5 20.5L27.5 22.6V29L31.5 26.8V20.5Z" fill="#FACC15" />
            {/* Label Tag */}
            <path d="M12.5 24L19.5 27.7V32L12.5 28.3V24Z" fill="#FFFFFF" opacity="0.9" />
          </g>
        </svg>
      );

    /* 6. Kurir UMKM & Toko — 3D Storefront Booth */
    case 'srv-umkm':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-wall`} x1="10" y1="20" x2="38" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#FCD34D" />
            </linearGradient>
            <linearGradient id={`${uid}-roof`} x1="8" y1="10" x2="40" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#92400E" floodOpacity="0.3" />
            </filter>
          </defs>
          <ellipse cx="24" cy="41.5" rx="14.5" ry="2.8" fill="#92400E" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            {/* Shop Base */}
            <rect x="10" y="19" width="28" height="20" rx="4" fill={`url(#${uid}-wall)`} />
            {/* Window & Door */}
            <rect x="13.5" y="25" width="9" height="8" rx="2" fill="#38BDF8" />
            <path d="M15 26.5L18.5 26.5L15 30V26.5Z" fill="#FFFFFF" opacity="0.6" />
            <rect x="26" y="25" width="8.5" height="14" rx="2" fill="#B45309" />
            <circle cx="32" cy="32" r="1.1" fill="#FDE047" />
            {/* Striped 3D Awning */}
            <path d="M7.5 18L11 10.5H37L40.5 18C40.5 20.5 38.4 22.5 35.8 22.5C33.4 22.5 31.8 21 31.8 21C31.8 21 30.2 22.5 27.8 22.5C25.4 22.5 24 21 24 21C24 21 22.6 22.5 20.2 22.5C17.8 22.5 16.2 21 16.2 21C16.2 21 14.6 22.5 12.2 22.5C9.6 22.5 7.5 20.5 7.5 18Z" fill={`url(#${uid}-roof)`} />
            {/* White Canopy Stripes */}
            <path d="M16 10.5H20L19 21.5H15L16 10.5Z" fill="#FFFFFF" opacity="0.85" />
            <path d="M28 10.5H32L33 21.5H29L28 10.5Z" fill="#FFFFFF" opacity="0.85" />
          </g>
        </svg>
      );

    /* 7. Tebus Obat & Apotek — 3D Glossy Capsule Pill & Cross */
    case 'srv-apotek':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-cap1`} x1="12" y1="10" x2="26" y2="26" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C4B5FD" />
              <stop offset="100%" stopColor="#6D28D9" />
            </linearGradient>
            <linearGradient id={`${uid}-cap2`} x1="22" y1="22" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#4C1D95" floodOpacity="0.3" />
            </filter>
          </defs>
          <ellipse cx="24" cy="41.5" rx="13" ry="2.8" fill="#4C1D95" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            {/* Tilted 3D Capsule */}
            <g transform="rotate(-42 24 24)">
              <rect x="16" y="8" width="16" height="17" rx="8" fill={`url(#${uid}-cap1)`} />
              <path d="M16 23H32V32C32 36.4 28.4 40 24 40C19.6 40 16 36.4 16 32V23Z" fill={`url(#${uid}-cap2)`} />
              <rect x="18.5" y="11" width="3.5" height="10" rx="1.75" fill="#FFFFFF" opacity="0.45" />
            </g>
            {/* Floating 3D Plus Badge */}
            <circle cx="34.5" cy="33" r="7.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M34.5 29.5V36.5M31 33H38" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </svg>
      );

    /* 8. Pendampingan Kesehatan — 3D Glossy Heart & Care Shield */
    case 'srv-lansia':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-hrt`} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FDBA74" />
              <stop offset="48%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#C2410C" />
            </radialGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#9A3412" floodOpacity="0.32" />
            </filter>
          </defs>
          <ellipse cx="24" cy="41.5" rx="12.5" ry="2.8" fill="#9A3412" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            {/* 3D Puffy Heart */}
            <path
              d="M24 38.5C24 38.5 8.5 29.5 8.5 18.5C8.5 13.2 12.6 9.5 17.5 9.5C20.6 9.5 23 11.2 24 13.2C25 11.2 27.4 9.5 30.5 9.5C35.4 9.5 39.5 13.2 39.5 18.5C39.5 29.5 24 38.5 24 38.5Z"
              fill={`url(#${uid}-hrt)`}
            />
            {/* Glossy Highlight */}
            <ellipse cx="15.5" cy="15.5" rx="3.4" ry="1.8" transform="rotate(-35 15.5 15.5)" fill="#FFFFFF" opacity="0.55" />
            {/* White Medical Cross */}
            <path d="M24 18.5V28.5M19 23.5H29" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
          </g>
        </svg>
      );

    /* 9. Angkut Barang & Pindahan — 3D Isometric Delivery Truck */
    case 'srv-lainnya':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-star`} x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C4B5FD" />
              <stop offset="55%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#4C1D95" />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#4C1D95" floodOpacity="0.3" />
            </filter>
          </defs>
          <ellipse cx="24" cy="41.5" rx="13" ry="2.6" fill="#4C1D95" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            <rect x="9" y="9" width="30" height="30" rx="9" fill={`url(#${uid}-star)`} />
            <path d="M24 15L26.6 21.4L33 24L26.6 26.6L24 33L21.4 26.6L15 24L21.4 21.4L24 15Z" fill="#FEF08A" />
          </g>
        </svg>
      );

    case 'srv-angkut':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-box`} x1="7" y1="12" x2="29" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="55%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
            <linearGradient id={`${uid}-cab`} x1="28" y1="17" x2="41" y2="33" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <filter id={`${uid}-sh`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#075985" floodOpacity="0.3" />
            </filter>
          </defs>
          <ellipse cx="24" cy="40.5" rx="16" ry="2.8" fill="#075985" opacity="0.16" />
          <g filter={`url(#${uid}-sh)`}>
            {/* Cargo Box */}
            <rect x="6.5" y="13" width="22.5" height="19" rx="4" fill={`url(#${uid}-box)`} />
            <rect x="9.5" y="16" width="10" height="3" rx="1.5" fill="#FFFFFF" opacity="0.45" />
            {/* Cab */}
            <path d="M28.5 18H35.8C37.4 18 38.8 18.9 39.5 20.3L41.5 24.5V30.5C41.5 31.6 40.6 32.5 39.5 32.5H28.5V18Z" fill={`url(#${uid}-cab)`} />
            {/* Windshield */}
            <path d="M31 20.5H35.5C36.4 20.5 37.2 21 37.6 21.8L38.8 24.5H31V20.5Z" fill="#E0F2FE" />
            {/* Chassis */}
            <rect x="7" y="30.5" width="34" height="3.2" rx="1.6" fill="#1E293B" />
            {/* 3D Wheels */}
            <circle cx="15" cy="34.5" r="4.5" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="15" cy="34.5" r="1.6" fill="#CBD5E1" />
            <circle cx="34.5" cy="34.5" r="4.5" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="34.5" cy="34.5" r="1.6" fill="#CBD5E1" />
          </g>
        </svg>
      );
  }
}

