import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  Layers,
  MessageSquare,
  Moon,
  PanelLeft,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  Button,
  Card,
  Drawer,
  Input,
  MacToggle,
  Modal,
  ScoreRing,
  Skeleton,
  Slider,
  StatusBadge,
  useToast,
} from '../components';
import { BRAND_INITIAL, BRAND_NAME } from '../config/brand';
import { useTheme } from '../context/ThemeContext';

const SLIDING_TABS = ['Overview', 'Glass Levels', 'Controls', 'Overlays'];

const CONTRAST_ROWS = [
  { surface: 'Background / Shell', fg: '#0A0F14 on #FFFFFF (L) / #FFFFFF on #000000 (D)', target: '19.2:1–21.0:1 AAA' },
  { surface: 'Cards / Modals / Reading', fg: '#0A0F14 on #FFFFFF (L) / #FFFFFF on #0A0F14 (D)', target: '19.2:1 AAA' },
  { surface: 'Soft surface (inputs, chips)', fg: '#0F3D3E on #EADCC8 (L) / #EADCC8 on #0F3D3E (D)', target: '8.86:1 AAA' },
  { surface: 'Primary button / Hover', fg: '#FFFFFF on #0F3D3E (L) / #0A0F14 on #7FB3B8 (D)', target: '5.77:1–11.95:1 AA/AAA' },
  { surface: 'CTA highlight (Orange)', fg: '#0A0F14 on #C6601F (L & D)', target: '4.67:1 AA' },
];

