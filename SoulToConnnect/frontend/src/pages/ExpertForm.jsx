import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
  BadgeCheck,
  FileBadge2,
  ImagePlus,
  Languages,
  LoaderCircle,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const SPECIALTIES = [
  'Vedic Astrology',
  'Tarot',
  'Numerology',
  'Palmistry',
  'Vastu',
  'Face Reading',
];

const LANGUAGE_OPTIONS = ['Hindi', 'English', 'Tamil', 'Telugu', 'Bengali', 'Marathi'];

const emptyForm = {
  fullName: '',
  headline: '',
  bio: '',
  experience: '',
  languages: [],
  specialties: [],
  credentialTitle: '',
  credentialIssuer: '',
  credentialYear: '',
  credentialUrl: '',
  imageFile: null,
  imagePreview: '',
};

const inputClass = 'min-h-11 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-soft)] px-3.5 text-base text-[var(--text)] outline-none transition placeholder:text-[var(--text-soft)] focus:border-[var(--accent-border)] focus:ring-4 focus:ring-[rgba(255,98,0,0.1)]';

const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="text-sm font-bold text-[var(--text-heading)]">{label}</span>
    {hint && <span className="ml-2 text-xs font-medium text-[var(--text-soft)]">{hint}</span>}
    <span className="mt-2 block">{children}</span>
  </label>
);

const SelectionButton = ({ active, children, onClick }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`min-h-11 rounded-xl border px-4 text-sm font-bold transition focus:outline-none focus:ring-4 focus:ring-[rgba(255,98,0,0.12)] ${
      active
        ? 'border-[var(--primary)] bg-[var(--accent-bg)] text-[var(--primary)]'
        : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent-border)] hover:text-[var(--text-heading)]'
    }`}
  >
    {children}
  </button>
);

