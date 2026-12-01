import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle, ArrowRight, Calendar, CheckCircle2, Clock, Filter,
  Flame, ImageOff, MapPin, RefreshCw, Search, ShoppingBag, UserRound, X,
} from 'lucide-react';

const API = import.meta.env.VITE_API_URL;

const formatMoney = (amount, currency = 'INR') => {
  try {
    return new Intl.NumberFormat(navigator.language || 'en-IN', {
      style: 'currency', currency: String(currency || 'INR').toUpperCase(),
    }).format(Number(amount || 0));
  } catch {
    return `${currency || 'INR'} ${Number(amount || 0).toFixed(2)}`;
  }
};

const titleCase = (value) => String(value || '')
  .toLowerCase()
  .replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());

const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

const availableSlotsFor = (puja) => (puja.availableSlots || [])
  .filter((slot) => !slot.isBooked && new Date(slot.date) >= startOfToday())
  .sort((left, right) => new Date(left.date) - new Date(right.date));

const SearchField = ({ icon: Icon, value, onChange, placeholder }) => (
  <div className="relative flex-1">
    {createElement(Icon, { size: 16, className: 'absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-soft)]' })}
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] py-3 pl-11 pr-10 text-sm text-[var(--text)] outline-none transition focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--accent-bg)]"
    />
    {value && <button type="button" aria-label="Clear filter" onClick={() => onChange('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-soft)] hover:text-[var(--primary)]"><X size={15} /></button>}
  </div>
);

const PujaImage = ({ puja, className }) => {
  const [failed, setFailed] = useState(false);
  if (!puja.image || failed) return <div className={`${className} flex items-center justify-center bg-[var(--accent-bg)] text-[var(--primary)]`}><ImageOff size={36} /></div>;
  return <img src={puja.image} alt={puja.name} className={className} onError={() => setFailed(true)} />;
};

const PujaCard = ({ puja }) => {
  const navigate = useNavigate();
  const slots = availableSlotsFor(puja);
  const nextSlot = slots[0];
  const providerName = puja.pandit?.name || '';
  const location = [puja.location?.city, puja.location?.state].filter(Boolean).join(', ');

  return (
    <article className="card group flex h-full flex-col overflow-hidden !p-0">
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--bg-high)]">
        <PujaImage puja={puja} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        <span className="absolute left-3 top-3 rounded-full bg-[var(--primary)] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">{titleCase(puja.category)}</span>
        <span className={`absolute bottom-3 left-3 rounded-full px-3 py-1 text-[11px] font-bold ${slots.length ? 'bg-emerald-600 text-white' : 'bg-black/65 text-white'}`}>
          {slots.length ? `${slots.length} slot${slots.length === 1 ? '' : 's'} available` : 'No future slots'}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h2 className="mb-2 text-lg font-bold leading-snug text-[var(--text-heading)]">{puja.name}</h2>
        <p className="mb-4 line-clamp-3 text-sm leading-6 text-[var(--text-muted)]">{puja.description}</p>

        <div className="mb-4 space-y-2 border-y border-[var(--border-soft)] py-4 text-xs text-[var(--text-muted)]">
          <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><Clock size={14} className="text-[var(--primary)]" /> Duration</span><strong className="text-[var(--text-heading)]">{Number(puja.duration)} minutes</strong></div>
          <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><ShoppingBag size={14} className="text-[var(--primary)]" /> Price</span><strong className="text-[var(--text-heading)]">{formatMoney(puja.price, puja.currency)}</strong></div>
          <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><UserRound size={14} className="text-[var(--primary)]" /> Provider</span><strong className={providerName ? 'text-[var(--text-heading)]' : 'text-amber-700'}>{providerName || 'Not assigned'}</strong></div>
          {location && <div className="flex items-start justify-between gap-3"><span className="flex items-center gap-2"><MapPin size={14} className="text-[var(--primary)]" /> Location</span><strong className="max-w-[60%] text-right text-[var(--text-heading)]">{location}</strong></div>}
          {nextSlot && <div className="flex items-start justify-between gap-3"><span className="flex items-center gap-2"><Calendar size={14} className="text-[var(--primary)]" /> Next date</span><strong className="text-right text-[var(--text-heading)]">{new Date(nextSlot.date).toLocaleDateString()} · {nextSlot.startTime}</strong></div>}
        </div>

        {puja.includes?.length > 0 && (
          <div className="mb-5 flex flex-wrap gap-2">
            {puja.includes.slice(0, 3).map((item) => <span key={item} className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] px-2.5 py-1 text-[10px] font-semibold text-[var(--primary)]">{item}</span>)}
            {puja.includes.length > 3 && <span className="rounded-full bg-[var(--bg-high)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-soft)]">+{puja.includes.length - 3} more</span>}
          </div>
        )}

        <button
          type="button"
          disabled={!slots.length}
          onClick={() => navigate(`/book/${puja._id}`)}
          className="btn-primary mt-auto flex w-full items-center justify-center gap-2 py-3 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {slots.length ? 'Choose a real slot' : 'Currently unavailable'} <ArrowRight size={15} />
        </button>
      </div>
    </article>
  );
};

const CatalogServiceCard = ({ service }) => {
  const navigate = useNavigate();
  const offeringCount = service.offerings.length;
  const providerCount = new Set(service.offerings.map((offering) => offering.providerId?._id).filter(Boolean)).size;
  const prices = service.offerings.map((offering) => Number(offering.priceMinor)).filter(Number.isFinite);
  const minimumPrice = prices.length ? Math.min(...prices) : null;
  const currency = service.offerings.find((offering) => Number(offering.priceMinor) === minimumPrice)?.currency || 'INR';
  const modes = [...new Set(service.offerings.flatMap((offering) => offering.deliveryModes || []))];

  return (
    <article className="card group flex h-full flex-col overflow-hidden !p-0">
      <div className="relative aspect-[16/9] overflow-hidden bg-[var(--accent-bg)]">
        <PujaImage puja={service} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
        <span className="absolute left-3 top-3 rounded-full bg-emerald-700 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">Provider catalog</span>
        <span className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">{titleCase(service.category)}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="mb-2 text-lg font-bold text-[var(--text-heading)]">{service.name}</h3>
        <p className="mb-5 line-clamp-3 text-sm leading-6 text-[var(--text-muted)]">{service.description}</p>
        <div className="mb-5 space-y-2 border-y border-[var(--border-soft)] py-4 text-xs">
          <div className="flex justify-between gap-3"><span className="text-[var(--text-muted)]">Verified providers</span><strong className="text-[var(--text-heading)]">{providerCount}</strong></div>
          <div className="flex justify-between gap-3"><span className="text-[var(--text-muted)]">Published offerings</span><strong className="text-[var(--text-heading)]">{offeringCount}</strong></div>
          <div className="flex justify-between gap-3"><span className="text-[var(--text-muted)]">Starting price</span><strong className="text-[var(--text-heading)]">{minimumPrice === null ? 'Not published' : formatMoney(minimumPrice / 100, currency)}</strong></div>
        </div>
        {modes.length > 0 && <div className="mb-5 flex flex-wrap gap-2">{modes.map((mode) => <span key={mode} className="rounded-full bg-[var(--accent-bg)] px-3 py-1 text-[10px] font-bold capitalize text-[var(--primary)]">{mode.replace('_', ' ')}</span>)}</div>}
        <button type="button" onClick={() => navigate(`/catalog/services/${service._id}`)} className="btn-primary mt-auto flex w-full items-center justify-center gap-2 py-3">{offeringCount ? 'Compare providers and slots' : 'View service'} <ArrowRight size={15} /></button>
      </div>
    </article>
  );
};

export default function Puja() {
  const [pujas, setPujas] = useState([]);
  const [catalogServices, setCatalogServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [locationSearch, setLocationSearch] = useState('');
  const [category, setCategory] = useState('ALL');

  const loadPujas = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pujaResponse, serviceResponse] = await Promise.all([
        fetch(`${API}/api/puja`, { headers: { Accept: 'application/json' } }),
        fetch(`${API}/api/services`, { headers: { Accept: 'application/json' } }),
      ]);
      const [data, serviceData] = await Promise.all([
        pujaResponse.json().catch(() => ({})),
        serviceResponse.json().catch(() => ({})),
      ]);
      if (!pujaResponse.ok) throw new Error(data.message || `Unable to load pujas (${pujaResponse.status})`);
      if (!serviceResponse.ok) throw new Error(serviceData.message || `Unable to load service catalog (${serviceResponse.status})`);
      const items = Array.isArray(data) ? data : data.data;
      if (!Array.isArray(items)) throw new Error('The puja service returned an invalid response.');

      const activeServices = Array.isArray(serviceData.services) ? serviceData.services : [];
      const enrichedServices = await Promise.all(activeServices.map(async (service) => {
        try {
          const detailResponse = await fetch(`${API}/api/services/${service._id}/providers`, { headers: { Accept: 'application/json' } });
          const detail = await detailResponse.json().catch(() => ({}));
          return { ...service, offerings: detailResponse.ok && Array.isArray(detail.offerings) ? detail.offerings : [] };
        } catch {
          return { ...service, offerings: [] };
        }
      }));
      setPujas(items);
      setCatalogServices(enrichedServices.filter((service) => service.offerings.length > 0));
    } catch (loadError) {
      setPujas([]);
      setCatalogServices([]);
      setError(loadError.message || 'Unable to load pujas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPujas(); }, [loadPujas]);

  const categories = useMemo(() => ['ALL', ...new Set(pujas.map((puja) => puja.category).filter(Boolean))], [pujas]);
  const cities = useMemo(() => [...new Set(pujas.map((puja) => puja.location?.city).filter(Boolean))].sort(), [pujas]);
  const bookableCount = useMemo(() => pujas.filter((puja) => availableSlotsFor(puja).length > 0).length, [pujas]);
  const catalogProviderCount = useMemo(() => new Set(
    catalogServices.flatMap((service) => service.offerings.map((offering) => offering.providerId?._id)).filter(Boolean),
  ).size, [catalogServices]);
  const featured = pujas.find((puja) => puja.image) || null;

  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();
    const locationText = locationSearch.trim().toLowerCase();
    return pujas.filter((puja) => {
      const matchesCategory = category === 'ALL' || puja.category === category;
      const searchable = [puja.name, puja.description, ...(puja.includes || []), puja.pandit?.name].filter(Boolean).join(' ').toLowerCase();
      const searchableLocation = [puja.location?.address, puja.location?.city, puja.location?.state].filter(Boolean).join(' ').toLowerCase();
      return matchesCategory && (!text || searchable.includes(text)) && (!locationText || searchableLocation.includes(locationText));
    });
  }, [category, locationSearch, pujas, search]);

  const filteredCatalogServices = useMemo(() => {
    const text = search.trim().toLowerCase();
    return catalogServices.filter((service) => !text || `${service.name} ${service.description} ${service.category} ${service.offerings.map((offering) => offering.providerId?.fullName || offering.providerId?.userId?.name || '').join(' ')}`.toLowerCase().includes(text));
  }, [catalogServices, search]);

  const stats = [
    { value: pujas.length, label: 'Active database listings' },
    { value: catalogServices.length, label: 'Published provider services' },
    { value: catalogProviderCount, label: 'Catalog providers' },
    { value: bookableCount, label: 'Legacy pujas bookable now' },
  ];

  const clearFilters = () => { setSearch(''); setLocationSearch(''); setCategory('ALL'); };
  const hasFilters = search || locationSearch || category !== 'ALL';

  return (
    <main className="min-h-screen overflow-x-hidden bg-[var(--bg-soft)]">
      <section className="relative flex min-h-[520px] items-center overflow-hidden bg-[#1b120d] px-4 py-24 sm:px-6">
        {featured?.image && <PujaImage puja={featured} className="absolute inset-0 h-full w-full object-cover opacity-35" />}
        <div className="absolute inset-0 bg-gradient-to-r from-[#17100c] via-[#24140c]/90 to-[#17100c]/50" />
        <div className="relative mx-auto w-full max-w-7xl">
          <div className="max-w-2xl">
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-orange-400/30 bg-orange-500/10 px-4 py-2 text-xs font-bold uppercase tracking-widest text-orange-300"><Flame size={14} /> Live puja catalog</span>
            <h1 className="mb-5 text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-6xl">Explore pujas currently listed by providers</h1>
            <p className="max-w-xl text-base leading-7 text-white/70">Explore verified-provider services and existing puja listings. Every card comes from the database and opens its correct real booking flow.</p>
            <button type="button" onClick={() => document.getElementById('puja-catalog')?.scrollIntoView({ behavior: 'smooth' })} className="btn-primary mt-8 inline-flex items-center gap-2 px-7 py-4">View live catalog <ArrowRight size={17} /></button>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto -mt-10 grid max-w-7xl grid-cols-2 gap-3 px-4 sm:px-6 md:grid-cols-4">
        {stats.map((stat) => <div key={stat.label} className="card p-5 text-center" style={{ boxShadow: 'var(--shadow-md)' }}><p className="text-3xl font-bold text-[var(--primary)]">{loading ? '-' : stat.value}</p><p className="mt-1 text-xs font-semibold text-[var(--text-muted)]">{stat.label}</p></div>)}
      </section>

      <section id="puja-catalog" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-16">
          <div className="mb-7"><p className="mb-2 text-xs font-bold uppercase tracking-widest text-emerald-700">Modern service catalog</p><h2 className="text-3xl font-bold text-[var(--text-heading)]">Services from verified providers</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--text-muted)]">Only real, active provider offerings appear here. Each one uses availability holds, delivery modes, and payment-linked confirmation; its service category is shown on the card.</p></div>
          {loading ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"><div className="card h-96 animate-pulse bg-[var(--bg-high)]" /></div> : filteredCatalogServices.length > 0 ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{filteredCatalogServices.map((service) => <CatalogServiceCard key={service._id} service={service} />)}</div> : <div className="card-soft border border-dashed border-[var(--border-soft)] p-8 text-center"><ShoppingBag size={30} className="mx-auto mb-3 text-[var(--text-soft)]" /><h3 className="font-bold text-[var(--text-heading)]">No published provider offering matches</h3><p className="mt-2 text-sm text-[var(--text-muted)]">An administrator must create an active catalog service, then a verified provider must publish an active offering for it.</p></div>}
        </div>

        <div className="mb-9 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div><p className="mb-2 text-xs font-bold uppercase tracking-widest text-[var(--primary)]">Existing puja listings</p><h2 className="text-3xl font-bold text-[var(--text-heading)] sm:text-4xl">Scheduled ritual listings</h2><p className="mt-2 text-sm text-[var(--text-muted)]">These records use the existing puja slot and ritual booking flow.</p></div>
          <button type="button" onClick={loadPujas} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--text-heading)] hover:border-[var(--accent-border)] disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh</button>
        </div>

        <div className="card mb-7 space-y-4 p-5">
          <div className="flex flex-col gap-3 md:flex-row"><SearchField icon={Search} value={search} onChange={setSearch} placeholder="Search name, description, inclusions, or provider" /><SearchField icon={MapPin} value={locationSearch} onChange={setLocationSearch} placeholder="Search city, state, or address" /></div>
          <div className="flex flex-wrap items-center gap-2"><Filter size={15} className="text-[var(--text-soft)]" />{categories.map((item) => <button type="button" key={item} onClick={() => setCategory(item)} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${category === item ? 'border-transparent bg-[var(--primary)] text-white' : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent-border)]'}`}>{item === 'ALL' ? 'All' : titleCase(item)}</button>)}{hasFilters && <button type="button" onClick={clearFilters} className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]"><X size={13} /> Clear filters</button>}</div>
          {cities.length > 0 && <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-soft)] pt-4"><span className="text-xs font-semibold text-[var(--text-soft)]">Database cities:</span>{cities.map((city) => <button type="button" key={city} onClick={() => setLocationSearch(locationSearch === city ? '' : city)} className={`rounded-full px-3 py-1 text-xs font-semibold ${locationSearch === city ? 'bg-[var(--primary)] text-white' : 'bg-[var(--accent-bg)] text-[var(--primary)]'}`}><MapPin size={10} className="mr-1 inline" />{city}</button>)}</div>}
        </div>

        {loading && <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="card h-[540px] animate-pulse bg-[var(--bg-high)]" />)}</div>}

        {!loading && error && <div className="card flex flex-col items-center p-10 text-center"><AlertCircle size={34} className="mb-3 text-red-500" /><h3 className="font-bold text-[var(--text-heading)]">Pujas could not be loaded</h3><p className="mt-2 text-sm text-[var(--text-muted)]">{error}</p><button type="button" onClick={loadPujas} className="btn-primary mt-5">Try again</button></div>}

        {!loading && !error && filtered.length === 0 && <div className="card flex flex-col items-center p-10 text-center"><Search size={34} className="mb-3 text-[var(--text-soft)]" /><h3 className="font-bold text-[var(--text-heading)]">No matching pujas</h3><p className="mt-2 text-sm text-[var(--text-muted)]">{pujas.length ? 'Change or clear the current filters.' : 'No active pujas are currently stored in the database.'}</p>{hasFilters && <button type="button" onClick={clearFilters} className="btn-primary mt-5">Clear filters</button>}</div>}

        {!loading && !error && filtered.length > 0 && <><p className="mb-5 text-sm text-[var(--text-muted)]">Showing <strong className="text-[var(--text-heading)]">{filtered.length}</strong> of {pujas.length} active records</p><div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{filtered.map((puja) => <PujaCard key={puja._id} puja={puja} />)}</div></>}
      </section>

      <section className="border-t border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-6xl"><div className="mb-10 text-center"><h2 className="text-3xl font-bold text-[var(--text-heading)]">How the real booking flow works</h2><p className="mt-2 text-sm text-[var(--text-muted)]">These steps match the implemented booking and payment lifecycle.</p></div><div className="grid gap-5 md:grid-cols-3">{[
          { icon: Search, title: '1. Choose a listing', text: 'Review the stored price, duration, location, inclusions, provider assignment, and live slot count.' },
          { icon: Calendar, title: '2. Select a future slot', text: 'Only an unbooked future database slot can be reserved. The reservation prevents another user taking it.' },
          { icon: CheckCircle2, title: '3. Complete payment', text: 'A booking stays pending during the payment window and is confirmed only after verified payment.' },
        ].map(({ icon, title, text }) => <article key={title} className="card-soft p-6"><span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-bg)] text-[var(--primary)]">{createElement(icon, { size: 20 })}</span><h3 className="mb-2 font-bold text-[var(--text-heading)]">{title}</h3><p className="text-sm leading-6 text-[var(--text-muted)]">{text}</p></article>)}</div></div>
      </section>
    </main>
  );
}
