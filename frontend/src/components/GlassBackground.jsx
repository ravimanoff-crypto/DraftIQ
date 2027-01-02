/**
 * Fixed full-screen monochrome glass backdrop (docs/DESIGN.md §1).
 * Renders gradient + 4 large soft drifting shapes (44s–62s) + faint SVG grain (2.8%).
 * Pure CSS animation — stopped automatically on mobile (<768px) and reduced motion.
 */
export function GlassBackground() {
  return (
    <div aria-hidden="true" className="glass-bg-layer no-print">
      <div className="glass-bg-shape glass-bg-shape-1" />
      <div className="glass-bg-shape glass-bg-shape-2" />
      <div className="glass-bg-shape glass-bg-shape-3" />
      <div className="glass-bg-shape glass-bg-shape-4" />
      <div className="glass-bg-grain" />
    </div>
  );
}
