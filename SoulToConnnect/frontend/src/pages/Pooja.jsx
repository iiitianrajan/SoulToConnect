import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Globe2,
  ImageOff,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  UserRoundCheck,
} from 'lucide-react';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const formatMoney = (amountMinor, currency = 'INR') => {
  try {
    return new Intl.NumberFormat(navigator.language || 'en-IN', {
      style: 'currency',
      currency: String(currency || 'INR').toUpperCase(),
    }).format(Number(amountMinor || 0) / 100);
  } catch {
    return `${currency || 'INR'} ${(Number(amountMinor || 0) / 100).toFixed(2)}`;
  }
};

const ServiceImage = ({ service, className }) => {
  const [failed, setFailed] = useState(false);
  if (!service.image || failed) {
    return <div className={`${className} grid place-items-center bg-[var(--accent-bg)] text-[var(--primary)]`}><ImageOff size={38} /></div>;
  }
  return <img src={service.image} alt="" className={className} onError={() => setFailed(true)} />;
};

const PujaServiceCard = ({ service }) => {
  const navigate = useNavigate();
  const offerings = service.offerings || [];
  const providerCount = new Set(offerings.map((offering) => offering.providerId?._id).filter(Boolean)).size;
  const minimumOffering = offerings.reduce((minimum, offering) => (
    !minimum || Number(offering.priceMinor) < Number(minimum.priceMinor) ? offering : minimum
  ), null);
  const modes = [...new Set(offerings.flatMap((offering) => offering.deliveryModes || []))];

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] transition hover:-translate-y-1 hover:border-[var(--accent-border)] motion-reduce:transform-none motion-reduce:transition-none">
      <div className="relative aspect-[16/9] overflow-hidden">
        <ServiceImage service={service} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none" />
        <span className="absolute left-3 top-3 rounded-full bg-emerald-700 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.1em] text-white">Verified catalog</span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h2 className="text-xl font-extrabold text-[var(--text-heading)]">{service.name}</h2>
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--text-muted)]">{service.description}</p>

        <dl className="my-5 grid gap-2.5 border-y border-[var(--border-soft)] py-4 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-[var(--text-muted)]">Verified providers</dt><dd className="font-extrabold text-[var(--text-heading)]">{providerCount}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-[var(--text-muted)]">Available offerings</dt><dd className="font-extrabold text-[var(--text-heading)]">{offerings.length}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-[var(--text-muted)]">Starting price</dt><dd className="font-extrabold text-[var(--text-heading)]">{minimumOffering ? formatMoney(minimumOffering.priceMinor, minimumOffering.currency) : 'Not available'}</dd></div>
        </dl>

        {modes.length > 0 && (
          <div className="mb-5 flex flex-wrap gap-2">
            {modes.map((mode) => (
              <span key={mode} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-bg)] px-3 py-1.5 text-xs font-bold capitalize text-[var(--primary)]">
                {mode === 'online' ? <Globe2 size={12} /> : <MapPin size={12} />}{mode.replace('_', ' ')}
              </span>
            ))}
          </div>
        )}

        <button
          type="button"
          disabled={!offerings.length}
          onClick={() => navigate(`/catalog/services/${service._id}`)}
          className="btn-primary mt-auto inline-flex w-full items-center justify-center gap-2 py-3 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {offerings.length ? 'Compare providers and slots' : 'No provider available'} <ArrowRight size={15} />
        </button>
      </div>
    </article>
  );
};

