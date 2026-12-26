import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  FileSearch,
  Moon,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';
import { Button, Card, MacToggle, ScoreRing, StatusBadge } from '../components';
import { useTheme } from '../context/ThemeContext';

const FEATURES = [
  {
    icon: Upload,
    title: 'PDF & OCR Extraction',
    description:
      'Extracts native text with PyMuPDF and falls back to Tesseract OCR for scanned resumes (backend Phase 4).',
  },
  {
    icon: BarChart3,
    title: 'Explainable Scoring',
    description:
      'Combines explicit skill coverage, TF-IDF keywords, and semantic embeddings — never a black-box number.',
  },
  {
    icon: BookOpen,
    title: 'Actionable Skill Gaps',
    description:
      'Prioritizes missing required and preferred skills and maps them to structured learning paths.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy by Design',
    description:
      'Private file storage, strict owner checks, and zero logging of passwords, tokens, or resume contents.',
  },
];

export function LandingPage() {
  const { isDark, toggleTheme } = useTheme();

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
        <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <StatusBadge variant="sample">Phase 2 UI Preview • Sample Data</StatusBadge>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Clear, explainable resume-to-job matching.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
              Upload a PDF resume, inspect extracted skills, compare against any job
              description, and follow a prioritized learning path — in a calm,
              distraction-free monochrome workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/dashboard">
                <Button variant="primary" size="lg" iconRight={ArrowRight}>
                  Preview Sample Workspace
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary" size="lg">
                  Sign in
                </Button>
              </Link>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">
              Backend API, auth, and ML pipeline connect in Phases 3–6. Everything shown
              right now uses clearly labeled sample data.
            </p>
          </div>

          <div className="lg:col-span-5">
            <Card
              elevated
              padding="lg"
              title="Sample Match Snapshot"
              subtitle="Backend Engineer — Python & ML APIs"
              badge={<StatusBadge variant="sample">Sample</StatusBadge>}
            >
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
                <ScoreRing
                  score={76}
                  size={140}
                  label="Overall Score"
                  sublabel="Explainable Preview"
                />
                <div className="w-full space-y-3 sm:w-44">
                  {[
                    { label: 'Skill Coverage', value: 68, style: 'solid' },
                    { label: 'TF-IDF Match', value: 72, style: 'dashed' },
                    { label: 'Semantic Fit', value: 88, style: 'solid' },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--color-text-muted)]">{item.label}</span>
                        <span className="font-semibold tabular-nums">{item.value}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--color-border)] bg-[var(--color-bg)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${item.value}%`,
                            backgroundColor:
                              item.style === 'solid'
                                ? 'var(--color-inverse-bg)'
                                : 'transparent',
                            backgroundImage:
                              item.style === 'dashed'
                                ? 'repeating-linear-gradient(45deg, var(--color-text), var(--color-text) 3px, transparent 3px, transparent 6px)'
                                : 'none',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-4">
                <StatusBadge variant="success">Python • Matched</StatusBadge>
                <StatusBadge variant="success">FastAPI • Matched</StatusBadge>
                <StatusBadge variant="error">Docker • Missing</StatusBadge>
              </div>
            </Card>
          </div>
        </section>

        <section className="mt-16 lg:mt-24">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                How DraftIQ works
              </h2>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                Built around transparent scoring and accessible monochrome status cues.
              </p>
            </div>
            <Link to="/resumes/analysis">
              <Button variant="secondary" size="sm" icon={FileSearch}>
                View Sample Analysis
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <Card key={title} padding="md">
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">{description}</p>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-[var(--color-text-muted)] sm:px-6 lg:px-8">
          <span>DraftIQ • Monochrome macOS-inspired design system</span>
          <span>Phase 2 Frontend Preview • Sample data only</span>
        </div>
      </footer>
    </div>
  );
}
