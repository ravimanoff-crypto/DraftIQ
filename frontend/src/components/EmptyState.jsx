import { Inbox } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description = 'No matching records are available.',
  actionLabel,
  onAction,
  className = '',
}) {
  return (
    <div
      className={[
        'flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[var(--color-border-muted)] bg-[var(--color-surface)] px-6 py-10 text-center',
        className,
      ].join(' ')}
    >
      <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-btn-glass-bg)] text-[var(--color-text)] shadow-sm">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-[var(--color-text)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--color-text-muted)]">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <Button variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
