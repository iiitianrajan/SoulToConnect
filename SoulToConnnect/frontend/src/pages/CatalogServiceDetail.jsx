import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, CalendarClock, Clock3, Globe2, MapPin, MessageCircle, UserRound } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../contexts/AuthContext';
import { usePayment } from '../contexts/PaymentContext';

const API_URL = import.meta.env.VITE_API_URL;
const formatMoney = (amountMinor, currency = 'INR') => new Intl.NumberFormat(
  navigator.language || 'en-IN',
  { style: 'currency', currency },
).format(Number(amountMinor || 0) / 100);

const buildWhatsAppUrl = (number, providerName, serviceName) => {
  const digits = String(number || '').replace(/\D/g, '');
  if (!digits) return '';
  const message = encodeURIComponent(
    `Hello ${providerName}, I found your ${serviceName} offering on SoulToConnect and would like to ask about the service.`,
  );
  return `https://wa.me/${digits}?text=${message}`;
};

const CatalogServiceDetail = () => {
  const { id } = useParams();
  const { currentUser } = useAuth();
  const { startPayment } = usePayment();
  const [service, setService] = useState(null);
  const [offerings, setOfferings] = useState([]);
  const [availability, setAvailability] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [holdingSlotId, setHoldingSlotId] = useState(null);
  const [activeHold, setActiveHold] = useState(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [deliverySelections, setDeliverySelections] = useState({});
  const [serviceAddress, setServiceAddress] = useState({
    line1: '', line2: '', city: '', region: '', postalCode: '', countryCode: 'IN',
  });

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`${API_URL}/api/services/${id}/providers`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to load service');
        setService(data.service);
        setOfferings(data.offerings || []);

        const entries = await Promise.all((data.offerings || []).map(async (offering) => {
          const providerId = offering.providerId?._id;
          if (!providerId) return [providerId, []];
          try {
            const slotResponse = await fetch(`${API_URL}/api/providers/${providerId}/availability`, { signal: controller.signal });
            const slotData = await slotResponse.json();
            return [providerId, slotResponse.ok ? slotData.availability || [] : []];
          } catch {
            return [providerId, []];
          }
        }));
        setAvailability(Object.fromEntries(entries));
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message);
      } finally {
        setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (!currentUser) {
      setActiveHold(null);
      return;
    }

    const controller = new AbortController();
    fetch(`${API_URL}/api/bookings/holds`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) return;
        const hold = (data.holds || []).find(
          (item) => String(item.offering?.serviceId?._id) === String(id),
        );
        if (hold) {
          setActiveHold({
            ...hold,
            providerId: hold.provider?._id || hold.providerId,
            slot: {
              _id: hold.availabilityId,
              startAt: hold.startAt,
              endAt: hold.endAt,
              timezone: hold.timezone,
              deliveryModes: hold.deliveryModes,
            },
          });
        }
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') {
          console.error('Unable to restore active slot hold', requestError);
        }
      });

    return () => controller.abort();
  }, [currentUser, id]);

  const holdSlot = async (offering, slot) => {
    if (!currentUser) {
      toast.error('Sign in before reserving a slot.');
      return;
    }

    const supportedModes = offering.deliveryModes.filter((mode) => slot.deliveryModes.includes(mode));
    const deliveryMode = supportedModes.includes(deliverySelections[offering._id])
      ? deliverySelections[offering._id]
      : supportedModes[0];
    if (!deliveryMode) {
      toast.error('This slot does not support the offering delivery mode.');
      return;
    }

    setHoldingSlotId(slot._id);
    try {
      const response = await fetch(`${API_URL}/api/bookings/holds`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          offeringId: offering._id,
          availabilityId: slot._id,
          deliveryMode,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to reserve slot');

      setActiveHold({ ...data.hold, slot, providerId: offering.providerId._id, offering });
      setAvailability((current) => ({
        ...current,
        [offering.providerId._id]: (current[offering.providerId._id] || []).filter((item) => item._id !== slot._id),
      }));
      toast.success(data.message);
    } catch (holdError) {
      toast.error(holdError.message);
    } finally {
      setHoldingSlotId(null);
    }
  };

  const releaseHold = async () => {
    if (!activeHold) return;
    try {
      const response = await fetch(`${API_URL}/api/bookings/holds/${activeHold.holdId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to release hold');

      setAvailability((current) => ({
        ...current,
        [activeHold.providerId]: [...(current[activeHold.providerId] || []), activeHold.slot]
          .sort((a, b) => new Date(a.startAt) - new Date(b.startAt)),
      }));
      setActiveHold(null);
      toast.success('Slot released.');
    } catch (releaseError) {
      toast.error(releaseError.message);
    }
  };

  const payForHold = async () => {
    if (!activeHold || paymentBusy) return;
    if (activeHold.deliveryMode === 'in_person' && (!serviceAddress.line1.trim() || !serviceAddress.city.trim() || !/^[A-Za-z]{2}$/.test(serviceAddress.countryCode))) {
      toast.error('Enter the service address, city, and two-letter country code.');
      return;
    }
    setPaymentBusy(true);
    const opened = await startPayment(
      {
        holdId: activeHold.holdId,
        customerTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        customerLocale: navigator.language || 'en-IN',
        ...(activeHold.deliveryMode === 'in_person' ? { serviceAddress } : {}),
      },
      {
        description: service?.name || 'Service booking',
        onSuccess: (result) => {
          setConfirmedBooking(result.booking);
          setActiveHold(null);
          setPaymentBusy(false);
          toast.success('Your booking is confirmed.');
        },
        onError: (paymentError) => {
          setPaymentBusy(false);
          toast.error(paymentError.message);
        },
        onDismiss: () => setPaymentBusy(false),
      },
    );
    if (!opened) setPaymentBusy(false);
  };

  if (loading) return <div style={centerStyle}>Loading service...</div>;
  if (error || !service) return <div style={centerStyle}>{error || 'Service not found'}</div>;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '36px 18px 90px' }}>
      <div style={{ maxWidth: 1050, margin: '0 auto' }}>
        <Link to="/services" style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 7, textDecoration: 'none', fontWeight: 700, fontSize: 13 }}><ArrowLeft size={15} /> All services</Link>

        <section className="card" style={{ padding: 0, overflow: 'hidden', marginTop: 18 }}>
          {service.image && <img src={service.image} alt={service.name} style={{ width: '100%', maxHeight: 360, objectFit: 'cover', display: 'block' }} />}
          <div style={{ padding: 'clamp(22px,5vw,42px)' }}>
            <span style={{ color: 'var(--primary)', fontSize: 11, fontWeight: 850, textTransform: 'uppercase', letterSpacing: '.12em' }}>{service.category}</span>
            <h1 style={{ color: 'var(--text-heading)', fontSize: 'clamp(2rem,5vw,3.4rem)', fontWeight: 850, letterSpacing: '-.045em', marginTop: 8 }}>{service.name}</h1>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.75, maxWidth: 780, marginTop: 13 }}>{service.description}</p>
          </div>
        </section>

        <div style={{ marginTop: 30 }}>
          <h2 style={{ color: 'var(--text-heading)', fontSize: 24, fontWeight: 830 }}>Verified providers</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>Compare price, delivery mode, and upcoming availability.</p>

          {confirmedBooking && (
            <div style={{ marginTop: 16, padding: 16, borderRadius: 14, background: '#f0fdf4', border: '1px solid #86efac' }}>
              <strong style={{ color: '#166534' }}>Booking confirmed</strong>
              <p style={{ color: '#15803d', fontSize: 12, marginTop: 4 }}>Payment is verified and booking #{String(confirmedBooking._id).slice(-8)} is confirmed.</p>
            </div>
          )}

          {activeHold && (
            <div style={{ marginTop: 16, padding: 15, borderRadius: 14, background: '#f0fdf4', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <strong style={{ color: '#166534' }}>Slot reserved for checkout</strong>
                <p style={{ color: '#15803d', fontSize: 12, marginTop: 3 }}>{activeHold.deliveryMode === 'in_person' ? 'At your location' : 'Online'} · Hold expires at {new Date(activeHold.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.</p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={releaseHold} disabled={paymentBusy} style={{ border: '1px solid #86efac', background: '#fff', color: '#166534', borderRadius: 999, padding: '8px 12px', fontWeight: 750, cursor: paymentBusy ? 'wait' : 'pointer' }}>Release</button>
                <button onClick={payForHold} disabled={paymentBusy} className="btn-primary" style={{ padding: '8px 14px', cursor: paymentBusy ? 'wait' : 'pointer' }}>
                  {paymentBusy ? 'Opening payment...' : `Pay ${formatMoney(activeHold.offering?.priceMinor, activeHold.offering?.currency)}`}
                </button>
              </div>
            </div>
          )}

          {activeHold?.deliveryMode === 'in_person' && (
            <div className="card" style={{ marginTop: 12, padding: 16 }}>
              <strong style={{ color: 'var(--text-heading)' }}>Service address</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 9, marginTop: 10 }}>
                {[
                  ['line1', 'Address line 1'], ['line2', 'Address line 2'], ['city', 'City'],
                  ['region', 'State / region'], ['postalCode', 'Postal code'], ['countryCode', 'Country code (IN, US...)'],
                ].map(([field, placeholder]) => (
                  <input key={field} value={serviceAddress[field]} maxLength={field === 'countryCode' ? 2 : 250} placeholder={placeholder}
                    onChange={(event) => setServiceAddress((current) => ({ ...current, [field]: event.target.value }))}
                    style={{ border: '1px solid var(--border-soft)', background: 'var(--bg-soft)', color: 'var(--text)', borderRadius: 9, padding: 10 }} />
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gap: 14, marginTop: 18 }}>
            {offerings.map((offering) => {
              const provider = offering.providerId;
              const slots = (availability[provider._id] || []).slice(0, 3);
              const providerName = provider.fullName || provider.userId?.name || 'Provider';
              const whatsappUrl = provider.publicContact?.whatsappEnabled
                ? buildWhatsAppUrl(provider.publicContact.whatsappNumber, providerName, service.name)
                : '';
              return (
                <article key={offering._id} className="card" style={{ padding: 20 }}>
                  <div className="catalog-provider-row" style={{ display: 'grid', gridTemplateColumns: '68px minmax(0,1fr) auto', gap: 16, alignItems: 'start' }}>
                    <div style={{ width: 66, height: 66, borderRadius: 17, background: 'var(--accent-bg)', overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
                      {provider.profileImage || provider.userId?.profilePicture ? <img src={provider.profileImage || provider.userId.profilePicture} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <BadgeCheck size={27} color="var(--primary)" />}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <h3 style={{ color: 'var(--text-heading)', fontSize: 17, fontWeight: 820 }}>{providerName}</h3>
                        <BadgeCheck size={16} color="#15803d" />
                      </div>
                      <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4 }}>{provider.experience} years · {(provider.languages || []).join(', ')}</p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                        <span style={chipStyle}><Clock3 size={12} /> {offering.durationMinutes} min</span>
                        {offering.deliveryModes.includes('online') && <span style={chipStyle}><Globe2 size={12} /> Online</span>}
                        {offering.deliveryModes.includes('in_person') && <span style={chipStyle}><MapPin size={12} /> In person</span>}
                      </div>
                      {offering.deliveryModes.length > 1 && (
                        <div style={{ display: 'flex', gap: 7, marginTop: 10 }}>
                          {offering.deliveryModes.map((mode) => (
                            <button key={mode} onClick={() => setDeliverySelections((current) => ({ ...current, [offering._id]: mode }))}
                              style={{ ...chipStyle, border: deliverySelections[offering._id] === mode ? '1px solid var(--primary)' : '1px solid transparent', cursor: 'pointer' }}>
                              {mode === 'online' ? 'Book online' : 'Book at location'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: 'var(--text-heading)', fontSize: 21, fontWeight: 850 }}>{formatMoney(offering.priceMinor, offering.currency)}</div>
                      <div style={{ color: 'var(--text-soft)', fontSize: 11 }}>{offering.currency}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', borderTop: '1px solid var(--border-soft)', marginTop: 16, paddingTop: 14 }}>
                    <Link
                      to={`/provider/${provider._id}`}
                      style={providerActionStyle}
                      aria-label={`View ${providerName}'s profile`}
                    >
                      <UserRound size={15} /> View profile
                    </Link>
                    {whatsappUrl ? (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ ...providerActionStyle, borderColor: '#86cba3', color: '#166534', background: '#f0fdf4' }}
                        aria-label={`Contact ${providerName} on WhatsApp`}
                      >
                        <MessageCircle size={15} /> Contact on WhatsApp
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="This provider has not published a WhatsApp number"
                        style={{ ...providerActionStyle, cursor: 'not-allowed', opacity: 0.55 }}
                      >
                        <MessageCircle size={15} /> WhatsApp unavailable
                      </button>
                    )}
                  </div>

                  <div style={{ marginTop: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--text-heading)', fontSize: 12, fontWeight: 800 }}><CalendarClock size={14} /> Next availability</div>
                    {slots.length ? (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 9 }}>
                        {slots.map((slot) => (
                          <button
                            key={slot._id}
                            onClick={() => holdSlot(offering, slot)}
                            disabled={holdingSlotId === slot._id || Boolean(activeHold)}
                            style={{ ...slotStyle, cursor: activeHold ? 'not-allowed' : 'pointer', opacity: activeHold ? .55 : 1 }}
                          >
                            {holdingSlotId === slot._id ? 'Reserving...' : `${formatSlot(slot)} · Reserve`}
                          </button>
                        ))}
                      </div>
                    ) : <p style={{ color: 'var(--text-soft)', fontSize: 12, marginTop: 8 }}>No published slots in the next 30 days.</p>}
                  </div>
                </article>
              );
            })}
            {offerings.length === 0 && <div className="card" style={{ padding: 55, textAlign: 'center', color: 'var(--text-muted)' }}>No verified provider currently offers this service.</div>}
          </div>
        </div>
      </div>
      <style>{`@media(max-width:620px){.catalog-provider-row{grid-template-columns:56px minmax(0,1fr)!important}.catalog-provider-row>:last-child{grid-column:1/-1;text-align:left!important}}`}</style>
    </div>
  );
};

const formatSlot = (slot) => new Date(slot.startAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const centerStyle = { minHeight: '70vh', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', background: 'var(--bg)' };
const chipStyle = { display: 'inline-flex', gap: 5, alignItems: 'center', background: 'var(--bg-soft)', color: 'var(--text-muted)', borderRadius: 999, padding: '5px 9px', fontSize: 11, fontWeight: 700 };
const slotStyle = { background: 'var(--accent-bg)', color: 'var(--primary)', border: '1px solid var(--accent-border)', borderRadius: 9, padding: '6px 9px', fontSize: 11, fontWeight: 700 };
const providerActionStyle = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, border: '1px solid var(--accent-border)', background: 'var(--accent-bg)', color: 'var(--primary)', borderRadius: 10, padding: '9px 13px', fontSize: 12, fontWeight: 800, textDecoration: 'none' };

export default CatalogServiceDetail;
