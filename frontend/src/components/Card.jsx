export function Card({
  title,
  subtitle,
  actions,
  badge,
  elevated = false,
  padding = 'md',
  className = '',
  children,
  ...props
}) {
  const paddingClass =
    padding === 'none'
      ? ''
      : padding === 'sm'
        ? 'p-4'
        : padding === 'lg'
          ? 'p-6 sm:p-8'
          : 'p-5 sm:p-6';

  return (
    <section
      className={[
        elevated ? 'ui-card-elevated' : 'ui-card',
        paddingClass,
        'min-w-0',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {(title || subtitle || actions || badge) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {title && (
                <h2 className="text-base font-semibold tracking-tight text-[var(--color-text)]">
                  {title}
                </h2>
              )}
              {badge}
            </div>
            {subtitle && (
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
