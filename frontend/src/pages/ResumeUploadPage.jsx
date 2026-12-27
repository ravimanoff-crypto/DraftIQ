import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, FileText, Upload } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button, Card, ErrorState, StatusBadge, useToast } from '../components';
import { resumesApi } from '../api/services';
import { normalizeApiError } from '../api/client';

const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export function ResumeUploadPage() {
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const pickFile = (candidate) => {
    setError(null);
    setFile(null);
    if (!candidate) return;

    const isPdf =
      candidate.type === 'application/pdf' || candidate.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError({ message: 'Only PDF files (.pdf) are supported.' });
      return;
    }
    if (candidate.size === 0) {
      setError({ message: 'The selected file is empty (0 bytes).' });
      return;
    }
    if (candidate.size > MAX_SIZE_BYTES) {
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
          // User can trigger extraction again on analysis screen.
        }
        showToast({
          variant: 'success',
          title: 'Resume uploaded & analyzed',
          message: `${uploaded.original_filename} is ready for review.`,
        });
      } else if (uploaded.status === 'needs_ocr') {
        showToast({
          variant: 'warning',
          title: 'OCR required',
          message: uploaded.error_message || 'Install Tesseract OCR to process scanned PDFs.',
        });
      } else {
        showToast({
          variant: 'error',
          title: 'Extraction issue',
          message: uploaded.error_message || 'Could not extract text from this PDF.',
        });
      }
      navigate(`/resumes/analysis?id=${uploaded.id}`);
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppShell
      title="Resume Upload"
      subtitle="Upload a PDF resume for validation, PyMuPDF/OCR extraction, and NLP parsing."
    >
      <div className="mx-auto max-w-3xl space-y-6">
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
              pickFile(e.dataTransfer.files?.[0]);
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
              PDF only • Max 5 MB • Real signature &amp; page limits enforced server-side
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              aria-label="Choose PDF resume file"
              className="sr-only"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button variant="secondary" onClick={() => inputRef.current?.click()} disabled={uploading}>
                Browse PDF
              </Button>
              <Button
                variant="primary"
                onClick={handleUpload}
                disabled={!file}
                loading={uploading}
              >
                Upload &amp; Analyze
              </Button>
            </div>
          </div>
        </Card>

        {error && (
          <ErrorState
            title="Upload failed"
            message={error.message}
            requestId={error.request_id}
            onRetry={file ? handleUpload : () => inputRef.current?.click()}
            retryLabel={file ? 'Retry upload' : 'Choose another file'}
          />
        )}

        {file && (
          <Card
            title="Selected file"
            badge={<StatusBadge variant="success" icon={CheckCircle2}>Valid PDF</StatusBadge>}
          >
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{file.name}</p>
                <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
                  {Math.max(1, Math.round(file.size / 1024))} KB
                </p>
              </div>
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
