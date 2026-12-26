import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Search } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  StatusBadge,
} from '../components';
import { SAMPLE_RESUME } from '../utils/sampleData';

export function ResumeAnalysisPage() {
  const [skillQuery, setSkillQuery] = useState('');
  const [showSkeletonPreview, setShowSkeletonPreview] = useState(false);

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    if (!q) return SAMPLE_RESUME.skills;
    return SAMPLE_RESUME.skills.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
    );
  }, [skillQuery]);

  return (
    <AppShell
      title="Resume Analysis"
      subtitle="Structured extraction and detected skills (sample data)."
      isSample
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowSkeletonPreview((prev) => !prev)}
        >
          {showSkeletonPreview ? 'Show Analysis' : 'Preview Loading State'}
        </Button>
      }
    >
      {showSkeletonPreview ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton variant="card" className="lg:col-span-4" label="Loading resume summary" />
          <Skeleton variant="card" className="lg:col-span-8" label="Loading extracted skills" />
          <Skeleton variant="card" className="lg:col-span-12" label="Loading parsed sections" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card
              className="lg:col-span-4"
              title={SAMPLE_RESUME.candidateName}
              subtitle={SAMPLE_RESUME.contactLocation}
              badge={<StatusBadge variant="sample">Sample</StatusBadge>}
            >
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{SAMPLE_RESUME.originalFilename}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge variant="success">Completed</StatusBadge>
                  <StatusBadge variant="info">{SAMPLE_RESUME.extractionMethod}</StatusBadge>
                </div>
                <dl className="grid grid-cols-2 gap-3 border-t border-[var(--color-border)] pt-3 text-xs">
                  <div>
                    <dt className="text-[var(--color-text-muted)]">Pages</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{SAMPLE_RESUME.pageCount}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--color-text-muted)]">Size</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{SAMPLE_RESUME.fileSizeKb} KB</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--color-text-muted)]">Experience</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{SAMPLE_RESUME.experienceYears} yrs</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--color-text-muted)]">Skills Found</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{SAMPLE_RESUME.skills.length}</dd>
                  </div>
                </dl>
                <div className="pt-2">
                  <Link to="/matches" className="block">
                    <Button variant="primary" fullWidth size="sm">
                      Compare With Job
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>

            <Card
              className="lg:col-span-8"
              title="Extracted Skills"
              subtitle="Bar fill pattern represents extraction confidence (sample)."
              actions={
                <div className="w-48 sm:w-56">
                  <Input
                    icon={Search}
                    placeholder="Filter skills..."
                    aria-label="Filter extracted skills"
                    value={skillQuery}
                    onChange={(e) => setSkillQuery(e.target.value)}
                  />
                </div>
              }
            >
              {filteredSkills.length === 0 ? (
                <EmptyState
                  title="No skills match that filter"
                  description="Try clearing your search to inspect all detected sample skills."
                  actionLabel="Clear filter"
                  onAction={() => setSkillQuery('')}
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filteredSkills.map((skill) => {
                    const pct = Math.round(skill.confidence * 100);
                    return (
                      <div
                        key={skill.id}
                        className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{skill.name}</span>
                          <span className="text-xs font-medium tabular-nums text-[var(--color-text-muted)]">
                            {pct}%
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                          {skill.category} • {skill.source.replace('_', ' ')}
                        </p>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full border border-[var(--color-border)] bg-[var(--color-bg)]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor:
                                pct >= 88 ? 'var(--color-inverse-bg)' : 'transparent',
                              backgroundImage:
                                pct < 88
                                  ? 'repeating-linear-gradient(45deg, var(--color-text), var(--color-text) 3px, transparent 3px, transparent 6px)'
                                  : 'none',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          <Card title="Parsed Resume Summary" subtitle="Clearly labeled sample text.">
            <p className="text-sm leading-relaxed text-[var(--color-text)]">
              {SAMPLE_RESUME.summary}
            </p>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title="Experience">
              <div className="space-y-5">
                {SAMPLE_RESUME.sections.experience.map((exp) => (
                  <div
                    key={exp.title + exp.period}
                    className="border-b last:border-b-0 border-[var(--color-border)] pb-4 last:pb-0"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold">{exp.title}</h3>
                      <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                        {exp.period}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)]">{exp.organization}</p>
                    <ul className="mt-2 list-disc pl-4 space-y-1 text-sm text-[var(--color-text)]">
                      {exp.highlights.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Card>

            <div className="space-y-6">
              <Card title="Education">
                {SAMPLE_RESUME.sections.education.map((edu) => (
                  <div key={edu.degree}>
                    <h3 className="text-sm font-semibold">{edu.degree}</h3>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {edu.institution} • {edu.period}
                    </p>
                  </div>
                ))}
              </Card>

              <Card title="Projects">
                {SAMPLE_RESUME.sections.projects.map((proj) => (
                  <div key={proj.name}>
                    <h3 className="text-sm font-semibold">{proj.name}</h3>
                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">{proj.detail}</p>
                  </div>
                ))}
              </Card>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
