import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, CheckCircle2, XCircle } from 'lucide-react';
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
import { Button, Card, StatusBadge, Table } from '../components';
import { SAMPLE_MATCHES } from '../utils/sampleData';

const FILTERS = [
  { key: 'all', label: 'All Skills' },
  { key: 'missing_required', label: 'Missing Required' },
  { key: 'missing_preferred', label: 'Missing Preferred' },
  { key: 'matched', label: 'Matched' },
];

export function SkillGapPage() {
  const [filter, setFilter] = useState('all');
  const activeMatch = SAMPLE_MATCHES[0];

  const filtered = useMemo(() => {
    if (filter === 'all') return activeMatch.skillGaps;
    return activeMatch.skillGaps.filter((g) => g.status === filter);
  }, [filter, activeMatch]);

  const missingChartData = activeMatch.skillGaps
    .filter((g) => g.status !== 'matched')
    .sort((a, b) => b.priority - a.priority);

  const columns = [
    { key: 'skill', header: 'Skill', sortable: true },
    { key: 'category', header: 'Category' },
    {
      key: 'status',
      header: 'Status',
      render: (r) => {
        if (r.status === 'matched') {
          return (
            <StatusBadge variant="success" icon={CheckCircle2}>
              Matched
            </StatusBadge>
          );
        }
        if (r.status === 'missing_required') {
          return (
            <StatusBadge variant="error" icon={XCircle}>
              Missing Required
            </StatusBadge>
          );
        }
        return (
          <StatusBadge variant="warning" icon={AlertTriangle}>
            Missing Preferred
          </StatusBadge>
        );
      },
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      numeric: true,
      render: (r) => (
        <span className="font-semibold tabular-nums">
          {r.priority > 0 ? `${r.priority}/100` : '—'}
        </span>
      ),
    },
    { key: 'rationale', header: 'Why' },
  ];

  return (
    <AppShell
      title="Skill Gap"
      subtitle={`Sample comparison: ${activeMatch.jobTitle}`}
      isSample
      actions={
        <Link to="/learning">
          <Button variant="primary" size="sm" icon={BookOpen}>
            Learning Paths
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        <Card
          title="Gap Priority Ranking"
          subtitle="Solid = Missing Required • Hatched = Missing Preferred"
          badge={<StatusBadge variant="sample">Sample</StatusBadge>}
        >
          <div className="h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={missingChartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
              >
                <defs>
                  <pattern
                    id="gap-hatch"
                    patternUnits="userSpaceOnUse"
                    width="6"
                    height="6"
                    patternTransform="rotate(45)"
                  >
                    <rect width="6" height="6" fill="var(--color-bg)" />
                    <line x1="0" y1="0" x2="0" y2="6" stroke="var(--chart-stroke-primary)" strokeWidth="2.5" />
                  </pattern>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--chart-grid)' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="skill"
                  width={120}
                  tick={{ fill: 'var(--color-text)', fontSize: 12 }}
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
                  dataKey="priority"
                  name="Priority Score"
                  stroke="var(--chart-stroke-primary)"
                  strokeWidth={1.25}
                  radius={[0, 6, 6, 0]}
                >
                  {missingChartData.map((item) => (
                    <Cell
                      key={item.skill}
                      fill={
                        item.status === 'missing_required'
                          ? 'var(--chart-stroke-primary)'
                          : 'url(#gap-hatch)'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Detailed Skill Comparison"
          subtitle="Filter by status; each status pairs icon, text, and border style."
        >
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter skill gaps">
            {FILTERS.map((f) => (
              <Button
                key={f.key}
                size="sm"
                variant={filter === f.key ? 'primary' : 'secondary'}
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
              >
                {f.label}
              </Button>
            ))}
          </div>

          <Table
            columns={columns}
            rows={filtered}
            rowKey="skill"
            caption="Skill gap comparison table"
            initialSortKey="priority"
            initialSortDir="desc"
          />
        </Card>
      </div>
    </AppShell>
  );
}