export function StyleguidePage() {
  const {
    isDark,
    toggleTheme,
    reduceTransparency,
    setReduceTransparency,
    reducedMotion,
    setReducedMotion,
    highContrast,
    setHighContrast,
  } = useTheme();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('Overview');
  const [toggleA, setToggleA] = useState(true);
  const [toggleB, setToggleB] = useState(false);
  const [sliderValue, setSliderValue] = useState(65);
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [orbOpen, setOrbOpen] = useState(false);

  return (
    <div className="min-h-screen px-4 py-5 sm:px-6 sm:py-8 lg:px-10">
      <a
        href="#styleguide-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[var(--color-inverse-bg)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--color-inverse-text)] focus:shadow-lg"
      >
        Skip to main content
      </a>

      <div className="mx-auto max-w-[1216px] space-y-8 pb-24">
        {/* Top floating Level 1 navbar directly over GlassBackground (no blur stacking) */}
        <header className="glass-shell flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-sm font-semibold shadow-sm"
            >
              {BRAND_INITIAL}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold tracking-tight text-[var(--color-text)]">
                {BRAND_NAME} Glass Styleguide
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                Step 1 · Tokens, background &amp; base components
              </p>
            </div>
          </div>

          <nav
            aria-label="Styleguide sliding pill navigation"
            className="isolate hidden md:flex items-center gap-0.5 rounded-full border border-[var(--glass-border)] bg-[var(--color-surface)] p-1"
          >
            {SLIDING_TABS.map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={[
                    'relative rounded-full px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-200',
                    isActive
                      ? 'text-[var(--color-inverse-text)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  ].join(' ')}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sg-nav-pill"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 z-0 rounded-full bg-[var(--color-inverse-bg)] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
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
            <Link to="/dashboard">
              <Button variant="secondary" size="sm" icon={ArrowLeft}>
                App
              </Button>
            </Link>
          </div>
        </header>

        <main id="styleguide-main" tabIndex={-1} className="space-y-8">
          {/* Intro + live accessibility switches (direct Level 2 glass over background) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Card padding="lg" className="space-y-3">
              <StatusBadge variant="info" icon={Layers}>
                docs/DESIGN.md · Step 1
              </StatusBadge>
              <h1 className="text-[30px] sm:text-[40px] font-normal tracking-[-0.03em] leading-[1.1] text-[var(--color-text)]">
                Ink, Deep Teal &amp; Cream theme.
              </h1>
              <p className="text-[14px] leading-relaxed text-[var(--color-text-muted)] max-w-2xl">
                Pure #FFFFFF light mode and pure #000000 dark mode backgrounds with Ink #0A0F14,
                Deep Teal #0F3D3E, Teal #2E6F73, Aqua #7FB3B8, Cream #EADCC8, and restrained Orange
                #C6601F reserved for calls to action and small highlights.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="ui-tag font-mono-score">Instrument Sans</span>
                <span className="ui-tag font-mono-score">saturate(140%)</span>
                <span className="ui-tag font-mono-score">30px / 20px / 40px</span>
                <span className="ui-tag font-mono-score">
                  {isDark ? 'Dark theme' : 'Light theme'}
                </span>
              </div>
            </Card>

            <Card padding="md" className="space-y-4">
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                Live surface controls
              </h2>
              <MacToggle
                id="sg-theme"
                checked={isDark}
                onChange={toggleTheme}
                label="Dark theme"
                description="Pure #000000 canvas with #0A0F14 surfaces & #0F3D3E soft inputs."
              />
              <MacToggle
                id="sg-transparency"
                checked={reduceTransparency}
                onChange={setReduceTransparency}
                label="Reduce transparency"
                description="Switches all glass levels to solid high-contrast fallbacks."
              />
              <MacToggle
                id="sg-motion"
                checked={reducedMotion}
                onChange={setReducedMotion}
                label="Reduce motion"
                description="Stops background drift and transitions immediately."
              />
              <MacToggle
                id="sg-contrast"
                checked={highContrast}
                onChange={setHighContrast}
                label="High contrast borders"
                description="Thickens borders and boosts muted text contrast."
              />
            </Card>
          </div>

          {/* Section 1: All 3 Glass Levels side-by-side directly over GlassBackground */}
          <section aria-label="Glass surface levels" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                1 · Glass levels (direct over backdrop, zero blur stacking)
              </h2>
              <span className="font-mono-score text-[11px] text-[var(--color-text-muted)]">
                Mobile halves blur: 15px / 10px / 20px
              </span>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div className="glass-shell p-5 space-y-2.5">
                <span className="ui-tag font-mono-score">Level 1 · Shell</span>
                <h3 className="text-[18px] font-semibold text-[var(--color-text)]">App Frame</h3>
                <p className="text-[13px] text-[var(--color-text-muted)] leading-relaxed">
                  Light #FFFFFF / Dark #000000 · 1px #7FB3B8 (L) or #0F3D3E (D) border · 28px radius.
                </p>
                {/* Demonstrates nested card WITHOUT stacked backdrop-filter */}
                <div className="ui-card mt-3 p-3.5 text-[12px]">
                  <p className="font-semibold text-[var(--color-text)]">Nested inner card</p>
                  <p className="text-[var(--color-text-muted)] mt-0.5">
                    Translucent fill only — <span className="font-mono-score">backdrop-filter: none</span> inside shell.
                  </p>
                </div>
              </div>

              <div className="glass-card p-5 space-y-2.5">
                <span className="ui-tag font-mono-score">Level 2 · Card</span>
                <h3 className="text-[18px] font-semibold text-[var(--color-text)]">Cards &amp; Panels</h3>
                <p className="text-[13px] text-[var(--color-text-muted)] leading-relaxed">
                  Light #FFFFFF / Dark #0A0F14 · 1px #7FB3B8 (L) or #0F3D3E (D) border · 20px radius.
                </p>
              </div>

              <div className="glass-overlay p-5 space-y-2.5">
                <span className="ui-tag font-mono-score">Level 3 · Overlay</span>
                <h3 className="text-[18px] font-semibold text-[var(--color-text)]">Modals &amp; Menus</h3>
                <p className="text-[13px] text-[var(--color-text-muted)] leading-relaxed">
                  Light #FFFFFF / Dark #0A0F14 · 1px #7FB3B8 (L) or #0F3D3E (D) border · 24px radius
                  · rendered in a portal outside the shell.
                </p>
              </div>
            </div>
          </section>

          {/* Section 2: Highlighted smoked glass card + Long-text Reading Panel + ScoreRing */}
          <section aria-label="Highlighted card and reading surfaces" className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Single highlighted card per view */}
            <Card highlighted padding="lg" className="flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-highlight-badge-border)] bg-[var(--color-highlight-badge-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-highlight-text)]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Highlighted card</span>
                </span>
                <h2 className="text-[20px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                  {isDark ? 'Deep Teal highlight' : 'Ink highlight'}
                </h2>
                <p className="text-[13px] leading-relaxed text-[var(--color-highlight-muted)]">
                  Exactly one card per view carries elevated focal contrast. Switches between Ink
                  #0A0F14 (light) and Deep Teal #0F3D3E (dark) with Orange #C6601F CTA pill.
                </p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-score text-[11px] text-[var(--color-highlight-muted)]">
                  .ui-card-highlight
                </span>
                <Button variant="highlight" size="sm">
                  Primary pill
                </Button>
              </div>
            </Card>

            <Card padding="lg" className="space-y-4">
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                Long-text reading panel (88%–90% opaque)
              </h2>
              <div className="glass-reading p-4 space-y-2">
                <p className="text-[13px] leading-relaxed text-[var(--color-text)]">
                  Resume previews, AI analysis summaries, and Career Coach replies sit on solid
                  #FFFFFF (light) or #0A0F14 (dark) reading panels so multi-paragraph reading stays
                  crisp and WCAG AAA compliant in both themes.
                </p>
                <p className="text-[12px] text-[var(--color-text-muted)]">
                  Printed resumes automatically strip all glass layers and render plain black on
                  white.
                </p>
              </div>
            </Card>

            <Card padding="lg" className="flex flex-col items-center justify-center gap-4">
              <ScoreRing
                score={84}
                size={128}
                label="Score ring"
                sublabel="Thin teal/aqua stroke"
              />
            </Card>
          </section>

          {/* Section 3: Buttons, Inputs, Toggles, Slider */}
          <section aria-label="Base interactive controls" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card padding="lg" className="space-y-5">
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                Buttons &amp; status badges
              </h2>
              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="primary">Primary glossy</Button>
                <Button variant="secondary">Secondary glass</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="primary" loading>
                  Saving
                </Button>
                <Button variant="secondary" disabled>
                  Disabled
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-4">
                <StatusBadge variant="sample">Sample</StatusBadge>
                <StatusBadge variant="success">Verified</StatusBadge>
                <StatusBadge variant="info">Local only</StatusBadge>
                <StatusBadge variant="pending">Pending</StatusBadge>
                <StatusBadge variant="warning">Warning</StatusBadge>
                <StatusBadge variant="error">Error</StatusBadge>
              </div>
              <div className="border-t border-[var(--color-border)] pt-4 space-y-4">
                <MacToggle
                  id="sg-demo-on"
                  checked={toggleA}
                  onChange={setToggleA}
                  label="Glossy switch (on)"
                  description="Solid track + glossy round knob."
                  showStateText
                />
                <MacToggle
                  id="sg-demo-off"
                  checked={toggleB}
                  onChange={setToggleB}
                  label="Translucent switch (off)"
                  description="Clear frosted track when inactive."
                  showStateText
                />
                <Slider
                  id="sg-demo-slider"
                  label="Theme slider"
                  min={0}
                  max={100}
                  value={sliderValue}
                  onChange={setSliderValue}
                  formatValue={(v) => `${v}%`}
                />
              </div>
            </Card>

            <Card padding="lg" className="space-y-4">
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                Inputs (more opaque than cards)
              </h2>
              <Input
                id="sg-input"
                label="Search input"
                icon={Search}
                placeholder="Type to search frosted cards..."
              />
              <div className="space-y-1.5">
                <label
                  htmlFor="sg-select"
                  className="text-[12px] font-medium text-[var(--color-text)]"
                >
                  Select control
                </label>
                <select id="sg-select" className="ui-input" defaultValue="card">
                  <option value="shell">Level 1 — Shell (30px blur)</option>
                  <option value="card">Level 2 — Card (20px blur)</option>
                  <option value="overlay">Level 3 — Overlay (40px blur)</option>
                </select>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  id="sg-error"
                  label="Validation error"
                  error="API key required to continue."
                  defaultValue="invalid"
                />
                <Input
                  id="sg-disabled"
                  label="Disabled field"
                  disabled
                  defaultValue="Read-only"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="sg-textarea"
                  className="text-[12px] font-medium text-[var(--color-text)]"
                >
                  Textarea
                </label>
                <textarea
                  id="sg-textarea"
                  rows={3}
                  className="ui-input min-h-[84px]"
                  placeholder="Long text input stays opaque and readable..."
                />
              </div>
            </Card>
          </section>

          {/* Section 4: Shimmering skeletons & Level 3 portal overlay triggers */}
          <section aria-label="Skeletons, overlays, and contrast notes" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card padding="lg" className="space-y-4">
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                Shimmering glass skeletons
              </h2>
              <div className="flex items-center gap-4">
                <Skeleton variant="ring" className="h-20 w-20" label="Loading ring" />
                <Skeleton count={3} className="flex-1" label="Loading text lines" />
              </div>
              <Skeleton variant="card" label="Loading glass card" />
            </Card>

            <Card padding="lg" className="space-y-4">
              <h2 className="text-[16px] font-semibold text-[var(--color-text)]">
                Level 3 portal overlays &amp; contrast
              </h2>
              <p className="text-[13px] text-[var(--color-text-muted)]">
                Modals, drawers, and toasts render via <span className="font-mono-score">createPortal</span>{' '}
                outside the shell so their 40px blur samples the entire workspace cleanly.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary" size="sm" icon={SlidersHorizontal} onClick={() => setModalOpen(true)}>
                  Open Modal
                </Button>
                <Button variant="secondary" size="sm" icon={PanelLeft} onClick={() => setDrawerOpen(true)}>
                  Open Drawer
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Bell}
                  onClick={() =>
                    showToast({
                      variant: 'success',
                      title: 'Level 3 Glass Toast',
                      message: 'Rendered via portal with crisp theme border.',
                    })
                  }
                >
                  Trigger Toast
                </Button>
              </div>
              <ul className="space-y-1.5 border-t border-[var(--color-border)] pt-3 text-[12px] list-none m-0 p-0">
                {CONTRAST_ROWS.map((row) => (
                  <li key={row.surface} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-[var(--color-text)]">{row.surface}</span>
                    <span className="font-mono-score text-[11px] text-[var(--color-text-muted)]">
                      {row.target}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        </main>
      </div>

      {/* Floating Glass Orb preview opening into a Level 3 Panel (§3) */}
      <div className="no-print fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
        {orbOpen && (
          <section
            role="dialog"
            aria-label="Glass Career Coach orb preview"
            className="glass-overlay ui-modal-enter w-[calc(100vw-48px)] max-w-[320px] p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--color-text)]">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Career Coach (Level 3)
              </span>
              <button
                type="button"
                aria-label="Close orb preview"
                onClick={() => setOrbOpen(false)}
                className="ui-icon-btn h-7 w-7"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="glass-reading p-3 text-[12px] leading-relaxed text-[var(--color-text)]">
              Preview of the floating glass orb opening into a 40px-blur Level 3 panel with a 90%
              opaque reading bubble for chat messages.
            </p>
          </section>
        )}

        <button
          type="button"
          onClick={() => setOrbOpen((p) => !p)}
          aria-expanded={orbOpen}
          aria-label={orbOpen ? 'Close glass orb preview' : 'Open glass orb preview'}
          className="glass-orb inline-flex h-12 w-12 items-center justify-center rounded-full cursor-pointer"
        >
          {orbOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Level 3 Portal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Level 3 Glass Modal"
        description="Rendered in document.body via createPortal with 40px blur and 24px radius."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => setModalOpen(false)}>
              Done
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-[13px] text-[var(--color-text-muted)] leading-relaxed">
          <div className="flex items-center gap-2">
            <StatusBadge variant="info" icon={Shield}>
              Portal overlay
            </StatusBadge>
          </div>
          <p className="glass-reading p-3.5 text-[var(--color-text)]">
            Long text inside overlays uses solid reading surfaces so copy stays effortless to
            scan in both pure light and pure dark modes.
          </p>
        </div>
      </Modal>

      {/* Level 3 Portal Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Glass Drawer"
        description="Slide-over Level 3 panel rendered outside the shell."
      >
        <div className="space-y-4">
          <p className="text-[13px] text-[var(--color-text-muted)] leading-relaxed">
            Uses the same shared Level 3 overlay variables (
            <span className="font-mono-score">--glass-overlay-bg</span>,{' '}
            <span className="font-mono-score">--glass-overlay-blur</span>).
          </p>
          <Slider
            id="sg-drawer-slider"
            label="Filter threshold"
            min={0}
            max={25}
            step={5}
            value={10}
            onChange={() => {}}
            formatValue={(v) => `${v} pts`}
          />
          <Button variant="primary" fullWidth onClick={() => setDrawerOpen(false)}>
            Apply
          </Button>
        </div>
      </Drawer>
    </div>
  );
}
