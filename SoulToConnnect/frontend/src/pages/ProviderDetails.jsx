import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  BookOpenCheck,
  BriefcaseBusiness,
  Languages,
  Loader2,
  MessageCircle,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Star,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const emptyBreakdown = () => ({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });

const calculateRatingStats = (reviews, fallbackAverage = 0, fallbackTotal = 0) => {
  if (!reviews.length) {
    return {
      average: Number(fallbackAverage || 0),
      total: Number(fallbackTotal || 0),
      breakdown: emptyBreakdown(),
    };
  }

  const breakdown = emptyBreakdown();
  const totalRating = reviews.reduce((sum, review) => {
    const value = Math.min(5, Math.max(1, Number(review.rating) || 1));
    breakdown[value] += 1;
    return sum + value;
  }, 0);
  return { average: totalRating / reviews.length, total: reviews.length, breakdown };
};

const formatDate = (value) => {
  const date = new Date(value);
  return !value || Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date);
};

const formatMoney = (amountMinor, currency = 'INR') => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: String(currency || 'INR').toUpperCase(),
    }).format(Number(amountMinor || 0) / 100);
  } catch {
    return `${currency} ${(Number(amountMinor || 0) / 100).toFixed(2)}`;
  }
};

const RatingStars = ({ value = 0, size = 16 }) => (
  <div className="flex items-center gap-0.5" aria-label={`${Number(value).toFixed(1)} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star key={star} size={size} className={star <= Math.round(value) ? 'fill-amber-500 text-amber-500' : 'text-slate-300'} aria-hidden="true" />
    ))}
  </div>
);

const ReviewerAvatar = ({ reviewer }) => {
  const name = reviewer?.name || 'Customer';
  return reviewer?.profilePicture
    ? <img src={reviewer.profilePicture} alt="" className="size-10 rounded-full object-cover" />
    : <span className="grid size-10 place-items-center rounded-full bg-[var(--accent-bg)] font-bold text-[var(--primary)]">{name.charAt(0).toUpperCase()}</span>;
};

export default function ProviderDetails() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { currentUser } = useAuth();
  const [provider, setProvider] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const loadProfile = async () => {
      setLoading(true);
      setError('');
      try {
        const [profileResponse, reviewsResponse] = await Promise.all([
          fetch(`${API_URL}/api/providers/${encodeURIComponent(id)}`, { signal: controller.signal }),
          fetch(`${API_URL}/api/review/service/provider/${encodeURIComponent(id)}`, { signal: controller.signal }),
        ]);
        const profileData = await profileResponse.json().catch(() => ({}));
        if (!profileResponse.ok) throw new Error(profileData.message || 'This pandit profile is unavailable.');
        setProvider(profileData.provider || null);

        if (reviewsResponse.ok) {
          const reviewData = await reviewsResponse.json().catch(() => ({}));
          setReviews(Array.isArray(reviewData.reviews) ? reviewData.reviews : []);
        } else {
          setReviews([]);
        }
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Unable to load this profile.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadProfile();
    return () => controller.abort();
  }, [id, reloadKey]);

  const ratingStats = useMemo(
    () => calculateRatingStats(reviews, provider?.ratingAverage, provider?.reviewCount),
    [provider?.ratingAverage, provider?.reviewCount, reviews],
  );

  if (loading) {
    return <main className="grid min-h-[70vh] place-items-center bg-[var(--bg-soft)]" role="status"><div className="text-center text-[var(--text-muted)]"><Loader2 className="mx-auto animate-spin text-[var(--primary)] motion-reduce:animate-none" size={30} /><p className="mt-3 text-base">Loading pandit profile…</p></div></main>;
  }

  if (error || !provider) {
    return (
      <main className="grid min-h-[70vh] place-items-center bg-[var(--bg-soft)] px-4">
        <section className="w-full max-w-lg rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center">
          <UserRound className="mx-auto text-[var(--primary)]" size={38} />
          <h1 className="mt-4 text-2xl font-bold text-[var(--text-heading)]">Profile unavailable</h1>
          <p className="mt-2 text-base leading-7 text-[var(--text-muted)]">{error || 'This verified pandit profile could not be found.'}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3"><button type="button" onClick={() => navigate('/services')} className="btn-primary inline-flex items-center gap-2"><ArrowLeft size={15} /> Back to services</button><button type="button" onClick={() => setReloadKey((value) => value + 1)} className="inline-flex items-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-bold text-[var(--text-heading)]"><RefreshCw size={15} /> Retry</button></div>
        </section>
      </main>
    );
  }

  const name = provider.fullName || provider.userId?.name || 'Verified pandit';
  const specialties = Array.isArray(provider.specialties) ? provider.specialties.filter(Boolean) : [];
  const languages = Array.isArray(provider.languages) ? provider.languages.filter(Boolean) : [];
  const offerings = Array.isArray(provider.offerings) ? provider.offerings : [];
  const whatsappNumber = provider.publicContact?.whatsappEnabled ? provider.publicContact.whatsappNumber : '';
  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${String(whatsappNumber).replace(/\D/g, '')}?text=${encodeURIComponent(`Namaste ${name}, I found your verified profile on SoulToConnect.`)}`
    : '';

  return (
    <main className="min-h-screen bg-[var(--bg-soft)] pb-16">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <button type="button" onClick={() => navigate(-1)} className="mb-7 inline-flex items-center gap-2 rounded-lg text-sm font-bold text-[var(--text-muted)] transition-colors hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.18)]"><ArrowLeft size={16} /> Back</button>

        <section className="overflow-hidden rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)]">
          <div className="grid lg:grid-cols-[340px_minmax(0,1fr)]">
            <div className="relative min-h-80 bg-[var(--accent-bg)] lg:min-h-[570px]">
              {provider.profileImage
                ? <img src={provider.profileImage} alt={name} className="absolute inset-0 h-full w-full object-cover object-top" />
                : <div className="absolute inset-0 grid place-items-center text-8xl font-bold text-[var(--primary)]">{name.charAt(0).toUpperCase()}</div>}
              <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/95 px-3 py-1.5 text-xs font-bold text-emerald-700"><BadgeCheck size={14} /> Verified pandit</span>
            </div>

            <div className="flex flex-col p-6 sm:p-9 lg:p-11">
              <div className="flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700"><ShieldCheck size={14} /> Admin approved</span><span className="inline-flex items-center gap-2 text-sm text-[var(--text-muted)]"><RatingStars value={ratingStats.average} size={14} /><strong className="text-[var(--text-heading)]">{ratingStats.average.toFixed(1)}</strong> ({ratingStats.total})</span></div>
              <h1 className="mt-5 text-4xl font-bold tracking-tight text-[var(--text-heading)] sm:text-5xl">{name}</h1>
              {provider.headline && <p className="mt-3 text-lg font-semibold text-[var(--primary)]">{provider.headline}</p>}
              {provider.bio && <p className="mt-5 max-w-3xl text-base leading-8 text-[var(--text-muted)]">{provider.bio}</p>}

              <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className={factCardClass}><BriefcaseBusiness size={18} /><span><small>Experience</small><strong>{Number(provider.experience) > 0 ? `${provider.experience} years` : 'Not provided'}</strong></span></div>
                <div className={factCardClass}><Languages size={18} /><span><small>Languages</small><strong>{languages.length ? languages.join(', ') : 'Not provided'}</strong></span></div>
                <div className={factCardClass}><MessageSquareText size={18} /><span><small>Verified reviews</small><strong>{ratingStats.total}</strong></span></div>
                <div className={factCardClass}><BookOpenCheck size={18} /><span><small>Active services</small><strong>{offerings.length}</strong></span></div>
              </div>

              {specialties.length > 0 && <div className="mt-7"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--text-soft)]">Professional specialties</p><div className="mt-3 flex flex-wrap gap-2">{specialties.map((specialty) => <span key={specialty} className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--primary)]">{specialty}</span>)}</div></div>}

              <div className="mt-auto flex flex-col gap-3 pt-9 sm:flex-row">
                <Link to="/services" className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-3"><BookOpenCheck size={16} /> Browse services</Link>
                {whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 py-3 text-sm font-bold text-[var(--text-heading)] hover:border-[var(--accent-border)]"><MessageCircle size={16} /> Contact on WhatsApp</a>}
              </div>
            </div>
          </div>
        </section>

        {offerings.length > 0 && (
          <section className="mt-8 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-[var(--text-heading)]">Available service offerings</h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">Open a service to review delivery modes and live availability before payment.</p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">{offerings.map((offering) => <Link key={offering._id} to={`/catalog/services/${offering.serviceId?._id}`} className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-5 transition-colors hover:border-[var(--accent-border)]"><div className="flex items-start justify-between gap-4"><div><h3 className="font-bold text-[var(--text-heading)]">{offering.serviceId?.name || 'Service'}</h3><p className="mt-1 text-sm capitalize text-[var(--text-muted)]">{(offering.deliveryModes || []).join(' · ') || 'Delivery details available'}</p></div><strong className="shrink-0 text-[var(--primary)]">{formatMoney(offering.priceMinor, offering.currency)}</strong></div></Link>)}</div>
          </section>
        )}

        <section className="mt-8 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-5 border-b border-[var(--border-soft)] pb-6 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">Customer feedback</p><h2 className="mt-2 text-3xl font-bold text-[var(--text-heading)]">Verified reviews</h2></div><div className="flex items-center gap-3"><strong className="text-4xl font-bold text-[var(--text-heading)]">{ratingStats.average.toFixed(1)}</strong><div><RatingStars value={ratingStats.average} /><p className="mt-1 text-xs text-[var(--text-soft)]">{ratingStats.total} review{ratingStats.total === 1 ? '' : 's'}</p></div></div></div>

            {ratingStats.total > 0 && <div className="grid gap-2.5 py-6">{[5, 4, 3, 2, 1].map((star) => { const percent = ratingStats.total ? (ratingStats.breakdown[star] / ratingStats.total) * 100 : 0; return <div key={star} className="grid grid-cols-[28px_minmax(0,1fr)_42px] items-center gap-3 text-xs text-[var(--text-soft)]"><span>{star}★</span><div className="h-2 overflow-hidden rounded-full bg-[var(--bg-high)]"><span className="block h-full rounded-full bg-amber-500" style={{ width: `${percent}%` }} /></div><span className="text-right">{Math.round(percent)}%</span></div>; })}</div>}

            <div className="grid gap-4 border-t border-[var(--border-soft)] pt-6">{reviews.map((review) => <article key={review._id} className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-5"><div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><ReviewerAvatar reviewer={review.userId} /><div><h3 className="font-bold text-[var(--text-heading)]">{review.userId?.name || 'Customer'}</h3><p className="mt-0.5 text-xs text-[var(--text-soft)]">{formatDate(review.createdAt)} · {review.serviceId?.name || 'Completed service'}</p></div></div><RatingStars value={review.rating} size={14} /></div><p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">{review.reviewText || `Rated ${review.rating} out of 5.`}</p></article>)}{reviews.length === 0 && <div className="rounded-2xl border border-dashed border-[var(--border-soft)] px-5 py-12 text-center"><MessageSquareText className="mx-auto text-[var(--primary)]" size={30} /><h3 className="mt-3 text-lg font-bold text-[var(--text-heading)]">No verified reviews yet</h3><p className="mt-1 text-sm text-[var(--text-muted)]">Reviews appear after customers complete paid services.</p></div>}</div>
          </div>

          <aside className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 lg:sticky lg:top-24 sm:p-7"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">Review integrity</p><h2 className="mt-2 text-2xl font-bold text-[var(--text-heading)]">Booking-linked feedback</h2><p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">Only customers with a completed, paid SoulToConnect booking can review this pandit.</p><Link to={currentUser ? '/profile/service-bookings' : '/services'} className="btn-primary mt-6 inline-flex w-full items-center justify-center gap-2 py-3"><BookOpenCheck size={16} /> {currentUser ? 'Open my bookings' : 'Browse services'}</Link></aside>
        </section>
      </div>
    </main>
  );
}

const factCardClass = 'flex min-w-0 items-start gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-4 text-[var(--primary)] [&_small]:block [&_small]:text-xs [&_small]:font-semibold [&_small]:text-[var(--text-soft)] [&_strong]:mt-1 [&_strong]:block [&_strong]:break-words [&_strong]:text-sm [&_strong]:font-bold [&_strong]:capitalize [&_strong]:text-[var(--text-heading)]';
