import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Sparkles,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  EmptyState,
  Input,
  ScoreRing,
  StatusBadge,
  useToast,
} from '../components';
import { useAnalysis } from '../context/AnalysisContext';
import { matchResumeToJob } from '../utils/jobMatcher';

export function JobMatchPage() {
  const {
    analysis,
    selectedJob,
    savedJobs,
    setSelectedJob,
    saveJobAnalysis,
    deleteSavedJob,
    logActivity,
  } = useAnalysis();
  const { showToast } = useToast();

  const [title, setTitle] = useState(selectedJob?.title || '');
  const [company, setCompany] = useState(selectedJob?.company || '');
  const [description, setDescription] = useState(selectedJob?.description || '');
  const [formError, setFormError] = useState('');
  const [result, setResult] = useState(selectedJob || null);

  const hasRealResume = Boolean(analysis && !analysis.isSample && analysis.text);

  const liveStats = useMemo(() => {
    if (!result) return null;
    return {
      matchPercent: result.matchPercent,
      matched: result.matchedKeywords || [],
      missing: result.missingKeywords || [],
      tips: result.tips || [],
    };
  }, [result]);

  const handleCompare = async (e) => {
    e.preventDefault();
    const cleanDesc = description.trim();
    if (!cleanDesc) {
      setFormError('Paste a job description before calculating keyword match.');
      return;
    }
    setFormError('');

    const resumeText = hasRealResume ? analysis.text : '';
    const match = matchResumeToJob(resumeText, cleanDesc);
    const saved = await saveJobAnalysis({
      title: title.trim() || 'Target role',
      company: company.trim(),
      description: cleanDesc,
      ...match,
    });

    setResult(saved);
    logActivity('Matched job description', `${saved.title} (${saved.matchPercent}%)`);
    showToast({
      variant: 'success',
      title: 'Match calculated',
      message: `${saved.matchedKeywords.length} matched, ${saved.missingKeywords.length} missing keyword(s).`,
    });
  };

  const handleSelectSaved = (job) => {
    setSelectedJob(job);
    setResult(job);
    setTitle(job.title || '');
    setCompany(job.company || '');
    setDescription(job.description || '');
  };

  const handleDeleteSaved = async (job) => {
    const next = await deleteSavedJob(job.id);
    if (result?.id === job.id) {
      setResult(next || null);
    }
    logActivity('Deleted saved job', job.title);
    showToast({
      variant: 'success',
      title: 'Job removed',
      message: `Deleted "${job.title}" from local storage.`,
    });
  };

  return (
    <AppShell
      title="Job Match"
      subtitle="Compare your active resume against a pasted job description using deterministic keyword matching."
      headerRight={
        hasRealResume ? (
          <span className="ui-tag font-mono-score">Using: {analysis.fileName}</span>
        ) : (
          <Link to="/resume">
            <Button variant="secondary" size="sm" icon={Upload}>
              Upload Resume
            </Button>
          </Link>
        )
      }
    >
      <div className="space-y-5">
        {/* Highlighted summary card (single .ui-card-highlight per view) */}
        <Card highlighted padding="lg">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-highlight-badge-border)] bg-[var(--color-highlight-badge-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-highlight-text)]">
                  <Target className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Deterministic keyword match</span>
                </span>
                {liveStats && (
                  <span className="font-mono-score text-xs text-[var(--color-highlight-muted)]">
                    {liveStats.matched.length} matched · {liveStats.missing.length} missing
                  </span>
                )}
              </div>
              <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                {liveStats
                  ? `${result.title} — ${liveStats.matchPercent}% keyword match`
                  : 'Match score: Not measured yet'}
              </h2>
              <p className="text-[13px] text-[var(--color-highlight-muted)]">
                Matched jobs automatically feed context into Career Coach and Cover Letter drafts.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link to="/cover-letter">
                <Button variant="highlight" size="sm" iconRight={ArrowRight}>
                  Draft Cover Letter
                </Button>
              </Link>
            </div>
          </div>
        </Card>

        {!hasRealResume && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-3 text-[13px]"
          >
            <span className="text-[var(--color-text-muted)]">
              <strong className="text-[var(--color-text)]">No resume uploaded yet.</strong> Upload
              a PDF on My Resume for real matched vs. missing results (currently all JD terms will
              appear missing).
            </span>
            <Link to="/resume">
              <Button variant="secondary" size="sm" icon={Upload}>
                Go to My Resume
              </Button>
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          {/* Job Description Form */}
          <Card title="Paste job description" subtitle="Stored locally in IndexedDB so Career Coach and Cover Letter can reference it.">
            <form onSubmit={handleCompare} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  id="job-match-title"
                  label="Role title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Frontend Engineer"
                />
                <Input
                  id="job-match-company"
                  label="Company (optional)"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g., Northstar Labs"
                />
              </div>

              <Input
                id="job-match-description"
                as="textarea"
                rows={9}
                label="Job description"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Paste responsibilities, required skills, and preferred qualifications..."
                error={formError}
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Calculated strictly in JS — never sent to AI unless you ask Coach or Cover Letter.
                </p>
                <Button type="submit" variant="primary" size="md" icon={Target}>
                  Calculate Match
                </Button>
              </div>
            </form>
          </Card>

          {/* Match Breakdown */}
          <div className="space-y-5">
            {!liveStats ? (
              <Card>
                <EmptyState
                  icon={Target}
                  title="No job compared yet"
                  description="Paste a job description on the left to inspect matched keywords, missing terms, and honest tailoring tips."
                />
              </Card>
            ) : (
              <>
                <Card padding="lg">
                  <div className="flex flex-col items-center gap-5 sm:flex-row">
                    <ScoreRing
                      score={liveStats.matchPercent}
                      size={128}
                      strokeWidth={11}
                      label="Match score"
                      sublabel="Keyword overlap"
                      className="shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
                      <p className="text-[18px] font-semibold text-[var(--color-text)] truncate">
                        {result.title}
                      </p>
                      {result.company && (
                        <p className="text-[13px] text-[var(--color-text-muted)]">{result.company}</p>
                      )}
                      <p className="text-[12px] text-[var(--color-text-muted)] font-mono-score">
                        {liveStats.matched.length} of{' '}
                        {liveStats.matched.length + liveStats.missing.length} extracted keywords
                        found
                      </p>
                      <p className="text-[11px] text-[var(--color-text-muted)]">
                        Deterministic keyword estimate — not a hiring prediction.
                      </p>
                    </div>
                  </div>
                </Card>

                <Card title="Matched keywords" badge={<span className="ui-tag font-mono-score">{liveStats.matched.length}</span>}>
                  {liveStats.matched.length === 0 ? (
                    <p className="text-[13px] text-[var(--color-text-muted)]">
                      No matching keywords detected in your active resume.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {liveStats.matched.map((kw) => (
                        <StatusBadge key={kw} variant="success" icon={CheckCircle2}>
                          {kw}
                        </StatusBadge>
                      ))}
                    </div>
                  )}
                </Card>

                <Card title="Missing keywords" badge={<span className="ui-tag font-mono-score">{liveStats.missing.length}</span>}>
                  {liveStats.missing.length === 0 ? (
                    <p className="text-[13px] text-[var(--color-text-muted)]">
                      Every extracted keyword from this job description already appears in your resume.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {liveStats.missing.map((kw) => (
                        <StatusBadge key={kw} variant="warning" icon={AlertCircle}>
                          {kw}
                        </StatusBadge>
                      ))}
                    </div>
                  )}
                </Card>

                {liveStats.tips.length > 0 && (
                  <Card title="Tailoring tips" badge={<StatusBadge variant="info" icon={Sparkles}>Rule-based</StatusBadge>}>
                    <ul className="space-y-2.5 list-disc list-inside text-[13px] text-[var(--color-text-muted)]">
                      {liveStats.tips.map((tip, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
              </>
            )}
          </div>
        </div>

        {/* Saved jobs list */}
        <Card
          title="Saved job comparisons"
          subtitle="Click any saved job to switch active context for Dashboard, Coach, and Cover Letter."
          badge={<span className="ui-tag font-mono-score">{savedJobs.length}</span>}
        >
          {savedJobs.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No saved jobs yet"
              description="Calculated job matches are stored locally in IndexedDB for reuse across tools."
            />
          ) : (
            <ul className="space-y-2.5 list-none m-0 p-0">
              {savedJobs.map((job) => {
                const isActive = selectedJob?.id === job.id;
                return (
                  <li
                    key={job.id}
                    className={[
                      'flex flex-wrap items-center justify-between gap-3 rounded-[14px] border p-3.5',
                      isActive
                        ? 'border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                        : 'border-[var(--color-border)] bg-[var(--color-card)]',
                    ].join(' ')}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {isActive && <StatusBadge variant="success">Active</StatusBadge>}
                        <span className="truncate text-[14px] font-semibold text-[var(--color-text)]">
                          {job.title}
                        </span>
                        {job.company && (
                          <span className="text-[12px] text-[var(--color-text-muted)]">
                            · {job.company}
                          </span>
                        )}
                      </div>
                      <p className="font-mono-score text-[11px] text-[var(--color-text-muted)]">
                        {job.matchPercent}% match · {job.matchedKeywords?.length || 0} matched ·{' '}
                        {job.missingKeywords?.length || 0} missing
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!isActive && (
                        <Button variant="secondary" size="sm" onClick={() => handleSelectSaved(job)}>
                          Use job
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Trash2}
                        aria-label={`Delete job ${job.title}`}
                        onClick={() => handleDeleteSaved(job)}
                      >
                        Delete
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
