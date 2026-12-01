import { useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  Bell,
  BookOpenCheck,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  LogOut,
  Mail,
  Phone,
  ReceiptText,
  ShieldCheck,
  User,
  WalletCards,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
const PROVIDER_ROLES = new Set(['provider', 'pandit', 'astrologer']);

const roleLabels = {
  user: 'Customer',
  provider: 'Service Provider',
  pandit: 'Pandit',
  astrologer: 'Astrologer',
  admin: 'Administrator',
};

const statusLabels = {
  pending: 'Verification pending',
  approved: 'Verified provider',
  rejected: 'Verification needs attention',
};

const formatJoinedDate = (value) => {
  if (!value) return 'Not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
};

const DetailCard = ({ icon, label, value, verified }) => {
  const Icon = icon;
  return (
  <div
    className="flex items-center gap-3 rounded-2xl"
    style={{
      padding: '0.9rem 1rem',
      background: 'var(--bg-elevated)',
      border: '1px solid var(--border-soft)',
    }}
  >
    <span
      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl"
      style={{ background: 'var(--accent-bg)', color: 'var(--primary)' }}
    >
      <Icon size={16} />
    </span>
    <span className="min-w-0 flex-1">
      <span
        className="block text-[10px] font-bold uppercase tracking-[0.12em]"
        style={{ color: 'var(--text-soft)' }}
      >
        {label}
      </span>
      <span className="mt-0.5 block truncate text-sm font-semibold" style={{ color: 'var(--text-heading)' }}>
        {value}
      </span>
    </span>
    {verified === true && <CheckCircle2 size={16} aria-label={`${label} verified`} style={{ color: '#16803b' }} />}
  </div>
  );
};

const ActionCard = ({ icon, title, description, onClick }) => {
  const Icon = icon;
  return (
  <Motion.button
    whileHover={{ y: -2 }}
    whileTap={{ scale: 0.98 }}
    type="button"
    onClick={onClick}
    className="flex w-full items-center gap-3 rounded-2xl text-left"
    style={{
      padding: '0.95rem 1rem',
      background: 'var(--bg-elevated)',
      border: '1px solid var(--border-soft)',
      cursor: 'pointer',
    }}
  >
    <span
      className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl"
      style={{ background: 'var(--accent-bg)', color: 'var(--primary)' }}
    >
      <Icon size={18} />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-bold" style={{ color: 'var(--text-heading)' }}>{title}</span>
      <span className="mt-0.5 block text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {description}
      </span>
    </span>
    <ChevronRight size={16} style={{ color: 'var(--text-soft)' }} />
  </Motion.button>
  );
};

const ProfileModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuth();
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const goTo = useCallback((path) => {
    onClose();
    navigate(path);
  }, [navigate, onClose]);

  const isProvider = PROVIDER_ROLES.has(currentUser?.role);
  const isApprovedProvider = isProvider && currentUser?.providerVerificationStatus === 'approved';

  const actions = useMemo(() => {
    const items = [
      {
        icon: Calendar,
        title: 'My Puja Bookings',
        description: 'View your puja requests and their current status.',
        path: '/profile/bookings',
      },
      {
        icon: BookOpenCheck,
        title: 'My Service Bookings',
        description: 'Track booked services, payments, delivery, and reviews.',
        path: '/profile/service-bookings',
      },
      {
        icon: Bell,
        title: 'Notifications',
        description: 'Read booking confirmations and service updates.',
        path: '/profile/notifications',
      },
      {
        icon: ReceiptText,
        title: 'Payments & Receipts',
        description: 'Review payments, refunds, and printable receipts.',
        path: '/profile/payments',
      },
    ];

    if (currentUser?.role === 'admin') {
      items.push(
        {
          icon: ShieldCheck,
          title: 'Provider Reviews',
          description: 'Review and manage provider verification requests.',
          path: '/admin/providers',
        },
        {
          icon: BookOpenCheck,
          title: 'Service Catalog',
          description: 'Manage the services available for booking.',
          path: '/admin/services',
        },
        {
          icon: WalletCards,
          title: 'Payment Management',
          description: 'Review finance, payouts, refunds, and ledger entries.',
          path: '/admin/finance',
        },
      );
    } else if (isApprovedProvider) {
      items.push(
        {
          icon: CalendarClock,
          title: 'Services & Availability',
          description: 'Manage your services, schedule, and available slots.',
          path: '/provider/workspace',
        },
        {
          icon: CheckCircle2,
          title: 'Service Delivery',
          description: 'Open assigned bookings and submit delivery proof.',
          path: '/provider/deliveries',
        },
        {
          icon: WalletCards,
          title: 'Earnings & Payouts',
          description: 'Track commission, available balance, and payouts.',
          path: '/provider/finance',
        },
      );
    }

    return items;
  }, [currentUser?.role, isApprovedProvider]);

  return (
    <AnimatePresence>
        {isOpen && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(18, 24, 38, 0.46)', backdropFilter: 'blur(10px)' }}
            onClick={onClose}
          >
            <Motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="profile-dialog-title"
              initial={{ opacity: 0, scale: 0.96, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 12 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full overflow-hidden"
              style={{
                maxWidth: 780,
                maxHeight: '92vh',
                overflowY: 'auto',
                borderRadius: '1.75rem',
                background: 'var(--bg)',
                border: '1px solid var(--border-soft)',
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              <header
                className="relative flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"
                style={{
                  background: 'var(--bg-elevated)',
                  borderBottom: '1px solid var(--border-soft)',
                }}
              >
                <div className="flex min-w-0 items-center gap-4 pr-10">
                  <div
                    className="flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-full text-xl font-bold"
                    style={{
                      color: 'var(--primary)',
                      background: 'var(--accent-bg)',
                      border: '2px solid var(--accent-border)',
                    }}
                  >
                    {currentUser?.profilePicture ? (
                      <img
                        src={currentUser.profilePicture}
                        alt={`${currentUser.name || 'User'} profile`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      currentUser?.name?.trim()?.charAt(0)?.toUpperCase() || <User size={24} />
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.15em]" style={{ color: 'var(--primary)' }}>
                      My account
                    </p>
                    <h2 id="profile-dialog-title" className="truncate text-xl font-bold sm:text-2xl" style={{ color: 'var(--text-heading)' }}>
                      {currentUser?.name || 'SoulToConnect user'}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span>{roleLabels[currentUser?.role] || 'Customer'}</span>
                      <span aria-hidden="true">•</span>
                      <span>{currentUser?.accountStatus === 'suspended' ? 'Account suspended' : 'Account active'}</span>
                      {isProvider && currentUser?.providerVerificationStatus && (
                        <>
                          <span aria-hidden="true">•</span>
                          <span style={{ color: isApprovedProvider ? '#16803b' : 'var(--primary)' }}>
                            {statusLabels[currentUser.providerVerificationStatus] || currentUser.providerVerificationStatus}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <Motion.button
                  whileHover={{ rotate: 90, scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  aria-label="Close profile"
                  onClick={onClose}
                  className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full"
                  style={{ background: 'var(--bg-soft)', color: 'var(--text-muted)', border: '1px solid var(--border-soft)' }}
                >
                  <X size={16} />
                </Motion.button>
              </header>

              <div className="space-y-6 p-5 sm:p-6">
                <section>
                  <div className="mb-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em]" style={{ color: 'var(--primary)' }}>
                      Account details
                    </p>
                    <h3 className="mt-1 text-lg font-bold" style={{ color: 'var(--text-heading)' }}>Your information</h3>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <DetailCard icon={Mail} label="Email" value={currentUser?.email || 'Not provided'} verified={currentUser?.emailVerified} />
                    <DetailCard icon={Phone} label="Phone" value={currentUser?.phone || 'Not provided'} verified={currentUser?.phoneVerified} />
                    <DetailCard icon={User} label="Gender" value={currentUser?.gender || 'Not provided'} />
                    <DetailCard icon={Calendar} label="Member since" value={formatJoinedDate(currentUser?.createdAt)} />
                  </div>
                </section>

                <section>
                  <div className="mb-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em]" style={{ color: 'var(--primary)' }}>
                      Quick access
                    </p>
                    <h3 className="mt-1 text-lg font-bold" style={{ color: 'var(--text-heading)' }}>Manage your activity</h3>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {actions.map((action) => (
                      <ActionCard
                        key={action.path}
                        icon={action.icon}
                        title={action.title}
                        description={action.description}
                        onClick={() => goTo(action.path)}
                      />
                    ))}
                  </div>
                </section>

                <footer
                  className="flex flex-wrap items-center justify-between gap-3 pt-5"
                  style={{ borderTop: '1px solid var(--border-soft)' }}
                >
                  <p className="text-xs" style={{ color: 'var(--text-soft)' }}>
                    Profile information is loaded from your SoulToConnect account.
                  </p>
                  <Motion.button
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => {
                      logout();
                      onClose();
                    }}
                    className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold"
                    style={{
                      color: 'var(--primary)',
                      background: 'var(--accent-bg)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    <LogOut size={15} /> Log out
                  </Motion.button>
                </footer>
              </div>
            </Motion.section>
          </Motion.div>
        )}
    </AnimatePresence>
  );
};

export default ProfileModal;
