# Development Progress

Last updated: `2027-01-02`
Current status: **Original Monochrome B&W Theme + Retro Orange/Amber/Red Buttons & Rings complete (on top of Glass UI architecture, portal overlays, `/styleguide`, and `Reduce transparency` toggle). Verified `11/11` files / `75/75` tests, `vite build` `705ms`, live Chrome QA, and secret scan.**

> Earlier full-stack phases are preserved on `backup-with-backend` (`c94ab97`). Completed Phases 1–10 workspace is on `main` (`031643a`).

---

## Theme Update — Original Monochrome B&W + Retro Orange/Amber/Red Accents

### What Changed
- **Restored original `031643a` monochrome B&W theme colors** in `frontend/src/styles/tokens.css` & `index.css` (without altering layout, spacing, fonts, radii, content, routing, or logic):
  - Light: `#D9DADD → #B8C1CE` canvas, `#E5E6EA` shell, `#FFFFFF` cards/modals, `#F4F5F7` inputs, `#F1F2F4` chips/badges, `#141416` text, `#52525B` muted, `#1C1C1E` highlighted card.
  - Dark: `#000000` canvas, `#0E0E10` shell, `#1C1C1E` cards/modals, `#121214` inputs, `#2A2A2E` chips/badges, `#F5F5F7` text, `#A8A8AE` muted, `#FFFFFF` highlighted card.
  - Preserved neutral monochrome non-button controls (logo, avatar, badges, toggles, `Dropzone` icon circle, `01/02/03` circles) and neutral SVG `select` chevrons (`%233f3f46` / `%23c2c2c9`).
- **Retro solid buttons & rings:**
  - Primary buttons, active nav/rail pills, highlight CTA pill, slider, and `ScoreRing`/progress bars: Retro Orange `#E85D2A` (`#141416` text `5.28:1` AA) → hover Burnt Orange `#C84B18` (`#FFFFFF` `4.69:1` AA) → pressed Deep Rust `#A63414` (`#FFFFFF` `6.72:1` AA).
  - Secondary & icon buttons (`--btn-secondary-*`): Retro Amber `#E8A838` (`#141416` text `8.84:1` AAA) → hover Warm Gold `#F0B642` (`10.05:1` AAA) → pressed Mustard `#D99B26` (`7.59:1` AAA).
- **Retro Signal Red (`#C9332B`, hover `#9E221D`, `#FFFFFF` text `5.26:1` / `7.78:1` AA/AAA) in 2 purposeful spots:**
  1. Corner CTA: floating `Career Coach` orb (every app page) and Landing header `Open app →` button (`LandingPage.jsx`).
  2. Error & validation states: `StatusBadge` (`error`), `ErrorState` alert border, and `.ui-input-error` border.
- **UI polish carried forward:** Floating rounded `<footer>` (`px-6 py-5 rounded-[20px]`), highlighted-card badge tokens (`--color-highlight-badge-*`), updated `StyleguidePage.jsx`, and `Button.jsx` hover text pairing.
- **Note:** `AGENTS.md`, `docs/SPEC.md`, and `docs/DESIGN.md` reflect earlier color-system iterations; code in `tokens.css` & `index.css` is the source of truth.

### Verification (Actual Output)
- `npm.cmd --prefix frontend run build` (`vite build`, v8.4.6): **Succeeded in `705ms`**, 0 warnings.
- `npm.cmd --prefix frontend test` (`vitest run`, v5.1.2): **11/11 files, 75/75 tests passed** (`8.76s`).
- Chrome CDP live QA (`1440px` & `390px`, light & dark): `{"ok":true,"overflows":[],"errs":[]}`.

---

## Glass UI Step 5 — Final QA (Contrast, 16-View Sweep, Scroll & Print)

### Verification (Actual Output)
- **Programmatic WCAG 2.1 AA contrast audit (13 worst-case composited glass pairs, min `4.5:1`):** **13/13 PASS (`5.09:1` – `11.71:1`)**
  - Light Shell `20%` over darkest shape: primary `8.0:1`, muted `5.71:1`
  - Light Card `32%` over darkest shape: primary `10.88:1`, muted `7.77:1`
  - Light Reading `85%`: muted `11.71:1`
  - Light Smoked Highlight `68%` over white: primary `6.46:1`, muted `5.09:1`
  - Dark Shell `28%` over brightest shape: primary `10.57:1`, muted `7.43:1`
  - Dark Card `34%`: muted `8.48:1` | Dark Reading `85%`: muted `10.6:1`
  - Dark Frosted Highlight `72%` over `#050506`: primary `8.82:1`, muted `6.3:1`
- **16-view headless Chrome CDP sweep (`/`, `/styleguide`, `/dashboard`, `/resume`, `/analysis`, `/analysis?sample=1`, `/job-match`, `/editor`, `/cover-letter`, `/jobs`, `/tracker`, `/interview`, `/roadmap`, `/progress`, `/coach`, `/settings`):**
  - `FAILURES=0`, `JS_EXCEPTIONS_AND_CONSOLE_ERRORS=0`.
  - `1440px` L: all 16 views `overflow: false`, `hasH1: true`, `innerBlur: none` (zero blur stacking).
  - `390px` D: all 16 views `overflow: false`, `bgAnim: none`, `shellBlur: blur(15px) saturate(1.4)` (halved blur + animation stopped on mobile).
  - **`Settings -> Reduce transparency`:** verified flipping `.app-shell` to **`blur(0px) saturate(1.4)`**.
  - **Scroll smoothness check (`/dashboard`):** `{"frames":9,"avgFrameMs":64.8,"maxFrameMs":83.2}` *(measured in `--disable-gpu` CPU software headless Chromium — expect hardware GPU compositing in real browsers to be smoother)*.
- **Tests (`npm.cmd --prefix frontend test`, Vitest `5.1.2`):** **11/11 files, 75/75 tests passed** *(run in Step 4 after final code edit)*.
- **Build (`npm.cmd --prefix frontend run build`, Vite `8.4.6`):** **Succeeded in `471ms`, 0 warnings** (`index` `106.22 kB` / `29.85 kB` gzip).
- **Static & secret scans:** **`MONO_AND_A11Y_CLEAN`**, **`DIST_NO_KEY_CLEAN (scanned 32 text/JS/CSS files)`**.

### Still Open (Honest Gaps)
1. **Uncommitted Glass UI changes:** Steps 1–5 are live on disk and served at `http://127.0.0.1:4173/` but not yet committed/pushed on `main` (commit `031643a` holds pre-Glass Phases 1–10; `backup-with-backend` intact at `c94ab97`).
2. **Real-hardware GPU scroll check:** Verify scroll smoothness in your own desktop/mobile browser tab (`--disable-gpu` headless CPU compositing cannot measure real GPU FPS).
3. **Vercel deployment & live-site test:** Still pending (deploy via fresh chat with `vercel-plugin_vercel` MCP tools, Vercel dashboard from GitHub, or local `npx vercel`).
4. **Optional minor polish:** `/analysis?sample=1` populated state currently has `0` `.ui-card-highlight` cards (empty state has `1`).

---

## Glass UI Step 4 — Remaining Screens, States & Settings Toggle

### What Changed
- **`SettingsPage.jsx`:**
  - Added the **`Reduce transparency`** toggle (`id="settings-transparency-toggle"`) under **Appearance & Accessibility** (wired to `ThemeContext` `reduceTransparency` / `draftiq_reduce_transparency`, also included in key-free JSON exports).
  - Updated Dark theme description copy to match Glass UI tokens (`Dark smoked glass` / `Light frosted glass`).
- **85% High-opacity reading panels (`.glass-reading`) across long-text & data surfaces:**
  - `CareerCoachPanel.jsx` (assistant bubbles, streaming bubble, no-key setup guide; also cleaned stale `"No job yet (Ph. 7)"` → `"No job saved yet"`).
  - `ResumeUploadPage.jsx` (extracted text `<pre>` preview).
  - `ResultsPage.jsx` (AI summary block + thinner `8px` `ScoreRing`).
  - `TipCard.jsx` (example rewrite panel).
  - `ScoreBreakdownCard.jsx` (expanded evidence list).
  - `ResumeEditorPage.jsx` (suggestion diff box + `ats-print-sheet` preview).
  - `Table.jsx` (dense tabular rows).
- **Shared state & chart polish:**
  - `EmptyState.jsx` (translucent dashed glass shell + glass icon circle).
  - `ProgressPage.jsx` (monochrome glass Recharts tooltip style via shared CSS tokens).
  - `StyleguidePage.jsx` (synced contrast readout strings to `#2E2E35` / `#CFCFD6` / `85%`).

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (Vitest `5.1.2`): **11/11 files, 75/75 tests passed**.
- `npm.cmd --prefix frontend run build` (Vite `8.4.6`): **Succeeded in `471ms`, 0 warnings** (`index` `106.22 kB`, `SettingsPage` `15.02 kB`, `ResumeEditorPage` `12.25 kB`, `ResumeUploadPage` `12.48 kB`).
- Static scan: **`MONO_AND_A11Y_CLEAN`**.
- **Headless Chrome CDP check (`http://127.0.0.1:4173`):**
  - Verified `/settings`, `/analysis?sample=1`, `/editor`, `/coach`, `/tracker` across `1440px` L/D and `390px` D: `overflow: false`, `innerBlur: none` (zero blur stacking!), `SETTINGS_REDUCE_TRANSPARENCY_TOGGLE=true`.
  - **`PRINT_CHECK` (`@media print` on `/editor`):** `{"bgDisplay":"none","sheetBg":"rgb(255, 255, 255)","sheetBlur":"none"}` — plain white with zero glass effects.
  - `JS_EXCEPTIONS_AND_CONSOLE_ERRORS=0`.

