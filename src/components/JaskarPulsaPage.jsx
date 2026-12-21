import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Download,
  History,
  Loader2,
  MessageCircle,
  RefreshCw,
  Smartphone,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { api } from '../api/client';
import {
  PULSA_CATEGORIES,
  PULSA_OPERATORS,
  PULSA_PRODUCTS,
} from '../data/mockData';

function detectOperator(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 4) return null;
  const prefix = digits.startsWith('62')
    ? `0${digits.slice(2, 5)}`
    : digits.slice(0, 4);
  return PULSA_OPERATORS.find((op) => op.prefixes.includes(prefix)) || null;
}

function formatRupiah(num) {
  return `Rp ${Number(num || 0).toLocaleString('id-ID')}`;
}

export default function JaskarPulsaPage({
  defaultProfile,
  onBack,
  onNotifyToast,
  onOpenComplaint,
}) {
  const [category, setCategory] = useState('pulsa');
  const [targetNumber, setTargetNumber] = useState(defaultProfile?.phone || '');
  const [selectedOperator, setSelectedOperator] = useState('Telkomsel');
  const [selectedProductId, setSelectedProductId] = useState('p-10');
  const [paymentMethod, setPaymentMethod] = useState('QRIS');
  const [customerName, setCustomerName] = useState(
    defaultProfile?.name && defaultProfile.name !== 'Warga Kecamatan Cikancung!'
      ? defaultProfile.name
      : ''
  );
  const [favorites, setFavorites] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastTx, setLastTx] = useState(null);
  const [favLabel, setFavLabel] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [txs, favs] = await Promise.all([
        api.getPpobTransactions(),
        api.getPpobFavorites(),
      ]);
      setTransactions(txs || []);
      setFavorites(favs || []);
    } catch {
      // ignore initial error gracefully
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-detect operator prefix for mobile categories
  useEffect(() => {
    if (category === 'pln') {
      setSelectedOperator('PLN Prabayar');
      return;
    }
    if (category === 'game') {
      setSelectedOperator('Voucher Game');
      return;
    }
    const detected = detectOperator(targetNumber);
    if (detected) {
      setSelectedOperator(detected.name);
    }
  }, [targetNumber, category]);

  const productsForCategory = useMemo(
    () => PULSA_PRODUCTS.filter((p) => p.category === category),
    [category]
  );

  useEffect(() => {
    if (!productsForCategory.some((p) => p.id === selectedProductId)) {
      setSelectedProductId(productsForCategory[0]?.id || '');
    }
  }, [productsForCategory, selectedProductId]);

  const activeProduct = useMemo(
    () =>
      productsForCategory.find((p) => p.id === selectedProductId) ||
      productsForCategory[0] ||
      null,
    [productsForCategory, selectedProductId]
  );

  const cleanTarget = targetNumber.replace(/\D/g, '');
  const isTargetValid =
    category === 'pln'
      ? cleanTarget.length >= 10 && cleanTarget.length <= 13
      : category === 'game'
      ? targetNumber.trim().length >= 5
      : cleanTarget.length >= 10 && cleanTarget.length <= 14;

  const handleSaveFavorite = async () => {
    if (!isTargetValid) {
      onNotifyToast?.('Masukkan nomor tujuan yang valid terlebih dahulu.');
      return;
    }
    const label = favLabel.trim() || `${selectedOperator} (${targetNumber.trim()})`;
    try {
      await api.savePpobFavorite({
        label,
        targetNumber: targetNumber.trim(),
        operator: selectedOperator,
      });
      setFavLabel('');
      onNotifyToast?.('Nomor favorit disimpan!');
      await loadData();
    } catch (err) {
      onNotifyToast?.(err.message);
    }
  };

  const handleDeleteFavorite = async (id) => {
    try {
      await api.deletePpobFavorite(id);
      await loadData();
    } catch (err) {
      onNotifyToast?.(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isTargetValid || !activeProduct || isSubmitting) {
      onNotifyToast?.(
        category === 'pln'
          ? 'ID Pelanggan / Nomor Meter PLN harus 10–13 digit.'
          : 'Masukkan nomor tujuan yang valid.'
      );
      return;
    }
    setIsSubmitting(true);
    try {
      const created = await api.createPpobTransaction({
        category,
        operator: selectedOperator,
        targetNumber: targetNumber.trim(),
        productId: activeProduct.id,
        paymentMethod,
        customerName: customerName.trim() || 'Warga Cikancung',
        customerWa: category !== 'pln' && category !== 'game' ? targetNumber.trim() : '',
      });
      setLastTx(created);
      onNotifyToast?.(`Transaksi ${created.tx_code} dibuat (${created.status}).`);
      await loadData();
    } catch (err) {
      onNotifyToast?.(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadReceipt = (tx) => {
    const content = [
      '=== STRUK TRANSAKSI JASKAR PULSA ===',
      `Kode Transaksi : ${tx.tx_code}`,
      `Tanggal        : ${new Date(tx.created_at).toLocaleString('id-ID')}`,
      `Produk         : ${tx.product_name}`,
      `Operator       : ${tx.operator}`,
      `Nomor Tujuan   : ${tx.target_number}`,
      `Total Bayar    : ${formatRupiah(tx.sell_price)}`,
      `Pembayaran     : ${tx.payment_method}`,
      `Status         : ${tx.status}`,
      tx.admin_note ? `Catatan Admin  : ${tx.admin_note}` : '',
      '====================================',
      'JASA KARTA — Kecamatan Cikancung',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Struk-${tx.tx_code}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRepeatOrder = (tx) => {
    setCategory(tx.category || 'pulsa');
    setTargetNumber(tx.target_number || '');
    setSelectedOperator(tx.operator || 'Telkomsel');
    setSelectedProductId(tx.product_id || '');
    setPaymentMethod(tx.payment_method || 'QRIS');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    onNotifyToast?.(`Data ${tx.tx_code} dimuat untuk beli ulang.`);
  };

  return (
    <section className="subpage-wrap page-enter" aria-label="JASKAR PULSA">
      <div className="booking-topbar">
        <button
          type="button"
          className="back-circle-btn"
          onClick={onBack}
          aria-label="Kembali ke Beranda"
        >
          <ArrowLeft size={18} />
        </button>
        <div style={{ flex: 1 }}>
          <div className="booking-eyebrow">PULSA & DIGITAL • PPOB</div>
          <h2 className="booking-page-title">JASKAR PULSA</h2>
        </div>
        <button
          type="button"
          className="back-circle-btn"
          onClick={loadData}
          aria-label="Segarkan riwayat"
        >
          <RefreshCw size={15} className={isLoading ? 'spin-icon' : undefined} />
        </button>
      </div>

      <p style={{ fontSize: 12.5, color: '#475569', marginBottom: 12 }}>
        Isi Pulsa dan Paket Data Lebih Mudah Melalui JASA KARTA. Transaksi diproses setelah verifikasi pembayaran admin/provider.
      </p>

      {/* Product Category Tabs */}
      <div className="catalog-chip-row" style={{ marginBottom: 12 }}>
        {PULSA_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`filter-chip ${category === cat.id ? 'active' : ''}`}
            onClick={() => setCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <form className="booking-card" style={{ marginBottom: 14 }} onSubmit={handleSubmit}>
        <div className="booking-card-head">
          <Smartphone size={16} color="#0B63F6" />
          <span>1. Nomor Tujuan & Operator</span>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="ppob-target">
            {category === 'pln'
              ? 'ID Pelanggan / Nomor Meter PLN *'
              : category === 'game'
              ? 'User ID / Zone ID Game *'
              : 'Nomor HP Tujuan *'}
          </label>
          <input
            id="ppob-target"
            type="text"
            className="form-control"
            placeholder={
              category === 'pln'
                ? 'Contoh: 531234567890'
                : category === 'game'
                ? 'Contoh: 12345678 (1234)'
                : '08xxxxxxxxxx'
            }
            value={targetNumber}
            onChange={(e) => setTargetNumber(e.target.value)}
          />
          <div style={{ fontSize: 11, color: '#0B63F6', marginTop: 4, fontWeight: 700 }}>
            Operator terdeteksi: {selectedOperator}
          </div>
        </div>

        {category !== 'pln' && category !== 'game' && (
          <div className="form-group">
            <label className="form-label" htmlFor="ppob-op">
              Operator
            </label>
            <select
              id="ppob-op"
              className="form-control"
              value={selectedOperator}
              onChange={(e) => setSelectedOperator(e.target.value)}
            >
              {PULSA_OPERATORS.filter((o) => o.prefixes.length > 0).map((o) => (
                <option key={o.id} value={o.name}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Favorite Numbers */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          <input
            type="text"
            className="form-control"
            style={{ flex: 1, minWidth: 140, padding: '7px 10px', fontSize: 12 }}
            placeholder="Label favorit (misal: Nomor Ibu)"
            value={favLabel}
            onChange={(e) => setFavLabel(e.target.value)}
          />
          <button
            type="button"
            className="secondary-btn"
            style={{ width: 'auto', padding: '7px 12px', fontSize: 12 }}
            onClick={handleSaveFavorite}
          >
            <Bookmark size={13} />
            <span>Simpan Favorit</span>
          </button>
        </div>

        {favorites.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {favorites.map((fav) => (
              <div
                key={fav.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: '#EFF6FF',
                  border: '1px solid #BFDBFE',
                  borderRadius: 999,
                  padding: '4px 10px',
                  fontSize: 11,
                }}
              >
                <button
                  type="button"
                  style={{ border: 'none', background: 'none', color: '#0C2F75', fontWeight: 700, cursor: 'pointer' }}
                  onClick={() => setTargetNumber(fav.target_number)}
                >
                  {fav.label}
                </button>
                <button
                  type="button"
                  style={{ border: 'none', background: 'none', color: '#DC2626', cursor: 'pointer', display: 'flex' }}
                  aria-label="Hapus favorit"
                  onClick={() => handleDeleteFavorite(fav.id)}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="booking-card-head" style={{ marginTop: 6 }}>
          <Zap size={16} color="#F59E0B" />
          <span>2. Pilih Nominal Produk</span>
        </div>

        <div className="ppob-product-grid">
          {productsForCategory.map((prod) => {
            const active = activeProduct?.id === prod.id;
            return (
              <button
                key={prod.id}
                type="button"
                className={`ppob-prod-card ${active ? 'active' : ''}`}
                onClick={() => setSelectedProductId(prod.id)}
              >
                <div className="ppob-prod-name">{prod.name}</div>
                <div className="ppob-prod-price">{formatRupiah(prod.price)}</div>
              </button>
            );
          })}
        </div>

        <div className="booking-two-col" style={{ marginTop: 12 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="ppob-name">
              Nama Pembeli
            </label>
            <input
              id="ppob-name"
              type="text"
              className="form-control"
              placeholder="Nama Anda"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ppob-pay">
              Metode Pembayaran
            </label>
            <select
              id="ppob-pay"
              className="form-control"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="QRIS">QRIS JASA KARTA</option>
              <option value="Transfer Bank">Transfer Bank</option>
              <option value="Tunai / COD">Tunai / COD Posko</option>
            </select>
          </div>
        </div>

        {activeProduct && (
          <div className="booking-summary-box" style={{ marginBottom: 12 }}>
            <div className="summary-row">
              <span>Produk</span>
              <strong>{activeProduct.name}</strong>
            </div>
            <div className="summary-row">
              <span>Tujuan</span>
              <strong>{targetNumber || '-'}</strong>
            </div>
            <div className="summary-row">
              <span>Total Bayar</span>
              <strong style={{ color: '#0B63F6' }}>
                {formatRupiah(activeProduct.price)}
              </strong>
            </div>
          </div>
        )}

        <button
          type="submit"
          className="wa-submit-btn"
          disabled={!isTargetValid || !activeProduct || isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={16} className="spin-icon" />
              <span>Membuat Transaksi...</span>
            </>
          ) : (
            <>
              <Sparkles size={16} />
              <span>Buat Transaksi JASKAR PULSA</span>
            </>
          )}
        </button>
      </form>

      {lastTx && (
        <div
          className="booking-card page-enter"
          style={{ marginBottom: 14, borderColor: '#86EFAC', background: '#F0FDF4' }}
        >
          <div className="booking-card-head" style={{ color: '#15803D' }}>
            <CheckCircle2 size={17} />
            <span>Transaksi Tercatat ({lastTx.tx_code})</span>
          </div>
          <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.5 }}>
            <strong>{lastTx.product_name}</strong> ke <strong>{lastTx.target_number}</strong> •{' '}
            {formatRupiah(lastTx.sell_price)} ({lastTx.payment_method})
            <br />
            Status saat ini: <strong>{lastTx.status}</strong>. Silakan konfirmasi pembayaran ke Admin jika memilih Transfer/QRIS.
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="secondary-btn"
              style={{ width: 'auto', padding: '7px 12px', fontSize: 12 }}
              onClick={() => handleDownloadReceipt(lastTx)}
            >
              <Download size={14} />
              <span>Download Struk</span>
            </button>
            <button
              type="button"
              className="secondary-btn"
              style={{ width: 'auto', padding: '7px 12px', fontSize: 12 }}
              onClick={() => onOpenComplaint?.(lastTx)}
            >
              <MessageCircle size={14} />
              <span>Komplain / Konfirmasi Admin</span>
            </button>
          </div>
        </div>
      )}

      {/* Transaction History */}
      <div className="booking-card">
        <div className="booking-card-head">
          <History size={16} color="#0C2F75" />
          <span>Riwayat Transaksi JASKAR PULSA ({transactions.length})</span>
        </div>

        {transactions.length === 0 ? (
          <div style={{ fontSize: 12, color: '#64748B', textAlign: 'center', padding: 12 }}>
            Belum ada riwayat transaksi pulsa/digital.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {transactions.map((tx) => (
              <div
                key={tx.id}
                style={{
                  border: '1px solid #E2E8F0',
                  borderRadius: 12,
                  padding: '10px 12px',
                  background: '#F8FAFC',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <div>
                    <span className="ticket-pill" style={{ marginBottom: 3 }}>
                      {tx.tx_code}
                    </span>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                      {tx.product_name}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#64748B' }}>
                      {tx.operator} • {tx.target_number} • {formatRupiah(tx.sell_price)}
                    </div>
                  </div>
                  <span className="package-tag" style={{ marginBottom: 0 }}>
                    {tx.status}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="secondary-btn"
                    style={{ width: 'auto', padding: '5px 10px', fontSize: 11 }}
                    onClick={() => handleRepeatOrder(tx)}
                  >
                    Beli Ulang
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    style={{ width: 'auto', padding: '5px 10px', fontSize: 11 }}
                    onClick={() => handleDownloadReceipt(tx)}
                  >
                    <Download size={12} /> Struk
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

