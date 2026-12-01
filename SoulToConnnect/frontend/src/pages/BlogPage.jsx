import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { ArrowRight, BookOpen, CalendarDays, Clock3, RefreshCw, Search, UserRound, X } from 'lucide-react';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const formatDate = (value) => {
  if (!value) return 'Publication date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Publication date unavailable';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date);
};

const PostImage = ({ post, featured = false }) => {
  const [failed, setFailed] = useState(false);
  if (!post.coverImage || failed) {
    return (
      <div className="grid h-full w-full place-items-center bg-[var(--accent-bg)] text-[var(--primary)]">
        <BookOpen size={featured ? 52 : 34} aria-hidden="true" />
      </div>
    );
  }
  return <img src={post.coverImage} alt="" onError={() => setFailed(true)} className="h-full w-full object-cover" />;
};

const PostMeta = ({ post, light = false }) => (
  <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-xs ${light ? 'text-white/75' : 'text-[var(--text-soft)]'}`}>
    <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} />{formatDate(post.publishedAt)}</span>
    <span className="inline-flex items-center gap-1.5"><Clock3 size={13} />{post.readTimeMinutes} min read</span>
    <span className="inline-flex items-center gap-1.5"><UserRound size={13} />{post.author?.name || 'SoulToConnect'}</span>
  </div>
);

const PostCard = ({ post, index }) => (
  <Motion.article
    initial={{ opacity: 0, y: 16 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ delay: Math.min(index * 0.04, 0.2) }}
    className="h-full"
  >
    <Link
      to={`/blog/${post.slug || post._id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] transition hover:-translate-y-1 hover:border-[var(--accent-border)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.2)] motion-reduce:transform-none motion-reduce:transition-none"
    >
      <div className="h-52 overflow-hidden"><PostImage post={post} /></div>
      <div className="flex flex-1 flex-col p-6">
        <PostMeta post={post} />
        <h2 className="mt-4 text-xl font-bold leading-snug text-[var(--text-heading)] transition-colors group-hover:text-[var(--primary)]">{post.title}</h2>
        <p className="mt-3 line-clamp-3 text-sm leading-6 text-[var(--text-muted)]">{post.excerpt}</p>
        <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[var(--primary)]">Read article <ArrowRight size={15} /></span>
      </div>
    </Link>
  </Motion.article>
);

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
        const response = await fetch(`${API_URL}/api/blog?${parameters}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to load articles');
        setPosts(Array.isArray(data.posts) ? data.posts : []);
        setPagination(data.pagination || { page, pages: 0, total: 0 });
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Unable to load articles');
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

  const featured = page === 1 ? posts[0] : null;
  const remainingPosts = featured ? posts.slice(1) : posts;

  return (
    <main className="min-h-screen bg-[var(--bg-soft)] py-12 sm:py-16">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="grid gap-7 border-b border-[var(--border-soft)] pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(320px,430px)] lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--primary)]">SoulToConnect Blog</p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight text-[var(--text-heading)] sm:text-5xl">Guidance from our platform</h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--text-muted)]">Published articles created and maintained by SoulToConnect administrators. No sample stories or generated author profiles are shown.</p>
          </div>
          <form onSubmit={submitSearch} className="flex items-center gap-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-2 focus-within:border-[var(--accent-border)]">
            <Search className="ml-2 shrink-0 text-[var(--primary)]" size={18} aria-hidden="true" />
            <label htmlFor="blog-search" className="sr-only">Search published articles</label>
            <input id="blog-search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search articles" className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base text-[var(--text)] outline-none" />
            {searchInput && <button type="button" onClick={clearSearch} className="grid size-9 place-items-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-soft)]" aria-label="Clear search"><X size={16} /></button>}
            <button type="submit" className="btn-primary px-5 py-2.5 text-sm">Search</button>
          </form>
        </header>

        {query && !loading && !error && (
          <div className="mt-7 flex items-center justify-between gap-4 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-3 text-sm text-[var(--text-muted)]">
            <span>{pagination.total} result{pagination.total === 1 ? '' : 's'} for “{query}”</span>
            <button type="button" onClick={clearSearch} className="font-bold text-[var(--primary)]">Show all</button>
          </div>
        )}

        {loading && <div className="grid min-h-80 place-items-center text-[var(--text-muted)]"><RefreshCw className="animate-spin text-[var(--primary)]" size={28} /><span className="sr-only">Loading articles</span></div>}

        {!loading && error && (
          <section className="mt-10 rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <h2 className="text-xl font-bold text-red-900">Articles could not be loaded</h2>
            <p className="mt-2 text-sm text-red-700">{error}</p>
            <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="btn-primary mt-5 inline-flex items-center gap-2"><RefreshCw size={15} /> Try again</button>
          </section>
        )}

        {!loading && !error && posts.length === 0 && (
          <section className="mt-10 rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--bg-elevated)] px-6 py-20 text-center">
            <BookOpen className="mx-auto text-[var(--primary)]" size={38} />
            <h2 className="mt-4 text-2xl font-bold text-[var(--text-heading)]">{query ? 'No matching articles' : 'No published articles yet'}</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[var(--text-muted)]">{query ? 'Try another search term or view all published posts.' : 'Articles will appear here after an administrator publishes them.'}</p>
            {query && <button type="button" onClick={clearSearch} className="btn-primary mt-5">View all articles</button>}
          </section>
        )}

        {!loading && !error && featured && (
          <Motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="mt-10 overflow-hidden rounded-3xl border border-[var(--border-soft)] bg-[#17120f]">
            <Link to={`/blog/${featured.slug || featured._id}`} className="group grid min-h-[430px] lg:grid-cols-[1.25fr_1fr] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.25)]">
              <div className="min-h-72 overflow-hidden"><PostImage post={featured} featured /></div>
              <div className="flex flex-col justify-center p-8 sm:p-10 lg:p-12">
                <span className="w-fit rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-orange-200">Latest article</span>
                <h2 className="mt-5 text-3xl font-bold leading-tight text-white sm:text-4xl">{featured.title}</h2>
                <p className="mt-4 line-clamp-4 text-sm leading-7 text-white/70">{featured.excerpt}</p>
                <div className="mt-6"><PostMeta post={featured} light /></div>
                <span className="mt-8 inline-flex items-center gap-2 font-bold text-orange-300 transition-transform group-hover:translate-x-1 motion-reduce:transform-none">Read article <ArrowRight size={17} /></span>
              </div>
            </Link>
          </Motion.section>
        )}

        {!loading && !error && remainingPosts.length > 0 && (
          <section className="mt-12">
            <div className="mb-6 flex items-center gap-3"><BookOpen size={20} className="text-[var(--primary)]" /><h2 className="text-2xl font-bold text-[var(--text-heading)]">{page === 1 ? 'More articles' : 'Published articles'}</h2></div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{remainingPosts.map((post, index) => <PostCard key={post._id} post={post} index={index} />)}</div>
          </section>
        )}

        {!loading && !error && pagination.pages > 1 && (
          <nav className="mt-12 flex items-center justify-center gap-4" aria-label="Blog pagination">
            <button type="button" disabled={page <= 1} onClick={() => { setPage((value) => Math.max(1, value - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-bold text-[var(--text-heading)] disabled:cursor-not-allowed disabled:opacity-45">Previous</button>
            <span className="text-sm text-[var(--text-muted)]">Page {pagination.page} of {pagination.pages}</span>
            <button type="button" disabled={page >= pagination.pages} onClick={() => { setPage((value) => Math.min(pagination.pages, value + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-bold text-[var(--text-heading)] disabled:cursor-not-allowed disabled:opacity-45">Next</button>
          </nav>
        )}
      </div>
    </main>
  );
}
