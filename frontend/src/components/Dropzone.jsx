import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { Button } from './Button';

/**
 * Accessible monochrome PDF drag-and-drop upload zone.
 * Supports default spacious layout and a compact variant for the 260px side column.
 */
export function Dropzone({
  onFileSelect,
  disabled = false,
  maxSizeMb = 5,
  maxPages = 5,
  accept = '.pdf,application/pdf',
  inputLabel = 'Choose PDF resume file',
  selectedFileName,
  compact = false,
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
        'flex flex-col items-center justify-center rounded-[14px] border border-dashed text-center',
        'transition-[background-color,border-color] duration-200',
        compact ? 'px-3.5 py-5' : 'px-5 py-10 sm:px-8 sm:py-12 rounded-[16px] border-2',
        dragging
          ? 'border-[var(--color-border-strong)] bg-[var(--color-hover)]'
          : 'border-[var(--color-border-muted)] bg-[var(--color-surface)]',
        disabled ? 'opacity-60' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className={[
          'inline-flex items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-btn-glass-bg)] text-[var(--color-text)] shadow-sm',
          compact ? 'mb-2.5 h-9 w-9' : 'mb-4 h-12 w-12',
        ].join(' ')}
      >
        <Upload className={compact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
      </div>

      <h3
        className={[
          'font-semibold text-[var(--color-text)]',
          compact ? 'text-[13px]' : 'text-base sm:text-lg',
        ].join(' ')}
      >
        {dragging
          ? 'Release to select PDF'
          : selectedFileName
            ? 'Replace selected PDF'
            : compact
              ? 'Drop your PDF here'
              : 'Drop your PDF resume here'}
      </h3>

      <p
        className={[
          'mt-1 text-[var(--color-text-muted)]',
          compact ? 'text-[11px] leading-relaxed' : 'max-w-md text-[13px]',
        ].join(' ')}
      >
        {compact
          ? `PDF only · Max ${maxSizeMb} MB · ${maxPages} pages`
          : `PDF only · Max ${maxSizeMb} MB · Max ${maxPages} pages · Processed in your browser`}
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

      <div className={compact ? 'mt-3.5' : 'mt-6'}>
        <Button
          variant="primary"
          size={compact ? 'sm' : 'md'}
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          Browse PDF
        </Button>
      </div>
    </div>
  );
}
