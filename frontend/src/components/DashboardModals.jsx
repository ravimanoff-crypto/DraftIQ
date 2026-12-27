import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  CheckCircle2,
  FileText,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { Button, ErrorState, Modal, StatusBadge } from './index';
import { resumesApi } from '../api/services';
import { normalizeApiError } from '../api/client';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function JobDetailsDrawer({
  job,
  analysis,
  runningMatch,
  canRunMatch,
  onClose,
  onRunMatch,
}) {
  useEffect(() => {
    if (!job) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [job, onClose]);

  if (!job) return null;

  const parsed = job.parsed_json || {};
  const requiredSkills = parsed.mandatory_skills || [];
  const preferredSkills = parsed.preferred_skills || [];
  const match = analysis?.explanation_json?.match || null;
  const explanation = analysis?.explanation_json?.explanation || null;
  const techEv = match?.components?.technical_skills?.evidence || {};
  const exactMatches = techEv.exact_matches || [];
  const missingSkills = techEv.missing_skills || [];
  const initial = (job.company || job.title || 'J')[0].toUpperCase();

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[var(--color-backdrop)]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-job-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col gap-6 overflow-y-auto bg-[var(--color-surface-elevated)] p-6 sm:p-8 text-[var(--color-text)] shadow-2xl border-l border-[var(--color-border)] ui-modal-enter"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-base font-semibold">
              {initial}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-medium text-[var(--color-text-muted)]">
                  {job.company || 'Unspecified company'}
                </span>
                <BadgeCheck className="h-4 w-4 shrink-0 text-[var(--color-text)]" aria-hidden="true" />
                {job.is_sample && <StatusBadge variant="sample">Sample</StatusBadge>}
              </div>
              <h2 id="detail-job-title" className="text-xl font-semibold tracking-tight">
                {job.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close job details"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              AI Resume Compatibility
            </span>
            {analysis ? (
              <span className="rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] px-3 py-1 text-xs font-semibold tabular-nums">
                {Math.round(Number(analysis.overall_score || 0))}% Match
              </span>
            ) : (
              <span className="rounded-full border border-[var(--color-border-muted)] px-3 py-1 text-xs font-medium text-[var(--color-text-muted)]">
                Not matched yet
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
            {explanation?.summary ||
              'Run a match against your latest uploaded PDF resume to see exact matches, related partial credit, missing skills, and data coverage.'}
          </p>
          {analysis && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <span className="mb-1.5 block text-xs font-medium">Matched Skills</span>
                <div className="flex flex-wrap gap-1.5">
                  {exactMatches.length === 0 ? (
                    <span className="text-xs text-[var(--color-text-muted)]">None</span>
                  ) : (
                    exactMatches.slice(0, 6).map((s) => (
                      <span
                        key={s.slug || s.skill}
                        className="rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] px-2.5 py-0.5 text-xs"
                      >
                        {s.skill}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-medium">Missing Skills</span>
                <div className="flex flex-wrap gap-1.5">
                  {missingSkills.length === 0 ? (
                    <span className="text-xs text-[var(--color-text-muted)]">None</span>
                  ) : (
                    missingSkills.slice(0, 6).map((s) => (
                      <span
                        key={s.slug || s.skill}
                        className="rounded-full border border-dashed border-[var(--color-border-muted)] bg-[var(--color-surface-elevated)] px-2.5 py-0.5 text-xs text-[var(--color-text-muted)]"
                      >
                        {s.skill}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-[12px] border border-[var(--color-border)] p-3">
            <span className="block text-[var(--color-text-muted)]">Location / Mode</span>
            <span className="mt-0.5 block text-sm font-semibold">{job.location || 'Unspecified'}</span>
          </div>
          <div className="rounded-[12px] border border-[var(--color-border)] p-3">
            <span className="block text-[var(--color-text-muted)]">Experience Level</span>
            <span className="mt-0.5 block text-sm font-semibold capitalize">
              {job.experience_level || 'Not specified'}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Role Overview</h3>
          <p className="text-xs leading-relaxed text-[var(--color-text-muted)] whitespace-pre-line">
            {job.raw_description}
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <h4 className="mb-1.5 text-xs font-semibold">Required Skills</h4>
            <div className="flex flex-wrap gap-1.5">
              {requiredSkills.length === 0 ? (
                <span className="text-xs text-[var(--color-text-muted)]">None extracted.</span>
              ) : (
                requiredSkills.map((s) => (
                  <span
                    key={s.slug || s.name}
                    className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-medium"
                  >
                    {s.name}
                  </span>
                ))
              )}
            </div>
          </div>
          <div>
            <h4 className="mb-1.5 text-xs font-semibold">Preferred Skills</h4>
            <div className="flex flex-wrap gap-1.5">
              {preferredSkills.length === 0 ? (
                <span className="text-xs text-[var(--color-text-muted)]">None extracted.</span>
              ) : (
                preferredSkills.map((s) => (
                  <span
                    key={s.slug || s.name}
                    className="rounded-full border border-dashed border-[var(--color-border-muted)] px-3 py-1 text-xs text-[var(--color-text-muted)]"
                  >
                    {s.name}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-[var(--color-border)] pt-4">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {analysis ? (
            <Link to={`/matches?id=${analysis.id}`} className="flex-1">
              <Button variant="primary" fullWidth>
                Open Full Report
              </Button>
            </Link>
          ) : (
            <Button
              variant="primary"
              className="flex-1"
              loading={runningMatch}
              disabled={!canRunMatch}
              onClick={() => onRunMatch(job.id)}
            >
              {canRunMatch ? 'Run Match Now' : 'Upload Resume to Match'}
            </Button>
          )}
        </div>
      </aside>
    </div>
  );
}

export function UploadResumeModal({ open, onClose, onUploaded }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const pickFile = (candidate) => {
    setError(null);
    setFile(null);
    if (!candidate) return;
    const isPdf = candidate.type === 'application/pdf' || candidate.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError({ message: 'Only PDF files (.pdf) are supported.' });
      return;
    }
    if (candidate.size === 0) {
      setError({ message: 'The selected file is empty (0 bytes).' });
      return;
    }
    if (candidate.size > MAX_UPLOAD_BYTES) {
      setError({ message: 'File exceeds the 5 MB upload limit.' });
      return;
    }
    setFile(candidate);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await resumesApi.upload(file);
      if (uploaded.status === 'completed') {
        try {
          await resumesApi.extractNlp(uploaded.id);
        } catch {
          // User can retry extraction on AI CV Analysis.
        }
      }
      setFile(null);
      onUploaded(uploaded);
      onClose();
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-lg"
      title="Upload your resume"
      description="Upload a PDF resume so DraftIQ can extract skills and surface explainable matches."
      footer={
        <>
          <Link to="/resumes/upload" onClick={onClose}>
            <Button variant="secondary">Full Upload Page</Button>
          </Link>
          <Button variant="primary" loading={uploading} disabled={!file} onClick={handleUpload}>
            Analyze &amp; Match
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorState title="Upload failed" message={error.message} requestId={error.request_id} />}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pickFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-dashed border-[var(--color-border-muted)] bg-[var(--color-surface)] p-8 text-center transition-colors hover:border-[var(--color-border-strong)]"
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            aria-label="Choose PDF resume in modal"
            className="sr-only"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] shadow-sm">
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="text-sm font-medium">
            {file ? `Selected: ${file.name}` : 'Drag your PDF resume here or click to upload'}
          </span>
          <span className="text-xs text-[var(--color-text-muted)]">
            Acceptable file type: PDF (5 MB max, 15 pages max)
          </span>
        </div>

        {file && (
          <div className="flex items-center gap-2 text-xs">
            <StatusBadge variant="success" icon={CheckCircle2}>Valid PDF</StatusBadge>
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="truncate font-medium">{file.name}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function MockInterviewModal({ open, onClose, latestAnalysis }) {
  const missing =
    latestAnalysis?.explanation_json?.match?.components?.technical_skills?.evidence?.missing_skills || [];
  const prompts =
    missing.length > 0
      ? missing.slice(0, 5).map((m) => ({
          topic: m.skill,
          tier: m.requirement_type,
          question: `Walk through how you would learn and apply ${m.skill} in a production backend/frontend project. What trade-offs or testing approach would you prioritize?`,
        }))
      : [
          {
            topic: 'System Design',
            tier: 'core',
            question: 'Explain how you separate routing, business logic, database models, and AI/NLP modules in a web API.',
          },
          {
            topic: 'Security & Privacy',
            tier: 'core',
            question: 'How would you protect uploaded PDF files and refresh tokens across separate frontend/backend domains?',
          },
        ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-xl"
      title="Mock Interview Prep"
      description="Rule-based practice prompts derived from your latest real match gaps (no external LLM used)."
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-3">
        {prompts.map((p) => (
          <div
            key={p.topic}
            className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{p.topic}</span>
              <StatusBadge variant={p.tier === 'mandatory' ? 'error' : 'info'}>
                {p.tier}
              </StatusBadge>
            </div>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">{p.question}</p>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function AboutModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-lg"
      title="About DraftIQ"
      description="Explainable, monochrome resume-to-job intelligence with privacy-first defaults."
      footer={
        <Button variant="primary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-3 text-xs leading-relaxed text-[var(--color-text-muted)]">
        <p>
          <strong className="text-[var(--color-text)]">Hybrid Scoring:</strong> Technical Skills 50%
          (mandatory 80%, preferred 20%), Semantic Similarity 20% (TF-IDF 30% + MiniLM embeddings 70%),
          Experience 15%, Education 10%, and Project Relevance 5%. Missing components are excluded and
          rescaled transparently.
        </p>
        <p>
          <strong className="text-[var(--color-text)]">Fairness Rule:</strong> Semantic similarity never
          counts as proof of a skill. Related skills earn partial credit separately from exact matches.
        </p>
        <p>
          <strong className="text-[var(--color-text)]">Privacy:</strong> Access JWTs stay strictly in JS
          memory, refresh tokens are SHA-256 hashed in HttpOnly cookies, and account deletion removes
          both database rows and stored PDF files.
        </p>
      </div>
    </Modal>
  );
}
