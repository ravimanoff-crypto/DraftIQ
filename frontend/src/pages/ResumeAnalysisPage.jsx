import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  RefreshCw,
  Search,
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
import { resumesApi } from '../api/services';
import { normalizeApiError } from '../api/client';

export function ResumeAnalysisPage() {
  const [params, setParams] = useSearchParams();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [detail, setDetail] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [draftContact, setDraftContact] = useState({ name: '', email: '', phone: '', location: '' });
  const [draftTechSkills, setDraftTechSkills] = useState([]);
  const [draftSoftSkills, setDraftSoftSkills] = useState([]);
  const [newSkill, setNewSkill] = useState('');
  const [newSkillKind, setNewSkillKind] = useState('technical');
  const [skillQuery, setSkillQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all');

  const selectedId = params.get('id');

  const hydrateDrafts = (nlp) => {
    const c = nlp?.contact || {};
    setDraftContact({
      name: c.name?.value || '',
      email: c.email?.value || '',
      phone: c.phone?.value || '',
      location: c.location?.value || '',
    });
    setDraftTechSkills(nlp?.technical_skills || []);
    setDraftSoftSkills(nlp?.soft_skills || []);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await resumesApi.list();
      setResumes(list || []);
      const targetId = selectedId || list?.[0]?.id;
      if (targetId) {
        const d = await resumesApi.get(targetId);
        setDetail(d);
        hydrateDrafts(d.sections_json?.nlp_extraction);
      } else {
        setDetail(null);
      }
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const nlp = detail?.sections_json?.nlp_extraction || null;
  const allSkills = useMemo(
    () => [
      ...draftTechSkills.map((s) => ({ ...s, kind: 'technical' })),
      ...draftSoftSkills.map((s) => ({ ...s, kind: 'soft' })),
    ],
    [draftTechSkills, draftSoftSkills]
  );

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    return allSkills.filter((s) => {
      if (kindFilter !== 'all' && s.kind !== kindFilter) return false;
      if (q && !s.name.toLowerCase().includes(q) && !(s.evidence || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allSkills, skillQuery, kindFilter]);

  const handleRunExtract = async () => {
    if (!detail) return;
    setBusyAction(true);
    try {
      await resumesApi.extractNlp(detail.id);
      await loadData();
      showToast({ variant: 'success', title: 'Extraction complete', message: 'Skills and entities updated.' });
    } catch (err) {
      showToast({ variant: 'error', title: 'Extraction failed', message: normalizeApiError(err).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleReprocess = async () => {
    if (!detail) return;
    setBusyAction(true);
    try {
      await resumesApi.reprocess(detail.id);
      await loadData();
      showToast({ variant: 'info', title: 'Reprocessed', message: 'Resume extraction refreshed.' });
    } catch (err) {
      showToast({ variant: 'error', title: 'Reprocess failed', message: normalizeApiError(err).message });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveCorrections = async () => {
    if (!detail) return;
    setSaving(true);
    try {
      await resumesApi.correctExtraction(detail.id, {
        contact: draftContact,
        technical_skills: draftTechSkills.map((s) => ({
          slug: s.slug || s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          name: s.name,
          category: s.category || 'other',
          kind: 'technical',
        })),
        soft_skills: draftSoftSkills.map((s) => ({
          slug: s.slug || s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          name: s.name,
          category: s.category || 'soft_skill',
          kind: 'soft',
        })),
      });
      setEditing(false);
      await loadData();
      showToast({ variant: 'success', title: 'Saved', message: 'Corrections saved with 100% manual confidence.' });
    } catch (err) {
      showToast({ variant: 'error', title: 'Save failed', message: normalizeApiError(err).message });
    } finally {
      setSaving(false);
    }
  };

  const handleAddSkill = () => {
    const val = newSkill.trim();
    if (!val) return;
    const slug = val.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const item = {
      slug,
      name: val,
      category: newSkillKind === 'soft' ? 'soft_skill' : 'custom',
      kind: newSkillKind,
      source: 'manual_edit',
      evidence: 'Edited by user',
      confidence: 1.0,
    };
    if (newSkillKind === 'soft') {
      if (!draftSoftSkills.some((s) => s.slug === slug)) setDraftSoftSkills((p) => [item, ...p]);
    } else {
      if (!draftTechSkills.some((s) => s.slug === slug)) setDraftTechSkills((p) => [item, ...p]);
    }
    setNewSkill('');
  };

  const handleDownload = async () => {
    if (!detail) return;
    try {
      const blob = await resumesApi.downloadBlob(detail.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = detail.original_filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast({ variant: 'error', title: 'Download failed', message: normalizeApiError(err).message });
    }
  };

  const handleDelete = async () => {
    if (!detail) return;
    try {
      await resumesApi.remove(detail.id);
      setConfirmDelete(false);
      setParams({});
      await loadData();
      showToast({ variant: 'success', title: 'Deleted', message: 'Resume and stored file removed.' });
    } catch (err) {
      showToast({ variant: 'error', title: 'Delete failed', message: normalizeApiError(err).message });
    }
  };

  return (
    <AppShell
      title="Resume Analysis"
      subtitle="Review and correct extracted skills, contact details, and sections."
      actions={
        detail && (
          <div className="flex items-center gap-2">
            <Button
              variant={editing ? 'primary' : 'secondary'}
              size="sm"
              icon={Edit3}
              loading={saving}
              onClick={() => (editing ? handleSaveCorrections() : setEditing(true))}
            >
              {editing ? 'Save Corrections' : 'Edit Extracted Data'}
            </Button>
            <Button variant="secondary" size="sm" icon={Download} onClick={handleDownload}>
              PDF
            </Button>
          </div>
        )
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton variant="card" className="lg:col-span-4" label="Loading resume details" />
          <Skeleton variant="card" className="lg:col-span-8" label="Loading extracted skills" />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load resume analysis"
          message={error.message}
          requestId={error.request_id}
          onRetry={loadData}
        />
      ) : !detail ? (
        <EmptyState
          title="No resumes uploaded yet"
          description="Upload a PDF resume to inspect extracted contact info, skills, and sections."
          actionLabel="Upload Resume"
          onAction={() => {
            window.location.href = '/resumes/upload';
          }}
        />
      ) : (
        <div className="space-y-6">
          {resumes.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {resumes.map((r) => (
                <Button
                  key={r.id}
                  size="sm"
                  variant={r.id === detail.id ? 'primary' : 'secondary'}
                  onClick={() => setParams({ id: r.id })}
                >
                  {r.original_filename}
                </Button>
              ))}
            </div>
          )}

          {detail.status !== 'completed' && (
            <ErrorState
              title={`Status: ${detail.status}`}
              message={detail.error_message || 'Text extraction did not complete.'}
              retryLabel="Reprocess Resume"
              onRetry={handleReprocess}
            />
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card
              className="lg:col-span-4"
              title={draftContact.name || detail.original_filename}
              subtitle={draftContact.location || 'Location not detected'}
            >
              {editing ? (
                <div className="space-y-3">
                  <Input
                    label="Full name"
                    value={draftContact.name}
                    onChange={(e) => setDraftContact((p) => ({ ...p, name: e.target.value }))}
                  />
                  <Input
                    label="Email"
                    value={draftContact.email}
                    onChange={(e) => setDraftContact((p) => ({ ...p, email: e.target.value }))}
                  />
                  <Input
                    label="Phone"
                    value={draftContact.phone}
                    onChange={(e) => setDraftContact((p) => ({ ...p, phone: e.target.value }))}
                  />
                  <Input
                    label="Location"
                    value={draftContact.location}
                    onChange={(e) => setDraftContact((p) => ({ ...p, location: e.target.value }))}
                  />
                </div>
              ) : (
                <div className="space-y-3 text-sm">
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {draftContact.email || 'No email'} • {draftContact.phone || 'No phone'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge variant={detail.status === 'completed' ? 'success' : 'warning'}>
                      {detail.status}
                    </StatusBadge>
                    {detail.extraction_method && (
                      <StatusBadge variant="info">{detail.extraction_method}</StatusBadge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--color-border)]">
                    <Button size="sm" variant="secondary" icon={RefreshCw} loading={busyAction} onClick={handleRunExtract}>
                      Re-run NLP
                    </Button>
                    <Link to="/matches">
                      <Button size="sm" variant="primary">Compare With Job</Button>
                    </Link>
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setConfirmDelete(true)}>
                      Delete
                    </Button>
                  </div>
                </div>
              )}
            </Card>

            <Card
              className="lg:col-span-8"
              title="Extracted Skills & Evidence"
              subtitle="spaCy PhraseMatcher results; manual edits are stored at 100% confidence."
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
              <div className="mb-4 flex flex-wrap gap-2">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'technical', label: 'Technical' },
                  { key: 'soft', label: 'Soft Skills' },
                ].map((f) => (
                  <Button
                    key={f.key}
                    size="sm"
                    variant={kindFilter === f.key ? 'primary' : 'secondary'}
                    onClick={() => setKindFilter(f.key)}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>

              {editing && (
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <Input
                      label="Add missing skill"
                      placeholder="e.g., Docker"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                    />
                  </div>
                  <select
                    aria-label="Skill type"
                    value={newSkillKind}
                    onChange={(e) => setNewSkillKind(e.target.value)}
                    className="ui-input sm:w-36"
                  >
                    <option value="technical">Technical</option>
                    <option value="soft">Soft Skill</option>
                  </select>
                  <Button variant="primary" size="sm" icon={Plus} onClick={handleAddSkill}>
                    Add Skill
                  </Button>
                </div>
              )}

              {filteredSkills.length === 0 ? (
                <EmptyState
                  title="No skills extracted yet"
                  description="Click Re-run NLP or use Edit Extracted Data to add skills manually."
                  actionLabel={detail.status === 'completed' ? 'Run NLP Extraction' : undefined}
                  onAction={detail.status === 'completed' ? handleRunExtract : undefined}
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filteredSkills.map((s) => {
                    const pct = Math.round(Number(s.confidence || 0) * 100);
                    const isManual = s.source === 'manual_edit';
                    return (
                      <div
                        key={`${s.kind}-${s.slug || s.name}`}
                        className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold">{s.name}</p>
                            <p className="text-xs text-[var(--color-text-muted)]">
                              {s.category} • {isManual ? 'manual_edit' : s.kind}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {isManual ? (
                              <StatusBadge variant="success" icon={CheckCircle2}>
                                100%
                              </StatusBadge>
                            ) : (
                              <span className="text-xs font-semibold tabular-nums">{pct}%</span>
                            )}
                            {editing && (
                              <button
                                type="button"
                                aria-label={`Remove ${s.name}`}
                                onClick={() =>
                                  s.kind === 'soft'
                                    ? setDraftSoftSkills((p) => p.filter((x) => x.slug !== s.slug))
                                    : setDraftTechSkills((p) => p.filter((x) => x.slug !== s.slug))
                                }
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--color-border)] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                        {s.evidence && (
                          <p className="mt-2 text-xs italic text-[var(--color-text-muted)]">
                            Evidence: “{s.evidence}”
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {nlp && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card title="Education">
                {(nlp.education || []).length === 0 ? (
                  <p className="text-sm text-[var(--color-text-muted)]">None detected.</p>
                ) : (
                  <ul className="space-y-2 list-none p-0 m-0 text-sm">
                    {nlp.education.map((e, i) => (
                      <li key={i}>
                        <strong>{e.degree}</strong> {e.institution ? `• ${e.institution}` : ''}{' '}
                        {e.period ? `(${e.period})` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card title="Projects & Certifications">
                <div className="space-y-3 text-sm">
                  {(nlp.projects || []).map((p, i) => (
                    <div key={`p-${i}`}>
                      <strong>{p.name}</strong>: {p.description}
                    </div>
                  ))}
                  {(nlp.certifications || []).map((c, i) => (
                    <div key={`c-${i}`}>
                      <StatusBadge variant="info">{c.name}</StatusBadge>
                    </div>
                  ))}
                  {(nlp.projects || []).length === 0 && (nlp.certifications || []).length === 0 && (
                    <p className="text-[var(--color-text-muted)]">None detected.</p>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete resume?"
        description="This permanently removes the resume record and private stored PDF."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleDelete}>
              Delete Permanently
            </Button>
          </>
        }
      >
        <p className="text-sm">{detail?.original_filename}</p>
      </Modal>
    </AppShell>
  );
}
