import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Mic, Target, TrendingUp, Upload } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button, Card, EmptyState, StatusBadge, Table } from '../components';
import { useAnalysis } from '../context/AnalysisContext';
import { SCORING_CATEGORIES } from '../data/scoringRubric';

function formatShortDate(iso) {
  try {
    return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

const SHORT_CATEGORY_LABELS = {
  contact: 'Contact',
  sections: 'Sections',
  impact: 'Impact',
  skills: 'Skills',
  readability: 'Length',
  machine_readability: 'Machine',
};

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--glass-reading-bg)',
  border: '1px solid var(--glass-border)',
  borderRadius: '14px',
  color: 'var(--color-text)',
  fontSize: '12px',
  boxShadow: 'var(--glass-shadow-sm)',
};

export function ProgressPage() {
  const {
    analysis,
    versions,
    matchScore,
    selectedJob,
    interviewSessions,
    interviewReadiness,
  } = useAnalysis();

  const hasRealAnalysis = Boolean(analysis && !analysis.isSample);

  const chronologicalVersions = useMemo(
    () => [...versions].reverse(),
    [versions]
  );

  const scoreHistoryData = useMemo(
    () =>
      chronologicalVersions.map((v, idx) => ({
        id: v.id ?? `v-${idx}`,
        name: `v${idx + 1}`,
        label: v.label || v.fileName || `v${idx + 1}`,
        score: Number(v.score) || 0,
        words: Number(v.wordCount) || 0,
        createdAt: v.createdAt || '',
        date: formatShortDate(v.createdAt),
      })),
    [chronologicalVersions]
  );

  const scoreDelta = useMemo(() => {
    if (chronologicalVersions.length < 2) return null;
    const first = Number(chronologicalVersions[0].score) || 0;
    const latest = Number(chronologicalVersions[chronologicalVersions.length - 1].score) || 0;
    return latest - first;
  }, [chronologicalVersions]);

  const previousVersion = useMemo(() => {
    if (!hasRealAnalysis || chronologicalVersions.length < 2) return null;
    const idx = chronologicalVersions.findIndex((v) => v.id === analysis.id);
    if (idx > 0) return chronologicalVersions[idx - 1];
    const fallback = chronologicalVersions.filter((v) => v.id !== analysis.id);
    return fallback[fallback.length - 1] || null;
  }, [hasRealAnalysis, chronologicalVersions, analysis]);

  const categoryData = useMemo(() => {
    if (!hasRealAnalysis || !Array.isArray(analysis.breakdown)) return [];
    return SCORING_CATEGORIES.map((cat) => {
      const currentItem = analysis.breakdown.find((b) => b.id === cat.id);
      const prevItem = previousVersion?.breakdown?.find((b) => b.id === cat.id);
      return {
        category: SHORT_CATEGORY_LABELS[cat.id] || cat.label,
        fullLabel: cat.label,
        current: currentItem ? Number(currentItem.earned) || 0 : 0,
        previous: prevItem ? Number(prevItem.earned) || 0 : undefined,
        max: cat.max,
      };
    });
  }, [hasRealAnalysis, analysis, previousVersion]);

  const interviewHistoryData = useMemo(
    () =>
      [...interviewSessions].reverse().map((s, idx) => ({
        name: `S${idx + 1}`,
        role: s.roleTitle,
        readiness: Number(s.readinessScore) || 0,
        date: formatShortDate(s.completedAt),
      })),
    [interviewSessions]
  );

  const versionColumns = useMemo(
    () => [
      { key: 'label', header: 'Version', sortable: true },
      {
        key: 'createdAt',
        header: 'Saved',
        sortable: true,
        render: (r) => r.date,
      },
      {
        key: 'score',
        header: 'Score',
        numeric: true,
        align: 'right',
        sortable: true,
        render: (r) => <span className="font-mono-score font-semibold">{r.score} / 100</span>,
      },
      {
        key: 'words',
        header: 'Words',
        numeric: true,
        align: 'right',
        sortable: true,
        render: (r) => <span className="font-mono-score">{r.words}</span>,
      },
    ],
    []
  );

  const sessionColumns = useMemo(
    () => [
      { key: 'roleTitle', header: 'Role', sortable: true },
      {
        key: 'source',
        header: 'Questions',
        render: (r) => (r.source === 'gemini' ? 'Gemini AI' : 'Rule-based'),
      },
      {
        key: 'completedAt',
        header: 'Completed',
        sortable: true,
        render: (r) => formatShortDate(r.completedAt),
      },
      {
        key: 'readinessScore',
        header: 'Readiness',
        numeric: true,
        align: 'right',
        sortable: true,
        render: (r) => <span className="font-mono-score font-semibold">{r.readinessScore}%</span>,
      },
    ],
    []
  );

  return (
    <AppShell
      title="Progress"
      subtitle="Track real resume quality scores across saved versions and completed mock interview sessions stored locally in IndexedDB."
    >
      <div className="space-y-5">
        {/* Top summary cards: exactly one highlighted card per view */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card highlighted padding="md" className="flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-highlight-badge-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-highlight-text)] border border-[var(--color-highlight-badge-border)]">
                  <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Active resume score</span>
                </span>
                {scoreDelta !== null && (
                  <span className="font-mono-score text-xs text-[var(--color-highlight-muted)]">
                    {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts overall
                  </span>
                )}
              </div>
              <p className="font-mono-score text-[32px] font-semibold leading-none tracking-tight text-[var(--color-highlight-text)]">
                {hasRealAnalysis ? `${analysis.score} / 100` : 'Not measured yet'}
              </p>
              <p className="text-[12px] text-[var(--color-highlight-muted)]">
                {versions.length} saved resume version{versions.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="flex justify-end pt-1">
              <Link to={hasRealAnalysis ? '/resume' : '/resume'}>
                <Button variant="highlight" size="sm" iconRight={ArrowRight}>
                  {hasRealAnalysis ? 'Manage versions' : 'Upload PDF'}
                </Button>
              </Link>
            </div>
          </Card>

          <Card padding="md" className="flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <StatusBadge variant="info" icon={Target}>
                Job match
              </StatusBadge>
              <p className="font-mono-score text-[28px] font-semibold leading-none tracking-tight text-[var(--color-text)]">
                {matchScore !== null ? `${matchScore}%` : 'Not measured yet'}
              </p>
              <p className="text-[12px] text-[var(--color-text-muted)] truncate">
                {selectedJob ? selectedJob.title : 'No active job match saved'}
              </p>
            </div>
            <div className="flex justify-end">
              <Link to="/job-match">
                <Button variant="secondary" size="sm">
                  Open Job Match
                </Button>
              </Link>
            </div>
          </Card>

          <Card padding="md" className="flex flex-col justify-between gap-3 sm:col-span-2 lg:col-span-1">
            <div className="space-y-2">
              <StatusBadge variant="info" icon={Mic}>
                Interview readiness
              </StatusBadge>
              <p className="font-mono-score text-[28px] font-semibold leading-none tracking-tight text-[var(--color-text)]">
                {interviewReadiness !== null ? `${interviewReadiness}%` : 'Not measured yet'}
              </p>
              <p className="text-[12px] text-[var(--color-text-muted)]">
                {interviewSessions.length} completed session{interviewSessions.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="flex justify-end">
              <Link to="/interview">
                <Button variant="secondary" size="sm">
                  Practice interview
                </Button>
              </Link>
            </div>
          </Card>
        </div>

        {/* Chart 1: Resume quality score history */}
        <Card title="Resume quality score history" padding="md" className="space-y-4">
          {scoreHistoryData.length === 0 ? (
            <EmptyState
              icon={Upload}
              title="No resume versions yet"
              description="Upload your first PDF resume in My Resume to start plotting deterministic score changes over time."
              actionLabel="Upload Resume"
              actionTo="/resume"
            />
          ) : (
            <>
              <p className="text-[13px] text-[var(--color-text-muted)]">
                {scoreHistoryData.length === 1
                  ? 'Save a second resume version (by re-uploading or editing in Resume Editor) to compare score trends over time.'
                  : `Showing ${scoreHistoryData.length} saved versions in chronological order.`}
              </p>
              <div className="h-64 w-full min-w-0" role="img" aria-label="Resume quality score history line chart">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={scoreHistoryData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      padding={{ left: 16, right: 16 }}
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
                    <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                    <Line
                      type="monotone"
                      dataKey="score"
                      name="Resume score"
                      stroke="var(--chart-stroke-primary)"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: 'var(--chart-stroke-primary)' }}
                      activeDot={{ r: 6 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </Card>

        {/* Chart 2 & Chart 3 grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card title="6-category breakdown" padding="md" className="space-y-4">
            {categoryData.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No active breakdown yet"
                description="Analyze a real PDF resume to inspect earned points across all six rubric categories."
              />
            ) : (
              <div className="h-64 w-full min-w-0" role="img" aria-label="6-category resume breakdown bar chart">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={categoryData} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="category"
                      tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
                      axisLine={{ stroke: 'var(--chart-grid)' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 25]}
                      tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                    {previousVersion && <Legend wrapperStyle={{ fontSize: '12px' }} />}
                    {previousVersion && (
                      <Bar
                        dataKey="previous"
                        name="Previous"
                        fill="var(--chart-stroke-secondary)"
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                      />
                    )}
                    <Bar
                      dataKey="current"
                      name="Current"
                      fill="var(--chart-stroke-primary)"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card title="Mock interview readiness" padding="md" className="space-y-4">
            {interviewHistoryData.length === 0 ? (
              <EmptyState
                icon={Mic}
                title="No completed sessions yet"
                description="Complete a mock interview session to plot real readiness progress here."
                actionLabel="Open Mock Interview"
                actionTo="/interview"
              />
            ) : (
              <div className="h-64 w-full min-w-0" role="img" aria-label="Mock interview readiness history line chart">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={interviewHistoryData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      padding={{ left: 16, right: 16 }}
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
                    <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                    <Line
                      type="monotone"
                      dataKey="readiness"
                      name="Readiness (%)"
                      stroke="var(--chart-stroke-primary)"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: 'var(--chart-stroke-primary)' }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>

        {/* Accessible summary tables */}
        {scoreHistoryData.length > 0 && (
          <Card title="Saved resume versions table" padding="md" className="space-y-3">
            <Table
              caption="Chronological resume version scores"
              columns={versionColumns}
              rows={scoreHistoryData}
              rowKey="id"
              initialSortKey="createdAt"
              initialSortDir="desc"
            />
          </Card>
        )}

        {interviewSessions.length > 0 && (
          <Card title="Completed interview sessions table" padding="md" className="space-y-3">
            <Table
              caption="Completed mock interview readiness history"
              columns={sessionColumns}
              rows={interviewSessions}
              rowKey="id"
              initialSortKey="completedAt"
              initialSortDir="desc"
            />
          </Card>
        )}
      </div>
    </AppShell>
  );
}
