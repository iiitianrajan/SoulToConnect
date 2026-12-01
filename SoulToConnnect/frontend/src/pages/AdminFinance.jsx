import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  BanknoteArrowUp,
  BookOpenCheck,
  CheckCircle2,
  CircleDollarSign,
  Layers3,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  WalletCards,
  X,
  XCircle,
} from 'lucide-react';
import { financeRequest, formatFinanceDate, formatMoney } from '../services/financeApi';

const tabs = [
  ['overview', 'Overview'],
  ['payouts', 'Payouts'],
  ['refunds', 'Refunds'],
  ['ledger', 'Ledger'],
];

const statusTheme = {
  REQUESTED: ['#6d28d9', '#f5f3ff'],
  APPROVED: ['#1d4ed8', '#eff6ff'],
  PROCESSING: ['#92400e', '#fffbeb'],
  PAID: ['#166534', '#f0fdf4'],
  PROCESSED: ['#166534', '#f0fdf4'],
  REJECTED: ['#b91c1c', '#fef2f2'],
  FAILED: ['#b91c1c', '#fef2f2'],
  PENDING: ['#92400e', '#fffbeb'],
};

const Status = ({ value }) => {
  const [color, background] = statusTheme[value] || ['var(--text-muted)', 'var(--bg-soft)'];
  return <span style={{ display: 'inline-flex', padding: '4px 9px', borderRadius: 999, color, background, fontSize: 10, fontWeight: 850, textTransform: 'capitalize' }}>{String(value || '').toLowerCase()}</span>;
};

