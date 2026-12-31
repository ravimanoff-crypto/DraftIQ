import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary: [
    'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] border border-transparent shadow-sm',
    'hover:bg-[var(--color-inverse-hover)] active:bg-[var(--color-inverse-active)] active:scale-[0.98]',
  ].join(' '),
  secondary: [
    'bg-[var(--color-card)] text-[var(--color-text)] border border-[var(--color-border)] shadow-sm',
    'hover:bg-[var(--color-hover)] hover:border-[var(--color-border-muted)] active:bg-[var(--color-active)] active:scale-[0.98]',
  ].join(' '),
  ghost: [
    'bg-transparent text-[var(--color-text)] border border-transparent',
    'hover:bg-[var(--color-hover)] active:bg-[var(--color-active)] active:scale-[0.98]',
  ].join(' '),
  highlight: [
    'bg-[var(--color-highlight-pill-bg)] text-[var(--color-highlight-pill-text)] border border-transparent',
    'hover:bg-[var(--color-highlight-pill-hover)] active:scale-[0.98]',
  ].join(' '),
};

const SIZE_CLASSES = {
  sm: 'h-9 px-3.5 text-[12px] sm:text-[13px] gap-1.5',
  md: 'h-10 px-5 text-[13px] gap-2',
  lg: 'h-11 px-6 text-sm gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  icon: Icon,
  iconRight: IconRight,
  fullWidth = false,
  className = '',
  children,
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        'inline-flex items-center justify-center whitespace-nowrap rounded-full font-medium cursor-pointer select-none',
        'transition-[background-color,border-color,color,transform,opacity,box-shadow] duration-200',
        'disabled:cursor-not-allowed disabled:opacity-70 disabled:active:scale-100',
        'disabled:bg-[var(--color-disabled-bg)] disabled:text-[var(--color-disabled-text)] disabled:border-[var(--color-disabled-border)]',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 ui-spinner" aria-hidden="true" />
      ) : Icon ? (
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : null}
      <span>{children}</span>
      {!loading && IconRight ? (
        <IconRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : null}
    </button>
  );
}
