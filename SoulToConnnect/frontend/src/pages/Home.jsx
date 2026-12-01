import { createElement, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Heart,
  MessageSquareText,
  Orbit,
  ReceiptText,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  UserRoundCheck,
  Users,
  Video,
} from 'lucide-react';
import FaqSection from './FaqSection';
import Testimonials from './TestimonialCard';
import ServicesSection from './ServicesSection';
import panditImage from '../assets/frontPandit.jpg';
import faceReadingImage from '../assets/images/face-reading.jpg';
import numerologyImage from '../assets/images/numerology.jpg';
import palmistryImage from '../assets/images/palmistry.jpg';
import tarotImage from '../assets/images/tarot-reading.jpg';
import vastuImage from '../assets/images/vastu-shastra.jpg';
import vedicImage from '../assets/images/vedic-astrology.jpg';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const containerClass = 'mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8';
const focusRingClass = 'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(255,98,0,0.24)] focus-visible:ring-offset-2';
const iconBoxClass = 'grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)] text-[var(--primary)]';

const quickActions = [
  { to: '/services', icon: Search, title: 'Explore services', description: 'Compare real offerings from verified providers.' },
  { to: '/pooja', icon: CalendarDays, title: 'Book a puja', description: 'Find available puja services and suitable slots.' },
  { to: '/astrologerList', icon: Users, title: 'Browse experts', description: 'Review experience, specialties and ratings.' },
];

const bookingSteps = [
  { icon: Search, number: '01', title: 'Explore', description: 'Choose a puja or astrology service from the live catalog.' },
  { icon: UserRoundCheck, number: '02', title: 'Select', description: 'Review the provider, delivery mode and available time slot.' },
  { icon: CreditCard, number: '03', title: 'Pay securely', description: 'Complete checkout through the integrated payment gateway.' },
  { icon: CheckCircle2, number: '04', title: 'Track delivery', description: 'Follow confirmation, service progress, proof and completion.' },
];

const expertCategories = [
  { slug: 'vedic-astrology', name: 'Vedic Astrology', specialty: 'Vedic Astrology', image: vedicImage },
  { slug: 'tarot-reading', name: 'Tarot Reading', specialty: 'Tarot', image: tarotImage },
  { slug: 'numerology', name: 'Numerology', specialty: 'Numerology', image: numerologyImage },
  { slug: 'vastu-shastra', name: 'Vastu Shastra', specialty: 'Vastu', image: vastuImage },
  { slug: 'palmistry', name: 'Palmistry', specialty: 'Palmistry', image: palmistryImage },
  { slug: 'face-reading', name: 'Face Reading', specialty: 'Face Reading', image: faceReadingImage },
];

const tools = [
  { to: '/kundli', icon: Orbit, title: 'Janam Kundli', description: 'Generate a chart from birth details.' },
  { to: '/kundli-matching', icon: Heart, title: 'Kundli Matching', description: 'Compare two charts using Ashtakoota scoring.' },
  { to: '/horoscopepage', icon: CalendarDays, title: 'Daily Horoscope', description: 'Read sign-based daily interpretations.' },
  { to: '/love-calculator', icon: Sparkles, title: 'Love Calculator', description: 'Try a light-hearted name compatibility tool.' },
];

const trustFeatures = [
  { icon: ShieldCheck, title: 'Provider review', description: 'Only approved provider profiles can publish catalog offerings.' },
  { icon: Clock3, title: 'Real availability', description: 'Booking uses provider-created slots with conflict prevention.' },
  { icon: CreditCard, title: 'Payment-linked confirmation', description: 'Bookings are confirmed only after payment verification.' },
  { icon: ReceiptText, title: 'Traceable activity', description: 'Track payments, refunds, notifications and service delivery.' },
];

const formatCount = (value) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value) || 0);

const Reveal = ({ children, className = '', delay = 0 }) => {
  const reduceMotion = useReducedMotion();
  return (
    <Motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.38, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Motion.div>
  );
};

const Eyebrow = ({ children, light = false }) => (
  <p className={`mb-2 text-sm font-extrabold uppercase tracking-[0.14em] ${light ? 'text-orange-200' : 'text-[var(--primary)]'}`}>
    {children}
  </p>
);

