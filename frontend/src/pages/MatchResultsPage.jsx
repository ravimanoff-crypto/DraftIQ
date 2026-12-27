import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Download, Play, Target, XCircle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  ScoreRing,
  Skeleton,
  StatusBadge,
  Table,
  useToast,
} from '../components';
import { analysisApi, jobsApi, resumesApi } from '../api/services';
import { normalizeApiError } from '../api/client';

const COMPONENT_PATTERNS = {
  technical_skills: 'solid',
  semantic_similarity: 'hatch',
  experience: 'dots',
  education: 'vertical',
  project_relevance: 'outline',
};

const COMPONENT_LABELS = {
  technical_skills: 'Technical Skills',
  semantic_similarity: 'Semantic Match',
  experience: 'Experience',
  education: 'Education',
  project_relevance: 'Project Fit',
};

export function MatchResultsPage() {
  const [params, setParams] = useSearchParams();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [selectedJobId, setSelectedJobId] = useState(params.get('jobId') || '');
  const [active, setActive] = useState(null);

  const activeIdParam = params.get('id');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, j, a] = await Promise.all([
        resumesApi.list(),
        jobsApi.list(true),
        analysisApi.list(),
      ]);
      const completed = (r || []).filter((x) => x.status === 'completed');
      setResumes(completed);
      setJobs(j || []);
      setAnalyses(a || []);
      setSelectedResumeId((prev) => prev || completed[0]?.id || '');
      setSelectedJobId((prev) => prev || j?.[0]?.id || '');
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!analyses.length) return;
    if (activeIdParam) {
      const match = analyses.find((x) => x.id === activeIdParam);
      if (match) setActive(match);
    } else {
      setActive((prev) => prev || analyses[0]);
    }
  }, [activeIdParam, analyses]);

  const handleRunMatch = async () => {
    if (!selectedResumeId || !selectedJobId) return;
    setRunning(true);
    setError(null);
    try {
      const result = await analysisApi.run({
        resume_id: selectedResumeId,
        job_description_id: selectedJobId,
      });
      setAnalyses((p) => [result, ...p]);
      setActive(result);
      setParams({ id: result.id }, { replace: true });
      showToast({
        variant: 'success',
        title: 'Match complete',
        message: `Overall score: ${Math.round(Number(result.overall_score))}/100`,
      });
    } catch (err) {
      showToast({ variant: 'error', title: 'Match failed', message: normalizeApiError(err).message });
      setError(normalizeApiError(err));
    } finally {
      setRunning(false);
    }
  };

  const handleExport = async (format) => {
    if (!active) return;
    try {
      const blob = await analysisApi.exportReport(active.id, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `draftiq-analysis-${active.id}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast({ variant: 'error', title: 'Export failed', message: normalizeApiError(err).message });
    }
  };

  const matchPayload = active?.explanation_json?.match || null;
  const explanation = active?.explanation_json?.explanation || null;
  const coverage = matchPayload?.data_coverage || null;
  const components = matchPayload?.components || {};
  const techEv = components.technical_skills?.evidence || {};

  const chartRows = Object.entries(components)
    .filter(([, comp]) => comp.available)
    .map(([key, comp]) => ({
      id: key,
      name: COMPONENT_LABELS[key] || key,
      score: Number(comp.score || 0),
      effectiveWeight: `${(Number(comp.effective_weight || 0) * 100).toFixed(1)}%`,
      contribution: Number(comp.weighted_contribution || 0).toFixed(1),
      reason: comp.reason,
      pattern: COMPONENT_PATTERNS[key] || 'solid',
    }));

  const breakdownCols = [
    { key: 'name', header: 'Component' },
    { key: 'score', header: 'Score', numeric: true, render: (r) => `${r.score.toFixed(1)} / 100` },
    { key: 'effectiveWeight', header: 'Effective Weight', numeric: true },
    { key: 'contribution', header: 'Points', numeric: true, align: 'right' },
    { key: 'reason', header: 'Explanation' },
  ];

  return (
    <AppShell
      title="Match Results"
      subtitle="Explainable hybrid scoring (50% skills, 20% semantic, 15% exp, 10% edu, 5% projects)."
      actions={
        active && (
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" icon={Download} onClick={() => handleExport('md')}>
              Export MD
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('json')}>
              JSON
            </Button>
          </div>
        )
      }
    >
      {loading ? (
        <div className="space-y-6">
          <Skeleton variant="card" label="Loading match workspace" />
          <Skeleton variant="card" label="Loading match breakdown" />
        </div>
      ) : (
        <div className="space-y-6">
          <Card title="Run a New Match" subtitle="Select a completed resume and saved job description.">
            <div className="flex flex-col gap-3 md:flex-row md:items-end">
              <label className="flex-1 min-w-0 text-sm">
                <span className="mb-1 block font-medium">Resume</span>
                <select
                  aria-label="Select resume"
                  value={selectedResumeId}
                  onChange={(e) => setSelectedResumeId(e.target.value)}
                  className="ui-input"
                >
                  {resumes.length === 0 ? (
                    <option value="">No completed resumes available</option>
                  ) : (
                    resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.original_filename}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <label className="flex-1 min-w-0 text-sm">
                <span className="mb-1 block font-medium">Job Description</span>
                <select
                  aria-label="Select job description"
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="ui-input"
                >
                  {jobs.length === 0 ? (
                    <option value="">No job descriptions available</option>
                  ) : (
                    jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <Button
                variant="primary"
                icon={Play}
                loading={running}
                disabled={!selectedResumeId || !selectedJobId}
                onClick={handleRunMatch}
              >
                Run Match
              </Button>
            </div>
          </Card>

          {error && (
            <ErrorState
              title="Matching error"
              message={error.message}
              requestId={error.request_id}
              onRetry={loadData}
            />
          )}

          {!active ? (
            <EmptyState
              title="No match result selected"
              description="Upload a resume, save a job description, and click Run Match to generate an explainable report."
            />
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <Card
                  className="lg:col-span-4 flex flex-col items-center justify-center text-center"
                  padding="lg"
                >
                  <ScoreRing
                    score={Number(active.overall_score || 0)}
                    size={156}
                    strokeWidth={13}
                    label={active.explanation_json?.job_title || 'Match Result'}
                    sublabel={active.explanation_json?.resume_filename || ''}
                  />
                  {coverage && (
                    <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                      Based on <strong>{coverage.percent}%</strong> of configured signals
                      {coverage.excluded_components?.length > 0
                        ? ` (excluded: ${coverage.excluded_components.join(', ')})`
                        : ''}
                    </p>
                  )}
                  {explanation?.summary && (
                    <p className="mt-3 text-sm text-[var(--color-text-muted)]">{explanation.summary}</p>
                  )}
                  <div className="mt-5 w-full">
                    <Link to={`/skill-gaps?id=${active.id}`} className="block">
                      <Button variant="primary" fullWidth size="sm" icon={Target}>
                        Inspect Skill Gaps &amp; Roadmap
                      </Button>
                    </Link>
                  </div>
                </Card>

                <Card
                  className="lg:col-span-8"
                  title="Component Breakdown"
                  subtitle="Patterns: solid (skills), diagonal hatch (semantic), dots (exp), vertical stripes (edu), outline (projects)."
                >
                  <div className="h-64 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartRows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                        <defs>
                          <pattern id="m-hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                            <rect width="6" height="6" fill="var(--color-bg)" />
                            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--chart-stroke-primary)" strokeWidth="2.5" />
                          </pattern>
                          <pattern id="m-dots" patternUnits="userSpaceOnUse" width="6" height="6">
                            <rect width="6" height="6" fill="var(--color-bg)" />
                            <circle cx="3" cy="3" r="1.4" fill="var(--chart-stroke-primary)" />
                          </pattern>
                          <pattern id="m-vert" patternUnits="userSpaceOnUse" width="6" height="6">
                            <rect width="6" height="6" fill="var(--color-bg)" />
                            <line x1="2" y1="0" x2="2" y2="6" stroke="var(--chart-stroke-primary)" strokeWidth="2" />
                          </pattern>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="name" tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--color-surface-elevated)',
                            border: '1px solid var(--color-border-strong)',
                            borderRadius: '12px',
                            color: 'var(--color-text)',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="score" name="Score" stroke="var(--chart-stroke-primary)" strokeWidth={1.5} radius={[6, 6, 0, 0]}>
                          {chartRows.map((entry) => {
                            const fill =
                              entry.pattern === 'solid'
                                ? 'var(--chart-stroke-primary)'
                                : entry.pattern === 'hatch'
                                  ? 'url(#m-hatch)'
                                  : entry.pattern === 'dots'
                                    ? 'url(#m-dots)'
                                    : entry.pattern === 'vertical'
                                      ? 'url(#m-vert)'
                                      : 'var(--color-bg)';
                            return <Cell key={entry.id} fill={fill} />;
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  {matchPayload?.policy_notice && (
                    <p className="mt-3 text-xs italic text-[var(--color-text-muted)]">
                      {matchPayload.policy_notice}
                    </p>
                  )}
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Card title="Exact Skill Matches" subtitle="Verified taxonomy matches (1.0 credit).">
                  <div className="flex flex-wrap gap-2">
                    {(techEv.exact_matches || []).length === 0 ? (
                      <p className="text-xs text-[var(--color-text-muted)]">None.</p>
                    ) : (
                      techEv.exact_matches.map((m) => (
                        <StatusBadge key={m.slug} variant="success" icon={CheckCircle2}>
                          {m.skill}
                        </StatusBadge>
                      ))
                    )}
                  </div>
                </Card>

                <Card title="Related Partial Credit" subtitle="Separate from exact matches.">
                  <div className="space-y-2">
                    {(techEv.related_matches || []).length === 0 ? (
                      <p className="text-xs text-[var(--color-text-muted)]">None.</p>
                    ) : (
                      techEv.related_matches.map((m) => (
                        <div key={m.slug} className="text-xs space-y-1">
                          <StatusBadge variant="warning" icon={AlertTriangle}>
                            {m.skill} via {m.related_candidate_skill} ({m.credit})
                          </StatusBadge>
                        </div>
                      ))
                    )}
                  </div>
                </Card>

                <Card title="Missing Skills" subtitle="Ranked in Skill Gap & Roadmap.">
                  <div className="flex flex-wrap gap-2">
                    {(techEv.missing_skills || []).length === 0 ? (
                      <p className="text-xs text-[var(--color-text-muted)]">None missing.</p>
                    ) : (
                      techEv.missing_skills.map((m) => (
                        <StatusBadge key={m.slug} variant="error" icon={XCircle}>
                          {m.skill} ({m.requirement_type})
                        </StatusBadge>
                      ))
                    )}
                  </div>
                </Card>
              </div>

              <Card title="Explainable Component Table">
                <Table columns={breakdownCols} rows={chartRows} caption="Match component evidence" />
              </Card>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
