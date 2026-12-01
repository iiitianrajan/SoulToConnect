import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  BadgeCheck,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Languages,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRoundCheck,
  XCircle,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL;
const FILTERS = ['pending', 'verified', 'rejected', 'all'];

const statusTheme = {
  pending: { color: '#b45309', background: '#fff7ed', border: '#fed7aa', icon: Clock3 },
  verified: { color: '#15803d', background: '#f0fdf4', border: '#bbf7d0', icon: BadgeCheck },
  rejected: { color: '#b91c1c', background: '#fef2f2', border: '#fecaca', icon: XCircle },
};

const formatDate = (value) => {
  if (!value) return 'Not available';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
};

const StatusBadge = ({ status }) => {
  const theme = statusTheme[status] || statusTheme.pending;
  const Icon = theme.icon;

  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '6px 10px', borderRadius: 999,
      color: theme.color, background: theme.background,
      border: `1px solid ${theme.border}`,
      fontSize: 11, fontWeight: 800, textTransform: 'capitalize',
    }}>
      <Icon size={13} /> {status}
    </span>
  );
};

const AdminProviders = () => {
  const [status, setStatus] = useState('pending');
  const [applications, setApplications] = useState([]);
  const [counts, setCounts] = useState({ all: 0, pending: 0, verified: 0, rejected: 0 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const loadApplications = useCallback(async (signal) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_URL}/api/providers/admin/applications?status=${status}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal,
        },
      );
      const data = await response.json();

      if (!response.ok) throw new Error(data.message || 'Unable to load applications');

      setApplications(data.applications || []);
      setCounts(data.counts || { all: 0, pending: 0, verified: 0, rejected: 0 });
    } catch (error) {
      if (error.name !== 'AbortError') toast.error(error.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    const controller = new AbortController();
    loadApplications(controller.signal);
    return () => controller.abort();
  }, [loadApplications]);

  const filteredApplications = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return applications;

    return applications.filter((application) => {
      const user = application.userId || {};
      return [
        application.fullName,
        application.type,
        user.name,
        user.email,
        user.phone,
      ].some((value) => String(value || '').toLowerCase().includes(query));
    });
  }, [applications, search]);

  const updateVerification = async (applicationId, nextStatus) => {
    if (nextStatus === 'rejected' && !rejectionReason.trim()) {
      toast.error('Add a rejection reason before continuing.');
      return;
    }

    setActionId(applicationId);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_URL}/api/providers/admin/applications/${applicationId}/verification`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: nextStatus,
            ...(nextStatus === 'rejected' && { rejectionReason: rejectionReason.trim() }),
          }),
        },
      );
      const data = await response.json();

      if (!response.ok) throw new Error(data.message || 'Unable to update application');

      toast.success(
        nextStatus === 'verified'
          ? 'Provider verified and published.'
          : 'Provider application rejected.',
      );
      setRejectingId(null);
      setRejectionReason('');
      await loadApplications();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setActionId(null);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '42px 18px 80px' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        <motion.header
          initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }}
          style={{ display: 'flex', justifyContent: 'space-between', gap: 18, flexWrap: 'wrap', marginBottom: 28 }}
        >
          <div>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 7,
              color: 'var(--primary)', background: 'var(--accent-bg)',
              border: '1px solid var(--accent-border)', borderRadius: 999,
              padding: '6px 12px', fontSize: 11, fontWeight: 800,
              letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: 12,
            }}>
              <ShieldCheck size={14} /> Trust and safety
            </span>
            <h1 style={{
              fontFamily: "'Poppins', sans-serif", fontSize: 'clamp(2rem,5vw,3.2rem)',
              lineHeight: 1.05, letterSpacing: '-.045em', color: 'var(--text-heading)', fontWeight: 850,
            }}>
              Provider verification
            </h1>
            <p style={{ color: 'var(--text-muted)', marginTop: 10, maxWidth: 620, lineHeight: 1.65 }}>
              Review professional details before a pandit or astrologer is published to seekers.
            </p>
          </div>

          <button
            onClick={() => loadApplications()}
            disabled={loading}
            style={{
              alignSelf: 'center', display: 'flex', alignItems: 'center', gap: 8,
              border: '1px solid var(--border-soft)', background: 'var(--bg-elevated)',
              color: 'var(--text-heading)', borderRadius: 999, padding: '10px 16px',
              fontWeight: 700, cursor: loading ? 'wait' : 'pointer',
            }}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </motion.header>

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 12, marginBottom: 22 }} className="admin-stat-grid">
          {FILTERS.map((item) => (
            <button
              key={item}
              onClick={() => setStatus(item)}
              style={{
                textAlign: 'left', padding: 18, borderRadius: 18, cursor: 'pointer',
                background: status === item ? 'var(--accent-bg)' : 'var(--bg-elevated)',
                border: `1px solid ${status === item ? 'var(--accent-border)' : 'var(--border-soft)'}`,
                boxShadow: status === item ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <div style={{ textTransform: 'capitalize', fontSize: 12, fontWeight: 750, color: 'var(--text-muted)' }}>{item}</div>
              <div style={{ fontSize: 28, fontWeight: 850, color: 'var(--text-heading)', marginTop: 5 }}>{counts[item] || 0}</div>
            </button>
          ))}
        </section>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '11px 15px',
          background: 'var(--bg-elevated)', border: '1px solid var(--border-soft)',
          borderRadius: 16, marginBottom: 18,
        }}>
          <Search size={17} color="var(--text-soft)" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by provider name, email, phone or type"
            style={{ flex: 1, border: 0, outline: 0, background: 'transparent', color: 'var(--text)', font: 'inherit' }}
          />
        </div>

        {loading ? (
          <div style={{ padding: 70, textAlign: 'center', color: 'var(--text-muted)' }}>
            <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
            Loading provider applications...
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="card" style={{ padding: 70, textAlign: 'center' }}>
            <FileCheck2 size={38} color="var(--primary)" style={{ margin: '0 auto 13px' }} />
            <h2 style={{ color: 'var(--text-heading)', fontWeight: 800 }}>No applications found</h2>
            <p style={{ color: 'var(--text-muted)', marginTop: 7 }}>There is nothing matching this filter right now.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 15 }}>
            {filteredApplications.map((application) => {
              const user = application.userId || {};
              const applicationStatus = application.verification?.status || 'pending';
              const isWorking = actionId === application._id;
              const isRejecting = rejectingId === application._id;

              return (
                <motion.article
                  layout key={application._id}
                  initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                  className="card"
                  style={{ padding: 22 }}
                >
                  <div className="admin-provider-row" style={{ display: 'grid', gridTemplateColumns: '72px minmax(0,1fr) auto', gap: 18, alignItems: 'start' }}>
                    <div style={{
                      width: 68, height: 68, borderRadius: 18, overflow: 'hidden',
                      background: 'var(--accent-bg)', display: 'grid', placeItems: 'center',
                      border: '1px solid var(--accent-border)',
                    }}>
                      {application.profileImage || user.profilePicture ? (
                        <img src={application.profileImage || user.profilePicture} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : <UserRoundCheck size={27} color="var(--primary)" />}
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h2 style={{ color: 'var(--text-heading)', fontSize: 18, fontWeight: 800 }}>
                          {application.fullName || user.name || 'Unnamed provider'}
                        </h2>
                        <StatusBadge status={applicationStatus} />
                      </div>
                      <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
                        {user.email || 'No email'} · {user.phone || 'No phone'}
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 13 }}>
                        <span style={{ padding: '5px 9px', borderRadius: 8, background: 'var(--bg-soft)', color: 'var(--text)', fontSize: 12, fontWeight: 700, textTransform: 'capitalize' }}>
                          {application.type}
                        </span>
                        <span style={{ padding: '5px 9px', borderRadius: 8, background: 'var(--bg-soft)', color: 'var(--text)', fontSize: 12, fontWeight: 650 }}>
                          {application.experience} years experience
                        </span>
                        <span style={{ padding: '5px 9px', borderRadius: 8, background: 'var(--bg-soft)', color: 'var(--text)', fontSize: 12, fontWeight: 650, display: 'inline-flex', gap: 5, alignItems: 'center' }}>
                          <Languages size={12} /> {(application.languages || []).join(', ') || 'No languages'}
                        </span>
                      </div>
                      {application.bio && <p style={{ color: 'var(--text-muted)', lineHeight: 1.6, fontSize: 13, marginTop: 13 }}>{application.bio}</p>}
                      {(application.specialties || []).length > 0 && (
                        <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 10 }}>
                          <strong style={{ color: 'var(--text-heading)' }}>Specialties:</strong>{' '}
                          {application.specialties.join(', ')}
                          {application.pricePerMinute ? ` · ₹${application.pricePerMinute}/min` : ''}
                        </p>
                      )}
                      {(application.credentials || []).length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 11 }}>
                          {application.credentials.map((credential, index) => (
                            credential.certificateUrl ? (
                              <a
                                key={`${credential.title}-${index}`}
                                href={credential.certificateUrl}
                                target="_blank"
                                rel="noreferrer"
                                style={{ color: 'var(--primary)', fontSize: 12, fontWeight: 750, textDecoration: 'underline' }}
                              >
                                {credential.title || `Credential ${index + 1}`}
                              </a>
                            ) : (
                              <span key={`${credential.title}-${index}`} style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 700 }}>
                                {credential.title || `Credential ${index + 1}`}
                              </span>
                            )
                          ))}
                        </div>
                      )}
                      <p style={{ color: 'var(--text-soft)', fontSize: 11, marginTop: 12 }}>
                        Submitted {formatDate(application.createdAt)}
                      </p>
                      {application.verification?.rejectionReason && (
                        <p style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '9px 11px', fontSize: 12, marginTop: 12 }}>
                          <strong>Rejection reason:</strong> {application.verification.rejectionReason}
                        </p>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {applicationStatus !== 'verified' && (
                        <button
                          disabled={isWorking}
                          onClick={() => updateVerification(application._id, 'verified')}
                          className="btn-primary"
                          style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 14px', cursor: isWorking ? 'wait' : 'pointer' }}
                        >
                          <CheckCircle2 size={15} /> Approve
                        </button>
                      )}
                      {applicationStatus !== 'rejected' && (
                        <button
                          disabled={isWorking}
                          onClick={() => {
                            setRejectingId(isRejecting ? null : application._id);
                            setRejectionReason('');
                          }}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 7, padding: '9px 14px',
                            borderRadius: 999, border: '1px solid #fecaca', background: '#fff',
                            color: '#b91c1c', fontWeight: 750, cursor: isWorking ? 'wait' : 'pointer',
                          }}
                        >
                          <XCircle size={15} /> Reject
                        </button>
                      )}
                    </div>
                  </div>

                  {isRejecting && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                      style={{ borderTop: '1px solid var(--border-soft)', marginTop: 18, paddingTop: 16 }}
                    >
                      <label style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-heading)' }}>Reason for rejection</label>
                      <textarea
                        value={rejectionReason}
                        onChange={(event) => setRejectionReason(event.target.value)}
                        placeholder="Explain what the applicant should correct before reapplying..."
                        rows={3}
                        style={{
                          width: '100%', marginTop: 8, resize: 'vertical', padding: 12,
                          border: '1px solid var(--border-soft)', borderRadius: 12,
                          background: 'var(--bg-soft)', color: 'var(--text)', font: 'inherit', outline: 0,
                        }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                        <button onClick={() => setRejectingId(null)} style={{ border: 0, background: 'transparent', color: 'var(--text-muted)', padding: '9px 13px', cursor: 'pointer', fontWeight: 700 }}>Cancel</button>
                        <button
                          onClick={() => updateVerification(application._id, 'rejected')}
                          disabled={isWorking}
                          style={{ border: 0, borderRadius: 999, color: '#fff', background: '#b91c1c', padding: '9px 14px', cursor: isWorking ? 'wait' : 'pointer', fontWeight: 750 }}
                        >
                          Confirm rejection
                        </button>
                      </div>
                    </motion.div>
                  )}
                </motion.article>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 760px) {
          .admin-stat-grid { grid-template-columns: repeat(2, minmax(0,1fr)) !important; }
          .admin-provider-row { grid-template-columns: 56px minmax(0,1fr) !important; }
          .admin-provider-row > :last-child { grid-column: 1 / -1; justify-content: flex-start !important; }
        }
      `}</style>
    </div>
  );
};

export default AdminProviders;
