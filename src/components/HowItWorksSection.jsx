import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Info,
  MessageCircle,
  Search,
  Sparkles,
  Star,
  Ticket,
  UserCheck,
  Users,
} from 'lucide-react';

const STEPS = [
  {
    step: '01',
    title: 'Pilih Layanan & Isi Form',
    desc: 'Tentukan paket, tanggal, jam, serta keperluan Anda.',
    tooltip:
      'Pilih dari 11 layanan resmi JASA KARTA, isi tanggal, waktu, lokasi jemput/tujuan, dan metode pembayaran.',
    icon: ClipboardCheck,
  },
  {
    step: '02',
    title: 'Terima Nomor Tiket',
    desc: 'Sistem membuat tiket unik dan meneruskan informasi pemesanan ke WhatsApp Admin.',
    tooltip:
      'Tiket otomatis berformat JK-YYMM-XXXX diterbitkan secara real-time untuk pelacakan status.',
    icon: Ticket,
  },
  {
    step: '03',
    title: 'Penugasan Anggota',
    desc: 'Admin mengarahkan anggota yang bersedia dan mengirimkan informasi penugasan.',
    tooltip:
      'Admin memilih anggota Karang Taruna yang berstatus Siap Bertugas dan mengirimkan data petugas.',
    icon: Users,
  },
  {
    step: '04',
    title: 'Selesai & Beri Ulasan',
    desc: 'Lacak progres melalui nomor tiket, lalu berikan rating 1–5 bintang.',
    tooltip:
      'Setelah pekerjaan selesai, berikan rating 1–5 bintang dan ulasan untuk menjaga kualitas layanan.',
    icon: CheckCircle2,
  },
];

const TICKET_DEMO = 'JK-2612-0001';

