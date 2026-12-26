import { useMemo, useState } from 'react';
import { Clock, ExternalLink, Search } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button, Card, EmptyState, Input, StatusBadge } from '../components';
import { SAMPLE_LEARNING_RESOURCES } from '../utils/sampleData';

const DIFFICULTIES = ['All', 'Beginner', 'Intermediate'];
const TYPES = ['All', 'Docs', 'Course', 'Project'];

export function LearningRecommendationsPage() {
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState('All');
  const [type, setType] = useState('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SAMPLE_LEARNING_RESOURCES.filter((res) => {
      if (difficulty !== 'All' && res.difficulty !== difficulty) return false;
      if (type !== 'All' && res.type !== type) return false;
      if (
        q &&
        !res.title.toLowerCase().includes(q) &&
        !res.skill.toLowerCase().includes(q) &&
        !res.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => b.priority - a.priority);
  }, [query, difficulty, type]);

  return (
    <AppShell
      title="Learning Recommendations"
      subtitle="Curated sample catalog mapped to prioritized skill gaps."
      isSample
    >
      <div className="space-y-6">
        <Card padding="md">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="w-full md:max-w-xs">
              <Input
                icon={Search}
                placeholder="Search skill or resource..."
                aria-label="Search learning recommendations"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {DIFFICULTIES.map((d) => (
                <Button
                  key={d}
                  size="sm"
                  variant={difficulty === d ? 'primary' : 'secondary'}
                  onClick={() => setDifficulty(d)}
                  aria-pressed={difficulty === d}
                >
                  {d}
                </Button>
              ))}
              <span className="mx-1 hidden sm:inline text-[var(--color-border-muted)]">|</span>
              {TYPES.map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant={type === t ? 'primary' : 'secondary'}
                  onClick={() => setType(t)}
                  aria-pressed={type === t}
                >
                  {t}
                </Button>
              ))}
            </div>
          </div>
        </Card>

        {filtered.length === 0 ? (
          <EmptyState
            title="No resources match your filters"
            description="Reset filters to browse the full sample learning catalog."
            actionLabel="Reset filters"
            onAction={() => {
              setQuery('');
              setDifficulty('All');
              setType('All');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((res) => (
              <Card
                key={res.id}
                padding="md"
                className="flex flex-col justify-between"
                title={res.title}
                subtitle={`${res.provider} • Focus: ${res.skill}`}
                badge={<StatusBadge variant="sample">Sample</StatusBadge>}
              >
                <div className="space-y-4">
                  <p className="text-sm text-[var(--color-text-muted)]">
                    {res.description}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge
                      variant={res.gapStatus === 'missing_required' ? 'error' : 'warning'}
                    >
                      {res.gapStatus === 'missing_required' ? 'Required Gap' : 'Preferred Gap'}
                    </StatusBadge>
                    <StatusBadge variant="info">{res.type}</StatusBadge>
                    <StatusBadge variant="info">{res.difficulty}</StatusBadge>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] tabular-nums">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Est. {res.estimatedHours} hrs • Priority {res.priority}
                  </span>
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    <Button variant="secondary" size="sm" iconRight={ExternalLink}>
                      Open Docs
                    </Button>
                  </a>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
