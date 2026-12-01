import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Calculator, Globe2, Orbit, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'react-toastify';
import BirthDetailsFields from '../components/kundli/BirthDetailsFields';
import { emptyBirthPerson, isBirthPersonComplete } from '../components/kundli/birthDetailsState';
import { createBirthChart, toApiPerson } from '../services/kundliApi';

const facts = [
  { icon: <Orbit size={21} />, title: 'Real planetary positions', text: 'Twelve sidereal body positions are calculated for the exact birth instant.' },
  { icon: <Globe2 size={21} />, title: 'Timezone-aware', text: 'The selected city supplies coordinates and an IANA timezone for accurate UTC conversion.' },
  { icon: <ShieldCheck size={21} />, title: 'Not stored', text: 'Birth details are used for this calculation and are not saved by SoulToConnect.' },
];

const Kundli = () => {
  const navigate = useNavigate();
  const [person, setPerson] = useState(emptyBirthPerson());
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isBirthPersonComplete(person)) {
      toast.error('Complete all birth details and select a location from the search results.');
      return;
    }
    setLoading(true);
    try {
      const data = await createBirthChart(toApiPerson(person));
      sessionStorage.setItem('kundli:last-chart', JSON.stringify(data.chart));
      navigate('/kundli-result', { state: { chart: data.chart } });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-soft)]">
      <section className="relative overflow-hidden border-b border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-20 sm:px-6">
        <div className="absolute inset-0 opacity-70" style={{ background: 'radial-gradient(circle at 80% 20%, var(--accent-bg), transparent 42%)' }} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[var(--primary)]"><Sparkles size={13} /> Free sidereal birth positions</div>
            <h1 className="mb-5 text-4xl font-bold leading-tight text-[var(--text-heading)] sm:text-5xl lg:text-6xl" style={{ fontFamily: 'Poppins, sans-serif' }}>Calculate your <span className="text-[var(--primary)]">birth positions</span></h1>
            <p className="max-w-xl text-base leading-7 text-[var(--text-muted)]">Enter the date, exact local time, and a verified birthplace. The result uses Lahiri sidereal positions from astronomical ephemeris data—no sample chart or zodiac shortcut.</p>
            <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">This calculation shows planetary signs, degrees, nakshatras, and padas. It does not invent an Ascendant or houses that the source does not provide.</div>
          </div>

          <form onSubmit={handleSubmit} className="card p-6 sm:p-8" style={{ boxShadow: 'var(--shadow-lg)' }}>
            <div className="mb-7 flex items-center gap-3 border-b border-[var(--border-soft)] pb-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl gradient-primary text-white"><Calculator size={20} /></span>
              <div><h2 className="text-lg font-bold text-[var(--text-heading)]">Birth details</h2><p className="text-xs text-[var(--text-muted)]">All fields are required for a real calculation.</p></div>
            </div>
            <BirthDetailsFields value={person} onChange={setPerson} idPrefix="kundli" />
            <button type="submit" disabled={loading} className="btn-primary mt-7 flex w-full items-center justify-center gap-2 py-4 disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Calculating positions…' : 'Calculate birth positions'} <ArrowRight size={17} /></button>
            <p className="mt-4 text-center text-xs leading-5 text-[var(--text-soft)]">Traditional astrology is interpretive and is not a scientific prediction.</p>
          </form>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-5 px-4 py-16 sm:px-6 md:grid-cols-3">
        {facts.map(({ icon, title, text }) => <div key={title} className="card-soft p-6"><span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-bg)] text-[var(--primary)]">{icon}</span><h2 className="mb-2 font-bold text-[var(--text-heading)]">{title}</h2><p className="text-sm leading-6 text-[var(--text-muted)]">{text}</p></div>)}
      </section>
    </main>
  );
};

export default Kundli;
