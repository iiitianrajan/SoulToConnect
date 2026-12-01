import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  BookOpen,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const emptyForm = { title: '', slug: '', excerpt: '', content: '', coverImage: '', status: 'draft' };

const adminRequest = async (path, options = {}) => {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${localStorage.getItem('token')}`,
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'The blog request failed');
  return data;
};

const formatDate = (value) => {
  if (!value) return 'Not published';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

export default function AdminBlog() {
  const [posts, setPosts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminRequest(`/api/blog/admin/all?page=${page}&limit=12`);
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      setPagination(data.pagination || { page, pages: 0, total: 0 });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { loadPosts(); }, [loadPosts]);

  const resetForm = () => {
    setEditingId('');
    setForm(emptyForm);
  };

  const editPost = (post) => {
    setEditingId(post._id);
    setForm({
      title: post.title || '',
      slug: post.slug || '',
      excerpt: post.excerpt || '',
      content: post.content || '',
      coverImage: post.coverImage || '',
      status: post.status || 'draft',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const savePost = async (event) => {
    event.preventDefault();
    if (form.title.trim().length < 3 || form.excerpt.trim().length < 10 || form.content.trim().length < 20) {
      toast.error('Add a title, a useful excerpt, and complete article content.');
      return;
    }

    setSaving(true);
    try {
      const path = editingId ? `/api/blog/admin/${editingId}` : '/api/blog';
      await adminRequest(path, {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify({
          ...form,
          title: form.title.trim(),
          slug: form.slug.trim(),
          excerpt: form.excerpt.trim(),
          content: form.content.trim(),
          coverImage: form.coverImage.trim(),
        }),
      });
      toast.success(editingId ? 'Blog post updated.' : 'Blog post created.');
      resetForm();
      if (page !== 1) setPage(1);
      else await loadPosts();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (post) => {
    const nextStatus = post.status === 'published' ? 'draft' : 'published';
    setBusyId(post._id);
    try {
      await adminRequest(`/api/blog/admin/${post._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(nextStatus === 'published' ? 'Article published.' : 'Article returned to draft.');
      await loadPosts();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusyId('');
    }
  };

  const deletePost = async (post) => {
    if (!window.confirm(`Delete “${post.title}”? This cannot be undone.`)) return;
    setBusyId(post._id);
    try {
      await adminRequest(`/api/blog/admin/${post._id}`, { method: 'DELETE' });
      toast.success('Blog post deleted.');
      if (posts.length === 1 && page > 1) setPage((value) => value - 1);
      else await loadPosts();
      if (editingId === post._id) resetForm();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusyId('');
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-soft)] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col justify-between gap-5 border-b border-[var(--border-soft)] pb-7 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--primary)]">Admin publishing</p>
            <h1 className="mt-2 text-4xl font-bold tracking-tight text-[var(--text-heading)]">Blog management</h1>
            <p className="mt-2 max-w-2xl text-base leading-7 text-[var(--text-muted)]">Create real database-backed articles, keep unfinished work in draft, and control what appears on the public Blog page.</p>
          </div>
          <Link to="/blog" target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-bold text-[var(--text-heading)] hover:border-[var(--accent-border)] hover:text-[var(--primary)]"><ExternalLink size={15} /> Open public Blog</Link>
        </header>

        <div className="grid items-start gap-7 xl:grid-cols-[430px_minmax(0,1fr)]">
          <form onSubmit={savePost} className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-sm)] xl:sticky xl:top-24 sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-heading)]">{editingId ? <Edit3 size={19} /> : <Plus size={19} />}{editingId ? 'Edit article' : 'New article'}</h2>
              {editingId && <button type="button" onClick={resetForm} className="grid size-9 place-items-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-soft)]" aria-label="Cancel editing"><X size={17} /></button>}
            </div>

            <div className="grid gap-4">
              <label className="grid gap-1.5 text-sm font-bold text-[var(--text-muted)]">Title
                <input required minLength={3} maxLength={180} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} placeholder="Article title" />
              </label>
              <label className="grid gap-1.5 text-sm font-bold text-[var(--text-muted)]">Slug <span className="font-normal text-[var(--text-soft)]">Optional; generated from the title</span>
                <input maxLength={180} value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} className={inputClass} placeholder="article-url-slug" />
              </label>
              <label className="grid gap-1.5 text-sm font-bold text-[var(--text-muted)]">Excerpt
                <textarea required minLength={10} maxLength={500} rows={3} value={form.excerpt} onChange={(event) => setForm({ ...form, excerpt: event.target.value })} className={`${inputClass} resize-y`} placeholder="A concise description shown in the article list." />
                <span className="text-right text-xs font-normal text-[var(--text-soft)]">{form.excerpt.length}/500</span>
              </label>
              <label className="grid gap-1.5 text-sm font-bold text-[var(--text-muted)]">Article content
                <textarea required minLength={20} maxLength={50000} rows={12} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} className={`${inputClass} resize-y font-mono text-sm leading-6`} placeholder={'Write the article here.\n\n## Section heading\n\n> Highlighted quote\n\n- List item'} />
                <span className="text-xs font-normal leading-5 text-[var(--text-soft)]">Separate paragraphs with a blank line. Use <code>##</code> for headings, <code>&gt;</code> for quotes, and <code>-</code> for lists.</span>
              </label>
              <label className="grid gap-1.5 text-sm font-bold text-[var(--text-muted)]">Cover image URL <span className="font-normal text-[var(--text-soft)]">Optional</span>
                <input type="url" maxLength={2048} value={form.coverImage} onChange={(event) => setForm({ ...form, coverImage: event.target.value })} className={inputClass} placeholder="https://..." />
              </label>
              {form.coverImage && <div className="h-36 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--accent-bg)]"><img src={form.coverImage} alt="Cover preview" className="h-full w-full object-cover" /></div>}
              <label className="grid gap-1.5 text-sm font-bold text-[var(--text-muted)]">Publication status
                <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className={inputClass}><option value="draft">Draft — private</option><option value="published">Published — public</option></select>
              </label>
              <button type="submit" disabled={saving} className="btn-primary mt-1 inline-flex items-center justify-center gap-2 py-3 disabled:cursor-wait disabled:opacity-60"><Save size={16} />{saving ? 'Saving…' : editingId ? 'Save changes' : 'Create article'}</button>
            </div>
          </form>

          <section>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div><h2 className="text-xl font-bold text-[var(--text-heading)]">Articles</h2><p className="mt-1 text-sm text-[var(--text-muted)]">{pagination.total} total article{pagination.total === 1 ? '' : 's'}</p></div>
              <button type="button" onClick={loadPosts} disabled={loading} className="inline-flex items-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-bold text-[var(--text-muted)] disabled:opacity-50"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh</button>
            </div>

            {loading && <div className="grid min-h-64 place-items-center rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)]"><Loader2 className="animate-spin text-[var(--primary)]" size={28} /></div>}
            {!loading && posts.length === 0 && <div className="rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--bg-elevated)] px-6 py-16 text-center"><BookOpen className="mx-auto text-[var(--primary)]" size={34} /><h3 className="mt-4 text-xl font-bold text-[var(--text-heading)]">No articles yet</h3><p className="mt-2 text-sm text-[var(--text-muted)]">Use the form to create the first database-backed article.</p></div>}

            {!loading && posts.length > 0 && <div className="grid gap-4">{posts.map((post) => {
              const isBusy = busyId === post._id;
              return <article key={post._id} className="grid gap-4 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-sm)] sm:grid-cols-[96px_minmax(0,1fr)_auto] sm:items-center">
                <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-xl bg-[var(--accent-bg)] text-[var(--primary)]">{post.coverImage ? <img src={post.coverImage} alt="" className="h-full w-full object-cover" /> : <BookOpen size={25} />}</div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${post.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{post.status}</span><span className="text-xs text-[var(--text-soft)]">{post.readTimeMinutes} min read</span></div>
                  <h3 className="mt-2 text-lg font-bold leading-snug text-[var(--text-heading)]">{post.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-[var(--text-muted)]">{post.excerpt}</p>
                  <p className="mt-2 text-xs text-[var(--text-soft)]">{post.status === 'published' ? `Published ${formatDate(post.publishedAt)}` : `Updated ${formatDate(post.updatedAt)}`}</p>
                </div>
                <div className="flex gap-2 sm:flex-col">
                  {post.status === 'published' && <Link to={`/blog/${post.slug}`} target="_blank" rel="noreferrer" className={iconButtonClass} title="View published article" aria-label={`View ${post.title}`}><ExternalLink size={16} /></Link>}
                  <button type="button" onClick={() => editPost(post)} disabled={isBusy} className={iconButtonClass} title="Edit article" aria-label={`Edit ${post.title}`}><Edit3 size={16} /></button>
                  <button type="button" onClick={() => toggleStatus(post)} disabled={isBusy} className={iconButtonClass} title={post.status === 'published' ? 'Return to draft' : 'Publish article'} aria-label={post.status === 'published' ? `Unpublish ${post.title}` : `Publish ${post.title}`}>{post.status === 'published' ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  <button type="button" onClick={() => deletePost(post)} disabled={isBusy} className={`${iconButtonClass} !text-red-600 hover:!border-red-200 hover:!bg-red-50`} title="Delete article" aria-label={`Delete ${post.title}`}>{isBusy ? <Loader2 className="animate-spin" size={16} /> : <Trash2 size={16} />}</button>
                </div>
              </article>;
            })}</div>}

            {!loading && pagination.pages > 1 && <nav className="mt-6 flex items-center justify-center gap-4" aria-label="Admin blog pagination"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className={pageButtonClass}>Previous</button><span className="text-sm text-[var(--text-muted)]">Page {pagination.page} of {pagination.pages}</span><button type="button" disabled={page >= pagination.pages} onClick={() => setPage((value) => value + 1)} className={pageButtonClass}>Next</button></nav>}
          </section>
        </div>
      </div>
    </main>
  );
}

const inputClass = 'w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-soft)] px-3.5 py-3 text-base font-normal text-[var(--text)] outline-none transition focus:border-[var(--accent-border)] focus:ring-4 focus:ring-[rgba(255,98,0,0.12)]';
const iconButtonClass = 'grid size-10 place-items-center rounded-xl border border-[var(--border-soft)] bg-[var(--bg-soft)] text-[var(--primary)] transition hover:border-[var(--accent-border)] hover:bg-[var(--accent-bg)] disabled:cursor-wait disabled:opacity-50';
const pageButtonClass = 'rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-bold text-[var(--text-heading)] disabled:cursor-not-allowed disabled:opacity-45';