const SectionHeading = ({ eyebrow, title, description, action }) => (
  <div className="flex flex-col items-start gap-3 mb-8 md:flex-row md:items-end md:justify-between md:gap-8">
    <div>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.04em] text-[var(--text-heading)] sm:text-4xl lg:text-5xl">{title}</h2>
      {description && <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-muted)]">{description}</p>}
    </div>
    {action}
  </div>
);

const Home = () => {
  const [publicData, setPublicData] = useState({ stats: {}, categoryCounts: {}, recentReviews: [] });
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    const loadSummary = async () => {
      try {
        const response = await fetch(`${API_URL}/api/public/summary`, { signal: controller.signal });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Unable to load platform statistics');
        setPublicData({
          stats: data.stats || {},
          categoryCounts: data.categoryCounts || {},
          recentReviews: data.recentReviews || [],
        });
      } catch (error) {
        if (error.name !== 'AbortError') setSummaryError(error.message);
      } finally {
        if (!controller.signal.aborted) setSummaryLoading(false);
      }
    };

    loadSummary();
    return () => controller.abort();
  }, []);

  const stats = publicData.stats || {};
  const statItems = [
    { icon: Users, label: 'Registered customers', value: formatCount(stats.customers) },
    { icon: Award, label: 'Verified experts', value: formatCount(stats.verifiedExperts) },
    { icon: CalendarCheck2, label: 'Completed services', value: formatCount(stats.completedConsultations) },
    { icon: Star, label: 'Average rating', value: stats.reviewCount ? `${Number(stats.averageRating || 0).toFixed(1)} / 5` : 'No ratings yet' },
  ];

  const primaryActionClass = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[image:var(--gradient-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(165,61,0,0.16)] transition hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none ${focusRingClass}`;
  const secondaryActionClass = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-5 py-3 text-sm font-extrabold text-[var(--text-heading)] transition hover:-translate-y-0.5 hover:border-[var(--accent-border)] motion-reduce:transform-none motion-reduce:transition-none ${focusRingClass}`;

  return (
    <main className="overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <section className="border-b border-[var(--border-soft)] bg-[var(--bg-soft)] pb-16 pt-28 lg:pb-20 lg:pt-12">
        <div className={`${containerClass} grid items-center gap-10 lg:grid-cols-[minmax(0,1.06fr)_minmax(360px,0.94fr)] lg:gap-16`}>
          <Reveal>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-bg)] px-3 py-2 text-sm font-bold text-[var(--primary)]">
              <ShieldCheck size={16} /> Verified-provider service platform
            </div>
            <h1 className="mt-5 max-w-3xl text-[clamp(2.5rem,5.6vw,4.9rem)] font-[850] leading-[1.03] tracking-[-0.055em] text-[var(--text-heading)]">
              Book trusted puja and astrology services with confidence.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-[var(--text-muted)] lg:text-lg">
              Compare services, review approved providers, choose a real available slot and manage payment, delivery and support from one account.
            </p>
            <div className="flex flex-col gap-3 mt-7 sm:flex-row sm:flex-wrap">
              <Link to="/services" className={primaryActionClass}>Explore services <ArrowRight size={16} /></Link>
              <Link to="/pooja" className={secondaryActionClass}>Browse pujas</Link>
            </div>
            <div className="mt-6 flex flex-col gap-3 text-sm font-semibold text-[var(--text-muted)] sm:flex-row sm:flex-wrap sm:gap-x-5">
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-[var(--primary)]" /> Verified providers</span>
              <span className="inline-flex items-center gap-2"><Video size={16} className="text-[var(--primary)]" /> Online or in person</span>
              <span className="inline-flex items-center gap-2"><CreditCard size={16} className="text-[var(--primary)]" /> Secure checkout</span>
            </div>
          </Reveal>

          <Reveal className="w-full max-w-xl mx-auto" delay={0.08}>
            <div className="group relative aspect-[4/4.25] overflow-hidden rounded-[1.75rem] border border-[var(--border-soft)] bg-[var(--bg-elevated)]">
              <img src={panditImage} alt="Pandit available through SoulToConnect" className="size-full object-cover transition duration-500 group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none" />
              <div className="absolute flex items-center gap-3 p-4 border inset-x-3 bottom-3 rounded-2xl border-white/70 bg-white/90 backdrop-blur-md sm:inset-x-4 sm:bottom-4">
                <ShieldCheck size={22} className="shrink-0 text-[var(--primary)]" />
                <div>
                  <strong className="block text-sm font-extrabold text-[var(--text-heading)]">Provider profiles reviewed</strong>
                  <span className="mt-1 block text-sm leading-5 text-[var(--text-muted)]">View credentials and service details before booking.</span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-b border-[var(--border-soft)] bg-[var(--bg-elevated)]" aria-label="Live platform statistics">
        <div className={`${containerClass} grid grid-cols-2 gap-px overflow-hidden bg-[var(--border-soft)] lg:grid-cols-4`}>
          {statItems.map((item) => (
            <div key={item.label} className="flex min-h-24 items-center gap-3 bg-[var(--bg-elevated)] px-3 py-5 sm:px-5">
              <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-bg)] text-[var(--primary)] sm:grid">
                {createElement(item.icon, { size: 18, 'aria-hidden': true })}
              </span>
              <div>
                <strong className="block text-lg font-extrabold leading-tight text-[var(--text-heading)] sm:text-xl">{summaryLoading ? '—' : item.value}</strong>
                <span className="mt-1 block text-sm text-[var(--text-muted)]">{item.label}</span>
              </div>
            </div>
          ))}
        </div>
        {summaryError && <p className="px-4 py-2 text-center text-sm text-[var(--text-muted)]" role="status">Live statistics are temporarily unavailable.</p>}
      </section>

      <section className="py-16 md:py-24">
        <div className={containerClass}>
          <Reveal><SectionHeading eyebrow="Start here" title="What would you like to do?" description="Use the shortest path to the service or tool you need." /></Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((item, index) => (
              <Reveal key={item.to} delay={index * 0.035}>
                <Link to={item.to} className={`group block h-full rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 transition hover:-translate-y-1 hover:border-[var(--accent-border)] hover:bg-[#fffdfb] motion-reduce:transform-none motion-reduce:transition-none ${focusRingClass}`}>
                  <span className={iconBoxClass}>{createElement(item.icon, { size: 21, 'aria-hidden': true })}</span>
                  <h3 className="mt-4 text-base font-extrabold text-[var(--text-heading)]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{item.description}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-extrabold text-[var(--primary)]">Open <ArrowRight size={14} className="transition-transform group-hover:translate-x-1 motion-reduce:transform-none motion-reduce:transition-none" /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[var(--border-soft)] bg-[var(--bg-soft)] py-16 md:py-24">
        <div className={containerClass}>
          <Reveal><SectionHeading eyebrow="Simple booking" title="From discovery to completion" description="A clear booking flow with payment-linked confirmation and service tracking." /></Reveal>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
            {bookingSteps.map((step, index) => (
              <li key={step.number} className="relative rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 lg:rounded-none lg:border-0 lg:bg-transparent lg:pr-10">
                <span className="mb-3 block text-sm font-extrabold tracking-[0.12em] text-[var(--text-soft)]">{step.number}</span>
                <span className={iconBoxClass}>{createElement(step.icon, { size: 20, 'aria-hidden': true })}</span>
                <h3 className="mt-4 text-base font-extrabold text-[var(--text-heading)]">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{step.description}</p>
                {index < bookingSteps.length - 1 && <ArrowRight className="absolute right-3 top-1/2 hidden -translate-y-1/2 text-[var(--text-soft)] lg:block" size={18} aria-hidden="true" />}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <ServicesSection />

      <section className="py-16 md:py-24">
        <div className={containerClass}>
          <Reveal>
            <SectionHeading
              eyebrow="Expertise"
              title="Browse experts by specialty"
              description="Category totals come from currently verified expert profiles."
              action={<Link to="/astrologerList" className={`inline-flex items-center gap-1 text-sm font-extrabold text-[var(--primary)] ${focusRingClass}`}>View all experts <ArrowRight size={14} /></Link>}
            />
          </Reveal>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {expertCategories.map((category, index) => (
              <Reveal key={category.slug} delay={index * 0.03}>
                <Link to={`/category/${category.slug}`} className={`group grid grid-cols-[96px_minmax(0,1fr)] items-center overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] transition hover:-translate-y-0.5 hover:border-[var(--accent-border)] motion-reduce:transform-none motion-reduce:transition-none ${focusRingClass}`}>
                  <img src={category.image} alt="" loading="lazy" className="h-24 w-24 object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none" />
                  <div className="p-4">
                    <h3 className="text-base font-extrabold text-[var(--text-heading)]">{category.name}</h3>
                    <p className="mt-1 text-sm text-[var(--text-muted)]">{summaryLoading ? 'Checking availability…' : `${formatCount(publicData.categoryCounts?.[category.specialty])} verified ${Number(publicData.categoryCounts?.[category.specialty] || 0) === 1 ? 'expert' : 'experts'}`}</p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[var(--border-soft)] bg-[var(--bg-soft)] py-16 md:py-24">
        <div className={`${containerClass} grid items-start gap-10 lg:grid-cols-[minmax(260px,0.75fr)_minmax(0,1.25fr)] lg:gap-16`}>
          <Reveal>
            <SectionHeading eyebrow="Self-service tools" title="Explore astrology tools" description="Generate informational results from the details you provide. These tools do not replace professional advice." />
            <Link to="/astrology-guide" className={`inline-flex items-center gap-1 text-sm font-extrabold text-[var(--primary)] ${focusRingClass}`}>Read the astrology guide <ArrowRight size={14} /></Link>
          </Reveal>
          <div className="grid gap-4 md:grid-cols-2">
            {tools.map((tool, index) => (
              <Reveal key={tool.to} delay={index * 0.035}>
                <Link to={tool.to} className={`group grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent-border)] motion-reduce:transform-none motion-reduce:transition-none ${focusRingClass}`}>
                  <span className={iconBoxClass}>{createElement(tool.icon, { size: 20, 'aria-hidden': true })}</span>
                  <div><h3 className="text-base font-extrabold text-[var(--text-heading)]">{tool.title}</h3><p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">{tool.description}</p></div>
                  <ArrowRight size={15} className="text-[var(--text-soft)] transition-transform group-hover:translate-x-1 motion-reduce:transform-none motion-reduce:transition-none" aria-hidden="true" />
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className={containerClass}>
          <Reveal><SectionHeading eyebrow="Built for trust" title="Useful safeguards at every step" description="The platform keeps discovery, booking, payment and completion connected." /></Reveal>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {trustFeatures.map((feature, index) => (
              <Reveal key={feature.title} delay={index * 0.035}>
                <article className="h-full rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5">
                  <span className={iconBoxClass}>{createElement(feature.icon, { size: 21, 'aria-hidden': true })}</span>
                  <h3 className="mt-4 text-base font-extrabold text-[var(--text-heading)]">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{feature.description}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <Testimonials testimonials={publicData.recentReviews || []} />
      <FaqSection />

      <section className="bg-[var(--bg-soft)] pb-16 md:pb-24">
        <div className={containerClass}>
          <Reveal className="flex flex-col items-start justify-between gap-8 rounded-3xl bg-[var(--primary-dark)] p-6 sm:p-8 lg:flex-row lg:items-center lg:p-10">
            <div>
              <Eyebrow light>Ready when you are</Eyebrow>
              <h2 className="max-w-3xl text-3xl font-extrabold leading-tight tracking-[-0.04em] text-white sm:text-4xl">Find a service that fits your needs and schedule.</h2>
              <p className="max-w-2xl mt-3 text-base leading-7 text-white/75">Review real catalog details and available providers before making a payment.</p>
            </div>
            <div className="flex flex-col w-full gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
              <Link to="/services" className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-extrabold text-[var(--primary-dark)] transition hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none ${focusRingClass}`}>Browse services <ArrowRight size={15} /></Link>
              <Link to="/contact" className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/30 px-5 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-white/10 motion-reduce:transform-none motion-reduce:transition-none ${focusRingClass}`}><MessageSquareText size={15} /> Contact support</Link>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  );
};

export default Home;
