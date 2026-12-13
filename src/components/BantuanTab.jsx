import { useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  MessageCircle,
  Search,
  Send,
} from 'lucide-react';
import { ADMIN_CONTACTS, FAQS } from '../data/mockData';
import CustomerBotModal from './CustomerBotModal';

export default function BantuanTab({
  onSubmitQuestion,
  onOpenAdminChat,
}) {
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState(FAQS[0].id);
  const [topic, setTopic] = useState('Pertanyaan Layanan');
  const [questionText, setQuestionText] = useState('');
  const [showBotModal, setShowBotModal] = useState(false);

  const visibleFaqs = FAQS.filter((f) => {
    const q = faqQuery.trim().toLowerCase();
    return (
      !q ||
      f.q.toLowerCase().includes(q) ||
      f.a.toLowerCase().includes(q)
    );
  });

  const handleSend = (e) => {
    e.preventDefault();
    if (!questionText.trim()) return;
    onSubmitQuestion(topic, questionText.trim());
    setQuestionText('');
  };

  return (
    <section className="subpage-wrap" aria-label="Pusat Bantuan">
      <h2 className="section-title" style={{ marginBottom: 12 }}>
        Pusat Bantuan Warga
      </h2>

      {/* Posko Quick Contact — 2 Admin Resmi */}
      <div
        className="empty-card"
        style={{
          marginTop: 0,
          marginBottom: 14,
          background: 'linear-gradient(135deg, #0C2F75 0%, #0B63F6 100%)',
          color: '#FFFFFF',
          border: 'none',
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 800 }}>
          Posko Admin Resmi JASA KARTA Cikancung
        </div>
        <p style={{ fontSize: 12, opacity: 0.9, marginTop: 4, lineHeight: 1.45 }}>
          Hubungi langsung salah satu admin kami via WhatsApp untuk konfirmasi
          pesanan atau bantuan darurat setiap hari pukul 07.00 – 20.00 WIB.
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 8,
            marginTop: 12,
          }}
        >
          {ADMIN_CONTACTS.map((adm) => (
            <a
              key={adm.id}
              href={`https://wa.me/${adm.waNumber}?text=${encodeURIComponent(
                `Halo Admin ${adm.name}, saya warga Cikancung ingin bertanya tentang layanan JASA KARTA.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                borderRadius: 12,
                padding: '10px 12px',
                background: '#16A34A',
                color: '#FFFFFF',
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 4px 12px rgba(0,0,0,0.16)',
              }}
            >
              <MessageCircle size={17} style={{ flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 800, lineHeight: 1.2 }}>
                  {adm.name}
                </div>
                <div style={{ fontSize: 11, opacity: 0.92 }}>
                  WA: {adm.phoneDisplay}
                </div>
              </div>
            </a>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowBotModal(true)}
            style={{
              flex: 1,
              minWidth: 140,
              border: 'none',
              borderRadius: 10,
              padding: '9px 12px',
              background: '#F7A600',
              color: '#0F172A',
              fontSize: 12,
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
            }}
          >
            <Bot size={15} />
            <span>Tanya Bot JASA KARTA</span>
          </button>
          <button
            type="button"
            onClick={onOpenAdminChat}
            style={{
              flex: 1,
              minWidth: 120,
              border: 'none',
              borderRadius: 10,
              padding: '9px 12px',
              background: '#FFFFFF',
              color: '#0B2B6E',
              fontSize: 12,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
            }}
          >
            <MessageCircle size={15} />
            <span>Chat Inbox</span>
          </button>
        </div>
      </div>

      {/* FAQ Search */}
      <div
        className="search-box"
        style={{
          border: '1px solid #E2E8F0',
          boxShadow: 'none',
          height: 40,
          marginBottom: 12,
        }}
      >
        <Search size={16} color="#8A94A6" />
        <input
          type="text"
          value={faqQuery}
          onChange={(e) => setFaqQuery(e.target.value)}
          placeholder="Cari pertanyaan umum (FAQ)..."
        />
      </div>

      {/* FAQ Accordion */}
      <div className="package-list" style={{ marginBottom: 16 }}>
        {visibleFaqs.map((faq) => {
          const isOpen = openFaqId === faq.id;
          return (
            <button
              key={faq.id}
              type="button"
              className="empty-card"
              style={{
                marginTop: 0,
                textAlign: 'left',
                cursor: 'pointer',
                padding: '14px',
              }}
              onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <HelpCircle size={17} color="#0B63F6" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
                    {faq.q}
                  </span>
                </div>
                {isOpen ? (
                  <ChevronUp size={16} color="#64748B" />
                ) : (
                  <ChevronDown size={16} color="#64748B" />
                )}
              </div>
              {isOpen && (
                <p
                  style={{
                    fontSize: 12,
                    color: '#475569',
                    marginTop: 9,
                    paddingLeft: 26,
                    lineHeight: 1.5,
                  }}
                >
                  {faq.a}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Ask / Report Form */}
      <form className="empty-card" style={{ marginTop: 0 }} onSubmit={handleSend}>
        <h3 style={{ fontSize: 14, fontWeight: 800, marginBottom: 10 }}>
          Kirim Pertanyaan atau Laporan
        </h3>
        <div className="form-group">
          <label className="form-label" htmlFor="help-topic">
            Topik
          </label>
          <select
            id="help-topic"
            className="form-control"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          >
            <option value="Pertanyaan Layanan">Pertanyaan Layanan</option>
            <option value="Kendala Pesanan">Kendala Pesanan</option>
            <option value="Kerja Sama / Acara RW">Kerja Sama / Acara RW</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="help-msg">
            Pesan Anda
          </label>
          <textarea
            id="help-msg"
            rows={3}
            className="form-control"
            placeholder="Tulis pertanyaan atau keluhan Anda di sini..."
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
          />
        </div>
        <button type="submit" className="primary-btn">
          <Send size={15} />
          <span>Kirim ke Admin Karang Taruna</span>
        </button>
      </form>

      <CustomerBotModal
        open={showBotModal}
        onClose={() => setShowBotModal(false)}
      />
    </section>
  );
}

