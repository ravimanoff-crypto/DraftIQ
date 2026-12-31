import { useState } from 'react';
import { AlertCircle, AlertTriangle, Check, Copy, Info } from 'lucide-react';
import { Button } from './Button';
import { StatusBadge } from './StatusBadge';

const PRIORITY_META = {
  high: {
    label: 'High priority',
    variant: 'error',
    icon: AlertCircle,
    border: 'border-2 border-solid border-[var(--color-border-strong)]',
  },
  medium: {
    label: 'Medium priority',
    variant: 'warning',
    icon: AlertTriangle,
    border: 'border border-dashed border-[var(--color-border-strong)]',
  },
  low: {
    label: 'Low priority',
    variant: 'info',
    icon: Info,
    border: 'border border-solid border-[var(--color-border-muted)]',
  },
};

/**
 * Renders bracketed placeholders such as [X%] or [N] as styled monochrome spans
 * without raw HTML injection.
 */
function renderWithPlaceholders(text) {
  const parts = String(text || '').split(/(\[[^\]]+\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith('[') && part.endsWith(']') && part.length > 2) {
      return (
        <span key={idx} className="ui-placeholder" title="Replace with your real detail">
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function TipCard({ tip }) {
  const [copied, setCopied] = useState(false);
  const priorityKey = String(tip?.priority || 'medium').toLowerCase();
  const meta = PRIORITY_META[priorityKey] || PRIORITY_META.medium;

  const handleCopyRewrite = async () => {
    if (!tip?.example_rewrite) return;
    try {
      await navigator.clipboard.writeText(tip.example_rewrite);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  return (
    <article
      className={[
        'rounded-[16px] bg-[var(--color-surface)] p-4 sm:p-5 space-y-3',
        meta.border,
      ].join(' ')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge variant={meta.variant} icon={meta.icon}>
            {meta.label}
          </StatusBadge>
          {tip?.section && (
            <span className="ui-tag">{tip.section}</span>
          )}
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <p className="text-[var(--color-text)]">
          <span className="font-semibold">Problem: </span>
          <span className="text-[var(--color-text-muted)]">{tip?.problem}</span>
        </p>
        <p className="text-[var(--color-text)]">
          <span className="font-semibold">Suggestion: </span>
          <span className="text-[var(--color-text-muted)]">{tip?.suggestion}</span>
        </p>
      </div>

      {tip?.example_rewrite && (
        <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              Example rewrite (replace bracketed placeholders)
            </p>
            <Button
              variant="ghost"
              size="sm"
              icon={copied ? Check : Copy}
              onClick={handleCopyRewrite}
              aria-label={`Copy rewrite for ${tip.section || 'tip'}`}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <p className="text-sm leading-relaxed text-[var(--color-text)] break-words">
            {renderWithPlaceholders(tip.example_rewrite)}
          </p>
        </div>
      )}
    </article>
  );
}
