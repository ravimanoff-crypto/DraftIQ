import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, BookOpen, XCircle } from 'lucide-react';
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
import { Button, Card, EmptyState, ErrorState, Skeleton, StatusBadge, Table } from '../components';
import { analysisApi } from '../api/services';
import { normalizeApiError } from '../api/client';

export function SkillGapPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [analysisId, setAnalysisId] = useState(params.get('id') || '');
  const [roadmap, setRoadmap] = useState(null);

  const loadGaps = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let id = params.get('id');
      if (!id) {
        const list = await analysisApi.list();
        id = list?.[0]?.id || null;
      }
      if (!id) {
        setRoadmap(null);
        setAnalysisId('');
      } else {
        setAnalysisId(id);
        const data = await analysisApi.roadmap(id);
        setRoadmap(data.roadmap || null);
      }
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    loadGaps();
  }, [loadGaps]);

  const steps = roadmap?.roadmap_steps || [];
  const filtered = useMemo(() => {
    if (filter === 'all') return steps;
    return steps.filter((s) => s.requirement_type === filter);
  }, [steps, filter]);

  const columns = [
    { key: 'order', header: '#', numeric: true },
    { key: 'skill_name', header: 'Skill', sortable: true },
    { key: 'category_label', header: 'Category' },
    {
      key: 'requirement_type',
      header: 'Priority Tier',
      render: (r) =>
        r.requirement_type === 'mandatory' ? (
          <StatusBadge variant="error" icon={XCircle}>
            Mandatory
          </StatusBadge>
        ) : (
          <StatusBadge variant="warning" icon={AlertTriangle}>
            Preferred
          </StatusBadge>
        ),
    },
    { key: 'priority_score', header: 'Score', numeric: true, sortable: true },
    { key: 'estimated_hours', header: 'Est. Hours', numeric: true, render: (r) => `${r.estimated_hours}h` },
  ];

  return (
    <AppShell
      title="Skill Gap"
      subtitle="Mandatory vs preferred missing skills ranked by prerequisite order."
      actions={
        analysisId && (
          <Link to={`/learning?id=${analysisId}`}>
            <Button variant="primary" size="sm" icon={BookOpen}>
              Open Learning Roadmap
            </Button>
          </Link>
        )
      }
    >
      {loading ? (
        <div className="space-y-6">
          <Skeleton variant="card" label="Loading gap chart" />
          <Skeleton variant="card" label="Loading gap table" />
        </div>
      ) : error ? (
        <ErrorState title="Could not load skill gaps" message={error.message} onRetry={loadGaps} />
      ) : steps.length === 0 ? (
        <EmptyState
          title="No skill gaps to display"
          description="Run a resume-to-job match first to calculate prioritized gaps."
          actionLabel="Go to Match Results"
          onAction={() => navigate('/matches')}
        />
      ) : (
        <div className="space-y-6">
          <Card title="Priority Ranking" subtitle="Solid = Mandatory • Diagonal hatch = Preferred">
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={steps} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 4 }}>
                  <defs>
                    <pattern id="sg-hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                      <rect width="6" height="6" fill="var(--color-bg)" />
                      <line x1="0" y1="0" x2="0" y2="6" stroke="var(--chart-stroke-primary)" strokeWidth="2.5" />
                    </pattern>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                  <YAxis type="category" dataKey="skill_name" width={120} tick={{ fill: 'var(--color-text)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-surface-elevated)',
                      border: '1px solid var(--color-border-strong)',
                      borderRadius: '12px',
                      color: 'var(--color-text)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="priority_score" name="Priority Score" stroke="var(--chart-stroke-primary)" strokeWidth={1.25} radius={[0, 6, 6, 0]}>
                    {steps.map((s) => (
                      <Cell key={s.skill_slug} fill={s.requirement_type === 'mandatory' ? 'var(--chart-stroke-primary)' : 'url(#sg-hatch)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="Ranked Skill Gaps">
            <div className="mb-4 flex flex-wrap gap-2">
              {[
                { key: 'all', label: 'All Gaps' },
                { key: 'mandatory', label: 'Mandatory' },
                { key: 'preferred', label: 'Preferred' },
              ].map((f) => (
                <Button key={f.key} size="sm" variant={filter === f.key ? 'primary' : 'secondary'} onClick={() => setFilter(f.key)}>
                  {f.label}
                </Button>
              ))}
            </div>
            <Table columns={columns} rows={filtered} rowKey="skill_slug" caption="Prioritized skill gaps" />
          </Card>
        </div>
      )}
    </AppShell>
  );
}
