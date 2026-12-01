import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  BadgeIndianRupee,
  BanknoteArrowUp,
  CheckCircle2,
  Clock3,
  HandCoins,
  Info,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  WalletCards,
} from 'lucide-react';
import { financeRequest, formatFinanceDate, formatMoney } from '../services/financeApi';

const statusThemes = {
  AVAILABLE: { color: '#166534', background: '#f0fdf4', label: 'Available' },
  PAYOUT_PENDING: { color: '#92400e', background: '#fffbeb', label: 'In payout' },
  PAID: { color: '#1e40af', background: '#eff6ff', label: 'Paid' },
  REVERSED: { color: '#9f1239', background: '#fff1f2', label: 'Reversed' },
  REQUESTED: { color: '#6d28d9', background: '#f5f3ff', label: 'Requested' },
  APPROVED: { color: '#1d4ed8', background: '#eff6ff', label: 'Approved' },
  PROCESSING: { color: '#92400e', background: '#fffbeb', label: 'Processing' },
  REJECTED: { color: '#b91c1c', background: '#fef2f2', label: 'Rejected' },
  FAILED: { color: '#b91c1c', background: '#fef2f2', label: 'Failed' },
};

const Status = ({ value }) => {
  const theme = statusThemes[value] || { color: 'var(--text-muted)', background: 'var(--bg-soft)', label: value };
  return <span style={{ display: 'inline-flex', padding: '4px 9px', borderRadius: 999, color: theme.color, background: theme.background, fontSize: 10, fontWeight: 850 }}>{theme.label}</span>;
};

