import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Bug,
  CalendarDays,
  Droplet,
  ExternalLink,
  Fish,
  Flame,
  Landmark,
  Leaf,
  Loader2,
  Mountain,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Waves,
} from 'lucide-react';

const API = import.meta.env.VITE_API_URL;

const ZODIAC_SIGNS = [
  { name: 'Aries', icon: Flame, dates: 'Mar 21 – Apr 19', element: 'Fire', modality: 'Cardinal', ruler: 'Mars' },
  { name: 'Taurus', icon: Mountain, dates: 'Apr 20 – May 20', element: 'Earth', modality: 'Fixed', ruler: 'Venus' },
  { name: 'Gemini', icon: Users, dates: 'May 21 – Jun 20', element: 'Air', modality: 'Mutable', ruler: 'Mercury' },
  { name: 'Cancer', icon: Droplet, dates: 'Jun 21 – Jul 22', element: 'Water', modality: 'Cardinal', ruler: 'Moon' },
  { name: 'Leo', icon: Sun, dates: 'Jul 23 – Aug 22', element: 'Fire', modality: 'Fixed', ruler: 'Sun' },
  { name: 'Virgo', icon: Leaf, dates: 'Aug 23 – Sep 22', element: 'Earth', modality: 'Mutable', ruler: 'Mercury' },
  { name: 'Libra', icon: Scale, dates: 'Sep 23 – Oct 22', element: 'Air', modality: 'Cardinal', ruler: 'Venus' },
  { name: 'Scorpio', icon: Bug, dates: 'Oct 23 – Nov 21', element: 'Water', modality: 'Fixed', ruler: 'Pluto' },
  { name: 'Sagittarius', icon: ArrowUpRight, dates: 'Nov 22 – Dec 21', element: 'Fire', modality: 'Mutable', ruler: 'Jupiter' },
  { name: 'Capricorn', icon: Landmark, dates: 'Dec 22 – Jan 19', element: 'Earth', modality: 'Cardinal', ruler: 'Saturn' },
  { name: 'Aquarius', icon: Waves, dates: 'Jan 20 – Feb 18', element: 'Air', modality: 'Fixed', ruler: 'Uranus' },
  { name: 'Pisces', icon: Fish, dates: 'Feb 19 – Mar 20', element: 'Water', modality: 'Mutable', ruler: 'Neptune' },
];

const PERIODS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

const getIndiaDate = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const initialSign = () => {
  const stored = localStorage.getItem('horoscopeSign');
  return ZODIAC_SIGNS.some((sign) => sign.name === stored) ? stored : 'Aries';
};

const formatDate = (value) => {
  const date = new Date(`${value}T00:00:00+05:30`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric',
  }).format(date);
};

const ZodiacStrip = ({ active, onSelect }) => (
  <div className="w-full overflow-x-auto border-b py-3" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-soft)' }}>
    <div className="mx-auto flex min-w-max items-center justify-center gap-2 px-4">
      {ZODIAC_SIGNS.map((sign) => {
        const Icon = sign.icon;
        const selected = sign.name === active;
        return (
          <Motion.button
            key={sign.name}
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => onSelect(sign.name)}
            aria-pressed={selected}
            className="flex min-w-16 flex-col items-center gap-1 rounded-2xl px-3 py-2 text-[10px] font-bold uppercase tracking-wide"
            style={{
              color: selected ? '#fff' : 'var(--text-muted)',
              background: selected ? 'var(--gradient-primary)' : 'transparent',
              boxShadow: selected ? '0 6px 18px rgba(165,61,0,0.2)' : 'none',
            }}
          >
            <Icon size={19} />
            {sign.name}
          </Motion.button>
        );
      })}
    </div>
  </div>
);

const PeriodTabs = ({ active, onSelect }) => (
  <div className="inline-flex rounded-full p-1" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)' }}>
    {PERIODS.map((period) => {
      const selected = active === period.value;
      return (
        <button
          key={period.value}
          type="button"
          aria-pressed={selected}
          onClick={() => onSelect(period.value)}
          className="rounded-full px-5 py-2 text-sm font-bold transition-colors"
          style={{ color: selected ? '#fff' : 'var(--text-muted)', background: selected ? 'var(--gradient-primary)' : 'transparent' }}
        >
          {period.label}
        </button>
      );
    })}
  </div>
);

