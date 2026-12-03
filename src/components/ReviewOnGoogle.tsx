import { useEffect, useRef, useState } from "react";
import { BUSINESS } from "../data/business";

interface GoogleReview {
  author: string;
  authorUrl: string | null;
  authorPhoto: string | null;
  rating: number | null;
  text: string;
  when: string;
  url: string | null;
}

type ReviewsData =
  | { available: false }
  | { available: true; rating: number | null; count: number; mapsUrl: string | null; reviews: GoogleReview[] };

const STAR_PATH = "m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z";

function Stars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.max(0, Math.min(1, value - i)); // supports e.g. 4.6
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox="0 0 24 24" className="absolute inset-0 text-white/15" fill="currentColor" aria-hidden>
              <path d={STAR_PATH} />
            </svg>
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <svg width={size} height={size} viewBox="0 0 24 24" className="text-amber-400" fill="currentColor" aria-hidden>
                <path d={STAR_PATH} />
              </svg>
            </span>
          </span>
        );
      })}
    </span>
  );
}

function ReviewButton() {
  return (
    <a
      href={BUSINESS.googleReviewUrl}
      target="_blank"
      rel="noopener noreferrer"
      data-cursor-hover
      className="relative inline-flex shrink-0 items-center gap-3 rounded-full bg-white px-7 py-4 font-sans text-sm font-semibold text-charcoal shadow-lg shadow-black/30 transition-transform hover:scale-105"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="#f5b400" aria-hidden>
        <path d={STAR_PATH} />
      </svg>
      Review us on Google
      <span aria-hidden>&rarr;</span>
    </a>
  );
}

/**
 * Below Happy Clients: Google rating + up to 5 Google reviews (via /api/reviews)
 * and the "Review us on Google" button. Reviews are only requested when the
 * visitor scrolls near this section, to keep Google API usage low. Without
 * reviews (no API key yet, or Google unreachable) it shows just the button band.
 * Google only accepts reviews written on Google itself, so the button opens the
 * business's Google review page; the invitation is open to everyone, per
 * Google's policy.
 */
export default function ReviewOnGoogle() {
  const sectionRef = useRef<HTMLElement>(null);
  const [data, setData] = useState<ReviewsData | null>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        fetch("/api/reviews")
          .then((r) => (r.ok ? r.json() : Promise.reject()))
          .then((d: ReviewsData) => !cancelled && setData(d))
          .catch(() => !cancelled && setData({ available: false }));
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, []);

  const withReviews = data?.available && (data.count > 0 || data.reviews.length > 0) ? data : null;

  return (
    <section ref={sectionRef} id="reviews" className="relative w-full bg-charcoal px-6 pb-20 pt-4 md:pb-28">
      {withReviews ? (
        <div className="relative mx-auto max-w-6xl">
          {/* rating summary */}
          <div className="flex flex-col items-center gap-6 text-center md:flex-row md:items-end md:justify-between md:text-left">
            <div>
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.35em] text-brand-sky/80">
                Google Reviews
              </p>
              <h2 className="mt-4 font-display text-5xl font-black uppercase leading-[0.9] tracking-tight text-ivory sm:text-6xl">
                What our <span className="text-gradient-brand">clients say</span>
              </h2>
            </div>
            {withReviews.rating !== null && (
              <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4">
                <span className="font-display text-5xl font-black leading-none text-ivory">
                  {withReviews.rating.toFixed(1)}
                </span>
                <span className="text-left">
                  <Stars value={withReviews.rating} size={20} />
                  <span className="mt-1 block font-sans text-xs text-ivory-dim">
                    Based on {withReviews.count} Google review{withReviews.count === 1 ? "" : "s"}
                  </span>
                </span>
              </div>
            )}
          </div>

          {/* review cards: swipeable row on phones, grid on larger screens */}
          {withReviews.reviews.length > 0 && (
            <div className="-mx-6 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-2 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3">
              {withReviews.reviews.map((review, i) => (
                <article
                  key={`${review.author}-${i}`}
                  className="flex w-[82%] shrink-0 snap-center flex-col rounded-3xl border border-white/10 bg-charcoal-2 p-6 md:w-auto"
                >
                  <div className="flex items-center gap-3">
                    {review.authorPhoto ? (
                      <img
                        src={review.authorPhoto}
                        alt=""
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-blue/30 font-display text-lg font-bold text-ivory">
                        {review.author.charAt(0)}
                      </span>
                    )}
                    <span className="min-w-0">
                      {review.authorUrl ? (
                        <a
                          href={review.authorUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block truncate font-sans text-sm font-semibold text-ivory hover:text-brand-sky"
                        >
                          {review.author}
                        </a>
                      ) : (
                        <span className="block truncate font-sans text-sm font-semibold text-ivory">{review.author}</span>
                      )}
                      <span className="block font-sans text-xs text-ivory-dim">{review.when}</span>
                    </span>
                  </div>
                  {review.rating !== null && (
                    <div className="mt-4">
                      <Stars value={review.rating} size={16} />
                    </div>
                  )}
                  <p className="mt-3 line-clamp-6 flex-1 font-sans text-sm leading-relaxed text-ivory/85">{review.text}</p>
                  {review.url && (
                    <a
                      href={review.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 font-sans text-xs font-semibold text-brand-sky hover:underline"
                    >
                      Read on Google &rarr;
                    </a>
                  )}
                </article>
              ))}
            </div>
          )}

          {/* actions + required Google credit */}
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <ReviewButton />
            {withReviews.mapsUrl && (
              <a
                href={withReviews.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor-hover
                className="rounded-full border border-white/15 px-7 py-4 font-sans text-sm font-semibold text-ivory transition-colors hover:border-brand-sky/60 hover:text-brand-sky"
              >
                See all reviews
              </a>
            )}
          </div>
          <p className="mt-6 text-center font-sans text-[11px] text-ivory-dim/70">Reviews from Google Maps</p>
        </div>
      ) : (
        // fallback (and while loading): just the invitation band
        <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-6 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-charcoal-2 to-brand-navy/60 px-6 py-12 text-center md:flex-row md:justify-between md:gap-10 md:px-12 md:text-left">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-blue/20 blur-[90px]"
          />
          <div className="relative">
            <div className="flex justify-center md:justify-start">
              <Stars value={5} size={22} />
            </div>
            <h2 className="mt-4 font-display text-3xl font-black uppercase leading-tight tracking-tight text-ivory md:text-4xl">
              Share your <span className="text-gradient-brand">experience</span>
            </h2>
            <p className="mt-2 max-w-md font-sans text-sm text-ivory-dim md:text-base">
              Built with Your Dream? Tell others what it was like &mdash; leave us a review on Google.
            </p>
          </div>
          <ReviewButton />
        </div>
      )}
    </section>
  );
}
