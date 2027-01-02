import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  FileSearch,
  FlaskConical,
  KeyRound,
  Mic,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  Drawer,
  Dropzone,
  EmptyState,
  ErrorState,
  Input,
  MacToggle,
  Slider,
  StatusBadge,
  useToast,
} from '../components';
import { GEMINI_MODEL } from '../config/gemini';
import { useAnalysis } from '../context/AnalysisContext';
import { useSettings } from '../context/SettingsContext';
import { SCORING_CATEGORIES } from '../data/scoringRubric';
import { MAX_PDF_PAGES, MAX_UPLOAD_MB, PdfExtractionError } from '../utils/pdfErrors';
import { extractTextFromPdf, formatFileSize } from '../utils/pdfExtractor';
import { scoreResume } from '../utils/resumeScorer';

const FOCUS_OPTIONS = [
  { value: 'all', label: 'All sections' },
  { value: 'ready', label: 'Ready now' },
  { value: 'tools', label: 'Career tools' },
  { value: 'rubric', label: 'Scoring rubric' },
  { value: 'privacy', label: 'Privacy & AI' },
];

const STAGE_OPTIONS = [
  { value: 'all', label: 'All stages' },
  { value: 'active', label: 'Active' },
  { value: 'setup', label: 'Needs setup' },
];

function getGreeting(displayName) {
  const hour = new Date().getHours();
  const base = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return displayName ? `${base}, ${displayName}` : base;
}

function formatActivityTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function DashboardPage() {
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const {
    analysis,
    versions,
    selectedJob,
    interviewSessions,
    saveNewVersion,
    activity,
    logActivity,
    matchScore,
    interviewReadiness,
  } = useAnalysis();
  const { hasApiKey, rememberOnDevice, hasConsented, displayName } = useSettings();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [focusFilter, setFocusFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [minRubricWeight, setMinRubricWeight] = useState(0);
  const [showRubric, setShowRubric] = useState(true);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const [quickUploading, setQuickUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);

  const hasRealAnalysis = Boolean(analysis && !analysis.isSample);
  const isDefaultFilters =
    !searchQuery.trim() &&
    focusFilter === 'all' &&
    stageFilter === 'all' &&
    minRubricWeight === 0 &&
    showRubric;

  const resetFilters = () => {
    setSearchQuery('');
    setFocusFilter('all');
    setStageFilter('all');
    setMinRubricWeight(0);
    setShowRubric(true);
  };

  const handleQuickPdfSelect = async (file) => {
    if (!file || quickUploading) return;
    setUploadError(null);
    setQuickUploading(true);

    try {
      const extracted = await extractTextFromPdf(file);
      const scored = scoreResume({
        text: extracted.text,
        pageCount: extracted.pageCount,
        extractionMetrics: extracted.extractionMetrics,
      });

      await saveNewVersion({
        fileName: extracted.fileName,
        pageCount: scored.pageCount,
        wordCount: scored.wordCount,
        text: extracted.text,
        extractionMetrics: extracted.extractionMetrics,
        score: scored.score,
        maxScore: scored.maxScore,
        breakdown: scored.breakdown,
        ai: null,
      });

      logActivity('Scored resume', `${extracted.fileName} (${scored.score} / 100)`);
      showToast({
        variant: 'success',
        title: 'Resume scored',
        message: `Calculated Resume quality score: ${scored.score} / 100.`,
      });
      navigate('/analysis');
    } catch (err) {
      if (err instanceof PdfExtractionError) {
        setUploadError({ title: err.title, message: err.message });
      } else {
        setUploadError({
          title: 'Could not read PDF',
          message:
            'Something went wrong while reading this PDF in your browser. Try re-exporting it as a standard text-based PDF.',
        });
      }
    } finally {
      setQuickUploading(false);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesSearch = (text) => {
    if (!normalizedQuery) return true;
    return String(text || '').toLowerCase().includes(normalizedQuery);
  };

  // Primary workspace cards (strictly real state & working actions)
  const coreCards = useMemo(() => {
    const keyStatusLabel = !hasApiKey
      ? 'Not configured'
      : rememberOnDevice
        ? 'Saved on device'
        : 'Held in memory';

    return [
      {
        id: 'score_primary',
        highlighted: true,
        focus: 'ready',
        stage: hasRealAnalysis ? 'active' : 'setup',
        searchText: 'resume quality score upload pdf analyze breakdown 100',
        title: hasRealAnalysis ? 'Resume quality score' : 'Analyze your resume',
        badge: hasRealAnalysis ? 'Measured' : 'Not measured yet',
        renderBody: () => (
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-highlight-badge-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-highlight-text)] border border-[var(--color-highlight-badge-border)]">
                  {hasRealAnalysis ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{hasRealAnalysis ? 'Local PDF score' : 'Ready to measure'}</span>
                </span>
                {hasRealAnalysis && (
                  <span className="font-mono-score text-xs text-[var(--color-highlight-muted)]">
                    {analysis.pageCount}p · {analysis.wordCount}w
                  </span>
                )}
              </div>

              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                {hasRealAnalysis ? 'Resume quality score' : 'Analyze your resume'}
              </h2>

              {hasRealAnalysis ? (
                <div className="space-y-1">
                  <p className="font-mono-score text-[32px] font-semibold leading-none tracking-tight text-[var(--color-highlight-text)]">
                    {analysis.score}
                    <span className="text-base font-normal text-[var(--color-highlight-muted)]">
                      {' '}/ 100
                    </span>
                  </p>
                  <p className="truncate text-[12px] text-[var(--color-highlight-muted)]">
                    {analysis.fileName}
                  </p>
                </div>
              ) : (
                <p className="text-[13px] leading-relaxed text-[var(--color-highlight-muted)]">
                  Upload a PDF resume (max {MAX_UPLOAD_MB} MB, {MAX_PDF_PAGES} pages) to compute a
                  deterministic score out of 100 right inside your browser.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[var(--color-highlight-muted)]">
                Estimate only
              </span>
              <Link to={hasRealAnalysis ? '/analysis' : '/resume'}>
                <Button variant="highlight" size="sm" iconRight={ArrowRight}>
                  {hasRealAnalysis ? 'Open Analysis' : 'Upload PDF'}
                </Button>
              </Link>
            </div>
          </div>
        ),
      },
      {
        id: 'sample_preview',
        focus: 'ready',
        stage: 'active',
        searchText: 'sample preview demo fictional jordan rivera breakdown tips',
        renderBody: () => (
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <StatusBadge variant="sample">Sample</StatusBadge>
              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-text)]">
                Try with sample resume
              </h2>
              <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                Explore the full 6-category score breakdown, summary, and tip card layout using a
                fictional candidate before uploading your own PDF.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="ui-tag">Fictional</span>
              <Link
                to="/analysis?sample=1"
                onClick={() => logActivity('Opened sample preview', 'Sample resume layout')}
              >
                <Button variant="secondary" size="sm" className="px-3.5" icon={FlaskConical}>
                  Preview
                </Button>
              </Link>
            </div>
          </div>
        ),
      },
      {
        id: 'gemini_key',
        focus: 'privacy',
        stage: hasApiKey ? 'active' : 'setup',
        searchText: 'gemini api key settings byok model consent localstorage memory',
        renderBody: () => (
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <StatusBadge variant={hasApiKey ? 'success' : 'info'} icon={KeyRound}>
                {keyStatusLabel}
              </StatusBadge>
              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-text)]">
                Gemini AI insights
              </h2>
              <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                Bring your own API key for factual summaries and rewrite tips. Scoring still works
                completely offline without a key.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="ui-tag font-mono-score text-[11px]">{GEMINI_MODEL}</span>
              <Link to="/coach">
                <Button variant="secondary" size="sm" className="px-3.5">
                  Ask Coach
                </Button>
              </Link>
            </div>
          </div>
        ),
      },
      {
        id: 'privacy_local',
        focus: 'privacy',
        stage: 'active',
        searchText: 'privacy local browser memory consent no backend security',
        renderBody: () => (
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <StatusBadge variant="info" icon={Shield}>
                Browser-only
              </StatusBadge>
              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-text)]">
                Privacy &amp; data flow
              </h2>
              <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                PDF parsing and scoring never leave your browser. Extracted text goes directly to
                Google Gemini only after your explicit consent ({hasConsented ? 'granted' : 'not yet granted'}).
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="ui-tag">No backend</span>
              <Link to="/settings">
                <Button variant="secondary" size="sm" className="px-3.5">
                  Privacy
                </Button>
              </Link>
            </div>
          </div>
        ),
      },
      {
        id: 'recent_activity',
        focus: 'ready',
        stage: activity.length > 0 ? 'active' : 'setup',
        searchText: 'recent activity history session log uploads',
        renderBody: () => (
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <StatusBadge variant="info" icon={Clock}>
                Session log
              </StatusBadge>
              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-text)]">
                Recent activity
              </h2>
              {activity.length === 0 ? (
                <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                  No activity yet in this session. Upload a PDF or preview the sample resume to get
                  started.
                </p>
              ) : (
                <ul className="space-y-2 list-none m-0 p-0">
                  {activity.slice(0, 3).map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-2 border-b last:border-b-0 border-[var(--color-border)] pb-2 last:pb-0 text-[12px]"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--color-text)] truncate">
                          {item.label}
                        </p>
                        {item.detail && (
                          <p className="text-[var(--color-text-muted)] truncate">{item.detail}</p>
                        )}
                      </div>
                      <span className="font-mono-score shrink-0 text-[11px] text-[var(--color-text-muted)]">
                        {formatActivityTime(item.timestamp)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="ui-tag font-mono-score">{activity.length} events</span>
              <Link to={hasRealAnalysis ? '/analysis' : '/resume'}>
                <Button variant="ghost" size="sm" iconRight={ArrowRight}>
                  {hasRealAnalysis ? 'View results' : 'Start now'}
                </Button>
              </Link>
            </div>
          </div>
        ),
      },
      {
        id: 'next_actions',
        focus: 'ready',
        stage: hasRealAnalysis && hasApiKey ? 'active' : 'setup',
        searchText: 'next best actions checklist upload api key consent review',
        renderBody: () => {
          const steps = [
            { done: hasRealAnalysis, label: 'Upload a PDF resume' },
            { done: hasApiKey, label: 'Add your Gemini API key' },
            { done: hasConsented, label: 'Grant AI consent before first run' },
          ];
          const completed = steps.filter((s) => s.done).length;
          return (
            <div className="flex h-full flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <StatusBadge variant={completed === 3 ? 'success' : 'pending'} icon={Sparkles}>
                  {completed} of 3 done
                </StatusBadge>
                <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-text)]">
                  Next best actions
                </h2>
                <ul className="space-y-2 list-none m-0 p-0">
                  {steps.map((step) => (
                    <li key={step.label} className="flex items-center gap-2 text-[13px]">
                      {step.done ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[var(--color-text)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="inline-block h-4 w-4 shrink-0 rounded-full border border-dashed border-[var(--color-border-strong)]"
                        />
                      )}
                      <span
                        className={
                          step.done
                            ? 'text-[var(--color-text-muted)] line-through'
                            : 'text-[var(--color-text)]'
                        }
                      >
                        {step.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center justify-end pt-1">
                <Link to={!hasRealAnalysis ? '/resume' : !hasApiKey ? '/settings' : '/analysis'}>
                  <Button variant="secondary" size="sm" iconRight={ArrowRight}>
                    {!hasRealAnalysis
                      ? 'Upload PDF'
                      : !hasApiKey
                        ? 'Open Settings'
                        : 'Open Analysis'}
                  </Button>
                </Link>
              </div>
            </div>
          );
        },
      },
    ];
  }, [
    analysis,
    hasRealAnalysis,
    hasApiKey,
    rememberOnDevice,
    hasConsented,
    activity,
    logActivity,
  ]);

  const visibleCoreCards = useMemo(() => {
    return coreCards.filter((card) => {
      if (focusFilter !== 'all' && focusFilter !== card.focus) return false;
      if (stageFilter !== 'all' && stageFilter !== card.stage) return false;
      return matchesSearch(card.searchText);
    });
  }, [coreCards, focusFilter, stageFilter, normalizedQuery]);

  const careerTools = useMemo(() => {
    const missingCount = selectedJob?.missingKeywords?.length || 0;
    return [
      {
        id: 'interview',
        to: '/interview',
        title: 'Mock Interview',
        icon: Mic,
        metric:
          interviewReadiness !== null
            ? `${interviewReadiness}% readiness`
            : `${interviewSessions.length} sessions`,
        status: interviewSessions.length > 0 ? 'Active' : 'Ready',
        stage: interviewSessions.length > 0 ? 'active' : 'setup',
        description:
          'Practice role-specific questions with deterministic STAR structure scoring and optional Gemini notes.',
      },
      {
        id: 'roadmap',
        to: '/roadmap',
        title: 'Skill Gap & Roadmap',
        icon: Compass,
        metric: selectedJob ? `${missingCount} missing skill${missingCount === 1 ? '' : 's'}` : 'No job match yet',
        status: selectedJob ? 'Active' : 'Needs job',
        stage: selectedJob ? 'active' : 'setup',
        description:
          'Ordered practice roadmap built strictly from real missing keywords — zero invented external links.',
      },
      {
        id: 'progress',
        to: '/progress',
        title: 'Progress',
        icon: TrendingUp,
        metric: `${versions.length} version${versions.length === 1 ? '' : 's'} saved`,
        status: versions.length > 0 || interviewSessions.length > 0 ? 'Active' : 'Ready',
        stage: versions.length > 0 || interviewSessions.length > 0 ? 'active' : 'setup',
        description:
          'Score history charts across saved resume versions and completed mock interview sessions.',
      },
    ];
  }, [selectedJob, interviewReadiness, interviewSessions.length, versions.length]);

  const visibleRubricCards = useMemo(() => {
    if (!showRubric) return [];
    if (focusFilter !== 'all' && focusFilter !== 'rubric') return [];
    if (stageFilter !== 'all' && stageFilter !== 'active') return [];
    return SCORING_CATEGORIES.filter((cat) => {
      if (cat.max < minRubricWeight) return false;
      return matchesSearch(`${cat.label} ${cat.description} ${cat.max} pts rubric`);
    });
  }, [showRubric, focusFilter, stageFilter, minRubricWeight, normalizedQuery]);

  const visibleTools = useMemo(() => {
    if (focusFilter !== 'all' && focusFilter !== 'tools') return [];
    if (stageFilter !== 'all' && stageFilter !== 'active' && stageFilter !== 'setup') return [];
    return careerTools.filter((tool) => {
      if (stageFilter !== 'all' && stageFilter !== tool.stage) return false;
      return matchesSearch(`${tool.title} ${tool.description} ${tool.metric}`);
    });
  }, [careerTools, focusFilter, stageFilter, normalizedQuery]);

  const totalVisible =
    visibleCoreCards.length + visibleTools.length + visibleRubricCards.length;

  const filterControls = (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
          Stage
        </p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by stage">
          {STAGE_OPTIONS.map((opt) => {
            const active = stageFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStageFilter(opt.value)}
                className={[
                  'rounded-full px-3 py-1.5 text-[12px] font-medium cursor-pointer transition-[background-color,color,border-color] duration-200',
                  active
                    ? 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] border border-transparent'
                    : 'bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] hover:bg-[var(--color-hover)]',
                ].join(' ')}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-[var(--color-border)] pt-4">
        <Slider
          id="rubric-weight-slider"
          label="Min. rubric weight"
          min={0}
          max={25}
          step={5}
          value={minRubricWeight}
          onChange={setMinRubricWeight}
          formatValue={(v) => `${v} pts`}
          description="Filters the 6 fixed scoring category cards by point weight."
        />
      </div>

      <div className="border-t border-[var(--color-border)] pt-4">
        <MacToggle
          id="show-rubric-toggle"
          size="sm"
          className="w-full"
          checked={showRubric}
          onChange={setShowRubric}
          label="Show scoring rubric"
          description="Display the 6 fixed category weight cards."
        />
      </div>

      {!isDefaultFilters && (
        <div className="border-t border-[var(--color-border)] pt-4">
          <Button variant="secondary" size="sm" fullWidth icon={RotateCcw} onClick={resetFilters}>
            Clear filters
          </Button>
        </div>
      )}
    </div>
  );

  const statRow = (
    <div
      aria-label="Workspace metrics"
      className="flex flex-wrap items-center gap-y-2 text-[13px] text-[var(--color-text-muted)]"
    >
      <div className="flex items-baseline gap-2 pr-4 sm:pr-6">
        <span className="text-[12px]">Resume score</span>
        <span className="font-mono-score font-semibold text-[var(--color-text)]">
          {hasRealAnalysis ? `${analysis.score} / 100` : 'Not measured yet'}
        </span>
      </div>

      <span
        aria-hidden="true"
        className="hidden sm:inline-block h-4 w-px bg-[var(--color-divider)]"
      />

      <div className="flex items-baseline gap-2 sm:px-6 pr-4">
        <span className="text-[12px]">Match score</span>
        <span className="font-mono-score font-medium text-[var(--color-text-muted)]">
          {matchScore !== null ? `${matchScore}%` : 'Not measured yet'}
        </span>
      </div>

      <span
        aria-hidden="true"
        className="hidden sm:inline-block h-4 w-px bg-[var(--color-divider)]"
      />

      <div className="flex items-baseline gap-2 sm:pl-6">
        <span className="text-[12px]">Interview readiness</span>
        <span className="font-mono-score font-medium text-[var(--color-text-muted)]">
          {interviewReadiness !== null ? `${interviewReadiness}%` : 'Not measured yet'}
        </span>
      </div>
    </div>
  );

  const motionCardProps = (index) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.22, delay: Math.min(index * 0.03, 0.18), ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <AppShell
      showGreeting
      title={getGreeting(displayName)}
      statRow={statRow}
      headerRight={
        <Button
          variant="secondary"
          size="sm"
          icon={SlidersHorizontal}
          onClick={() => setFilterDrawerOpen(true)}
          className="lg:hidden"
        >
          Filters
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Horizontal white search / action card (20px radius, labelled 40px inputs, black pill button) */}
        <section
          aria-label="Workspace search and actions"
          className="ui-card p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_auto] lg:items-end">
            <Input
              id="dashboard-search"
              label="Search"
              icon={Search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cards, rubric, or tools..."
            />

            <div className="flex flex-col gap-1.5 min-w-0">
              <label
                htmlFor="dashboard-focus"
                className="text-[12px] font-medium text-[var(--color-text)] select-none"
              >
                Focus
              </label>
              <select
                id="dashboard-focus"
                value={focusFilter}
                onChange={(e) => setFocusFilter(e.target.value)}
                className="ui-input cursor-pointer"
              >
                {FOCUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <label
                htmlFor="dashboard-stage"
                className="text-[12px] font-medium text-[var(--color-text)] select-none"
              >
                Stage
              </label>
              <select
                id="dashboard-stage"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="ui-input cursor-pointer"
              >
                {STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              {!isDefaultFilters && (
                <Button variant="secondary" size="md" onClick={resetFilters}>
                  Reset
                </Button>
              )}
              <Link to={hasRealAnalysis ? '/analysis' : '/resume'} className="w-full lg:w-auto">
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  icon={hasRealAnalysis ? FileSearch : Upload}
                >
                  {hasRealAnalysis ? 'Open Analysis' : 'Analyze PDF'}
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Workspace columns: 260px side column (upload + filter) + 3-col main area */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          {/* Side column (~260px) */}
          <aside
            aria-label="Upload and filters"
            className="w-full shrink-0 space-y-4 lg:w-[260px]"
          >
            <Card title="Quick upload" padding="md">
              <div className="space-y-3">
                <Dropzone
                  compact
                  onFileSelect={handleQuickPdfSelect}
                  disabled={quickUploading}
                  maxSizeMb={MAX_UPLOAD_MB}
                  maxPages={MAX_PDF_PAGES}
                  selectedFileName={hasRealAnalysis ? analysis.fileName : undefined}
                  inputLabel="Quick upload PDF resume"
                />

                {quickUploading && (
                  <p role="status" className="text-center text-[12px] text-[var(--color-text-muted)]">
                    Extracting text and calculating score…
                  </p>
                )}

                {uploadError && (
                  <ErrorState
                    title={uploadError.title}
                    message={uploadError.message}
                    retryLabel="Dismiss"
                    onRetry={() => setUploadError(null)}
                    className="p-4"
                  />
                )}

                {hasRealAnalysis && !quickUploading && (
                  <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-[12px]">
                    <p className="truncate font-medium text-[var(--color-text)]">
                      {analysis.fileName}
                    </p>
                    <p className="mt-0.5 font-mono-score text-[var(--color-text-muted)]">
                      {analysis.score} / 100 · {analysis.wordCount} words
                    </p>
                  </div>
                )}
              </div>
            </Card>

            {/* Desktop filter card (opens in Drawer below 1024px) */}
            <div className="hidden lg:block">
              <Card title="Filters" padding="md">
                {filterControls}
              </Card>
            </div>
          </aside>

          {/* Main 3-column card grid (16px gaps) */}
          <div className="min-w-0 flex-1 space-y-6">
            {totalVisible === 0 ? (
              <Card>
                <EmptyState
                  icon={Search}
                  title="No matching cards"
                  description="Try clearing your search term, changing focus, or lowering the rubric weight slider."
                  actionLabel="Clear filters"
                  onAction={resetFilters}
                />
              </Card>
            ) : (
              <>
                {visibleCoreCards.length > 0 && (
                  <section aria-label="Workspace overview" className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                        Workspace
                      </h2>
                      <span className="font-mono-score text-[12px] text-[var(--color-text-muted)]">
                        {visibleCoreCards.length} cards
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {visibleCoreCards.map((card, idx) => (
                        <motion.div
                          key={card.id}
                          {...motionCardProps(idx)}
                          className="min-w-0"
                        >
                          <Card
                            highlighted={Boolean(card.highlighted)}
                            interactive={!card.highlighted}
                            padding="md"
                            className="h-full"
                          >
                            {card.renderBody()}
                          </Card>
                        </motion.div>
                      ))}
                    </div>
                  </section>
                )}

                {visibleRubricCards.length > 0 && (
                  <section aria-label="Scoring rubric categories" className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                        Scoring rubric (100 pts)
                      </h2>
                      <span className="font-mono-score text-[12px] text-[var(--color-text-muted)]">
                        {visibleRubricCards.length} of {SCORING_CATEGORIES.length} shown
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {visibleRubricCards.map((cat, idx) => {
                        const match = hasRealAnalysis
                          ? analysis.breakdown.find((b) => b.id === cat.id)
                          : null;
                        return (
                          <motion.div
                            key={cat.id}
                            {...motionCardProps(idx)}
                            className="min-w-0"
                          >
                            <Card interactive padding="md" className="flex h-full flex-col justify-between gap-4">
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="text-[15px] font-semibold leading-snug text-[var(--color-text)]">
                                    {cat.label}
                                  </h3>
                                  <span className="ui-tag font-mono-score shrink-0">
                                    {match ? `${match.earned}/${cat.max}` : `${cat.max} pts`}
                                  </span>
                                </div>
                                <p className="text-[12px] leading-relaxed text-[var(--color-text-muted)]">
                                  {cat.description}
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3">
                                <span className="font-mono-score text-[11px] text-[var(--color-text-muted)]">
                                  {match ? `${match.earned} / ${cat.max} earned` : 'Not measured yet'}
                                </span>
                                <Link
                                  to={hasRealAnalysis ? '/analysis' : '/analysis?sample=1'}
                                  className="text-[12px] font-medium text-[var(--color-link)] underline underline-offset-4 hover:opacity-75"
                                >
                                  Inspect
                                </Link>
                              </div>
                            </Card>
                          </motion.div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {visibleTools.length > 0 && (
                  <section aria-label="Career practice and progress tools" className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                        Practice &amp; progress
                      </h2>
                      <span className="font-mono-score text-[12px] text-[var(--color-text-muted)]">
                        {visibleTools.length} tools
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {visibleTools.map((tool) => {
                        const ToolIcon = tool.icon;
                        return (
                          <Card
                            key={tool.id}
                            interactive
                            padding="md"
                            className="flex h-full flex-col justify-between gap-4"
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <StatusBadge
                                  variant={tool.stage === 'active' ? 'success' : 'info'}
                                  icon={ToolIcon}
                                >
                                  {tool.status}
                                </StatusBadge>
                                <span className="font-mono-score text-[11px] text-[var(--color-text-muted)]">
                                  {tool.metric}
                                </span>
                              </div>
                              <h3 className="text-[16px] font-semibold text-[var(--color-text)]">
                                {tool.title}
                              </h3>
                              <p className="text-[12px] leading-relaxed text-[var(--color-text-muted)]">
                                {tool.description}
                              </p>
                            </div>
                            <div className="flex justify-end border-t border-[var(--color-border)] pt-3">
                              <Link to={tool.to}>
                                <Button variant="secondary" size="sm" iconRight={ArrowRight}>
                                  Open
                                </Button>
                              </Link>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            )}

            <p className="text-[11px] text-[var(--color-text-muted)]">
              Tip: Resume scores are deterministic client-side estimates, not real ATS results or
              hiring predictions. File limits: PDF only, max {MAX_UPLOAD_MB} MB ({formatFileSize(MAX_UPLOAD_MB * 1024 * 1024)}), max {MAX_PDF_PAGES} pages.
            </p>
          </div>
        </div>
      </div>

      {/* Tablet/mobile slide-over filter drawer */}
      <Drawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="Filters"
        description="Narrow workspace cards and scoring rubric categories."
      >
        {filterControls}
      </Drawer>
    </AppShell>
  );
}
