import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, Search, Sparkles } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL;

const ServicesCatalog = () => {
  const [services, setServices] = useState([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/api/services`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to load services');
        setServices(data.services || []);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return services.filter((service) =>
      (category === 'all' || service.category === category) &&
      (!query || `${service.name} ${service.description}`.toLowerCase().includes(query)),
    );
  }, [services, category, search]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '52px 18px 90px' }}>
      <div style={{ maxWidth: 1160, margin: '0 auto' }}>
        <header style={{ textAlign: 'center', maxWidth: 720, margin: '0 auto 34px' }}>
          <span style={{ color: 'var(--primary)', display: 'inline-flex', gap: 7, alignItems: 'center', fontWeight: 800, fontSize: 12, textTransform: 'uppercase', letterSpacing: '.12em' }}><Sparkles size={14} /> Sacred services</span>
          <h1 style={{ color: 'var(--text-heading)', fontSize: 'clamp(2.2rem,6vw,4rem)', fontWeight: 850, letterSpacing: '-.05em', lineHeight: 1.05, marginTop: 10 }}>Find the right guidance</h1>
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.7, marginTop: 13 }}>Explore pujas and astrology consultations offered by verified providers.</p>
        </header>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 7 }}>
            {['all', 'pooja', 'astrology'].map((item) => <button key={item} onClick={() => setCategory(item)} style={{ padding: '9px 14px', borderRadius: 999, textTransform: 'capitalize', cursor: 'pointer', fontWeight: 750, border: `1px solid ${category === item ? 'var(--accent-border)' : 'var(--border-soft)'}`, color: category === item ? 'var(--primary)' : 'var(--text-muted)', background: category === item ? 'var(--accent-bg)' : 'var(--bg-elevated)' }}>{item}</button>)}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid var(--border-soft)', background: 'var(--bg-elevated)', borderRadius: 999, padding: '9px 14px', minWidth: 260 }}>
            <Search size={15} color="var(--text-soft)" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search services" style={{ border: 0, outline: 0, background: 'transparent', color: 'var(--text)', width: '100%' }} />
          </label>
        </div>

        {loading ? <p style={messageStyle}>Loading services...</p> : error ? <p style={{ ...messageStyle, color: '#b91c1c' }}>{error}</p> : (
          <div className="service-catalog-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 17 }}>
            {filtered.map((service) => (
              <Link key={service._id} to={`/catalog/services/${service._id}`} className="card" style={{ overflow: 'hidden', padding: 0, textDecoration: 'none', transition: 'transform .2s ease' }}>
                <div style={{ height: 180, background: 'var(--accent-bg)', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
                  {service.image ? <img src={service.image} alt={service.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <BookOpenCheck size={42} color="var(--primary)" />}
                </div>
                <div style={{ padding: 19 }}>
                  <span style={{ color: 'var(--primary)', fontSize: 10, fontWeight: 850, textTransform: 'uppercase', letterSpacing: '.1em' }}>{service.category}</span>
                  <h2 style={{ color: 'var(--text-heading)', fontWeight: 820, fontSize: 18, marginTop: 7 }}>{service.name}</h2>
                  <p style={{ color: 'var(--text-muted)', lineHeight: 1.6, fontSize: 13, marginTop: 7, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{service.description}</p>
                  <div style={{ color: 'var(--primary)', fontWeight: 800, fontSize: 13, marginTop: 15 }}>View verified providers →</div>
                </div>
              </Link>
            ))}
          </div>
        )}
        {!loading && !error && filtered.length === 0 && <p style={messageStyle}>No services match your search.</p>}
      </div>
      <style>{`@media(max-width:850px){.service-catalog-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}@media(max-width:560px){.service-catalog-grid{grid-template-columns:1fr!important}}`}</style>
    </div>
  );
};

const messageStyle = { textAlign: 'center', color: 'var(--text-muted)', padding: 60 };
export default ServicesCatalog;
