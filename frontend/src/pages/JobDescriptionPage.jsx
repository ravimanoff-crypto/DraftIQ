import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  CheckCircle2,
  Info,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  StatusBadge,
  useToast,
} from '../components';
import { SAMPLE_JOBS } from '../utils/sampleData';
import { parseJobDescriptionPreview } from '../utils/jobParserPreview';

function EditableTagSection({
  title,
  hint,
  items,
  variant = 'info',
  placeholder,
  inputLabel,
  onAdd,
  onRemove,
  onMove,
  moveLabel,
}) {
  const [draft, setDraft] = useState('');

  const submitAdd = () => {
    const val = draft.trim();
    if (!val) return;
    onAdd(val);
    setDraft('');
  };

  return (
    <div className="space-y-2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3.5">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text)]">
          {title}
        </h3>
        {hint && <p className="text-xs text-[var(--color-text-muted)]">{hint}</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        {items.length === 0 ? (
          <span className="text-xs text-[var(--color-text-muted)]">None detected yet.</span>
        ) : (
          items.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs"
            >
              <StatusBadge variant={variant} className="border-0 bg-transparent px-0 py-0">
                {item}
              </StatusBadge>
              {onMove && (
                <button
                  type="button"
                  title={moveLabel}
                  aria-label={`${moveLabel} ${item}`}
                  onClick={() => onMove(item)}
                  className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--color-hover)] cursor-pointer"
                >
                  <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() => onRemove(item)}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--color-hover)] cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))
        )}
      </div>

      <div className="flex gap-2 pt-1">
        <Input
          placeholder={placeholder}
          aria-label={inputLabel}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submitAdd();
            }
          }}
        />
        <Button variant="secondary" size="sm" icon={Plus} onClick={submitAdd}>
          Add
        </Button>
      </div>
    </div>
  );
}

