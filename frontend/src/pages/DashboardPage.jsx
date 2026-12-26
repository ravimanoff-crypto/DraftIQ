import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  FileText,
  Target,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/AppShell';
import { Button, Card, ScoreRing, StatusBadge, Table } from '../components';
import { SAMPLE_JOBS, SAMPLE_MATCHES, SAMPLE_TREND_DATA } from '../utils/sampleData';

export function DashboardPage() {
  const avgScore = Math.round(
    SAMPLE_MATCHES.reduce((acc, m) => acc + m.overallScore, 0) / SAMPLE_MATCHES.length
  );
  const openGaps = SAMPLE_MATCHES[0].skillGaps.filter((g) => g.status !== 'matched').length;

  const columns = [
    { key: 'jobTitle', header: 'Role', sortable: true },
    { key: 'company', header: 'Company' },
    {
      key: 'overallScore',
      header: 'Score',
      sortable: true,
      numeric: true,
      render: (row) => <span className="font-semibold tabular-nums">{row.overallScore}/100</span>,
    },
    {
      key: 'status',
      header: 'Data',
      render: () => <StatusBadge variant="sample">Sample</StatusBadge>,
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: () => (
        <Link to="/matches">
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
      subtitle="Overview of resumes, job matches, and open skill gaps."
      isSample
      actions={
        <Link to="/resumes/upload">
          <Button variant="primary" size="sm" icon={Upload}>
            Upload Resume
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card padding="md" className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--color-text-muted)]">Avg Match (Sample)</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">{avgScore}%</p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">Across 3 sample runs</p>
            </div>
            <ScoreRing score={avgScore} size={74} strokeWidth={7} label="" />
          </Card>

          <Card padding="md">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--color-text-muted)]">Sample Resumes</p>
              <FileText className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-semibold tabular-nums">1</p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">alex_rivera_backend_resume.pdf</p>
          </Card>

          <Card padding="md">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--color-text-muted)]">Sample Jobs</p>
              <Briefcase className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-semibold tabular-nums">{SAMPLE_JOBS.length}</p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">Labeled sample templates</p>
          </Card>

          <Card padding="md">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--color-text-muted)]">Top Run Gaps</p>
              <Target className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-semibold tabular-nums">{openGaps}</p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">2 required • 3 preferred</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card
            className="lg:col-span-8"
            title="Match Score Trend"
            subtitle="Solid bar = Overall Score • Diagonal hatch = Skill Coverage"
            badge={<StatusBadge variant="sample">Sample</StatusBadge>}
          >
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={SAMPLE_TREND_DATA} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
                  <Bar
                    dataKey="overall"
                    name="Overall Score"
                    fill="var(--chart-stroke-primary)"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="skills"
                    name="Skill Coverage"
                    fill="url(#dash-hatch)"
                    stroke="var(--chart-stroke-primary)"
                    strokeWidth={1}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card
            className="lg:col-span-4 flex flex-col justify-between"
            title="Next Steps"
            subtitle="Explore preview screens while backend is pending."
          >
            <div className="space-y-3">
              <Link to="/resumes/analysis" className="block">
                <Button variant="secondary" fullWidth iconRight={ArrowRight}>
                  Review Resume Analysis
                </Button>
              </Link>
              <Link to="/skill-gaps" className="block">
                <Button variant="secondary" fullWidth iconRight={ArrowRight}>
                  Inspect Skill Gaps
                </Button>
              </Link>
              <Link to="/learning" className="block">
                <Button variant="primary" fullWidth iconRight={ArrowRight}>
                  Open Learning Paths
                </Button>
              </Link>
            </div>
            <p className="mt-6 text-xs text-[var(--color-text-muted)]">
              Live uploads, database storage, and ML matching arrive in Phases 3–5.
            </p>
          </Card>
        </div>

        <Card
          title="Recent Match Runs"
          subtitle="All rows below are labeled sample records."
          actions={
            <Link to="/history">
              <Button variant="secondary" size="sm">
                View All History
              </Button>
            </Link>
          }
        >
          <Table
            columns={columns}
            rows={SAMPLE_MATCHES}
            caption="Recent sample job matches"
            initialSortKey="overallScore"
            initialSortDir="desc"
          />
        </Card>
      </div>
    </AppShell>
  );
}
