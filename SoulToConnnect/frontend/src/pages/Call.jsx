import { useEffect, useMemo, useState } from 'react';
import { Phone, Search, Star } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

const API = import.meta.env.VITE_API_URL;

export default function Call() {
  const navigate = useNavigate();
  const [astrologers, setAstrologers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API}/api/astrologer`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load astrologers');
        setAstrologers(Array.isArray(data) ? data : []);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return astrologers
      .filter((astrologer) => !query || `${astrologer.fullName || ''} ${astrologer.userId?.name || ''} ${(astrologer.specialties || []).join(' ')}`.toLowerCase().includes(query))
      .sort((a, b) => Number(b.isOnline) - Number(a.isOnline));
  }, [astrologers, search]);

  return (
    <main className="min-h-screen bg-[var(--bg-soft)] py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-9">
          <div><h1 className="text-3xl font-bold text-[var(--text-heading)]">Talk to a verified astrologer</h1><p className="text-sm text-[var(--text-muted)] mt-2">Choose from astrologers currently stored and verified on the platform.</p></div>
          <label className="flex items-center gap-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-soft)] px-4 py-2.5"><Search size={15} className="text-[var(--primary)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or specialty" className="bg-transparent outline-none text-sm" /></label>
        </div>

        {loading && <p className="text-center py-20 text-[var(--text-muted)]">Loading verified astrologers...</p>}
        {error && <p className="text-center py-20 text-red-600">{error}</p>}
        {!loading && !error && filtered.length === 0 && <p className="text-center py-20 text-[var(--text-muted)]">No verified astrologers are available.</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((astrologer) => {
            const name = astrologer.fullName || astrologer.userId?.name || 'Astrologer';
            const rating = Number(astrologer.averageRating ?? astrologer.rating ?? 0);
            return (
              <motion.article key={astrologer._id} whileHover={{ y: -6 }} className="card">
                <div className="flex gap-4">
                  {astrologer.profileImage ? <img src={astrologer.profileImage} alt={name} className="w-20 h-20 rounded-full object-cover" /> : <div className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold bg-[var(--accent-bg)] text-[var(--primary)]">{name.charAt(0).toUpperCase()}</div>}
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2"><h2 className="font-bold text-[var(--text-heading)] truncate">{name}</h2><span className="flex items-center gap-1 text-xs"><Star size={12} className="text-yellow-400 fill-yellow-400" />{rating.toFixed(1)}</span></div>
                    <p className="text-xs text-[var(--primary)] mt-1">{(astrologer.specialties || []).join(', ') || 'Specialty not provided'}</p>
                    <p className="text-xs text-[var(--text-soft)] mt-1">{(astrologer.languages || []).join(', ') || 'Languages not provided'}</p>
                    <div className="flex items-center justify-between mt-4"><span className="font-bold text-[var(--text-heading)]">₹{astrologer.pricePerMinute}/min</span><button onClick={() => navigate(`/astrologer/${astrologer._id}`)} className="btn-primary flex items-center gap-1.5 text-xs"><Phone size={13} /> View profile</button></div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
