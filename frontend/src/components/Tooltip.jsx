import { useState } from 'react';

/**
 * Lightweight accessible hover & focus tooltip for icon rail buttons.
 * Uses pure monochrome inverse surface, zero layout shift.
 */
export function Tooltip({ label, side = 'right', children }) {
  const [open, setOpen] = useState(false);

  const posClass =
    side === 'top'
      ? 'bottom-full left-1/2 -translate-x-1/2 mb-2'
      : side === 'bottom'
        ? 'top-full left-1/2 -translate-x-1/2 mt-2'
        : side === 'left'
          ? 'right-full top-1/2 -translate-y-1/2 mr-2'
          : 'left-full top-1/2 -translate-y-1/2 ml-2.5';

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && label && (
        <span
          role="tooltip"
          className={[
            'pointer-events-none absolute z-50 hidden lg:inline-flex items-center whitespace-nowrap rounded-full',
            'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] px-2.5 py-1 text-[11px] font-medium shadow-md',
            posClass,
          ].join(' ')}
        >
          {label}
        </span>
      )}
    </span>
  );
}
