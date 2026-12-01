import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ChevronDown, MessageSquareText, ShieldCheck } from 'lucide-react';

const containerClass = 'mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8';
const focusRingClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]';

const faqItems = [
  {
    question: 'What does a verified provider mean?',
    answer: 'A verified label means the provider completed the platform review process and was approved using the information available at that time. You should still review the provider profile, offering details, delivery mode and customer feedback before booking.',
  },
  {
    question: 'When is my service booking confirmed?',
    answer: 'Selecting a slot creates a temporary hold. The booking becomes confirmed only after the payment gateway verifies the payment and SoulToConnect successfully records the booking against that slot.',
  },
  {
    question: 'How do cancellations and refunds work?',
    answer: 'Customer cancellation currently closes two hours before the scheduled start. Eligible captured payments are refunded through the original payment method. Refunds can remain pending while the gateway or bank processes them, and failed automatic refunds are sent for support review.',
  },
  {
    question: 'Can I reschedule a booking?',
    answer: 'A paid, confirmed booking can be moved before its start time when the same provider has another compatible future slot available. The original slot is released after the replacement slot is secured.',
  },
  {
    question: 'Are services online or in person?',
    answer: 'That depends on the offering. The service page shows the supported delivery modes. Online calls are available only for paid online bookings that are confirmed or in progress; in-person bookings require a service address.',
  },
  {
    question: 'Are astrology results professional advice?',
    answer: 'No. Astrology, kundli, horoscope and compatibility results are traditional interpretive tools and are not guaranteed predictions or substitutes for qualified medical, legal, financial or mental-health advice.',
  },
];

const FaqSection = () => {
  const reduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <section id="faq" className="bg-[var(--bg)] py-16 md:py-24">
      <div className={`${containerClass} grid items-start gap-10 min-[761px]:grid-cols-[minmax(260px,0.72fr)_minmax(0,1.28fr)] min-[761px]:gap-[clamp(2rem,7vw,5.5rem)]`}>
        <div className="min-[761px]:sticky min-[761px]:top-24">
          <p className="mb-3 text-sm font-extrabold uppercase tracking-[0.16em] text-[var(--primary)]">Help and policies</p>
          <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.04em] text-[var(--text-heading)] sm:text-4xl">Frequently asked questions</h2>
          <p className="mt-3 text-base leading-7 text-[var(--text-muted)]">Clear answers about provider review, booking confirmation, delivery, cancellation and refunds.</p>

          <div className="mt-6 flex gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-soft)] p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-bg)] text-[var(--primary)]" aria-hidden="true">
              <MessageSquareText size={20} />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-[var(--text-heading)]">Need help with a specific record?</h3>
              <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">Send the booking, order or payment reference through the support form.</p>
              <Link to="/contact" className={`mt-3 inline-flex items-center gap-2 rounded text-sm font-extrabold text-[var(--primary)] hover:underline hover:underline-offset-4 ${focusRingClass}`}>
                Contact support <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <Link to="/terms" className={`mt-4 inline-flex items-center gap-2 rounded text-sm font-extrabold text-[var(--primary)] hover:underline hover:underline-offset-4 ${focusRingClass}`}>
            <ShieldCheck size={16} aria-hidden="true" /> Read the complete Terms of Use
          </Link>
        </div>

        <div className="border-t border-[var(--border-soft)]">
          {faqItems.map((item, index) => {
            const isOpen = activeIndex === index;
            const buttonId = `home-faq-button-${index}`;
            const panelId = `home-faq-panel-${index}`;

            return (
              <article key={item.question} className="border-b border-[var(--border-soft)]">
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setActiveIndex(isOpen ? null : index)}
                    className={`group flex w-full items-center justify-between gap-4 rounded-md px-1 py-5 text-left text-base font-extrabold text-[var(--text-heading)] ${focusRingClass}`}
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      size={19}
                      className={`shrink-0 text-[var(--text-soft)] transition duration-200 group-hover:text-[var(--primary)] motion-reduce:transition-none ${isOpen ? 'rotate-180 text-[var(--primary)]' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <Motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                      animate={reduceMotion ? undefined : { height: 'auto', opacity: 1 }}
                      exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      <p className="pb-5 pl-1 pr-8 text-base leading-7 text-[var(--text-muted)]">{item.answer}</p>
                    </Motion.div>
                  )}
                </AnimatePresence>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default FaqSection;
