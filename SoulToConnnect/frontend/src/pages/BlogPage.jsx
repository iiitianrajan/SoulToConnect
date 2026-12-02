import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock3,
  RefreshCw,
  Search,
  UserRound,
  X,
} from 'lucide-react';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2';

const formatDate = (value) => {
  if (!value) return 'Publication date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Publication date unavailable';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date);
};

const articlePath = (post) => `/blog/${post.slug || post._id}`;

function PostImage({ post, className = '' }) {
  const [failed, setFailed] = useState(false);

  if (!post.coverImage || failed) {
    return (
      <div className={`grid place-items-center bg-[var(--bg-soft)] text-[var(--primary)] ${className}`}>
        <BookOpen size={38} strokeWidth={1.6} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={post.coverImage}
      alt={post.title}
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

function PostMeta({ post, compact = false }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-[var(--text-muted)] ${compact ? 'text-xs' : 'text-sm'}`}>
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays size={14} aria-hidden="true" />
        {formatDate(post.publishedAt)}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Clock3 size={14} aria-hidden="true" />
        {post.readTimeMinutes} min read
      </span>
      <span className="inline-flex items-center gap-1.5">
        <UserRound size={14} aria-hidden="true" />
        {post.author?.name || 'SoulToConnect'}
      </span>
    </div>
  );
}

function PostCard({ post }) {
  return (
    <article className="h-full">
      <Link
        to={articlePath(post)}
        className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] transition-colors duration-150 hover:border-[var(--accent-border)] motion-reduce:transition-none ${focusClass}`}
      >
        <div className="h-52 overflow-hidden border-b border-[var(--border-soft)]">
          <PostImage post={post} className="h-full w-full" />
        </div>
        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <PostMeta post={post} compact />
          <h2 className="mt-4 text-xl font-bold leading-snug text-[var(--text-heading)] transition-colors duration-150 group-hover:text-[var(--primary)] motion-reduce:transition-none">
            {post.title}
          </h2>
          <p className="mt-3 line-clamp-3 text-sm leading-6 text-[var(--text-muted)]">{post.excerpt}</p>
          <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[var(--primary)]">
            Read article <ArrowRight size={15} aria-hidden="true" />
          </span>
        </div>
      </Link>
    </article>
  );
}

export default function BlogPage() {
  const [posts, setPosts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const loadPosts = async () => {
      setLoading(true);
      setError('');

      try {
        const parameters = new URLSearchParams({ page: String(page), limit: '10' });
        if (query) parameters.set('q', query);

        const response = await fetch(`${API_URL}/api/blog?${parameters}`, {
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Unable to load articles');

        setPosts(Array.isArray(data.posts) ? data.posts : []);
        setPagination(data.pagination || { page, pages: 0, total: 0 });
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(requestError.message || 'Unable to load articles');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadPosts();
    return () => controller.abort();
  }, [page, query, reloadKey]);

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery(searchInput.trim());
  };

  const clearSearch = () => {
    setSearchInput('');
    setQuery('');
    setPage(1);
  };

  const changePage = (nextPage) => {
    setPage(nextPage);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const featured = page === 1 && !query ? posts[0] : null;
  const remainingPosts = featured ? posts.slice(1) : posts;

  return (
    <main className="min-h-screen bg-[var(--bg)]">
      <header className="border-b border-[var(--border-soft)] bg-[var(--bg-elevated)]">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-end lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--primary)]">SoulToConnect journal</p>
            <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-[var(--text-heading)] sm:text-5xl">
              Practical guidance for meaningful spiritual services
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--text-muted)]">
              Read platform-published articles about pujas, astrology services, preparation and responsible booking.
            </p>
          </div>

          <form onSubmit={submitSearch} role="search" className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-2">
            <div className="flex items-center gap-2">
              <Search className="ml-2 shrink-0 text-[var(--text-muted)]" size={18} aria-hidden="true" />
              <label htmlFor="blog-search" className="sr-only">Search published articles</label>
              <input
                id="blog-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search articles"
                className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-soft)]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className={`grid size-9 shrink-0 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] ${focusClass}`}
                  aria-label="Clear search"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                className={`min-h-10 shrink-0 rounded-xl bg-[var(--primary)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--primary-dark)] motion-reduce:transition-none ${focusClass}`}
              >
                Search
              </button>
            </div>
          </form>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        {query && !loading && !error && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-soft)] pb-5 text-sm text-[var(--text-muted)]">
            <span>{pagination.total} result{pagination.total === 1 ? '' : 's'} for “{query}”</span>
            <button type="button" onClick={clearSearch} className={`font-bold text-[var(--primary)] hover:underline ${focusClass}`}>
              Clear search
            </button>
          </div>
        )}

        {loading && (
          <div className="grid min-h-80 place-items-center text-[var(--text-muted)]" role="status">
            <div className="text-center">
              <RefreshCw className="mx-auto animate-spin text-[var(--primary)] motion-reduce:animate-none" size={26} aria-hidden="true" />
              <p className="mt-3 text-sm">Loading articles...</p>
            </div>
          </div>
        )}

        {!loading && error && (
          <section className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-8 text-center">
            <h2 className="text-xl font-bold text-[var(--danger)]">Articles could not be loaded</h2>
            <p className="mt-2 text-sm text-[var(--danger)]">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className={`mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-bold text-white ${focusClass}`}
            >
              <RefreshCw size={15} aria-hidden="true" /> Try again
            </button>
          </section>
        )}

        {!loading && !error && posts.length === 0 && (
          <section className="rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--bg-elevated)] px-6 py-16 text-center sm:py-20">
            <BookOpen className="mx-auto text-[var(--primary)]" size={36} strokeWidth={1.6} aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-bold text-[var(--text-heading)]">
              {query ? 'No matching articles' : 'No published articles yet'}
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[var(--text-muted)]">
              {query
                ? 'Try a different search term or return to all published articles.'
                : 'Published articles will appear here when they are available.'}
            </p>
            {query && (
              <button type="button" onClick={clearSearch} className={`mt-5 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-bold text-white ${focusClass}`}>
                View all articles
              </button>
            )}
          </section>
        )}

        {!loading && !error && featured && (
          <section aria-labelledby="latest-article-heading">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">Featured reading</p>
                <h2 id="latest-article-heading" className="mt-1 text-2xl font-bold text-[var(--text-heading)]">Latest article</h2>
              </div>
              <p className="hidden text-sm text-[var(--text-muted)] sm:block">{pagination.total} published article{pagination.total === 1 ? '' : 's'}</p>
            </div>

            <Link
              to={articlePath(featured)}
              className={`group grid overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] transition-colors hover:border-[var(--accent-border)] lg:grid-cols-[1.15fr_0.85fr] motion-reduce:transition-none ${focusClass}`}
            >
              <div className="h-72 overflow-hidden border-b border-[var(--border-soft)] lg:h-full lg:min-h-[390px] lg:border-b-0 lg:border-r">
                <PostImage post={featured} className="h-full w-full" />
              </div>
              <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
                <PostMeta post={featured} compact />
                <h3 className="mt-5 text-3xl font-bold leading-tight text-[var(--text-heading)] transition-colors group-hover:text-[var(--primary)] sm:text-4xl motion-reduce:transition-none">
                  {featured.title}
                </h3>
                <p className="mt-4 line-clamp-4 text-base leading-7 text-[var(--text-muted)]">{featured.excerpt}</p>
                <span className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-[var(--primary)]">
                  Read full article <ArrowRight size={16} aria-hidden="true" />
                </span>
              </div>
            </Link>
          </section>
        )}

        {!loading && !error && remainingPosts.length > 0 && (
          <section className={featured ? 'mt-14' : ''} aria-labelledby="articles-heading">
            <div className="mb-6 border-b border-[var(--border-soft)] pb-4">
              <h2 id="articles-heading" className="text-2xl font-bold text-[var(--text-heading)]">
                {featured ? 'More articles' : 'Published articles'}
              </h2>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {remainingPosts.map((post) => <PostCard key={post._id} post={post} />)}
            </div>
          </section>
        )}

        {!loading && !error && pagination.pages > 1 && (
          <nav className="mt-12 flex flex-wrap items-center justify-center gap-4 border-t border-[var(--border-soft)] pt-8" aria-label="Blog pagination">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => changePage(Math.max(1, page - 1))}
              className={`min-h-11 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 text-sm font-bold text-[var(--text-heading)] hover:border-[var(--accent-border)] disabled:cursor-not-allowed disabled:opacity-40 ${focusClass}`}
            >
              Previous
            </button>
            <span className="text-sm text-[var(--text-muted)]">Page {pagination.page} of {pagination.pages}</span>
            <button
              type="button"
              disabled={page >= pagination.pages}
              onClick={() => changePage(Math.min(pagination.pages, page + 1))}
              className={`min-h-11 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 text-sm font-bold text-[var(--text-heading)] hover:border-[var(--accent-border)] disabled:cursor-not-allowed disabled:opacity-40 ${focusClass}`}
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </main>
  );
}