const ProviderFinance = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [currency, setCurrency] = useState('INR');
  const [tab, setTab] = useState('earnings');

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const result = await financeRequest('/api/finance/provider');
      setData(result);
      const currencies = Object.keys(result.balances || {});
      if (currencies.length && !currencies.includes(currency)) setCurrency(currencies[0]);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [currency]);

  useEffect(() => { loadFinance(); }, [loadFinance]);

  const currentBalance = data?.balances?.[currency] || {
    grossMinor: 0,
    commissionMinor: 0,
    netEarnedMinor: 0,
    availableMinor: 0,
    pendingMinor: 0,
    paidMinor: 0,
    reversedMinor: 0,
  };
  const openPayout = data?.payouts?.find((payout) => payout.currency === currency && ['REQUESTED', 'APPROVED', 'PROCESSING'].includes(payout.status));
  const canRequest = !openPayout && currentBalance.availableMinor >= (data?.minimumPayoutMinor || 0);

  const currencies = useMemo(() => {
    const values = new Set(Object.keys(data?.balances || {}));
    values.add(currency || 'INR');
    return [...values];
  }, [currency, data?.balances]);

  const requestPayout = async () => {
    if (!canRequest) return;
    setRequesting(true);
    try {
      const result = await financeRequest('/api/finance/provider/payouts', {
        method: 'POST',
        body: JSON.stringify({ currency }),
      });
      toast.success(result.message);
      await loadFinance();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setRequesting(false);
    }
  };

  if (loading && !data) {
    return <div style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', color: 'var(--text-muted)' }}><div style={{ textAlign: 'center' }}><LoaderCircle className="animate-spin" size={30} style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />Loading earnings...</div></div>;
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '44px 18px 90px' }}>
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <Motion.header initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 18, flexWrap: 'wrap', marginBottom: 25 }}>
          <div>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '6px 12px', borderRadius: 999, background: 'var(--accent-bg)', color: 'var(--primary)', fontSize: 11, fontWeight: 850, letterSpacing: '.1em', textTransform: 'uppercase' }}><ShieldCheck size={14} /> Provider finance</span>
            <h1 style={{ color: 'var(--text-heading)', fontSize: 'clamp(2rem,5vw,3.2rem)', fontWeight: 850, lineHeight: 1.08, marginTop: 12 }}>Earnings & payouts</h1>
            <p style={{ color: 'var(--text-muted)', maxWidth: 650, marginTop: 9 }}>Commission is deducted only when a paid service is completed. Your remaining earnings become available for payout.</p>
          </div>
          <div style={{ display: 'flex', gap: 9 }}>
            <select value={currency} onChange={(event) => setCurrency(event.target.value)} style={{ border: '1px solid var(--border-soft)', borderRadius: 999, padding: '10px 14px', background: 'var(--bg-elevated)', color: 'var(--text-heading)', fontWeight: 750 }}>
              {currencies.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <button type="button" onClick={loadFinance} disabled={loading} style={{ width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: 999, border: '1px solid var(--border-soft)', background: 'var(--bg-elevated)', color: 'var(--text-heading)', cursor: loading ? 'wait' : 'pointer' }}><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
          </div>
        </Motion.header>

        <section className="provider-finance-summary" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 14 }}>
          {[
            { icon: BadgeIndianRupee, label: 'Gross service value', value: formatMoney(currentBalance.grossMinor, currency), note: 'Before platform commission' },
            { icon: HandCoins, label: 'Platform commission', value: formatMoney(currentBalance.commissionMinor, currency), note: 'Deducted from completed work' },
            { icon: CheckCircle2, label: 'Net earnings', value: formatMoney(currentBalance.netEarnedMinor, currency), note: 'After platform commission' },
            { icon: WalletCards, label: 'Available for payout', value: formatMoney(currentBalance.availableMinor, currency), note: 'Ready to request' },
            { icon: Clock3, label: 'Payout pending', value: formatMoney(currentBalance.pendingMinor, currency), note: openPayout ? `Status: ${openPayout.status.toLowerCase()}` : 'No open payout' },
            { icon: BanknoteArrowUp, label: 'Paid out', value: formatMoney(currentBalance.paidMinor, currency), note: 'Settled earnings' },
          ].map((item) => (
            <Motion.div key={item.label} whileHover={{ y: -3 }} className="card" style={{ border: '1px solid var(--border-soft)', padding: 20 }}>
              <span style={{ width: 42, height: 42, borderRadius: 14, display: 'grid', placeItems: 'center', background: 'var(--accent-bg)', color: 'var(--primary)' }}>{createElement(item.icon, { size: 19 })}</span>
              <p style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 750, marginTop: 14 }}>{item.label}</p>
              <p style={{ color: 'var(--text-heading)', fontSize: 26, fontWeight: 880, lineHeight: 1.25, marginTop: 3 }}>{item.value}</p>
              <p style={{ color: 'var(--text-soft)', fontSize: 11, marginTop: 4 }}>{item.note}</p>
            </Motion.div>
          ))}
        </section>

        <section className="provider-payout-panel" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 20, alignItems: 'center', padding: 22, borderRadius: 22, background: 'linear-gradient(135deg,#441111,#7a2d00)', color: '#fff', marginTop: 15 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}><HandCoins size={20} /><h2 style={{ fontSize: 18, fontWeight: 820 }}>Request a payout</h2></div>
            <p style={{ opacity: .78, fontSize: 13, marginTop: 7, maxWidth: 700 }}>
              Minimum {formatMoney(data?.minimumPayoutMinor || 0, currency)}. Available earnings are reserved immediately, then the finance admin reviews and records the real bank settlement reference.
            </p>
          </div>
          <button type="button" onClick={requestPayout} disabled={!canRequest || requesting} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, border: 0, borderRadius: 999, padding: '11px 18px', background: canRequest ? '#fff' : 'rgba(255,255,255,.16)', color: canRequest ? '#7a2d00' : 'rgba(255,255,255,.58)', fontWeight: 850, cursor: canRequest && !requesting ? 'pointer' : 'not-allowed', whiteSpace: 'nowrap' }}>
            {requesting ? <LoaderCircle size={16} className="animate-spin" /> : <BanknoteArrowUp size={16} />}
            {openPayout ? 'Payout already open' : 'Request full balance'}
          </button>
        </section>

        <div style={{ display: 'flex', gap: 7, margin: '26px 0 14px', padding: 5, borderRadius: 999, width: 'fit-content', background: 'var(--bg-soft)' }}>
          {[['earnings', 'Earnings ledger'], ['payouts', 'Payout history']].map(([value, label]) => (
            <button key={value} type="button" onClick={() => setTab(value)} style={{ border: 0, borderRadius: 999, padding: '8px 14px', background: tab === value ? 'var(--bg-elevated)' : 'transparent', color: tab === value ? 'var(--text-heading)' : 'var(--text-muted)', boxShadow: tab === value ? 'var(--shadow-sm)' : 'none', fontWeight: 800, cursor: 'pointer' }}>{label}</button>
          ))}
        </div>

        {tab === 'earnings' ? (
          <section className="card" style={{ border: '1px solid var(--border-soft)', padding: 0, overflow: 'hidden' }}>
            {(data?.earnings || []).length === 0 ? (
              <div style={{ padding: 65, textAlign: 'center', color: 'var(--text-muted)' }}><BadgeIndianRupee size={36} style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />Completed paid services will create earnings here.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}><table className="finance-table" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
                <thead><tr>{['Service', 'Completed', 'Gross', 'Commission', 'Your earnings', 'Status'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
                <tbody>{data.earnings.map((earning) => (
                  <tr key={earning._id}>
                    <td><strong>{earning.bookingId?.serviceId?.name || 'Booked service'}</strong></td>
                    <td>{formatFinanceDate(earning.bookingId?.execution?.completedAt || earning.availableAt, false)}</td>
                    <td>{formatMoney(earning.grossMinor, earning.currency)}</td>
                    <td>{formatMoney(earning.commissionMinor, earning.currency)} <small>({(earning.commissionBps / 100).toFixed(2)}%)</small></td>
                    <td><strong style={{ color: 'var(--text-heading)' }}>{formatMoney(earning.netMinor, earning.currency)}</strong></td>
                    <td><Status value={earning.status} /></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </section>
        ) : (
          <section className="card" style={{ border: '1px solid var(--border-soft)', padding: 0, overflow: 'hidden' }}>
            {(data?.payouts || []).length === 0 ? (
              <div style={{ padding: 65, textAlign: 'center', color: 'var(--text-muted)' }}><BanknoteArrowUp size={36} style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />You have not requested a payout yet.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}><table className="finance-table" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
                <thead><tr>{['Requested', 'Amount', 'Earnings', 'Status', 'Settlement reference'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
                <tbody>{data.payouts.map((payout) => (
                  <tr key={payout._id}>
                    <td>{formatFinanceDate(payout.requestedAt)}</td>
                    <td><strong>{formatMoney(payout.amountMinor, payout.currency)}</strong></td>
                    <td>{payout.earningIds?.length || 0}</td>
                    <td><Status value={payout.status} /></td>
                    <td>{payout.settlementReference || 'Provided after payment'}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </section>
        )}

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, color: 'var(--text-muted)', fontSize: 12, marginTop: 16, padding: '12px 14px', borderRadius: 14, background: 'var(--bg-soft)' }}><Info size={16} style={{ color: 'var(--primary)', flex: '0 0 auto', marginTop: 2 }} /><span>Balances are calculated from completed service earnings. Cancelled/refunded work does not remain payable.</span></div>
      </div>
      <style>{`
        .finance-table th { text-align: left; padding: 13px 16px; background: var(--bg-soft); color: var(--text-soft); font-size: 10px; letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
        .finance-table td { padding: 14px 16px; border-top: 1px solid var(--border-soft); color: var(--text-muted); font-size: 12px; }
        @media (max-width: 720px) {
          .provider-finance-summary { grid-template-columns: 1fr !important; }
          .provider-payout-panel { grid-template-columns: 1fr !important; }
          .provider-payout-panel button { width: 100%; justify-content: center; }
        }
      `}</style>
    </div>
  );
};

export default ProviderFinance;
