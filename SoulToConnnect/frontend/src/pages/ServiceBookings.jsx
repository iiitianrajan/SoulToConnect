import { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, ExternalLink, FileCheck2, Loader2, RefreshCw, Star, Video, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';

const API = import.meta.env.VITE_API_URL;
const authHeaders = (json = false) => ({ Authorization: `Bearer ${localStorage.getItem('token')}`, ...(json ? { 'Content-Type': 'application/json' } : {}) });
const statusColor = { CONFIRMED: '#2563eb', IN_PROGRESS: '#d97706', COMPLETED: '#15803d', CANCELLED: '#b91c1c' };

const Proof = ({ proof }) => {
  if (proof.resourceType === 'image') return <a href={proof.url} target="_blank" rel="noreferrer"><img src={proof.url} alt={proof.caption || 'Service proof'} style={{ width: 112, height: 82, objectFit: 'cover', borderRadius: 10 }} /></a>;
  if (proof.resourceType === 'video') return <video src={proof.url} controls style={{ width: 190, maxHeight: 130, borderRadius: 10 }} />;
  return <a href={proof.url} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', display: 'flex', gap: 6, alignItems: 'center' }}><ExternalLink size={14} /> View document</a>;
};

const BookingCard = ({ booking, reviewed, onReviewed, onUpdated }) => {
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [saving, setSaving] = useState(false);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedAvailabilityId, setSelectedAvailabilityId] = useState('');
  const submitReview = async () => {
    setSaving(true);
    try {
      const response = await fetch(`${API}/api/review/service`, { method: 'POST', headers: authHeaders(true), body: JSON.stringify({ bookingId: booking._id, rating, reviewText }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to submit review');
      toast.success('Thank you for your verified review.');
      onReviewed(booking._id);
    } catch (error) { toast.error(error.message); } finally { setSaving(false); }
  };

  const cancelBooking = async () => {
    const reason = window.prompt('Why are you cancelling this booking?');
    if (!reason?.trim()) return;
    setLifecycleBusy(true);
    try {
      const response = await fetch(`${API}/api/bookings/service/${booking._id}/cancel`, {
        method: 'PATCH', headers: authHeaders(true), body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await response.json();
      if (!response.ok && !data.cancellationAccepted) throw new Error(data.message || 'Unable to cancel booking');
      if (data.booking) onUpdated(data.booking);
      data.refundRequiresReview ? toast.warning(data.message) : toast.success(data.message);
    } catch (error) { toast.error(error.message); } finally { setLifecycleBusy(false); }
  };

  const openReschedule = async () => {
    setLifecycleBusy(true);
    try {
      const response = await fetch(`${API}/api/providers/${booking.providerId?._id}/availability`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to load availability');
      const slots = (data.availability || []).filter((slot) =>
        slot.deliveryModes?.includes(booking.deliveryMode) && String(slot._id) !== String(booking.availabilityId));
      setAvailableSlots(slots);
      setSelectedAvailabilityId(slots[0]?._id || '');
      setRescheduleOpen(true);
    } catch (error) { toast.error(error.message); } finally { setLifecycleBusy(false); }
  };

  const rescheduleBooking = async () => {
    if (!selectedAvailabilityId) return;
    setLifecycleBusy(true);
    try {
      const response = await fetch(`${API}/api/bookings/service/${booking._id}/reschedule`, {
        method: 'PATCH', headers: authHeaders(true), body: JSON.stringify({ availabilityId: selectedAvailabilityId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to reschedule booking');
      onUpdated(data.booking);
      setRescheduleOpen(false);
      toast.success(data.message);
    } catch (error) { toast.error(error.message); } finally { setLifecycleBusy(false); }
  };

  const proofs = booking.execution?.proofs || [];
  return <article className="card" style={{ padding: 20, display: 'grid', gap: 14 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      <div><h2 style={{ color: 'var(--text-heading)', fontWeight: 800 }}>{booking.serviceId?.name || 'Spiritual service'}</h2><p style={{ color: 'var(--text-muted)', fontSize: 13 }}>{booking.providerId?.fullName || 'Verified provider'} · {booking.deliveryMode === 'in_person' ? 'At your location' : 'Online'}</p></div>
      <span style={{ color: statusColor[booking.status] || 'var(--text-muted)', fontWeight: 800, fontSize: 12 }}>{booking.status.replace('_', ' ')}</span>
    </div>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--text-muted)', fontSize: 13 }}><CalendarClock size={15} /> {new Date(booking.slot.startAt).toLocaleString()} ({booking.slot.timezone})</div>
    {booking.status === 'CANCELLED' && <p style={{ color: '#b91c1c', fontSize: 13 }}>Cancelled by {booking.cancellation?.initiatedBy || 'participant'}. Refund: {booking.payment?.refund?.status || 'NOT_REQUIRED'}.</p>}
    {booking.status === 'CONFIRMED' && new Date(booking.slot.startAt) > new Date() && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <button disabled={lifecycleBusy} onClick={openReschedule} style={secondaryButton}><RefreshCw size={14} /> Reschedule</button>
      <button disabled={lifecycleBusy} onClick={cancelBooking} style={{ ...secondaryButton, color: '#b91c1c', borderColor: '#fecaca' }}><XCircle size={14} /> Cancel</button>
    </div>}
    {rescheduleOpen && <div style={{ background: 'var(--bg-soft)', borderRadius: 10, padding: 12, display: 'grid', gap: 9 }}>
      <strong style={{ color: 'var(--text-heading)', fontSize: 13 }}>Choose a new slot</strong>
      {availableSlots.length ? <>
        <select value={selectedAvailabilityId} onChange={(event) => setSelectedAvailabilityId(event.target.value)} style={{ ...inputStyle, minHeight: 42 }}>
          {availableSlots.map((slot) => <option key={slot._id} value={slot._id}>{new Date(slot.startAt).toLocaleString()} ({slot.timezone})</option>)}
        </select>
        <div style={{ display: 'flex', gap: 8 }}><button disabled={lifecycleBusy} onClick={rescheduleBooking} className="btn-primary" style={{ padding: 9 }}>Confirm new slot</button><button onClick={() => setRescheduleOpen(false)} style={secondaryButton}>Close</button></div>
      </> : <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No compatible slots are currently available.</p>}
    </div>}
    {booking.deliveryMode === 'online' && ['CONFIRMED', 'IN_PROGRESS'].includes(booking.status) && <Link to={`/bookings/${booking._id}/video`} className="btn-primary" style={{ padding: 10, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 7 }}><Video size={16} /> Join secure video room</Link>}
    {booking.execution?.meetingLink && <a href={booking.execution.meetingLink} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', fontWeight: 700 }}>Open online meeting <ExternalLink size={13} style={{ display: 'inline' }} /></a>}
    {booking.execution?.providerNote && <p style={{ background: 'var(--bg-soft)', borderRadius: 10, padding: 12, color: 'var(--text-muted)', fontSize: 13 }}>{booking.execution.providerNote}</p>}
    {proofs.length > 0 && <div><h3 style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--text-heading)', fontWeight: 750, marginBottom: 9 }}><FileCheck2 size={16} /> Delivery proof</h3><div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>{proofs.map((proof) => <Proof key={proof._id || proof.url} proof={proof} />)}</div></div>}
    {booking.status === 'COMPLETED' && !reviewed && <div style={{ borderTop: '1px solid var(--border-soft)', paddingTop: 13, display: 'grid', gap: 9 }}>
      <strong style={{ color: 'var(--text-heading)' }}>Review this completed service</strong>
      <div style={{ display: 'flex', gap: 4 }}>{[1,2,3,4,5].map((value) => <button key={value} onClick={() => setRating(value)} aria-label={`${value} stars`} style={{ border: 0, background: 'transparent', color: value <= rating ? '#f59e0b' : '#d1d5db', cursor: 'pointer' }}><Star size={22} fill="currentColor" /></button>)}</div>
      <textarea value={reviewText} onChange={(event) => setReviewText(event.target.value)} maxLength={1000} placeholder="Share your experience (optional)" style={inputStyle} />
      <button disabled={saving} onClick={submitReview} className="btn-primary" style={{ padding: 10, cursor: 'pointer' }}>{saving ? 'Submitting...' : 'Submit verified review'}</button>
    </div>}
    {reviewed && <p style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#15803d', fontWeight: 700, fontSize: 13 }}><CheckCircle2 size={16} /> Review submitted</p>}
  </article>;
};

export default function ServiceBookings() {
  const [bookings, setBookings] = useState([]);
  const [reviewed, setReviewed] = useState(new Set());
  const [loading, setLoading] = useState(true);
  useEffect(() => { (async () => {
    try {
      const response = await fetch(`${API}/api/bookings/service/my`, { headers: authHeaders() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to load bookings');
      setBookings([...(data.upcoming || []), ...(data.past || [])]);
      setReviewed(new Set(data.reviewedBookingIds || []));
    } catch (error) { toast.error(error.message); } finally { setLoading(false); }
  })(); }, []);
  return <main style={{ minHeight: '100vh', padding: '38px 18px 80px', background: 'var(--bg)' }}><div style={{ maxWidth: 820, margin: '0 auto' }}>
    <h1 style={{ fontSize: 'clamp(2rem,5vw,3rem)', color: 'var(--text-heading)', fontWeight: 850 }}>My service bookings</h1><p style={{ color: 'var(--text-muted)', margin: '7px 0 24px' }}>Track execution, view delivery proof, and review completed services.</p>
    {loading ? <Loader2 className="animate-spin" /> : <div style={{ display: 'grid', gap: 15 }}>{bookings.map((booking) => <BookingCard key={booking._id} booking={booking} reviewed={reviewed.has(booking._id)} onReviewed={(id) => setReviewed((current) => new Set([...current, id]))} onUpdated={(updated) => setBookings((current) => current.map((item) => item._id === updated._id ? updated : item))} />)}{!bookings.length && <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No service bookings yet.</div>}</div>}
  </div></main>;
}

const inputStyle = { width: '100%', minHeight: 80, resize: 'vertical', border: '1px solid var(--border-soft)', background: 'var(--bg-soft)', color: 'var(--text)', borderRadius: 10, padding: 11, font: 'inherit' };
const secondaryButton = { display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--border-soft)', background: 'var(--bg-soft)', color: 'var(--text-heading)', borderRadius: 999, padding: '8px 12px', fontWeight: 700, cursor: 'pointer' };
