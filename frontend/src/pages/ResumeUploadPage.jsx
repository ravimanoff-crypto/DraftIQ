import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  FlaskConical,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  Dropzone,
  ErrorState,
  StatusBadge,
  useToast,
} from '../components';
import { useAnalysis } from '../context/AnalysisContext';
import {
  MAX_PDF_PAGES,
  MAX_UPLOAD_MB,
  SCORING_CATEGORIES,
} from '../data/sampleAnalysis';
import { PdfExtractionError } from '../utils/pdfErrors';
import {
  extractTextFromPdf,
  formatFileSize,
  validatePdfFileMeta,
} from '../utils/pdfExtractor';
import { scoreResume } from '../utils/resumeScorer';

export function ResumeUploadPage() {
  const navigate = useNavigate();
  const { setAnalysis } = useAnalysis();
  const { showToast } = useToast();

  const [selectedFile, setSelectedFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);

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

      setAnalysis({
        isSample: false,
        fileName: extracted.fileName,
        pageCount: scored.pageCount,
        wordCount: scored.wordCount,
        text: extracted.text,
        score: scored.score,
        maxScore: scored.maxScore,
        breakdown: scored.breakdown,
        ai: null,
      });

      showToast({
        variant: 'success',
        title: 'Resume scored',
        message: `Calculated Resume quality score: ${scored.score} / 100.`,
      });
      navigate('/results');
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

  return (
    <AppShell
      title="Resume Analyzer"
      subtitle="Score out of 100, clear summary, and practical tips — all from your browser."
      actions={
        <Link to="/results?sample=1">
          <Button variant="secondary" size="sm" icon={FlaskConical}>
            View Sample Results
          </Button>
        </Link>
      }
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge variant="info" icon={Shield}>
              No account or backend
            </StatusBadge>
            <StatusBadge variant="success" icon={CheckCircle2}>
              Local PDF scoring active
            </StatusBadge>
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight text-[var(--color-text)]">
            Upload your PDF resume for clear, explainable feedback.
          </h2>
          <p className="max-w-2xl text-sm sm:text-base text-[var(--color-text-muted)] leading-relaxed">
            Get a deterministic <strong className="text-[var(--color-text)]">Resume quality score</strong>{' '}
            out of 100 with extracted evidence — calculated right in your browser, plus optional
            Gemini summary and tips using your own API key.
          </p>
        </section>

        <Card padding="lg">
          <Dropzone
            onFileSelect={handleFileSelect}
            disabled={analyzing}
            maxSizeMb={MAX_UPLOAD_MB}
            maxPages={MAX_PDF_PAGES}
            selectedFileName={selectedFile?.name}
          />

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link to="/results?sample=1">
              <Button variant="secondary" size="sm" icon={FlaskConical} iconRight={ArrowRight}>
                Preview Sample Results
              </Button>
            </Link>
            <Link to="/settings">
              <Button variant="ghost" size="sm">
                Configure API key in Settings
              </Button>
            </Link>
          </div>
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
              <div className="flex items-center gap-3 min-w-0 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-3">
                <FileText className="h-5 w-5 shrink-0 text-[var(--color-text)]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--color-text)]">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
                    {formatFileSize(selectedFile.size)} • Type and size validated
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Page count (max {MAX_PDF_PAGES}), PDF structure, and selectable text are checked
                  locally when you analyze.
                </p>
                <Button
                  variant="primary"
                  size="md"
                  icon={Sparkles}
                  loading={analyzing}
                  onClick={handleAnalyze}
                >
                  {analyzing ? 'Extracting & scoring...' : 'Analyze Resume'}
                </Button>
              </div>
            </div>
          </Card>
        )}

        <Card
          title="How the Resume quality score works"
          subtitle="Fixed deterministic rules in JavaScript — the same PDF always produces the exact same score."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SCORING_CATEGORIES.map((cat) => (
              <div
                key={cat.id}
                className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">{cat.label}</h3>
                  <span className="shrink-0 text-xs font-semibold text-[var(--color-text)] tabular-nums">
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

        <Card
          title="Privacy note"
          badge={<StatusBadge variant="info" icon={Shield}>Local scoring</StatusBadge>}
        >
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
            PDF text extraction and the 100-point score run completely inside your browser — your
            resume stays in memory and is never uploaded to any backend. If you request AI summary
            and tips, only extracted resume text is sent directly to Google&rsquo;s Gemini API
            using your own key, after your explicit consent before the first analysis.
          </p>
        </Card>
      </div>
    </AppShell>
  );
}