const ExpertForm = ({ isOpen, isClose }) => {
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const firstInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => firstInputRef.current?.focus(), 50);
    const handleEscape = (event) => {
      if (event.key === 'Escape' && !submitting) isClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isClose, isOpen, submitting]);

  useEffect(() => () => {
    if (form.imagePreview) URL.revokeObjectURL(form.imagePreview);
  }, [form.imagePreview]);

  if (!isOpen) return null;

  const setValue = (name, value) => setForm((current) => ({ ...current, [name]: value }));

  const toggleListValue = (name, value) => {
    setForm((current) => ({
      ...current,
      [name]: current[name].includes(value)
        ? current[name].filter((item) => item !== value)
        : [...current[name], value],
    }));
  };

  const handleImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose a valid image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Profile image must be 5 MB or smaller.');
      return;
    }
    setForm((current) => {
      if (current.imagePreview) URL.revokeObjectURL(current.imagePreview);
      return { ...current, imageFile: file, imagePreview: URL.createObjectURL(file) };
    });
  };

  const validate = () => {
    if (!form.fullName.trim()) return 'Enter your professional name.';
    if (!form.headline.trim()) return 'Add a short professional headline.';
    if (!form.bio.trim()) return 'Tell customers about your experience and approach.';
    if (!Number.isFinite(Number(form.experience)) || Number(form.experience) < 0 || Number(form.experience) > 80) {
      return 'Experience must be between 0 and 80 years.';
    }
    if (form.languages.length === 0) return 'Select at least one language.';
    if (form.credentialYear) {
      const year = Number(form.credentialYear);
      if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear()) {
        return 'Enter a valid credential year.';
      }
    }
    if ((form.credentialIssuer || form.credentialYear || form.credentialUrl) && !form.credentialTitle.trim()) {
      return 'Add the credential title or clear its other details.';
    }
    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const errorMessage = validate();
    if (errorMessage) {
      toast.error(errorMessage);
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      toast.error('Please sign in before applying as a provider.');
      return;
    }

    const payload = new FormData();
    payload.append('fullName', form.fullName.trim());
    payload.append('headline', form.headline.trim());
    payload.append('bio', form.bio.trim());
    payload.append('experience', form.experience);
    payload.append('languages', form.languages.join(','));
    payload.append('specialties', form.specialties.join(','));
    if (form.imageFile) payload.append('image', form.imageFile);

    if (form.credentialTitle.trim()) {
      payload.append('credentials', JSON.stringify([{
        title: form.credentialTitle.trim(),
        issuedBy: form.credentialIssuer.trim(),
        year: form.credentialYear ? Number(form.credentialYear) : undefined,
        certificateUrl: form.credentialUrl.trim(),
      }]));
    }

    try {
      setSubmitting(true);
      const response = await fetch(`${API_URL}/api/providers/apply`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: payload,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Unable to submit provider application.');

      toast.success('Application submitted for admin verification.');
      if (form.imagePreview) URL.revokeObjectURL(form.imagePreview);
      setForm(emptyForm);
      isClose();
    } catch (error) {
      toast.error(error.message || 'Unable to submit provider application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10010] grid place-items-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) isClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="provider-application-title"
        className="my-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] shadow-[var(--shadow-lg)]"
      >
        <header className="flex items-start justify-between gap-5 border-b border-[var(--border-soft)] px-5 py-5 sm:px-7">
          <div className="flex min-w-0 gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--accent-bg)] text-[var(--primary)]"><ShieldCheck size={22} /></span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[var(--primary)]">Provider onboarding</p>
              <h2 id="provider-application-title" className="mt-1 text-2xl font-extrabold text-[var(--text-heading)]">Apply to offer services</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--text-muted)]">Submit your real professional details for admin verification. Prices, services and available slots are configured after approval in Provider Workspace.</p>
            </div>
          </div>
          <button type="button" onClick={isClose} disabled={submitting} aria-label="Close provider application" className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--border-soft)] text-[var(--text-muted)] transition hover:bg-[var(--bg-soft)] hover:text-[var(--text-heading)] focus:outline-none focus:ring-4 focus:ring-[rgba(255,98,0,0.12)] disabled:opacity-50"><X size={18} /></button>
        </header>

        <form onSubmit={handleSubmit} className="max-h-[calc(100vh-9rem)] overflow-y-auto">
          <div className="grid gap-8 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-7">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Professional name"><input ref={firstInputRef} required maxLength={120} value={form.fullName} onChange={(event) => setValue('fullName', event.target.value)} className={inputClass} placeholder="Your full name" /></Field>
                <Field label="Experience" hint="Years"><input required type="number" min="0" max="80" step="1" value={form.experience} onChange={(event) => setValue('experience', event.target.value)} className={inputClass} placeholder="For example, 8" /></Field>
              </div>

              <Field label="Professional headline"><input required maxLength={160} value={form.headline} onChange={(event) => setValue('headline', event.target.value)} className={inputClass} placeholder="For example, Vedic pandit for online and onsite pujas" /></Field>
              <Field label="About your practice" hint={`${form.bio.length}/2000`}><textarea required rows="5" maxLength={2000} value={form.bio} onChange={(event) => setValue('bio', event.target.value)} className={`${inputClass} resize-y py-3`} placeholder="Describe your training, experience and the services you provide." /></Field>

              <fieldset>
                <legend className="flex items-center gap-2 text-base font-extrabold text-[var(--text-heading)]"><Languages size={18} className="text-[var(--primary)]" /> Languages</legend>
                <p className="mt-1 text-sm text-[var(--text-muted)]">Choose every language in which you can serve customers.</p>
                <div className="mt-3 flex flex-wrap gap-2">{LANGUAGE_OPTIONS.map((language) => <SelectionButton key={language} active={form.languages.includes(language)} onClick={() => toggleListValue('languages', language)}>{language}</SelectionButton>)}</div>
              </fieldset>

              <fieldset>
                <legend className="flex items-center gap-2 text-base font-extrabold text-[var(--text-heading)]"><BadgeCheck size={18} className="text-[var(--primary)]" /> Professional specialties</legend>
                <p className="mt-1 text-sm text-[var(--text-muted)]">Optional areas of expertise shown on your verified pandit profile.</p>
                <div className="mt-3 flex flex-wrap gap-2">{SPECIALTIES.map((specialty) => <SelectionButton key={specialty} active={form.specialties.includes(specialty)} onClick={() => toggleListValue('specialties', specialty)}>{specialty}</SelectionButton>)}</div>
              </fieldset>

              <fieldset className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-4 sm:p-5">
                <legend className="px-2 text-base font-extrabold text-[var(--text-heading)]"><span className="inline-flex items-center gap-2"><FileBadge2 size={18} className="text-[var(--primary)]" /> Credential <span className="text-xs font-medium text-[var(--text-soft)]">Optional</span></span></legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Credential title"><input maxLength={120} value={form.credentialTitle} onChange={(event) => setValue('credentialTitle', event.target.value)} className={inputClass} placeholder="Certificate or degree" /></Field>
                  <Field label="Issued by"><input maxLength={120} value={form.credentialIssuer} onChange={(event) => setValue('credentialIssuer', event.target.value)} className={inputClass} placeholder="Institution name" /></Field>
                  <Field label="Year"><input type="number" min="1900" max={new Date().getFullYear()} value={form.credentialYear} onChange={(event) => setValue('credentialYear', event.target.value)} className={inputClass} placeholder="2024" /></Field>
                  <Field label="Verification URL"><input type="url" maxLength={2048} value={form.credentialUrl} onChange={(event) => setValue('credentialUrl', event.target.value)} className={inputClass} placeholder="https://..." /></Field>
                </div>
              </fieldset>
            </div>

            <aside className="lg:sticky lg:top-0 lg:self-start">
              <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-5">
                <div className="mx-auto grid size-28 place-items-center overflow-hidden rounded-full border-4 border-[var(--bg-elevated)] bg-[var(--accent-bg)] text-[var(--primary)] shadow-[var(--shadow-sm)]">
                  {form.imagePreview ? <img src={form.imagePreview} alt="Profile preview" className="h-full w-full object-cover" /> : <UserRound size={40} />}
                </div>
                <label className="mt-4 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 text-sm font-bold text-[var(--text-heading)] transition hover:border-[var(--accent-border)] focus-within:ring-4 focus-within:ring-[rgba(255,98,0,0.12)]">
                  <ImagePlus size={17} /> Choose profile photo
                  <input type="file" accept="image/*" onChange={handleImage} className="sr-only" />
                </label>
                <p className="mt-2 text-center text-xs text-[var(--text-soft)]">Optional · JPG, PNG or WebP · max 5 MB</p>

                <div className="mt-6 border-t border-[var(--border-soft)] pt-5">
                  <p className="font-extrabold text-[var(--text-heading)]">What happens next?</p>
                  <ol className="mt-3 space-y-3 text-sm leading-5 text-[var(--text-muted)]">
                    <li className="flex gap-2"><span className="font-extrabold text-[var(--primary)]">1.</span> Admin reviews your identity and credentials.</li>
                    <li className="flex gap-2"><span className="font-extrabold text-[var(--primary)]">2.</span> Approval activates your Provider Workspace.</li>
                    <li className="flex gap-2"><span className="font-extrabold text-[var(--primary)]">3.</span> You publish service prices and available slots there.</li>
                  </ol>
                </div>
              </div>
            </aside>
          </div>

          <footer className="sticky bottom-0 flex flex-col-reverse gap-3 border-t border-[var(--border-soft)] bg-[var(--bg-elevated)]/95 px-5 py-4 backdrop-blur sm:flex-row sm:items-center sm:justify-end sm:px-7">
            <button type="button" onClick={isClose} disabled={submitting} className="min-h-11 rounded-full border border-[var(--border-soft)] px-6 text-sm font-bold text-[var(--text-muted)] transition hover:bg-[var(--bg-soft)] hover:text-[var(--text-heading)] focus:outline-none focus:ring-4 focus:ring-[rgba(255,98,0,0.12)] disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 px-7 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? <LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" /> : <ShieldCheck size={17} />}
              {submitting ? 'Submitting…' : 'Submit for verification'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
};

export default ExpertForm;
