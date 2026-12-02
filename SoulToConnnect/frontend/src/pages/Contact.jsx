import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HashLink } from 'react-router-hash-link';
import { toast } from 'react-toastify';
import {
  ArrowRight,
  Bell,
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

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const SUBJECTS = [
  'Booking support',
  'Payment issue',
  'Provider verification',
  'Technical issue',
  'General inquiry',
];
const EMPTY_FORM = { name: '', email: '', subject: SUBJECTS[0], message: '' };

const inputClass = 'min-h-12 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 text-base text-[var(--text)] outline-none transition-colors placeholder:text-[var(--text-soft)] hover:border-[var(--accent-border)] focus:border-[var(--primary)] focus:ring-4 focus:ring-[rgba(165,61,0,0.09)] motion-reduce:transition-none';
const focusClass = 'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(165,61,0,0.14)] focus-visible:ring-offset-2';

const Field = ({ label, icon, hint, children }) => (
  <label className="block">
    <span className="mb-2 flex items-center justify-between gap-3 text-sm font-bold text-[var(--text-heading)]">
      <span className="inline-flex items-center gap-2">{icon}{label}</span>
      {hint && <span className="text-xs font-medium text-[var(--text-soft)]">{hint}</span>}
    </span>
    {children}
  </label>
);

const SupportLink = ({ to, icon, children, hashLink = false }) => {
  const Component = hashLink ? HashLink : Link;
  return (
    <Component
      smooth={hashLink ? true : undefined}
      to={to}
      className={`group flex min-h-12 items-center justify-between gap-4 rounded-xl border border-transparent px-3.5 text-sm font-semibold text-[var(--text-heading)] transition-colors hover:border-[var(--border-soft)] hover:bg-[var(--bg-soft)] ${focusClass}`}
    >
      <span className="inline-flex items-center gap-3">{icon}{children}</span>
      <ArrowRight size={15} className="text-[var(--text-soft)] transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" aria-hidden="true" />
    </Component>
  );
};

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
    if (loading) return;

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
      const response = await fetch(`${API_URL}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.message || 'Unable to send your message.');

      setReceipt({ referenceId: data.referenceId, subject: payload.subject });
      setForm({
        ...EMPTY_FORM,
        name: currentUser?.name || '',
        email: currentUser?.email || '',
      });
      toast.success('Your support request was submitted.');
    } catch (error) {
      toast.error(error.message || 'Unable to send your message.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-soft)]">
      <header className="border-b border-[var(--border-soft)] bg-[var(--bg-elevated)]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <p className="text-sm font-extrabold uppercase tracking-[0.15em] text-[var(--primary)]">Customer support</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--text-heading)] sm:text-4xl">How can we help?</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-muted)]">
            Send us a booking, payment, provider or technical question. Every request is saved with a reference ID for follow-up.
          </p>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 lg:px-8">
        <section className="overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)]">
          {receipt ? (
            <div className="px-5 py-12 text-center sm:px-8 sm:py-16">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                <CheckCircle2 size={27} aria-hidden="true" />
              </span>
              <h2 className="mt-5 text-2xl font-extrabold text-[var(--text-heading)]">Request received</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--text-muted)]">
                Your {receipt.subject.toLowerCase()} request is stored. Save this reference if you contact us again about the same issue.
              </p>
              <div className="mx-auto mt-6 max-w-md rounded-xl border border-[var(--border-soft)] bg-[var(--bg-soft)] px-4 py-3.5">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--text-soft)]">Reference ID</p>
                <p className="mt-1 break-all font-mono text-sm font-bold text-[var(--text-heading)]">{receipt.referenceId}</p>
              </div>
              <button type="button" className={`btn-primary mt-6 ${focusClass}`} onClick={() => setReceipt(null)}>
                Send another request
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="p-5 sm:p-7 lg:p-8">
              <div className="border-b border-[var(--border-soft)] pb-5">
                <h2 className="text-xl font-extrabold text-[var(--text-heading)]">Contact support</h2>
                <p className="mt-1 text-sm text-[var(--text-muted)]">Complete all fields below. We will use your email for follow-up.</p>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <Field label="Full name" icon={<User size={16} className="text-[var(--text-soft)]" aria-hidden="true" />}>
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    autoComplete="name"
                    value={form.name}
                    onChange={(event) => updateField('name', event.target.value)}
                    placeholder="Your full name"
                    className={inputClass}
                  />
                </Field>
                <Field label="Email address" icon={<Mail size={16} className="text-[var(--text-soft)]" aria-hidden="true" />}>
                  <input
                    required
                    type="email"
                    maxLength={254}
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) => updateField('email', event.target.value)}
                    placeholder="you@example.com"
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="mt-5">
                <Field label="What do you need help with?" icon={<ReceiptText size={16} className="text-[var(--text-soft)]" aria-hidden="true" />}>
                  <select required value={form.subject} onChange={(event) => updateField('subject', event.target.value)} className={`${inputClass} cursor-pointer`}>
                    {SUBJECTS.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
                  </select>
                </Field>
              </div>

              <div className="mt-5">
                <Field label="Message" hint={`${form.message.length}/3000`} icon={<MessageSquare size={16} className="text-[var(--text-soft)]" aria-hidden="true" />}>
                  <textarea
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={7}
                    value={form.message}
                    onChange={(event) => updateField('message', event.target.value)}
                    placeholder="Describe the issue and include the relevant booking, payment or order reference."
                    className={`${inputClass} min-h-44 resize-y py-3 leading-7`}
                  />
                </Field>
              </div>

              <div className="mt-6 flex flex-col gap-4 border-t border-[var(--border-soft)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-md text-xs leading-5 text-[var(--text-soft)]">Never include passwords, OTPs or complete payment-card information.</p>
                <button type="submit" disabled={loading} className={`btn-primary inline-flex min-h-12 shrink-0 items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-60 ${focusClass}`}>
                  {loading ? <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}
                  {loading ? 'Submitting…' : 'Submit request'}
                </button>
              </div>
            </form>
          )}
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-[var(--accent-bg)] text-[var(--primary)]"><ShieldCheck size={19} aria-hidden="true" /></span>
              <div><h2 className="font-extrabold text-[var(--text-heading)]">Send useful details</h2><p className="mt-0.5 text-xs text-[var(--text-soft)]">This helps us identify the issue.</p></div>
            </div>
            <ul className="mt-5 space-y-3 text-sm leading-6 text-[var(--text-muted)]">
              <li className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--primary)]" />Include your booking or payment reference.</li>
              <li className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--primary)]" />Explain what happened and what you expected.</li>
              <li className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--primary)]" />Keep sensitive credentials out of the message.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-3">
            <div className="flex items-center gap-2 px-2 pb-2 pt-1">
              <HelpCircle size={17} className="text-[var(--primary)]" aria-hidden="true" />
              <h2 className="font-extrabold text-[var(--text-heading)]">Quick help</h2>
            </div>
            <nav className="mt-1 grid gap-1" aria-label="Support shortcuts">
              <SupportLink hashLink to="/#faq" icon={<HelpCircle size={17} className="text-[var(--text-soft)]" aria-hidden="true" />}>Frequently asked questions</SupportLink>
              <SupportLink to="/profile/service-bookings" icon={<BookOpenCheck size={17} className="text-[var(--text-soft)]" aria-hidden="true" />}>My service bookings</SupportLink>
              <SupportLink to="/profile/notifications" icon={<Bell size={17} className="text-[var(--text-soft)]" aria-hidden="true" />}>My notifications</SupportLink>
            </nav>
          </section>
        </aside>
      </section>
    </main>
  );
};

export default Contact;
