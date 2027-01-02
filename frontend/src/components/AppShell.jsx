import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Briefcase,
  ChevronDown,
  ClipboardList,
  Compass,
  FileEdit,
  FileText,
  FlaskConical,
  LayoutGrid,
  Mail,
  MessageSquare,
  Mic,
  Moon,
  ScanSearch,
  Settings,
  Sun,
  Target,
  TrendingUp,
} from 'lucide-react';
import { BRAND_INITIAL, BRAND_NAME } from '../config/brand';
import { useSettings } from '../context/SettingsContext';
import { useTheme } from '../context/ThemeContext';
import { CareerCoachWidget } from './CareerCoachWidget';
import { Tooltip } from './Tooltip';

/**
 * Full list of all 12 implemented workspace sections plus Career Coach (zero dead links).
 */
export const WORKSPACE_NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutGrid, primary: true },
  { to: '/resume', label: 'My Resume', shortLabel: 'Resume', icon: FileText, primary: true },
  { to: '/analysis', label: 'Analysis', shortLabel: 'Analysis', icon: ScanSearch, primary: true },
  { to: '/jobs', label: 'Find Jobs', shortLabel: 'Jobs', icon: Briefcase, primary: true },
  { to: '/tracker', label: 'Application Tracker', shortLabel: 'Tracker', icon: ClipboardList, primary: true },
  { to: '/coach', label: 'Coach', shortLabel: 'Coach', icon: MessageSquare, primary: true },
  { to: '/job-match', label: 'Job Match', shortLabel: 'Match', icon: Target, primary: false },
  { to: '/editor', label: 'Resume Editor', shortLabel: 'Editor', icon: FileEdit, primary: false },
  { to: '/cover-letter', label: 'Cover Letter', shortLabel: 'Letter', icon: Mail, primary: false },
  { to: '/interview', label: 'Mock Interview', shortLabel: 'Interview', icon: Mic, primary: false },
  { to: '/roadmap', label: 'Skill Gap & Roadmap', shortLabel: 'Roadmap', icon: Compass, primary: false },
  { to: '/progress', label: 'Progress', shortLabel: 'Progress', icon: TrendingUp, primary: false },
  { to: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, primary: false },
];

