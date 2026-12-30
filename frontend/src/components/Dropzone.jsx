import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { Button } from './Button';

/**
 * Accessible monochrome PDF drag-and-drop upload zone.
 * Avoids nested interactive elements by exposing a dedicated Browse PDF button.
 */
export function Dropzone({
  onFileSelect,
  disabled = false,
  maxSizeMb = 5,
  maxPages = 5,
  accept = '.pdf,application/pdf',
  inputLabel = 'Choose PDF resume file',
  selectedFileName,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    if (disabled || !onFileSelect) return;
    const candidate = files?.[0] || null;
    if (candidate) {
      onFileSelect(candidate);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer?.files);
      }}
      className={[
        'flex flex-col items-center justify-center rounded-[16px] border-2 border-dashed px-5 py-10 sm:px-8 sm:py-12 text-center',
        'transition-[background-color,border-color] duration-200',
        dragging
          ? 'border-[var(--color-border-strong)] bg-[var(--color-hover)]'
          : 'border-[var(--color-border-muted)] bg-[var(--color-surface-elevated)]',
        disabled ? 'opacity-60' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]">
        <Upload className="h-5 w-5" aria-hidden="true" />
      </div>

      <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text)]">
        {dragging
          ? 'Release to select your PDF'
          : selectedFileName
            ? 'Replace selected PDF'
            : 'Drop your PDF resume here'}
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-[var(--color-text-muted)]">
        PDF only • Max {maxSizeMb} MB • Max {maxPages} pages • Processed in your browser
      </p>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        aria-label={inputLabel}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          handleFiles(e.target.files);
          // Reset value so re-selecting the exact same file still fires onChange.
          e.target.value = '';
        }}
      />

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button
          variant="primary"
          size="md"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          Browse PDF
        </Button>
      </div>
    </div>
  );
}
