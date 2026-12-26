import { RotateCcw, XCircle } from 'lucide-react';
import { Button } from './Button';
import { StatusBadge } from './StatusBadge';

export function ErrorState({
  title = 'Something went wrong',
  message = 'Unable to load this section right now.',
  requestId,
  retryLabel = 'Try again',
  onRetry,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={[
        'rounded-[16px] border-2 border-solid border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] p-6',
        className,
      ].join(' ')}
    >
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2 min-w-0">
          <StatusBadge variant="error" icon={XCircle}>
            Error
          </StatusBadge>
          <h3 className="text-base font-semibold text-[var(--color-text)]">{title}</h3>
          <p className="text-sm text-[var(--color-text-muted)]">{message}</p>
          {requestId && (
            <p className="text-xs font-mono text-[var(--color-text-muted)]">
              Reference ID: {requestId}
            </p>
          )}
        </div>
        {onRetry && (
          <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
