import { FileText, HelpCircle, Mail } from 'lucide-react';

function HomeFilledIcon({ active }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 10.6L12 3L21 10.6V20C21 20.5523 20.5523 21 20 21H14.5V14.5H9.5V21H4C3.44772 21 3 20.5523 3 20V10.6Z"
        fill={active ? '#0B63F6' : 'none'}
        stroke={active ? '#0B63F6' : '#6B7688'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const NAV_ITEMS = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'pesanan', label: 'Pesanan' },
  { id: 'bantuan', label: 'Bantuan' },
  { id: 'inbox', label: 'Inbox' },
];

export default function BottomNav({ activeTab, onChange, unreadCount = 0 }) {
  return (
    <nav className="bottom-nav" aria-label="Navigasi Utama">
      {NAV_ITEMS.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${active ? 'active' : ''}`}
            onClick={() => onChange(item.id)}
            aria-current={active ? 'page' : undefined}
          >
            {active && <span className="nav-active-pill" />}
            <span style={{ position: 'relative', display: 'inline-flex' }}>
              {item.id === 'beranda' && <HomeFilledIcon active={active} />}
              {item.id === 'pesanan' && <FileText size={21} strokeWidth={2} />}
              {item.id === 'bantuan' && <HelpCircle size={21} strokeWidth={2} />}
              {item.id === 'inbox' && <Mail size={21} strokeWidth={2} />}
              {item.id === 'inbox' && unreadCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -2,
                    right: -4,
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#EF4444',
                    border: '1.5px solid #fff',
                  }}
                />
              )}
            </span>
            <span className="nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

