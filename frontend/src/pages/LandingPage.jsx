import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Moon,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';
import { Button, Card, MacToggle, StatusBadge } from '../components';
import { useTheme } from '../context/ThemeContext';
import { systemApi } from '../api/services';

const FEATURES = [
  {
    icon: Upload,
    title: 'PDF & OCR Extraction',
    description:
      'Validates PDF signatures, stores files privately under random keys, extracts with PyMuPDF, and falls back to Tesseract OCR for scans.',
  },
  {
    icon: BarChart3,
    title: 'Explainable Hybrid Score',
    description:
      'Combines technical skills (50%), TF-IDF + embedding semantics (20%), experience (15%), education (10%), and project relevance (5%).',
  },
  {
    icon: BookOpen,
    title: 'Verified Learning Roadmap',
    description:
      'Ranks mandatory gaps before preferred gaps with prerequisite order, practice projects, and live-verified official documentation links.',
  },
  {
    icon: ShieldCheck,
    title: 'Security & Privacy',
    description:
      'Argon2id hashing, in-memory access JWTs, rotating httpOnly refresh cookies, owner-scoped routes, and redacted logs.',
  },
];

export function LandingPage() {
  const { isDark, toggleTheme } = useTheme();
  const [apiStatus, setApiStatus] = useState('checking'); // 'checking' | 'online' | 'offline'

  useEffect(() => {
    let active = true;
    systemApi
      .health()
      .then(() => {
        if (active) setApiStatus('online');
      })
      .catch(() => {
        if (active) setApiStatus('offline');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-bg)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="inline-flex items-center gap-2.5 font-semibold tracking-tight">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-sm font-bold"
            >
              D
            </span>
            <span className="text-base">DraftIQ</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1">
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <MacToggle
                checked={isDark}
                onChange={toggleTheme}
                size="sm"
                aria-label="Dark mode"
                id="landing-theme-toggle"
              />
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <Link to="/login" className="hidden sm:inline-flex">
              <Button variant="secondary" size="sm">
                Sign in
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="primary" size="sm">
                Get started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <section className="max-w-3xl space-y-6">
          <StatusBadge
            variant={
              apiStatus === 'online' ? 'success' : apiStatus === 'offline' ? 'warning' : 'pending'
            }
          >
            {apiStatus === 'online'
              ? 'Backend API Online'
              : apiStatus === 'offline'
                ? 'Backend API Unreachable'
                : 'Checking API Status...'}
          </StatusBadge>
          <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Clear, explainable resume-to-job matching.
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
            Upload your PDF resume, review extracted skills with evidence and confidence scores,
            compare against any job description, and follow a prioritized learning roadmap in a
            monochrome macOS-inspired workspace.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/register">
              <Button variant="primary" size="lg" iconRight={ArrowRight}>
                Create Account
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" size="lg">
                Sign in
              </Button>
            </Link>
          </div>
        </section>

        <section className="mt-16 lg:mt-20">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <Card key={title} padding="md">
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-base font-semibold">{title}</h2>
                <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">{description}</p>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-[var(--color-text-muted)] sm:px-6 lg:px-8">
          <span>DraftIQ • Monochrome macOS-inspired design system</span>
          <span>Live API Integration • Zero hardcoded results</span>
        </div>
      </footer>
    </div>
  );
}