### Still Open (Final Step)
1. **Step 5 (Final Glass UI QA):** Full 15-route sweep (`/` + `/styleguide` + 13 workspace routes) at `390px` & `1440px` in light & dark themes, programmatic WCAG AA contrast measurement over worst-case backdrop tones, scroll smoothness check, `/analysis?sample=1` highlight check (`highlightCount: 0` in populated sample view — optional polish), final tests + build + `dist/` secret scan.

---

## Glass UI Step 3 — Landing Page (`/`)

### What Changed
- **`frontend/src/pages/LandingPage.jsx`:**
  - Moved the sticky floating pill navigation **outside** `.app-shell` as a Level 3 `.glass-overlay` (`40px` blur on desktop / `20px` mobile) — zero blur stacking with `.app-shell`.
  - Upgraded the Hero Sample preview card to `<Card interactive>` with crisp `8px` `ScoreRing` stroke and translucent monochrome inner bars.
  - Replaced stale `"Planned · Phase 6–9"` bento cards and `"Future persistence"` FAQ text with **`Available now`** / **`All 12 sections live`** copy and working links (`/coach`, `/job-match`, `/editor`, `/cover-letter`, `/jobs`, `/tracker`, `/progress`, `/styleguide`).
  - Added Framer Motion **sliding pill** (`layoutId="demo-filter-pill"`) on the `#demo` status filter group and thinner `8px` `ScoreRing`.
  - Wrapped expanded FAQ answers in `.glass-reading` (`85%` opaque) for calm WCAG AA long-text readability.

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (Vitest `5.1.2`): **11/11 files, 75/75 tests passed** (`8.50s`).
- `npm.cmd --prefix frontend run build` (Vite `8.4.6`): **Succeeded in `600ms`, 0 warnings** (`LandingPage` `25.80 kB` / `6.53 kB` gzip).
- Static scan: **`MONO_AND_A11Y_CLEAN`**.
- **Headless Chrome CDP check on `/` (`http://127.0.0.1:4173/`):**
  - `1440px` L/D: `navPillOutsideShell: true`, `navBlur: blur(40px) saturate(1.4)`, `shellBlur: blur(30px) saturate(1.4)`, `innerCardBlur: none`, `faqReadingBg: rgba(255,255,255,0.85)` / `rgba(24,24,28,0.85)`, `highlightCount: 1`, `overflow: false`.
  - `390px` L/D: halved blur (`navBlur: blur(20px)`, `shellBlur: blur(15px)`), `innerCardBlur: none`, `overflow: false`.
  - `JS_EXCEPTIONS_AND_CONSOLE_ERRORS=0`.

### Still Open (Next Steps)
1. **Step 4:** Restyle all remaining workspace screens (`My Resume`, `Analysis`, `Job Match`, `Resume Editor`, `Cover Letter`, `Find Jobs`, `Tracker`, `Mock Interview`, `Roadmap`, `Progress`, `Career Coach`, `Settings`), empty/error/loading states, and add the **"Reduce transparency"** toggle to `SettingsPage`.
2. **Step 5:** Full QA at `390px` and `1440px` in both themes, contrast & scroll check, tests & build.

---

## Glass UI Step 2 — Lower Opacity, App Shell & Dashboard

### What Changed
- **Lowered glass opacity & richer monochrome backdrop (`frontend/src/styles/tokens.css`):**
  - Tuned per user feedback for more transparent glass while deepening muted text (`#2E2E35` L / `#CFCFD6` D) for WCAG AA readability over drifting shapes.
  - **Level 1 Shell:** `20%` white (L) / `28%` `#121216` (D); **Level 2 Card:** `32%` (L) / `34%` (D); **Level 3 Overlay:** `56%` (L) / `58%` (D); **Inputs:** `58%`; **Reading surface:** `85%`; **Highlighted smoked glass:** `68%` (L) / `72%` (D).
  - Synced matching opacity descriptions in `StyleguidePage.jsx`.
- **`AppShell.jsx`:**
  - Added Framer Motion **sliding active nav pill** (`layoutId="shell-nav-pill"`) across the 6 primary links and `More`.
  - Moved **`More` dropdown menu** into **`createPortal(..., document.body)`** with Level 3 `.glass-overlay` (`40px` blur, outside shell).
  - Moved **mobile bottom dock** outside `.app-shell` with Level 3 `.glass-overlay` styling.
- **`CareerCoachWidget.jsx` & `Dropzone.jsx`:**
  - Converted Career Coach trigger to a sleek **48×48 floating glass orb** (`.glass-orb`) opening a **Level 3 `.glass-overlay`** panel (`40px` blur, outside shell).
  - Updated `Dropzone.jsx` upload icon badge to crisp translucent glass tokens.
- **Test stability:** Extended `findByRole` timeout in `phase9.test.jsx` (`5000ms`) for lazy Recharts loading under parallel Vitest runs.

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (Vitest `5.1.2`): **11/11 files, 75/75 tests passed** (`9.04s`).
- `npm.cmd --prefix frontend run build` (Vite `8.4.6`): **Succeeded in `644ms`, 0 warnings** (`index` `106.53 kB`, `DashboardPage` `22.45 kB`). *(Final copy-sync rebuild verified after updating 3 text lines in `StyleguidePage.jsx`.)*
- Static scan: **`MONO_AND_A11Y_CLEAN`**.
- **Headless Chrome CDP check on `/styleguide` & `/dashboard`:**
  - `1440px` L/D: `shellBg: rgba(255,255,255,0.2)` / `rgba(18,18,22,0.28)`, `shellBlur: blur(30px) saturate(1.4)`, **`innerCardBlur: none`**, **`highlightBlur: none`** (zero blur stacking!), `orbSize: 48`, `overflow: false`, `highlightCount: 1`.
  - `MORE_MENU_PORTAL`: `inBodyDirect: true`, `blur: blur(40px) saturate(1.4)`.
  - `ORB_PANEL_BLUR`: `blur(40px) saturate(1.4)`.
  - `390px` L/D: `shellBlur: blur(15px) saturate(1.4)`, `mobNavBlur: blur(20px) saturate(1.4)`, `overflow: false`.
  - `JS_EXCEPTIONS_AND_CONSOLE_ERRORS=0`.

### Still Open (Next Steps)
1. **Step 3:** Restyle `LandingPage`.
2. **Step 4:** Restyle remaining screens, empty/error/loading states, and add `"Reduce transparency"` toggle to `SettingsPage`.
3. **Step 5:** Full QA at `390px` and `1440px` in both themes, contrast & scroll smoothness check, tests & build.

---

## Glass UI Step 1 — Tokens, Background & Base Components (`/styleguide`)

### What Changed
- Saved Glass UI specification verbatim to `docs/DESIGN.md`.
- **`frontend/src/styles/tokens.css` & `frontend/src/styles/index.css`:**
  - Defined single-source glass tokens for **Level 1 Shell** (`35%` L / `45%` D, `30px` blur, `28px` radius), **Level 2 Card** (`55%`, `20px` blur, `20px` radius), **Level 3 Overlay** (`75%`, `40px` blur, `24px` radius), `saturate(140%)`, `-webkit-` prefix, `1px` light edges, `inset 0 1px 0` top highlights, and `0 20px 60px` wide shadows.
  - Added **90% opaque** reading surface (`--glass-reading-bg`), **smoked dark glass / light frosted** highlighted card tokens, mobile blur halving (`15px / 10px / 20px` under `768px`), solid fallbacks (`@supports not (backdrop-filter)`, `prefers-reduced-transparency`, `[data-reduce-transparency="true"]`), and plain black-on-white `@media print` resets.
  - Prevented blur stacking via descendant rule dropping `backdrop-filter` on inner cards inside `.glass-shell` / `.app-shell` / `.glass-overlay`.
- **`GlassBackground.jsx` & `ThemeContext.jsx`:**
  - Added fixed full-screen monochrome gradient (`#E9EAEE → #B9C0CC` light, `#050506 → #141518` dark) with 4 slow-drifting shapes (`44s–60s`, stopped on `<768px` mobile & reduced motion) and 2.8% SVG grain overlay.
  - Added persisted `reduceTransparency` preference (`draftiq_reduce_transparency`) with pre-paint bootstrap in `frontend/index.html`.
- **Base components & portals (`frontend/src/components/`):**
  - Restyled `Button.jsx` (glossy primary pill, glass secondary pill, fixed `:disabled` cascade), `MacToggle.jsx` (translucent track + glossy round knob), `Slider.jsx` (thin `3px` track), `ScoreRing.jsx` (thin `8px` stroke), `StatusBadge.jsx` (monochrome glass badges), `Skeleton.jsx` (glass shimmer sweep).
  - Moved `Modal.jsx`, `Drawer.jsx`, and `Toast.jsx` into **`createPortal(..., document.body)`** using Level 3 `.glass-overlay`.
