import { motion as Motion, useReducedMotion } from 'framer-motion';
import { Quote, Star } from 'lucide-react';

const containerClass = 'mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8';

const Testimonials = ({ testimonials = [] }) => {
  const reduceMotion = useReducedMotion();
  const reviews = testimonials.slice(0, 3);
  if (reviews.length === 0) return null;

  return (
    <section className="border-y border-[var(--border-soft)] bg-[var(--bg-soft)] py-16 md:py-24">
      <div className={containerClass}>
        <div className="mb-8 max-w-2xl md:mb-10">
          <p className="mb-3 text-sm font-extrabold uppercase tracking-[0.16em] text-[var(--primary)]">Verified feedback</p>
          <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.04em] text-[var(--text-heading)] sm:text-4xl">Recent customer reviews</h2>
          <p className="mt-3 text-base leading-7 text-[var(--text-muted)]">Reviews can be submitted only for completed, paid services.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {reviews.map((review, index) => {
            const customerName = review.customer?.name || 'Customer';
            const rating = Math.max(0, Math.min(5, Number(review.rating) || 0));

            return (
              <Motion.article
                key={review.id || `${customerName}-${index}`}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.34, delay: index * 0.04 }}
                className="relative rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 sm:p-6"
              >
                <Quote size={25} className="absolute right-5 top-5 text-[var(--accent-border)]" aria-hidden="true" />
                <div className="flex items-center gap-3 pr-10">
                  {review.customer?.profilePicture ? (
                    <img className="h-11 w-11 shrink-0 rounded-full object-cover" src={review.customer.profilePicture} alt="" loading="lazy" />
                  ) : (
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--accent-bg)] text-base font-extrabold text-[var(--primary)]" aria-hidden="true">
                      {customerName.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-extrabold text-[var(--text-heading)]">{customerName}</h3>
                    <p className="mt-0.5 truncate text-sm text-[var(--text-soft)]">{review.serviceName || 'Completed service'}</p>
                  </div>
                </div>
                <div className="mt-4 flex gap-1" aria-label={`${rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, starIndex) => (
                    <Star
                      key={starIndex}
                      size={16}
                      className={starIndex < rating ? 'fill-amber-600 text-amber-600' : 'text-[var(--border-soft)]'}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">{review.text || 'Rating submitted without a written comment.'}</p>
              </Motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
