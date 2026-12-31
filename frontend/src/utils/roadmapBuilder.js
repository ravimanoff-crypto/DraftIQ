/**
 * Local skill-gap learning order and hands-on practice project builder.
 * Strict honesty rule: ZERO invented external course URLs or fake links.
 */

const SKILL_META = {
  html: { stage: 1, category: 'Foundations', project: 'Build a semantic, keyboard-accessible portfolio page using only HTML5 landmarks and forms.' },
  css: { stage: 1, category: 'Foundations', project: 'Recreate a responsive 3-column dashboard grid using CSS Grid, Flexbox, and custom properties.' },
  javascript: { stage: 1, category: 'Foundations', project: 'Write a dependency-free task filter and localStorage persistence module with unit tests.' },
  git: { stage: 1, category: 'Foundations', project: 'Practice branching, interactive rebase cleanup, and writing a structured pull request checklist.' },
  sql: { stage: 1, category: 'Foundations', project: 'Model a 3-table app tracker schema and write 10 SELECT/JOIN/GROUP BY reporting queries.' },
  python: { stage: 1, category: 'Foundations', project: 'Build a small CLI CSV cleaner that validates rows, summarizes stats, and exports JSON.' },

  typescript: { stage: 2, category: 'Core stack', project: 'Convert a small React state module to strict TypeScript interfaces and discriminated unions.' },
  react: { stage: 2, category: 'Core stack', project: 'Build a searchable, filterable card grid with accessible modal and keyboard shortcuts.' },
  'next.js': { stage: 2, category: 'Core stack', project: 'Build a static documentation site with App Router layouts and dynamic route pages.' },
  'tailwind css': { stage: 2, category: 'Core stack', project: 'Implement a light/dark design token sheet with Tailwind CSS v4 utility composition.' },
  'node.js': { stage: 2, category: 'Core stack', project: 'Create a minimal REST JSON service with input validation, pagination, and clean error codes.' },
  fastapi: { stage: 2, category: 'Core stack', project: 'Build a typed CRUD API with Pydantic validation, health endpoint, and pytest tests.' },
  postgresql: { stage: 2, category: 'Core stack', project: 'Add indexes, foreign-key constraints, and explain-plan checks to a sample normalized schema.' },
  graphql: { stage: 2, category: 'Core stack', project: 'Expose read queries and one mutation with strict input schemas and error formatting.' },
  'rest apis': { stage: 2, category: 'Core stack', project: 'Consume a public read-only API with loading, empty, timeout, retry, and error states.' },
  accessibility: { stage: 2, category: 'Core stack', project: 'Audit a form-heavy page for focus order, ARIA roles, keyboard navigation, and WCAG AA contrast.' },

  vitest: { stage: 3, category: 'Testing & quality', project: 'Write unit + React Testing Library integration tests covering loading, error, and empty states.' },
  jest: { stage: 3, category: 'Testing & quality', project: 'Cover pure calculation logic and mocked async client error paths with Jest.' },
  playwright: { stage: 3, category: 'Testing & quality', project: 'Automate an end-to-end smoke test verifying upload, navigation, and mobile viewport layout.' },
  cypress: { stage: 3, category: 'Testing & quality', project: 'Write E2E specs verifying form validation, filtering, and persistence across reload.' },
  pytest: { stage: 3, category: 'Testing & quality', project: 'Add parametrized edge-case tests and fixtures for a core business-logic module.' },
  'automated testing': { stage: 3, category: 'Testing & quality', project: 'Combine fast unit tests with 2 critical-path UI integration tests in CI.' },
  'ci/cd': { stage: 3, category: 'Testing & quality', project: 'Set up a pipeline running lint, unit tests, and production build on every pull request.' },
  'github actions': { stage: 3, category: 'Testing & quality', project: 'Create a workflow running automated tests and build checks with dependency caching.' },

  docker: { stage: 4, category: 'Cloud & deployment', project: 'Write a multi-stage Dockerfile for a static web build and verify container startup locally.' },
  kubernetes: { stage: 4, category: 'Cloud & deployment', project: 'Author Deployment, Service, and readiness probe manifests for a local sample app.' },
  aws: { stage: 4, category: 'Cloud & deployment', project: 'Sketch an architecture diagram for static hosting, CDN, logging, and least-privilege IAM.' },
  azure: { stage: 4, category: 'Cloud & deployment', project: 'Compare static web app hosting, managed storage, and secrets management options.' },
  gcp: { stage: 4, category: 'Cloud & deployment', project: 'Document deployment flow, container build steps, and monitoring alerts for a small service.' },
  terraform: { stage: 4, category: 'Cloud & deployment', project: 'Define one small reproducible resource module with variables, outputs, and plan review.' },

  'system design': { stage: 5, category: 'Architecture & AI', project: 'Draft a 1-page design doc covering requirements, data flow, bottlenecks, and trade-offs.' },
  security: { stage: 5, category: 'Architecture & AI', project: 'Run a checklist over inputs, XSS vectors, secret storage, CORS, and error leakage.' },
  llms: { stage: 5, category: 'Architecture & AI', project: 'Build a schema-validated prompt pipeline with delimiter guards and explicit retry handling.' },
  rag: { stage: 5, category: 'Architecture & AI', project: 'Prototype chunking, local keyword retrieval, and citation grounding on plain text notes.' },
};

const STAGE_LABELS = {
  1: '1 · Foundations',
  2: '2 · Core Stack',
  3: '3 · Testing & Quality',
  4: '4 · Cloud & Deployment',
  5: '5 · Architecture & AI',
};

/**
 * Turns real missing keywords from an analyzed job into an ordered local learning roadmap.
 * Zero invented URLs or fabricated skill gaps.
 */
export function buildSkillRoadmap(missingKeywords = []) {
  if (!Array.isArray(missingKeywords) || missingKeywords.length === 0) return [];

  const unique = [...new Set(missingKeywords.map((s) => String(s || '').trim()).filter(Boolean))];

  const items = unique.map((skill, idx) => {
    const key = skill.toLowerCase();
    const meta = SKILL_META[key] || {
      stage: 2,
      category: 'Role-specific skill',
      project: `Build a small, self-contained demo project applying ${skill}, document trade-offs in a short README, and verify edge cases.`,
    };
    return {
      key,
      skill,
      stage: meta.stage,
      stageLabel: STAGE_LABELS[meta.stage] || '2 · Core Stack',
      category: meta.category,
      priority: idx < 3 ? 'High' : meta.stage <= 2 ? 'Medium' : 'Practice',
      project: meta.project,
    };
  });

  return items.sort((a, b) => a.stage - b.stage || a.skill.localeCompare(b.skill));
}
