import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, LoaderCircle, MapPin, User } from 'lucide-react';
import { searchBirthLocations } from '../../services/kundliApi';

const inputClass = 'w-full rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-3 text-sm font-medium text-[var(--text)] outline-none transition focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--accent-bg)]';

const Field = ({ icon, label, children }) => (
  <label className="block">
    <span className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">{icon} {label}</span>
    {children}
  </label>
);

const BirthDetailsFields = ({ value, onChange, idPrefix = 'person' }) => {
  const [locations, setLocations] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locationError, setLocationError] = useState('');
  const update = (field, nextValue) => onChange({ ...value, [field]: nextValue });

  useEffect(() => {
    const query = value.placeQuery?.trim() || '';
    if (value.location || query.length < 2) {
      setLocations([]); setLocationError(''); return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true); setLocationError('');
      try {
        const results = await searchBirthLocations(query, controller.signal);
        setLocations(results);
        if (!results.length) setLocationError('No matching city found. Include the country or try a nearby city.');
      } catch (error) {
        if (error.name !== 'AbortError') setLocationError(error.message);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [value.location, value.placeQuery]);

  const chooseLocation = (location) => {
    onChange({ ...value, location, placeQuery: [location.name, location.admin1, location.country].filter(Boolean).join(', ') });
    setLocations([]); setLocationError('');
  };

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field icon={<User size={13} />} label="Full name">
        <input id={`${idPrefix}-name`} className={inputClass} value={value.name} onChange={(e) => update('name', e.target.value)} placeholder="Enter full name" autoComplete="name" maxLength={100} />
      </Field>
      <Field icon={<User size={13} />} label="Gender">
        <select className={inputClass} value={value.gender} onChange={(e) => update('gender', e.target.value)}>
          <option>Male</option><option>Female</option><option>Other</option><option>Prefer not to say</option>
        </select>
      </Field>
      <Field icon={<Calendar size={13} />} label="Date of birth">
        <input className={inputClass} type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} value={value.date} onChange={(e) => update('date', e.target.value)} />
      </Field>
      <Field icon={<Clock size={13} />} label="Exact local birth time">
        <input className={inputClass} type="time" value={value.time} onChange={(e) => update('time', e.target.value)} />
      </Field>
      <div className="relative sm:col-span-2">
        <Field icon={<MapPin size={13} />} label="Birth location">
          <div className="relative">
            <input className={`${inputClass} pr-11`} value={value.placeQuery} onChange={(e) => onChange({ ...value, placeQuery: e.target.value, location: null })} placeholder="Search city and select a result" autoComplete="off" />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--text-soft)]">
              {searching ? <LoaderCircle size={17} className="animate-spin" /> : value.location ? <CheckCircle2 size={17} className="text-emerald-600" /> : <MapPin size={17} />}
            </span>
          </div>
        </Field>
        {locations.length > 0 && (
          <div className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-1 shadow-xl">
            {locations.map((location) => (
              <button type="button" key={`${location.id}-${location.latitude}-${location.longitude}`} onClick={() => chooseLocation(location)} className="flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left transition hover:bg-[var(--accent-bg)]">
                <MapPin size={16} className="mt-0.5 shrink-0 text-[var(--primary)]" />
                <span><span className="block text-sm font-semibold text-[var(--text-heading)]">{[location.name, location.admin1].filter(Boolean).join(', ')}</span><span className="block text-xs text-[var(--text-muted)]">{location.country} · {location.timezone}</span></span>
              </button>
            ))}
          </div>
        )}
        {value.location && <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 size={13} /> Coordinates and timezone selected: {value.location.timezone}</p>}
        {locationError && <p className="mt-2 text-xs text-red-600">{locationError}</p>}
      </div>
    </div>
  );
};

export default BirthDetailsFields;
