import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  FileSearch,
  FlaskConical,
  Info,
  KeyRound,
  Settings,
  Sparkles,
  Upload,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  ConsentModal,
  EmptyState,
  ErrorState,
  ScoreBreakdownCard,
  ScoreRing,
  Skeleton,
  StatusBadge,
  TipCard,
  useToast,
} from '../components';
import { BRAND_NAME } from '../config/brand';
import { useAnalysis } from '../context/AnalysisContext';
import { useSettings } from '../context/SettingsContext';
import { SAMPLE_ANALYSIS } from '../data/sampleAnalysis';
import { AiAnalysisError } from '../utils/aiErrors';
import { analyzeResumeWithGemini } from '../utils/geminiClient';

const PRIORITY_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'high', label: 'High' },
  { key: 'medium', label: 'Medium' },
  { key: 'low', label: 'Low' },
];

export function ResultsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { analysis: realAnalysis, saveAiForAnalysis, clearAnalysis, logActivity } = useAnalysis();
  const { apiKey, hasApiKey, hasConsented, grantConsent } = useSettings();
  const { showToast } = useToast();

  const wantsSample = searchParams.get('sample') === '1';
  const [showSampleWhenEmpty, setShowSampleWhenEmpty] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);
  const requestIdRef = useRef(0);

  const activeAnalysis = useMemo(() => {
    if (wantsSample) return SAMPLE_ANALYSIS;
    if (realAnalysis) return realAnalysis;
    return showSampleWhenEmpty ? SAMPLE_ANALYSIS : null;
  }, [wantsSample, realAnalysis, showSampleWhenEmpty]);

  const isSample = Boolean(activeAnalysis?.isSample);

  const filteredTips = useMemo(() => {
    const tips = activeAnalysis?.ai?.tips || [];
    if (priorityFilter === 'all') return tips;
    return tips.filter((tip) => String(tip.priority).toLowerCase() === priorityFilter);
  }, [activeAnalysis, priorityFilter]);

  const runGeminiAnalysis = async () => {
    if (!realAnalysis?.text || aiLoading) return;
    if (!hasApiKey) {
      setAiError({
        code: 'NO_API_KEY',
        title: 'API key required',
        message:
          'Add your own Google Gemini API key in Settings to generate a summary and improvement tips. Your rule-based score still works without a key.',
      });
      return;
    }

    const reqId = requestIdRef.current + 1;
    requestIdRef.current = reqId;
    setAiLoading(true);
    setAiError(null);

    try {
      const result = await analyzeResumeWithGemini({
        apiKey,
        resumeText: realAnalysis.text,
      });

      if (requestIdRef.current !== reqId) return;

      await saveAiForAnalysis(realAnalysis.id, realAnalysis.text, result);
      logActivity('Generated AI insights', realAnalysis.fileName);
      setPriorityFilter('all');
      showToast({
        variant: 'success',
        title: 'AI insights ready',
        message: 'Summary, strengths, and improvement tips generated from your resume.',
      });
    } catch (err) {
      if (requestIdRef.current !== reqId) return;
      if (err instanceof AiAnalysisError) {
        setAiError({ code: err.code, title: err.title, message: err.message });
      } else {
        setAiError({
          code: 'UNKNOWN_AI_ERROR',
          title: 'AI analysis unavailable',
          message:
            'Gemini could not complete this request right now. Your rule-based score is still available above.',
        });
      }
    } finally {
      if (requestIdRef.current === reqId) {
        setAiLoading(false);
      }
    }
  };

  const handleRequestAi = () => {
    if (!hasApiKey) {
      navigate('/settings');
      return;
    }
    if (!hasConsented) {
      setConsentModalOpen(true);
      return;
    }
    runGeminiAnalysis();
  };

  const handleConsentConfirm = () => {
    setConsentModalOpen(false);
    grantConsent();
    runGeminiAnalysis();
  };

  const handleHideSample = () => {
    if (wantsSample) {
      setSearchParams({}, { replace: true });
      if (realAnalysis) return;
    }
    setShowSampleWhenEmpty(false);
  };

  const handleAnalyzeAnother = () => {
    requestIdRef.current += 1;
    setAiLoading(false);
    setAiError(null);
    clearAnalysis();
    navigate('/resume');
  };

  return (
    <AppShell
      title="AI CV Analysis"
      subtitle="Resume quality score, breakdown, summary, strengths, and practical tips."
      headerRight={
        <Link to="/resume">
          <Button variant="secondary" size="sm" icon={Upload}>
            Upload PDF
          </Button>
        </Link>
      }
    >
      <div className="space-y-5">
        {!activeAnalysis ? (
          <Card highlighted padding="lg">
            <div className="mx-auto flex max-w-lg flex-col items-center gap-4 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-highlight-badge-border)] bg-[var(--color-highlight-badge-bg)] text-[var(--color-highlight-text)]">
                <FileSearch className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <h2 className="text-[20px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                  No resume analyzed yet
                </h2>
                <p className="text-[13px] leading-relaxed text-[var(--color-highlight-muted)]">
                  Upload a PDF on My Resume to calculate your real Resume quality score, or load the
                  fictional sample preview.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <Link to="/resume">
                  <Button variant="highlight" size="sm" icon={Upload}>
                    Go to My Resume
                  </Button>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setPriorityFilter('all');
                    setShowSampleWhenEmpty(true);
                    logActivity('Loaded sample preview', 'Sample resume');
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-current/30 bg-transparent px-3.5 text-xs font-medium text-[var(--color-highlight-text)] cursor-pointer transition-opacity hover:opacity-80"
                >
                  Load Sample Preview
                </button>
              </div>
            </div>
          </Card>
        ) : (
          <>
            {/* Mode notice banner */}
            {isSample ? (
              <div
                role="region"
                aria-label="Sample data notice"
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-[16px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-3.5 sm:px-5"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <FlaskConical
                    className="h-5 w-5 shrink-0 mt-0.5 text-[var(--color-text)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge variant="sample">Sample</StatusBadge>
                      <span className="text-sm font-semibold text-[var(--color-text)]">
                        Preview using fictional sample data
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                      Showing a fictional resume (&ldquo;Jordan Rivera&rdquo;). Upload a PDF on My
                      Resume to compute your real local score.
                    </p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 self-start sm:self-center"
                  onClick={handleHideSample}
                >
                  {realAnalysis ? 'Back to my PDF' : 'Hide sample'}
                </Button>
              </div>
            ) : (
              <div
                role="region"
                aria-label="Local analysis notice"
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3.5 sm:px-5"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 mt-0.5 text-[var(--color-text)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge variant="success" icon={CheckCircle2}>
                        Local PDF score
                      </StatusBadge>
                      <span className="text-sm font-semibold text-[var(--color-text)] truncate">
                        {activeAnalysis.fileName}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                      Extracted and scored locally in your browser
                      {activeAnalysis.id ? ' and saved in IndexedDB on this device.' : ' memory.'}{' '}
                      Nothing was sent to a {BRAND_NAME} server.
                    </p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 self-start sm:self-center"
                  onClick={handleAnalyzeAnother}
                >
                  Analyze another PDF
                </Button>
              </div>
            )}

            {/* Score overview card */}
            <Card padding="lg">
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8">
                <ScoreRing
                  score={activeAnalysis.score}
                  size={148}
                  strokeWidth={8}
                  label="Resume quality score"
                  sublabel="Estimate out of 100"
                  className="shrink-0"
                />

                <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    {isSample && <StatusBadge variant="sample">Sample</StatusBadge>}
                    <span className="text-xs font-medium text-[var(--color-text-muted)]">
                      {activeAnalysis.fileName} • {activeAnalysis.pageCount}{' '}
                      {activeAnalysis.pageCount === 1 ? 'page' : 'pages'} • {activeAnalysis.wordCount}{' '}
                      words
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--color-text)]">
                    Resume quality score: {activeAnalysis.score} / 100
                  </h2>

                  <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                    Calculated from fixed deterministic rules across 6 categories totaling 100
                    points. The same PDF always produces the exact same score.
                  </p>

                  <div className="inline-flex items-start gap-2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3.5 py-2.5 text-left text-xs text-[var(--color-text-muted)]">
                    <Info
                      className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-text)]"
                      aria-hidden="true"
                    />
                    <span>
                      This score is an <strong className="text-[var(--color-text)]">estimate</strong>{' '}
                      for writing clarity — not a real ATS result or a hiring prediction.
                    </span>
                  </div>
                </div>
              </div>
            </Card>

            {/* 6-category explainable breakdown */}
            <ScoreBreakdownCard breakdown={activeAnalysis.breakdown} isSample={isSample} />

            {/* AI Summary, Strengths & Tips */}
            {activeAnalysis.ai ? (
              <>
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                  <Card
                    title="Resume summary"
                    subtitle="3 to 5 sentences grounded strictly in the resume."
                    badge={
                      isSample ? (
                        <StatusBadge variant="sample">Sample</StatusBadge>
                      ) : (
                        <StatusBadge variant="info" icon={Sparkles}>
                          Gemini AI
                        </StatusBadge>
                      )
                    }
                    className="lg:col-span-3"
                  >
                    <p className="glass-reading p-4 text-sm leading-relaxed text-[var(--color-text)]">
                      {activeAnalysis.ai.summary}
                    </p>
                  </Card>

                  <Card
                    title="Strengths"
                    badge={
                      isSample ? (
                        <StatusBadge variant="sample">Sample</StatusBadge>
                      ) : (
                        <StatusBadge variant="info" icon={Sparkles}>
                          Gemini AI
                        </StatusBadge>
                      )
                    }
                    className="lg:col-span-2"
                  >
                    <ul className="space-y-3 list-none m-0 p-0">
                      {activeAnalysis.ai.strengths.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed">
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-text)]"
                            aria-hidden="true"
                          />
                          <span className="text-[var(--color-text-muted)]">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </div>

                <Card
                  title="Practical tips to improve"
                  subtitle="Actionable rewrites marking missing metrics with bracketed placeholders like [X%]."
                  badge={
                    isSample ? (
                      <StatusBadge variant="sample">Sample</StatusBadge>
                    ) : (
                      <StatusBadge variant="info" icon={Sparkles}>
                        Gemini AI
                      </StatusBadge>
                    )
                  }
                  actions={
                    !isSample ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Sparkles}
                        loading={aiLoading}
                        onClick={handleRequestAi}
                      >
                        Regenerate
                      </Button>
                    ) : null
                  }
                >
                  {aiError && (
                    <div className="mb-4">
                      <ErrorState
                        title={aiError.title}
                        message={aiError.message}
                        onRetry={
                          aiError.code === 'INVALID_API_KEY' || aiError.code === 'NO_API_KEY'
                            ? () => navigate('/settings')
                            : handleRequestAi
                        }
                        retryLabel={
                          aiError.code === 'INVALID_API_KEY' || aiError.code === 'NO_API_KEY'
                            ? 'Open Settings'
                            : 'Try again'
                        }
                      />
                    </div>
                  )}

                  <div
                    role="group"
                    aria-label="Filter tips by priority"
                    className="mb-5 flex flex-wrap gap-2"
                  >
                    {PRIORITY_FILTERS.map(({ key, label }) => {
                      const active = priorityFilter === key;
                      const count =
                        key === 'all'
                          ? activeAnalysis.ai.tips.length
                          : activeAnalysis.ai.tips.filter(
                              (tip) => String(tip.priority).toLowerCase() === key
                            ).length;
                      return (
                        <Button
                          key={key}
                          variant={active ? 'primary' : 'secondary'}
                          size="sm"
                          aria-pressed={active}
                          onClick={() => setPriorityFilter(key)}
                        >
                          {label} ({count})
                        </Button>
                      );
                    })}
                  </div>

                  {filteredTips.length === 0 ? (
                    <EmptyState
                      title="No tips in this priority"
                      description="Choose another priority filter to inspect all suggestions."
                      actionLabel="Show all tips"
                      onAction={() => setPriorityFilter('all')}
                    />
                  ) : (
                    <div className="space-y-4">
                      {filteredTips.map((tip, idx) => (
                        <TipCard key={`${tip.section}-${idx}`} tip={tip} />
                      ))}
                    </div>
                  )}
                </Card>
              </>
            ) : aiLoading ? (
              <div className="space-y-4">
                <Card
                  title="Generating AI summary & tips..."
                  subtitle="Requesting structured JSON from Google Gemini using only facts from your resume."
                  badge={<StatusBadge variant="pending">Analyzing</StatusBadge>}
                >
                  <Skeleton variant="line" count={4} label="Loading Gemini summary and tips" />
                </Card>
              </div>
            ) : (
              <Card
                title="AI summary & improvement tips"
                subtitle="Uses your own Google Gemini API key directly from your browser."
                badge={
                  hasApiKey ? (
                    <StatusBadge variant="info" icon={Sparkles}>
                      Ready
                    </StatusBadge>
                  ) : (
                    <StatusBadge variant="info" icon={KeyRound}>
                      Key needed
                    </StatusBadge>
                  )
                }
              >
                <div className="space-y-4">
                  {aiError && (
                    <ErrorState
                      title={aiError.title}
                      message={aiError.message}
                      onRetry={
                        aiError.code === 'INVALID_API_KEY' || aiError.code === 'NO_API_KEY'
                          ? () => navigate('/settings')
                          : handleRequestAi
                      }
                      retryLabel={
                        aiError.code === 'INVALID_API_KEY' || aiError.code === 'NO_API_KEY'
                          ? 'Open Settings'
                          : 'Try again'
                      }
                    />
                  )}

                  <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                    Your rule-based{' '}
                    <strong className="text-[var(--color-text)]">Resume quality score</strong> above
                    is complete and works without an API key.
                    {hasApiKey
                      ? ' Click below to send only your extracted resume text to Google\u2019s Gemini API for a factual summary, strengths, and practical rewrites.'
                      : ' Add your own Gemini API key in Settings to generate a summary, strengths, and practical rewrites.'}
                  </p>

                  <div className="flex flex-wrap gap-3">
                    {hasApiKey ? (
                      <Button
                        variant="primary"
                        size="md"
                        icon={Sparkles}
                        onClick={handleRequestAi}
                      >
                        Generate AI Summary &amp; Tips
                      </Button>
                    ) : (
                      <Link to="/settings">
                        <Button variant="primary" size="md" icon={Settings}>
                          Add API key in Settings
                        </Button>
                      </Link>
                    )}

                    <Link to="/analysis?sample=1">
                      <Button variant="ghost" size="md" icon={FlaskConical}>
                        Preview Sample AI Layout
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            )}
          </>
        )}
      </div>

      <ConsentModal
        open={consentModalOpen}
        onCancel={() => setConsentModalOpen(false)}
        onConfirm={handleConsentConfirm}
      />
    </AppShell>
  );
}
