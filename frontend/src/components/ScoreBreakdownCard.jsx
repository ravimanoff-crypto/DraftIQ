import { useId, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  XCircle,
} from 'lucide-react';
import { Button } from './Button';
import { Card } from './Card';
import { StatusBadge } from './StatusBadge';

const STATUS_META = {
  strong: { variant: 'success', icon: CheckCircle2, label: 'Strong' },
  needs_work: { variant: 'warning', icon: AlertTriangle, label: 'Needs work' },
  missing: { variant: 'error', icon: XCircle, label: 'Missing' },
};

function CategoryRow({ item }) {
  const [expanded, setExpanded] = useState(false);
  const evidenceId = useId();
  const meta = STATUS_META[item.status] || STATUS_META.needs_work;
  const pct = item.max > 0 ? Math.max(0, Math.min(100, Math.round((item.earned / item.max) * 100))) : 0;
  const hasEvidence = Array.isArray(item.evidence) && item.evidence.length > 0;

  return (
    <div className="py-4 first:pt-0 last:pb-0 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h3 className="text-sm sm:text-[0.95rem] font-semibold text-[var(--color-text)]">
            {item.label}
          </h3>
          <StatusBadge variant={meta.variant} icon={meta.icon}>
            {meta.label}
          </StatusBadge>
        </div>

        <div className="shrink-0 text-right">
          <span className="font-mono-score text-base font-semibold text-[var(--color-text)]">
            {item.earned}
          </span>
          <span className="font-mono-score text-sm text-[var(--color-text-muted)]">
            {' '}/ {item.max} pts
          </span>
        </div>
      </div>

      {/* Monochrome progress bar with accessible meter semantics */}
      <div
        role="progressbar"
        aria-label={`${item.label}: ${item.earned} out of ${item.max} points`}
        aria-valuenow={item.earned}
        aria-valuemin={0}
        aria-valuemax={item.max}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--chart-track)] border border-[var(--color-border)]"
      >
        <div
          className="h-full rounded-full bg-[var(--chart-stroke-primary)] transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{item.reason}</p>

      {hasEvidence && (
        <div>
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            aria-controls={evidenceId}
            iconRight={expanded ? ChevronUp : ChevronDown}
            className="-ml-3"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? 'Hide evidence' : `Show evidence (${item.evidence.length})`}
          </Button>

          {expanded && (
            <ul
              id={evidenceId}
              className="mt-2 space-y-1.5 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-3 text-xs text-[var(--color-text)] list-disc list-inside"
            >
              {item.evidence.map((entry, idx) => (
                <li key={idx} className="leading-relaxed break-words">
                  {entry}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function ScoreBreakdownCard({
  breakdown = [],
  isSample = false,
  className = '',
}) {
  return (
    <Card
      title="Score breakdown"
      subtitle="Points earned, reason, and extracted evidence for each fixed category."
      badge={isSample ? <StatusBadge variant="sample">Sample</StatusBadge> : null}
      className={className}
    >
      <div className="divide-y divide-[var(--color-border)]">
        {breakdown.map((item) => (
          <CategoryRow key={item.id} item={item} />
        ))}
      </div>
    </Card>
  );
}
