import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { BookOpenCheck, Edit3, Plus, Power, RefreshCw, Save, X } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL;
const emptyForm = { name: '', category: 'pooja', description: '', image: '' };

const AdminServices = () => {
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('token')}`,
  });

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/services/admin/all`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to load services');
      setServices(data.services || []);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadServices(); }, [loadServices]);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const submitService = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.description.trim()) {
      toast.error('Name and description are required.');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(
        editingId ? `${API_URL}/api/services/${editingId}` : `${API_URL}/api/services`,
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: authHeaders(),
          body: JSON.stringify(form),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to save service');
      toast.success(editingId ? 'Service updated.' : 'Service created.');
      resetForm();
      await loadServices();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (service) => {
    try {
      const response = await fetch(`${API_URL}/api/services/${service._id}/status`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ isActive: !service.isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to change status');
      toast.success(`Service ${service.isActive ? 'deactivated' : 'activated'}.`);
      await loadServices();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const editService = (service) => {
    setEditingId(service._id);
    setForm({
      name: service.name || '',
      category: service.category || 'pooja',
      description: service.description || '',
      image: service.image || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '42px 18px 80px' }}>
      <div style={{ maxWidth: 1160, margin: '0 auto' }}>
        <header style={{ marginBottom: 28 }}>
          <span style={{ color: 'var(--primary)', fontWeight: 800, fontSize: 12, textTransform: 'uppercase', letterSpacing: '.12em' }}>Admin catalog</span>
          <h1 style={{ color: 'var(--text-heading)', fontSize: 'clamp(2rem,5vw,3.2rem)', fontWeight: 850, letterSpacing: '-.04em', marginTop: 8 }}>Services</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>Define the services verified providers can offer.</p>
        </header>

        <div className="admin-services-layout" style={{ display: 'grid', gridTemplateColumns: '360px minmax(0,1fr)', gap: 20, alignItems: 'start' }}>
          <form onSubmit={submitService} className="card" style={{ padding: 22, position: 'sticky', top: 88 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h2 style={{ color: 'var(--text-heading)', fontWeight: 800, display: 'flex', gap: 8, alignItems: 'center' }}>
                {editingId ? <Edit3 size={17} /> : <Plus size={17} />}
                {editingId ? 'Edit service' : 'New service'}
              </h2>
              {editingId && <button type="button" onClick={resetForm} style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={17} /></button>}
            </div>

            <div style={{ display: 'grid', gap: 14 }}>
              <label style={{ display: 'grid', gap: 6, fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>
                Service name
                <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Griha Pravesh Puja" style={inputStyle} />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>
                Category
                <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} style={inputStyle}>
                  <option value="pooja">Pooja</option>
                  <option value="astrology">Astrology</option>
                </select>
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>
                Description
                <textarea rows={5} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What this service provides..." style={{ ...inputStyle, resize: 'vertical' }} />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>
                Image URL
                <input value={form.image} onChange={(event) => setForm({ ...form, image: event.target.value })} placeholder="https://..." style={inputStyle} />
              </label>
              <button disabled={saving} className="btn-primary" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 11, cursor: saving ? 'wait' : 'pointer', opacity: saving ? .7 : 1 }}>
                <Save size={15} /> {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create service'}
              </button>
            </div>
          </form>

          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <strong style={{ color: 'var(--text-heading)' }}>{services.length} catalog entries</strong>
              <button onClick={loadServices} style={refreshStyle}><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh</button>
            </div>
            <div style={{ display: 'grid', gap: 12 }}>
              {services.map((service) => (
                <article key={service._id} className="card" style={{ padding: 18, display: 'grid', gridTemplateColumns: '64px minmax(0,1fr) auto', gap: 14, alignItems: 'center', opacity: service.isActive ? 1 : .65 }}>
                  <div style={{ width: 62, height: 62, borderRadius: 14, overflow: 'hidden', background: 'var(--accent-bg)', display: 'grid', placeItems: 'center' }}>
                    {service.image ? <img src={service.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <BookOpenCheck size={24} color="var(--primary)" />}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <h3 style={{ color: 'var(--text-heading)', fontWeight: 800 }}>{service.name}</h3>
                      <span style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', color: service.isActive ? '#15803d' : '#b91c1c' }}>{service.isActive ? 'Active' : 'Inactive'}</span>
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{service.description}</p>
                  </div>
                  <div style={{ display: 'flex', gap: 7 }}>
                    <button onClick={() => editService(service)} title="Edit" style={iconButton}><Edit3 size={15} /></button>
                    <button onClick={() => toggleStatus(service)} title={service.isActive ? 'Deactivate' : 'Activate'} style={{ ...iconButton, color: service.isActive ? '#b91c1c' : '#15803d' }}><Power size={15} /></button>
                  </div>
                </article>
              ))}
              {!loading && services.length === 0 && <div className="card" style={{ padding: 50, textAlign: 'center', color: 'var(--text-muted)' }}>No services yet.</div>}
            </div>
          </section>
        </div>
      </div>
      <style>{`@media(max-width:800px){.admin-services-layout{grid-template-columns:1fr!important}.admin-services-layout form{position:static!important}}`}</style>
    </div>
  );
};

const inputStyle = { width: '100%', border: '1px solid var(--border-soft)', background: 'var(--bg-soft)', color: 'var(--text)', borderRadius: 11, padding: '10px 12px', outline: 0, font: 'inherit' };
const iconButton = { width: 36, height: 36, borderRadius: 10, border: '1px solid var(--border-soft)', background: 'var(--bg-soft)', color: 'var(--primary)', cursor: 'pointer', display: 'grid', placeItems: 'center' };
const refreshStyle = { display: 'flex', alignItems: 'center', gap: 6, border: '1px solid var(--border-soft)', background: 'var(--bg-elevated)', color: 'var(--text-muted)', borderRadius: 999, padding: '8px 12px', cursor: 'pointer', fontWeight: 700 };

export default AdminServices;
