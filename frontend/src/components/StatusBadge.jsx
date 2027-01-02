import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  Info,
  XCircle,
} from 'lucide-react';

// Monochrome glass status badge: ALWAYS pairs icon + text label + border style/weight.
const VARIANTS = {
  sample: {
    icon: FlaskConical,
    classes: 'border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-text)]',
  },
  success: {
    icon: CheckCircle2,
    classes: 'border border-solid border-[var(--glass-border)] bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)]',
  },
  warning: {
    icon: AlertTriangle,
    classes: 'border border-dashed border-[var(--color-border-strong)] bg-[var(--glass-btn-glass-bg)] text-[var(--color-text)]',
  },
  error: {
    icon: XCircle,
    classes: 'border-2 border-solid border-[var(--color-error-border)] bg-[var(--color-error)] text-[var(--color-error-text)] font-semibold',
  },
  pending: {
    icon: Clock,
    classes: 'border border-dotted border-[var(--color-border-strong)] bg-[var(--glass-btn-glass-bg)] text-[var(--color-text)]',
  },
  info: {
    icon: Info,
    classes: 'ui-badge-info border border-solid border-[var(--color-border-muted)] bg-[var(--color-badge-bg)] text-[var(--color-badge-text)]',
  },
};

export function StatusBadge({ variant = 'info', icon: CustomIcon, children, className = '' }) {
  const cfg = VARIANTS[variant] || VARIANTS.info;
  const Icon = CustomIcon || cfg.icon;

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        cfg.classes,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}