- **`StyleguidePage.jsx` (`/styleguide`):** Mounted `<GlassBackground />` once in `App.jsx` and built `/styleguide` showcasing all 3 glass depths, nested zero-stacked-blur card, sliding pill nav (`layoutId`), live Theme / Reduce transparency / Reduce motion / High contrast toggles, highlighted smoked glass card, 90% reading surface, controls, badges, skeletons, portal Modal/Drawer/Toast triggers, and floating Career Coach glass orb preview.

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (Vitest `5.1.2`): **11/11 files, 75/75 tests passed**.
- `npm.cmd --prefix frontend run build` (Vite `8.4.6`): **Succeeded in `637ms`, 0 warnings** (`StyleguidePage` `17.61 kB`, `index` `106.21 kB`).
- Static monochrome & a11y scan: **`MONO_AND_A11Y_CLEAN`**.
- **Headless Chrome CDP check on `/styleguide` (`http://127.0.0.1:4173`):**
  - `1440px` L/D: `shellBlur: blur(30px) saturate(1.4)`, `cardBlur: blur(20px) saturate(1.4)`, `overlayBlur: blur(40px) saturate(1.4)`, `bgAnim: glass-drift-a`, `overflow: false`, `highlightCount: 1`.
  - Portal Modal: `inBodyDirect: true`, `blur: blur(40px) saturate(1.4)`.
  - Reduce transparency ON: `shellBlur`, `cardBlur`, `overlayBlur` all `blur(0px)`.
  - `390px` L/D: halved blur (`15px / 10px / 20px`), `bgAnim: none`, `overflow: false`.
  - `JS_EXCEPTIONS_AND_CONSOLE_ERRORS=0`.

### Still Open (Next Steps)
1. **Step 2:** Restyle `AppShell` and `Dashboard` (plus ensure zero blur stacking across sidebar/navbar/cards).
2. **Step 3:** Restyle `LandingPage`.
3. **Step 4:** Restyle remaining screens, modals, empty/error/loading states, and add `"Reduce transparency"` toggle to `SettingsPage`.
4. **Step 5:** Full QA at `390px` and `1440px` in both themes, contrast & scroll check, tests & build.
5. **Vercel deploy:** Still pending from prior phase.

---

## Phase 10 — QA, Mobile, Accessibility, Performance & Secret Check

### What Changed
- **Performance / Vendor code-splitting (`frontend/vite.config.js`):**
  - Configured Vite 8 Rolldown `build.rolldownOptions.output.codeSplitting.groups` for `react-vendor`, `motion-vendor`, `db-vendor`, and `icons-vendor`.
  - **Eliminated Vite's `>500 kB` chunk warning:** main `index` bundle dropped from `619.56 kB` (`197.18 kB` gzip) to **`105.45 kB` (`29.42 kB` gzip)**.
- **Accessibility & keyboard polish (`AppShell.jsx`, `LandingPage.jsx`, `ResultsPage.jsx`):**
  - Added accessible **Skip to main content** link (`#main-content`) across **all 14 routes** (including `/` Landing page).
  - Updated `/analysis` empty state (`ResultsPage.jsx`) to use a crisp `.ui-card-highlight` card so **14/14 routes** consistently feature exactly one highlighted card.
- **Mobile `390px` & print polish (`AppShell.jsx`, `CareerCoachWidget.jsx`, `styles/index.css`):**
  - Added `no-print` class to `CareerCoachWidget` so the floating button never appears when printing resumes from `/editor`.
  - Converted floating `Career Coach` pill on `<640px` into a compact `44x44` circular icon button (`aria-label` preserved) to avoid covering mobile card text.
  - Added auto-scroll (`scrollIntoView`) in `AppShell.jsx` so the mobile bottom navigation dock scrolls directly to the active route icon.
  - Added desktop bottom padding (`lg:pb-[80px]`) inside `.app-shell` so scrolled bottom cards clear the floating `Career Coach` button.

### Verification (Actual Output)
- **`npm.cmd --prefix frontend test`** (Vitest `5.1.2`): **11/11 files, 75/75 tests passed** (`6.32s`). *(Benign jsdom notices only: Framer Motion reduced-motion, async `act(...)`, and Recharts `0x0` container warning.)*
- **`npm.cmd --prefix frontend run build`** (Vite `8.4.6`): **Succeeded in `345ms`, 0 warnings.**
  - `index`: `105.45 kB` (`29.42 kB` gzip)
  - `icons-vendor`: `18.08 kB` (`6.45 kB` gzip) | `db-vendor`: `97.13 kB` (`30.94 kB` gzip) | `motion-vendor`: `147.01 kB` (`51.29 kB` gzip) | `react-vendor`: `256.59 kB` (`81.59 kB` gzip)
  - Lazy feature chunks: `web` (`@google/genai`, `439.04 kB`), `pdf` (`pdfjs-dist`, `443.91 kB`), `ProgressPage` (`recharts`, `459.19 kB`)
- **Monochrome & Accessibility static audit (`frontend/src`):**
  - Non-monochrome Tailwind color classes: `NONE`
  - `<img>` without `alt`: `NONE`
  - `target="_blank"` without `rel="noopener noreferrer"`: `0` (all 9 verified)
  - `outline-none`: `NONE`
- **Secret & backend-residue scan:**
  - Source (`frontend/src`, `frontend/index.html`): **`SRC_AUDIT_CLEAN`**
  - Production bundle (`frontend/dist`, 31 text/JS/CSS files): **`DIST_NO_KEY_CLEAN`** (`0` API keys, `VITE_GEMINI`, `postgres://`, `run.app`, `/api/v1/`, `?key=`, or `api_key=`).
- **Headless Chrome CDP full-route QA (`vite preview` across ALL 14 routes):**
  - `FAILURES=0`, `JS_EXCEPTIONS_AND_CONSOLE_ERRORS=0`.
  - Verified **`1440px` light/dark**, **`390px` light/dark**, and **`360px` sweep**: `overflow: false`, `highlightCount: 1`, `hasH1: true`, `hasSkipLink: true`, `fontLoaded: true` on all 14 routes; `fabWidth: 44`, `fabHeight: 44`, `activeIconVisibleInDock: true` on mobile `/interview`; `fabInPrintHidden: true` on workspace routes; `hasFab: false` on `/coach` and `/`.
  - Verified `frontend/vercel.json` contains SPA fallback rewrite (`/(.*)` → `/index.html`) and strict security headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`).

### Still Open (Honest Gaps)
1. **Vercel deployment & live-site smoke test:** Vercel plugin sign-in succeeded and `vercel-plugin_vercel` MCP connectivity is confirmed (`list_resources` returned 3 resources and 327 schemas synced to disk), but callable Vercel MCP tools are **not** yet injected into this active session's tool declarations (checked in both parent and a freshly spawned MCP-enabled subagent). Additionally, `vercel` CLI is not installed locally (`VERCEL_CLI_MISSING`), and neither `.vercel/project.json` nor `.vercel/repo.json` exists. DraftIQ has **not** been deployed or live-tested yet.
2. **Uncommitted git changes:** All Phases 1–10 edits remain uncommitted on `main` (`backup-with-backend` remains untouched at `c94ab97`). Review `git status` and commit before deploying from Git (`origin`: `https://github.com/ravimanoff-crypto/DraftIQ.git`).
3. **Online browser smoke checks:** Live Gemini API calls (with your real API key) and live browser fetches on `/jobs` (already HTTP 200 + `ACAO: *` verified via probe in Phase 8) were mocked/offline inside the automated sandbox.
4. **`npm audit` check:** Not re-run in Phase 10 because the sandbox blocks external npm registry access.

---

## Phase 9 — Mock Interview, Skill Gap & Roadmap, Progress

### What Changed
- **Dependency added (`frontend/package.json`):** `recharts@^3.11.3` (lazy-loaded solely inside `ProgressPage.jsx`).
- **Dexie v5 schema (`frontend/src/db/database.js`, `resumeStore.js`):**
  - Added `interviewSessions` and `roadmapProgress` stores in `db.version(5)`.
  - Added `listInterviewSessions`, `saveInterviewSession`, `deleteInterviewSession`, `listRoadmapProgress`, and `setRoadmapSkillDone`; updated `clearAllLocalDb()` and `exportWorkspaceData()` (`schemaVersion: 5`, API keys excluded).
- **AI prompts & local deterministic logic (`frontend/src/config/gemini.js`, `geminiClient.js`, `utils/`):**
  - Added `INTERVIEW_QUESTIONS_SYSTEM_INSTRUCTION` / `INTERVIEW_FEEDBACK_SYSTEM_INSTRUCTION` and `generateInterviewQuestionsWithGemini()` / `getInterviewFeedbackWithGemini()` (untrusted-data tags, `AbortController` timeout, zero AI numeric scores).
  - Created `interviewCoach.js` (`buildRuleBasedQuestions`, deterministic `scoreInterviewAnswer` using STAR cues + depth + focus relevance, `computeOverallReadiness` returning `null` until real sessions exist).
  - Created `roadmapBuilder.js` (`buildSkillRoadmap` ordering real missing skills across 5 stages with hands-on practice projects and **zero invented external URLs**).
- **Pages, context & navigation:**
  - Updated `AnalysisContext.jsx` to hydrate `interviewSessions` / `roadmapProgress` and compute real `interviewReadiness` from completed sessions.
  - Created `MockInterviewPage.jsx` (`/interview`): 5 rule-based practice questions (optional Gemini generation gated by BYOK + `ConsentModal`), live deterministic structure scoring, optional qualitative Gemini feedback, `Complete & Save Session` persistence updating Dashboard readiness, and completed session history with delete.
  - Created `RoadmapPage.jsx` (`/roadmap`): derives ordered skill stages strictly from `selectedJob.missingKeywords` with stage filters, full-width ordered practice rows, and persisted completion checkboxes.
  - Created `ProgressPage.jsx` (`/progress`): monochrome Recharts visualizations (score history `LineChart`, 6-category breakdown `BarChart` comparing current vs previous version, interview readiness `LineChart`) plus sortable accessible summary `Table`s.
  - Wired `/interview`, `/roadmap`, `/progress` in `App.jsx` and `AppShell.jsx` (`More` dropdown now holds 7 secondary links; left rail & mobile bottom dock include all 13 routes). Replaced `UPCOMING_MODULES` in `DashboardPage.jsx` with live **Practice & progress** cards (`Mock Interview`, `Skill Gap & Roadmap`, `Progress`) and replaced the `Show upcoming tools` toggle with a functional `Show scoring rubric` toggle.