export default function HowItWorksSection({ onStartBooking }) {
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [typedLen, setTypedLen] = useState(TICKET_DEMO.length);
  const [assignedReady, setAssignedReady] = useState(false);
  const [demoRating, setDemoRating] = useState(5);
  const [openTooltip, setOpenTooltip] = useState(null);
  const [rippleKey, setRippleKey] = useState(0);

  // Scroll reveal via IntersectionObserver
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Auto-cycle steps gently (respects prefers-reduced-motion)
  useEffect(() => {
    if (!isVisible || !autoPlay) return undefined;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) return undefined;

    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % STEPS.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [isVisible, autoPlay]);

  // Stage 02: Ticket typing simulation
  useEffect(() => {
    if (activeStep !== 1) {
      setTypedLen(TICKET_DEMO.length);
      return undefined;
    }
    setTypedLen(3);
    const id = window.setInterval(() => {
      setTypedLen((len) => {
        if (len >= TICKET_DEMO.length) {
          window.clearInterval(id);
          return len;
        }
        return len + 1;
      });
    }, 85);
    return () => window.clearInterval(id);
  }, [activeStep]);

  // Stage 03: Status morph simulation ('Menunggu' -> 'Anggota Ditugaskan')
  useEffect(() => {
    if (activeStep !== 2) {
      setAssignedReady(false);
      return undefined;
    }
    setAssignedReady(false);
    const t = window.setTimeout(() => setAssignedReady(true), 1150);
    return () => window.clearTimeout(t);
  }, [activeStep]);

  const progressPct = Math.round(((activeStep + 1) / STEPS.length) * 100);

  const handleCtaClick = () => {
    setRippleKey((k) => k + 1);
    onStartBooking?.();
  };

  return (
    <section
      ref={sectionRef}
      className={`hiw-premium-section ${isVisible ? 'is-visible' : ''}`}
      aria-label="Cara Kerja Pemesanan"
    >
      <div className="hiw-glow-orb orb-1" aria-hidden="true" />
      <div className="hiw-glow-orb orb-2" aria-hidden="true" />

      {/* Header */}
      <div className="hiw-header">
        <div>
          <div className="hiw-eyebrow">
            <Sparkles size={12} />
            <span>ALUR LAYANAN DIGITAL</span>
          </div>
          <h3 className="hiw-title">Cara Kerja Pemesanan</h3>
          <p className="hiw-subtitle">
            Pesan layanan dengan mudah, cepat, dan transparan melalui JASA KARTA.
          </p>
        </div>

        {/* Step Progress Pill Indicator */}
        <div className="hiw-progress-pill" aria-label="Indikator progres tahapan">
          <span className="hiw-progress-text">
            Tahap <strong>0{activeStep + 1}</strong> / 04
          </span>
          <div className="hiw-progress-bar">
            <div
              className="hiw-progress-fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Interactive Step Selector Pills */}
      <div className="hiw-step-tabs" role="tablist" aria-label="Pilih tahapan">
        {STEPS.map((s, idx) => (
          <button
            key={s.step}
            type="button"
            role="tab"
            aria-selected={activeStep === idx}
            className={`hiw-step-tab ${activeStep === idx ? 'active' : ''} ${
              idx < activeStep ? 'passed' : ''
            }`}
            onClick={() => {
              setAutoPlay(false);
              setActiveStep(idx);
            }}
          >
            <span>{s.step}</span>
          </button>
        ))}
      </div>

      {/* Animated Timeline (Vertical on Mobile, Horizontal on Wide Desktop) */}
      <div className="hiw-timeline">
        <div className="hiw-track-line" aria-hidden="true">
          <div
            className="hiw-track-glow"
            style={{ '--hiw-progress': `${(activeStep / (STEPS.length - 1)) * 100}%` }}
          />
        </div>

        <div className="hiw-cards-grid">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = activeStep === idx;
            const isPassed = idx < activeStep;

            return (
              <article
                key={item.step}
                style={{ '--stagger': `${idx * 90}ms` }}
                className={`hiw-card ${isActive ? 'active' : ''} ${
                  isPassed ? 'passed' : ''
                }`}
                onClick={() => {
                  setAutoPlay(false);
                  setActiveStep(idx);
                }}
              >
                <div className="hiw-node-badge">
                  <span className="hiw-node-num">{item.step}</span>
                  <span className="hiw-node-icon">
                    <Icon size={15} />
                  </span>
                </div>

                <div className="hiw-card-body">
                  <div className="hiw-card-head">
                    <h4 className="hiw-card-title">
                      {item.step} – {item.title}
                    </h4>
                    <button
                      type="button"
                      className="hiw-info-btn"
                      aria-label={`Info tahap ${item.step}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenTooltip((prev) =>
                          prev === item.step ? null : item.step
                        );
                      }}
                    >
                      <Info size={13} />
                    </button>
                  </div>

                  <p className="hiw-card-desc">{item.desc}</p>

                  {openTooltip === item.step && (
                    <div className="hiw-tooltip page-enter">{item.tooltip}</div>
                  )}

                  {/* Interactive Stage Micro-Illustrations */}
                  <div className="hiw-stage-demo">
                    {idx === 0 && (
                      <div className="hiw-demo-01">
                        <div className="hiw-mini-form-row">
                          <span className="hiw-mini-chip">Paket</span>
                          <span className="hiw-mini-chip">Tanggal</span>
                          <span className="hiw-mini-chip">Jam</span>
                          <span className="hiw-mini-chip accent">Keperluan</span>
                        </div>
                      </div>
                    )}

                    {idx === 1 && (
                      <div className="hiw-demo-02">
                        <div className="hiw-ticket-sim">
                          <Ticket size={13} color="#0B63F6" />
                          <span className="hiw-ticket-code">
                            {TICKET_DEMO.slice(0, typedLen)}
                          </span>
                          <span className="hiw-notif-badge">Terbit!</span>
                        </div>
                        <span className="hiw-wa-pulse" title="Terhubung WhatsApp Admin">
                          <MessageCircle size={13} />
                        </span>
                      </div>
                    )}

                    {idx === 2 && (
                      <div className="hiw-demo-03">
                        <div className="hiw-connect-flow">
                          <span className="hiw-admin-dot" title="Admin">
                            A
                          </span>
                          <span className="hiw-connect-beam">
                            <Search size={10} />
                          </span>
                          <div className="hiw-avatar-stack">
                            <span className="hiw-mem-dot m1">D</span>
                            <span className="hiw-mem-dot m2">R</span>
                            <span className="hiw-mem-dot m3">Y</span>
                          </div>
                        </div>
                        <span
                          className={`hiw-assign-pill ${
                            assignedReady ? 'ready' : 'wait'
                          }`}
                        >
                          <UserCheck size={11} />
                          <span>
                            {assignedReady ? 'Anggota Ditugaskan' : 'Menunggu'}
                          </span>
                        </span>
                      </div>
                    )}

                    {idx === 3 && (
                      <div className="hiw-demo-04">
                        <div className="hiw-stars-row">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              className="hiw-star-btn"
                              aria-label={`Simulasi ${s} bintang`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setAutoPlay(false);
                                setActiveStep(3);
                                setDemoRating(s);
                              }}
                            >
                              <Star
                                size={14}
                                color="#F59E0B"
                                fill={s <= demoRating ? '#F59E0B' : 'none'}
                              />
                            </button>
                          ))}
                          <span className="hiw-thanks-text">
                            Terima Kasih Telah Menggunakan JASA KARTA
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Primary CTA Button with Ripple */}
      <button
        key={rippleKey}
        type="button"
        className="hiw-cta-btn"
        onClick={handleCtaClick}
      >
        <span>Mulai Booking Sekarang</span>
        <ArrowRight size={16} />
      </button>
    </section>
  );
}

