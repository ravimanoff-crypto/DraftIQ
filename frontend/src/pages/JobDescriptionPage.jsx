import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  CheckCircle2,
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
  ErrorState,
  Input,
  Modal,
  Skeleton,
  StatusBadge,
  useToast,
} from '../components';
import { jobsApi } from '../api/services';
import { normalizeApiError } from '../api/client';
import { slugifySkill } from '../utils/slug';

function EditableSkillList({ title, items, variant, onMove, moveLabel, onAdd, onRemove }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const val = draft.trim();
    if (!val) return;
    onAdd({
      slug: slugifySkill(val),
      name: val,
      category: 'other',
      kind: 'technical',
    });
    setDraft('');
  };
  return (
    <div className="space-y-2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3.5">
      <h3 className="text-xs font-semibold uppercase tracking-wide">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {items.length === 0 ? (
          <span className="text-xs text-[var(--color-text-muted)]">None detected.</span>
        ) : (
          items.map((item) => (
            <span
              key={item.slug || item.name}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs"
            >
              <StatusBadge variant={variant} className="border-0 bg-transparent px-0 py-0">
                {item.name}
              </StatusBadge>
              {onMove && (
                <button
                  type="button"
                  aria-label={`${moveLabel} ${item.name}`}
                  onClick={() => onMove(item)}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--color-hover)] cursor-pointer"
                >
                  <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                aria-label={`Remove ${item.name}`}
                onClick={() => onRemove(item)}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--color-hover)] cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))
        )}
      </div>
      <div className="flex gap-2">
        <Input
          placeholder={`Add ${title.toLowerCase()}...`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button size="sm" variant="secondary" icon={Plus} onClick={add}>
          Add
        </Button>
      </div>
    </div>
  );
}