const ActionModal = ({ action, payout, busy, onClose, onSubmit }) => {
  const [value, setValue] = useState('');
  if (!payout || !action) return null;
  const isPaid = action === 'PAID';
  return (
    <AnimatePresence>
      <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[10020] grid place-items-center p-4" style={{ background: 'rgba(18,24,38,.5)', backdropFilter: 'blur(8px)' }} onClick={onClose}>
        <Motion.form initial={{ opacity: 0, y: 14, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} onSubmit={(event) => { event.preventDefault(); onSubmit(value); }} onClick={(event) => event.stopPropagation()} className="w-full" style={{ maxWidth: 480, borderRadius: 24, padding: 24, background: 'var(--bg-elevated)', boxShadow: 'var(--shadow-lg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14 }}>
            <div><p style={{ color: 'var(--primary)', fontSize: 10, fontWeight: 850, letterSpacing: '.12em', textTransform: 'uppercase' }}>Payout review</p><h2 style={{ color: 'var(--text-heading)', fontWeight: 850, fontSize: 21, marginTop: 4 }}>{isPaid ? 'Confirm settlement' : 'Reject payout'}</h2></div>
            <button type="button" onClick={onClose} aria-label="Close" style={{ width: 35, height: 35, borderRadius: 999, border: '1px solid var(--border-soft)', background: 'var(--bg-soft)', color: 'var(--text-muted)', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><X size={16} /></button>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 13 }}>Provider: <strong>{payout.providerId?.fullName || payout.providerUserId?.name || 'Provider'}</strong><br />Amount: <strong>{formatMoney(payout.amountMinor, payout.currency)}</strong></p>
          <label style={{ display: 'block', color: 'var(--text-heading)', fontWeight: 800, fontSize: 12, marginTop: 18 }}>{isPaid ? 'Bank / payout-partner reference' : 'Reason'}</label>
          {isPaid ? (
            <input autoFocus required value={value} onChange={(event) => setValue(event.target.value)} placeholder="For example: UTR123456789" style={{ width: '100%', marginTop: 7, padding: '11px 13px', border: '1px solid var(--border-soft)', borderRadius: 12, background: 'var(--bg-soft)', color: 'var(--text)', outline: 0 }} />
          ) : (
            <textarea autoFocus required rows={3} value={value} onChange={(event) => setValue(event.target.value)} placeholder="Explain why this payout cannot proceed" style={{ width: '100%', marginTop: 7, padding: '11px 13px', border: '1px solid var(--border-soft)', borderRadius: 12, background: 'var(--bg-soft)', color: 'var(--text)', resize: 'vertical', outline: 0 }} />
          )}
          {isPaid && <p style={{ color: 'var(--text-soft)', fontSize: 11, marginTop: 7 }}>Only submit this after the external bank or payout partner confirms the transfer.</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9, marginTop: 20 }}>
            <button type="button" onClick={onClose} style={{ border: 0, background: 'transparent', color: 'var(--text-muted)', padding: '10px 14px', fontWeight: 750, cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={busy || !value.trim()} className={isPaid ? 'btn-primary' : ''} style={isPaid ? { border: 0, cursor: busy ? 'wait' : 'pointer' } : { border: 0, borderRadius: 999, padding: '10px 16px', background: '#b91c1c', color: '#fff', fontWeight: 800, cursor: busy ? 'wait' : 'pointer' }}>{busy ? 'Saving...' : isPaid ? 'Mark as paid' : 'Reject payout'}</button>
          </div>
        </Motion.form>
      </Motion.div>
    </AnimatePresence>
  );
};

const AdminFinance = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [modal, setModal] = useState({ action: '', payout: null });
  const [currency, setCurrency] = useState('INR');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewData, payoutData, refundData] = await Promise.all([
        financeRequest('/api/finance/admin/overview'),
        financeRequest('/api/finance/admin/payouts?limit=100'),
        financeRequest('/api/finance/admin/refunds?limit=100'),
      ]);
      setOverview(overviewData);
      setPayouts(payoutData.payouts || []);
      setRefunds(refundData.refunds || []);
      const availableCurrencies = new Set([
        ...(overviewData.payments || []).map((item) => item._id.currency),
        ...(overviewData.earnings || []).map((item) => item._id),
      ]);
      const detected = availableCurrencies.has('INR') ? 'INR' : [...availableCurrencies][0];
      if (detected) setCurrency((current) => availableCurrencies.has(current) ? current : detected);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLedger = useCallback(async () => {
    if (ledger.length) return;
    try {
      const data = await financeRequest('/api/finance/admin/ledger?limit=50');
      setLedger(data.transactions || []);
    } catch (error) { toast.error(error.message); }
  }, [ledger.length]);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { if (activeTab === 'ledger') loadLedger(); }, [activeTab, loadLedger]);

  const currencies = useMemo(() => {
    const result = new Set(['INR']);
    overview?.payments?.forEach((item) => result.add(item._id.currency));
    overview?.earnings?.forEach((item) => result.add(item._id));
    return [...result];
  }, [overview]);

  const currencyMetrics = useMemo(() => {
    const capturedMinor = (overview?.payments || []).filter((item) => item._id.currency === currency).reduce((total, item) => total + item.amountMinor, 0);
    const earning = (overview?.earnings || []).find((item) => item._id === currency) || {};
    const refundedMinor = (overview?.refunds || []).filter((item) => item._id.currency === currency && item._id.status === 'PROCESSED').reduce((total, item) => total + item.amountMinor, 0);
    return { capturedMinor, refundedMinor, ...earning };
  }, [currency, overview]);

  const updatePayout = async (payout, status, value = '') => {
    setBusy(payout._id);
    try {
      const data = await financeRequest(`/api/finance/admin/payouts/${payout._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(status === 'PAID' ? { settlementReference: value.trim() } : {}),
          ...(['REJECTED', 'FAILED'].includes(status) ? { failureReason: value.trim() } : {}),
        }),
      });
      toast.success(data.message);
      setModal({ action: '', payout: null });
      await loadAll();
      if (ledger.length) {
        const ledgerData = await financeRequest('/api/finance/admin/ledger?limit=50');
        setLedger(ledgerData.transactions || []);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy('');
    }
  };

  const reconcile = async () => {
    setBusy('reconcile');
    try {
      const data = await financeRequest('/api/finance/admin/reconcile', { method: 'POST' });
      const repaired = Object.values(data.result || {}).reduce((sum, item) => sum + (item.repaired || 0), 0);
      const failed = Object.values(data.result || {}).reduce((sum, item) => sum + (item.failed || 0), 0);
      if (failed) toast.warning(`${repaired} items repaired; ${failed} still need review.`);
      else toast.success(`${repaired} financial items reconciled.`);
      setLedger([]);
      await loadAll();
    } catch (error) { toast.error(error.message); }
    finally { setBusy(''); }
  };

  const renderOverview = () => (
    <>
      <section className="admin-finance-cards" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 13 }}>
        {[
          { icon: WalletCards, label: 'Gateway captured', value: formatMoney(currencyMetrics.capturedMinor, currency), note: 'All successful payment contexts' },
          { icon: CircleDollarSign, label: 'Platform commission', value: formatMoney(currencyMetrics.commissionMinor, currency), note: 'From completed provider services' },
          { icon: BanknoteArrowUp, label: 'Provider payable', value: formatMoney((currencyMetrics.availableMinor || 0) + (currencyMetrics.pendingMinor || 0), currency), note: 'Available plus payout pending' },
          { icon: RotateCcw, label: 'Processed refunds', value: formatMoney(currencyMetrics.refundedMinor, currency), note: 'Returned through gateway' },
        ].map((item) => (
          <Motion.div key={item.label} whileHover={{ y: -3 }} className="card" style={{ border: '1px solid var(--border-soft)', padding: 18 }}>
            <span style={{ width: 40, height: 40, borderRadius: 13, display: 'grid', placeItems: 'center', background: 'var(--accent-bg)', color: 'var(--primary)' }}>{createElement(item.icon, { size: 18 })}</span>
            <p style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 750, marginTop: 13 }}>{item.label}</p>
            <p style={{ color: 'var(--text-heading)', fontSize: 22, fontWeight: 880, marginTop: 2 }}>{item.value}</p>
            <p style={{ color: 'var(--text-soft)', fontSize: 10, marginTop: 4 }}>{item.note}</p>
          </Motion.div>
        ))}
      </section>

      <section className="admin-finance-overview-grid" style={{ display: 'grid', gridTemplateColumns: '1.25fr .75fr', gap: 15, marginTop: 15 }}>
        <div className="card" style={{ border: '1px solid var(--border-soft)' }}>
          <h2 style={{ color: 'var(--text-heading)', fontWeight: 850, fontSize: 18 }}>Money flow by payment type</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 5 }}>Captured funds are recognized as revenue, wallet liability, or service escrow according to context.</p>
          <div style={{ display: 'grid', gap: 9, marginTop: 17 }}>
            {(overview?.payments || []).filter((item) => item._id.currency === currency).map((item) => (
              <div key={item._id.contextType} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, padding: '11px 13px', borderRadius: 13, background: 'var(--bg-soft)' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: 12, textTransform: 'capitalize' }}>{item._id.contextType.replaceAll('_', ' ')} <small>({item.count})</small></span>
                <strong style={{ color: 'var(--text-heading)' }}>{formatMoney(item.amountMinor, currency)}</strong>
              </div>
            ))}
            {!(overview?.payments || []).some((item) => item._id.currency === currency) && <p style={{ color: 'var(--text-soft)', textAlign: 'center', padding: 30 }}>No captured payments in {currency}.</p>}
          </div>
        </div>

        <div className="card" style={{ border: `1px solid ${overview?.reconciliation?.total ? '#fed7aa' : 'var(--border-soft)'}`, background: overview?.reconciliation?.total ? '#fffaf5' : 'var(--bg-elevated)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Layers3 size={20} style={{ color: 'var(--primary)' }} /><h2 style={{ color: 'var(--text-heading)', fontWeight: 850, fontSize: 18 }}>Reconciliation</h2></div>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 7 }}>Retry idempotent ledger writes that were interrupted after a real payment, completion, or refund.</p>
          <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
            {[
              ['Payment captures', overview?.reconciliation?.paymentCaptures || 0],
              ['Service settlements', overview?.reconciliation?.serviceSettlements || 0],
              ['Refunds', overview?.reconciliation?.refunds || 0],
              ['Manual payment reviews', overview?.manualReviewCount || 0],
            ].map(([label, count]) => <div key={label} style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: 12 }}><span>{label}</span><strong style={{ color: count ? '#c2410c' : '#166534' }}>{count}</strong></div>)}
          </div>
          <button type="button" onClick={reconcile} disabled={busy === 'reconcile'} className="btn-primary" style={{ width: '100%', marginTop: 18, border: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: busy === 'reconcile' ? 'wait' : 'pointer' }}><RefreshCw size={15} className={busy === 'reconcile' ? 'animate-spin' : ''} /> Run reconciliation</button>
        </div>
      </section>
      {(overview?.manualReviews || []).length > 0 && (
        <section className="card" style={{ border: '1px solid #fed7aa', background: '#fffaf5', marginTop: 15 }}>
          <h2 style={{ color: '#9a3412', fontWeight: 850, fontSize: 16 }}>Paid orders requiring support review</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 5 }}>Check Razorpay for gateway mismatches, or resolve the linked booking when capture succeeded but booking finalization could not complete.</p>
          <div style={{ display: 'grid', gap: 8, marginTop: 13 }}>
            {overview.manualReviews.map((payment) => (
              <div key={payment._id} style={{ display: 'flex', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', padding: '10px 12px', borderRadius: 12, background: '#fff' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: 12 }}><strong style={{ color: 'var(--text-heading)' }}>{payment.userId?.name || 'Customer'}</strong> · {payment.gatewayPaymentId || payment.gatewayOrderId}<br /><small>{payment.failureReason} · Ledger {String(payment.accounting?.status || 'pending').toLowerCase()}</small></span>
                <strong style={{ color: '#9a3412' }}>{formatMoney(payment.amountMinor, payment.currency)}</strong>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );

  const renderPayouts = () => (
    <section className="card" style={{ border: '1px solid var(--border-soft)', padding: 0, overflow: 'hidden' }}>
      {payouts.length === 0 ? <div style={{ padding: 70, textAlign: 'center', color: 'var(--text-muted)' }}><BanknoteArrowUp size={37} style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />No payout requests yet.</div> : (
        <div style={{ overflowX: 'auto' }}><table className="admin-finance-table" style={{ width: '100%', minWidth: 940, borderCollapse: 'collapse' }}>
          <thead><tr>{['Provider', 'Requested', 'Amount', 'Earnings', 'Status', 'Settlement', 'Actions'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
          <tbody>{payouts.map((payout) => (
            <tr key={payout._id}>
              <td><strong>{payout.providerId?.fullName || payout.providerUserId?.name || 'Provider'}</strong><small>{payout.providerUserId?.email}</small></td>
              <td>{formatFinanceDate(payout.requestedAt)}</td>
              <td><strong>{formatMoney(payout.amountMinor, payout.currency)}</strong></td>
              <td>{payout.earningIds?.length || 0}</td>
              <td><Status value={payout.status} /></td>
              <td>{payout.settlementReference || '—'}</td>
              <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {payout.status === 'REQUESTED' && <button type="button" onClick={() => updatePayout(payout, 'APPROVED')} disabled={busy === payout._id} className="finance-action approve">Approve</button>}
                {payout.status === 'APPROVED' && <button type="button" onClick={() => updatePayout(payout, 'PROCESSING')} disabled={busy === payout._id} className="finance-action process">Processing</button>}
                {['APPROVED', 'PROCESSING'].includes(payout.status) && <button type="button" onClick={() => setModal({ action: 'PAID', payout })} disabled={busy === payout._id} className="finance-action paid"><CheckCircle2 size={12} /> Paid</button>}
                {['REQUESTED', 'APPROVED'].includes(payout.status) && <button type="button" onClick={() => setModal({ action: 'REJECTED', payout })} disabled={busy === payout._id} className="finance-action reject"><XCircle size={12} /> Reject</button>}
                {!payout.isOpen && <span style={{ color: 'var(--text-soft)', fontSize: 11 }}>Closed</span>}
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );

  const renderRefunds = () => (
    <section className="card" style={{ border: '1px solid var(--border-soft)', padding: 0, overflow: 'hidden' }}>
      {refunds.length === 0 ? <div style={{ padding: 70, textAlign: 'center', color: 'var(--text-muted)' }}><RotateCcw size={37} style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />No refund records yet.</div> : (
        <div style={{ overflowX: 'auto' }}><table className="admin-finance-table" style={{ width: '100%', minWidth: 820, borderCollapse: 'collapse' }}>
          <thead><tr>{['Customer', 'Requested', 'Amount', 'Gateway refund', 'Refund', 'Accounting'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
          <tbody>{refunds.map((refund) => (
            <tr key={refund._id}>
              <td><strong>{refund.userId?.name || 'Customer'}</strong><small>{refund.userId?.email}</small></td>
              <td>{formatFinanceDate(refund.requestedAt)}</td>
              <td><strong>{formatMoney(refund.amountMinor, refund.currency)}</strong></td>
              <td>{refund.gatewayRefundId || 'Pending'}</td>
              <td><Status value={refund.status} /></td>
              <td><Status value={refund.accounting?.status || 'PENDING'} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );

  const renderLedger = () => (
    <section style={{ display: 'grid', gap: 12 }}>
      {ledger.length === 0 ? <div className="card" style={{ padding: 70, textAlign: 'center', color: 'var(--text-muted)', border: '1px solid var(--border-soft)' }}><BookOpenCheck size={37} style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />No posted ledger transactions yet.</div> : ledger.map((transaction) => (
        <article key={transaction._id} className="card" style={{ border: '1px solid var(--border-soft)', padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div><div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><h2 style={{ color: 'var(--text-heading)', fontWeight: 820 }}>{transaction.description}</h2><span style={{ padding: '3px 8px', borderRadius: 999, background: 'var(--accent-bg)', color: 'var(--primary)', fontSize: 9, fontWeight: 850 }}>{transaction.eventType.replaceAll('_', ' ')}</span></div><p style={{ color: 'var(--text-soft)', fontSize: 11, marginTop: 4 }}>{formatFinanceDate(transaction.postedAt)} · {transaction.referenceType} {transaction.referenceId}</p></div>
            <strong style={{ color: 'var(--text-heading)', whiteSpace: 'nowrap' }}>{formatMoney(transaction.totalDebitMinor, transaction.currency)}</strong>
          </div>
          <div className="ledger-lines" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9, marginTop: 14 }}>
            {(transaction.entries || []).map((entry) => <div key={entry._id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 12px', borderRadius: 12, background: 'var(--bg-soft)', fontSize: 11 }}><span style={{ color: 'var(--text-muted)' }}><strong style={{ color: entry.direction === 'debit' ? '#1d4ed8' : '#7a2d00', textTransform: 'uppercase', marginRight: 6 }}>{entry.direction}</strong>{entry.accountId?.name}</span><strong style={{ color: 'var(--text-heading)', whiteSpace: 'nowrap' }}>{formatMoney(entry.amountMinor, entry.currency)}</strong></div>)}
          </div>
        </article>
      ))}
    </section>
  );

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '44px 18px 90px' }}>
      <div style={{ maxWidth: 1220, margin: '0 auto' }}>
        <Motion.header initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 18, flexWrap: 'wrap', marginBottom: 24 }}>
          <div><span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '6px 12px', borderRadius: 999, background: 'var(--accent-bg)', color: 'var(--primary)', fontSize: 11, fontWeight: 850, letterSpacing: '.1em', textTransform: 'uppercase' }}><ShieldCheck size={14} /> Admin finance</span><h1 style={{ color: 'var(--text-heading)', fontSize: 'clamp(2rem,5vw,3.2rem)', fontWeight: 850, lineHeight: 1.08, marginTop: 12 }}>Payment management</h1><p style={{ color: 'var(--text-muted)', maxWidth: 680, marginTop: 9 }}>Captured payments, commission, provider settlements, refunds, and the balanced financial ledger in one place.</p></div>
          <div style={{ display: 'flex', gap: 9 }}><select value={currency} onChange={(event) => setCurrency(event.target.value)} style={{ border: '1px solid var(--border-soft)', borderRadius: 999, padding: '10px 14px', background: 'var(--bg-elevated)', color: 'var(--text-heading)', fontWeight: 750 }}>{currencies.map((item) => <option key={item}>{item}</option>)}</select><button type="button" onClick={loadAll} disabled={loading} style={{ width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: 999, border: '1px solid var(--border-soft)', background: 'var(--bg-elevated)', color: 'var(--text-heading)', cursor: loading ? 'wait' : 'pointer' }}><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button></div>
        </Motion.header>

        <nav style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: 5, marginBottom: 18, borderRadius: 999, background: 'var(--bg-soft)', width: 'fit-content', maxWidth: '100%' }}>{tabs.map(([value, label]) => <button key={value} type="button" onClick={() => setActiveTab(value)} style={{ border: 0, borderRadius: 999, padding: '8px 14px', background: activeTab === value ? 'var(--bg-elevated)' : 'transparent', color: activeTab === value ? 'var(--text-heading)' : 'var(--text-muted)', boxShadow: activeTab === value ? 'var(--shadow-sm)' : 'none', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>{label}{value === 'payouts' && payouts.filter((item) => item.isOpen).length > 0 ? ` (${payouts.filter((item) => item.isOpen).length})` : ''}</button>)}</nav>

        {loading && !overview ? <div style={{ padding: 80, textAlign: 'center', color: 'var(--text-muted)' }}><LoaderCircle size={29} className="animate-spin" style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />Loading financial records...</div> : activeTab === 'overview' ? renderOverview() : activeTab === 'payouts' ? renderPayouts() : activeTab === 'refunds' ? renderRefunds() : renderLedger()}
      </div>
      <ActionModal action={modal.action} payout={modal.payout} busy={busy === modal.payout?._id} onClose={() => setModal({ action: '', payout: null })} onSubmit={(value) => updatePayout(modal.payout, modal.action, value)} />
      <style>{`
        .admin-finance-table th { text-align: left; padding: 13px 15px; background: var(--bg-soft); color: var(--text-soft); font-size: 10px; letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
        .admin-finance-table td { padding: 14px 15px; border-top: 1px solid var(--border-soft); color: var(--text-muted); font-size: 12px; vertical-align: middle; }
        .admin-finance-table td strong { display: block; color: var(--text-heading); }
        .admin-finance-table td small { display: block; color: var(--text-soft); margin-top: 2px; }
        .finance-action { display: inline-flex; align-items: center; gap: 4px; border: 0; border-radius: 999px; padding: 6px 9px; font-size: 10px; font-weight: 850; cursor: pointer; }
        .finance-action.approve, .finance-action.paid { background: #f0fdf4; color: #166534; }
        .finance-action.process { background: #eff6ff; color: #1d4ed8; }
        .finance-action.reject { background: #fef2f2; color: #b91c1c; }
        @media (max-width: 900px) { .admin-finance-cards { grid-template-columns: repeat(2,minmax(0,1fr)) !important; } .admin-finance-overview-grid { grid-template-columns: 1fr !important; } }
        @media (max-width: 560px) { .admin-finance-cards { grid-template-columns: 1fr !important; } .ledger-lines { grid-template-columns: 1fr !important; } }
      `}</style>
    </div>
  );
};

export default AdminFinance;
