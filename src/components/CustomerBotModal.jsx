import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bot, Loader2, Send, Sparkles, X } from 'lucide-react';
import { api } from '../api/client';

export default function CustomerBotModal({ open, onClose }) {
  const [botName, setBotName] = useState('Bot Asisten JASA KARTA');
  const [messages, setMessages] = useState([
    {
      id: 'cbot-welcome',
      from: 'bot',
      text: 'Sampurasun! Saya Bot Asisten JASA KARTA Kecamatan Cikancung. Ketik nomor tiket Anda (contoh: JK-2612-0001), tanyakan daftar 9 layanan, rating kepuasan pelanggan, atau kontak WhatsApp Admin.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    api
      .getBotConfig()
      .then((cfg) => {
        if (cfg?.botName) setBotName(cfg.botName);
        if (cfg?.welcomeMessage) {
          setMessages((prev) =>
            prev.length === 1 && prev[0].id === 'cbot-welcome'
              ? [{ ...prev[0], text: cfg.welcomeMessage }]
              : prev
          );
        }
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const sendQuery = async (overrideText) => {
    const q = String(overrideText !== undefined ? overrideText : input).trim();
    if (!q || sending) return;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, from: 'me', text: q }]);
    if (overrideText === undefined) setInput('');
    setSending(true);
    try {
      const res = await api.askCustomerBot(q);
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}`, from: 'bot', text: res.reply },
      ]);
      window.setTimeout(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-err-${Date.now()}`,
          from: 'bot',
          text: err.message || 'Maaf, bot sedang sibuk. Silakan hubungi Admin WhatsApp.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  return createPortal(
    <div className="popup-overlay" onClick={onClose} role="presentation">
      <div
        className="popup-dialog customer-bot-dialog"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={botName}
      >
        <div className="admin-bot-win-head" style={{ borderRadius: '18px 18px 0 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <div className="admin-bot-avatar">
              <Bot size={18} />
            </div>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>{botName}</div>
              <div style={{ fontSize: 11, opacity: 0.85, display: 'flex', alignItems: 'center', gap: 4 }}>
                <Sparkles size={11} />
                <span>Respon Otomatis 24 Jam</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="saas-drawer-close"
            onClick={onClose}
            aria-label="Tutup Bot"
          >
            <X size={16} />
          </button>
        </div>

        <div className="bot-quick-prompts compact">
          {[
            { label: '9 Layanan', prompt: 'Daftar layanan JASA KARTA' },
            { label: 'Rating Layanan', prompt: 'Lihat rating kepuasan pelanggan' },
            { label: 'Kontak Admin', prompt: 'Kontak WhatsApp admin' },
            { label: 'Jam Buka', prompt: 'Jam operasional JASA KARTA' },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              className="bot-prompt-chip"
              onClick={() => sendQuery(c.prompt)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="bot-chat-stream compact" style={{ height: 270 }}>
          {messages.map((m) => (
            <div key={m.id} className={`bot-msg-bubble ${m.from}`}>
              <div className="bot-msg-text">{m.text}</div>
            </div>
          ))}
          {sending && (
            <div className="bot-msg-bubble bot">
              <Loader2 size={14} className="spin-icon" />
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          className="bot-input-row"
          style={{ padding: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            sendQuery();
          }}
        >
          <input
            type="text"
            className="form-control"
            style={{ minHeight: 42, fontSize: 13 }}
            placeholder="Ketik pertanyaan atau nomor tiket (JK-...)..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button
            type="submit"
            className="admin-touch-btn primary compact-btn"
            disabled={sending || !input.trim()}
          >
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}

