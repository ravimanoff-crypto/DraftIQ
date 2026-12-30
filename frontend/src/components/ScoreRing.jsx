import { useId } from 'react';

/**
 * Monochrome circular score indicator with optional diagonal-hatch SVG pattern.
 * Communicates value via tabular numerals + arc length + optional pattern + label.
 */
export function ScoreRing({
  score = 0,
  size = 132,
  strokeWidth = 11,
  label = 'Resume quality score',
  sublabel,
  patterned = false,
  className = '',
}) {
  const uid = useId();
  const patternId = `ring-hatch-${uid.replace(/:/g, '')}`;
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={['inline-flex flex-col items-center gap-2', className].join(' ')}
      role="img"
      aria-label={`${label}: ${clamped} out of 100`}
    >
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <defs>
            <pattern
              id={patternId}
              patternUnits="userSpaceOnUse"
              width="6"
              height="6"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill="var(--chart-stroke-primary)" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-bg)" strokeWidth="2" />
            </pattern>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--chart-track)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={patterned ? `url(#${patternId})` : 'var(--chart-stroke-primary)'}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 450ms ease-out' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className="font-semibold tracking-tight text-[var(--color-text)] tabular-nums"
            style={{ fontSize: Math.round(size * 0.24) }}
          >
            {Math.round(clamped)}
          </span>
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] uppercase tracking-wider">
            / 100
          </span>
        </div>
      </div>
      {(label || sublabel) && (
        <div className="text-center">
          {label && (
            <p className="text-xs font-semibold text-[var(--color-text)]">{label}</p>
          )}
          {sublabel && (
            <p className="text-xs text-[var(--color-text-muted)]">{sublabel}</p>
          )}
        </div>
      )}
    </div>
  );
}