export default function Puja() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API_URL}/api/services`, { headers: { Accept: 'application/json' } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Unable to load the puja catalog');

      const pujaServices = (data.services || []).filter((service) => service.category === 'pooja');
      const enriched = await Promise.all(pujaServices.map(async (service) => {
        try {
          const providerResponse = await fetch(`${API_URL}/api/services/${service._id}/providers`, { headers: { Accept: 'application/json' } });
          const providerData = await providerResponse.json().catch(() => ({}));
          return {
            ...service,
            offerings: providerResponse.ok && Array.isArray(providerData.offerings) ? providerData.offerings : [],
          };
        } catch {
          return { ...service, offerings: [] };
        }
      }));
      setServices(enriched);
    } catch (loadError) {
      setServices([]);
      setError(loadError.message || 'Unable to load the puja catalog');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadServices(); }, [loadServices]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return services.filter((service) => !query || [
      service.name,
      service.description,
      ...(service.offerings || []).flatMap((offering) => [
        offering.providerId?.fullName,
        offering.providerId?.userId?.name,
      ]),
    ].filter(Boolean).join(' ').toLowerCase().includes(query));
  }, [search, services]);

  const stats = useMemo(() => {
    const offerings = services.flatMap((service) => service.offerings || []);
    return [
      { value: services.length, label: 'Active puja services' },
      { value: offerings.length, label: 'Published offerings' },
      { value: new Set(offerings.map((offering) => offering.providerId?._id).filter(Boolean)).size, label: 'Verified providers' },
    ];
  }, [services]);

  const featured = services.find((service) => service.image) || services[0];

  return (
    <main className="min-h-screen overflow-x-hidden bg-[var(--bg-soft)]">
      <section className="relative flex min-h-[500px] items-center overflow-hidden bg-[#1b120d] px-4 py-24 sm:px-6">
        {featured && <ServiceImage service={featured} className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="absolute inset-0 bg-gradient-to-r from-[#17100c] via-[#24140c]/90 to-[#17100c]/55" />
        <div className="relative mx-auto w-full max-w-7xl">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-orange-300/30 bg-orange-400/10 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-orange-200"><ShieldCheck size={14} /> Modern puja catalog</span>
            <h1 className="mt-6 text-4xl font-extrabold leading-tight text-white sm:text-5xl lg:text-6xl">Book pujas from verified providers</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/75">Compare real provider offerings, choose an available slot and delivery mode, then confirm the booking through secure payment.</p>
            <button type="button" onClick={() => document.getElementById('puja-services')?.scrollIntoView({ behavior: 'smooth' })} className="btn-primary mt-8 inline-flex items-center gap-2 px-7 py-4">Explore puja services <ArrowRight size={17} /></button>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto -mt-9 grid max-w-5xl grid-cols-1 gap-3 px-4 sm:grid-cols-3 sm:px-6">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 text-center shadow-[var(--shadow-md)]">
            <p className="text-3xl font-extrabold text-[var(--primary)]">{loading ? '—' : stat.value}</p>
            <p className="mt-1 text-sm font-semibold text-[var(--text-muted)]">{stat.label}</p>
          </div>
        ))}
      </section>

      <section id="puja-services" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
        <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[var(--primary)]">Live service catalog</p>
            <h2 className="mt-2 text-3xl font-extrabold text-[var(--text-heading)] sm:text-4xl">Available puja services</h2>
            <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">Every booking uses provider availability, conflict-safe slot holds and payment-linked confirmation.</p>
          </div>
          <button type="button" onClick={loadServices} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 text-sm font-bold text-[var(--text-heading)] transition hover:border-[var(--accent-border)] disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} /> Refresh</button>
        </div>

        <label className="mb-8 flex max-w-xl items-center gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-3 focus-within:border-[var(--accent-border)] focus-within:ring-4 focus-within:ring-[rgba(255,98,0,0.12)]">
          <Search size={17} className="text-[var(--text-soft)]" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search pujas or providers" className="w-full bg-transparent text-base text-[var(--text)] outline-none placeholder:text-[var(--text-soft)]" />
        </label>

        {loading && <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-[470px] animate-pulse rounded-2xl bg-[var(--bg-high)] motion-reduce:animate-none" />)}</div>}
        {!loading && error && <div className="rounded-2xl border border-red-200 bg-red-50 p-10 text-center"><AlertCircle size={34} className="mx-auto text-red-500" /><h3 className="mt-3 font-extrabold text-red-900">Puja services could not be loaded</h3><p className="mt-2 text-sm text-red-700">{error}</p><button type="button" onClick={loadServices} className="btn-primary mt-5">Try again</button></div>}
        {!loading && !error && filtered.length === 0 && <div className="rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--bg-elevated)] p-10 text-center"><ShoppingBag size={32} className="mx-auto text-[var(--text-soft)]" /><h3 className="mt-3 font-extrabold text-[var(--text-heading)]">No puja service matches</h3><p className="mt-2 text-sm text-[var(--text-muted)]">{services.length ? 'Try another service or provider name.' : 'An administrator must publish a puja service before providers can offer it.'}</p></div>}
        {!loading && !error && filtered.length > 0 && <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{filtered.map((service) => <PujaServiceCard key={service._id} service={service} />)}</div>}
      </section>

      <section className="border-t border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="text-center"><h2 className="text-3xl font-extrabold text-[var(--text-heading)]">One reliable booking workflow</h2><p className="mt-2 text-sm text-[var(--text-muted)]">The same service lifecycle applies to every modern puja booking.</p></div>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {[
              { icon: UserRoundCheck, title: '1. Compare providers', text: 'Review verified profiles, service price, duration and delivery modes.' },
              { icon: CalendarClock, title: '2. Reserve availability', text: 'Choose a compatible live slot. A temporary hold prevents booking conflicts.' },
              { icon: CheckCircle2, title: '3. Pay and track', text: 'Payment confirmation creates the booking, which you can follow through delivery and review.' },
            ].map(({ icon, title, text }) => <article key={title} className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-6"><span className="grid size-11 place-items-center rounded-xl bg-[var(--accent-bg)] text-[var(--primary)]">{createElement(icon, { size: 20 })}</span><h3 className="mt-4 font-extrabold text-[var(--text-heading)]">{title}</h3><p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{text}</p></article>)}
          </div>
        </div>
      </section>
    </main>
  );
}
