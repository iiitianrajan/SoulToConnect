import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, Download, Heart, Info, MapPin, Moon, Star } from 'lucide-react';

const PersonSummary = ({ label, chart }) => (
  <div className="card-soft p-5">
    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">{label}</p>
    <h2 className="text-xl font-bold text-[var(--text-heading)]">{chart.person.name}</h2>
    <div className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
      <p className="flex items-center gap-2"><Calendar size={13} /> {chart.person.date} · {chart.person.time}</p>
      <p className="flex items-center gap-2"><MapPin size={13} /> {chart.person.location.name}, {chart.person.location.country}</p>
      <p className="flex items-center gap-2"><Moon size={13} /> {chart.moon.sign} · {chart.moon.nakshatra}, Pada {chart.moon.pada}</p>
    </div>
  </div>
);

const MatchResult = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const match = state?.match;

  if (!match) return <main className="flex min-h-[70vh] items-center justify-center bg-[var(--bg-soft)] px-4"><div className="card max-w-lg p-8 text-center"><Heart size={42} className="mx-auto mb-4 text-[var(--primary)]" /><h1 className="mb-2 text-2xl font-bold text-[var(--text-heading)]">No calculated match found</h1><p className="mb-6 text-sm text-[var(--text-muted)]">Complete both birth-detail forms to calculate a real Ashtakoota result.</p><button className="btn-primary" onClick={() => navigate('/kundli-matching')}>Start matching</button></div></main>;

  const percentage = Math.round((match.score / match.maximum) * 100);
  return (
    <main className="min-h-screen bg-[var(--bg-soft)] px-4 py-12 print:bg-white sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3 print:hidden"><button onClick={() => navigate('/kundli-matching')} className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"><ArrowLeft size={17} /> New match</button><button onClick={() => window.print()} className="btn-primary inline-flex items-center gap-2"><Download size={16} /> Print / Save PDF</button></div>

        <section className="card mb-6 overflow-hidden p-0" style={{ boxShadow: 'var(--shadow-lg)' }}>
          <div className="gradient-primary px-6 py-9 text-center text-white sm:px-9"><p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/75">Published Ashtakoota table result</p><div className="flex items-end justify-center gap-2"><span className="text-6xl font-bold tabular-nums">{match.score}</span><span className="mb-2 text-xl text-white/75">/ {match.maximum}</span></div><p className="mt-2 text-sm text-white/80">{percentage}% of the available traditional points</p></div>
          <div className="grid gap-4 p-6 sm:grid-cols-2 sm:p-8"><PersonSummary label="Partner 1 · column" chart={match.partner1} /><PersonSummary label="Partner 2 · row" chart={match.partner2} /></div>
        </section>

        <section className="card mb-6 p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3"><Star className="text-[var(--primary)]" /><div><h2 className="text-xl font-bold text-[var(--text-heading)]">Eight Koota scores</h2><p className="text-xs text-[var(--text-muted)]">Exact component values from the same source cell as the total.</p></div></div>
          <div className="grid gap-4 sm:grid-cols-2">{match.components.map((component) => { const width = component.maximum ? (component.score / component.maximum) * 100 : 0; return <div key={component.key} className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-5"><div className="mb-3 flex items-center justify-between"><h3 className="font-bold text-[var(--text-heading)]">{component.name}</h3><span className="font-bold tabular-nums text-[var(--primary)]">{component.score} / {component.maximum}</span></div><div className="h-2 overflow-hidden rounded-full bg-[var(--border-soft)]"><div className="h-full rounded-full gradient-primary" style={{ width: `${Math.max(0, Math.min(100, width))}%` }} /></div></div>; })}</div>
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          <div className="card p-6"><h2 className="mb-3 flex items-center gap-2 font-bold text-[var(--text-heading)]"><Info size={18} className="text-[var(--primary)]" /> Calculation convention</h2><p className="text-sm leading-6 text-[var(--text-muted)]">{match.convention}. The ordering matters because some components are directional. No Manglik, dosha, personality, or future prediction has been inferred.</p></div>
          <div className="card p-6"><h2 className="mb-3 flex items-center gap-2 font-bold text-[var(--text-heading)]"><Heart size={18} className="text-[var(--primary)]" /> Responsible use</h2><p className="text-sm leading-6 text-[var(--text-muted)]">{match.disclaimer}</p><a className="mt-4 inline-block text-sm font-semibold text-[var(--primary)] hover:underline" href={match.source.url} target="_blank" rel="noreferrer">View {match.source.name} data</a></div>
        </section>
      </div>
    </main>
  );
};

export default MatchResult;
