import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, ExternalLink } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button, Card, EmptyState, ErrorState, Skeleton, StatusBadge } from '../components';
import { analysisApi } from '../api/services';
import { normalizeApiError } from '../api/client';

export function LearningRecommendationsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [roadmap, setRoadmap] = useState(null);

  const loadRoadmap = useCallback(async () => {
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
      } else {
        const res = await analysisApi.roadmap(id);
        setRoadmap(res.roadmap || null);
      }
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    loadRoadmap();
  }, [loadRoadmap]);

  const groups = roadmap?.grouped_by_category || [];

  return (
    <AppShell
      title="Learning Recommendations"
      subtitle="Ordered study roadmap backed by verified official documentation links."
    >
      {loading ? (
        <div className="space-y-4">
          <Skeleton variant="card" label="Loading roadmap summary" />
          <Skeleton variant="card" label="Loading learning steps" />
        </div>
      ) : error ? (
        <ErrorState title="Could not load recommendations" message={error.message} onRetry={loadRoadmap} />
      ) : !roadmap || groups.length === 0 ? (
        <EmptyState
          title="No learning roadmap yet"
          description="Run a resume-to-job match first to generate your personalized roadmap."
          actionLabel="Go to Match Results"
          onAction={() => navigate('/matches')}
        />
      ) : (
        <div className="space-y-6">
          <Card title="Roadmap Summary" subtitle={`Estimated at ${roadmap.weekly_hours_assumed} hrs/week`}>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
              <div>
                <p className="text-xs text-[var(--color-text-muted)]">Total Gaps</p>
                <p className="text-2xl font-semibold tabular-nums">{roadmap.total_gaps}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--color-text-muted)]">Mandatory</p>
                <p className="text-2xl font-semibold tabular-nums">{roadmap.mandatory_count} ({roadmap.mandatory_hours}h)</p>
              </div>
              <div>
                <p className="text-xs text-[var(--color-text-muted)]">Preferred</p>
                <p className="text-2xl font-semibold tabular-nums">{roadmap.preferred_count} ({roadmap.preferred_hours}h)</p>
              </div>
              <div>
                <p className="text-xs text-[var(--color-text-muted)]">Est. Timeline</p>
                <p className="text-2xl font-semibold tabular-nums">{roadmap.estimated_weeks} wks</p>
              </div>
            </div>
          </Card>

          {roadmap.capstone_project && (
            <Card
              elevated
              title={roadmap.capstone_project.title}
              subtitle={`Portfolio capstone • ~${roadmap.capstone_project.estimated_hours} hrs`}
            >
              <p className="text-sm text-[var(--color-text-muted)]">{roadmap.capstone_project.brief}</p>
            </Card>
          )}

          {groups.map((group) => (
            <div key={group.category} className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">{group.category_label}</h2>
                <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                  {group.step_count} topic(s) • ~{group.estimated_hours}h
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {group.items.map((step) => (
                  <Card
                    key={step.skill_slug}
                    title={`${step.order}. ${step.skill_name}`}
                    subtitle={`Practice: ${step.practice_project}`}
                    badge={
                      <StatusBadge variant={step.requirement_type === 'mandatory' ? 'error' : 'warning'}>
                        {step.requirement_type}
                      </StatusBadge>
                    }
                  >
                    <div className="space-y-3 text-sm">
                      <ul className="list-disc pl-5 space-y-1 text-xs text-[var(--color-text-muted)]">
                        {(step.topics || []).map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                      {step.familiarity_note && (
                        <p className="text-xs italic text-[var(--color-text-muted)]">{step.familiarity_note}</p>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] tabular-nums">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />~{step.estimated_hours} hrs
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {(step.resources || []).length === 0 ? (
                            <span className="text-xs text-[var(--color-text-muted)]">
                              {step.resource_note || 'No verified link yet'}
                            </span>
                          ) : (
                            step.resources.map((res) => (
                              <a key={res.url} href={res.url} target="_blank" rel="noreferrer noopener">
                                <Button variant="secondary" size="sm" iconRight={ExternalLink}>
                                  {res.provider}
                                </Button>
                              </a>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
