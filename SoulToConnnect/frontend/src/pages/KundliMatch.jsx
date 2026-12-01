import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Heart, Info, ShieldCheck, Sparkles, Star, Users } from 'lucide-react';
import { toast } from 'react-toastify';
import BirthDetailsFields from '../components/kundli/BirthDetailsFields';
import { emptyBirthPerson, isBirthPersonComplete } from '../components/kundli/birthDetailsState';
import { calculateKundliMatch, toApiPerson } from '../services/kundliApi';

const kootas = [
  ['Varna', 1], ['Vashya', 2], ['Tara', 3], ['Yoni', 4],
  ['Graha Maitri', 5], ['Gana', 6], ['Bhakoot', 7], ['Nadi', 8],
];

const PersonCard = ({ title, subtitle, person, setPerson, prefix, icon }) => (
  <section className="card p-6 sm:p-8" style={{ boxShadow: 'var(--shadow-md)' }}>
    <div className="mb-7 flex items-center gap-3 border-b border-[var(--border-soft)] pb-5">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl gradient-primary text-white">{icon}</span>
      <div><h2 className="font-bold text-[var(--text-heading)]">{title}</h2><p className="text-xs text-[var(--text-muted)]">{subtitle}</p></div>
    </div>
    <BirthDetailsFields value={person} onChange={setPerson} idPrefix={prefix} />
  </section>
);

const KundliMatch = () => {
  const navigate = useNavigate();
  const [partner1, setPartner1] = useState(emptyBirthPerson('Male'));
  const [partner2, setPartner2] = useState(emptyBirthPerson('Female'));
  const [loading, setLoading] = useState(false);

  const handleMatch = async (event) => {
    event.preventDefault();
    if (!isBirthPersonComplete(partner1) || !isBirthPersonComplete(partner2)) {
      toast.error('Complete both sets of birth details and select each location from the results.');
      return;
    }
    setLoading(true);
    try {
      const data = await calculateKundliMatch(toApiPerson(partner1), toApiPerson(partner2));
      navigate('/match-result', { state: { match: data.match } });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-soft)]">
      <section className="relative overflow-hidden border-b border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-16 text-center sm:px-6">
        <div className="absolute inset-0 opacity-70" style={{ background: 'radial-gradient(circle at 50% 0%, var(--accent-bg), transparent 50%)' }} />
        <div className="relative mx-auto max-w-3xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[var(--primary)]"><Heart size={13} /> Traditional Ashtakoota Milan</div>
          <h1 className="mb-5 text-4xl font-bold text-[var(--text-heading)] sm:text-5xl">Kundli <span className="text-[var(--primary)]">matching</span> with real birth data</h1>
          <p className="mx-auto max-w-2xl leading-7 text-[var(--text-muted)]">Each partner’s Moon longitude is calculated from the exact birth instant. The published directional Ashtakoota table then supplies all eight component scores—nothing is derived from names or random values.</p>
        </div>
      </section>

      <form onSubmit={handleMatch} className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-7 lg:grid-cols-2">
          <PersonCard title="Partner 1" subtitle="Groom / first column in the traditional table" person={partner1} setPerson={setPartner1} prefix="partner1" icon={<Users size={20} />} />
          <PersonCard title="Partner 2" subtitle="Bride / row in the traditional table" person={partner2} setPerson={setPartner2} prefix="partner2" icon={<Heart size={20} />} />
        </div>
        <div className="mt-8 flex flex-col items-center">
          <button type="submit" disabled={loading} className="btn-primary flex min-w-72 items-center justify-center gap-2 px-8 py-4 disabled:cursor-not-allowed disabled:opacity-60"><Star size={17} /> {loading ? 'Calculating both charts…' : 'Calculate Ashtakoota score'} <ArrowRight size={17} /></button>
          <p className="mt-3 flex items-center gap-2 text-xs text-[var(--text-soft)]"><ShieldCheck size={13} /> Birth details are not saved.</p>
        </div>
      </form>

      <section className="border-t border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="mb-9 text-center"><Sparkles className="mx-auto mb-3 text-[var(--primary)]" /><h2 className="text-3xl font-bold text-[var(--text-heading)]">Eight published components · 36 points</h2></div>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">{kootas.map(([name, maximum]) => <div key={name} className="card-soft p-5"><div className="flex items-center justify-between"><h3 className="font-bold text-[var(--text-heading)]">{name}</h3><span className="rounded-full bg-[var(--accent-bg)] px-2.5 py-1 text-xs font-bold text-[var(--primary)]">/{maximum}</span></div></div>)}</div>
          <div className="mt-8 flex gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-5 text-sm leading-6 text-[var(--text-muted)]"><Info size={20} className="mt-0.5 shrink-0 text-[var(--primary)]" /><p>Ashtakoota is a traditional interpretive convention, not a scientific measure or guarantee of relationship success. This tool reports the source table’s score without adding a marriage recommendation.</p></div>
        </div>
      </section>
    </main>
  );
};

export default KundliMatch;
