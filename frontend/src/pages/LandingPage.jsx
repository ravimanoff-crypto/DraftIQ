import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  FlaskConical,
  KeyRound,
  Lock,
  Moon,
  ScanSearch,
  Shield,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import {
  Button,
  Card,
  ScoreBreakdownCard,
  ScoreRing,
  StatusBadge,
} from '../components';
import { BRAND_INITIAL, BRAND_NAME } from '../config/brand';
import { GEMINI_MODEL } from '../config/gemini';
import { useAnalysis } from '../context/AnalysisContext';
import { useTheme } from '../context/ThemeContext';
import { SCORING_CATEGORIES } from '../data/scoringRubric';
import { SAMPLE_ANALYSIS } from '../data/sampleAnalysis';
import { MAX_PDF_PAGES, MAX_UPLOAD_MB } from '../utils/pdfErrors';

const NAV_LINKS = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#demo', label: 'Demo' },
  { href: '#privacy', label: 'Privacy' },
  { href: '#faq', label: 'FAQ' },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    icon: Upload,
    title: 'Upload',
    description: `Select or drop a text-based PDF resume (max ${MAX_UPLOAD_MB} MB, ${MAX_PDF_PAGES} pages). Parsing runs locally in your browser via pdfjs-dist.`,
  },
  {
    num: '02',
    icon: ScanSearch,
    title: 'Analyze',
    description:
      'Fixed JavaScript rules score 6 categories out of 100 with exact evidence. Optionally add your own Gemini API key for a summary and tips.',
  },
  {
    num: '03',
    icon: Sparkles,
    title: 'Improve',
    description:
      'Review prioritized rewrite suggestions using bracketed placeholders like [X%] so you refine clarity without inventing metrics.',
  },
];

const DEMO_FILTERS = [
  { key: 'all', label: 'All (6)' },
  { key: 'strong', label: 'Strong' },
  { key: 'needs_work', label: 'Needs work' },
];

const FAQ_ITEMS = [
  {
    id: 'faq-api-key',
    question: 'How do I get a Google Gemini API key?',
    answer:
      'Open Google AI Studio, sign in with your Google account, and click "Create API key". Copy the generated key and paste it into Settings inside DraftIQ. Keys stay in browser memory by default unless you explicitly enable "Remember on this device".',
    link: {
      href: 'https://aistudio.google.com/apikey',
      label: 'Open Google AI Studio API Keys',
    },
  },
  {
    id: 'faq-need-key',
    question: 'Do I need an API key to score my resume?',
    answer:
      'No. The 100-point Resume quality score and full category breakdown run strictly in local JavaScript with zero API key and zero network calls. Your Gemini key is only needed when you request AI summaries and rewrite tips.',
  },
  {
    id: 'faq-storage',
    question: 'Where are my resume and API key stored?',
    answer:
      'Your saved resume versions and extracted text are stored locally in your browser’s IndexedDB (never sent to a DraftIQ server) and can be deleted anytime. Your API key stays in memory by default and clears on refresh; opting in to "Remember on this device" writes only the key to localStorage with a clear warning and Remove button.',
  },
  {
    id: 'faq-ats',
    question: 'Is the 100-point score a real ATS result?',
    answer:
      'No. It is a deterministic writing-clarity and readability estimate based on fixed rules across 6 weighted categories (contact, sections, action verbs & metrics, skills, length & readability, and machine readability). It never predicts hiring outcomes.',
  },
  {
    id: 'faq-backend',
    question: 'Does DraftIQ have a server, database, or user accounts?',
    answer:
      'No. DraftIQ is strictly frontend-only with no backend server, login, tracking scripts, or serverless functions. Local persistence (resume versions, job matches, cover letters, tracker board, interview history) runs inside your browser’s IndexedDB storage.',
  },
  {
    id: 'faq-limits',
    question: 'What PDF limits apply?',
    answer: `DraftIQ accepts text-based .pdf files up to ${MAX_UPLOAD_MB} MB and ${MAX_PDF_PAGES} pages. Encrypted, corrupt, empty, or scanned image-only PDFs are detected and rejected cleanly with clear messages (OCR is not supported yet).`,
  },
];

