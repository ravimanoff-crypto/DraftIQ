import { Link, useLocation } from 'react-router-dom';
import { Maximize2, MessageSquare, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCareerCoach } from '../context/CareerCoachContext';
import { CareerCoachPanel } from './CareerCoachPanel';

/**
 * Floating Career Coach trigger button and popover panel rendered on app pages.
 * Hidden on /coach itself to avoid duplicating the full-page experience.
 */
export function CareerCoachWidget() {
  const location = useLocation();
  const prefersReduced = useReducedMotion();
  const { widgetOpen, setWidgetOpen } = useCareerCoach();

  if (location.pathname === '/coach') {
    return null;
  }

  return (
    <div className="no-print fixed bottom-20 right-4 z-40 flex flex-col items-end gap-3 lg:bottom-6 lg:right-6">
      <AnimatePresence>
        {widgetOpen && (
          <motion.section
            role="dialog"
            aria-label="Career Coach widget"
            initial={prefersReduced ? false : { opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="flex w-[calc(100vw-32px)] max-w-[400px] flex-col overflow-hidden rounded-[22px] border border-[var(--color-border)] bg-[var(--color-card)] shadow-lg"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-highlight-bg)] px-4 py-3 text-[var(--color-highlight-text)]">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="truncate text-[14px] font-semibold text-[var(--color-highlight-text)]">
                    Career Coach
                  </h2>
                  <p className="truncate text-[11px] text-[var(--color-highlight-muted)]">
                    BYOK Gemini · Career-only
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  to="/coach"
                  onClick={() => setWidgetOpen(false)}
                  aria-label="Open full Career Coach page"
                  title="Expand to full page"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-current/25 text-current hover:opacity-80"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setWidgetOpen(false)}
                  aria-label="Close Career Coach"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-current/25 text-current hover:opacity-80 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <CareerCoachPanel compact />
          </motion.section>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setWidgetOpen((prev) => !prev)}
        aria-expanded={widgetOpen}
        aria-label={widgetOpen ? 'Close Career Coach' : 'Open Career Coach'}
        className="inline-flex h-11 w-11 items-center justify-center gap-2 rounded-full bg-[var(--color-inverse-bg)] text-[13px] font-medium text-[var(--color-inverse-text)] shadow-lg cursor-pointer transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] sm:h-12 sm:w-auto sm:px-4"
      >
        {widgetOpen ? (
          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">Career Coach</span>
      </button>
    </div>
  );
}
