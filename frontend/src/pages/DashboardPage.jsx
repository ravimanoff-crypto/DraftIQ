import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, FileText, Target, Upload } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
  Table,
} from '../components';
import { analysisApi, jobsApi, resumesApi } from '../api/services';
import { normalizeApiError } from '../api/client';

export function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [analyses, setAnalyses] = useState([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, j, a] = await Promise.all([
        resumesApi.list(),
        jobsApi.list(true),
        analysisApi.list(),
      ]);
      setResumes(r || []);
      setJobs(j || []);
      setAnalyses(a || []);
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const avgScore = analyses.length
    ? Math.round(analyses.reduce((sum, a) => sum + Number(a.overall_score || 0), 0) / analyses.length)
    : 0;
  const latestRoadmap = analyses[0]?.explanation_json?.roadmap;
  const openGaps = latestRoadmap?.total_gaps ?? 0;

  const trendData = [...analyses]
    .slice(0, 8)
    .reverse()
    .map((item, idx) => ({
      label: `Run ${idx + 1}`,
      overall: Number(item.overall_score || 0),
      skills: Number(item.skill_coverage_score || 0),
    }));

  const columns = [
    {
      key: 'job_title',
      header: 'Role',
      render: (row) => row.explanation_json?.job_title || 'Job Description',
    },
    {
      key: 'resume_filename',
      header: 'Resume',
      render: (row) => row.explanation_json?.resume_filename || 'Resume',
    },
    {
      key: 'overall_score',
      header: 'Score',
      sortable: true,
      numeric: true,
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {Math.round(Number(row.overall_score || 0))}/100
        </span>
      ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (row) => (
        <Link to={`/matches?id=${row.id}`}>
          <Button variant="secondary" size="sm">
            Inspect
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <AppShell
      title="Dashboard"
      subtitle="Live overview of your resumes, saved jobs, matches, and skill gaps."
      actions={
        <Link to="/resumes/upload">
          <Button variant="primary" size="sm" icon={Upload}>
            Upload Resume
          </Button>
        </Link>
      }
    >
      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((k) => (
              <Skeleton key={k} variant="card" label="Loading dashboard metrics" />
            ))}
          </div>
          <Skeleton variant="card" label="Loading match trend" />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load dashboard"
          message={error.message}
          requestId={error.request_id}
          onRetry={loadAll}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="md" className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--color-text-muted)]">Avg Match</p>
                <p className="mt-1 text-3xl font-semibold tabular-nums">
                  {analyses.length ? `${avgScore}%` : '—'}
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  {analyses.length} match run(s)
                </p>
              </div>
              <ScoreRing score={avgScore} size={74} strokeWidth={7} label="" />
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">Resumes</p>
                <FileText className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
              </div>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{resumes.length}</p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                {resumes.filter((r) => r.status === 'completed').length} extracted
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">Jobs</p>
                <Briefcase className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
              </div>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{jobs.length}</p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                Saved &amp; template roles
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">Latest Gaps</p>
                <Target className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
              </div>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{openGaps}</p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                {latestRoadmap
                  ? `${latestRoadmap.mandatory_count} mandatory • ${latestRoadmap.preferred_count} preferred`
                  : 'Run a match to calculate'}
              </p>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card
              className="lg:col-span-8"
              title="Match Score Trend"
              subtitle="Solid = Overall Score • Diagonal hatch = Technical Skills"
            >
              {trendData.length === 0 ? (
                <EmptyState
                  title="No match runs yet"
                  description="Upload a resume, save a job description, and run your first match."
                  actionLabel="Go to Match Results"
                  onAction={() => {
                    window.location.href = '/matches';
                  }}
                />
              ) : (
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <defs>
                        <pattern
                          id="dash-hatch"
                          patternUnits="userSpaceOnUse"
                          width="6"
                          height="6"
                          patternTransform="rotate(45)"
                        >
                          <rect width="6" height="6" fill="var(--color-bg)" />
                          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--chart-stroke-primary)" strokeWidth="2.5" />
                        </pattern>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
                        axisLine={{ stroke: 'var(--chart-grid)' }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--color-surface-elevated)',
                          border: '1px solid var(--color-border-strong)',
                          borderRadius: '12px',
                          color: 'var(--color-text)',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar
                        dataKey="overall"
                        name="Overall Score"
                        fill="var(--chart-stroke-primary)"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="skills"
                        name="Technical Skills"
                        fill="url(#dash-hatch)"
                        stroke="var(--chart-stroke-primary)"
                        strokeWidth={1}
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card
              className="lg:col-span-4 flex flex-col justify-between"
              title="Workflow"
              subtitle="Complete your resume-to-roadmap journey."
            >
              <div className="space-y-3">
                <Link to="/resumes/upload" className="block">
                  <Button variant="secondary" fullWidth iconRight={ArrowRight}>
                    1. Upload PDF Resume
                  </Button>
                </Link>
                <Link to="/jobs" className="block">
                  <Button variant="secondary" fullWidth iconRight={ArrowRight}>
                    2. Add Job Description
                  </Button>
                </Link>
                <Link to="/matches" className="block">
                  <Button variant="primary" fullWidth iconRight={ArrowRight}>
                    3. Run Explainable Match
                  </Button>
                </Link>
              </div>
            </Card>
          </div>

          <Card
            title="Recent Match Runs"
            actions={
              <Link to="/history">
                <Button variant="secondary" size="sm">
                  View History
                </Button>
              </Link>
            }
          >
            <Table
              columns={columns}
              rows={analyses.slice(0, 5)}
              caption="Recent match results"
              emptyTitle="No matches recorded yet"
              emptyDescription="Run a match on the Match Results page to see it here."
            />
          </Card>
        </div>
      )}
    </AppShell>
  );
}
