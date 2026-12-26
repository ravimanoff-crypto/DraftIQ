# Design System Specification (Monochrome, macOS-Inspired)

Strict design rules that **Phase 1+** UI components must follow. No accent colors anywhere.

---

## 1. Color Palette (CSS Custom Properties)

| Token | Light Theme | Dark Theme | Purpose |
| --- | --- | --- | --- |
| `--color-bg` | `#FFFFFF` | `#000000` | Page background |
| `--color-surface` | `#F5F5F7` | `#111111` | Cards, panels, inputs, secondary surfaces |
| `--color-text` | `#0A0A0A` | `#F5F5F5` | Primary text |
| `--color-border` | `#E5E5E5` | `#2A2A2A` | Thin borders & dividers |

Additional neutral grays (muted text, disabled states, hover/pressed fills, subtle shadows) must remain strictly achromatic and preserve **WCAG AA contrast** (`>= 4.5:1` for normal text, `>= 3:1` for large text and UI components).

---

## 2. Typography & Geometry

- **Font stack:** `-apple-system, BlinkMacSystemFont, "Inter", sans-serif`
- **Cards:** `16px` border radius, thin `1px` border, soft subtle shadow, generous padding/spacing.
- **Inputs:** `12px` border radius, thin `1px` border, clear visible focus ring.
- **Buttons:** Pill-shaped (`rounded-full`).
  - **Primary:** Solid inverse (dark fill / light text in light mode; light fill / dark text in dark mode).
  - **Secondary:** Outlined (`1px` border, transparent/surface background).
  - **Required states:** default, hover, pressed (`active`), keyboard focus (`focus-visible`), disabled, and loading (with spinner/text + `aria-busy`).

---

## 3. macOS-Style Toggle Switch

- Pill-shaped track with round sliding knob and soft shadow.
- Transition duration: `~200ms` (disabled when `prefers-reduced-motion: reduce`).
- **On state:**
  - Light theme: black track with white knob.
  - Dark theme: white track with black knob.
- **Off state:** neutral gray track contrasting cleanly against knob and background.
- **Accessibility:** `role="switch"`, `aria-checked="true|false"`, operable with `Space` / `Enter`, visible focus outline, clear label.

---

## 4. Communicating Status Without Color

Because the UI uses zero color, **error, warning, info, and success states must never rely on gray shade alone**. Always combine:

1. Distinct **icon** (check, alert triangle, x-circle, info circle)
2. Explicit **text label** (e.g., `Matched`, `Missing`, `Needs OCR`, `Failed`)
3. **Line weight** and **stroke style** (solid vs. dashed/dotted borders in UI & Recharts)
4. **Fill patterns** (solid, hatched/diagonal stripes, dotted, empty) for charts and progress bars

---

## 5. Accessibility & Responsiveness

- Meet **WCAG AA** contrast in both light and dark themes.
- Respect `@media (prefers-reduced-motion: reduce)` for transitions and animations.
- Full keyboard navigation and visible `:focus-visible` outlines.
- Responsive layout tested from **360px** mobile viewports up to desktop widths without horizontal overflow.
