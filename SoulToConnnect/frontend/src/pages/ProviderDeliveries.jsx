import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Loader2, Play, RefreshCw, UploadCloud, Video, XCircle } from 'lucide-react';
import { toast } from 'react-toastify';
import { Link } from 'react-router-dom';

const API = import.meta.env.VITE_API_URL;
const headers = (json = false) => ({ Authorization: `Bearer ${localStorage.getItem('token')}`, ...(json ? { 'Content-Type': 'application/json' } : {}) });

const DeliveryCard = ({ booking, refresh }) => {
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState('');
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedAvailabilityId, setSelectedAvailabilityId] = useState('');
  const act = async (action, body = {}) => {
    setBusy(action);
    try {
      const response = await fetch(`${API}/api/bookings/service/${booking._id}/${action}`, { method: 'PATCH', headers: headers(true), body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok && !data.cancellationAccepted) throw new Error(data.message || `Unable to ${action} service`);
      data.refundRequiresReview ? toast.warning(data.message) : toast.success(data.message);
      await refresh();
      return true;
    } catch (error) { toast.error(error.message); return false; } finally { setBusy(''); }
  };
  const cancelBooking = () => {
    const reason = window.prompt('Why are you cancelling this customer booking?');
    if (reason?.trim()) act('cancel', { reason: reason.trim() });
  };
  const openReschedule = async () => {
    setBusy('availability');
    try {
      const response = await fetch(`${API}/api/providers/me/availability`, { headers: headers() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to load availability');
      const slots = (data.availability || []).filter((slot) => slot.status === 'available' && slot.deliveryModes?.includes(booking.deliveryMode));
      setAvailableSlots(slots);
      setSelectedAvailabilityId(slots[0]?._id || '');
      setRescheduleOpen(true);
    } catch (error) { toast.error(error.message); } finally { setBusy(''); }
  };
  const upload = async () => {
    if (!files.length) return toast.error('Choose at least one proof file.');
    setBusy('proof');
    try {
      const form = new FormData(); files.forEach((file) => form.append('proofs', file));
      const response = await fetch(`${API}/api/bookings/service/${booking._id}/proofs`, { method: 'POST', headers: headers(), body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to upload proof');
      toast.success('Delivery proof uploaded.'); setFiles([]); await refresh();
    } catch (error) { toast.error(error.message); } finally { setBusy(''); }
  };
  const proofs = booking.execution?.proofs || [];
  return <article className="card" style={{ padding: 20, display: 'grid', gap: 14 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><div><h2 style={{ color: 'var(--text-heading)', fontWeight: 800 }}>{booking.serviceId?.name}</h2><p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Customer: {booking.userId?.name || 'Customer'} · {booking.deliveryMode.replace('_', ' ')}</p></div><strong style={{ color: 'var(--primary)', fontSize: 12 }}>{booking.status.replace('_', ' ')}</strong></div>
    <p style={{ display: 'flex', gap: 7, alignItems: 'center', color: 'var(--text-muted)', fontSize: 13 }}><CalendarClock size={15} /> {new Date(booking.slot.startAt).toLocaleString()} ({booking.slot.timezone})</p>
    {booking.status === 'CONFIRMED' && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button disabled={busy} onClick={openReschedule} style={secondaryButton}><RefreshCw size={14} /> Reschedule</button><button disabled={busy} onClick={cancelBooking} style={{ ...secondaryButton, color: '#b91c1c' }}><XCircle size={14} /> Cancel & refund</button></div>}
    {rescheduleOpen && <div style={{ background: 'var(--bg-soft)', borderRadius: 10, padding: 12, display: 'grid', gap: 9 }}><strong style={{ color: 'var(--text-heading)', fontSize: 13 }}>Choose a new slot</strong>{availableSlots.length ? <><select value={selectedAvailabilityId} onChange={(event) => setSelectedAvailabilityId(event.target.value)} style={{ border: '1px solid var(--border-soft)', borderRadius: 9, padding: 10, background: 'var(--bg-elevated)', color: 'var(--text)' }}>{availableSlots.map((slot) => <option key={slot._id} value={slot._id}>{new Date(slot.startAt).toLocaleString()} ({slot.timezone})</option>)}</select><button disabled={busy || !selectedAvailabilityId} onClick={async () => { if (await act('reschedule', { availabilityId: selectedAvailabilityId })) setRescheduleOpen(false); }} className="btn-primary" style={buttonStyle}>Confirm new slot</button></> : <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No compatible slots are available.</p>}</div>}
    {booking.deliveryMode === 'online' && ['CONFIRMED','IN_PROGRESS'].includes(booking.status) && <Link to={`/bookings/${booking._id}/video`} className="btn-primary" style={buttonStyle}><Video size={15} /> Join video room</Link>}
    {booking.status === 'CONFIRMED' && <button disabled={busy} onClick={() => act('start')} className="btn-primary" style={buttonStyle}><Play size={15} /> {busy === 'start' ? 'Starting...' : 'Start service'}</button>}
    {['CONFIRMED','IN_PROGRESS'].includes(booking.status) && <div style={{ display: 'grid', gap: 8, borderTop: '1px solid var(--border-soft)', paddingTop: 13 }}><label style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 700 }}>Proof images, video, or PDF (max 5 files, 25 MB each)<input type="file" multiple accept="image/*,video/mp4,video/quicktime,application/pdf" onChange={(event) => setFiles([...event.target.files])} style={{ display: 'block', marginTop: 7 }} /></label><button disabled={busy || !files.length} onClick={upload} style={secondaryButton}><UploadCloud size={15} /> {busy === 'proof' ? 'Uploading...' : 'Upload proof'}</button></div>}
    {proofs.length > 0 && <p style={{ color: '#15803d', fontSize: 13, fontWeight: 700 }}>{proofs.length} proof file{proofs.length > 1 ? 's' : ''} uploaded</p>}
    {booking.status === 'IN_PROGRESS' && <button disabled={busy || !proofs.length} onClick={() => act('complete')} className="btn-primary" style={buttonStyle}><CheckCircle2 size={15} /> {busy === 'complete' ? 'Completing...' : 'Complete & deliver'}</button>}
  </article>;
};

export default function ProviderDeliveries() {
  const [bookings, setBookings] = useState([]); const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { try { const response = await fetch(`${API}/api/bookings/service/provider`, { headers: headers() }); const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Unable to load delivery queue'); setBookings(data.bookings || []); } catch (error) { toast.error(error.message); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  return <main style={{ minHeight: '100vh', padding: '38px 18px 80px', background: 'var(--bg)' }}><div style={{ maxWidth: 860, margin: '0 auto' }}><h1 style={{ fontSize: 'clamp(2rem,5vw,3rem)', color: 'var(--text-heading)', fontWeight: 850 }}>Service delivery</h1><p style={{ color: 'var(--text-muted)', margin: '7px 0 24px' }}>Start confirmed work, upload evidence, and complete delivery.</p>{loading ? <Loader2 className="animate-spin" /> : <div style={{ display: 'grid', gap: 15 }}>{bookings.map((booking) => <DeliveryCard key={booking._id} booking={booking} refresh={load} />)}{!bookings.length && <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No paid service bookings in your queue.</div>}</div>}</div></main>;
}

const buttonStyle = { padding: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, cursor: 'pointer' };
const secondaryButton = { ...buttonStyle, border: '1px solid var(--border-soft)', background: 'var(--bg-soft)', color: 'var(--primary)', borderRadius: 10, fontWeight: 750 };
