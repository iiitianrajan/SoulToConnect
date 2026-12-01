import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  ArrowLeft,
  BadgeCheck,
  BookOpenCheck,
  BriefcaseBusiness,
  Clock3,
  Languages,
  Loader2,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Star,
  UserRound,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import AuthModal from '../components/auth/AuthModal';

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
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date);
};

const RatingStars = ({ value = 0, size = 16, label }) => (
  <div className="flex items-center gap-0.5" aria-label={label || `${Number(value).toFixed(1)} out of 5 stars`}>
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

export default function AstrologerDetails() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { currentUser } = useAuth();
  const [astrologer, setAstrologer] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [authOpen, setAuthOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const loadProfile = async () => {
      setLoading(true);
      setError('');
      try {
        const [profileResponse, reviewsResponse] = await Promise.all([
          fetch(`${API_URL}/api/astrologer/${encodeURIComponent(id)}`, { signal: controller.signal }),
          fetch(`${API_URL}/api/review/${encodeURIComponent(id)}`, { signal: controller.signal }),
        ]);
        const profileData = await profileResponse.json();
        if (!profileResponse.ok) throw new Error(profileData.error || 'This astrologer profile is unavailable');
        setAstrologer(profileData);

        if (reviewsResponse.ok) {
          const reviewData = await reviewsResponse.json();
          setReviews(Array.isArray(reviewData) ? reviewData : []);
        } else {
          setReviews([]);
        }
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Unable to load this profile');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadProfile();
    return () => controller.abort();
  }, [id, reloadKey]);

  const ratingStats = useMemo(
    () => calculateRatingStats(reviews, astrologer?.averageRating, astrologer?.totalReviews),
    [astrologer?.averageRating, astrologer?.totalReviews, reviews],
  );
  const hasReviewed = useMemo(() => {
    const userId = currentUser?._id || currentUser?.id;
    return Boolean(userId && reviews.some((review) => String(review.userId?._id || review.userId) === String(userId)));
  }, [currentUser, reviews]);

  const name = astrologer?.fullName || astrologer?.userId?.name || 'Astrologer';
  const specialties = Array.isArray(astrologer?.specialties) ? astrologer.specialties.filter(Boolean) : [];
  const languages = Array.isArray(astrologer?.languages) ? astrologer.languages.filter(Boolean) : [];
  const availability = astrologer?.isBusy ? 'Currently busy' : astrologer?.isOnline ? 'Online now' : 'Offline';

  const submitReview = async (event) => {
    event.preventDefault();
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    if (!rating) {
      toast.error('Choose a rating before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/api/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ productId: id, rating, reviewText: reviewText.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to submit your review');
      const newReview = {
        ...data.review,
        userId: {
          _id: currentUser._id || currentUser.id,
          name: currentUser.name,
          profilePicture: currentUser.profilePicture || '',
        },
      };
      setReviews((current) => [newReview, ...current]);
      setRating(0);
      setReviewText('');
      toast.success('Your review was submitted.');
    } catch (submitError) {
      toast.error(submitError.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="grid min-h-[70vh] place-items-center bg-[var(--bg-soft)]" role="status">
        <div className="text-center text-[var(--text-muted)]"><Loader2 className="mx-auto animate-spin text-[var(--primary)] motion-reduce:animate-none" size={30} /><p className="mt-3 text-base">Loading expert profile…</p></div>
      </main>
    );
  }

  if (error || !astrologer) {
    return (
      <main className="grid min-h-[70vh] place-items-center bg-[var(--bg-soft)] px-4">
        <section className="w-full max-w-lg rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center">
          <UserRound className="mx-auto text-[var(--primary)]" size={38} />
          <h1 className="mt-4 text-2xl font-bold text-[var(--text-heading)]">Profile unavailable</h1>
          <p className="mt-2 text-base leading-7 text-[var(--text-muted)]">{error || 'This verified profile could not be found.'}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3"><button type="button" onClick={() => navigate('/call')} className="btn-primary inline-flex items-center gap-2"><ArrowLeft size={15} /> Back to experts</button><button type="button" onClick={() => setReloadKey((value) => value + 1)} className="inline-flex items-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-bold text-[var(--text-heading)]"><RefreshCw size={15} /> Retry</button></div>
        </section>
      </main>
    );
  }

  return (
    <Motion.main initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} className="min-h-screen bg-[var(--bg-soft)] pb-16 motion-reduce:transition-none">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <button type="button" onClick={() => navigate(-1)} className="mb-7 inline-flex items-center gap-2 rounded-lg text-sm font-bold text-[var(--text-muted)] transition-colors hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.18)]"><ArrowLeft size={16} /> Back to experts</button>

        <section className="overflow-hidden rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)]">
          <div className="grid lg:grid-cols-[340px_minmax(0,1fr)]">
            <div className="relative min-h-80 bg-[var(--accent-bg)] lg:min-h-[570px]">
              {astrologer.profileImage
                ? <img src={astrologer.profileImage} alt={name} className="absolute inset-0 h-full w-full object-cover object-top" />
                : <div className="absolute inset-0 grid place-items-center text-8xl font-bold text-[var(--primary)]">{name.charAt(0).toUpperCase()}</div>}
              <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/60 bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-700 backdrop-blur-sm">
                {astrologer.isBusy ? <Clock3 size={14} className="text-amber-600" /> : astrologer.isOnline ? <Wifi size={14} className="text-emerald-600" /> : <WifiOff size={14} className="text-slate-500" />}{availability}
              </div>
            </div>

            <div className="flex flex-col p-6 sm:p-9 lg:p-11">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700"><BadgeCheck size={15} /> Verified astrologer</span>
                <span className="inline-flex items-center gap-2 text-sm text-[var(--text-muted)]"><RatingStars value={ratingStats.average} size={14} /><strong className="text-[var(--text-heading)]">{ratingStats.average.toFixed(1)}</strong> ({ratingStats.total})</span>
              </div>

              <h1 className="mt-5 text-4xl font-bold tracking-tight text-[var(--text-heading)] sm:text-5xl">{name}</h1>
              {specialties.length > 0 && <p className="mt-3 text-base font-semibold text-[var(--primary)]">{specialties.join(' · ')}</p>}
              {astrologer.bio && <p className="mt-6 max-w-3xl text-base leading-8 text-[var(--text-muted)]">{astrologer.bio}</p>}

              <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className={factCardClass}><BriefcaseBusiness size={18} /><span><small>Experience</small><strong>{Number(astrologer.experienceYears) > 0 ? `${astrologer.experienceYears} years` : 'Not provided'}</strong></span></div>
                <div className={factCardClass}><Languages size={18} /><span><small>Languages</small><strong>{languages.length ? languages.join(', ') : 'Not provided'}</strong></span></div>
                <div className={factCardClass}><MessageSquareText size={18} /><span><small>Customer reviews</small><strong>{ratingStats.total}</strong></span></div>
                <div className={factCardClass}><ShieldCheck size={18} /><span><small>Profile rate</small><strong>₹{Number(astrologer.pricePerMinute || 0)}/min</strong></span></div>
              </div>

              {specialties.length > 0 && <div className="mt-7"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--text-soft)]">Areas of expertise</p><div className="mt-3 flex flex-wrap gap-2">{specialties.map((specialty) => <span key={specialty} className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--primary)]">{specialty}</span>)}</div></div>}

              <div className="mt-auto pt-9">
                <div className="flex flex-col gap-4 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-bg)] p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div><h2 className="text-lg font-bold text-[var(--text-heading)]">Book through a verified service offering</h2><p className="mt-1 max-w-xl text-sm leading-6 text-[var(--text-muted)]">Final pricing, delivery mode, availability, payment, and online-call access are confirmed during service booking.</p></div>
                  <Link to="/services" className="btn-primary inline-flex shrink-0 items-center justify-center gap-2 px-5 py-3 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.2)]"><BookOpenCheck size={16} /> Browse services</Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-8 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-5 border-b border-[var(--border-soft)] pb-6 sm:flex-row sm:items-end">
              <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">Customer feedback</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-[var(--text-heading)]">Reviews</h2></div>
              <div className="flex items-center gap-3"><strong className="text-4xl font-bold text-[var(--text-heading)]">{ratingStats.average.toFixed(1)}</strong><div><RatingStars value={ratingStats.average} /><p className="mt-1 text-xs text-[var(--text-soft)]">{ratingStats.total} review{ratingStats.total === 1 ? '' : 's'}</p></div></div>
            </div>

            {ratingStats.total > 0 && <div className="grid gap-2.5 py-6">{[5, 4, 3, 2, 1].map((star) => {
              const percent = ratingStats.total ? (ratingStats.breakdown[star] / ratingStats.total) * 100 : 0;
              return <div key={star} className="grid grid-cols-[28px_minmax(0,1fr)_42px] items-center gap-3 text-xs text-[var(--text-soft)]"><span>{star}★</span><div className="h-2 overflow-hidden rounded-full bg-[var(--bg-high)]"><span className="block h-full rounded-full bg-amber-500" style={{ width: `${percent}%` }} /></div><span className="text-right">{Math.round(percent)}%</span></div>;
            })}</div>}

            <div className="grid gap-4 border-t border-[var(--border-soft)] pt-6">
              {reviews.map((review) => <article key={review._id} className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-5">
                <div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><ReviewerAvatar reviewer={review.userId} /><div><h3 className="font-bold text-[var(--text-heading)]">{review.userId?.name || 'Customer'}</h3><p className="mt-0.5 text-xs text-[var(--text-soft)]">{formatDate(review.createdAt)}</p></div></div><RatingStars value={review.rating} size={14} /></div>
                <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">{review.reviewText || `Rated ${review.rating} out of 5.`}</p>
              </article>)}
              {reviews.length === 0 && <div className="rounded-2xl border border-dashed border-[var(--border-soft)] px-5 py-12 text-center"><MessageSquareText className="mx-auto text-[var(--primary)]" size={30} /><h3 className="mt-3 text-lg font-bold text-[var(--text-heading)]">No written reviews yet</h3><p className="mt-1 text-sm text-[var(--text-muted)]">Be the first customer to share an experience.</p></div>}
            </div>
          </div>

          <aside className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 lg:sticky lg:top-24 sm:p-7">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">Your feedback</p>
            <h2 className="mt-2 text-2xl font-bold text-[var(--text-heading)]">Review this astrologer</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">Submit one honest review from your account. Reviews help other customers evaluate this profile.</p>
            {hasReviewed ? <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800"><strong className="block">Review already submitted</strong>You have already reviewed this astrologer. Each account can submit one review.</div> : <form onSubmit={submitReview} className="mt-6">
              <fieldset><legend className="text-sm font-bold text-[var(--text-heading)]">Your rating</legend><div className="mt-3 flex gap-1">{[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" onClick={() => setRating(star)} aria-label={`${star} star${star === 1 ? '' : 's'}`} aria-pressed={rating === star} className="rounded-lg p-1.5 transition hover:bg-[var(--accent-bg)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.18)]"><Star size={27} className={star <= rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'} /></button>)}</div></fieldset>
              <label htmlFor="astrologer-review" className="mt-5 block text-sm font-bold text-[var(--text-heading)]">Written review <span className="font-normal text-[var(--text-soft)]">Optional</span></label>
              <textarea id="astrologer-review" rows={5} maxLength={1000} value={reviewText} onChange={(event) => setReviewText(event.target.value)} placeholder="Share relevant details about your experience" className="mt-2 w-full resize-y rounded-xl border border-[var(--border-soft)] bg-[var(--bg-soft)] px-4 py-3 text-base leading-7 text-[var(--text)] outline-none transition focus:border-[var(--accent-border)] focus:ring-4 focus:ring-[rgba(255,98,0,0.12)]" />
              <div className="mt-2 flex justify-between text-xs text-[var(--text-soft)]"><span>Maximum one review per account</span><span>{reviewText.length}/1000</span></div>
              <button type="submit" disabled={submitting} className="btn-primary mt-5 inline-flex w-full items-center justify-center gap-2 py-3 disabled:cursor-wait disabled:opacity-60">{submitting ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> : <Star size={16} />} {currentUser ? submitting ? 'Submitting…' : 'Submit review' : 'Sign in to review'}</button>
            </form>}
          </aside>
        </section>
      </div>

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} defaultTab="login" />
    </Motion.main>
  );
}

const factCardClass = 'flex min-w-0 items-start gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-4 text-[var(--primary)] [&_small]:block [&_small]:text-xs [&_small]:font-semibold [&_small]:text-[var(--text-soft)] [&_strong]:mt-1 [&_strong]:block [&_strong]:break-words [&_strong]:text-sm [&_strong]:font-bold [&_strong]:capitalize [&_strong]:text-[var(--text-heading)]';
