import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  BookOpenCheck,
  CalendarClock,
  CreditCard,
  FileCheck2,
  Gavel,
  KeyRound,
  MessageSquareText,
  RefreshCcw,
  Scale,
  ShieldCheck,
  UserRoundCheck,
} from 'lucide-react';

const LAST_UPDATED = '1 December 2026';

const sections = [
  {
    id: 'acceptance',
    label: 'Acceptance and eligibility',
    title: 'Acceptance and eligibility',
    icon: FileCheck2,
    paragraphs: [
      'These Terms of Use govern access to SoulToConnect, including its website, account features, service catalog, bookings, payments, puja and astrology tools, communications, reviews and provider features.',
      'By creating an account, booking or providing a service, or otherwise using the platform, you agree to these terms and the Privacy Policy. If you do not agree, do not use the platform.',
    ],
    bullets: [
      'You must be legally capable of entering into a contract. A minor may use the platform only with the involvement and permission of a parent or legal guardian.',
      'If you use SoulToConnect for another person, you confirm that you are authorised to provide their information and make the booking.',
      'Providers must also follow the verification, service, availability, delivery, commission and payout requirements shown in their provider workspace.',
    ],
  },
  {
    id: 'accounts',
    label: 'Accounts and security',
    title: 'Accounts and security',
    icon: KeyRound,
    paragraphs: [
      'Registration requires a real name, email address, international-format phone number and password. You are responsible for keeping this information accurate and for activity performed through your account.',
    ],
    bullets: [
      'Do not share passwords, one-time codes or payment credentials with another person.',
      'Contact support promptly if you believe your account or payment information has been misused.',
      'We may restrict or suspend an account when reasonably necessary to address fraud, abuse, security risks, unlawful activity or a material breach of these terms.',
      'An account does not create a transferable cash wallet. Payment history, eligible refund credits and provider earnings records are accounting records, not bank accounts.',
    ],
  },
  {
    id: 'platform-providers',
    label: 'Platform and providers',
    title: 'Platform role and provider verification',
    icon: BadgeCheck,
    paragraphs: [
      'SoulToConnect provides technology for discovering services, reviewing provider profiles, selecting available slots, paying, communicating and tracking delivery. Pandits, astrologers and other providers create offerings and perform the booked services.',
      'A “verified” label means the provider completed the platform review process and was approved based on the information available at that time. It is not a guarantee of a particular outcome, belief, compatibility, service quality or future conduct.',
    ],
    bullets: [
      'Providers are responsible for keeping descriptions, prices, availability, delivery modes and credentials accurate.',
      'Customers should review the offering, provider profile, delivery mode, scheduled time, timezone and any required materials before payment.',
      'For an in-person service, participants remain responsible for lawful access to the location and reasonable personal safety arrangements.',
    ],
  },
  {
    id: 'bookings',
    label: 'Bookings and delivery',
    title: 'Bookings, scheduling and service delivery',
    icon: CalendarClock,
    paragraphs: [
      'Selecting a slot may create a temporary availability hold. A service booking is confirmed only after the payment gateway verifies the payment and the platform records the booking as confirmed.',
    ],
    bullets: [
      'Services may be delivered online or in person, depending on the modes shown for the offering and selected at checkout.',
      'Displayed times may be converted using the timezone stored with the availability slot. Check the final confirmation carefully.',
      'A paid, confirmed booking may be rescheduled before its start time only to a compatible future slot that is still available.',
      'Online call access is limited to paid online bookings that are confirmed or in progress. Users may not share private booking or call access with unauthorised people.',
      'Customers and providers should use booking notifications and the booking page to confirm changes, completion and delivery evidence.',
    ],
  },
  {
    id: 'payments-refunds',
    label: 'Payments and refunds',
    title: 'Payments, cancellations and refunds',
    icon: CreditCard,
    paragraphs: [
      'The checkout displays the amount and currency before payment. Online payments are processed by Razorpay or another gateway identified at checkout. SoulToConnect records gateway references and payment status but does not ask users to provide full card credentials through its contact forms or messages.',
    ],
    bullets: [
      'Customer cancellation of a confirmed service booking currently closes two hours before the scheduled start time. A different cutoff may apply if it is clearly displayed before booking.',
      'A provider may cancel a confirmed booking before it starts. In-progress, completed and already-cancelled bookings cannot be cancelled through the normal booking flow.',
      'When a captured service payment qualifies for cancellation, the platform initiates a full refund through the payment gateway to the original payment method.',
      'Refund status may be requested, pending, processed or failed. Bank and gateway processing times are outside the platform’s direct control. A failed automatic refund is sent for support review rather than treated as completed.',
      'Providers earn the disclosed net amount after platform commission when eligible paid services are completed. Payout records represent earnings and settlement status; the payment provider or banking channel handles the actual transfer.',
    ],
  },
  {
    id: 'content-communications',
    label: 'Content and communications',
    title: 'Reviews, uploads and communications',
    icon: MessageSquareText,
    paragraphs: [
      'Users may submit reviews, contact messages, booking information and service-delivery files such as photos, videos or documents. You retain ownership of content you create, but grant SoulToConnect a limited licence to store, process, display and transmit it as needed to operate, secure and support the relevant feature.',
    ],
    bullets: [
      'Only upload content you own or are authorised to use, and do not expose another person’s confidential or sensitive information without permission.',
      'Reviews must describe genuine experiences and must not be fabricated, misleading, abusive, defamatory or submitted in exchange for an undisclosed incentive.',
      'Booking and account notifications may be delivered in the application or by configured email or messaging services. Delivery may be delayed or unavailable because of external providers.',
      'Do not place passwords, OTPs, full payment-card numbers or similar credentials in reviews, uploads, chats or contact messages.',
    ],
  },
  {
    id: 'acceptable-use',
    label: 'Acceptable use',
    title: 'Prohibited conduct',
    icon: Ban,
    paragraphs: ['You must use SoulToConnect lawfully and in a way that does not harm customers, providers, the platform or third parties.'],
    bullets: [
      'Do not impersonate another person, create fraudulent bookings, manipulate reviews, dispute valid payments dishonestly or provide false verification information.',
      'Do not harass, threaten, discriminate against or exploit another user or provider.',
      'Do not scrape, probe, reverse engineer, overload, bypass access controls, introduce malicious code or interfere with payment, booking, availability or video systems.',
      'Do not use the platform to offer illegal, dangerous or misleading services, or to infringe privacy, publicity, copyright, trademark or other rights.',
    ],
  },
  {
    id: 'disclaimer',
    label: 'Astrology disclaimer',
    title: 'Astrology and spiritual-services disclaimer',
    icon: AlertTriangle,
    paragraphs: [
      'Astrology, kundli, horoscope, compatibility, numerology and similar content reflect traditional, cultural or spiritual interpretive systems. Results are not scientifically guaranteed and no provider or platform output can promise a particular personal, relationship, health, legal, financial or professional outcome.',
      'Platform content and provider consultations are not substitutes for qualified medical, mental-health, legal, tax, financial or emergency advice. Make important decisions using your own judgment and an appropriately licensed professional where required.',
    ],
  },
  {
    id: 'intellectual-property',
    label: 'Intellectual property',
    title: 'Platform intellectual property',
    icon: BookOpenCheck,
    paragraphs: [
      'SoulToConnect’s software, interface, brand assets, original text and platform-created media are protected by applicable intellectual-property laws. Subject to these terms, users receive a limited, revocable, non-exclusive and non-transferable right to use the platform for its intended personal or business-facing provider functions.',
    ],
    bullets: [
      'These terms do not transfer ownership of the platform or another user’s content.',
      'You may keep receipts, booking records and personal results for your own lawful use, but may not resell, copy at scale or misrepresent platform content as your own service.',
      'If you believe content infringes your rights, submit a contact request with enough information to identify the material and your claim.',
    ],
  },
  {
    id: 'availability-liability',
    label: 'Availability and liability',
    title: 'Availability and responsibility',
    icon: ShieldCheck,
    paragraphs: [
      'We aim to keep the platform available and records accurate, but internet, cloud, email, video, payment and other third-party services may be interrupted. We may maintain, correct, secure or change platform features when reasonably necessary.',
      'To the extent permitted by law, SoulToConnect is not responsible for indirect or consequential loss caused solely by reliance on astrological interpretations, unauthorised account use that the user could reasonably have prevented, or failures outside the platform’s reasonable control. Nothing in these terms excludes liability or consumer rights that cannot legally be excluded.',
    ],
  },
  {
    id: 'law-changes',
    label: 'Law, changes and support',
    title: 'Applicable law, updates and support',
    icon: Gavel,
    paragraphs: [
      'These terms are governed by the laws of India. Courts and consumer authorities having competent jurisdiction under applicable law may hear disputes. Before starting formal proceedings, users are encouraged to contact support so the platform can investigate the relevant booking, payment or account record.',
      'We may update these terms when platform features, providers, payment flows or legal requirements change. The revised date will appear on this page. Material changes should be communicated through a reasonable platform notice. Continued use after an update means you accept the revised terms for future use; changes do not remove rights already accrued under applicable law.',
    ],
  },
];

