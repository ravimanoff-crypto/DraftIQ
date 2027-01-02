import { useId } from 'react';

/**
 * macOS-inspired accessible switch toggle.
 * - Light theme On: black track + white knob.
 * - Dark theme On: white track + black knob.
 * - Uses role="switch", aria-checked, ~200ms transition (reduced-motion safe).
 * - Native <button> supports Space and Enter activation automatically.
 */
export function MacToggle({
  checked = false,
  onChange,
  label,
  description,
  disabled = false,
  id,
  size = 'md',
  className = '',
  showStateText = false,
  'aria-label': ariaLabel,
}) {
  const autoId = useId();
  const controlId = id || autoId;
  const labelId = `${controlId}-label`;
  const descId = description ? `${controlId}-desc` : undefined;

  const isSm = size === 'sm';
  const trackStyle = {
    width: isSm ? 40 : 48,
    height: isSm ? 24 : 28,
    padding: 2,
    backgroundColor: checked ? 'var(--color-toggle-on)' : 'var(--color-toggle-off)',
    border: checked ? '1px solid var(--color-toggle-border-on)' : '1px solid var(--glass-border)',
    boxShadow: checked
      ? 'var(--shadow-toggle-on)'
      : 'var(--shadow-toggle-off)',
    transition: 'background-color var(--transition-fast), border-color var(--transition-fast)',
  };
  const knobSize = isSm ? 18 : 22;
  const knobOffset = isSm ? 16 : 20;
  const knobStyle = {
    width: knobSize,
    height: knobSize,
    backgroundImage: checked ? 'var(--color-toggle-knob-on)' : 'var(--color-toggle-knob-off)',
    boxShadow: 'var(--shadow-knob)',
    transform: checked ? `translateX(${knobOffset}px)` : 'translateX(0px)',
    transition: 'transform var(--transition-fast), background-image var(--transition-fast)',
  };

  return (
    <div
      className={[
        'flex items-center justify-between gap-3 min-w-0',
        disabled ? 'opacity-60' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {(label || description) && (
        <div className="min-w-0 flex-1">
          {label && (
            <label
              id={labelId}
              htmlFor={controlId}
              className="block text-[13px] font-medium text-[var(--color-text)] leading-snug cursor-pointer select-none break-words"
            >
              {label}
            </label>
          )}
          {description && (
            <p id={descId} className="mt-0.5 text-[11px] leading-snug text-[var(--color-text-muted)] break-words">
              {description}
            </p>
          )}
        </div>
      )}

      <div className="inline-flex items-center gap-2 shrink-0">
        {showStateText && (
          <span
            className="text-xs font-medium text-[var(--color-text-muted)] tabular-nums"
            aria-hidden="true"
          >
            {checked ? 'On' : 'Off'}
          </span>
        )}
        <button
          id={controlId}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={!label ? ariaLabel || 'Toggle' : undefined}
          aria-labelledby={label ? labelId : undefined}
          aria-describedby={descId}
          disabled={disabled}
          onClick={() => {
            if (!disabled && onChange) {
              onChange(!checked);
            }
          }}
          style={trackStyle}
          className="relative inline-flex shrink-0 items-center rounded-full cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
        >
          <span
            aria-hidden="true"
            style={knobStyle}
            className="pointer-events-none block rounded-full"
          />
        </button>
      </div>
    </div>
  );
}
