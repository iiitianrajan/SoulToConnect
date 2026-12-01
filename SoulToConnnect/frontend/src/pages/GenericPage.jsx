import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Compass, House, SearchX } from 'lucide-react';

const focusRingClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]';

const GenericPage = () => {
  const location = useLocation();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Page not found | SoulToConnect';
    return () => { document.title = previousTitle; };
  }, []);

  return (
    <main className="grid min-h-[calc(100vh-4rem)] place-items-center bg-[var(--bg)] px-4 py-16 sm:px-6 lg:px-8">
      <section className="mx-auto w-full max-w-3xl text-center" aria-labelledby="not-found-title">
        <div className="mx-auto grid size-16 place-items-center rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--primary)] sm:size-20">
          <SearchX size={34} strokeWidth={1.8} aria-hidden="true" />
        </div>

        <p className="mt-6 text-sm font-extrabold uppercase tracking-[0.16em] text-[var(--primary)]">Error 404</p>
        <h1 id="not-found-title" className="mt-3 text-4xl font-[850] leading-tight tracking-[-0.04em] text-[var(--text-heading)] sm:text-5xl lg:text-6xl">
          Page not found
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-[var(--text-muted)] sm:text-lg sm:leading-8">
          The address may be incorrect, or the page may have been moved. Check the URL or continue from one of the available sections below.
        </p>

        <div className="mx-auto mt-6 max-w-xl rounded-xl border border-[var(--border-soft)] bg-[var(--bg-soft)] px-4 py-3 text-left">
          <span className="block text-sm font-bold text-[var(--text-soft)]">Requested path</span>
          <code className="mt-1 block overflow-x-auto whitespace-nowrap text-sm font-semibold text-[var(--text-heading)]">{location.pathname}</code>
        </div>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
          <Link
            to="/"
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[image:var(--gradient-primary)] px-6 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(165,61,0,0.16)] transition hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none ${focusRingClass}`}
          >
            <House size={17} aria-hidden="true" /> Return to Home
          </Link>
          <Link
            to="/services"
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-6 py-3 text-sm font-extrabold text-[var(--text-heading)] transition hover:-translate-y-0.5 hover:border-[var(--accent-border)] motion-reduce:transform-none motion-reduce:transition-none ${focusRingClass}`}
          >
            <Compass size={17} aria-hidden="true" /> Explore services <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <p className="mt-8 text-sm leading-6 text-[var(--text-soft)]">
          If you reached this page from a link inside SoulToConnect, please report it through the{' '}
          <Link to="/contact" className={`rounded font-extrabold text-[var(--primary)] underline-offset-4 hover:underline ${focusRingClass}`}>
            contact page
          </Link>.
        </p>
      </section>
    </main>
  );
};

export default GenericPage;
