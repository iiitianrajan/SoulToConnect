import { createElement, useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { Link } from 'react-router-dom';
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
import { toast } from 'react-toastify';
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

const Field = ({ icon: Icon, label, hint, action, name, ...inputProps }) => (
  <div className="auth-field">
    <span className="auth-label-row">
      <label htmlFor={`auth-${name}`}>{label}</label>
      {action}
    </span>
    <span className="auth-input-wrap">
      {createElement(Icon, { size: 17, 'aria-hidden': true })}
      <input id={`auth-${name}`} name={name} {...inputProps} />
    </span>
    {hint && <small>{hint}</small>}
  </div>
);

const AuthModal = ({ isOpen, onClose, defaultTab = 'login' }) => {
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
      if (!identifier || !form.password) throw new Error('Enter your email or phone number and password.');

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
      return { endpoint: '/api/auth/login', payload: { phone, password: form.password } };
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

  return (
    <AnimatePresence>
      {isOpen && (
        <Motion.div
          className="auth-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !loading) onClose();
          }}
        >
          <Motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            className="auth-dialog"
            initial={{ opacity: 0, y: 22, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
          >
            <button
              type="button"
              className="auth-close"
              onClick={onClose}
              disabled={loading}
              aria-label="Close authentication dialog"
            >
              <X size={17} />
            </button>

            <header className="auth-header">
              <span className="auth-mark"><ShieldCheck size={22} /></span>
              <div>
                <p className="auth-eyebrow">SoulToConnect account</p>
                <h1 id="auth-modal-title">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
                <p>{isLogin ? 'Sign in to manage bookings, payments and services.' : 'Book verified providers and track every service in one place.'}</p>
              </div>
            </header>

            <div className="auth-tabs" role="tablist" aria-label="Authentication options">
              <button type="button" role="tab" aria-selected={isLogin} onClick={() => changeTab('login')}>Sign in</button>
              <button type="button" role="tab" aria-selected={!isLogin} onClick={() => changeTab('signup')}>Sign up</button>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <AnimatePresence mode="wait">
                <Motion.div
                  key={tab}
                  className="auth-fields"
                  initial={{ opacity: 0, x: isLogin ? -8 : 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: isLogin ? 8 : -8 }}
                  transition={{ duration: 0.18 }}
                >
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
                      required
                    />
                  ) : (
                    <>
                      <Field icon={UserRound} label="Full name" name="name" value={form.name} onChange={updateField} placeholder="Your full name" autoComplete="name" autoFocus required />
                      <Field icon={Mail} label="Email address" type="email" name="email" value={form.email} onChange={updateField} placeholder="you@example.com" autoComplete="email" required />
                      <Field icon={Phone} label="Phone number" type="tel" name="phone" value={form.phone} onChange={updateField} placeholder="+919876543210" autoComplete="tel" hint="Include the country code." required />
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
                    required
                    action={(
                      <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    )}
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
                      required
                    />
                  )}
                </Motion.div>
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {error && (
                  <Motion.div className="auth-error" role="alert" initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <AlertCircle size={17} />
                    <span>{error}</span>
                  </Motion.div>
                )}
              </AnimatePresence>

              <button type="submit" className="auth-submit" disabled={loading}>
                {loading && <LoaderCircle size={17} className="animate-spin" />}
                {loading ? (isLogin ? 'Signing in...' : 'Creating account...') : (isLogin ? 'Sign in securely' : 'Create account')}
              </button>
            </form>

            <p className="auth-legal">
              By continuing, you agree to the <Link to="/terms" onClick={onClose}>Terms of Use</Link> and acknowledge the <Link to="/privacy" onClick={onClose}>Privacy Policy</Link>.
            </p>
          </Motion.section>

          <style>{`
            .auth-overlay {
              position: fixed;
              inset: 0;
              z-index: 10000;
              display: grid;
              place-items: center;
              padding: 18px;
              overflow-y: auto;
              background: rgba(31, 12, 4, 0.58);
              backdrop-filter: blur(10px);
            }
            .auth-dialog {
              position: relative;
              width: min(100%, 480px);
              max-height: calc(100vh - 36px);
              overflow-y: auto;
              padding: 28px;
              border: 1px solid var(--border-soft);
              border-radius: 26px;
              background: var(--bg-elevated);
              box-shadow: 0 28px 80px rgba(54, 20, 4, 0.24);
            }
            .auth-close {
              position: absolute;
              top: 16px;
              right: 16px;
              display: grid;
              width: 36px;
              height: 36px;
              place-items: center;
              border: 1px solid var(--border-soft);
              border-radius: 999px;
              background: var(--bg-soft);
              color: var(--text-muted);
              cursor: pointer;
            }
            .auth-close:disabled { cursor: wait; opacity: .55; }
            .auth-header { display: flex; gap: 14px; padding-right: 34px; }
            .auth-mark {
              display: grid;
              flex: 0 0 auto;
              width: 48px;
              height: 48px;
              place-items: center;
              border-radius: 15px;
              color: var(--primary);
              background: var(--accent-bg);
              border: 1px solid var(--accent-border);
            }
            .auth-eyebrow { margin: 1px 0 4px; color: var(--primary); font-size: 10px; font-weight: 850; letter-spacing: .12em; text-transform: uppercase; }
            .auth-header h1 { margin: 0; color: var(--text-heading); font-size: 25px; font-weight: 850; line-height: 1.2; }
            .auth-header > div > p:last-child { margin: 6px 0 0; color: var(--text-muted); font-size: 12px; line-height: 1.55; }
            .auth-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin: 22px 0 19px; padding: 5px; border-radius: 15px; background: var(--bg-soft); }
            .auth-tabs button { padding: 9px 12px; border: 0; border-radius: 11px; background: transparent; color: var(--text-muted); font-size: 13px; font-weight: 800; cursor: pointer; }
            .auth-tabs button[aria-selected='true'] { background: var(--bg-elevated); color: var(--text-heading); box-shadow: var(--shadow-sm); }
            .auth-fields { display: grid; gap: 13px; }
            .auth-field { display: grid; gap: 6px; }
            .auth-label-row { display: flex; min-height: 18px; align-items: center; justify-content: space-between; gap: 12px; color: var(--text-heading); font-size: 11px; font-weight: 800; }
            .auth-input-wrap { display: flex; align-items: center; gap: 10px; padding: 0 13px; border: 1px solid var(--border-soft); border-radius: 13px; background: var(--bg); color: var(--text-soft); transition: border-color .2s, box-shadow .2s; }
            .auth-input-wrap:focus-within { border-color: var(--primary); box-shadow: 0 0 0 3px var(--accent-bg); color: var(--primary); }
            .auth-input-wrap input { min-width: 0; width: 100%; padding: 12px 0; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 13px; }
            .auth-input-wrap input::placeholder { color: var(--text-soft); }
            .auth-field small { color: var(--text-soft); font-size: 10px; }
            .auth-password-toggle { display: inline-flex; align-items: center; gap: 5px; padding: 0; border: 0; background: transparent; color: var(--primary); font-size: 10px; font-weight: 800; cursor: pointer; }
            .auth-error { display: flex; align-items: flex-start; gap: 8px; margin-top: 14px; padding: 10px 12px; border: 1px solid #fecaca; border-radius: 12px; background: #fef2f2; color: #b91c1c; font-size: 12px; line-height: 1.45; }
            .auth-error svg { flex: 0 0 auto; margin-top: 1px; }
            .auth-submit { display: flex; width: 100%; align-items: center; justify-content: center; gap: 8px; margin-top: 18px; padding: 12px 18px; border: 0; border-radius: 999px; background: var(--gradient-primary); color: #fff; font-size: 13px; font-weight: 850; cursor: pointer; box-shadow: 0 12px 28px rgba(165, 61, 0, .22); }
            .auth-submit:disabled { cursor: wait; opacity: .68; }
            .auth-legal { margin: 16px 12px 0; color: var(--text-soft); font-size: 10px; line-height: 1.6; text-align: center; }
            .auth-legal a { color: var(--primary); font-weight: 750; text-underline-offset: 2px; }
            @media (max-width: 520px) {
              .auth-overlay { align-items: end; padding: 0; }
              .auth-dialog { width: 100%; max-height: 94vh; padding: 23px 18px 22px; border-radius: 24px 24px 0 0; }
              .auth-header h1 { font-size: 22px; }
            }
          `}</style>
        </Motion.div>
      )}
    </AnimatePresence>
  );
};

export default AuthModal;
