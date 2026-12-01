import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, Download, Info, MapPin, Moon, Orbit } from 'lucide-react';

const number = (value, digits = 2) => Number(value).toFixed(digits);
const readSavedChart = () => {
  try {
    return JSON.parse(sessionStorage.getItem('kundli:last-chart'));
  } catch {
    return null;
  }
};

const formatAyanamsa = (value) => {
  if (!value) return 'Lahiri';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  const degrees = Number.isFinite(Number(value.degrees)) ? ` (${number(value.degrees, 4)} deg)` : '';
  return `${value.name || 'Lahiri'}${degrees}`;
};

const KundliResult = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const chart = state?.chart || readSavedChart();

  if (!chart) return <main className="flex min-h-[70vh] items-center justify-center bg-[var(--bg-soft)] px-4"><div className="card max-w-lg p-8 text-center"><Orbit size={42} className="mx-auto mb-4 text-[var(--primary)]" /><h1 className="mb-2 text-2xl font-bold text-[var(--text-heading)]">No calculated chart found</h1><p className="mb-6 text-sm text-[var(--text-muted)]">Enter birth details first so this page can display a real result.</p><button className="btn-primary" onClick={() => navigate('/kundli')}>Create a birth chart</button></div></main>;

  const { person, moon, bodies, calculation, source } = chart;
  return (
    <main className="min-h-screen bg-[var(--bg-soft)] px-4 py-12 print:bg-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3 print:hidden"><button onClick={() => navigate('/kundli')} className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"><ArrowLeft size={17} /> New calculation</button><button onClick={() => window.print()} className="btn-primary inline-flex items-center gap-2"><Download size={16} /> Print / Save PDF</button></div>

        <section className="card mb-6 overflow-hidden p-0" style={{ boxShadow: 'var(--shadow-lg)' }}>
          <div className="gradient-primary px-6 py-8 text-white sm:px-9"><p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] opacity-80">Calculated sidereal birth positions</p><h1 className="text-3xl font-bold sm:text-4xl">{person.name}</h1><div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85"><span className="flex items-center gap-2"><Calendar size={15} /> {person.date}</span><span className="flex items-center gap-2"><Clock size={15} /> {person.time} ({person.location.timezone})</span><span className="flex items-center gap-2"><MapPin size={15} /> {person.location.name}, {person.location.country}</span></div></div>
          <div className="grid gap-4 p-6 sm:grid-cols-3 sm:p-9"><div className="rounded-2xl bg-[var(--accent-bg)] p-5"><p className="text-xs font-bold uppercase text-[var(--text-soft)]">Moon sign</p><p className="mt-1 text-xl font-bold text-[var(--primary)]">{moon.sign}</p></div><div className="rounded-2xl bg-[var(--accent-bg)] p-5"><p className="text-xs font-bold uppercase text-[var(--text-soft)]">Moon nakshatra</p><p className="mt-1 text-xl font-bold text-[var(--primary)]">{moon.nakshatra}</p></div><div className="rounded-2xl bg-[var(--accent-bg)] p-5"><p className="text-xs font-bold uppercase text-[var(--text-soft)]">Pada</p><p className="mt-1 text-xl font-bold text-[var(--primary)]">{moon.pada}</p></div></div>
        </section>

        <section className="card mb-6 p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-3"><Orbit className="text-[var(--primary)]" /><div><h2 className="text-xl font-bold text-[var(--text-heading)]">Planetary positions</h2><p className="text-xs text-[var(--text-muted)]">Geocentric Lahiri sidereal longitude at the calculated UTC instant.</p></div></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b border-[var(--border-soft)] text-xs uppercase tracking-wider text-[var(--text-soft)]"><th className="px-3 py-3">Body</th><th className="px-3 py-3">Sign</th><th className="px-3 py-3">Degree</th><th className="px-3 py-3">Nakshatra</th><th className="px-3 py-3">Pada</th><th className="px-3 py-3">Motion</th></tr></thead><tbody>{(Array.isArray(bodies) ? bodies : []).map((body) => <tr key={body.key} className="border-b border-[var(--border-soft)] last:border-0"><td className="px-3 py-4 font-bold text-[var(--text-heading)]">{body.name}</td><td className="px-3 py-4">{body.sign}</td><td className="px-3 py-4 tabular-nums">{number(body.degreesInSign)}{'\u00B0'}</td><td className="px-3 py-4">{body.nakshatra || '-'}</td><td className="px-3 py-4">{body.pada || '-'}</td><td className={`px-3 py-4 font-semibold ${body.retrograde ? 'text-amber-700' : 'text-emerald-700'}`}>{body.retrograde ? 'Retrograde' : 'Direct'}</td></tr>)}</tbody></table></div>
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          <div className="card p-6"><h2 className="mb-4 flex items-center gap-2 font-bold text-[var(--text-heading)]"><Moon size={18} className="text-[var(--primary)]" /> Calculation details</h2><dl className="space-y-3 text-sm"><div className="flex justify-between gap-4"><dt className="text-[var(--text-muted)]">UTC instant</dt><dd className="font-semibold text-right">{new Date(person.utcInstant).toISOString()}</dd></div><div className="flex justify-between gap-4"><dt className="text-[var(--text-muted)]">Ayanamsa</dt><dd className="font-semibold text-right">{formatAyanamsa(calculation?.ayanamsa)}</dd></div><div className="flex justify-between gap-4"><dt className="text-[var(--text-muted)]">Reference frame</dt><dd className="font-semibold capitalize">{calculation?.referenceFrame || '-'}</dd></div><div className="flex justify-between gap-4"><dt className="text-[var(--text-muted)]">Node convention</dt><dd className="font-semibold capitalize">{calculation?.nodeConvention || '-'}</dd></div></dl></div>
          <div className="card p-6"><h2 className="mb-3 flex items-center gap-2 font-bold text-[var(--text-heading)]"><Info size={18} className="text-[var(--primary)]" /> Scope and source</h2><p className="text-sm leading-6 text-[var(--text-muted)]">This result contains the astronomical fields returned by the provider. Ascendant, houses, doshas, predictions, and personality claims are intentionally omitted because this data source does not calculate them.</p>{source?.url && <a className="mt-4 inline-block text-sm font-semibold text-[var(--primary)] hover:underline" href={source.url} target="_blank" rel="noreferrer">{source.name || 'Calculation source'} documentation</a>}</div>
        </section>
      </div>
    </main>
  );
};

export default KundliResult;
