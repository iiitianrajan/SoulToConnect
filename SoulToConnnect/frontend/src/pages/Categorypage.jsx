import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Star } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';

const API = import.meta.env.VITE_API_URL;
const SPECIALTY_BY_SLUG = {
  'vedic-astrology': 'Vedic Astrology',
  'tarot-reading': 'Tarot',
  numerology: 'Numerology',
  'vastu-shastra': 'Vastu',
  palmistry: 'Palmistry',
  'face-reading': 'Face Reading',
};

export default function CategoryPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [astrologers, setAstrologers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const specialty = SPECIALTY_BY_SLUG[slug];

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API}/api/astrologer`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load experts');
        setAstrologers(Array.isArray(data) ? data : []);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const experts = useMemo(() => astrologers.filter((astrologer) => !specialty || astrologer.specialties?.includes(specialty)), [astrologers, specialty]);

  if (!specialty) return <main className="min-h-screen grid place-items-center"><div className="text-center"><h1 className="text-2xl font-bold">Category not found</h1><Link to="/chat" className="text-[var(--primary)]">Browse all experts</Link></div></main>;

  return (
    <main className="min-h-screen bg-[var(--bg-soft)] py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-[var(--text-muted)] mb-8"><ArrowLeft size={15} /> Back</button>
        <h1 className="text-4xl font-bold text-[var(--text-heading)]">{specialty}</h1>
        <p className="text-[var(--text-muted)] mt-2 mb-9">{experts.length} verified {experts.length === 1 ? 'expert' : 'experts'} available</p>
        {loading && <p className="text-center py-20 text-[var(--text-muted)]">Loading experts...</p>}
        {error && <p className="text-center py-20 text-red-600">{error}</p>}
        {!loading && !error && experts.length === 0 && <p className="text-center py-20 text-[var(--text-muted)]">No verified experts are currently listed for this category.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {experts.map((expert) => {
            const name = expert.fullName || expert.userId?.name || 'Astrologer';
            return <article key={expert._id} className="card flex gap-4">
              {expert.profileImage ? <img src={expert.profileImage} alt={name} className="w-20 h-20 rounded-full object-cover" /> : <div className="w-20 h-20 rounded-full bg-[var(--accent-bg)] text-[var(--primary)] flex items-center justify-center text-2xl font-bold">{name.charAt(0).toUpperCase()}</div>}
              <div className="flex-1 min-w-0"><div className="flex justify-between"><h2 className="font-bold truncate">{name}</h2><span className="flex items-center gap-1 text-xs"><Star size={12} className="fill-yellow-400 text-yellow-400" />{Number(expert.averageRating ?? expert.rating ?? 0).toFixed(1)}</span></div><p className="text-xs text-[var(--text-muted)] mt-1">{expert.experienceYears || 0} years experience</p><p className="font-bold text-[var(--primary)] mt-2">₹{expert.pricePerMinute}/min</p><Link to={`/astrologer/${expert._id}`} className="text-xs font-semibold text-[var(--primary)] mt-3 inline-block">View profile →</Link></div>
            </article>;
          })}
        </div>
      </div>
    </main>
  );
}
