# Glass UI Prompt

Save as `docs/DESIGN.md`, then send:
`Read docs/DESIGN.md and docs/SPEC.md. DESIGN.md overrides the design section of SPEC.md. Do Step 1 only and wait for my approval.`

---

## Task
Restyle the whole project with a premium, translucent glass finish: frosted
panels, light edges and depth, calm like macOS. Change the look only. Keep all
features, routes, logic and the existing layout working.

## Theme
7-shade sky-blue palette + `#FFFFFF` only (`sky-950 #04202E`, `sky-900 #0A3C55`,
`sky-700 #0F5E83`, `sky-600 #1786B4`, `sky-400 #4FB3DA`, `sky-200 #98D5EE`,
`sky-50 #E1F2FA`, `#FFFFFF`), rendered as tinted frosted glass (Option B).
No neutral grays; all `rgba()` fills and shadows derive strictly from those 8
colors. Never use white text on `#4FB3DA` or `#98D5EE`. Light and dark themes.
Font: Instrument Sans. Status uses icons and words, never semantic color.

## 1. Background (glass is invisible without it)
Fixed full-screen layer behind the app: a gradient with 4 large, very soft
sky-tinted shapes, plus faint grain (2.5-3% opacity). Shapes drift slowly (44-60s).
- Light: `#E1F2FA` to `#98D5EE`, shapes in `#FFFFFF`, `#4FB3DA` (36%), and `#98D5EE` (68%).
- Dark: `#04202E`, shapes in `#1786B4` (30%), `#0A3C55` (85%), `#0F5E83` (45%), and `#4FB3DA` (14%).

## 2. Glass levels (define once as CSS variables and reuse)
| Level | Used for | Light fill | Dark fill | Blur | Radius |
|---|---|---|---|---|---|
| 1 Shell | app frame, sidebar | `#FFFFFF` 28% | `#0A3C55` 42% | 30px | 28px |
| 2 Card | cards, filters, panels | `#FFFFFF` 42% | `#0A3C55` 56% | 20px | 20px |
| 3 Overlay | modals, menus, chat bot, toasts | `#FFFFFF` 72% | `#0A3C55` 80% | 40px | 24px |
| Nav / Footer | nav bar / landing footer | `#0A3C55` 92% / `#04202E` solid | `#0A3C55` 90% / `#04202E` solid | 40px (floating) | pill |

Every glass surface has:
- `backdrop-filter: blur() saturate(140%)` with the `-webkit-` prefix.
- 1px border: `#FFFFFF` 78% in light, `#98D5EE` 24% in dark.
- Inner top highlight: `inset 0 1px 0` `#FFFFFF` / `#E1F2FA`.
- Soft wide shadow tinted with `sky-950`: `0 20px 60px rgba(4, 32, 46, 0.12)` (0.55 in dark).

## 3. Components
- Primary button: pill, `#0F5E83` with `#FFFFFF` text (hover `#0A3C55`) in light; `#4FB3DA` with `#04202E` text (hover `#98D5EE`) in dark; subtle top gloss.
- Secondary button: pill, clear tinted glass with crisp border.
- Active nav item: `#4FB3DA` pill with `#04202E` text inside `#0A3C55` nav bar, sliding between items.
- Inputs: higher-opacity `#FFFFFF` (78%) in light / `#04202E` (72%) in dark, `#1786B4` / `#4FB3DA` border & focus ring.
- Toggles: macOS-style, glossy round knob, sky-tinted translucent track, `#0F5E83` / `#4FB3DA` when on.
- One highlighted card per view: `#0A3C55` (90%) smoked glass with `#E1F2FA` text and `#4FB3DA`/`#04202E` pill in light; `#4FB3DA` (90%) frosted glass with `#04202E` text and `#04202E`/`#E1F2FA` pill in dark.
- Score ring, charts, tags and sliders: sky palette only; dark charts use `#4FB3DA` primary / `#98D5EE` secondary on `#0A3C55` cards (`#1786B4` reserved for decorative accents on `#04202E`).
- Career Coach bot: floating glass orb that opens into a level 3 panel.
- Loading: shimmering sky-glass skeletons.

## 4. Motion
150-250ms ease. Cards lift 2px with a brighter edge on hover. Buttons scale to
0.98 on press. Modals and chat fade and scale in. Respect reduced motion.

## 5. Readability and performance (required)
- Text contrast meets WCAG AA over the lightest and darkest background areas.
  If it fails, make the fill more opaque.
- Long text (resume preview, analysis, chat messages) sits on 85-95% opaque fill.
- Do not stack blur on blur. A blurred parent also limits what a child can blur,
  so inner elements use translucent fills without their own backdrop-filter,
  and overlays render in a portal outside the shell.
- On mobile, halve blur values and stop the background animation.
- Provide solid fallbacks with `@supports not (backdrop-filter: blur(1px))` and
  for `prefers-reduced-transparency`. Add a "Reduce transparency" toggle in
  Settings.
- Printed or exported resumes are plain black on white, with no glass effects.

## Steps (stop after each)
1. Tokens, background and base components on a `/styleguide` page, both themes.
2. App shell and Dashboard.
3. Landing page.
4. All remaining screens, modals, empty, error and loading states.
5. QA: screenshots at 390px and 1440px in both themes, contrast check, scroll
   smoothness, no broken features, build and tests pass.

Replace old hard-coded colors and solid card styles with the shared tokens.
Show me screenshots after every step.
