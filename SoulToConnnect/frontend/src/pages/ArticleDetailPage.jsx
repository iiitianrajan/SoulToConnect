import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Clock3,
  RefreshCw,
  UserRound,
} from 'lucide-react';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2';

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Publication date unavailable'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'long' }).format(date);
};

function ArticleContent({ content }) {
  const blocks = String(content || '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    if (block.startsWith('## ')) {
      return (
        <h2 key={index} className="mb-4 mt-12 text-2xl font-bold leading-tight tracking-tight text-[var(--text-heading)] sm:text-3xl">
          {block.slice(3).trim()}
        </h2>
      );
    }

    if (block.startsWith('> ')) {
      return (
        <blockquote key={index} className="my-8 border-l-4 border-[var(--primary)] bg-[var(--accent-bg)] px-5 py-4 text-lg font-medium leading-8 text-[var(--text-heading)] sm:px-6">
          {block.slice(2).trim()}
        </blockquote>
      );
    }

    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    if (lines.length && lines.every((line) => line.startsWith('- '))) {
      return (
        <ul key={index} className="my-7 list-disc space-y-3 pl-6 text-base leading-8 text-[var(--text)] marker:text-[var(--primary)]">
          {lines.map((line, lineIndex) => <li key={lineIndex}>{line.slice(2).trim()}</li>)}
        </ul>
      );
    }

    return (
      <p key={index} className="my-6 whitespace-pre-line text-base leading-8 text-[var(--text)] sm:text-[1.0625rem]">
        {block}
      </p>
    );
  });
}

export default function ArticleDetailPage() {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imageFailed, setImageFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const loadPost = async () => {
      setLoading(true);
      setError('');
      setPost(null);
      setImageFailed(false);

      try {
        const response = await fetch(`${API_URL}/api/blog/${encodeURIComponent(id)}`, {
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Unable to load this article');
        setPost(data.post);
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(requestError.message || 'Unable to load this article');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadPost();
    return () => controller.abort();
  }, [id, reloadKey]);

  useEffect(() => {
    if (!post?.title) return undefined;
    const previousTitle = document.title;
    document.title = `${post.title} | SoulToConnect`;
    return () => { document.title = previousTitle; };
  }, [post]);

  if (loading) {
    return (
      <main className="grid min-h-[70vh] place-items-center bg-[var(--bg)] text-[var(--text-muted)]" role="status">
        <div className="text-center">
          <RefreshCw className="mx-auto animate-spin text-[var(--primary)] motion-reduce:animate-none" size={28} aria-hidden="true" />
          <p className="mt-3 text-sm">Loading article...</p>
        </div>
      </main>
    );
  }

  if (error || !post) {
    return (
      <main className="grid min-h-[70vh] place-items-center bg-[var(--bg)] px-4">
        <section className="w-full max-w-xl rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center sm:p-10">
          <BookOpen className="mx-auto text-[var(--primary)]" size={36} strokeWidth={1.6} aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-bold text-[var(--text-heading)]">Article unavailable</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{error || 'This article is not published.'}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/blog" className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 text-sm font-bold text-white ${focusClass}`}>
              <ArrowLeft size={15} aria-hidden="true" /> Back to blog
            </Link>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className={`min-h-11 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 text-sm font-bold text-[var(--text-heading)] ${focusClass}`}
            >
              Retry
            </button>
          </div>
        </section>
      </main>
    );
  }

  const authorName = post.author?.name || 'SoulToConnect editorial team';

  return (
    <main className="min-h-screen bg-[var(--bg-elevated)]">
      <header className="border-b border-[var(--border-soft)] bg-[var(--bg)]">
        <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <Link
            to="/blog"
            className={`inline-flex items-center gap-2 text-sm font-bold text-[var(--primary)] hover:underline ${focusClass}`}
          >
            <ArrowLeft size={15} aria-hidden="true" /> Browse all articles
          </Link>

          <p className="mt-8 text-xs font-bold uppercase tracking-[0.16em] text-[var(--primary)]">SoulToConnect journal</p>
          <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight text-[var(--text-heading)] sm:text-5xl lg:text-[3.5rem]">
            {post.title}
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-[var(--text-muted)] sm:text-xl">{post.excerpt}</p>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-[var(--border-soft)] pt-5 text-sm text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-2"><UserRound size={15} aria-hidden="true" />{authorName}</span>
            <span className="inline-flex items-center gap-2"><CalendarDays size={15} aria-hidden="true" />{formatDate(post.publishedAt)}</span>
            <span className="inline-flex items-center gap-2"><Clock3 size={15} aria-hidden="true" />{post.readTimeMinutes} min read</span>
          </div>
        </div>
      </header>

      {post.coverImage && !imageFailed && (
        <figure className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10 lg:px-8">
          <div className="h-[clamp(260px,45vw,560px)] overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)]">
            <img
              src={post.coverImage}
              alt={post.title}
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover"
            />
          </div>
        </figure>
      )}

      <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <ArticleContent content={post.content} />

        <footer className="mt-12 border-t border-[var(--border-soft)] pt-7">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--text-soft)]">Published by</p>
              <p className="mt-1 font-bold text-[var(--text-heading)]">{authorName}</p>
            </div>
            <Link
              to="/blog"
              className={`inline-flex min-h-11 w-fit items-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg)] px-5 text-sm font-bold text-[var(--text-heading)] hover:border-[var(--accent-border)] hover:text-[var(--primary)] ${focusClass}`}
            >
              <ArrowLeft size={15} aria-hidden="true" /> Back to all articles
            </Link>
          </div>
        </footer>
      </article>
    </main>
  );
}