export function LandingPage() {
  const prefersReduced = useReducedMotion();
  const { isDark, toggleTheme } = useTheme();
  const { logActivity } = useAnalysis();

  const [demoFilter, setDemoFilter] = useState('all');
  const [openFaqId, setOpenFaqId] = useState(FAQ_ITEMS[0].id);

  const filteredDemoBreakdown = useMemo(() => {
    if (demoFilter === 'all') return SAMPLE_ANALYSIS.breakdown;
    return SAMPLE_ANALYSIS.breakdown.filter((item) => item.status === demoFilter);
  }, [demoFilter]);

  const fadeProps = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <div className="app-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[var(--color-inverse-bg)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--color-inverse-text)] focus:shadow-lg"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex w-full max-w-[1216px] flex-col gap-4 sm:gap-5">
        {/* 1. Floating Level 3 Glass Pill Navigation (outside .app-shell — zero blur stacking) */}
        <header className="sticky top-3 z-30 px-3 pt-3 sm:px-0 sm:pt-0">
          <div className="glass-overlay flex items-center justify-between gap-3 rounded-full border-[var(--color-nav-border)] bg-[var(--color-nav-bg)] px-2.5 py-2">
            <Link
              to="/"
              className="inline-flex shrink-0 items-center gap-2.5 rounded-full pl-1 pr-2 text-[var(--color-nav-text)]"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-nav-active-bg)] text-[var(--color-nav-active-text)] text-sm font-semibold shadow-sm"
              >
                {BRAND_INITIAL}
              </span>
              <span className="text-[15px] font-semibold tracking-tight">{BRAND_NAME}</span>
            </Link>

            <nav aria-label="Landing sections" className="hidden md:flex items-center gap-1">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--color-nav-muted)] transition-colors duration-200 hover:bg-[var(--color-nav-hover)] hover:text-[var(--color-nav-text)] whitespace-nowrap"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                title={isDark ? 'Light theme' : 'Dark theme'}
                className="ui-icon-btn h-10 w-10 border-[var(--color-nav-border)] bg-[var(--glass-btn-glass-bg)] text-[var(--glass-btn-glass-text)] hover:bg-[var(--color-btn-hover-bg)] hover:text-[var(--color-btn-hover-text)]"
              >
                {isDark ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <Link to="/dashboard">
                <Button
                  variant="primary"
                  size="md"
                  iconRight={ArrowRight}
                  className="bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] border-[var(--color-cta-bg)] hover:bg-[var(--color-cta-hover-bg)] hover:text-[var(--color-cta-hover-text)] hover:border-[var(--color-cta-hover-bg)]"
                >
                  Open app
                </Button>
              </Link>
            </div>
          </div>
        </header>

        <div className="app-shell pb-8 sm:pb-10 lg:pb-12 flex flex-col gap-12 sm:gap-16">
          <main id="main-content" tabIndex={-1} className="flex flex-col gap-16 sm:gap-20">
          {/* 2. Hero */}
          <section
            aria-label="Hero"
            className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-10 lg:items-center pt-2"
          >
            <motion.div {...fadeProps(0)} className="space-y-6 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge variant="info" icon={Shield}>
                  Browser-only · No backend
                </StatusBadge>
                <span className="ui-tag font-mono-score">BYOK · {GEMINI_MODEL}</span>
              </div>

              <h1 className="text-[34px] sm:text-[46px] lg:text-[52px] font-normal tracking-[-0.035em] leading-[1.06] text-[var(--color-text)]">
                Know what your resume says before a recruiter does.
              </h1>

              <p className="max-w-xl text-[15px] sm:text-[16px] leading-relaxed text-[var(--color-text-muted)]">
                Deterministic 100-point resume scoring in your browser, plus optional Gemini
                summaries and rewrite tips using your own API key.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/resume">
                  <Button variant="primary" size="lg" icon={Upload}>
                    Analyze my resume
                  </Button>
                </Link>
                <Link
                  to="/analysis?sample=1"
                  onClick={() => logActivity('Opened sample preview', 'From landing hero')}
                >
                  <Button variant="secondary" size="lg" icon={FlaskConical}>
                    Try with sample
                  </Button>
                </Link>
              </div>
            </motion.div>

            {/* Real UI preview built from actual ScoreRing & rubric components */}
            <motion.div {...fadeProps(0.08)} className="min-w-0">
              <Card interactive padding="md" className="rounded-[24px] space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-xs font-semibold"
                    >
                      {BRAND_INITIAL}
                    </span>
                    <span className="truncate text-[13px] font-semibold text-[var(--color-text)]">
                      {SAMPLE_ANALYSIS.fileName}
                    </span>
                  </div>
                  <StatusBadge variant="sample">Sample</StatusBadge>
                </div>

                <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
                  <ScoreRing
                    score={SAMPLE_ANALYSIS.score}
                    size={112}
                    strokeWidth={8}
                    label="Quality score"
                    sublabel="Sample estimate"
                    className="shrink-0"
                  />

                  <div className="w-full min-w-0 space-y-3">
                    {SAMPLE_ANALYSIS.breakdown.slice(0, 3).map((cat) => {
                      const pct = Math.round((cat.earned / cat.max) * 100);
                      return (
                        <div key={cat.id} className="space-y-1">
                          <div className="flex items-baseline justify-between gap-2 text-[12px]">
                            <span className="truncate font-medium text-[var(--color-text)]">
                              {cat.label}
                            </span>
                            <span className="font-mono-score shrink-0 text-[var(--color-text-muted)]">
                              {cat.earned}/{cat.max}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--chart-track)]">
                            <div
                              className="h-full rounded-full bg-[var(--color-progress-fill)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <p className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-[11px] text-[var(--color-text-muted)]">
                  Live preview built from real UI components using fictional sample data — not a
                  real ATS result.
                </p>
              </Card>
            </motion.div>
          </section>

          {/* 3. How it works */}
          <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-24 space-y-6">
            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                How it works
              </p>
              <h2
                id="how-heading"
                className="text-[26px] sm:text-[32px] font-normal tracking-[-0.025em] text-[var(--color-text)]"
              >
                Three honest steps, zero guesswork.
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map(({ num, icon: Icon, title, description }) => (
                <Card key={num} interactive padding="lg" className="flex h-full flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-btn-glass-bg)] text-[var(--color-text)] shadow-sm">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-mono-score text-[13px] font-semibold text-[var(--color-text-muted)]">
                      {num}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-[18px] font-semibold text-[var(--color-text)]">{title}</h3>
                    <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                      {description}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </section>

          {/* 4. Bento grid of features (single highlighted card on the page) */}
          <section id="features" aria-labelledby="features-heading" className="scroll-mt-24 space-y-6">
            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                Features
              </p>
              <h2
                id="features-heading"
                className="text-[26px] sm:text-[32px] font-normal tracking-[-0.025em] text-[var(--color-text)]"
              >
                Built for clarity, honesty, and privacy.
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {/* Highlighted single dark/inverted card on / */}
              <Card
                highlighted
                padding="lg"
                className="flex flex-col justify-between gap-6 md:col-span-2"
              >
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-highlight-badge-border)] bg-[var(--color-highlight-badge-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-highlight-text)]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Available now
                  </span>
                  <h3 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                    Deterministic 100-point scoring
                  </h3>
                  <p className="max-w-xl text-[13px] sm:text-[14px] leading-relaxed text-[var(--color-highlight-muted)]">
                    Scores are computed strictly by fixed JavaScript rules — never by AI. Upload the
                    same PDF twice and get the exact same score and extracted evidence every time.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {SCORING_CATEGORIES.map((cat) => (
                      <span
                        key={cat.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3 py-1 text-[12px] text-[var(--color-highlight-text)]"
                      >
                        <span>{cat.label}</span>
                        <span className="font-mono-score font-semibold">{cat.max}</span>
                      </span>
                    ))}
                  </div>
                  <div>
                    <a href="#demo">
                      <Button variant="highlight" size="sm" iconRight={ArrowRight}>
                        Inspect sample breakdown
                      </Button>
                    </a>
                  </div>
                </div>
              </Card>

              <Card interactive padding="lg" className="flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <StatusBadge variant="success" icon={KeyRound}>
                    Available now
                  </StatusBadge>
                  <h3 className="text-[18px] font-semibold text-[var(--color-text)]">
                    BYOK Gemini insights
                  </h3>
                  <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                    Generate a 3–5 sentence summary, strengths, and prioritized rewrite tips using
                    your own key with strict JSON schema validation.
                  </p>
                </div>
                <span className="ui-tag font-mono-score self-start">{GEMINI_MODEL}</span>
              </Card>

              <Card interactive padding="lg" className="flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <StatusBadge variant="success" icon={FileText}>
                    Available now
                  </StatusBadge>
                  <h3 className="text-[18px] font-semibold text-[var(--color-text)]">
                    Client-side PDF parsing
                  </h3>
                  <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                    Validates file signature, size (5 MB), and page limit (5 pages) locally with
                    pdfjs-dist. Detects encrypted, corrupt, and scanned PDFs cleanly.
                  </p>
                </div>
                <span className="ui-tag self-start">Zero upload server</span>
              </Card>

              <Card interactive padding="lg" className="flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <StatusBadge variant="success" icon={CheckCircle2}>
                    Available now
                  </StatusBadge>
                  <h3 className="text-[18px] font-semibold text-[var(--color-text)]">
                    Career Coach &amp; Job Match
                  </h3>
                  <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                    Streaming Gemini chat with context toggles, plus job description keyword
                    matching and tailoring tips grounded in your real resume.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to="/coach">
                    <Button variant="secondary" size="sm">
                      Coach
                    </Button>
                  </Link>
                  <Link to="/job-match">
                    <Button variant="ghost" size="sm">
                      Job Match
                    </Button>
                  </Link>
                </div>
              </Card>

              <Card interactive padding="lg" className="flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <StatusBadge variant="success" icon={CheckCircle2}>
                    Available now
                  </StatusBadge>
                  <h3 className="text-[18px] font-semibold text-[var(--color-text)]">
                    Resume Editor &amp; Cover Letter
                  </h3>
                  <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                    Edit sections, accept or reject fact-safe bullet rewrites, print plain
                    black-on-white ATS PDFs, and draft tailored cover letters locally.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to="/editor">
                    <Button variant="secondary" size="sm">
                      Editor
                    </Button>
                  </Link>
                  <Link to="/cover-letter">
                    <Button variant="ghost" size="sm">
                      Cover Letter
                    </Button>
                  </Link>
                </div>
              </Card>

              <Card padding="lg" className="md:col-span-2 lg:col-span-3 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-1">
                    <StatusBadge variant="success" icon={CheckCircle2}>
                      All 12 sections live
                    </StatusBadge>
                    <h3 className="text-[18px] font-semibold text-[var(--color-text)]">
                      End-to-end career workspace
                    </h3>
                  </div>
                  <Link to="/dashboard">
                    <Button variant="secondary" size="sm" iconRight={ArrowRight}>
                      Explore workspace
                    </Button>
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-[13px]">
                  <Link
                    to="/jobs"
                    className="rounded-[14px] border border-[var(--glass-border)] bg-[var(--color-surface)] p-4 space-y-1 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:bg-[var(--color-hover)] hover:border-[var(--glass-border-hover)]"
                  >
                    <p className="font-semibold text-[var(--color-text)]">Find Jobs</p>
                    <p className="text-[12px] leading-relaxed text-[var(--color-text-muted)]">
                      Real public API listings (Remotive, Arbeitnow, Jobicy) with attribution,
                      6-hour cache, and India search links.
                    </p>
                  </Link>
                  <Link
                    to="/tracker"
                    className="rounded-[14px] border border-[var(--glass-border)] bg-[var(--color-surface)] p-4 space-y-1 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:bg-[var(--color-hover)] hover:border-[var(--glass-border-hover)]"
                  >
                    <p className="font-semibold text-[var(--color-text)]">Application Tracker</p>
                    <p className="text-[12px] leading-relaxed text-[var(--color-text-muted)]">
                      Local IndexedDB board tracking Saved, Applied, Interview, Offer, and Rejected
                      roles.
                    </p>
                  </Link>
                  <Link
                    to="/progress"
                    className="rounded-[14px] border border-[var(--glass-border)] bg-[var(--color-surface)] p-4 space-y-1 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:bg-[var(--color-hover)] hover:border-[var(--glass-border-hover)]"
                  >
                    <p className="font-semibold text-[var(--color-text)]">
                      Mock Interview &amp; Progress
                    </p>
                    <p className="text-[12px] leading-relaxed text-[var(--color-text-muted)]">
                      STAR-scored interview practice, ordered skill-gap roadmap, and monochrome
                      Recharts score history.
                    </p>
                  </Link>
                </div>
              </Card>
            </div>
          </section>

          {/* 5. Live demo of a score breakdown, labelled "Sample" */}
          <section id="demo" aria-labelledby="demo-heading" className="scroll-mt-24 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge variant="sample">Sample</StatusBadge>
                  <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    Live demo
                  </span>
                </div>
                <h2
                  id="demo-heading"
                  className="text-[26px] sm:text-[32px] font-normal tracking-[-0.025em] text-[var(--color-text)]"
                >
                  Interactive score breakdown
                </h2>
                <p className="text-[13px] text-[var(--color-text-muted)]">
                  Fictional sample resume (&ldquo;Jordan Rivera&rdquo;). Expand any category to
                  inspect the extracted evidence.
                </p>
              </div>
              <Link
                to="/analysis?sample=1"
                onClick={() => logActivity('Opened sample preview', 'From landing demo')}
              >
                <Button variant="secondary" size="sm" iconRight={ArrowRight}>
                  Open full sample analysis
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
              <Card padding="lg" className="flex flex-col items-center gap-4 text-center">
                <StatusBadge variant="sample">Sample</StatusBadge>
                <ScoreRing
                  score={SAMPLE_ANALYSIS.score}
                  size={136}
                  strokeWidth={8}
                  label="Resume quality score"
                  sublabel="Sample estimate / 100"
                />
                <p className="text-[12px] text-[var(--color-text-muted)] font-mono-score">
                  {SAMPLE_ANALYSIS.pageCount} page · {SAMPLE_ANALYSIS.wordCount} words
                </p>
                <div
                  role="group"
                  aria-label="Filter sample breakdown"
                  className="isolate flex flex-wrap justify-center gap-1 pt-2 border-t border-[var(--color-border)] w-full"
                >
                  {DEMO_FILTERS.map((f) => {
                    const active = demoFilter === f.key;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDemoFilter(f.key)}
                        className={[
                          'relative rounded-full px-3 py-1.5 text-[12px] font-medium cursor-pointer transition-colors duration-200',
                          active
                            ? 'text-[var(--color-inverse-text)]'
                            : 'text-[var(--color-text)] hover:text-[var(--color-text)]',
                        ].join(' ')}
                      >
                        {active && (
                          <motion.span
                            layoutId="demo-filter-pill"
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                            className="absolute inset-0 z-0 rounded-full bg-[var(--color-inverse-bg)] shadow-sm"
                          />
                        )}
                        <span className="relative z-10">{f.label}</span>
                      </button>
                    );
                  })}
                </div>
              </Card>

              <ScoreBreakdownCard breakdown={filteredDemoBreakdown} isSample />
            </div>
          </section>

          {/* 6. Privacy */}
          <section id="privacy" aria-labelledby="privacy-heading" className="scroll-mt-24 space-y-6">
            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                Privacy
              </p>
              <h2
                id="privacy-heading"
                className="text-[26px] sm:text-[32px] font-normal tracking-[-0.025em] text-[var(--color-text)]"
              >
                Clear boundaries on where your data goes.
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card
                title="Stays in your browser"
                subtitle="Never leaves your device or touches a DraftIQ server."
                badge={
                  <StatusBadge variant="info" icon={Lock}>
                    Local only
                  </StatusBadge>
                }
                padding="lg"
              >
                <ul className="space-y-2.5 list-none m-0 p-0 text-[13px] text-[var(--color-text-muted)]">
                  {[
                    'Original PDF stays local; saved versions & extracted text live in IndexedDB',
                    'Deterministic 100-point Resume quality score and evidence',
                    'Theme, reduced-motion, contrast, and optional display name',
                    'Gemini API key in memory by default (opt-in localStorage with warning)',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-text)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card
                title="Goes to Google Gemini"
                subtitle="Only when you supply your own key and request AI feedback."
                badge={
                  <StatusBadge variant="warning" icon={Shield}>
                    Explicit consent
                  </StatusBadge>
                }
                padding="lg"
              >
                <ul className="space-y-2.5 list-none m-0 p-0 text-[13px] text-[var(--color-text-muted)]">
                  {[
                    'Extracted resume text only — never the raw PDF binary',
                    'Sent directly from your browser to Google’s Gemini API',
                    'Gated by an explicit consent dialog before the first AI call',
                    'Never logged, never sent to DraftIQ, never placed in any URL',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-text)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </section>

          {/* 7. FAQ, Final CTA & Footer */}
          <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-24 space-y-6">
            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                FAQ
              </p>
              <h2
                id="faq-heading"
                className="text-[26px] sm:text-[32px] font-normal tracking-[-0.025em] text-[var(--color-text)]"
              >
                Common questions
              </h2>
            </div>

            <Card padding="none" className="divide-y divide-[var(--color-border)] overflow-hidden">
              {FAQ_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                const panelId = `${item.id}-panel`;
                return (
                  <div key={item.id} className="px-5 py-4 sm:px-6">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                      className="flex w-full items-center justify-between gap-4 text-left text-[15px] font-semibold text-[var(--color-text)] cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
                    >
                      <span>{item.question}</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                    </button>

                    {isOpen && (
                      <div
                        id={panelId}
                        className="glass-reading mt-3 space-y-2.5 p-4 text-[13px] leading-relaxed text-[var(--color-text)]"
                      >
                        <p>{item.answer}</p>
                        {item.link && (
                          <a
                            href={item.link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-medium text-[var(--color-link)] underline underline-offset-4 hover:opacity-75"
                          >
                            <span>{item.link.label}</span>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </Card>
          </section>

          {/* Final Call to Action */}
          <Card padding="lg" className="text-center space-y-5 py-10 sm:py-12">
            <div className="mx-auto max-w-xl space-y-2">
              <h2 className="text-[26px] sm:text-[32px] font-normal tracking-[-0.025em] text-[var(--color-text)]">
                Check your resume before you apply.
              </h2>
              <p className="text-[14px] text-[var(--color-text-muted)]">
                No sign-up, no tracking, no fake numbers. Start with your own PDF or inspect the
                fictional sample first.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link to="/resume">
                <Button variant="primary" size="lg" icon={Upload}>
                  Analyze my resume
                </Button>
              </Link>
              <Link
                to="/analysis?sample=1"
                onClick={() => logActivity('Opened sample preview', 'From landing footer CTA')}
              >
                <Button variant="secondary" size="lg" icon={FlaskConical}>
                  Try with sample
                </Button>
              </Link>
            </div>
          </Card>
        </main>

        {/* Footer */}
        <footer className="flex flex-col gap-4 rounded-[20px] border border-[var(--color-divider)] bg-[var(--color-footer-bg)] px-6 py-5 sm:flex-row sm:items-center sm:justify-between text-[12px] text-[var(--color-footer-muted)]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-footer-link)] text-[var(--color-footer-bg)] text-xs font-semibold"
            >
              {BRAND_INITIAL}
            </span>
            <span className="font-semibold text-[var(--color-footer-text)]">{BRAND_NAME}</span>
            <span>· Frontend-only · No accounts · BYOK Gemini</span>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
            <Link to="/dashboard" className="text-[var(--color-footer-link)] hover:text-[var(--color-footer-text)] underline-offset-4 hover:underline">
              Dashboard
            </Link>
            <Link to="/resume" className="text-[var(--color-footer-link)] hover:text-[var(--color-footer-text)] underline-offset-4 hover:underline">
              My Resume
            </Link>
            <Link to="/analysis" className="text-[var(--color-footer-link)] hover:text-[var(--color-footer-text)] underline-offset-4 hover:underline">
              Analysis
            </Link>
            <Link to="/settings" className="text-[var(--color-footer-link)] hover:text-[var(--color-footer-text)] underline-offset-4 hover:underline">
              Settings
            </Link>
            <Link to="/styleguide" className="text-[var(--color-footer-link)] hover:text-[var(--color-footer-text)] underline-offset-4 hover:underline">
              Styleguide
            </Link>
          </nav>
        </footer>
        </div>
      </div>
    </div>
  );
}
