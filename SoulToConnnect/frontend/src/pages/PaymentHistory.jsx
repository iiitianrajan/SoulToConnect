import { createElement, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  LoaderCircle,
  Printer,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { financeRequest, formatFinanceDate, formatMoney } from '../services/financeApi';

const contextLabels = {
  catalog_hold: 'Booked service',
  puja_booking: 'Puja booking',
  wallet_topup: 'Wallet top-up',
  standalone: 'Payment',
};

const activityTheme = (entry) => {
  if (entry.type === 'PAYMENT_DEBIT') {
    return entry.status === 'REVIEW'
      ? { label: 'Support review', color: '#92400e', background: '#fffbeb' }
      : { label: 'Payment debit', color: '#9a3412', background: '#fff7ed' };
  }
  if (entry.status === 'PROCESSED') return { label: 'Refund credited', color: '#166534', background: '#f0fdf4' };
  if (entry.status === 'FAILED') return { label: 'Refund failed', color: '#b91c1c', background: '#fef2f2' };
  return { label: 'Refund pending', color: '#92400e', background: '#fffbeb' };
};

const InvoiceModal = ({ invoice, onClose }) => (
  <AnimatePresence>
    {invoice && (
      <Motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="finance-invoice-overlay fixed inset-0 z-[10020] grid place-items-center p-4"
        style={{ background: 'rgba(18,24,38,.52)', backdropFilter: 'blur(9px)' }}
        onClick={onClose}
      >
        <Motion.article
          initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12 }} onClick={(event) => event.stopPropagation()}
          className="finance-invoice w-full overflow-auto"
          style={{ maxWidth: 760, maxHeight: '92vh', borderRadius: 28, background: '#fff', boxShadow: 'var(--shadow-lg)' }}
        >
          <header style={{ padding: '28px 30px', background: 'linear-gradient(135deg,#441111,#7a2d00)', color: '#fff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'flex-start' }}>
              <div>
                <p style={{ opacity: .72, fontSize: 11, fontWeight: 800, letterSpacing: '.14em', textTransform: 'uppercase' }}>SoulToConnect</p>
                <h2 style={{ fontSize: 28, fontWeight: 850, marginTop: 5 }}>Payment receipt</h2>
                <p style={{ opacity: .82, fontSize: 13, marginTop: 5 }}>{invoice.number}</p>
              </div>
              <button type="button" className="invoice-no-print" onClick={onClose} aria-label="Close invoice" style={{ width: 36, height: 36, borderRadius: 999, border: '1px solid rgba(255,255,255,.25)', background: 'rgba(255,255,255,.1)', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><X size={17} /></button>
            </div>
          </header>

          <div style={{ padding: '28px 30px' }}>
            <div className="invoice-meta-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div style={{ padding: 17, borderRadius: 16, background: 'var(--bg-soft)' }}>
                <p style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-soft)', textTransform: 'uppercase', letterSpacing: '.12em' }}>Billed to</p>
                <p style={{ fontWeight: 800, color: 'var(--text-heading)', marginTop: 6 }}>{invoice.customer.name}</p>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{invoice.customer.email}</p>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{invoice.customer.phone}</p>
              </div>
              <div style={{ padding: 17, borderRadius: 16, background: 'var(--bg-soft)' }}>
                <p style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-soft)', textTransform: 'uppercase', letterSpacing: '.12em' }}>Payment details</p>
                <p style={{ fontWeight: 800, color: 'var(--text-heading)', marginTop: 6 }}>{formatFinanceDate(invoice.issuedAt)}</p>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Razorpay payment</p>
                <p style={{ fontSize: 11, color: 'var(--text-soft)', overflowWrap: 'anywhere' }}>{invoice.payment.gatewayPaymentId || invoice.payment.gatewayOrderId}</p>
              </div>
            </div>

            <div style={{ marginTop: 22, border: '1px solid var(--border-soft)', borderRadius: 18, overflow: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, padding: '17px 18px', background: 'var(--accent-bg)' }}>
                <div>
                  <p style={{ fontWeight: 800, color: 'var(--text-heading)' }}>
                    {invoice.serviceBooking?.serviceId?.name || invoice.pujaBooking?.puja?.name || contextLabels[invoice.payment.contextType] || 'SoulToConnect payment'}
                  </p>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{contextLabels[invoice.payment.contextType]}</p>
                </div>
                <strong style={{ color: 'var(--text-heading)', whiteSpace: 'nowrap' }}>{formatMoney(invoice.payment.amountMinor, invoice.payment.currency)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '17px 18px', borderTop: '1px solid var(--border-soft)' }}>
                <strong style={{ color: 'var(--text-heading)' }}>Total paid</strong>
                <strong style={{ color: 'var(--primary)', fontSize: 20 }}>{formatMoney(invoice.payment.amountMinor, invoice.payment.currency)}</strong>
              </div>
            </div>

            {invoice.payment.refund?.status !== 'NOT_REQUIRED' && (
              <div style={{ marginTop: 16, padding: '13px 16px', borderRadius: 14, background: '#fff7ed', color: '#9a3412', fontSize: 13 }}>
                Refund status: <strong>{invoice.payment.refund.status}</strong>
                {invoice.payment.refund.amountMinor > 0 && ` · ${formatMoney(invoice.payment.refund.amountMinor, invoice.payment.currency)}`}
              </div>
            )}

            <footer className="invoice-no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 24 }}>
              <button type="button" onClick={onClose} style={{ border: '1px solid var(--border-soft)', background: '#fff', color: 'var(--text-muted)', borderRadius: 999, padding: '10px 17px', fontWeight: 750, cursor: 'pointer' }}>Close</button>
              <button type="button" onClick={() => window.print()} className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, border: 0, cursor: 'pointer' }}><Printer size={15} /> Print receipt</button>
            </footer>
          </div>
        </Motion.article>
      </Motion.div>
    )}
  </AnimatePresence>
);

