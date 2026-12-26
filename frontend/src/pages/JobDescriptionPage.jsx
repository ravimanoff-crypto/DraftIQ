import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Plus, Search } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  StatusBadge,
} from '../components';
import { SAMPLE_JOBS } from '../utils/sampleData';

export function JobDescriptionPage() {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(SAMPLE_JOBS[0].id);
  const [modalOpen, setModalOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDesc, setDraftDesc] = useState('');

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SAMPLE_JOBS;
    return SAMPLE_JOBS.filter(
      (j) =>
        j.title.toLowerCase().includes(q) ||
        j.company.toLowerCase().includes(q) ||
        j.requiredSkills.some((s) => s.toLowerCase().includes(q))
    );
  }, [query]);

  const selectedJob =
    SAMPLE_JOBS.find((j) => j.id === selectedId) || filteredJobs[0] || null;

  return (
    <AppShell
      title="Job Description"
      subtitle="Browse sample job templates or draft a new description (save requires backend)."
      isSample
      actions={
        <Button variant="primary" size="sm" icon={Plus} onClick={() => setModalOpen(true)}>
          Add Job
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <Input
            icon={Search}
            placeholder="Search role, company, or skill..."
            aria-label="Search sample job descriptions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          {filteredJobs.length === 0 ? (
            <EmptyState
              title="No job descriptions match"
              description="Clear the search filter to browse all sample templates."
              actionLabel="Clear search"
              onAction={() => setQuery('')}
            />
          ) : (
            <div className="space-y-3">
              {filteredJobs.map((job) => {
                const isSelected = selectedJob?.id === job.id;
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setSelectedId(job.id)}
                    aria-pressed={isSelected}
                    className={[
                      'w-full text-left rounded-[16px] p-4 transition-colors duration-200 cursor-pointer',
                      isSelected
                        ? 'border-2 border-solid border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)]'
                        : 'border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-hover)]',
                    ].join(' ')}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[var(--color-text)]">
                        {job.title}
                      </h3>
                      <StatusBadge variant="sample">Sample</StatusBadge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {job.company} • {job.location}
                    </p>
                    <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                      {job.requiredSkills.length} required • {job.preferredSkills.length} preferred
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          {selectedJob ? (
            <Card
              elevated
              padding="lg"
              title={selectedJob.title}
              subtitle={`${selectedJob.company} • ${selectedJob.location} • ${selectedJob.experienceLevel}`}
              badge={<StatusBadge variant="sample">Sample Template</StatusBadge>}
            >
              <div className="space-y-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    Description
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--color-text)]">
                    {selectedJob.description}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    Required Skills (solid border)
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedJob.requiredSkills.map((skill) => (
                      <StatusBadge key={skill} variant="info" icon={CheckCircle2}>
                        {skill}
                      </StatusBadge>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    Preferred Skills (dashed border)
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedJob.preferredSkills.map((skill) => (
                      <StatusBadge key={skill} variant="warning">
                        {skill}
                      </StatusBadge>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 border-t border-[var(--color-border)] pt-4">
                  <Link to="/matches">
                    <Button variant="primary" size="sm">
                      View Sample Match Result
                    </Button>
                  </Link>
                  <Button variant="secondary" size="sm" disabled>
                    Edit Template (Read-Only Sample)
                  </Button>
                </div>
              </div>
            </Card>
          ) : (
            <EmptyState
              title="Select a job description"
              description="Choose a sample role on the left to inspect its extracted skills."
            />
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Job Description"
        description="Drafting works locally; saving connects to POST /api/v1/jobs in Phase 5."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Close
            </Button>
            <Button variant="primary" disabled>
              Save Job (Requires Backend)
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Job title"
            placeholder="e.g., Senior FastAPI Engineer"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
          />
          <Input
            as="textarea"
            rows={6}
            label="Job description"
            placeholder="Paste role responsibilities and required skills..."
            value={draftDesc}
            onChange={(e) => setDraftDesc(e.target.value)}
            hint="In Phase 5, required and preferred skills will be auto-extracted on save."
          />
        </div>
      </Modal>
    </AppShell>
  );
}
