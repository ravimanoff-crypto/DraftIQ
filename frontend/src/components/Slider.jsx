import { useId } from 'react';

/**
 * Monochrome range slider (black track fill, round thumb, tabular monospace value).
 * Accessible native <input type="range"> with full keyboard support.
 */
export function Slider({
  id,
  label,
  min = 0,
  max = 100,
  step = 1,
  value = 0,
  onChange,
  formatValue = (v) => String(v),
  description,
  className = '',
}) {
  const autoId = useId();
  const controlId = id || autoId;
  const descId = description ? `${controlId}-desc` : undefined;
  const numericMin = Number(min);
  const numericMax = Number(max);
  const clamped = Math.max(numericMin, Math.min(numericMax, Number(value) || 0));
  const pct =
    numericMax > numericMin ? ((clamped - numericMin) / (numericMax - numericMin)) * 100 : 0;

  return (
    <div className={['space-y-2', className].filter(Boolean).join(' ')}>
      <div className="flex items-center justify-between gap-2">
        {label && (
          <label
            htmlFor={controlId}
            className="text-xs font-medium text-[var(--color-text)] select-none"
          >
            {label}
          </label>
        )}
        <span className="font-mono-score text-xs font-semibold text-[var(--color-text)]">
          {formatValue(clamped)}
        </span>
      </div>

      <div className="relative flex h-6 items-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 h-[3px] rounded-full bg-[var(--color-slider-track)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 h-[3px] rounded-full bg-[var(--color-slider-fill)]"
          style={{ width: `${pct}%` }}
        />
        <input
          id={controlId}
          type="range"
          min={numericMin}
          max={numericMax}
          step={step}
          value={clamped}
          aria-describedby={descId}
          onChange={(e) => onChange?.(Number(e.target.value))}
          className="ui-slider relative z-10 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-full"
        />
      </div>

      {description && (
        <p id={descId} className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
          {description}
        </p>
      )}
    </div>
  );
}
