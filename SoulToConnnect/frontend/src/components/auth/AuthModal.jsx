import { createElement, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  AlertCircle,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const emptyForm = {
  identifier: '',
  name: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

const normalizePhone = (value) => value.trim().replace(/[\s()-]/g, '');
const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isInternationalPhone = (value) => /^\+[1-9]\d{7,14}$/.test(value);

const inputWrapperClass = [
  'flex min-h-12 items-center gap-3 rounded-xl border border-[var(--border-soft)]',
  'bg-[var(--bg)] px-3 text-[var(--text-soft)] transition-colors duration-150',
  'focus-within:border-[var(--primary)] focus-within:text-[var(--primary)]',
  'focus-within:ring-2 focus-within:ring-[var(--accent-bg)]',
  'motion-reduce:transition-none',
].join(' ');

const inputClass = [
  'min-w-0 flex-1 border-0 bg-transparent py-3 text-sm text-[var(--text)] outline-none',
  'placeholder:text-[var(--text-soft)] disabled:cursor-not-allowed disabled:opacity-60',
].join(' ');

const Field = ({ icon, label, hint, action, name, ...inputProps }) => {
  const hintId = hint ? `auth-${name}-hint` : undefined;

  return (
    <div className="grid gap-1.5">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <label htmlFor={`auth-${name}`} className="text-sm font-semibold text-[var(--text-heading)]">
          {label}
        </label>
        {action}
      </div>
      <div className={inputWrapperClass}>
        {createElement(icon, { size: 17, 'aria-hidden': true, className: 'shrink-0' })}
        <input
          id={`auth-${name}`}
          name={name}
          aria-describedby={hintId}
          className={inputClass}
          {...inputProps}
        />
      </div>
      {hint && <p id={hintId} className="text-xs text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
};

function AuthModal({ isOpen, onClose, defaultTab = 'login' }) {
  const { login } = useAuth();
  const [tab, setTab] = useState(defaultTab);
  const [form, setForm] = useState(emptyForm);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isLogin = tab === 'login';

  useEffect(() => {
    if (!isOpen) return;
    setTab(defaultTab);
    setForm(emptyForm);
    setError('');
    setShowPassword(false);
  }, [defaultTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [isOpen]);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (error) setError('');
  };

  const changeTab = (nextTab) => {
    if (loading || nextTab === tab) return;
    setTab(nextTab);
    setForm(emptyForm);
    setError('');
    setShowPassword(false);
  };

  const buildRequest = () => {
    if (!API_URL) throw new Error('Authentication service is not configured.');

    if (isLogin) {
      const identifier = form.identifier.trim();
      if (!identifier || !form.password) {
        throw new Error('Enter your email or phone number and password.');
      }

      if (identifier.includes('@')) {
        if (!isEmail(identifier)) throw new Error('Enter a valid email address.');
        return {
          endpoint: '/api/auth/login',
          payload: { email: identifier.toLowerCase(), password: form.password },
        };
      }

      const phone = normalizePhone(identifier);
      if (!isInternationalPhone(phone)) {
        throw new Error('Use an international phone number, for example +919876543210.');
      }

      return {
        endpoint: '/api/auth/login',
        payload: { phone, password: form.password },
      };
    }

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const phone = normalizePhone(form.phone);

    if (name.length < 2) throw new Error('Enter your full name.');
    if (!isEmail(email)) throw new Error('Enter a valid email address.');
    if (!isInternationalPhone(phone)) {
      throw new Error('Use an international phone number, for example +919876543210.');
    }
    if (form.password.length < 8) throw new Error('Password must contain at least 8 characters.');
    if (form.password !== form.confirmPassword) throw new Error('Passwords do not match.');

    return {
      endpoint: '/api/auth/signup',
      payload: { name, email, phone, password: form.password },
    };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    setError('');
    setLoading(true);

    try {
      const { endpoint, payload } = buildRequest();
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || 'Authentication failed. Please try again.');
      }
      if (!data.token || !data.user) {
        throw new Error('The server returned an invalid authentication response.');
      }

      login(data.user, data.token);
      toast.success(isLogin ? 'Welcome back!' : 'Your account is ready.');
      onClose();
    } catch (requestError) {
      setError(requestError.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const passwordAction = (
    <button
      type="button"
      onClick={() => setShowPassword((visible) => !visible)}
      className="inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-xs font-semibold text-[var(--primary)] transition-colors hover:text-[var(--primary-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] motion-reduce:transition-none"
      aria-label={showPassword ? 'Hide password' : 'Show password'}
    >
      {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
      {showPassword ? 'Hide' : 'Show'}
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-[10000] grid items-end overflow-y-auto bg-[var(--overlay)] p-0 sm:place-items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        aria-describedby="auth-modal-description"
        className="relative max-h-[calc(100dvh-0.5rem)] w-full overflow-y-auto rounded-t-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-md)] sm:max-h-[calc(100dvh-2.5rem)] sm:max-w-md sm:rounded-2xl sm:p-7"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Close authentication dialog"
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-full border border-[var(--border-soft)] bg-[var(--bg-soft)] text-[var(--text-muted)] transition-colors hover:text-[var(--text-heading)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] disabled:cursor-wait disabled:opacity-50 motion-reduce:transition-none"
        >
          <X size={17} aria-hidden="true" />
        </button>

        <header className="flex gap-3 pr-10">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--primary)]">
            <ShieldCheck size={21} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--primary)]">SoulToConnect account</p>
            <h1 id="auth-modal-title" className="mt-1 text-2xl font-bold leading-tight text-[var(--text-heading)]">
              {isLogin ? 'Welcome back' : 'Create your account'}
            </h1>
            <p id="auth-modal-description" className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
              {isLogin
                ? 'Sign in to manage your bookings and payments.'
                : 'Create an account to book and manage verified services.'}
            </p>
          </div>
        </header>

        <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-soft)] p-1" role="tablist" aria-label="Authentication options">
          {[
            { value: 'login', label: 'Sign in' },
            { value: 'signup', label: 'Sign up' },
          ].map((option) => {
            const selected = tab === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => changeTab(option.value)}
                disabled={loading}
                className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] disabled:cursor-wait motion-reduce:transition-none ${
                  selected
                    ? 'border border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-heading)]'
                    : 'border border-transparent text-[var(--text-muted)] hover:text-[var(--text-heading)]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <div className="grid gap-4">
            {isLogin ? (
              <Field
                icon={Mail}
                label="Email or phone number"
                name="identifier"
                value={form.identifier}
                onChange={updateField}
                placeholder="you@example.com or +919876543210"
                autoComplete="username"
                autoFocus
                disabled={loading}
                required
              />
            ) : (
              <>
                <Field
                  icon={UserRound}
                  label="Full name"
                  name="name"
                  value={form.name}
                  onChange={updateField}
                  placeholder="Your full name"
                  autoComplete="name"
                  autoFocus
                  disabled={loading}
                  required
                />
                <Field
                  icon={Mail}
                  label="Email address"
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={updateField}
                  placeholder="you@example.com"
                  autoComplete="email"
                  disabled={loading}
                  required
                />
                <Field
                  icon={Phone}
                  label="Phone number"
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={updateField}
                  placeholder="+919876543210"
                  autoComplete="tel"
                  hint="Include the country code."
                  disabled={loading}
                  required
                />
              </>
            )}

            <Field
              icon={LockKeyhole}
              label="Password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              value={form.password}
              onChange={updateField}
              placeholder={isLogin ? 'Enter your password' : 'At least 8 characters'}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              minLength={isLogin ? undefined : 8}
              action={passwordAction}
              disabled={loading}
              required
            />

            {!isLogin && (
              <Field
                icon={LockKeyhole}
                label="Confirm password"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={updateField}
                placeholder="Enter the same password"
                autoComplete="new-password"
                minLength={8}
                disabled={loading}
                required
              />
            )}
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-sm leading-5 text-[var(--danger)]" role="alert">
              <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-bold text-white transition-colors duration-150 hover:bg-[var(--primary-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none"
          >
            {loading && <LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {loading
              ? (isLogin ? 'Signing in...' : 'Creating account...')
              : (isLogin ? 'Sign in' : 'Create account')}
          </button>
        </form>

        <p className="mt-5 text-center text-xs leading-5 text-[var(--text-muted)]">
          By continuing, you agree to the{' '}
          <Link to="/terms" onClick={onClose} className="font-semibold text-[var(--primary)] underline-offset-2 hover:underline">
            Terms of Use
          </Link>{' '}
          and acknowledge the{' '}
          <Link to="/privacy" onClick={onClose} className="font-semibold text-[var(--primary)] underline-offset-2 hover:underline">
            Privacy Policy
          </Link>.
        </p>
      </section>
    </div>
  );
}

export default AuthModal;