export default function HoroscopePage() {
  const [activeSign, setActiveSign] = useState(initialSign);
  const [activePeriod, setActivePeriod] = useState('daily');
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const date = useMemo(getIndiaDate, []);
  const signMeta = ZODIAC_SIGNS.find((sign) => sign.name === activeSign) || ZODIAC_SIGNS[0];

  useEffect(() => {
    localStorage.setItem('horoscopeSign', activeSign);
  }, [activeSign]);

  useEffect(() => {
    const controller = new AbortController();
    const loadForecast = async () => {
      setLoading(true);
      setError('');
      setForecast(null);
      try {
        const params = new URLSearchParams({ sign: activeSign, period: activePeriod, date });
        const response = await fetch(`${API}/api/horoscope?${params}`, {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Unable to load the forecast');
        setForecast(data.forecast);
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Unable to load the forecast');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadForecast();
    return () => controller.abort();
  }, [activeSign, activePeriod, date, retryCount]);

  const selectSign = (sign) => {
    setActiveSign(sign);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen overflow-x-hidden" style={{ background: 'var(--bg-soft)' }}>
      <ZodiacStrip active={activeSign} onSelect={selectSign} />

      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--primary)' }}>
              Current general sun-sign reading
            </p>
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl" style={{ color: 'var(--text-heading)' }}>
              {activeSign} Horoscope
            </h1>
            <p className="mt-2 flex items-center gap-2 text-sm" style={{ color: 'var(--text-muted)' }}>
              <CalendarDays size={14} /> {formatDate(date)}
            </p>
          </div>
          <PeriodTabs active={activePeriod} onSelect={setActivePeriod} />
        </header>

        <AnimatePresence mode="wait">
          {loading && (
            <Motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="card flex min-h-72 items-center justify-center">
              <div className="text-center">
                <Loader2 className="mx-auto animate-spin" size={28} style={{ color: 'var(--primary)' }} />
                <p className="mt-3 text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>Loading the current reading…</p>
              </div>
            </Motion.div>
          )}

          {!loading && error && (
            <Motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card py-14 text-center">
              <h2 className="text-xl font-bold" style={{ color: 'var(--text-heading)' }}>Reading unavailable</h2>
              <p className="mx-auto mt-2 max-w-md text-sm" style={{ color: 'var(--text-muted)' }}>{error}</p>
              <button type="button" className="btn-primary mt-5 inline-flex items-center gap-2" onClick={() => setRetryCount((value) => value + 1)}>
                <RefreshCw size={15} /> Try again
              </button>
            </Motion.div>
          )}

          {!loading && forecast && (
            <Motion.div
              key={`${activeSign}-${activePeriod}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid gap-7 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]"
            >
              <section className="card relative min-h-80 overflow-hidden" style={{ padding: 'clamp(1.5rem,4vw,2.6rem)' }}>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full"
                  style={{ background: 'radial-gradient(circle, rgba(255,98,0,0.13), transparent 68%)' }}
                />
                <div className="relative">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.15em]" style={{ color: 'var(--primary)' }}>
                        {activePeriod} reading
                      </p>
                      <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
                        {signMeta.dates} · Reading date {formatDate(forecast.date)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[signMeta.element, signMeta.modality, `Ruled by ${signMeta.ruler}`].map((trait) => (
                        <span
                          key={trait}
                          className="rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide"
                          style={{ color: 'var(--primary)', background: 'var(--accent-bg)', border: '1px solid var(--accent-border)' }}
                        >
                          {trait}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="my-8 h-px" style={{ background: 'var(--border-soft)' }} />
                  <div className="flex items-start gap-4">
                    <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl" style={{ color: 'var(--primary)', background: 'var(--accent-bg)' }}>
                      <Sparkles size={20} />
                    </span>
                    <p className="text-base leading-8 sm:text-lg sm:leading-9" style={{ color: 'var(--text-heading)' }}>
                      {forecast.text}
                    </p>
                  </div>
                </div>
              </section>

              <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
                <section className="card" style={{ padding: '1.35rem' }}>
                  <h2 className="font-bold" style={{ color: 'var(--text-heading)' }}>{activeSign} sign profile</h2>
                  <dl className="mt-4 space-y-3 text-sm">
                    {[
                      ['Date range', signMeta.dates],
                      ['Element', signMeta.element],
                      ['Modality', signMeta.modality],
                      ['Traditional profile ruler', signMeta.ruler],
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-4">
                        <dt style={{ color: 'var(--text-muted)' }}>{label}</dt>
                        <dd className="font-semibold text-right" style={{ color: 'var(--text-heading)' }}>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>

                <section className="card" style={{ padding: '1.35rem' }}>
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={17} style={{ color: 'var(--primary)' }} />
                    <h2 className="font-bold" style={{ color: 'var(--text-heading)' }}>Source &amp; scope</h2>
                  </div>
                  <p className="mt-3 text-xs leading-6" style={{ color: 'var(--text-muted)' }}>
                    This is a current general sun-sign reading, not a personal birth-chart calculation. Use it for reflection or entertainment, not as medical, legal, or financial advice.
                  </p>
                  <a
                    href={forecast.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold"
                    style={{ color: 'var(--primary)' }}
                  >
                    Powered by {forecast.source} <ExternalLink size={12} />
                  </a>
                  <p className="mt-3 text-[10px]" style={{ color: 'var(--text-soft)' }}>
                    Retrieved {new Date(forecast.retrievedAt).toLocaleString('en-IN')}
                  </p>
                </section>

                <section className="rounded-3xl p-6 text-white" style={{ background: 'var(--gradient-primary)' }}>
                  <h2 className="text-lg font-bold">Want personalized guidance?</h2>
                  <p className="mt-2 text-sm leading-6" style={{ color: 'rgba(255,255,255,0.82)' }}>
                    Browse approved astrologers or book an available astrology service.
                  </p>
                  <div className="mt-5 grid gap-2">
                    <Link to="/astrologerList" className="flex items-center justify-between rounded-full bg-white px-4 py-2.5 text-sm font-bold" style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                      View astrologers <ArrowRight size={15} />
                    </Link>
                    <Link to="/services" className="flex items-center justify-between rounded-full px-4 py-2.5 text-sm font-bold text-white" style={{ border: '1px solid rgba(255,255,255,0.4)', textDecoration: 'none' }}>
                      Browse services <ArrowRight size={15} />
                    </Link>
                  </div>
                </section>
              </aside>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
