import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { CalendarClock, Clock3, Globe2, MessageCircle, Power, RefreshCw, Save, Trash2, Video } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL;
const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const defaultCurrency = String(import.meta.env.VITE_DEFAULT_CURRENCY || 'INR').toUpperCase();
const formatMoney = (amountMinor, currency) => new Intl.NumberFormat(
  navigator.language || 'en-IN',
  { style: 'currency', currency: currency || defaultCurrency },
).format(Number(amountMinor || 0) / 100);
const authHeaders = (json = false) => ({
  ...(json && { 'Content-Type': 'application/json' }),
  Authorization: `Bearer ${localStorage.getItem('token')}`,
});

const ProviderWorkspace = () => {
  const [services, setServices] = useState([]);
  const [offerings, setOfferings] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingOffering, setSavingOffering] = useState(false);
  const [savingSlot, setSavingSlot] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [offerForm, setOfferForm] = useState({ serviceId: '', price: '', currency: defaultCurrency, durationMinutes: '60', deliveryModes: ['online'] });
  const [slotForm, setSlotForm] = useState({ startAt: '', endAt: '', timezone: detectedTimezone, deliveryModes: ['online'] });
  const [contactForm, setContactForm] = useState({ whatsappNumber: '', whatsappEnabled: false });

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [catalogResponse, offeringsResponse, availabilityResponse, providerResponse] = await Promise.all([
        fetch(`${API_URL}/api/services`),
        fetch(`${API_URL}/api/providers/me/services`, { headers: authHeaders() }),
        fetch(`${API_URL}/api/providers/me/availability`, { headers: authHeaders() }),
        fetch(`${API_URL}/api/providers/me`, { headers: authHeaders() }),
      ]);
      const [catalogData, offeringsData, availabilityData, providerData] = await Promise.all([
        catalogResponse.json(), offeringsResponse.json(), availabilityResponse.json(), providerResponse.json(),
      ]);

      if (!catalogResponse.ok) throw new Error(catalogData.message || 'Unable to load catalog');
      if (!offeringsResponse.ok) throw new Error(offeringsData.message || 'Unable to load offerings');
      if (!availabilityResponse.ok) throw new Error(availabilityData.message || 'Unable to load availability');
      if (!providerResponse.ok) throw new Error(providerData.message || 'Unable to load provider profile');

      setServices(catalogData.services || []);
      setOfferings(offeringsData.offerings || []);
      setAvailability(availabilityData.availability || []);
      setContactForm({
        whatsappNumber: providerData.provider?.publicContact?.whatsappNumber
          || providerData.provider?.userId?.phone
          || '',
        whatsappEnabled: Boolean(providerData.provider?.publicContact?.whatsappEnabled),
      });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadWorkspace(); }, [loadWorkspace]);

  const offeredServiceIds = useMemo(
    () => new Set(offerings.map((offering) => offering.serviceId?._id || offering.serviceId)),
    [offerings],
  );

  const toggleMode = (formSetter, form, mode) => {
    const modes = form.deliveryModes.includes(mode)
      ? form.deliveryModes.filter((item) => item !== mode)
      : [...form.deliveryModes, mode];
    formSetter({ ...form, deliveryModes: modes });
  };

  const saveOffering = async (event) => {
    event.preventDefault();
    const price = Number(offerForm.price);
    if (!offerForm.serviceId || !Number.isFinite(price) || price < 0 || offerForm.deliveryModes.length === 0) {
      toast.error('Select a service, valid price, and at least one delivery mode.');
      return;
    }

    setSavingOffering(true);
    try {
      const response = await fetch(`${API_URL}/api/providers/me/services/${offerForm.serviceId}`, {
        method: 'PUT',
        headers: authHeaders(true),
        body: JSON.stringify({
          priceMinor: Math.round(price * 100),
          durationMinutes: Number(offerForm.durationMinutes),
          deliveryModes: offerForm.deliveryModes,
          currency: offerForm.currency,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to save offering');
      toast.success('Service offering saved.');
      setOfferForm({ serviceId: '', price: '', currency: defaultCurrency, durationMinutes: '60', deliveryModes: ['online'] });
      await loadWorkspace();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingOffering(false);
    }
  };

  const toggleOffering = async (offering) => {
    const serviceId = offering.serviceId?._id || offering.serviceId;
    try {
      const response = await fetch(`${API_URL}/api/providers/me/services/${serviceId}/status`, {
        method: 'PATCH',
        headers: authHeaders(true),
        body: JSON.stringify({ isActive: !offering.isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to update offering');
      toast.success(`Offering ${offering.isActive ? 'paused' : 'activated'}.`);
      await loadWorkspace();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const addAvailability = async (event) => {
    event.preventDefault();
    if (!slotForm.startAt || !slotForm.endAt || slotForm.deliveryModes.length === 0) {
      toast.error('Start, end, and at least one delivery mode are required.');
      return;
    }

    setSavingSlot(true);
    try {
      const response = await fetch(`${API_URL}/api/providers/me/availability`, {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          startAt: new Date(slotForm.startAt).toISOString(),
          endAt: new Date(slotForm.endAt).toISOString(),
          timezone: slotForm.timezone,
          deliveryModes: slotForm.deliveryModes,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to add availability');
      toast.success('Availability added.');
      setSlotForm({ startAt: '', endAt: '', timezone: detectedTimezone, deliveryModes: ['online'] });
      await loadWorkspace();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingSlot(false);
    }
  };

  const removeAvailability = async (slotId) => {
    try {
      const response = await fetch(`${API_URL}/api/providers/me/availability/${slotId}`, {
        method: 'DELETE', headers: authHeaders(),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to remove slot');
      toast.success('Availability removed.');
      setAvailability((current) => current.filter((slot) => slot._id !== slotId));
    } catch (error) {
      toast.error(error.message);
    }
  };

  const savePublicContact = async (event) => {
    event.preventDefault();
    const whatsappNumber = contactForm.whatsappNumber.trim();
    if (contactForm.whatsappEnabled && !/^\+[1-9]\d{7,14}$/.test(whatsappNumber)) {
      toast.error('Enter the WhatsApp number with country code, for example +919876543210.');
      return;
    }

    setSavingContact(true);
    try {
      const response = await fetch(`${API_URL}/api/providers/me/contact`, {
        method: 'PATCH',
        headers: authHeaders(true),
        body: JSON.stringify({
          whatsappEnabled: contactForm.whatsappEnabled,
          whatsappNumber,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to update WhatsApp contact');
      setContactForm({
        whatsappNumber: data.publicContact?.whatsappNumber || whatsappNumber,
        whatsappEnabled: Boolean(data.publicContact?.whatsappEnabled),
      });
      toast.success(data.message || 'WhatsApp contact updated.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingContact(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '42px 18px 80px' }}>
      <div style={{ maxWidth: 1160, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginBottom: 28 }}>
          <div>
            <span style={{ color: 'var(--primary)', fontWeight: 800, fontSize: 12, textTransform: 'uppercase', letterSpacing: '.12em' }}>Provider workspace</span>
            <h1 style={{ color: 'var(--text-heading)', fontSize: 'clamp(2rem,5vw,3.2rem)', fontWeight: 850, letterSpacing: '-.04em', marginTop: 8 }}>Services & availability</h1>
            <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>Publish offerings and define when seekers can book you.</p>
          </div>
          <button onClick={loadWorkspace} style={secondaryButton}><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh</button>
        </header>

        <form onSubmit={savePublicContact} className="card" style={{ padding: 22, marginBottom: 20 }}>
          <h2 style={sectionTitle}><MessageCircle size={18} /> Public WhatsApp contact</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.65, marginTop: 8 }}>
            Optional. When enabled, this number appears on your public service cards so customers can open a WhatsApp chat and use WhatsApp calling. It does not bypass SoulToConnect booking or payment.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 12, alignItems: 'end', marginTop: 16 }} className="provider-contact-fields">
            <label style={labelStyle}>WhatsApp number with country code
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+919876543210"
                value={contactForm.whatsappNumber}
                onChange={(event) => setContactForm((current) => ({ ...current, whatsappNumber: event.target.value }))}
                style={inputStyle}
              />
            </label>
            <button disabled={savingContact} className="btn-primary" style={{ ...primaryButton, minHeight: 43, paddingInline: 18 }}>
              <Save size={15} /> {savingContact ? 'Saving...' : 'Save contact'}
            </button>
          </div>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.5, marginTop: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={contactForm.whatsappEnabled}
              onChange={(event) => setContactForm((current) => ({ ...current, whatsappEnabled: event.target.checked }))}
              style={{ marginTop: 3, accentColor: 'var(--primary)' }}
            />
            I agree to make this WhatsApp number visible to visitors on my service offerings.
          </label>
        </form>

        <div className="provider-workspace-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
          <section style={{ display: 'grid', gap: 16 }}>
            <form onSubmit={saveOffering} className="card" style={{ padding: 22 }}>
              <h2 style={sectionTitle}><Globe2 size={18} /> Add service offering</h2>
              <div style={{ display: 'grid', gap: 13, marginTop: 18 }}>
                <label style={labelStyle}>Catalog service
                  <select value={offerForm.serviceId} onChange={(event) => setOfferForm({ ...offerForm, serviceId: event.target.value })} style={inputStyle}>
                    <option value="">Select service</option>
                    {services.map((service) => <option key={service._id} value={service._id}>{service.name}{offeredServiceIds.has(service._id) ? ' (configured)' : ''}</option>)}
                  </select>
                </label>
                <div className="offering-fields" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  <label style={labelStyle}>Price
                    <input type="number" min="0" step="0.01" value={offerForm.price} onChange={(event) => setOfferForm({ ...offerForm, price: event.target.value })} style={inputStyle} />
                  </label>
                  <label style={labelStyle}>Currency
                    <select value={offerForm.currency} onChange={(event) => setOfferForm({ ...offerForm, currency: event.target.value })} style={inputStyle}>
                      {['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD', 'AED'].map((currency) => <option key={currency}>{currency}</option>)}
                    </select>
                  </label>
                  <label style={labelStyle}>Duration (minutes)
                    <input type="number" min="5" max="1440" value={offerForm.durationMinutes} onChange={(event) => setOfferForm({ ...offerForm, durationMinutes: event.target.value })} style={inputStyle} />
                  </label>
                </div>
                <ModePicker value={offerForm.deliveryModes} onToggle={(mode) => toggleMode(setOfferForm, offerForm, mode)} />
                <button disabled={savingOffering} className="btn-primary" style={primaryButton}><Save size={15} /> {savingOffering ? 'Saving...' : 'Save offering'}</button>
              </div>
            </form>

            <div className="card" style={{ padding: 22 }}>
              <h2 style={sectionTitle}><Video size={18} /> My offerings</h2>
              <div style={{ display: 'grid', gap: 10, marginTop: 16 }}>
                {offerings.map((offering) => (
                  <div key={offering._id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 10, padding: 13, border: '1px solid var(--border-soft)', borderRadius: 13, opacity: offering.isActive ? 1 : .6 }}>
                    <div>
                      <strong style={{ color: 'var(--text-heading)' }}>{offering.serviceId?.name || 'Unavailable service'}</strong>
                      <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4 }}>{formatMoney(offering.priceMinor, offering.currency)} · {offering.durationMinutes} min · {offering.deliveryModes.join(', ')}</p>
                    </div>
                    <button onClick={() => toggleOffering(offering)} title={offering.isActive ? 'Pause' : 'Activate'} style={{ ...iconButton, color: offering.isActive ? '#b91c1c' : '#15803d' }}><Power size={15} /></button>
                  </div>
                ))}
                {!loading && offerings.length === 0 && <p style={emptyStyle}>No offerings configured.</p>}
              </div>
            </div>
          </section>

          <section style={{ display: 'grid', gap: 16 }}>
            <form onSubmit={addAvailability} className="card" style={{ padding: 22 }}>
              <h2 style={sectionTitle}><CalendarClock size={18} /> Add availability</h2>
              <div style={{ display: 'grid', gap: 13, marginTop: 18 }}>
                <label style={labelStyle}>Starts
                  <input type="datetime-local" value={slotForm.startAt} onChange={(event) => setSlotForm({ ...slotForm, startAt: event.target.value })} style={inputStyle} />
                </label>
                <label style={labelStyle}>Ends
                  <input type="datetime-local" value={slotForm.endAt} onChange={(event) => setSlotForm({ ...slotForm, endAt: event.target.value })} style={inputStyle} />
                </label>
                <label style={labelStyle}>Timezone
                  <input value={slotForm.timezone} onChange={(event) => setSlotForm({ ...slotForm, timezone: event.target.value })} style={inputStyle} />
                </label>
                <ModePicker value={slotForm.deliveryModes} onToggle={(mode) => toggleMode(setSlotForm, slotForm, mode)} />
                <button disabled={savingSlot} className="btn-primary" style={primaryButton}><Clock3 size={15} /> {savingSlot ? 'Adding...' : 'Add availability'}</button>
              </div>
            </form>

            <div className="card" style={{ padding: 22 }}>
              <h2 style={sectionTitle}><CalendarClock size={18} /> Upcoming availability</h2>
              <div style={{ display: 'grid', gap: 10, marginTop: 16 }}>
                {availability.map((slot) => (
                  <div key={slot._id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 10, padding: 13, border: '1px solid var(--border-soft)', borderRadius: 13 }}>
                    <div>
                      <strong style={{ color: 'var(--text-heading)', fontSize: 13 }}>{formatSlot(slot)}</strong>
                      <p style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 4 }}>{slot.timezone} · {slot.deliveryModes.join(', ')} · {slot.status}</p>
                    </div>
                    {slot.status !== 'booked' && <button onClick={() => removeAvailability(slot._id)} title="Remove" style={{ ...iconButton, color: '#b91c1c' }}><Trash2 size={15} /></button>}
                  </div>
                ))}
                {!loading && availability.length === 0 && <p style={emptyStyle}>No upcoming availability.</p>}
              </div>
            </div>
          </section>
        </div>
      </div>
      <style>{`@media(max-width:820px){.provider-workspace-grid{grid-template-columns:1fr!important}}@media(max-width:560px){.offering-fields,.provider-contact-fields{grid-template-columns:1fr!important}}`}</style>
    </div>
  );
};

const ModePicker = ({ value, onToggle }) => (
  <div>
    <span style={{ ...labelStyle, marginBottom: 7 }}>Delivery modes</span>
    <div style={{ display: 'flex', gap: 8 }}>
      {[['online', 'Online'], ['in_person', 'In person']].map(([mode, label]) => (
        <button key={mode} type="button" onClick={() => onToggle(mode)} style={{ padding: '8px 12px', borderRadius: 999, border: `1px solid ${value.includes(mode) ? 'var(--accent-border)' : 'var(--border-soft)'}`, background: value.includes(mode) ? 'var(--accent-bg)' : 'var(--bg-soft)', color: value.includes(mode) ? 'var(--primary)' : 'var(--text-muted)', fontWeight: 700, cursor: 'pointer' }}>{label}</button>
      ))}
    </div>
  </div>
);

const formatSlot = (slot) => {
  const start = new Date(slot.startAt);
  const end = new Date(slot.endAt);
  return `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${start.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} – ${end.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
};

const labelStyle = { display: 'grid', gap: 6, fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 };
const inputStyle = { width: '100%', border: '1px solid var(--border-soft)', background: 'var(--bg-soft)', color: 'var(--text)', borderRadius: 11, padding: '10px 12px', outline: 0, font: 'inherit' };
const sectionTitle = { color: 'var(--text-heading)', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 };
const primaryButton = { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 11, cursor: 'pointer' };
const secondaryButton = { alignSelf: 'center', display: 'flex', alignItems: 'center', gap: 7, border: '1px solid var(--border-soft)', background: 'var(--bg-elevated)', color: 'var(--text-muted)', borderRadius: 999, padding: '9px 14px', cursor: 'pointer', fontWeight: 700 };
const iconButton = { width: 36, height: 36, borderRadius: 10, border: '1px solid var(--border-soft)', background: 'var(--bg-soft)', cursor: 'pointer', display: 'grid', placeItems: 'center' };
const emptyStyle = { color: 'var(--text-muted)', textAlign: 'center', padding: 24, fontSize: 13 };

export default ProviderWorkspace;
