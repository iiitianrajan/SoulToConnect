import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Loader2, Mail } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../contexts/AuthContext';

const API = import.meta.env.VITE_API_URL;
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

export default function Notifications() {
  const { currentUser } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/notifications`, { headers: headers() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to load notifications');
      setItems(data.notifications || []);
    } catch (error) { toast.error(error.message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const markAllRead = async () => {
    try {
      const response = await fetch(`${API}/api/notifications/read-all`, { method: 'PATCH', headers: headers() });
      if (!response.ok) throw new Error('Unable to update notifications');
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
    } catch (error) { toast.error(error.message); }
  };

  return <main style={{ minHeight: '100vh', padding: '38px 18px 80px', background: 'var(--bg)' }}><div style={{ maxWidth: 760, margin: '0 auto' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'end', flexWrap: 'wrap', marginBottom: 24 }}><div><h1 style={{ fontSize: 'clamp(2rem,5vw,3rem)', color: 'var(--text-heading)', fontWeight: 850 }}>Notifications</h1><p style={{ color: 'var(--text-muted)', marginTop: 7 }}>{currentUser?.role === 'admin' ? 'Contact requests, booking events, delivery updates, and reviews.' : 'Booking confirmations, proof delivery, completion, and reviews.'}</p></div><button onClick={markAllRead} style={readButton}><CheckCheck size={15} /> Mark all read</button></div>
    {loading ? <Loader2 className="animate-spin" /> : <div style={{ display: 'grid', gap: 10 }}>{items.map((item) => { const ContactIcon = item.type === 'CONTACT_MESSAGE' ? Mail : Bell; return <article key={item._id} className="card" style={{ padding: 17, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 12, opacity: item.readAt ? .7 : 1, borderLeft: item.readAt ? undefined : '3px solid var(--primary)' }}><span style={{ width: 36, height: 36, display: 'grid', placeItems: 'center', borderRadius: 999, color: 'var(--primary)', background: 'var(--accent-bg)' }}><ContactIcon size={17} /></span><div>{item.type === 'CONTACT_MESSAGE' && <span style={{ display: 'inline-block', marginBottom: 5, color: 'var(--primary)', background: 'var(--accent-bg)', borderRadius: 999, padding: '3px 8px', fontSize: 9, fontWeight: 850, letterSpacing: '.08em', textTransform: 'uppercase' }}>Contact request</span>}<strong style={{ color: 'var(--text-heading)', display: 'block' }}>{item.title}</strong><p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>{item.message}</p><time style={{ color: 'var(--text-soft)', fontSize: 11 }}>{new Date(item.createdAt).toLocaleString('en-IN')}</time></div></article>; })}{!items.length && <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No notifications yet.</div>}</div>}
  </div></main>;
}

const readButton = { display: 'flex', alignItems: 'center', gap: 7, border: '1px solid var(--border-soft)', background: 'var(--bg-elevated)', color: 'var(--primary)', borderRadius: 999, padding: '9px 13px', cursor: 'pointer', fontWeight: 750 };
