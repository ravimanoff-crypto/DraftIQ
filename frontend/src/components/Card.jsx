export function Card({
  title,
  subtitle,
  actions,
  badge,
  elevated = false,
  highlighted = false,
  interactive = false,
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
          ? 'p-5 sm:p-6'
          : 'p-5';

  const surfaceClass = highlighted
    ? 'ui-card-highlight'
    : elevated
      ? 'ui-card-elevated'
      : 'ui-card';

  return (
    <section
      className={[
        surfaceClass,
        interactive && !highlighted ? 'ui-card-interactive' : '',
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
                <h2
                  className={[
                    'text-[18px] font-semibold tracking-tight leading-snug',
                    highlighted ? 'text-[var(--color-highlight-text)]' : 'text-[var(--color-text)]',
                  ].join(' ')}
                >
                  {title}
                </h2>
              )}
              {badge}
            </div>
            {subtitle && (
              <p
                className={[
                  'mt-1 text-[13px] leading-relaxed',
                  highlighted
                    ? 'text-[var(--color-highlight-muted)]'
                    : 'text-[var(--color-text-muted)]',
                ].join(' ')}
              >
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
