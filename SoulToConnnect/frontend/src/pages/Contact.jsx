import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HashLink } from 'react-router-hash-link';
import { motion as Motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  ArrowRight,
  BellRing,
  BookOpenCheck,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Mail,
  MessageSquare,
  ReceiptText,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const API = import.meta.env.VITE_API_URL;
const SUBJECTS = [
  'Booking support',
  'Payment issue',
  'Provider verification',
  'Technical issue',
  'General inquiry',
];
const EMPTY_FORM = { name: '', email: '', subject: SUBJECTS[0], message: '' };

const inputStyle = {
  width: '100%',
  padding: '0.8rem 0.9rem',
  borderRadius: '0.85rem',
  border: '1px solid var(--border-soft)',
  background: 'var(--bg-elevated)',
  color: 'var(--text-heading)',
  outline: 'none',
  fontSize: '0.88rem',
};

const Field = ({ label, icon, children }) => (
  <label className="block">
    <span className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em]" style={{ color: 'var(--text-soft)' }}>
      {icon} {label}
    </span>
    {children}
  </label>
);

const Contact = () => {
  const { currentUser } = useAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!currentUser) return;
    setForm((current) => ({
      ...current,
      name: current.name || currentUser.name || '',
      email: current.email || currentUser.email || '',
    }));
  }, [currentUser]);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      subject: form.subject,
      message: form.message.trim(),
    };
    if (payload.name.length < 2 || !payload.email || payload.message.length < 10) {
      toast.error('Enter your name, a valid email, and a message of at least 10 characters.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to send your message');
      setReceipt({ referenceId: data.referenceId, subject: payload.subject });
      setForm({
        ...EMPTY_FORM,
        name: currentUser?.name || '',
        email: currentUser?.email || '',
      });
      toast.success('Your message was saved successfully.');
    } catch (error) {
      toast.error(error.message || 'Unable to send your message');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen" style={{ background: 'var(--bg-soft)' }}>
      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Motion.header
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-9 max-w-2xl"
        >
          <p className="text-[10px] font-bold uppercase tracking-[0.17em]" style={{ color: 'var(--primary)' }}>
            SoulToConnect support
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl" style={{ color: 'var(--text-heading)' }}>
            Contact our team
          </h1>
          <p className="mt-4 text-sm leading-7 sm:text-base" style={{ color: 'var(--text-muted)' }}>
            Send a booking, payment, provider or technical question. Your submission is stored with a reference number for follow-up.
          </p>
        </Motion.header>

        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.8fr)]">
          <Motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="card"
            style={{ padding: 'clamp(1.25rem,4vw,2rem)' }}
          >
            {receipt ? (
              <div className="py-8 text-center">
                <span
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-full"
                  style={{ color: '#16803b', background: 'var(--accent-bg)' }}
                >
                  <CheckCircle2 size={30} />
                </span>
                <h2 className="mt-5 text-2xl font-bold" style={{ color: 'var(--text-heading)' }}>Message received</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-7" style={{ color: 'var(--text-muted)' }}>
                  Your “{receipt.subject}” request was saved. Keep the reference below if you need to identify this submission later.
                </p>
                <div
                  className="mx-auto mt-5 max-w-md rounded-2xl px-4 py-3 text-sm"
                  style={{ background: 'var(--bg-soft)', border: '1px solid var(--border-soft)' }}
                >
                  <span className="block text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-soft)' }}>Reference ID</span>
                  <span className="mt-1 block break-all font-mono font-semibold" style={{ color: 'var(--text-heading)' }}>{receipt.referenceId}</span>
                </div>
                <button type="button" className="btn-primary mt-6" onClick={() => setReceipt(null)}>
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-5">
                <div>
                  <h2 className="text-xl font-bold" style={{ color: 'var(--text-heading)' }}>Send a message</h2>
                  <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>All fields are required.</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" icon={<User size={13} />}>
                    <input
                      required
                      minLength={2}
                      maxLength={120}
                      autoComplete="name"
                      value={form.name}
                      onChange={(event) => updateField('name', event.target.value)}
                      placeholder="Your full name"
                      style={inputStyle}
                    />
                  </Field>
                  <Field label="Email address" icon={<Mail size={13} />}>
                    <input
                      required
                      type="email"
                      maxLength={254}
                      autoComplete="email"
                      value={form.email}
                      onChange={(event) => updateField('email', event.target.value)}
                      placeholder="you@example.com"
                      style={inputStyle}
                    />
                  </Field>
                </div>

                <Field label="Subject" icon={<ReceiptText size={13} />}>
                  <select required value={form.subject} onChange={(event) => updateField('subject', event.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
                    {SUBJECTS.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
                  </select>
                </Field>

                <Field label="Message" icon={<MessageSquare size={13} />}>
                  <textarea
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={7}
                    value={form.message}
                    onChange={(event) => updateField('message', event.target.value)}
                    placeholder="Include relevant booking, payment, or order details. Do not enter passwords or payment-card information."
                    style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.7 }}
                  />
                  <span className="mt-1.5 block text-right text-[10px]" style={{ color: 'var(--text-soft)' }}>
                    {form.message.length}/3000
                  </span>
                </Field>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary inline-flex items-center gap-2"
                  style={{ opacity: loading ? 0.7 : 1, cursor: loading ? 'not-allowed' : 'pointer' }}
                >
                  {loading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  {loading ? 'Saving message' : 'Send message'}
                </button>
              </form>
            )}
          </Motion.section>

          <Motion.aside
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14 }}
            className="space-y-5"
          >
            <section className="card" style={{ padding: '1.35rem' }}>
              <div className="flex items-center gap-2">
                <ShieldCheck size={17} style={{ color: 'var(--primary)' }} />
                <h2 className="font-bold" style={{ color: 'var(--text-heading)' }}>Before you submit</h2>
              </div>
              <ul className="mt-4 space-y-3 text-xs leading-6" style={{ color: 'var(--text-muted)' }}>
                <li>Include a booking, payment, or order reference when available.</li>
                <li>Do not send passwords, OTPs, card numbers, or other sensitive credentials.</li>
                <li>Use the generated reference ID to identify your message later.</li>
              </ul>
            </section>

            <section className="card" style={{ padding: '1.35rem' }}>
              <div className="flex items-center gap-2">
                <HelpCircle size={17} style={{ color: 'var(--primary)' }} />
                <h2 className="font-bold" style={{ color: 'var(--text-heading)' }}>Quick help</h2>
              </div>
              <div className="mt-4 grid gap-2">
                <HashLink smooth to="/#faq" className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold" style={{ color: 'var(--text-heading)', background: 'var(--bg-soft)', textDecoration: 'none' }}>
                  Frequently asked questions <ArrowRight size={14} />
                </HashLink>
                <Link to="/profile/service-bookings" className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold" style={{ color: 'var(--text-heading)', background: 'var(--bg-soft)', textDecoration: 'none' }}>
                  Service bookings <BookOpenCheck size={14} />
                </Link>
                <Link to="/profile/notifications" className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold" style={{ color: 'var(--text-heading)', background: 'var(--bg-soft)', textDecoration: 'none' }}>
                  Booking notifications <BellRing size={14} />
                </Link>
              </div>
            </section>
          </Motion.aside>
        </div>
      </section>
    </main>
  );
};

export default Contact;
