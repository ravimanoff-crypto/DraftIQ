import { useId } from 'react';
import { AlertCircle } from 'lucide-react';

export function Input({
  label,
  hint,
  error,
  id,
  as = 'input',
  className = '',
  containerClassName = '',
  icon: Icon,
  rows = 4,
  ...props
}) {
  const autoId = useId();
  const inputId = id || autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  const Tag = as;

  return (
    <div className={['flex flex-col gap-1.5 w-full min-w-0', containerClassName].join(' ')}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-[var(--color-text)] select-none"
        >
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        {Icon && as === 'input' && (
          <Icon
            className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />
        )}
        <Tag
          id={inputId}
          rows={as === 'textarea' ? rows : undefined}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={[
            'ui-input',
            error ? 'ui-input-error' : '',
            Icon && as === 'input' ? 'ui-input-with-icon' : '',
            as === 'textarea' ? 'resize-y min-h-[110px]' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="inline-flex items-start gap-1.5 text-xs font-medium text-[var(--color-text)]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}

      {!error && hint && (
        <p id={hintId} className="text-xs text-[var(--color-text-muted)]">
          {hint}
        </p>
      )}
    </div>
  );
}
