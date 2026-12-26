export function Skeleton({ variant = 'line', count = 1, className = '', label = 'Loading content' }) {
  if (variant === 'ring') {
    return (
      <div
        role="status"
        aria-label={label}
        className={[
          'skeleton-block rounded-full h-28 w-28 shrink-0',
          className,
        ].join(' ')}
      />
    );
  }

  if (variant === 'card') {
    return (
      <div
        role="status"
        aria-label={label}
        className={[
          'ui-card p-5 space-y-3',
          className,
        ].join(' ')}
      >
        <div className="skeleton-block h-4 w-1/3" />
        <div className="skeleton-block h-7 w-1/2" />
        <div className="skeleton-block h-3 w-full" />
        <div className="skeleton-block h-3 w-4/5" />
      </div>
    );
  }

  return (
    <div role="status" aria-label={label} className={['space-y-2.5', className].join(' ')}>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="skeleton-block h-4"
          style={{ width: index === count - 1 && count > 1 ? '65%' : '100%' }}
        />
      ))}
    </div>
  );
}