export function JobDescriptionPage() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState(SAMPLE_JOBS);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(SAMPLE_JOBS[0].id);

  // Add / Parse / Review-Edit-Save modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState('input'); // 'input' | 'review'
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCompany, setDraftCompany] = useState('');
  const [draftLocation, setDraftLocation] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [formError, setFormError] = useState('');
  const [reviewed, setReviewed] = useState(null);

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter(
      (j) =>
        j.title.toLowerCase().includes(q) ||
        j.company.toLowerCase().includes(q) ||
        j.requiredSkills.some((s) => s.toLowerCase().includes(q))
    );
  }, [query, jobs]);

  const selectedJob =
    jobs.find((j) => j.id === selectedId) || filteredJobs[0] || null;

  const openModal = () => {
    setStep('input');
    setFormError('');
    setReviewed(null);
    setModalOpen(true);
  };

  const handleExtract = () => {
    if (draftTitle.trim().length < 2) {
      setFormError('Enter a job title (at least 2 characters).');
      return;
    }
    if (draftDesc.trim().length < 20) {
      setFormError('Paste a job description (at least 20 characters).');
      return;
    }
    setFormError('');
    const parsed = parseJobDescriptionPreview({
      title: draftTitle,
      company: draftCompany,
      location: draftLocation,
      rawDescription: draftDesc,
    });
    setReviewed(parsed);
    setStep('review');
  };

  const handleSaveReviewed = () => {
    if (!reviewed) return;
    const newJob = {
      id: `local-job-${Date.now()}`,
      title: reviewed.title,
      company: reviewed.company,
      location: reviewed.location,
      experienceLevel: reviewed.experienceLevel,
      isSample: false,
      isLocalPreview: true,
      updatedAt: 'Local Preview • Not saved to DB',
      description: reviewed.rawDescription,
      requiredSkills: reviewed.mandatorySkills,
      preferredSkills: reviewed.preferredSkills,
      education: reviewed.education,
      responsibilities: reviewed.responsibilities,
      certifications: reviewed.certifications,
      keywords: reviewed.keywords,
    };
    setJobs((prev) => [newJob, ...prev]);
    setSelectedId(newJob.id);
    setModalOpen(false);
    setDraftTitle('');
    setDraftCompany('');
    setDraftLocation('');
    setDraftDesc('');
    setReviewed(null);
    setStep('input');
    showToast({
      variant: 'success',
      title: 'Saved to local preview',
      message:
        'Backend persistence (POST /api/v1/job-descriptions) connects once Python & PostgreSQL are running.',
    });
  };

  const moveSkill = (skill, fromKey, toKey) => {
    setReviewed((prev) => ({
      ...prev,
      [fromKey]: prev[fromKey].filter((s) => s !== skill),
      [toKey]: prev[toKey].includes(skill) ? prev[toKey] : [...prev[toKey], skill],
    }));
  };

  return (
    <AppShell
      title="Job Description"
      subtitle="Paste a job description, extract fields, review & edit, then save."
      isSample
      actions={
        <Button variant="primary" size="sm" icon={Plus} onClick={openModal}>
          Add Job
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <Input
            icon={Search}
            placeholder="Search role, company, or skill..."
            aria-label="Search job descriptions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          {filteredJobs.length === 0 ? (
            <EmptyState
              title="No job descriptions match"
              description="Clear the search filter to browse all saved and sample roles."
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
                      <StatusBadge variant={job.isLocalPreview ? 'info' : 'sample'}>
                        {job.isLocalPreview ? 'Local Preview' : 'Sample'}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {job.company} • {job.location}
                    </p>
                    <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                      {job.requiredSkills.length} mandatory • {job.preferredSkills.length} preferred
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
              badge={
                <StatusBadge variant={selectedJob.isLocalPreview ? 'info' : 'sample'}>
                  {selectedJob.isLocalPreview ? 'Local Preview • User Reviewed' : 'Sample Template'}
                </StatusBadge>
              }
            >
              <div className="space-y-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    Description
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--color-text)] whitespace-pre-line">
                    {selectedJob.description}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    Mandatory Skills (solid border)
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

                {selectedJob.education?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                      Education
                    </h3>
                    <ul className="mt-1 list-disc pl-5 text-sm space-y-1">
                      {selectedJob.education.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedJob.responsibilities?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                      Responsibilities
                    </h3>
                    <ul className="mt-1 list-disc pl-5 text-sm space-y-1">
                      {selectedJob.responsibilities.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedJob.certifications?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                      Certifications
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {selectedJob.certifications.map((c) => (
                        <StatusBadge key={c} variant="info">
                          {c}
                        </StatusBadge>
                      ))}
                    </div>
                  </div>
                )}

                {selectedJob.keywords?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                      Keywords
                    </h3>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {selectedJob.keywords.join(' • ')}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 border-t border-[var(--color-border)] pt-4">
                  <Link to="/matches">
                    <Button variant="primary" size="sm">
                      View Sample Match Result
                    </Button>
                  </Link>
                  {selectedJob.isSample && (
                    <Button variant="secondary" size="sm" disabled>
                      Edit Template (Read-Only Sample)
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ) : (
            <EmptyState
              title="Select a job description"
              description="Choose a role on the left or click Add Job to parse a new description."
            />
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
        title={step === 'input' ? 'Add Job Description' : 'Review & Edit Extracted Details'}
        description={
          step === 'input'
            ? 'Paste title, company, and description to preview extracted skills, experience, education, responsibilities, certifications, and keywords.'
            : 'Review and adjust every extracted field before saving (local preview until backend runs).'
        }
        footer={
          step === 'input' ? (
            <>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" icon={Sparkles} onClick={handleExtract}>
                Extract Details
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setStep('input')}>
                Back to Text
              </Button>
              <Button variant="primary" onClick={handleSaveReviewed}>
                Save Job (Local Preview)
              </Button>
            </>
          )
        }
      >
        {step === 'input' ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-[12px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 text-xs">
              <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Local preview parser mirrors our backend taxonomy rules (e.g.,{' '}
                <code>JS → JavaScript</code>, <code>Java ≠ JavaScript</code>). Backend spaCy
                extraction uses <code>POST /api/v1/job-descriptions/parse</code>.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Job title"
                placeholder="e.g., Senior FastAPI Engineer"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                error={formError && draftTitle.trim().length < 2 ? formError : ''}
              />
              <Input
                label="Company"
                placeholder="e.g., Acme Corp"
                value={draftCompany}
                onChange={(e) => setDraftCompany(e.target.value)}
              />
            </div>
            <Input
              label="Location (optional)"
              placeholder="e.g., Remote"
              value={draftLocation}
              onChange={(e) => setDraftLocation(e.target.value)}
            />
            <Input
              as="textarea"
              rows={7}
              label="Pasted job description"
              placeholder="Paste Requirements, Preferred, Responsibilities, Education, Certifications..."
              value={draftDesc}
              onChange={(e) => setDraftDesc(e.target.value)}
              error={formError && draftDesc.trim().length < 20 ? formError : ''}
            />
          </div>
        ) : (
          reviewed && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Title"
                  value={reviewed.title}
                  onChange={(e) => setReviewed((p) => ({ ...p, title: e.target.value }))}
                />
                <Input
                  label="Experience requirement"
                  value={reviewed.experienceLevel}
                  onChange={(e) => setReviewed((p) => ({ ...p, experienceLevel: e.target.value }))}
                />
              </div>

              <EditableTagSection
                title="Mandatory Skills"
                hint="Required skills (solid border). Click swap icon to move to Preferred."
                items={reviewed.mandatorySkills}
                variant="success"
                placeholder="Add mandatory skill..."
                inputLabel="Add mandatory skill"
                moveLabel="Move to preferred"
                onMove={(s) => moveSkill(s, 'mandatorySkills', 'preferredSkills')}
                onAdd={(val) =>
                  setReviewed((p) => ({
                    ...p,
                    mandatorySkills: p.mandatorySkills.includes(val)
                      ? p.mandatorySkills
                      : [...p.mandatorySkills, val],
                  }))
                }
                onRemove={(val) =>
                  setReviewed((p) => ({
                    ...p,
                    mandatorySkills: p.mandatorySkills.filter((s) => s !== val),
                  }))
                }
              />

              <EditableTagSection
                title="Preferred Skills"
                hint="Nice-to-have skills (dashed border). Click swap icon to promote to Mandatory."
                items={reviewed.preferredSkills}
                variant="warning"
                placeholder="Add preferred skill..."
                inputLabel="Add preferred skill"
                moveLabel="Move to mandatory"
                onMove={(s) => moveSkill(s, 'preferredSkills', 'mandatorySkills')}
                onAdd={(val) =>
                  setReviewed((p) => ({
                    ...p,
                    preferredSkills: p.preferredSkills.includes(val)
                      ? p.preferredSkills
                      : [...p.preferredSkills, val],
                  }))
                }
                onRemove={(val) =>
                  setReviewed((p) => ({
                    ...p,
                    preferredSkills: p.preferredSkills.filter((s) => s !== val),
                  }))
                }
              />

              <EditableTagSection
                title="Education"
                items={reviewed.education}
                variant="info"
                placeholder="Add degree requirement..."
                inputLabel="Add education requirement"
                onAdd={(val) => setReviewed((p) => ({ ...p, education: [...p.education, val] }))}
                onRemove={(val) =>
                  setReviewed((p) => ({ ...p, education: p.education.filter((x) => x !== val) }))
                }
              />

              <EditableTagSection
                title="Responsibilities"
                items={reviewed.responsibilities}
                variant="info"
                placeholder="Add responsibility bullet..."
                inputLabel="Add responsibility"
                onAdd={(val) =>
                  setReviewed((p) => ({ ...p, responsibilities: [...p.responsibilities, val] }))
                }
                onRemove={(val) =>
                  setReviewed((p) => ({
                    ...p,
                    responsibilities: p.responsibilities.filter((x) => x !== val),
                  }))
                }
              />

              <EditableTagSection
                title="Certifications"
                items={reviewed.certifications}
                variant="info"
                placeholder="Add certification..."
                inputLabel="Add certification"
                onAdd={(val) =>
                  setReviewed((p) => ({ ...p, certifications: [...p.certifications, val] }))
                }
                onRemove={(val) =>
                  setReviewed((p) => ({
                    ...p,
                    certifications: p.certifications.filter((x) => x !== val),
                  }))
                }
              />

              <EditableTagSection
                title="Keywords"
                items={reviewed.keywords}
                variant="info"
                placeholder="Add keyword..."
                inputLabel="Add keyword"
                onAdd={(val) => setReviewed((p) => ({ ...p, keywords: [...p.keywords, val] }))}
                onRemove={(val) =>
                  setReviewed((p) => ({ ...p, keywords: p.keywords.filter((x) => x !== val) }))
                }
              />
            </div>
          )
        )}
      </Modal>
    </AppShell>
  );
}
