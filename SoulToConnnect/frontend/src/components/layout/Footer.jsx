import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  Compass,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const footerColumns = [
  {
    title: 'Explore',
    icon: Compass,
    links: [
      { label: 'Puja Services', to: '/pooja' },
      { label: 'Service Catalog', to: '/services' },
      { label: 'Verified Experts', to: '/astrologerList' },
      { label: 'Astrology Guide', to: '/astrology-guide' },
      { label: 'Articles', to: '/blog' },
    ],
  },
  {
    title: 'Astrology Tools',
    icon: Sparkles,
    links: [
      { label: 'Janam Kundli', to: '/kundli' },
      { label: 'Kundli Matching', to: '/kundli-matching' },
      { label: 'Love Calculator', to: '/love-calculator' },
      { label: 'Moon Sign', to: '/moon-sign' },
      { label: 'Horoscope', to: '/horoscopepage' },
    ],
  },
  {
    title: 'Company',
    icon: Building2,
    links: [
      { label: 'About Us', to: '/about' },
      { label: 'Contact Us', to: '/contact' },
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms of Use', to: '/terms' },
    ],
  },
];

const FooterLink = ({ to, children }) => (
  <li>
    <Link
      to={to}
      className="group inline-flex items-center gap-2 py-1 text-sm transition-all duration-200 hover:translate-x-1"
      style={{ color: 'var(--text-muted)', textDecoration: 'none' }}
    >
      <span
        aria-hidden="true"
        className="h-1 w-1 rounded-full transition-transform duration-200 group-hover:scale-150"
        style={{ background: 'var(--primary)' }}
      />
      <span className="group-hover:text-[var(--primary)]">{children}</span>
    </Link>
  </li>
);

const FooterColumn = ({ title, icon, links }) => {
  const Icon = icon;
  return (
    <nav aria-label={`${title} links`}>
      <h2 className="mb-4 flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--text-heading)' }}>
        <span
          className="flex h-8 w-8 items-center justify-center rounded-xl"
          style={{ background: 'var(--accent-bg)', color: 'var(--primary)' }}
        >
          <Icon size={15} />
        </span>
        {title}
      </h2>
      <ul className="space-y-1.5">
        {links.map((link) => (
          <FooterLink key={link.to} to={link.to}>{link.label}</FooterLink>
        ))}
      </ul>
    </nav>
  );
};

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      className="relative overflow-hidden"
      style={{ background: 'var(--bg-soft)', borderTop: '1px solid var(--border-soft)' }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(255,98,0,0.08), transparent 68%)' }}
      />

      <section className="relative border-b" style={{ borderColor: 'var(--border-soft)' }}>
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div
            className="flex flex-col items-start justify-between gap-6 rounded-3xl p-6 sm:p-8 md:flex-row md:items-center"
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-soft)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div className="max-w-2xl">
              <p
                className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em]"
                style={{ color: 'var(--primary)' }}
              >
                Plan your service
              </p>
              <h2 className="text-xl font-bold sm:text-2xl" style={{ color: 'var(--text-heading)' }}>
                Explore services from verified providers
              </h2>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Compare available services, choose an approved pandit or astrologer, and book an available slot.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/services" className="btn-primary inline-flex items-center gap-2" style={{ textDecoration: 'none' }}>
                Browse services <ArrowRight size={15} />
              </Link>
              <Link
                to="/pooja"
                className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold transition-colors"
                style={{
                  color: 'var(--primary)',
                  background: 'var(--accent-bg)',
                  border: '1px solid var(--accent-border)',
                  textDecoration: 'none',
                }}
              >
                <BookOpenCheck size={15} /> Explore pujas
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.45fr_repeat(3,1fr)]">
          <div className="md:col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-3" style={{ textDecoration: 'none' }}>
              <span
                className="flex h-12 w-12 items-center justify-center rounded-2xl text-white"
                style={{ background: 'var(--gradient-primary)', boxShadow: '0 8px 22px rgba(165,61,0,0.2)' }}
              >
                <Sparkles size={21} />
              </span>
              <span>
                <span className="block text-xl font-extrabold" style={{ color: 'var(--text-heading)' }}>
                  SoulToConnect
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--text-soft)' }}>
                  Puja &amp; Astrology Services
                </span>
              </span>
            </Link>

            <p className="mt-5 max-w-sm text-sm leading-7" style={{ color: 'var(--text-muted)' }}>
              Discover pujas and astrology services, review verified provider profiles, select available slots, and manage bookings online.
            </p>

            <div
              className="mt-5 inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold"
              style={{ color: 'var(--primary)', background: 'var(--accent-bg)', border: '1px solid var(--accent-border)' }}
            >
              <ShieldCheck size={14} /> Provider verification supported
            </div>
          </div>

          {footerColumns.map((column) => (
            <FooterColumn key={column.title} {...column} />
          ))}
        </div>

        <div
          className="mt-10 flex flex-col items-center justify-between gap-4 border-t pt-6 text-center sm:flex-row sm:text-left"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <p className="text-xs" style={{ color: 'var(--text-soft)' }}>
            © {currentYear} SoulToConnect. All rights reserved.
          </p>
          <p className="text-xs" style={{ color: 'var(--text-soft)' }}>
            Online payments are processed through Razorpay.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
