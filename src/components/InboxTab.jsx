import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, ChevronRight, Send } from 'lucide-react';
import CustomerBotModal from './CustomerBotModal';

export default function InboxTab({
  threads,
  activeThreadId,
  onSelectThread,
  onMarkAllRead,
  onSendMessage,
}) {
  const [draft, setDraft] = useState('');
  const [showBotModal, setShowBotModal] = useState(false);
  const endRef = useRef(null);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const unreadCount = threads.filter((t) => t.unread).length;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages?.length]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeThread) return;
    onSendMessage(activeThread.id, text);
    setDraft('');
  };

  if (activeThread) {
    return (
      <section className="subpage-wrap" aria-label="Ruang Obrolan">
        <div className="chat-box">
          <div className="chat-header">
            <button
              type="button"
              onClick={() => onSelectThread(null)}
              aria-label="Kembali ke daftar inbox"
              style={{
                border: 'none',
                background: '#E2E8F0',
                width: 32,
                height: 32,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#0F172A',
              }}
            >
              <ArrowLeft size={16} />
            </button>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0F172A' }}>
                {activeThread.sender}
              </div>
              <div style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>
                {activeThread.role} • Online
              </div>
            </div>
          </div>

          <div className="chat-messages">
            {activeThread.messages.map((msg) => (
              <div key={msg.id} className={`chat-bubble ${msg.from}`}>
                <div>{msg.text}</div>
                <div className="chat-time">{msg.time}</div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <form className="chat-input-bar" onSubmit={handleSubmit}>
            <input
              type="text"
              className="form-control"
              style={{ borderRadius: 999, padding: '9px 14px' }}
              placeholder="Tulis pesan ke admin / petugas..."
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button
              type="submit"
              aria-label="Kirim pesan"
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                border: 'none',
                background: '#0B63F6',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="subpage-wrap" aria-label="Inbox Pesan">
      <div className="section-header">
        <h2 className="section-title">Inbox</h2>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            type="button"
            className="section-link"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={() => setShowBotModal(true)}
          >
            <Bot size={14} />
            <span>Tanya Bot</span>
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              className="section-link"
              onClick={onMarkAllRead}
            >
              Tandai sudah dibaca
            </button>
          )}
        </div>
      </div>

      <div className="package-list">
        {threads.map((thr) => {
          const lastMsg = thr.messages[thr.messages.length - 1];
          return (
            <div
              key={thr.id}
              role="button"
              tabIndex={0}
              className="package-card clickable"
              style={{
                borderColor: thr.unread ? '#BFDBFE' : '#E6ECF5',
                background: thr.unread ? '#F8FBFF' : '#FFFFFF',
              }}
              onClick={() => onSelectThread(thr.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectThread(thr.id);
                }
              }}
            >
              <div className="package-info">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span className="package-name">{thr.sender}</span>
                  <span style={{ fontSize: 11, color: '#64748B' }}>
                    {lastMsg?.time || thr.time}
                  </span>
                </div>
                <div
                  className="package-meta"
                  style={{
                    marginTop: 4,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    fontWeight: thr.unread ? 600 : 400,
                    color: thr.unread ? '#1E293B' : '#64748B',
                  }}
                >
                  {lastMsg?.from === 'me' ? 'Anda: ' : ''}
                  {lastMsg?.text}
                </div>
              </div>
              {thr.unread ? (
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    background: '#0B63F6',
                    flexShrink: 0,
                  }}
                />
              ) : (
                <ChevronRight size={16} color="#94A3B8" />
              )}
            </div>
          );
        })}
      </div>

      <CustomerBotModal
        open={showBotModal}
        onClose={() => setShowBotModal(false)}
      />
    </section>
  );
}

