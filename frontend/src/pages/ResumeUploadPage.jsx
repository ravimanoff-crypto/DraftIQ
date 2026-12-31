import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  FlaskConical,
  Pencil,
  Shield,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  Dropzone,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  StatusBadge,
  useToast,
} from '../components';
import { useAnalysis } from '../context/AnalysisContext';
import { SCORING_CATEGORIES } from '../data/scoringRubric';
import { MAX_PDF_PAGES, MAX_UPLOAD_MB, PdfExtractionError } from '../utils/pdfErrors';
import {
  extractTextFromPdf,
  formatFileSize,
  validatePdfFileMeta,
} from '../utils/pdfExtractor';
import { scoreResume } from '../utils/resumeScorer';

function formatSavedTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function ResumeUploadPage() {
  const navigate = useNavigate();
  const {
    analysis,
    versions,
    dbError,
    saveNewVersion,
    selectVersion,
    renameVersion,
    deleteVersion,
    logActivity,
  } = useAnalysis();
  const { showToast } = useToast();

  const [selectedFile, setSelectedFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [labelDraft, setLabelDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [copiedPreview, setCopiedPreview] = useState(false);

  const activeResume = useMemo(() => {
    if (analysis && !analysis.isSample) return analysis;
    return versions[0] || null;
  }, [analysis, versions]);

  const handleFileSelect = (candidate) => {
    setError(null);
    setSelectedFile(null);
    if (!candidate) return;

    const metaError = validatePdfFileMeta(candidate);
    if (metaError) {
      setError({ title: metaError.title, message: metaError.message });
      return;
    }

    setSelectedFile(candidate);
  };

  const handleAnalyze = async () => {
    if (!selectedFile || analyzing) return;
    setAnalyzing(true);
    setError(null);

    try {
      const extracted = await extractTextFromPdf(selectedFile);
      const scored = scoreResume({
        text: extracted.text,
        pageCount: extracted.pageCount,
        extractionMetrics: extracted.extractionMetrics,
      });

      const saved = await saveNewVersion({
        fileName: extracted.fileName,
        pageCount: scored.pageCount,
        wordCount: scored.wordCount,
        text: extracted.text,
        extractionMetrics: extracted.extractionMetrics,
        score: scored.score,
        maxScore: scored.maxScore,
        breakdown: scored.breakdown,
        ai: null,
      });

      logActivity('Saved resume version', `${saved.label || extracted.fileName} (${scored.score} / 100)`);
      showToast({
        variant: 'success',
        title: 'Resume scored & saved',
        message: `Calculated Resume quality score: ${scored.score} / 100.`,
      });
      setSelectedFile(null);
      navigate('/analysis');
    } catch (err) {
      if (err instanceof PdfExtractionError) {
        setError({ title: err.title, message: err.message });
      } else {
        setError({
          title: 'Could not read PDF',
          message:
            'Something went wrong while reading this PDF in your browser. Try re-exporting it as a standard text-based PDF.',
        });
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSelectVersion = async (version) => {
    await selectVersion(version.id);
    logActivity('Selected resume version', version.label || version.fileName);
  };

  const handleStartRename = (version) => {
    setEditingId(version.id);
    setLabelDraft(version.label || version.fileName);
  };

  const handleSaveRename = async (e, id) => {
    e.preventDefault();
    const cleaned = labelDraft.trim();
    if (!cleaned) return;
    const updated = await renameVersion(id, cleaned);
    setEditingId(null);
    setLabelDraft('');
    if (updated) {
      logActivity('Renamed version', updated.label);
      showToast({
        variant: 'success',
        title: 'Version renamed',
        message: `Saved label "${updated.label}".`,
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const removedLabel = deleteTarget.label || deleteTarget.fileName;
    await deleteVersion(deleteTarget.id);
    setDeleteTarget(null);
    logActivity('Deleted resume version', removedLabel);
    showToast({
      variant: 'success',
      title: 'Version deleted',
      message: `Removed "${removedLabel}" from local storage.`,
    });
  };

  const handleCopyText = async () => {
    if (!activeResume?.text) return;
    try {
      await navigator.clipboard.writeText(activeResume.text);
      setCopiedPreview(true);
      showToast({
        variant: 'success',
        title: 'Copied text',
        message: 'Extracted resume text copied to clipboard.',
      });
      window.setTimeout(() => setCopiedPreview(false), 1800);
    } catch {
      showToast({
        variant: 'error',
        title: 'Copy failed',
        message: 'Clipboard access was blocked by your browser.',
      });
    }
  };

  return (
    <AppShell
      title="My Resume"
      subtitle="Upload PDFs, preview extracted text, manage saved versions in IndexedDB, and delete anytime."
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui-tag font-mono-score">
            {versions.length} {versions.length === 1 ? 'version' : 'versions'} saved
          </span>
          <Link to="/analysis?sample=1">
            <Button variant="secondary" size="sm" icon={FlaskConical}>
              View Sample
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        {dbError && (
          <div
            role="alert"
            className="rounded-[16px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-3 text-[13px] text-[var(--color-text-muted)]"
          >
            <strong className="text-[var(--color-text)]">Storage notice: </strong>
            {dbError}
          </div>
        )}

        {/* Active version highlighted summary card (exactly one per view) */}
        <Card highlighted padding="lg">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-current/25 bg-[var(--color-highlight-pill-bg)]/15 px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-highlight-text)]">
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Stored locally in IndexedDB</span>
                </span>
                {activeResume && (
                  <span className="font-mono-score text-xs text-[var(--color-highlight-muted)]">
                    {activeResume.pageCount}p · {activeResume.wordCount} words
                  </span>
                )}
              </div>

              {activeResume ? (
                <>
                  <h2 className="truncate text-[20px] sm:text-[22px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                    {activeResume.label || activeResume.fileName}
                  </h2>
                  <p className="text-[13px] text-[var(--color-highlight-muted)]">
                    Resume quality score:{' '}
                    <span className="font-mono-score font-semibold text-[var(--color-highlight-text)]">
                      {activeResume.score} / 100
                    </span>{' '}
                    (estimate only, not a real ATS result).
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                    No resume uploaded yet
                  </h2>
                  <p className="text-[13px] text-[var(--color-highlight-muted)]">
                    Upload a text-based PDF below to compute your score and save your first local
                    version in your browser.
                  </p>
                </>
              )}
            </div>

            {activeResume ? (
              <Link to="/analysis" className="shrink-0">
                <Button variant="highlight" size="md" iconRight={ArrowRight}>
                  Open Analysis
                </Button>
              </Link>
            ) : (
              <Link to="/analysis?sample=1" className="shrink-0">
                <Button variant="highlight" size="md" icon={FlaskConical}>
                  Try Sample
                </Button>
              </Link>
            )}
          </div>
        </Card>

        {/* Upload Dropzone */}
        <Card
          title="Upload a new PDF version"
          subtitle={`PDF only · Max ${MAX_UPLOAD_MB} MB · Max ${MAX_PDF_PAGES} pages · Saved locally on this device`}
          padding="lg"
        >
          <Dropzone
            onFileSelect={handleFileSelect}
            disabled={analyzing}
            maxSizeMb={MAX_UPLOAD_MB}
            maxPages={MAX_PDF_PAGES}
            selectedFileName={selectedFile?.name}
          />
        </Card>

        {error && (
          <ErrorState
            title={error.title}
            message={error.message}
            onRetry={() => setError(null)}
            retryLabel="Dismiss"
          />
        )}

        {selectedFile && (
          <Card
            title="Selected file"
            badge={
              <StatusBadge variant="success" icon={CheckCircle2}>
                PDF ready
              </StatusBadge>
            }
            actions={
              <Button
                variant="secondary"
                size="sm"
                icon={Trash2}
                disabled={analyzing}
                onClick={() => {
                  setSelectedFile(null);
                  setError(null);
                }}
              >
                Remove
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="flex items-center gap-3 min-w-0 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
                <FileText className="h-5 w-5 shrink-0 text-[var(--color-text)]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--color-text)]">
                    {selectedFile.name}
                  </p>
                  <p className="font-mono-score text-xs text-[var(--color-text-muted)]">
                    {formatFileSize(selectedFile.size)} · Type and size validated
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Page count (max {MAX_PDF_PAGES}), PDF signature, and selectable text are checked
                  locally when you analyze.
                </p>
                <Button
                  variant="primary"
                  size="md"
                  icon={Sparkles}
                  loading={analyzing}
                  onClick={handleAnalyze}
                >
                  {analyzing ? 'Extracting & saving...' : 'Analyze Resume'}
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Saved Versions + Extracted Text Preview */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-start">
          <Card
            title="Saved versions"
            subtitle="Stored inside your browser’s IndexedDB so you can compare edits over time."
            badge={
              <span className="ui-tag font-mono-score">
                {versions.length}
              </span>
            }
          >
            {versions.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No saved versions yet"
                description="Upload a PDF resume above to create your first saved version locally."
              />
            ) : (
              <ul className="space-y-3 list-none m-0 p-0" aria-label="Saved resume versions">
                {versions.map((ver) => {
                  const isActive = activeResume?.id === ver.id;
                  const isEditing = editingId === ver.id;

                  return (
                    <li
                      key={ver.id}
                      className={[
                        'rounded-[14px] border p-3.5 space-y-2.5 transition-colors duration-150',
                        isActive
                          ? 'border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                          : 'border-[var(--color-border)] bg-[var(--color-card)]',
                      ].join(' ')}
                    >
                      {isEditing ? (
                        <form
                          onSubmit={(e) => handleSaveRename(e, ver.id)}
                          className="flex flex-col gap-2 sm:flex-row sm:items-end"
                        >
                          <Input
                            id={`rename-version-${ver.id}`}
                            label="Version label"
                            value={labelDraft}
                            onChange={(e) => setLabelDraft(e.target.value)}
                            maxLength={80}
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button type="submit" variant="primary" size="sm" icon={Check}>
                              Save
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              icon={X}
                              onClick={() => {
                                setEditingId(null);
                                setLabelDraft('');
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {isActive && (
                                <StatusBadge variant="success" icon={CheckCircle2}>
                                  Active
                                </StatusBadge>
                              )}
                              <p className="truncate text-[14px] font-semibold text-[var(--color-text)]">
                                {ver.label || ver.fileName}
                              </p>
                            </div>
                            <p className="text-[11px] text-[var(--color-text-muted)] font-mono-score">
                              {ver.pageCount}p · {ver.wordCount}w · {formatSavedTime(ver.createdAt)}
                            </p>
                          </div>

                          <span className="ui-tag font-mono-score font-semibold shrink-0">
                            {ver.score} / 100
                          </span>
                        </div>
                      )}

                      {!isEditing && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {!isActive && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleSelectVersion(ver)}
                              >
                                Set active
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={Pencil}
                              onClick={() => handleStartRename(ver)}
                              aria-label={`Rename ${ver.label || ver.fileName}`}
                            >
                              Rename
                            </Button>
                          </div>

                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Trash2}
                            onClick={() => setDeleteTarget(ver)}
                            aria-label={`Delete ${ver.label || ver.fileName}`}
                          >
                            Delete
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card
            title="Extracted text preview"
            subtitle="Read-only preview of what our scorer and optional Gemini request inspect."
            actions={
              activeResume?.text ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={copiedPreview ? Check : Copy}
                  onClick={handleCopyText}
                >
                  {copiedPreview ? 'Copied' : 'Copy text'}
                </Button>
              ) : null
            }
          >
            {!activeResume?.text ? (
              <EmptyState
                icon={FileText}
                title="Nothing to preview yet"
                description="Select a saved version or upload a new PDF to inspect the exact extracted text."
              />
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-score text-[var(--color-text-muted)]">
                  <span className="ui-tag">{activeResume.fileName}</span>
                  <span className="ui-tag">{activeResume.pageCount} page(s)</span>
                  <span className="ui-tag">{activeResume.wordCount} words</span>
                  {activeResume.extractionMetrics && (
                    <span className="ui-tag">
                      {activeResume.extractionMetrics.replacementCharCount || 0} encoding artifacts
                    </span>
                  )}
                </div>

                <pre
                  tabIndex={0}
                  aria-label="Extracted resume text preview"
                  className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 font-mono text-[12px] leading-relaxed text-[var(--color-text)]"
                >
                  {activeResume.text}
                </pre>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    API keys are never saved alongside resume versions.
                  </p>
                  <Link to="/analysis">
                    <Button variant="primary" size="sm" iconRight={ArrowRight}>
                      Inspect score breakdown
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Fixed rubric reference */}
        <Card
          title="How the Resume quality score works"
          subtitle="Fixed deterministic rules in JavaScript — the same PDF always produces the exact same score."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SCORING_CATEGORIES.map((cat) => (
              <div
                key={cat.id}
                className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">{cat.label}</h3>
                  <span className="font-mono-score shrink-0 text-xs font-semibold text-[var(--color-text)]">
                    {cat.max} pts
                  </span>
                </div>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  {cat.description}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-[var(--color-text-muted)]">
            Estimate only — not a real ATS result or a hiring prediction.
          </p>
        </Card>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="max-w-md"
        title="Delete saved version?"
        description="This permanently removes the version and its extracted text from IndexedDB on this browser."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" icon={Trash2} onClick={handleConfirmDelete}>
              Confirm delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--color-text-muted)]">
          Version:{' '}
          <strong className="text-[var(--color-text)]">
            {deleteTarget?.label || deleteTarget?.fileName}
          </strong>
        </p>
      </Modal>
    </AppShell>
  );
}
