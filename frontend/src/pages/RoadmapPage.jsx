import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Layers,
  Target,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button, Card, EmptyState, StatusBadge } from '../components';
import { useAnalysis } from '../context/AnalysisContext';
import { buildSkillRoadmap } from '../utils/roadmapBuilder';

export function RoadmapPage() {
  const {
    selectedJob,
    savedJobs,
    setSelectedJob,
    roadmapProgress,
    toggleRoadmapSkill,
  } = useAnalysis();

  const [stageFilter, setStageFilter] = useState('all');

  const missingKeywords = selectedJob?.missingKeywords || [];
  const roadmapItems = useMemo(
    () => buildSkillRoadmap(missingKeywords),
    [missingKeywords]
  );

  const stageOptions = useMemo(() => {
    const map = new Map();
    for (const item of roadmapItems) {
      map.set(item.stage, item.stageLabel);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [roadmapItems]);

  const completedCount = useMemo(
    () => roadmapItems.filter((item) => Boolean(roadmapProgress[item.key])).length,
    [roadmapItems, roadmapProgress]
  );

  const completionPercent =
    roadmapItems.length > 0 ? Math.round((completedCount / roadmapItems.length) * 100) : 0;

  const groupedStages = useMemo(() => {
    const filtered =
      stageFilter === 'all'
        ? roadmapItems
        : roadmapItems.filter((item) => String(item.stage) === stageFilter);

    const groups = new Map();
    for (const item of filtered) {
      if (!groups.has(item.stageLabel)) {
        groups.set(item.stageLabel, []);
      }
      groups.get(item.stageLabel).push(item);
    }
    return [...groups.entries()];
  }, [roadmapItems, stageFilter]);

  return (
    <AppShell
      title="Skill Gap & Roadmap"
      subtitle="Turn real missing keywords from your active Job Match into an ordered practice plan. Zero invented links or fabricated gaps."
      headerRight={
        savedJobs.length > 1 ? (
          <div className="flex items-center gap-2">
            <label htmlFor="roadmap-job-select" className="text-[12px] text-[var(--color-text-muted)]">
              Active job
            </label>
            <select
              id="roadmap-job-select"
              value={selectedJob?.id ?? ''}
              onChange={(e) => {
                const match = savedJobs.find((j) => String(j.id) === e.target.value);
                if (match) setSelectedJob(match);
                setStageFilter('all');
              }}
              className="ui-input h-9 w-auto max-w-[220px] cursor-pointer text-[12px]"
            >
              {savedJobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title} ({job.matchPercent}%)
                </option>
              ))}
            </select>
          </div>
        ) : null
      }
    >
      <div className="space-y-5">
        {/* Single highlighted summary card */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card highlighted padding="md" className="lg:col-span-2 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-highlight-badge-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-highlight-text)] border border-[var(--color-highlight-badge-border)]">
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {roadmapItems.length > 0 ? 'Derived from Job Match' : 'Not measured yet'}
                  </span>
                </span>
                {selectedJob && (
                  <span className="font-mono-score text-xs text-[var(--color-highlight-muted)]">
                    {selectedJob.matchPercent}% match
                  </span>
                )}
              </div>

              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                {selectedJob ? `Roadmap for ${selectedJob.title}` : 'Skill gap roadmap'}
              </h2>

              {roadmapItems.length > 0 ? (
                <div className="space-y-2">
                  <p className="font-mono-score text-[30px] font-semibold leading-none text-[var(--color-highlight-text)]">
                    {completedCount} of {roadmapItems.length} completed
                  </p>
                  <div
                    role="progressbar"
                    aria-valuenow={completionPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Roadmap completion progress"
                    className="h-2 w-full max-w-md overflow-hidden rounded-full bg-[var(--color-highlight-text)]/20"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--color-highlight-text)] transition-[width] duration-200"
                      style={{ width: `${completionPercent}%` }}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[13px] leading-relaxed text-[var(--color-highlight-muted)] max-w-xl">
                  {selectedJob
                    ? 'Your active Job Match has zero missing keywords right now. Try comparing another job description.'
                    : 'Compare your resume against a real job description in Job Match to build a personalized learning order.'}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[var(--color-highlight-muted)]">
                No external course URLs — local checklist only
              </span>
              <Link to="/job-match">
                <Button variant="highlight" size="sm" iconRight={ArrowRight}>
                  {selectedJob ? 'Update Job Match' : 'Open Job Match'}
                </Button>
              </Link>
            </div>
          </Card>

          <Card padding="md" className="flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <StatusBadge variant="info" icon={Layers}>
                Learning order
              </StatusBadge>
              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-text)]">
                5 structured stages
              </h2>
              <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                Missing skills are sorted from Foundations through Core Stack, Testing, Cloud, and
                Architecture so you build prerequisites first.
              </p>
            </div>
            <p className="text-[12px] text-[var(--color-text-muted)]">
              Checkboxes persist locally inside IndexedDB and clear anytime from Settings.
            </p>
          </Card>
        </div>

        {roadmapItems.length === 0 ? (
          <Card>
            <EmptyState
              icon={Target}
              title={selectedJob ? 'No missing keywords found' : 'No job match analyzed yet'}
              description={
                selectedJob
                  ? 'Every detected keyword from the active job description already appears in your resume.'
                  : 'Analyze a job description in Job Match so DraftIQ can order your real skill gaps without guessing.'
              }
              actionLabel="Go to Job Match"
              actionTo="/job-match"
            />
          </Card>
        ) : (
          <>
            {/* Stage filter pills */}
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter roadmap stage">
              <button
                type="button"
                aria-pressed={stageFilter === 'all'}
                onClick={() => setStageFilter('all')}
                className={[
                  'rounded-full px-3.5 py-1.5 text-[12px] font-medium cursor-pointer transition-[background-color,color] duration-200',
                  stageFilter === 'all'
                    ? 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] border border-transparent'
                    : 'bg-[var(--color-card)] text-[var(--color-text)] border border-[var(--color-border)] hover:bg-[var(--color-hover)]',
                ].join(' ')}
              >
                All stages ({roadmapItems.length})
              </button>
              {stageOptions.map(([stageNum, label]) => (
                <button
                  key={stageNum}
                  type="button"
                  aria-pressed={stageFilter === String(stageNum)}
                  onClick={() => setStageFilter(String(stageNum))}
                  className={[
                    'rounded-full px-3.5 py-1.5 text-[12px] font-medium cursor-pointer transition-[background-color,color] duration-200',
                    stageFilter === String(stageNum)
                      ? 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] border border-transparent'
                      : 'bg-[var(--color-card)] text-[var(--color-text)] border border-[var(--color-border)] hover:bg-[var(--color-hover)]',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Ordered stage sections */}
            <div className="space-y-6">
              {groupedStages.map(([stageLabel, items]) => (
                <section key={stageLabel} aria-label={stageLabel} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                      {stageLabel}
                    </h2>
                    <span className="font-mono-score text-[12px] text-[var(--color-text-muted)]">
                      {items.filter((i) => roadmapProgress[i.key]).length} / {items.length} done
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {items.map((item) => {
                      const done = Boolean(roadmapProgress[item.key]);
                      return (
                        <Card
                          key={item.key}
                          padding="md"
                          className={[
                            'flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between transition-opacity',
                            done ? 'bg-[var(--color-surface)]' : '',
                          ].join(' ')}
                        >
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5 min-w-0 flex-1">
                            <label className="flex items-center gap-2.5 cursor-pointer shrink-0 sm:w-48">
                              <input
                                type="checkbox"
                                checked={done}
                                onChange={(e) => toggleRoadmapSkill(item.key, e.target.checked)}
                                aria-label={`Mark ${item.skill} complete`}
                                className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-inverse-bg)]"
                              />
                              <span
                                className={[
                                  'text-[16px] font-semibold leading-snug break-words',
                                  done
                                    ? 'line-through text-[var(--color-text-muted)]'
                                    : 'text-[var(--color-text)]',
                                ].join(' ')}
                              >
                                {item.skill}
                              </span>
                            </label>

                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                                Hands-on practice project
                              </p>
                              <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                                {item.project}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 border-t border-[var(--color-border)] pt-3 sm:border-t-0 sm:pt-0">
                            <span className="ui-tag">{item.category}</span>
                            <StatusBadge
                              variant={done ? 'success' : item.priority === 'High' ? 'pending' : 'info'}
                              icon={done ? CheckCircle2 : undefined}
                            >
                              {done ? 'Done' : item.priority}
                            </StatusBadge>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
