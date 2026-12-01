import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowRight, BookOpenCheck, LoaderCircle } from 'lucide-react';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const containerClass = 'mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8';
const focusRingClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]';

const ServicesSection = () => {
  const reduceMotion = useReducedMotion();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    const loadServices = async () => {
      try {
        const response = await fetch(`${API_URL}/api/services`, { signal: controller.signal });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Unable to load services');
        setServices((data.services || []).slice(0, 4));
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadServices();
    return () => controller.abort();
  }, []);

  return (
    <section className="bg-[var(--bg)] py-16 md:py-24">
      <div className={containerClass}>
        <div className="mb-8 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end md:mb-10">
          <div className="max-w-2xl">
            <p className="mb-3 text-sm font-extrabold uppercase tracking-[0.16em] text-[var(--primary)]">Live catalog</p>
            <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.04em] text-[var(--text-heading)] sm:text-4xl">Services available to explore</h2>
            <p className="mt-3 text-base leading-7 text-[var(--text-muted)]">These entries come directly from the active service catalog, not a hard-coded list.</p>
          </div>
          <Link
            to="/services"
            className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-extrabold text-[var(--primary)] transition-colors hover:bg-[var(--accent-bg)] motion-reduce:transition-none ${focusRingClass}`}
          >
            View full catalog <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {loading && (
          <div className="flex min-h-40 items-center justify-center gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 text-center text-base text-[var(--text-muted)]" role="status">
            <LoaderCircle size={21} className="shrink-0 animate-spin text-[var(--primary)] motion-reduce:animate-none" aria-hidden="true" />
            Loading available services…
          </div>
        )}

        {!loading && error && (
          <div className="flex min-h-40 items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 text-center text-base text-red-800" role="status">
            <AlertCircle size={21} className="shrink-0" aria-hidden="true" />
            <span>
              Services are temporarily unavailable.{' '}
              <Link to="/services" className={`rounded font-extrabold text-[var(--primary)] underline-offset-4 hover:underline ${focusRingClass}`}>Open the catalog to retry.</Link>
            </span>
          </div>
        )}

        {!loading && !error && services.length === 0 && (
          <div className="flex min-h-40 items-center justify-center gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 text-center text-base text-[var(--text-muted)]">
            <BookOpenCheck size={22} className="shrink-0 text-[var(--primary)]" aria-hidden="true" />
            <span>No active catalog services are currently published.</span>
          </div>
        )}

        {!loading && !error && services.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {services.map((service, index) => (
              <Motion.article
                key={service._id}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.34, delay: index * 0.035 }}
                className="group h-full overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] transition hover:-translate-y-1 hover:border-[var(--accent-border)] motion-reduce:transform-none motion-reduce:transition-none"
              >
                <Link
                  to={`/catalog/services/${service._id}`}
                  aria-label={`View ${service.name}`}
                  className={`flex h-full flex-col rounded-2xl ${focusRingClass}`}
                >
                  <div className="grid h-44 place-items-center overflow-hidden bg-[var(--accent-bg)] text-[var(--primary)]">
                    {service.image ? (
                      <img className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.025] motion-reduce:transition-none" src={service.image} alt="" loading="lazy" />
                    ) : (
                      <BookOpenCheck size={34} aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <span className="text-sm font-extrabold uppercase tracking-[0.12em] text-[var(--primary)]">{service.category || 'Service'}</span>
                    <h3 className="mt-2 text-lg font-extrabold text-[var(--text-heading)]">{service.name}</h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--text-muted)]">{service.description || 'Open this service to review provider offerings, delivery modes and availability.'}</p>
                    <strong className="mt-auto inline-flex items-center gap-2 pt-4 text-sm font-extrabold text-[var(--primary)]">View providers <ArrowRight size={15} aria-hidden="true" /></strong>
                  </div>
                </Link>
              </Motion.article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default ServicesSection;
