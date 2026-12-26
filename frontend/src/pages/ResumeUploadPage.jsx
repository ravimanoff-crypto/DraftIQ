import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, Info, Upload } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button, Card, ErrorState, StatusBadge, useToast } from '../components';

const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export function ResumeUploadPage() {
  const inputRef = useRef(null);
  const { showToast } = useToast();
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [validationError, setValidationError] = useState('');

  const handleFile = (file) => {
    setValidationError('');
    setSelectedFile(null);

    if (!file) return;

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setValidationError('Only PDF files (.pdf) are supported.');
      showToast({
        variant: 'error',
        title: 'Invalid file type',
        message: 'Select a PDF document to continue.',
      });
      return;
    }

    if (file.size === 0) {
      setValidationError('The selected file is empty (0 bytes).');
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setValidationError('File exceeds the 5 MB upload limit.');
      return;
    }

    setSelectedFile({
      name: file.name,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
    });
    showToast({
      variant: 'success',
      title: 'Client validation passed',
      message: `${file.name} passed local checks. Backend upload arrives in Phase 4.`,
    });
  };

  return (
    <AppShell
      title="Resume Upload"
      subtitle="Validate a PDF resume locally. Server upload and OCR connect in Phase 4."
      isSample
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-start gap-2.5 rounded-[16px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 text-sm">
          <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[var(--color-text)]">
            File validation (extension, MIME, size limit) runs directly in your browser.
            Uploading and PyMuPDF/Tesseract OCR parsing are disabled until the backend
            pipeline is built in Phase 4.
          </p>
        </div>

        <Card padding="lg">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={[
              'flex flex-col items-center justify-center rounded-[16px] border-2 border-dashed px-6 py-12 text-center transition-colors duration-200',
              dragging
                ? 'border-[var(--color-border-strong)] bg-[var(--color-hover)]'
                : 'border-[var(--color-border-muted)] bg-[var(--color-surface-elevated)]',
            ].join(' ')}
          >
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold">Drop a PDF resume here</h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Maximum size 5 MB • PDF only • Scanned PDFs will use OCR in Phase 4
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              aria-label="Choose PDF resume file"
              className="sr-only"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button variant="secondary" onClick={() => inputRef.current?.click()}>
                Browse PDF
              </Button>
              <Button variant="primary" disabled>
                Upload &amp; Analyze (Requires Backend)
              </Button>
            </div>
          </div>
        </Card>

        {validationError && (
          <ErrorState
            title="File rejected"
            message={validationError}
            retryLabel="Choose another file"
            onRetry={() => {
              setValidationError('');
              inputRef.current?.click();
            }}
          />
        )}

        {selectedFile && (
          <Card
            title="Ready for upload (preview)"
            badge={<StatusBadge variant="success" icon={CheckCircle2}>Valid PDF</StatusBadge>}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{selectedFile.name}</p>
                  <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
                    {selectedFile.sizeKb} KB • Checked client-side only (not transmitted)
                  </p>
                </div>
              </div>
              <Link to="/resumes/analysis">
                <Button variant="secondary" size="sm">
                  View Sample Analysis
                </Button>
              </Link>
            </div>
          </Card>
        )}

        <Card
          title="Planned Extraction Pipeline"
          subtitle="What happens after you upload once Phase 4 is connected."
        >
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3 list-none p-0 m-0 text-sm">
            {[
              { step: '1. Validate', detail: 'Verify %PDF- magic bytes, size limit, and private UUID storage.' },
              { step: '2. Extract', detail: 'Read native text with PyMuPDF; run Tesseract OCR if scanned.' },
              { step: '3. Structure', detail: 'Parse sections and skills with spaCy + editable taxonomy.' },
            ].map((item) => (
              <li
                key={item.step}
                className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4"
              >
                <p className="font-semibold">{item.step}</p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">{item.detail}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </AppShell>
  );
}
