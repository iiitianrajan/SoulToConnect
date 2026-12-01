import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { ArrowLeft, BookOpen, CalendarDays, Clock3, RefreshCw, UserRound } from 'lucide-react';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Publication date unavailable'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'long' }).format(date);
};

const ArticleContent = ({ content }) => {
  const blocks = String(content || '').split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  return blocks.map((block, index) => {
    if (block.startsWith('## ')) {
      return <h2 key={index} className="mt-10 text-2xl font-bold tracking-tight text-[var(--text-heading)]">{block.slice(3).trim()}</h2>;
    }
    if (block.startsWith('> ')) {
      return <blockquote key={index} className="my-8 border-l-4 border-[var(--primary)] bg-[var(--accent-bg)] px-6 py-5 text-lg font-semibold italic leading-8 text-[var(--text-heading)]">{block.slice(2).trim()}</blockquote>;
    }
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    if (lines.length && lines.every((line) => line.startsWith('- '))) {
      return <ul key={index} className="my-6 list-disc space-y-3 pl-6 text-base leading-7 text-[var(--text-muted)]">{lines.map((line, lineIndex) => <li key={lineIndex}>{line.slice(2).trim()}</li>)}</ul>;
    }
    return <p key={index} className="my-6 whitespace-pre-line text-base leading-8 text-[var(--text-muted)]">{block}</p>;
  });
};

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
        const response = await fetch(`${API_URL}/api/blog/${encodeURIComponent(id)}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to load this article');
        setPost(data.post);
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Unable to load this article');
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
    return <main className="grid min-h-[70vh] place-items-center bg-[var(--bg-soft)] text-[var(--text-muted)]"><div className="text-center"><RefreshCw className="mx-auto animate-spin text-[var(--primary)]" size={30} /><p className="mt-3">Loading article…</p></div></main>;
  }

  if (error || !post) {
    return <main className="grid min-h-[70vh] place-items-center bg-[var(--bg-soft)] px-4"><section className="w-full max-w-xl rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-10 text-center"><BookOpen className="mx-auto text-[var(--primary)]" size={38} /><h1 className="mt-4 text-2xl font-bold text-[var(--text-heading)]">Article unavailable</h1><p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{error || 'This article is not published.'}</p><div className="mt-6 flex justify-center gap-3"><Link to="/blog" className="btn-primary inline-flex items-center gap-2"><ArrowLeft size={15} /> Back to Blog</Link><button type="button" onClick={() => setReloadKey((value) => value + 1)} className="rounded-full border border-[var(--border-soft)] px-5 py-2.5 text-sm font-bold text-[var(--text-heading)]">Retry</button></div></section></main>;
  }

  return (
    <main className="min-h-screen bg-[var(--bg-soft)] pb-16">
      {post.coverImage && !imageFailed && (
        <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-[clamp(280px,44vw,560px)] w-full overflow-hidden bg-[var(--accent-bg)]">
          <img src={post.coverImage} alt="" onError={() => setImageFailed(true)} className="h-full w-full object-cover" />
        </Motion.div>
      )}
      <article className={`mx-auto w-full max-w-4xl px-4 sm:px-6 ${post.coverImage && !imageFailed ? '-mt-16 relative z-10' : 'pt-12'}`}>
        <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 shadow-[var(--shadow-sm)] sm:p-10 lg:p-12">
          <Link to="/blog" className="inline-flex items-center gap-2 text-sm font-bold text-[var(--primary)] hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.2)]"><ArrowLeft size={15} /> Back to Blog</Link>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-[var(--primary)]">SoulToConnect Blog</p>
          <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight text-[var(--text-heading)] sm:text-5xl">{post.title}</h1>
          <p className="mt-5 text-lg leading-8 text-[var(--text-muted)]">{post.excerpt}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--border-soft)] pb-7 text-sm text-[var(--text-soft)]">
            <span className="inline-flex items-center gap-2"><UserRound size={15} />{post.author?.name || 'SoulToConnect'}</span>
            <span className="inline-flex items-center gap-2"><CalendarDays size={15} />{formatDate(post.publishedAt)}</span>
            <span className="inline-flex items-center gap-2"><Clock3 size={15} />{post.readTimeMinutes} min read</span>
          </div>
          <div className="mt-8"><ArticleContent content={post.content} /></div>
        </div>
      </article>
    </main>
  );
}