export function AppShell({
  title,
  subtitle,
  showGreeting = false,
  headerRight,
  statRow,
  showRail = true,
  children,
}) {
  const { isDark, toggleTheme } = useTheme();
  const { initials } = useSettings();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 72, right: 24 });
  const moreRef = useRef(null);
  const moreMenuRef = useRef(null);
  const mobileNavRef = useRef(null);

  const primaryItems = WORKSPACE_NAV_ITEMS.filter((i) => i.primary);
  const secondaryItems = WORKSPACE_NAV_ITEMS.filter((i) => !i.primary);
  const isSecondaryActive = secondaryItems.some((i) => i.to === location.pathname);

  useEffect(() => {
    setMoreOpen(false);
    const activeEl = mobileNavRef.current?.querySelector('[aria-current="page"]');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const updatePos = () => {
      const rect = moreRef.current?.getBoundingClientRect();
      if (rect) {
        setMenuPos({
          top: rect.bottom + 10,
          right: Math.max(12, window.innerWidth - rect.right),
        });
      }
    };
    updatePos();
    const onDocClick = (e) => {
      if (
        moreRef.current &&
        !moreRef.current.contains(e.target) &&
        (!moreMenuRef.current || !moreMenuRef.current.contains(e.target))
      ) {
        setMoreOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', updatePos);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updatePos);
    };
  }, [moreOpen]);

  return (
    <div className="app-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[var(--color-inverse-bg)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--color-inverse-text)] focus:shadow-lg"
      >
        Skip to main content
      </a>
      <div className="app-shell flex flex-col gap-5 lg:gap-6">
        {/* Floating Top Bar */}
        <header className="flex items-center justify-between gap-3">
          <Link
            to="/dashboard"
            className="inline-flex shrink-0 items-center gap-2.5 text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] rounded-full pr-1"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-sm font-semibold tracking-tight shadow-sm"
            >
              {BRAND_INITIAL}
            </span>
            <span className="text-[15px] font-semibold tracking-tight">{BRAND_NAME}</span>
          </Link>

          {/* Center: 6 crisp primary links with sliding active pill + portal Level 3 "More" menu */}
          <nav
            aria-label="Primary navigation"
            className="isolate hidden md:flex items-center gap-0.5 rounded-full border border-[var(--color-nav-border)] bg-[var(--color-nav-bg)] p-1 shadow-sm"
          >
            {primaryItems.map(({ to, shortLabel, label }) => {
              const isActive = location.pathname === to;
              return (
                <NavLink
                  key={to}
                  to={to}
                  title={label}
                  className={[
                    'relative rounded-full px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors duration-200',
                    isActive
                      ? 'text-[var(--color-nav-active-text)]'
                      : 'text-[var(--color-nav-muted)] hover:text-[var(--color-nav-text)]',
                  ].join(' ')}
                >
                  {isActive && (
                    <motion.span
                      layoutId="shell-nav-pill"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 z-0 rounded-full bg-[var(--color-nav-active-bg)] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{shortLabel || label}</span>
                </NavLink>
              );
            })}

            <div ref={moreRef} className="relative">
              <button
                type="button"
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                onClick={() => setMoreOpen((prev) => !prev)}
                className={[
                  'relative inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-200',
                  isSecondaryActive
                    ? 'text-[var(--color-nav-active-text)]'
                    : 'text-[var(--color-nav-muted)] hover:text-[var(--color-nav-text)]',
                ].join(' ')}
              >
                {isSecondaryActive && (
                  <motion.span
                    layoutId="shell-nav-pill"
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 z-0 rounded-full bg-[var(--color-nav-active-bg)] shadow-sm"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1">
                  <span>More</span>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            </div>
          </nav>

          {/* Right: 40px white circular icon buttons + circular initials avatar */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/analysis?sample=1"
              aria-label="Open sample preview"
              title="Sample preview"
              className="ui-icon-btn hidden sm:inline-flex h-10 w-10"
            >
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Light theme' : 'Dark theme'}
              className="ui-icon-btn h-10 w-10"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <Link
              to="/settings"
              aria-label="Open settings"
              title="Settings"
              className="ui-icon-btn hidden sm:inline-flex h-10 w-10"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/settings"
              aria-label={`Profile and settings (${initials})`}
              title="Profile & settings"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-xs font-semibold tracking-wide shadow-sm transition-transform duration-200 hover:scale-105 active:scale-95"
            >
              {initials}
            </Link>
          </div>
        </header>

        {/* Page Header */}
        {(title || statRow) && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0 space-y-1">
                {title && (
                  <h1
                    className={
                      showGreeting
                        ? 'text-[30px] sm:text-[40px] font-normal tracking-[-0.03em] leading-[1.1] text-[var(--color-text)]'
                        : 'text-[26px] sm:text-[34px] font-normal tracking-[-0.03em] leading-[1.15] text-[var(--color-text)]'
                    }
                  >
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="text-[13px] text-[var(--color-text-muted)] max-w-2xl leading-relaxed">
                    {subtitle}
                  </p>
                )}
              </div>
              {headerRight && <div className="flex shrink-0 items-center gap-2">{headerRight}</div>}
            </div>
            {statRow}
          </div>
        )}

        {/* Workspace body: 44px stacked icon rail (desktop) + main content */}
        <div className="flex flex-1 min-w-0 gap-5">
          {showRail && (
            <aside
              aria-label="Quick navigation rail"
              className="hidden lg:flex lg:w-[44px] lg:shrink-0 lg:flex-col lg:gap-2 lg:pt-1"
            >
              {WORKSPACE_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <Tooltip key={to} label={label} side="right">
                  <NavLink
                    to={to}
                    aria-label={label}
                    className={({ isActive }) =>
                      ['ui-icon-btn h-11 w-11', isActive ? 'ui-icon-btn-active' : '']
                        .filter(Boolean)
                        .join(' ')
                    }
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </NavLink>
                </Tooltip>
              ))}

              <div aria-hidden="true" className="mx-auto my-1 h-px w-5 bg-[var(--color-divider)]" />

              <Tooltip label="Sample preview" side="right">
                <Link
                  to="/analysis?sample=1"
                  aria-label="Sample preview"
                  className="ui-icon-btn h-11 w-11"
                >
                  <FlaskConical className="h-[18px] w-[18px]" aria-hidden="true" />
                </Link>
              </Tooltip>

              <Tooltip label={isDark ? 'Light theme' : 'Dark theme'} side="right">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isDark ? 'Switch to light theme rail' : 'Switch to dark theme rail'}
                  className="ui-icon-btn h-11 w-11"
                >
                  {isDark ? (
                    <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
                  ) : (
                    <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
                  )}
                </button>
              </Tooltip>
            </aside>
          )}

          <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">
            {children}
          </main>
        </div>
      </div>

      {/* Level 3 portal dropdown menu (outside shell so 40px blur samples the entire page) */}
      {moreOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={moreMenuRef}
            role="menu"
            aria-label="More workspace tools"
            style={{ top: menuPos.top, right: menuPos.right }}
            className="glass-overlay ui-modal-enter fixed z-50 w-52 rounded-[20px] p-1.5"
          >
            {secondaryItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                role="menuitem"
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-[13px] font-medium transition-colors',
                    isActive
                      ? 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)]'
                      : 'text-[var(--color-text)] hover:bg-[var(--color-hover)]',
                  ].join(' ')
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>,
          document.body
        )}

      {/* Bottom icon dock for tablet & mobile (<1024px) rendered outside shell as Level 3 glass */}
      {showRail && (
        <nav
          ref={mobileNavRef}
          aria-label="Mobile navigation bar"
          className="no-print glass-overlay fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-0.5 rounded-full border-[var(--color-nav-border)] bg-[var(--color-nav-bg)] px-2 py-1.5 lg:hidden max-w-[calc(100vw-16px)] overflow-x-auto"
        >
          {WORKSPACE_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              aria-label={label}
              className={({ isActive }) =>
                [
                  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-medium whitespace-nowrap transition-[background-color,color] duration-200',
                  isActive
                    ? 'bg-[var(--color-nav-active-bg)] text-[var(--color-nav-active-text)] shadow-sm'
                    : 'text-[var(--color-nav-muted)] hover:bg-[var(--color-nav-hover)] hover:text-[var(--color-nav-text)]',
                ].join(' ')
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            </NavLink>
          ))}
        </nav>
      )}

      {/* Floating Career Coach glass orb & Level 3 panel on every app page */}
      <CareerCoachWidget />
    </div>
  );
}
