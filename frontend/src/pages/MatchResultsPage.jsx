import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Target } from 'lucide-react';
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
  ScoreRing,
  StatusBadge,
  Table,
  useToast,
} from '../components';
import { SAMPLE_MATCHES } from '../utils/sampleData';

export function MatchResultsPage() {
  const [selectedId, setSelectedId] = useState(SAMPLE_MATCHES[0].id);
  const { showToast } = useToast();

  const match =
    SAMPLE_MATCHES.find((m) => m.id === selectedId) || SAMPLE_MATCHES[0];

  const breakdownRows = [
    {
      id: 'cov',
      component: 'Skill Coverage',
      score: match.scores.skillCoverage,
      weight: `${match.weights.skillCoverage}%`,
      contribution: ((match.scores.skillCoverage * match.weights.skillCoverage) / 100).toFixed(1),
      pattern: 'solid',
    },
    {
      id: 'tfidf',
      component: 'TF-IDF Keyword Match',
      score: match.scores.tfidfSimilarity,
      weight: `${match.weights.tfidfSimilarity}%`,
      contribution: ((match.scores.tfidfSimilarity * match.weights.tfidfSimilarity) / 100).toFixed(1),
      pattern: 'hatch',
    },
    {
      id: 'sem',
      component: 'Semantic Similarity',
      score: match.scores.semanticSimilarity,
      weight: `${match.weights.semanticSimilarity}%`,
      contribution: ((match.scores.semanticSimilarity * match.weights.semanticSimilarity) / 100).toFixed(1),
      pattern: 'dots',
    },
    {
      id: 'exp',
      component: 'Experience Fit',
      score: match.scores.experienceFit,
      weight: `${match.weights.experienceFit}%`,
      contribution: ((match.scores.experienceFit * match.weights.experienceFit) / 100).toFixed(1),
      pattern: 'empty',
    },
  ];

  const handleCopySummary = async () => {
    const md = [
      `# DraftIQ Sample Match Summary`,
      `- Role: ${match.jobTitle} (${match.company})`,
      `- Resume: ${match.resumeFilename}`,
      `- Overall Score: ${match.overallScore}/100 (Sample)`,
      `- Summary: ${match.summary}`,
    ].join('\n');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(md);
      }
      showToast({
        variant: 'success',
        title: 'Summary copied',
        message: 'Sample Markdown match summary copied.',
      });
    } catch {
      showToast({
        variant: 'warning',
        title: 'Copy unavailable',
        message: 'Clipboard access was blocked by the browser.',
      });
    }
  };

  const columns = [
    { key: 'component', header: 'Scoring Signal' },
    {
      key: 'score',
      header: 'Sub-Score',
      numeric: true,
      render: (r) => `${r.score} / 100`,
    },
    { key: 'weight', header: 'Weight', numeric: true },
    {
      key: 'contribution',
      header: 'Weighted Pts',
      numeric: true,
      align: 'right',
      render: (r) => <span className="font-semibold tabular-nums">{r.contribution}</span>,
    },
  ];

  return (
    <AppShell
      title="Match Results"
      subtitle="Explainable monochrome score breakdown (sample comparisons)."
      isSample
      actions={
        <Button variant="secondary" size="sm" icon={Copy} onClick={handleCopySummary}>
          Copy Summary
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Select sample match">
          {SAMPLE_MATCHES.map((item) => {
            const active = item.id === match.id;
            return (
              <Button
                key={item.id}
                size="sm"
                variant={active ? 'primary' : 'secondary'}
                onClick={() => setSelectedId(item.id)}
                aria-pressed={active}
              >
                {item.jobTitle.split('—')[0].trim()} ({item.overallScore})
              </Button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card
            className="lg:col-span-4 flex flex-col items-center justify-center text-center"
            padding="lg"
            badge={<StatusBadge variant="sample">Sample</StatusBadge>}
          >
            <ScoreRing
              score={match.overallScore}
              size={156}
              strokeWidth={13}
              label={match.jobTitle}
              sublabel={match.company}
            />
            <p className="mt-4 text-sm text-[var(--color-text-muted)]">{match.summary}</p>
            <div className="mt-5 w-full">
              <Link to="/skill-gaps" className="block">
                <Button variant="primary" fullWidth size="sm" icon={Target}>
                  Inspect Skill Gaps
                </Button>
              </Link>
            </div>
          </Card>

          <Card
            className="lg:col-span-8"
            title="Score Component Comparison"
            subtitle="Each bar uses a distinct monochrome pattern (solid, hatch, dots, outline)."
          >
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdownRows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <pattern
                      id="match-hatch"
                      patternUnits="userSpaceOnUse"
                      width="6"
                      height="6"
                      patternTransform="rotate(45)"
                    >
                      <rect width="6" height="6" fill="var(--color-bg)" />
                      <line x1="0" y1="0" x2="0" y2="6" stroke="var(--chart-stroke-primary)" strokeWidth="2.5" />
                    </pattern>
                    <pattern
                      id="match-dots"
                      patternUnits="userSpaceOnUse"
                      width="6"
                      height="6"
                    >
                      <rect width="6" height="6" fill="var(--color-bg)" />
                      <circle cx="3" cy="3" r="1.4" fill="var(--chart-stroke-primary)" />
                    </pattern>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                  <XAxis
                    dataKey="component"
                    tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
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
                    dataKey="score"
                    name="Score"
                    stroke="var(--chart-stroke-primary)"
                    strokeWidth={1.5}
                    radius={[6, 6, 0, 0]}
                  >
                    {breakdownRows.map((entry) => {
                      const fill =
                        entry.pattern === 'solid'
                          ? 'var(--chart-stroke-primary)'
                          : entry.pattern === 'hatch'
                            ? 'url(#match-hatch)'
                            : entry.pattern === 'dots'
                              ? 'url(#match-dots)'
                              : 'var(--color-bg)';
                      return <Cell key={entry.id} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs text-[var(--color-text-muted)]">
              <span>Top matched terms:</span>
              {match.topMatchingTerms.map((term) => (
                <StatusBadge key={term} variant="info">
                  {term}
                </StatusBadge>
              ))}
            </div>
          </Card>
        </div>

        <Card
          title="Explainable Weight Breakdown"
          subtitle="How each independent signal contributes to the final 0–100 score."
        >
          <Table
            columns={columns}
            rows={breakdownRows}
            caption="Explainable match score component weights"
          />
        </Card>
      </div>
    </AppShell>
  );
}