export function JobDescriptionPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState('input');
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [rawDesc, setRawDesc] = useState('');
  const [reviewed, setReviewed] = useState(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await jobsApi.list(true);
      setJobs(list || []);
      setSelectedId((prev) => prev || list?.[0]?.id || null);
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter(
      (j) =>
        j.title.toLowerCase().includes(q) ||
        (j.company || '').toLowerCase().includes(q) ||
        (j.raw_description || '').toLowerCase().includes(q)
    );
  }, [jobs, query]);

  const selectedJob = jobs.find((j) => j.id === selectedId) || filteredJobs[0] || null;

  const handleParse = async () => {
    setModalError('');
    if (title.trim().length < 2 || rawDesc.trim().length < 20) {
      setModalError('Enter a job title (2+ chars) and description (20+ chars).');
      return;
    }
    setParsing(true);
    try {
      const parsed = await jobsApi.parse({
        title: title.trim(),
        company: company.trim() || null,
        raw_description: rawDesc.trim(),
      });
      setReviewed(parsed);
      setStep('review');
    } catch (err) {
      setModalError(normalizeApiError(err).message);
    } finally {
      setParsing(false);
    }
  };

  const handleSave = async () => {
    if (!reviewed) return;
    setSaving(true);
    setModalError('');
    try {
      const saved = await jobsApi.create({
        title: reviewed.title,
        company: company.trim() || null,
        location: location.trim() || null,
        raw_description: rawDesc.trim(),
        mandatory_skills: (reviewed.mandatory_skills || []).map((s) => ({
          slug: s.slug,
          name: s.name,
          category: s.category || 'other',
          kind: s.kind || 'technical',
        })),
        preferred_skills: (reviewed.preferred_skills || []).map((s) => ({
          slug: s.slug,
          name: s.name,
          category: s.category || 'other',
          kind: s.kind || 'technical',
        })),
        education: reviewed.education || [],
        experience: reviewed.experience || {},
        responsibilities: reviewed.responsibilities || [],
        certifications: reviewed.certifications || [],
        keywords: reviewed.keywords || [],
      });
      setModalOpen(false);
      setStep('input');
      setTitle('');
      setCompany('');
      setLocation('');
      setRawDesc('');
      setReviewed(null);
      await loadJobs();
      setSelectedId(saved.id);
      showToast({ variant: 'success', title: 'Job saved', message: `${saved.title} added.` });
    } catch (err) {
      setModalError(normalizeApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteJob = async (id) => {
    try {
      await jobsApi.remove(id);
      setSelectedId(null);
      await loadJobs();
      showToast({ variant: 'success', title: 'Deleted', message: 'Job description removed.' });
    } catch (err) {
      showToast({ variant: 'error', title: 'Delete failed', message: normalizeApiError(err).message });
    }
  };

  const moveSkill = (item, fromKey, toKey) => {
    setReviewed((p) => ({
      ...p,
      [fromKey]: (p[fromKey] || []).filter((s) => s.slug !== item.slug),
      [toKey]: (p[toKey] || []).some((s) => s.slug === item.slug)
        ? p[toKey]
        : [...(p[toKey] || []), item],
    }));
  };

  return (
    <AppShell
      title="Job Description"
      subtitle="Parse pasted descriptions with spaCy, review & edit, then save to PostgreSQL."
      actions={
        <Button
          variant="primary"
          size="sm"
          icon={Plus}
          onClick={() => {
            setStep('input');
            setModalError('');
            setModalOpen(true);
          }}
        >
          Add Job
        </Button>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton variant="card" className="lg:col-span-5" label="Loading jobs" />
          <Skeleton variant="card" className="lg:col-span-7" label="Loading job details" />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load job descriptions"
          message={error.message}
          requestId={error.request_id}
          onRetry={loadJobs}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <Input
              icon={Search}
              placeholder="Search role or company..."
              aria-label="Search job descriptions"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {filteredJobs.length === 0 ? (
              <EmptyState
                title="No job descriptions saved yet"
                description="Click Add Job to paste a description and extract mandatory/preferred skills."
                actionLabel="Add Job"
                onAction={() => setModalOpen(true)}
              />
            ) : (
              <div className="space-y-3">
                {filteredJobs.map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setSelectedId(job.id)}
                    aria-pressed={selectedJob?.id === job.id}
                    className={[
                      'w-full text-left rounded-[16px] p-4 transition-colors cursor-pointer',
                      selectedJob?.id === job.id
                        ? 'border-2 border-solid border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)]'
                        : 'border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-hover)]',
                    ].join(' ')}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold">{job.title}</h3>
                      {job.is_sample && <StatusBadge variant="sample">Sample</StatusBadge>}
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {job.company || 'Unspecified'} • {job.location || 'Unspecified'}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            {selectedJob ? (
              <Card
                elevated
                padding="lg"
                title={selectedJob.title}
                subtitle={`${selectedJob.company || 'Unspecified'} • ${selectedJob.location || 'Unspecified'}`}
                badge={selectedJob.is_sample ? <StatusBadge variant="sample">Sample Template</StatusBadge> : null}
              >
                <div className="space-y-5">
                  <p className="text-sm whitespace-pre-line">{selectedJob.raw_description}</p>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                      Mandatory Skills
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(selectedJob.parsed_json?.mandatory_skills || []).map((s) => (
                        <StatusBadge key={s.slug || s.name} variant="success" icon={CheckCircle2}>
                          {s.name}
                        </StatusBadge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                      Preferred Skills
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(selectedJob.parsed_json?.preferred_skills || []).map((s) => (
                        <StatusBadge key={s.slug || s.name} variant="warning">
                          {s.name}
                        </StatusBadge>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 border-t border-[var(--color-border)] pt-4">
                    <Link to={`/matches?jobId=${selectedJob.id}`}>
                      <Button variant="primary" size="sm">Match Against Resume</Button>
                    </Link>
                    {!selectedJob.is_sample && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Trash2}
                        onClick={() => handleDeleteJob(selectedJob.id)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ) : (
              <EmptyState
                title="Select a job description"
                description="Choose a saved job on the left or add a new one."
              />
            )}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
        title={step === 'input' ? 'Add Job Description' : 'Review & Edit Extracted Details'}
        footer={
          step === 'input' ? (
            <>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button variant="primary" icon={Sparkles} loading={parsing} onClick={handleParse}>
                Extract Details
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setStep('input')}>Back</Button>
              <Button variant="primary" loading={saving} onClick={handleSave}>Save Job</Button>
            </>
          )
        }
      >
        {modalError && <div className="mb-4"><ErrorState title="Validation error" message={modalError} /></div>}
        {step === 'input' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Job title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <Input label="Company" value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
            <Input label="Location (optional)" value={location} onChange={(e) => setLocation(e.target.value)} />
            <Input
              as="textarea"
              rows={7}
              label="Pasted job description"
              value={rawDesc}
              onChange={(e) => setRawDesc(e.target.value)}
            />
          </div>
        ) : (
          reviewed && (
            <div className="space-y-4">
              <EditableSkillList
                title="Mandatory Skills"
                items={reviewed.mandatory_skills || []}
                variant="success"
                moveLabel="Move to preferred"
                onMove={(item) => moveSkill(item, 'mandatory_skills', 'preferred_skills')}
                onAdd={(item) =>
                  setReviewed((p) => ({
                    ...p,
                    mandatory_skills: [...(p.mandatory_skills || []), item],
                  }))
                }
                onRemove={(item) =>
                  setReviewed((p) => ({
                    ...p,
                    mandatory_skills: (p.mandatory_skills || []).filter((x) => x.slug !== item.slug),
                  }))
                }
              />
              <EditableSkillList
                title="Preferred Skills"
                items={reviewed.preferred_skills || []}
                variant="warning"
                moveLabel="Move to mandatory"
                onMove={(item) => moveSkill(item, 'preferred_skills', 'mandatory_skills')}
                onAdd={(item) =>
                  setReviewed((p) => ({
                    ...p,
                    preferred_skills: [...(p.preferred_skills || []), item],
                  }))
                }
                onRemove={(item) =>
                  setReviewed((p) => ({
                    ...p,
                    preferred_skills: (p.preferred_skills || []).filter((x) => x.slug !== item.slug),
                  }))
                }
              />
            </div>
          )
        )}
      </Modal>
    </AppShell>
  );
}