const TermSection = ({ section, index }) => (
  <Motion.section
    id={section.id}
    className="scroll-mt-28 rounded-3xl border p-5 sm:p-7"
    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-soft)', boxShadow: 'var(--shadow-sm)' }}
    initial={{ opacity: 0, y: 14 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-80px' }}
    transition={{ duration: 0.35, delay: Math.min(index * 0.02, 0.12) }}
  >
    <div className="flex items-start gap-4">
      <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl" style={{ background: 'var(--accent-bg)', color: 'var(--primary)' }}>
        {createElement(section.icon, { size: 20, 'aria-hidden': true })}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--primary)' }}>Section {index + 1}</p>
        <h2 className="mt-1 text-xl font-bold sm:text-2xl" style={{ color: 'var(--text-heading)' }}>{section.title}</h2>
      </div>
    </div>

    <div className="mt-5 space-y-4 text-sm leading-7 sm:text-[15px]" style={{ color: 'var(--text-muted)' }}>
      {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {section.bullets?.length > 0 && (
        <ul className="grid gap-3">
          {section.bullets.map((item) => (
            <li key={item} className="flex gap-3">
              <span className="mt-[0.7rem] h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ background: 'var(--primary-light)' }} />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  </Motion.section>
);

const TermsOfUse = () => (
  <main className="min-h-screen" style={{ background: 'var(--bg-soft)', color: 'var(--text)' }}>
    <section className="relative overflow-hidden border-b" style={{ borderColor: 'var(--border-soft)', background: 'var(--bg)' }}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,98,0,0.13), transparent 68%)' }} />
      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <Motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--primary)' }}>Legal information</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-6xl" style={{ color: 'var(--text-heading)' }}>Terms of Use</h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 sm:text-base" style={{ color: 'var(--text-muted)' }}>
            These terms explain how real SoulToConnect accounts, provider services, bookings, payments, cancellations, refunds and platform tools work.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-xs">
            <span className="rounded-full px-3 py-2 font-semibold" style={{ background: 'var(--accent-bg)', color: 'var(--primary)', border: '1px solid var(--accent-border)' }}>Last updated: {LAST_UPDATED}</span>
            <span className="rounded-full px-3 py-2 font-semibold" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border-soft)' }}>Applies to customers and providers</span>
          </div>
        </Motion.div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {[
          { icon: UserRoundCheck, title: 'Real accounts', text: 'Use accurate identity and contact information.' },
          { icon: CreditCard, title: 'Payment-linked booking', text: 'A service is confirmed after payment verification.' },
          { icon: RefreshCcw, title: 'Tracked refunds', text: 'Eligible refunds retain a visible gateway status.' },
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border p-4" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-soft)' }}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ color: 'var(--primary)', background: 'var(--accent-bg)' }}>{createElement(item.icon, { size: 17, 'aria-hidden': true })}</span>
            <h2 className="mt-3 text-sm font-bold" style={{ color: 'var(--text-heading)' }}>{item.title}</h2>
            <p className="mt-1 text-xs leading-6" style={{ color: 'var(--text-muted)' }}>{item.text}</p>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24">
          <nav aria-label="Terms sections" className="rounded-3xl border p-3" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-soft)' }}>
            <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--text-soft)' }}>On this page</p>
            {sections.map((section) => (
              <a key={section.id} href={`#${section.id}`} className="block rounded-xl px-3 py-2 text-xs font-semibold transition-colors hover:bg-[var(--accent-bg)] hover:text-[var(--primary)]" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>
                {section.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 rounded-2xl p-4 text-xs leading-6" style={{ background: 'var(--accent-bg)', color: 'var(--text-muted)', border: '1px solid var(--accent-border)' }}>
            <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--text-heading)' }}><Scale size={15} style={{ color: 'var(--primary)' }} /> Consumer rights</div>
            <p className="mt-2">Nothing in these terms removes rights that applicable consumer law does not allow a business to exclude.</p>
          </div>
        </aside>

        <div className="grid gap-5">
          {sections.map((section, index) => <TermSection key={section.id} section={section} index={index} />)}

          <section className="rounded-3xl p-6 text-white sm:p-8" style={{ background: 'linear-gradient(135deg, var(--primary-dark), var(--primary))' }}>
            <h2 className="text-xl font-bold sm:text-2xl">Questions or a dispute?</h2>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-white/80">Use the support form and include the relevant booking, order or payment reference. Do not include passwords, OTPs or full payment-card details.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/contact" className="rounded-full bg-white px-5 py-2.5 text-sm font-bold" style={{ color: 'var(--primary)', textDecoration: 'none' }}>Contact support</Link>
              <Link to="/privacy" className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-bold text-white" style={{ textDecoration: 'none' }}>Read Privacy Policy</Link>
            </div>
          </section>
        </div>
      </div>
    </section>
  </main>
);

export default TermsOfUse;
