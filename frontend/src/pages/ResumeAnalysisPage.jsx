import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  FileText,
  Info,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  StatusBadge,
  useToast,
} from '../components';
import { SAMPLE_RESUME } from '../utils/sampleData';

function cloneSample() {
  return {
    contact: {
      name: SAMPLE_RESUME.candidateName,
      email: SAMPLE_RESUME.contactEmail,
      phone: SAMPLE_RESUME.contactPhone,
      location: SAMPLE_RESUME.contactLocation,
    },
    skills: SAMPLE_RESUME.skills.map((s) => ({ ...s })),
    education: SAMPLE_RESUME.sections.education.map((e) => ({ ...e })),
    experience: SAMPLE_RESUME.sections.experience.map((e) => ({
      ...e,
      highlights: [...e.highlights],
    })),
    projects: SAMPLE_RESUME.sections.projects.map((p) => ({ ...p })),
    certifications: SAMPLE_RESUME.sections.certifications.map((c) => ({ ...c })),
  };
}

export function ResumeAnalysisPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(cloneSample);
  const [editing, setEditing] = useState(false);
  const [skillQuery, setSkillQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [showSkeletonPreview, setShowSkeletonPreview] = useState(false);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillKind, setNewSkillKind] = useState('technical');
  const [newCertName, setNewCertName] = useState('');

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    return data.skills.filter((s) => {
      if (kindFilter !== 'all' && s.kind !== kindFilter) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.category.toLowerCase().includes(q) &&
        !(s.evidence || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data.skills, skillQuery, kindFilter]);

  const handleAddSkill = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (data.skills.some((s) => s.id === slug)) {
      showToast({
        variant: 'warning',
        title: 'Skill exists',
        message: `${trimmed} is already listed.`,
      });
      return;
    }
    setData((prev) => ({
      ...prev,
      skills: [
        {
          id: slug,
          name: trimmed,
          category: newSkillKind === 'soft' ? 'Soft Skill' : 'Custom',
          kind: newSkillKind,
          source: 'manual_edit',
          evidence: 'Edited by user',
          confidence: 1.0,
        },
        ...prev.skills,
      ],
    }));
    setNewSkillName('');
  };

  const handleRemoveSkill = (id) => {
    setData((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s.id !== id),
    }));
  };

  const handleAddCertification = () => {
    const trimmed = newCertName.trim();
    if (!trimmed) return;
    setData((prev) => ({
      ...prev,
      certifications: [
        ...prev.certifications,
        {
          name: trimmed,
          issuer: 'Manual entry',
          year: '—',
          evidence: 'Edited by user',
          confidence: 1.0,
          source: 'manual_edit',
        },
      ],
    }));
    setNewCertName('');
  };

  const handleSaveCorrections = () => {
    setEditing(false);
    showToast({
      variant: 'success',
      title: 'Corrections saved locally',
      message:
        'Local preview updated (100% manual confidence). Server persistence via PATCH /api/v1/resumes/{id}/extraction connects once backend is running.',
    });
  };

  const handleReset = () => {
    setData(cloneSample());
    setEditing(false);
    showToast({
      variant: 'info',
      title: 'Sample restored',
      message: 'All extracted sample fields were reset.',
    });
  };

  return (
    <AppShell
      title="Resume Analysis"
      subtitle="Structured extraction with evidence, confidence scores, and manual correction."
      isSample
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant={editing ? 'primary' : 'secondary'}
            size="sm"
            icon={Edit3}
            onClick={() => (editing ? handleSaveCorrections() : setEditing(true))}
          >
            {editing ? 'Save Corrections' : 'Edit Extracted Data'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowSkeletonPreview((prev) => !prev)}
          >
            {showSkeletonPreview ? 'Show Analysis' : 'Preview Loading'}
          </Button>
        </div>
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
          {editing && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 text-sm">
              <div className="flex items-start gap-2.5">
                <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Editing local sample preview. Manual additions receive{' '}
                  <strong>100% confidence (manual_edit)</strong>. Backend persistence uses{' '}
                  <code>PATCH /api/v1/resumes/{'{id}'}/extraction</code>.
                </p>
              </div>
              <Button variant="secondary" size="sm" icon={RotateCcw} onClick={handleReset}>
                Reset Sample
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card
              className="lg:col-span-4"
              title={data.contact.name}
              subtitle={data.contact.location}
              badge={<StatusBadge variant="sample">Sample</StatusBadge>}
            >
              {editing ? (
                <div className="space-y-3">
                  <Input
                    label="Full name"
                    value={data.contact.name}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        contact: { ...prev.contact, name: e.target.value },
                      }))
                    }
                  />
                  <Input
                    label="Email"
                    value={data.contact.email}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        contact: { ...prev.contact, email: e.target.value },
                      }))
                    }
                  />
                  <Input
                    label="Phone"
                    value={data.contact.phone}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        contact: { ...prev.contact, phone: e.target.value },
                      }))
                    }
                  />
                  <Input
                    label="Location"
                    value={data.contact.location}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        contact: { ...prev.contact, location: e.target.value },
                      }))
                    }
                  />
                </div>
              ) : (
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{SAMPLE_RESUME.originalFilename}</span>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {data.contact.email} • {data.contact.phone}
                  </p>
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
                      <dt className="text-[var(--color-text-muted)]">Technical</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums">
                        {data.skills.filter((s) => s.kind === 'technical').length}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--color-text-muted)]">Soft Skills</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums">
                        {data.skills.filter((s) => s.kind === 'soft').length}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--color-text-muted)]">Total Skills</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums">{data.skills.length}</dd>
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
              )}
            </Card>

            <Card
              className="lg:col-span-8"
              title="Extracted Skills & Evidence"
              subtitle="spaCy PhraseMatcher + synonym rules (e.g. JS → JavaScript). No naive substring matching."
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
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {[
                  { key: 'all', label: 'All Skills' },
                  { key: 'technical', label: 'Technical' },
                  { key: 'soft', label: 'Soft Skills' },
                ].map((f) => (
                  <Button
                    key={f.key}
                    size="sm"
                    variant={kindFilter === f.key ? 'primary' : 'secondary'}
                    aria-pressed={kindFilter === f.key}
                    onClick={() => setKindFilter(f.key)}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>

              {editing && (
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3">
                  <div className="flex-1 min-w-0">
                    <Input
                      label="Add missing skill"
                      placeholder="e.g., Docker or Leadership"
                      value={newSkillName}
                      onChange={(e) => setNewSkillName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSkill();
                        }
                      }}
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
                  title="No skills match that filter"
                  description="Try clearing your search to inspect all detected sample skills."
                  actionLabel="Clear filter"
                  onAction={() => {
                    setSkillQuery('');
                    setKindFilter('all');
                  }}
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filteredSkills.map((skill) => {
                    const pct = Math.round(skill.confidence * 100);
                    const isManual = skill.source === 'manual_edit';
                    return (
                      <div
                        key={skill.id}
                        className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-sm font-semibold">{skill.name}</span>
                            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                              {skill.category} • {isManual ? 'Manual edit' : skill.kind}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isManual ? (
                              <StatusBadge variant="success" icon={CheckCircle2}>
                                100%
                              </StatusBadge>
                            ) : (
                              <span className="text-xs font-semibold tabular-nums text-[var(--color-text-muted)]">
                                {pct}%
                              </span>
                            )}
                            {editing && (
                              <button
                                type="button"
                                aria-label={`Remove skill ${skill.name}`}
                                onClick={() => handleRemoveSkill(skill.id)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--color-border)] hover:bg-[var(--color-hover)] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="mt-2 text-xs italic text-[var(--color-text-muted)]">
                          Evidence: “{skill.evidence}”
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

          <Card
            title="How Confidence Is Calculated"
            subtitle="Deterministic additive rubric — 100% is reserved for manual user edits."
          >
            <p className="text-sm text-[var(--color-text-muted)]">
              {SAMPLE_RESUME.confidenceFormula}
            </p>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title="Experience">
              <div className="space-y-5">
                {data.experience.map((exp, idx) => (
                  <div
                    key={`${exp.title}-${idx}`}
                    className="border-b last:border-b-0 border-[var(--color-border)] pb-4 last:pb-0"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold">{exp.title}</h3>
                      <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                        {exp.period} • {Math.round((exp.confidence || 0) * 100)}%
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
                {data.education.map((edu, idx) => (
                  <div key={`${edu.degree}-${idx}`} className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold">{edu.degree}</h3>
                      <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                        {Math.round((edu.confidence || 0) * 100)}%
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {edu.institution} • {edu.period}
                    </p>
                    <p className="text-xs italic text-[var(--color-text-muted)]">
                      Evidence: “{edu.evidence}”
                    </p>
                  </div>
                ))}
              </Card>

              <Card title="Projects">
                {data.projects.map((proj, idx) => (
                  <div key={`${proj.name}-${idx}`} className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold">{proj.name}</h3>
                      <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                        {Math.round((proj.confidence || 0) * 100)}%
                      </span>
                    </div>
                    <p className="text-sm text-[var(--color-text-muted)]">{proj.detail}</p>
                  </div>
                ))}
              </Card>

              <Card title="Certifications">
                <div className="space-y-3">
                  {data.certifications.map((cert, idx) => (
                    <div key={`${cert.name}-${idx}`} className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold">{cert.name}</h3>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {cert.issuer} • {cert.year} • {Math.round((cert.confidence || 0) * 100)}%
                        </p>
                      </div>
                      {editing && (
                        <button
                          type="button"
                          aria-label={`Remove certification ${cert.name}`}
                          onClick={() =>
                            setData((prev) => ({
                              ...prev,
                              certifications: prev.certifications.filter((_, i) => i !== idx),
                            }))
                          }
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--color-border)] hover:bg-[var(--color-hover)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                  {editing && (
                    <div className="flex gap-2 pt-2">
                      <Input
                        placeholder="Add certification..."
                        aria-label="Add certification"
                        value={newCertName}
                        onChange={(e) => setNewCertName(e.target.value)}
                      />
                      <Button variant="secondary" size="sm" icon={Plus} onClick={handleAddCertification}>
                        Add
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