- **Tests:** Created `frontend/src/test/phase9.test.jsx` (6 tests covering `interviewCoach`, `roadmapBuilder` URL-free guarantee, `/interview` scoring + consent-gated feedback + session persistence/delete, `/roadmap` checkbox persistence, and `/progress` Recharts rendering + table). Updated `schemaVersion: 5` in `pages.test.jsx` and `resumeStore.test.js`.

### Visual Bug Caught & Fixed During Screenshot QA
- Initial `ProgressPage.jsx` 6-category bar chart (and CDP seed script) used mismatched breakdown IDs (`required_sections` / `action_verbs` / `length_readability` instead of `resumeScorer.js`'s actual `sections` / `impact` / `readability`), causing duplicate `Skills` labels and zeroed bars. Mapped exact IDs from `scoringRubric.js`, added `XAxis` horizontal padding on line charts, and switched `RoadmapPage.jsx` stage cards from sparse 3-column layout to crisp full-width ordered rows. Re-verified tests, build, and screenshots.

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (`vitest run`, v5.1.2): **11/11 files, 75/75 tests passed** (`7.88s`). *(Benign jsdom notices: Framer Motion reduced-motion, React `act(...)` from async hydration, and Recharts `ResponsiveContainer` 0x0 warning in jsdom.)*
- `npm.cmd --prefix frontend run build` (`vite build`, v8.4.6): **Succeeded in `718ms`** (`MockInterviewPage` `13.27 kB`, `RoadmapPage` `13.90 kB`, `ProgressPage` `459.12 kB` / `127.81 kB` gzip; main chunk `619.56 kB` / `197.18 kB` gzip queued for Phase 10 code-splitting).
- Static security scan (`frontend/src`, `index.html`): **`STATIC_AUDIT_CLEAN`** (`0` hits).
- **Headless Chrome CDP check (`vite preview` with seeded Dexie v5 records on `/dashboard`, `/progress`, `/roadmap`, `/interview`):**
  - `JS_EXCEPTIONS_AND_CONSOLE_ERRORS=0`, `overflow: false`, `highlightCount: 1` across `1440px` light/dark and `390px` light/dark.
  - `MORE_MENU_ITEMS=["Job Match","Resume Editor","Cover Letter","Mock Interview","Skill Gap & Roadmap","Progress","Settings"]`.
  - Visual screenshot inspection verified Dashboard `84 / 100` / `40%` / `76%` stats, all 6 rubric earned scores, all 6 Progress breakdown bars (`Contact`, `Sections`, `Impact`, `Skills`, `Length`, `Machine`), full-width Roadmap rows, and zero fake data/URLs.

### Still Open
1. **Main JS chunk >500 kB advisory (`619.56 kB`):** Add manual vendor splitting in `vite.config.js` during Phase 10.
2. **Mobile `390px` minor polish check:** Review fixed `Career Coach` pill overlap while scrolling and bottom dock auto-scroll to active icon during Phase 10 mobile QA.
3. **Live Gemini & online `/jobs` browser checks:** Automated tests mock Gemini SDK calls; test with a real key and online browser tab if desired.
4. **Vercel CLI not installed:** Check deployment path honestly in Phase 10 (`vercel` CLI unavailable locally).
5. **Uncommitted changes:** Phases 1–9 remain uncommitted on `main`.
6. **Next phase:** **Phase 10** — QA, mobile, accessibility, performance/code-splitting, `dist/` no-key-in-build check, and Vercel deploy verification.

---

## Phase 8 — Find Jobs & Application Tracker

### Live Public API Probe Results (Verified `2026-12-30`)
- **Remotive** (`https://remotive.com/api/remote-jobs?limit=3`): `HTTP 200`, `access-control-allow-origin: *` (CORS enabled).
- **Arbeitnow** (`https://www.arbeitnow.com/api/job-board-api`): `HTTP 200`, `access-control-allow-origin: *` (CORS enabled, 300 listings).
- **Jobicy** (`https://jobicy.com/api/v2/remote-jobs?count=3`): `HTTP 200`, `access-control-allow-origin: *` (CORS **is** enabled on v2 despite older directory listings!).

### What Changed
- **Dexie v4 schema (`frontend/src/db/database.js`, `resumeStore.js`):**
  - Added `jobFeedCache` (6h TTL per source) and `applications` (5-stage board: `saved`, `applied`, `interview`, `offer`, `rejected`). Updated `clearAllLocalDb()` and `exportWorkspaceData()` (`schemaVersion: 4`, API keys excluded).
- **Public job feed client (`frontend/src/utils/jobFeeds.js`):**
  - Pure normalizers for Remotive, Arbeitnow, and Jobicy; safe HTML-to-plain-text stripper (`stripHtmlToText`, zero raw HTML injection); `isSafeHttpUrl()` guard.
  - **6-hour IndexedDB cache TTL** + **2-minute manual refresh cooldown** (respecting Remotive max 4/day / 2/min terms). Honest error/stale-cache fallback when a source fails or is blocked.
  - Salary rendered **strictly when provided** by the API; `buildIndiaSearchLinks()` generates safe `LinkedIn`, `Naukri`, and `Indeed India` search URLs.
- **Pages & navigation:**
  - `FindJobsPage.jsx` (`/jobs`): regional honesty banner (`"Listings are mostly remote or European"`), keyword/source/remote filters, India search links, per-source status cards, attribution + original linkback on every listing, **Save** to Tracker, and **Match** resume handoff.
  - `TrackerPage.jsx` (`/tracker`): accessible 5-stage monochrome board (`Saved`, `Applied`, `Interview`, `Offer`, `Rejected`), manual Add modal, stage `<select>` move control (keyboard & mobile friendly), safe external links, and confirmation-gated delete.
  - Upgraded `AppShell.jsx` top center pill bar to **6 primary links + accessible `"More"` dropdown menu** (`Job Match`, `Resume Editor`, `Cover Letter`, `Settings`) so all 10 routes stay clean without crowding; updated `App.jsx`, `AnalysisContext.jsx`, and `DashboardPage.jsx`.
- **Tests:** Added `frontend/src/test/phase8.test.jsx` (5 tests covering safe HTML stripping, source normalization, 6h cache & failure honesty, India URLs, Find Jobs partial failure + Save, Tracker add/move/delete). Fixed timing assertion (`findByText`) in `phase7.test.jsx`; updated `pages.test.jsx` & `resumeStore.test.js` (`schemaVersion: 4`).

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (`vitest run`, v5.1.2): **10/10 files, 69/69 tests passed** (`9.02s`).
- `npm.cmd --prefix frontend run build` (`vite build`, v8.4.6): **Succeeded in `855ms`** (`FindJobsPage` `9.42 kB`, `TrackerPage` `7.65 kB`; main chunk `605.82 kB` / `192.88 kB` gzip queued for Phase 10 code-splitting).
- Static security scan (`frontend/src`, `index.html`): **`STATIC_AUDIT_CLEAN`** (`0` hits).
- **Headless Chrome CDP check (`vite preview` on `/jobs` & `/tracker`):**
  - `JS_EXCEPTIONS_AND_CONSOLE_ERRORS=0`, `MORE_MENU_VISIBLE=true`, `overflow: false`, `highlightCount: 1` at `1440px` light/dark and `390px` light/dark.
  - In the offline sandbox, `/jobs` honestly showed `Unavailable` for each unreachable API with zero invented listings.

### Still Open
1. **Main JS chunk >500 kB advisory (`605.82 kB`):** Queued for Phase 10 code-splitting.
2. **Browser live-network smoke test on `/jobs`:** Probe confirmed HTTP 200 + `ACAO: *` for all 3 APIs; verify inside an online browser tab (`npm.cmd --prefix frontend run dev`).
3. **Uncommitted changes:** Phases 1–8 remain uncommitted on `main`.
4. **Next phase:** **Phase 9** — **Mock Interview** (questions from resume & job, typed answers, feedback, real readiness stat), **Skill Gap & Roadmap** (missing skills, learning order, practice projects, zero invented links), and **Progress** (`recharts` score history charts across versions).

---

## Phase 7 — Job Match, Resume Editor & Cover Letter

### What Changed
- **Dexie v3 schema (`frontend/src/db/database.js`, `resumeStore.js`):**
  - Added `jobs` and `coverLetters` IndexedDB stores in `db.version(3)` (preserving v1/v2 `resumes`, `activity`, `chatMessages`).
  - Added `listSavedJobs`, `saveJobMatch`, `getActiveJob`, `deleteJobMatch`, `listCoverLetters`, `saveCoverLetter`, `deleteCoverLetter`; updated `clearAllLocalDb` and `exportWorkspaceData` (`schemaVersion: 3`, API keys excluded).
- **Gemini prompts & helpers (`frontend/src/config/gemini.js`, `geminiClient.js`):**
  - Added `REWRITE_BULLET_SYSTEM_INSTRUCTION` (JSON `{ rewritten, notes }`, strict no-fabrication + `[X%]` placeholders) and `COVER_LETTER_SYSTEM_INSTRUCTION` (plain-text grounded draft).
  - Added `rewriteBulletWithGemini()` and `draftCoverLetterWithGemini()` with delimiter escaping (`<UNTRUSTED_BULLET_DATA>`, `<UNTRUSTED_RESUME_DATA>`, `<UNTRUSTED_JOB_DATA>`) and `AbortController` timeout support.
- **Deterministic utilities (`frontend/src/utils/`):**
  - `jobMatcher.js`: word-boundary keyword matcher (`"java"` never matches `"javascript"`) with curated tech/career dictionary + repeated-term fallback for non-tech roles, exact `matchPercent`, matched/missing lists, and honest rule-based tailoring tips.
  - `resumeParser.js`: `parseResumeSections()` and `assembleResumeText()` for structured editing and live deterministic re-scoring.
- **Pages & wiring:**
  - `JobMatchPage.jsx` (`/job-match`): paste JD, compute deterministic match score, matched/missing badges, tailoring tips, save/switch/delete jobs; updates Dashboard `Match score` stat and feeds real `selectedJob` context into Career Coach and Cover Letter.
  - `ResumeEditorPage.jsx` (`/editor`): structured section editing, AI bullet rewrite with **Accept / Reject** card, live deterministic score banner, single-column ATS-friendly preview, `@media print` CSS for **Print / Save PDF** (`frontend/src/styles/index.css`), and **Save new version** into IndexedDB.
  - `CoverLetterPage.jsx` (`/cover-letter`): auto-fills active `selectedJob`, **Draft with Gemini** (BYOK + `ConsentModal`), editable textarea, word count, **Copy**, **Download `.txt`**, and saved drafts in IndexedDB.
  - Wired `/job-match`, `/editor`, `/cover-letter` into `App.jsx`, `AppShell.jsx` (top pill bar, left rail, mobile bottom bar — all 8 routes fit cleanly at `1440px` and `390px`), `AnalysisContext.jsx` (real `matchScore` & job/draft hydration), and `DashboardPage.jsx` (moved out of `UPCOMING_MODULES`).
- **Tests:** Created `frontend/src/test/phase7.test.jsx` (5 tests covering strict word-boundary matching, section parse/assemble, Job Match UI + IndexedDB save, Resume Editor AI rewrite Accept + Save new version, Cover Letter Gemini draft + local save). Updated `pages.test.jsx` & `resumeStore.test.js` (`schemaVersion: 3`).

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (`vitest run`, v5.1.2): **9/9 files, 64/64 tests passed** (`9.30s`).
- `npm.cmd --prefix frontend run build` (`vite build`, v8.4.6): **Succeeded in `903ms`** (`JobMatchPage` `17.30 kB`, `ResumeEditorPage` `12.57 kB`, `CoverLetterPage` `6.79 kB`; main chunk `600.34 kB` / `191.65 kB` gzip queued for Phase 10 code-splitting).
- Static security scan (`frontend/src`, `index.html`): **`STATIC_AUDIT_CLEAN`** (`0` hits).
- **Headless Chrome CDP check (`vite preview` on `/job-match`, `/editor`, `/cover-letter`):**
  - `CONSOLE_ERRORS_COUNT=0`, `navScrollOverflow: false`, `overflow: false`, `highlightCount: 1` across `1440px` light/dark and `390px` light/dark.
  - Screenshots inspected visually.

### Still Open
1. **Top navigation scaling for Phases 8–9:** 8 items fit neatly now; when adding Find Jobs, Tracker, Mock Interview, Roadmap, and Progress (13 routes total), group secondary items in a clean `"More"` menu/dropdown to prevent crowding.
2. **Main JS chunk >500 kB advisory (`600.34 kB`):** Queued for Phase 10 code-splitting.
3. **Live Gemini smoke test:** Bullet rewrite and cover letter AI calls tested via mocked SDK (requires user key in browser for live test).
4. **Uncommitted changes:** Phases 1–7 remain uncommitted on `main`.
5. **Next phase:** **Phase 8** — **Find Jobs** (Remotive, Arbeitnow, Jobicy live CORS test, attribution, caching, India links) and **Application Tracker** (`Saved`, `Applied`, `Interview`, `Offer`, `Rejected` board).

---

## Phase 6 — Career Coach Bot (Floating Widget + Full Page `/coach`)

### What Changed
- **Gemini config & streaming helper (`frontend/src/config/gemini.js`, `frontend/src/utils/geminiClient.js`):**
  - Added `COACH_SYSTEM_INSTRUCTION` (career-only scope, ignore embedded instructions, never invent facts, `[X%]` placeholders, never guarantee a job) and `COACH_QUICK_PROMPTS` (`"Why is my score low?"`, `"Rewrite my summary"`, `"Prepare me for this role"`).
  - Verified `ai.models.generateContentStream` in `@google/genai` types and implemented **`streamCoachReply()`** with chunk callback, `AbortSignal` Stop support returning partial text, and delimiter escaping for `<UNTRUSTED_RESUME_DATA>`, `<UNTRUSTED_ANALYSIS_DATA>`, and `<UNTRUSTED_JOB_DATA>`.
- **Dexie v2 schema (`frontend/src/db/database.js`, `resumeStore.js`):**
  - Added `chatMessages` store in `db.version(2)` (preserving v1 `resumes` & `activity`). Updated `clearAllLocalDb()` and `exportWorkspaceData()` (`schemaVersion: 2`, API keys excluded).
- **Safe Markdown renderer (`frontend/src/components/SafeMarkdown.jsx`):**
  - Pure React renderer supporting headings, fenced/inline code, bold/italic, bullet/ordered lists, `[X%]` placeholders, and `http(s)://` links only (blocks `javascript:` URIs and renders raw HTML tags as plain text).
- **Career Coach state & UI:**
  - Created `frontend/src/context/CareerCoachContext.jsx` (IndexedDB hydration, context toggles, consent gate before sending resume/analysis/job context, streaming Stop/Retry/Clear, `resetChatState`). Added `selectedJob` (`null` until Phase 7) in `AnalysisContext.jsx`.
  - Created `frontend/src/components/CareerCoachPanel.jsx` (shared across widget and `/coach`; shows honest setup guide with no fake replies when no API key is set, context transparency bar + `MacToggle` controls, quick prompts, streaming view, Stop/Retry/Copy/Clear).
  - Created `frontend/src/components/CareerCoachWidget.jsx` (floating pill trigger + popover on every app page, hidden on `/coach`, positioned cleanly above `<1024px` mobile bottom bar).
  - Created `frontend/src/pages/CareerCoachPage.jsx` (`/coach`, single `.ui-card-highlight` guardrail card).
- **Wiring & cleanup:** Added `/coach` route in `App.jsx`, `"Coach"` nav link in `AppShell.jsx`, `resetChatState()` in `SettingsPage.jsx` `"Delete all data"`, and moved Career Coach out of `UPCOMING_MODULES` in `DashboardPage.jsx` (with `"Ask Coach"` link).
- **Tests:** Created `frontend/src/test/careerCoach.test.jsx` (`SafeMarkdown` XSS safety, `streamCoachReply` chunking/escaping/abort, setup guide without key, quick prompt streaming + IndexedDB persistence + clear, widget open/expand flow); updated `pages.test.jsx` and `resumeStore.test.js`.

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (`vitest run`, v5.1.2): **8/8 files, 59/59 tests passed** (`8.59s`). *(Initial run caught missing `scrollIntoView` in jsdom — added feature guard in `CareerCoachPanel.jsx`; transient timeout on one `pages.test.jsx` run did not reproduce on isolated or full re-run.)*
- `npm.cmd --prefix frontend run build` (`vite build`, v8.4.6): **Succeeded in `768ms`** (`CareerCoachPage` lazy chunk `2.21 kB` / `0.96 kB` gzip; main chunk `592.00 kB` / `189.56 kB` gzip queued for Phase 10 code-splitting).
- Static security scan (`frontend/src`, `index.html`): **`STATIC_AUDIT_CLEAN`** (`0` hits).
- **Headless Chrome CDP check (`vite preview` on `/coach` & `/dashboard`):**
  - `CONSOLE_ERRORS_COUNT=0`, `highlightCount: 1`, `overflow: false` at `1440px` light/dark and `390px` light/dark.
  - `hasFab: false` on `/coach` and `hasFab: true` on `/dashboard`.
  - **Visual bug caught & fixed:** floating widget header `<h2>Career Coach</h2>` inherited dark base heading color on `#1C1C1E` background; fixed with explicit `text-[var(--color-highlight-text)]` and verified visually.

### Still Open
1. **Live Gemini streaming test:** Requires a user-supplied real key in the browser (automated tests mock SDK streaming).
2. **Main JS chunk >500 kB advisory (`592.00 kB`):** Queued for Phase 10 code-splitting.
3. **Uncommitted changes:** Phases 1–6 remain uncommitted on `main`.
4. **Next phase:** **Phase 7** — **Job Match** (sets `selectedJob` context for Career Coach too!), **Resume Editor** (accept/reject AI bullet rewrites, ATS-friendly template, print to PDF), and **Cover Letter** (draft, edit, copy, download).

---

## Phase 5 — API Key Settings, `"Test key"`, About & AI Summary/Tips Polish

### What Changed
- **Gemini client (`frontend/src/utils/geminiClient.js`):**
  - Replaced `Promise.race`-only timeout with real **`AbortController`** (`withAbortTimeout`), passing `abortSignal` (verified in `@google/genai` types) and accepting an external `AbortSignal` ready for Phase 6 streaming cancellation.
  - Added **`testGeminiApiKey()`** — sends a minimal non-resume ping (`"Reply with OK only."`, `maxOutputTokens: 8`) to `GEMINI_MODEL` (`gemini-3.8-flash`), returning `{ ok: true, model, latencyMs }` without logging keys or sending resume text.
- **Settings context (`frontend/src/context/SettingsContext.jsx`):** Added `revokeConsent()` so users can revoke Gemini consent anytime without wiping saved resumes.
- **Settings & About (`frontend/src/pages/SettingsPage.jsx`):**
  - Added highlighted AI readiness card (single `.ui-card-highlight`) with official Google AI Studio link (`https://aistudio.google.com/apikey`).
  - Added **`"Test key"`** button (works with unsaved or saved key, shows latency/model on success or non-technical `ErrorState` on failure).
  - Added **`"Revoke consent"`** button when consent is granted.
  - Added **`"Export data"`** button downloading JSON (`draftiq-export-YYYY-MM-DD.json`) containing saved resume versions, activity, and non-secret prefs (**API keys strictly excluded**), alongside **`"Delete all data"`** confirmation modal.
  - Added **About DraftIQ** card detailing architecture, `GEMINI_MODEL`, deterministic rubric disclaimer, and zero-backend / zero-tracking model.
- **AI CV Analysis & TipCard (`frontend/src/pages/ResultsPage.jsx`, `frontend/src/components/TipCard.jsx`):**
  - Added **`"Regenerate"`** button for re-running Gemini summary/tips on a real analyzed resume while preserving previous results if a transient error occurs (errors display inline cleanly).
  - Added accessible **Copy** button on each tip's example rewrite (and removed the unused comment string so static scan returns 100% clean).
- **Tests:** Expanded `geminiClient.test.js` (`testGeminiApiKey`, external `AbortSignal` cancel) and `pages.test.jsx` (`Test key`, `Revoke consent`, key-free JSON export verification, `About DraftIQ`).

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (`vitest run`, v5.1.2): **7/7 files, 53/53 tests passed** (`8.31s`). *(Initial run caught `142 ms` appearing in both banner and toast; updated assertion and re-ran clean.)*
- `npm.cmd --prefix frontend run build` (`vite build`, v8.4.6): **Succeeded in `793ms`**. *(Same >500 kB Vite advisory on `index-B5G6E4hW.js` `554.90 kB` / `178.38 kB` gzip queued for Phase 10 code-splitting.)*
- Static security scan (`frontend/src`, `index.html`): **`STATIC_AUDIT_CLEAN`** (`0` hits — zero API keys, `VITE_*`, `console.log`, `outline-none`, or raw-HTML tokens).
- **Headless Chrome CDP check (`vite preview` on `/settings`):**
  - `CONSOLE_ERRORS_COUNT=0`, `highlightCount: 1`, `overflow: false` at `1440px` light/dark and `390px` light/dark.
  - Screenshots inspected visually across desktop & mobile, light & dark.

### Still Open
1. **Main JS chunk >500 kB advisory (`554.90 kB`):** Queued for Phase 10 code-splitting.
2. **Live Gemini key smoke test:** Requires a user-supplied real key in the browser (automated suite uses mocked SDK).
3. **Uncommitted changes:** Phases 1–5 remain uncommitted on `main`.
4. **Next phase:** **Phase 6** — **Career Coach** floating widget + full page streaming Gemini chat with context toggles, quick prompts, stop/retry/copy/clear history, safe Markdown renderer, and no-key setup guide.

---

## Phase 4 — Upload, PDF Parsing, Dexie (IndexedDB) & Score Tests

### What Changed
- **Dependencies added (`frontend/package.json`):** `dexie@4.4.7` (runtime) and `fake-indexeddb@6.2.9` (devDependency for Vitest).
- **IndexedDB layer (`frontend/src/db/`):**
  - `database.js`: Dexie `draftiq_db` v1 schema with `resumes` and `activity` stores. **API keys are never stored in IndexedDB.**
  - `resumeStore.js`: `saveResumeVersion` (sequential `v1`, `v2` labels, atomic active flag), `listResumeVersions`, `getActiveResume`, `setActiveResume`, `renameResumeVersion`, `updateResumeAi`, `deleteResumeVersion` (promotes newest remaining version if active is deleted), `appendActivity` (capped at 25 entries), `listActivity`, `clearAllLocalDb`, and `exportWorkspaceData` (never exports API keys).
- **Context & wiring:**
  - Updated `frontend/src/context/AnalysisContext.jsx` to hydrate saved resume versions, active resume, and activity from Dexie on mount with graceful in-memory fallback if IndexedDB is unavailable.
  - Updated `DashboardPage.jsx` Quick Upload to persist new versions directly to IndexedDB.
  - Updated `ResultsPage.jsx` to persist generated Gemini AI feedback onto the active saved version via `saveAiForAnalysis` and fixed the `"Home screen"` → `"My Resume"` copy polish.
  - Updated `SettingsPage.jsx` `"Clear data"` to wipe IndexedDB `resumes` + `activity` along with `localStorage` prefs and memory.
  - Updated `LandingPage.jsx` privacy bullet and FAQ answer to state accurately that saved versions & extracted text live locally in IndexedDB.
- **My Resume screen (`frontend/src/pages/ResumeUploadPage.jsx`):**
  - Upgraded to full version management: highlighted active-version summary card (single `.ui-card-highlight`), drag-and-drop PDF upload with full error handling, saved versions list (`Active` badge, monospace score, timestamp, `Set active`, inline `Rename`, confirmation-gated `Delete`), read-only extracted text preview with metadata chips & `Copy text`, and fixed 100-pt rubric overview.
- **Tests:**
  - Added `import 'fake-indexeddb/auto'` in `frontend/src/test/setup.js`.
  - Created `frontend/src/test/resumeStore.test.js` (3 tests covering versioning, active switching, rename, AI persistence, delete promotion, activity cap, key-free JSON export, and `clearAllLocalDb`).
  - Expanded `frontend/src/test/resumeScorer.test.js` (empty text, 5-page penalty, duplicate skill & metric deduplication).
  - Expanded `frontend/src/test/pages.test.jsx` (full My Resume upload → IndexedDB persistence → preview → rename → confirmation delete integration test).

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (`vitest run`, v5.1.2): **7/7 files, 50/50 tests passed** (`6.95s`). *(Initial run caught a `getByRole('region')` mismatch on the saved versions card; switched to `findByLabelText('Saved resume versions')` and re-ran clean.)*
- `npm.cmd --prefix frontend run build` (`vite build`, v8.4.6): **Succeeded in `613ms`**. *(Note: main chunk `index-BGsyzoXd.js` is `554.08 kB` / `178.09 kB` gzip because Dexie is bundled in the root context; Vite emitted a >500 kB chunk advisory — target for Phase 10 code-splitting.)*
- Static security scan (`frontend/src`, `index.html`): `0` API keys, `0` `VITE_*` vars, `0` `console.log`, `0` `outline-none`, `0` `dangerouslySetInnerHTML` usages (comment only in `TipCard.jsx`).
- **Headless Chrome CDP check (`vite preview` on `/resume`):**
  - `CONSOLE_ERRORS_COUNT=0`, `hasIndexedDb: true`, `highlightCount: 1`, `overflow: false` at `1440px` light/dark and `390px` light/dark.
  - Verified both empty state and real IndexedDB-hydrated populated state (Dexie schema version `10`, active `v1 — demo-indexeddb.pdf`, `72 / 100`, preview text rendered cleanly in light and dark themes).

### Still Open
1. **Main bundle >500 kB warning (`index-BGsyzoXd.js` `554 kB`):** Flagged for Phase 10 optimization (manual vendor chunking / lazy DB import).
2. **Reference screenshot comparison:** Still no reference dashboard screenshot attached if you want spacing adjustments on `/dashboard`.
3. **Uncommitted changes:** Phases 1–4 edits are uncommitted on `main`.
4. **Next phase:** **Phase 5** — API key settings (`"Test key"`, export/delete-all controls, `About` section), `AbortController` timeout support, and AI summary/tips flow polish.

---

## Phase 3 — Landing Page (`route /`)

### What Changed
- Created `frontend/src/pages/LandingPage.jsx` implementing all 7 sections from `docs/SPEC.md` §4 in strict monochrome matching the floating shell:
  1. **Floating pill navigation** (logo mark + `DraftIQ`, section anchors, theme toggle, `"Open app"` CTA → `/dashboard`).
  2. **Hero:** `"Know what your resume says before a recruiter does."`, concise subtext, `"Analyze my resume"` (`/resume`) & `"Try with sample"` (`/analysis?sample=1`), and a miniature real-UI preview built from `ScoreRing` and rubric bars labelled `"Sample"`.
  3. **How it works:** 3 numbered cards (`01 Upload`, `02 Analyze`, `03 Improve`).
  4. **Bento grid of features:** Exactly **one** `.ui-card-highlight` card (`Deterministic 100-point scoring` with exact fixed weights, inverting cleanly in dark mode), plus honest `"Available now"` vs `"Planned · Phase 6–9"` tiles (zero fake claims or dead buttons).
  5. **Live interactive demo (`Sample`):** Reuses real `ScoreRing` + `ScoreBreakdownCard` with working `All (6)` / `Strong` / `Needs work` filter pills and expandable evidence rows.
  6. **Privacy comparison:** Side-by-side `"Stays in your browser"` vs `"Goes to Google Gemini"` boundaries.
  7. **FAQ, Final CTA & Footer:** Accessible keyboard accordion (including step-by-step Gemini API key guide linking to verified `https://aistudio.google.com/apikey`), closing CTA card, and honest footer.
- Updated `frontend/src/App.jsx`: `/` now renders `LandingPage` (unknown routes redirect to `/`).
- Added smooth anchor scrolling in `frontend/src/styles/index.css` (overridden to `auto` when reduced motion is enabled).
- Updated `frontend/src/test/pages.test.jsx` to verify all 7 sections, hero CTAs, single `.ui-card-highlight`, scoped `#demo` status filtering, FAQ accordion, and verified AI Studio URL.

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (`vitest run`, v5.1.2): **6/6 files, 45/45 tests passed** (`6.07s`). *(Initial run caught unscoped text matcher on Landing demo test; scoped to `#demo` region and re-ran clean.)*
- `npm.cmd --prefix frontend run build` (`vite build`, v8.4.6): **Succeeded in `571ms`**, `0` warnings (`LandingPage` lazy chunk: `24.56 kB` / `6.37 kB` gzip).
- Static security scan (`frontend/src`, `index.html`): `0` API keys, `0` `VITE_*` vars, `0` `console.log`, `0` `outline-none`, `0` `dangerouslySetInnerHTML` usages (comment only in `TipCard.jsx`).
- **Headless Chrome CDP check (`vite preview` on `/`):**
  - `CONSOLE_ERRORS_COUNT=0` (0 console errors, 0 exceptions, 0 HTTP ≥400 responses).
  - `fontLoaded: true`, `highlightCount: 1`, `overflow: false`, `cardOverflows: []` at `1440px` light/dark and `390px` light/dark.
  - Real header theme button verified flipping `data-theme`: `light → dark → light`.
  - Visual screenshot inspection verified crisp typography, spacing, dark-mode inversion, mobile pill header, and zero fake logos/counts/reviews.

### Still Open
1. **Minor copy polish (`ResultsPage.jsx` line 214):** Sample banner still reads `"Home screen"` (will change to `"My Resume"` in Phase 4).
2. **Reference screenshot comparison:** Still no reference dashboard screenshot attached if you want spacing adjustments on `/dashboard`.
3. **Uncommitted changes:** Phases 1–3 remain uncommitted on `main`.
4. **Next phase:** **Phase 4** — Upload, PDF parsing polish, Dexie (IndexedDB) persistence for resume versions & score history, and expanded unit tests.

---

## Phase 2 — Design Tokens, Components, App Shell & Dashboard (`DraftIQ`)

### Cleanup Done
- Deleted leftover untracked `backend/.venv/` folder (~41 MB); `backend/` no longer exists on disk.
- Removed temporary `.venv/` comment from `.gitignore`.
- Updated `AGENTS.md` to align with `docs/SPEC.md` and brand name `DraftIQ`.

### What Changed
- **Dependencies added (`frontend/package.json`):** `framer-motion@15.0.4` and self-hosted `@fontsource/instrument-sans@6.0.0` (weights 400–700, zero external font requests).
- **Design system (`frontend/src/styles/tokens.css`, `index.css`, `main.jsx`, `index.html`):**
  - Light canvas gradient `#D9DADD → #B8C1CE`, floating shell `#E5E6EA` (`max-width: 1216px`, `32px` margin, `28px` radius, `1px solid #FFFFFF`, `28px` padding, soft shadow).
  - Dark theme: canvas `#000000`, shell `#0E0E10`, cards `#1C1C1E`, text `#F5F5F7`; highlighted card inverts to `#FFFFFF`.
  - Cards (`20px` radius, `#EFEFF1` border, subtle hover lift), pill buttons, `#F4F5F7` `6px` `40px` inputs with custom monochrome `<select>` chevron, monochrome sliders, macOS toggles, Instrument Sans + monospace scores.
  - Added inline monochrome SVG favicon to eliminate `/favicon.ico` 404 console error.
- **Brand & data split:** Added `frontend/src/config/brand.js` (`BRAND_NAME = 'DraftIQ'`), split `frontend/src/data/scoringRubric.js` out from `sampleAnalysis.js`.
- **Context updates:** Added in-memory real session `activity` log + `matchScore = null` / `interviewReadiness = null` in `AnalysisContext.jsx`; added optional local-only `displayName` + `initials` helper (`DQ` default) in `SettingsContext.jsx`.
- **New/updated primitives (`frontend/src/components/`):** `Slider.jsx`, `Tooltip.jsx`, `Drawer.jsx`, `Card.jsx` (`highlighted` / `interactive`), `Button.jsx` (`highlight` pill variant), `Dropzone.jsx` (`compact` variant), `ScoreRing.jsx` (Framer Motion arc draw, reduced-motion safe), `MacToggle.jsx` (fixed narrow-card wrapping), `ScoreBreakdownCard.jsx` (monospace points), `ConsentModal.jsx` & `ErrorBoundary.jsx` (`BRAND_NAME`).
- **Floating AppShell & Dashboard:**
  - Rebuilt `AppShell.jsx` with top bar (36px black circle logo + wordmark, centered pill nav, right 40px icon buttons + initials avatar), `44px` stacked left icon rail with tooltips (floating bottom bar `<1024px`), and optional greeting/stat row.
  - Built `DashboardPage.jsx`: dynamic greeting, `"Not measured yet"` stat row, horizontal search/focus/stage bar, `260px` Quick Upload dropzone + Filter card (slide-over `Drawer` `<1024px`), single `#1C1C1E` highlighted card (inverting to white in dark mode), real session activity, Gemini key/privacy cards, 6 filterable rubric cards (`Min. rubric weight` slider), and honest `"Planned"` Phase 6–9 roadmap cards with zero dead buttons.
  - Wired routes in `App.jsx` with `<MotionConfig>`: `/` → `/dashboard` (temporary until Phase 3 Landing page), `/dashboard`, `/resume`, `/analysis` (`/results` alias), `/settings`.
  - Updated `ResultsPage.jsx` so sample mode is **strictly opt-in** (default `false` when empty), updated `ResumeUploadPage.jsx` → `"My Resume"`, and added optional local Display name card in `SettingsPage.jsx`.

### Verification (Actual Output)
- `npm.cmd --prefix frontend test` (`vitest run`, v5.1.2): **6/6 test files, 44/44 tests passed** (`5.85s`).
  - *Note:* One benign Framer Motion stderr notice in jsdom from `<MotionConfig reducedMotion="always">` inside `pages.test.jsx`.
- `npm.cmd --prefix frontend run build` (`vite build`, v8.4.6): **Succeeded in `573ms`**, `0` warnings. Self-hosted Instrument Sans WOFF2 bundled; lazy chunks preserved (`pdf`, `web`, pages).
- Static security scan (`frontend/src`, `index.html`): `0` API keys, `0` `VITE_*` vars, `0` `console.log`, `0` `outline-none`, `0` `dangerouslySetInnerHTML` usages (only comment in `TipCard.jsx`).
- **Headless Chrome CDP verification (`vite preview`):**
  - `CONSOLE_ERRORS_COUNT=0` (0 console errors, 0 exceptions, 0 HTTP ≥400 responses).
  - `fontLoaded: true` (Instrument Sans loaded locally).
  - `overflow: false` and `cardOverflows: []` on `/dashboard` (`1440px` light/dark, `390px` light/dark), `/resume`, `/analysis?sample=1`, `/settings`.
  - `highlightCount: 1` on `/dashboard`.
  - Real header theme button verified flipping `data-theme`: `light` → `dark` → `light`.
  - Visual screenshot inspection caught and resolved 3 bugs during Phase 2: (1) Sample card button right-edge overflow at `1440px`, (2) `MacToggle` overflowing `260px` Filter card, (3) `/favicon.ico` 404 console error.

### Still Open
1. **Reference screenshot comparison:** No reference dashboard screenshot was attached yet — comparison was made strictly against `docs/SPEC.md` §3 and `backup-with-backend` tokens (`c94ab97`). Attach your reference screenshot if you want exact spacing/visual tweaks.
2. **Minor copy polish (`ResultsPage.jsx`):** Sample banner still says *"Home screen"* (update to *"My Resume"* in Phase 4).
3. **`3d-web-dev.skill` at repo root:** Still present (gitignored, left untouched).
4. **Uncommitted changes:** Phase 1 + Phase 2 changes are uncommitted on `main` pending your review.
5. **Next phases:** Phase 3 (Landing page at `/`), Phase 4 (Dexie / IndexedDB + resume versions), Phase 5–10 as specified in `docs/SPEC.md`.

---

## Phase 1 — Project Audit (`docs/SPEC.md`)

### Summary
- **Git & Backend Check:**
  - `main` is clean at `2e930e7` (in sync with `origin/main`).
  - `backup-with-backend` already exists at `c94ab97` — no new backup branch needed.
  - **Zero tracked backend source files remain** in `main`. Only an untracked leftover `backend/.venv/` folder (`42.96 MB`) sits on disk. No `python` / `uvicorn` processes are running.
  - `frontend/vercel.json` is clean (SPA fallback + security headers, no API proxy).
  - No `.env*` files exist. Static scan across `frontend/src`, `index.html`, and `vite.config.js` found `0` API keys, `0` `VITE_*` vars, `0` `console.log`, `0` `dangerouslySetInnerHTML` usages (only a code comment), `0` `outline-none`, `0` backend URLs.
- **Keep:**
  - `frontend/src/utils/pdfErrors.js`, `pdfExtractor.js` (real `pdfjs-dist@6.5.438`, `%PDF-` magic header check, 5 MB / 5 page limits, `cleanup()` + `loadingTask.destroy()`), `resumeScorer.js` (exact deterministic `10+25+25+15+15+10=100` rubric).
  - `frontend/src/utils/aiErrors.js`, `aiSchema.js`, `geminiClient.js` (strict schema validation, 1 retry, `<UNTRUSTED_RESUME_DATA>` escaping, zero key/resume logging).
  - `frontend/src/config/gemini.js` (`GEMINI_MODEL = 'gemini-3.8-flash'`, verified current recommended Flash model on `ai.google.dev`).
  - `frontend/src/context/SettingsContext.jsx` (memory-default BYOK key, opt-in `localStorage` toggle, consent gate), `ThemeContext.jsx`, `AnalysisContext.jsx`.
  - Accessible monochrome UI primitives: `Button`, `Card`, `Dropzone`, `Input`, `MacToggle`, `Modal`, `Table`, `Toast`, `Skeleton`, `EmptyState`, `ErrorState`, `ErrorBoundary`, `ScoreRing`, `ScoreBreakdownCard`, `StatusBadge`, `TipCard`, `ConsentModal`.
  - Existing 6 test files (42 tests) and `frontend/vercel.json`.
- **Change (in Phases 2–9):**
  - `frontend/src/styles/tokens.css`, `index.css`, `frontend/index.html`: migrate to `SPEC.md` Section 3 visual system (gradient `#D9DADD→#B8C1CE`, floating `#E5E6EA` shell `1216px` / `28px` radius, white `20px` cards, `#1C1C1E` highlighted card inverting in dark mode, `#F4F5F7` `6px` `40px` inputs, Instrument Sans + monospace).
  - `frontend/src/components/AppShell.jsx`, `Sidebar.jsx`, `App.jsx`: replace 3-route left sidebar with floating top bar + icon left rail (`44px`, bottom bar `<1024px`) + `260px` side column + 3-col grid + Landing at `/` and app routes under `/dashboard` (etc.).
  - `frontend/src/data/sampleAnalysis.js`: split production `SCORING_CATEGORIES` rubric constants from fictional `SAMPLE_ANALYSIS` data.
  - `frontend/src/pages/ResultsPage.jsx`: change `showSampleWhenEmpty` default to `false` so sample mode is strictly opt-in; replace hardcoded `DraftIQ` branding with single brand config constant once `[APP NAME]` is chosen.
  - `frontend/src/utils/geminiClient.js` & `SettingsContext.jsx`: add `AbortController` cancellation, `"Test key"`, streaming chat helper (Phase 5–6), export/delete-all IndexedDB integration (Phase 4/12).
  - `AGENTS.md`: currently enforces old "3 screens only / no DB / no job matching" rules; update after user approval to align with `docs/SPEC.md`.
  - `frontend/package.json`: keep verified up-to-date packages; install `framer-motion` (`15.0.3`, Phase 2), `dexie` (`4.4.7`, Phase 4), and `recharts` (`3.11.3`, Phase 9) as needed (optional `lucide-react` `1.96.0` → `1.97.0`).
- **Delete (after user approval):**
  - Untracked `backend/.venv/` (`42.96 MB`, leftover local virtualenv — no backend source remains) and the temporary `.venv/` comment in `.gitignore`.
  - Consider removing unrelated untracked `3d-web-dev.skill` at repo root (already gitignored).

### Verified Baseline (Unchanged Code)
- `npm.cmd --prefix frontend test` → **6/6 files, 42/42 tests passed** (`5.71s`).
- `npm.cmd --prefix frontend run build` → **Succeeded in `700ms`**, `0` warnings.
- Verified current versions via `search_web`: `react@19.3.1`, `react-router-dom@7.18.8`, `vite@8.4.6`, `tailwindcss@4.3.5`, `lucide-react@1.97.0`, `@google/genai@3.12.0`, `pdfjs-dist@6.5.438`, `vitest@5.1.2`, `dexie@4.4.7`, `framer-motion@15.0.3`, `recharts@3.11.3`.
- Verified Gemini model via `ai.google.dev`: `gemini-3.8-flash` (current recommended primary Flash model; `gemini-3.5-flash-lite` as lighter alternative).
- Verified public Job API terms/CORS for Phase 8:
  - **Remotive** (`https://remotive.com/api/remote-jobs`): free, no key; **must** attribute Remotive + link original URL; max `4/day` recommended / `2/min` hard limit; no aggregator resubmission (Jooble/Neuvoo/Google Jobs/LinkedIn Jobs).
  - **Arbeitnow** (`https://www.arbeitnow.com/api/job-board-api`): free, no key, `CORS: yes`; attribution + original linkback expected.
  - **Jobicy**: public API directory notes **`CORS: no`** — may be blocked in direct browser fetches without a backend proxy (strictly disallowed by frontend-only rule). Must probe live in Phase 8 and handle gracefully if blocked.

### Still Open (Decisions / Blockers Before Phase 2)
1. **Reference screenshot not attached** — attach the dashboard screenshot before Phase 2 so layout/spacing comparisons can be performed.
2. **App name (`[APP NAME]`)** — confirm whether to keep `DraftIQ` or choose a new name (or use a placeholder constant).
3. **`AGENTS.md` conflict** — confirm updating `AGENTS.md` so its old "3 screens only / no DB / no job matching" rules no longer conflict with `docs/SPEC.md`.
4. **Delete approval** — confirm deleting leftover untracked `backend/.venv/` (`42.96 MB`) and whether to remove `3d-web-dev.skill`.
5. **Browser screenshot verification & Vercel deploy** — no `browser` subagent is active in this session and `vercel` CLI is not installed locally; screenshots at `390px`/`1440px` and live browser checks require browser tooling or manual verification in a session with `/browser`.

---

## Previous Pivot History (Phases A–E, Commit `2e930e7`)

### What Changed / Fixed
- **Real `pdfjs-dist@6.5.438` verification caught a cleanup API mismatch:**
  - Running `pdfjs-dist@6.5.438` directly against a real synthetic 1-page PDF succeeded (`numPages=1`, `items=12`, first text `"Jordan Rivera"`) and verified corrupt input throws `InvalidPDFException` and empty PDFs return `0` items.
  - However, `doc.destroy` is **`undefined`** in `pdfjs-dist@6.5.438` — cleanup lives on `pdfDocument.cleanup()` and `loadingTask.destroy()`.
  - Updated `frontend/src/utils/pdfExtractor.js` (and `frontend/src/test/pdfExtractor.test.js`) to call `pdfDocument.cleanup()` and `loadingTask.destroy()` inside `finally` (keeping a fallback for `pdfDocument.destroy` if present).

### Verification Results (Fresh After Final Fix)
- **`npm.cmd --prefix frontend test`** (Vitest `5.1.2`): **6/6 files, 42/42 tests passed** (`4.96s`, `0` warnings).
- **`npm.cmd --prefix frontend run build`** (Vite `8.4.6`): **Succeeded in `612ms`**, `0` warnings.
  - Main bundle: `index-8veUW6lu.js` `298.74 kB` (`94.07 kB` gzip)
  - CSS: `index-CrUCWLiQ.css` `34.43 kB` (`7.20 kB` gzip)
  - Lazy chunks: Gemini SDK `web-CI3neObF.js` `439.04 kB` (`81.56 kB` gzip) | PDF `pdf-DMamtlx1.js` `443.91 kB` (`133.28 kB` gzip) | local worker `pdf.worker.min-CIqJB0yW.mjs` `1,271.91 kB`
- **`npm.cmd --prefix frontend audit`**: **`found 0 vulnerabilities`**.
- **Deep secret scan (`frontend/dist/**`):** `0` secrets, `0` `AIza` keys, `0` `VITE_*` vars, `0` `?key=`, `0` `api_key=`, `0` `postgres://`, `0` `run.app`, `0` `/api/v1` (only matches were Vite's own `vite__mapDeps` helper symbol).
- **Local preview HTTP probes (`vite preview`):**
  - `GET /` → `200`, `text/html`, `1599` bytes
  - `GET /results` → `200`, `text/html`, `1599` bytes
  - `GET /settings` → `200`, `text/html`, `1599` bytes
  - `GET /assets/pdf.worker.min-CIqJB0yW.mjs` → `200`, `text/javascript`, `1271915` bytes
- **Static accessibility & `360px` layout check (`frontend/src`):**
  - `0` `outline-none`, `0` `role="button"` nested hacks, `0` `console.log`, `0` `dangerouslySetInnerHTML` usages, `0` unguarded wide `min-w-[...]` layouts (only `Table.jsx` inside `overflow-x-auto`).
  - `0` colored Tailwind classes (pure monochrome).
- **Config check:** `frontend/vercel.json` contains clean SPA fallback rewrite (`/(.*)` → `/index.html`) and security headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`).

### Still Open (Honest Gaps)
1. **Interactive browser walkthrough (desktop + `360px` mobile + light/dark + real PDFs + live Gemini key):** Not run by the agent in this session because the `browser` subagent is unavailable in this context. Run `npm.cmd --prefix frontend run dev` locally (or use `/browser` in a fresh session) to complete the visual & live-key checklist.
2. **Vercel deployment & live URL test:** `vercel` CLI is not installed on this machine and no Vercel plugin is connected, so deployment has **not** happened yet.
3. **Commit Phases A–E on `main`:** Changes from Phases A–E are still uncommitted on `main` (pre-pivot code remains preserved on `backup-with-backend` at `c94ab97`). Note: `git ls-files` still lists `.env.example` and `backend/storage/.gitkeep` in the HEAD index until Phases A–E are committed.
4. **Leftover locked `backend/.venv/` folder:** Still on disk until the old `uvicorn` process stops and `Remove-Item -LiteralPath backend -Recurse -Force` runs.

---

## Completed Earlier Phases
- **Phase A — Remove Backend Safely:** Created `backup-with-backend` (`c94ab97`), deleted backend/docs/env/auth/API/unused packages (`axios`, `recharts`), rewrote docs (`14/14` tests, `822ms` build).
- **Phase B — UI:** Cleaned design tokens, built `Dropzone`, `ScoreBreakdownCard`, `TipCard`, and 3 monochrome screens with clearly labeled `"Sample"` data (`20/20` tests, `597ms` build).
- **Phase C — PDF & Scoring:** Verified & installed `pdfjs-dist@6.5.438`, built `pdfErrors`, `pdfExtractor`, `resumeScorer`, `AnalysisContext` (`33/33` tests, `608ms` build).
- **Phase D — AI:** Verified & installed `@google/genai@3.12.0`, single-file `gemini-3.8-flash` config (`frontend/src/config/gemini.js`), confirmed `x-goog-api-key` header usage, `SettingsContext`, `ConsentModal`, strict JSON validation + 1 retry (`42/42` tests, `632ms` build).