const PaymentHistory = () => {
  const [activity, setActivity] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState('');

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await financeRequest('/api/finance/payments?limit=50');
      setActivity(data.activity || []);
      setSummary(data.summary || {});
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPayments(); }, [loadPayments]);

  const openInvoice = async (paymentId) => {
    setInvoiceLoading(paymentId);
    try {
      const data = await financeRequest(`/api/finance/payments/${paymentId}/invoice`);
      setInvoice(data.invoice);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setInvoiceLoading('');
    }
  };

  const summaryLabel = (field) => Object.entries(summary).length
    ? Object.entries(summary).map(([itemCurrency, amounts]) => formatMoney(amounts[field] || 0, itemCurrency)).join(' + ')
    : formatMoney(0, 'INR');

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '44px 18px 90px' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <Motion.header initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 18, flexWrap: 'wrap', marginBottom: 25 }}>
          <div>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '6px 12px', borderRadius: 999, background: 'var(--accent-bg)', color: 'var(--primary)', fontSize: 11, fontWeight: 850, letterSpacing: '.1em', textTransform: 'uppercase' }}><ShieldCheck size={14} /> Secure payments</span>
            <h1 style={{ color: 'var(--text-heading)', fontSize: 'clamp(2rem,5vw,3.2rem)', fontWeight: 850, lineHeight: 1.08, marginTop: 12 }}>Payment activity</h1>
            <p style={{ color: 'var(--text-muted)', maxWidth: 630, marginTop: 9 }}>Your successful payment debits and refund credits are recorded separately, with a receipt linked to the original payment.</p>
          </div>
          <button type="button" onClick={loadPayments} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 15px', borderRadius: 999, border: '1px solid var(--border-soft)', background: 'var(--bg-elevated)', color: 'var(--text-heading)', fontWeight: 750, cursor: loading ? 'wait' : 'pointer' }}><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh</button>
        </Motion.header>

        <section className="payment-summary-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 13, marginBottom: 22 }}>
          {[
            { icon: ArrowUpRight, label: 'Payment debits', value: summaryLabel('debitMinor') },
            { icon: ArrowDownLeft, label: 'Refund credits', value: summaryLabel('refundMinor') },
            { icon: CheckCircle2, label: 'Net paid', value: summaryLabel('netPaidMinor') },
          ].map((item) => (
            <div key={item.label} className="card" style={{ display: 'flex', alignItems: 'center', gap: 13, border: '1px solid var(--border-soft)' }}>
              <span style={{ width: 42, height: 42, borderRadius: 14, background: 'var(--accent-bg)', color: 'var(--primary)', display: 'grid', placeItems: 'center' }}>{createElement(item.icon, { size: 19 })}</span>
              <div><p style={{ color: 'var(--text-soft)', fontSize: 11, fontWeight: 750 }}>{item.label}</p><p style={{ color: 'var(--text-heading)', fontSize: 20, fontWeight: 850, lineHeight: 1.25 }}>{item.value}</p></div>
            </div>
          ))}
        </section>

        {loading ? (
          <div style={{ padding: 80, textAlign: 'center', color: 'var(--text-muted)' }}><LoaderCircle className="animate-spin" size={28} style={{ margin: '0 auto 12px', color: 'var(--primary)' }} />Loading secure payment records...</div>
        ) : activity.length === 0 ? (
          <div className="card" style={{ padding: 72, textAlign: 'center', border: '1px solid var(--border-soft)' }}><ReceiptText size={40} style={{ margin: '0 auto 14px', color: 'var(--primary)' }} /><h2 style={{ color: 'var(--text-heading)', fontWeight: 800 }}>No payments yet</h2><p style={{ color: 'var(--text-muted)', marginTop: 7 }}>Completed and pending checkout records will appear here.</p></div>
        ) : (
          <section style={{ display: 'grid', gap: 13 }}>
            {activity.map((entry, index) => {
              const theme = activityTheme(entry);
              const isRefund = entry.type === 'REFUND_CREDIT';
              const DetailIcon = isRefund ? ArrowDownLeft : ReceiptText;
              return (
                <Motion.article key={entry.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * .035, .25) }} className="card payment-record" style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto', alignItems: 'center', gap: 16, border: '1px solid var(--border-soft)', padding: 18 }}>
                  <span style={{ width: 48, height: 48, borderRadius: 15, background: isRefund ? '#f0fdf4' : 'var(--accent-bg)', color: isRefund ? '#166534' : 'var(--primary)', display: 'grid', placeItems: 'center' }}><DetailIcon size={21} /></span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
                      <h2 style={{ color: 'var(--text-heading)', fontSize: 16, fontWeight: 820 }}>{entry.title}</h2>
                      <span style={{ padding: '4px 8px', borderRadius: 999, background: theme.background, color: theme.color, fontSize: 10, fontWeight: 850 }}>{theme.label}</span>
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4 }}>{contextLabels[entry.contextType] || (isRefund ? 'Refund' : 'Payment')} - {formatFinanceDate(entry.occurredAt)}</p>
                    <p style={{ color: 'var(--text-soft)', fontSize: 10, marginTop: 3, overflowWrap: 'anywhere' }}>{entry.gatewayReference || 'Reference pending'}</p>
                  </div>
                  <div className="payment-record-actions" style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                    <strong style={{ color: isRefund ? '#166534' : 'var(--text-heading)', whiteSpace: 'nowrap' }}>{isRefund ? '+' : '-'}{formatMoney(entry.amountMinor, entry.currency)}</strong>
                    {entry.receiptAvailable && (
                      <button type="button" onClick={() => openInvoice(entry.paymentOrderId)} disabled={invoiceLoading === entry.paymentOrderId} aria-label="Open receipt" style={{ width: 39, height: 39, display: 'grid', placeItems: 'center', borderRadius: 12, border: '1px solid var(--accent-border)', background: 'var(--accent-bg)', color: 'var(--primary)', cursor: invoiceLoading ? 'wait' : 'pointer' }}>
                        {invoiceLoading === entry.paymentOrderId ? <LoaderCircle size={16} className="animate-spin" /> : <FileText size={16} />}
                      </button>
                    )}
                  </div>
                </Motion.article>
              );
            })}
          </section>
        )}
      </div>
      <InvoiceModal invoice={invoice} onClose={() => setInvoice(null)} />
      <style>{`
        @media (max-width: 680px) {
          .payment-summary-grid { grid-template-columns: 1fr !important; }
          .payment-record { grid-template-columns: auto minmax(0,1fr) !important; }
          .payment-record-actions { grid-column: 1 / -1; justify-content: space-between; }
          .invoice-meta-grid { grid-template-columns: 1fr !important; }
        }
        @media print {
          body * { visibility: hidden !important; }
          .finance-invoice, .finance-invoice * { visibility: visible !important; }
          .finance-invoice { position: fixed !important; inset: 0 !important; max-width: none !important; max-height: none !important; border-radius: 0 !important; overflow: visible !important; }
          .finance-invoice-overlay { position: static !important; padding: 0 !important; background: #fff !important; }
          .invoice-no-print { display: none !important; }
        }
      `}</style>
    </div>
  );
};

export default PaymentHistory;
