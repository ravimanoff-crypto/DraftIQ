/**
 * Fixed 100-point deterministic scoring rubric shared across Dashboard, Upload, and Analysis screens.
 * Never calculated by AI; same PDF always yields the exact same score.
 */
export const SCORING_CATEGORIES = [
  {
    id: 'contact',
    label: 'Contact details',
    max: 10,
    description: 'Name, email, phone, and optional portfolio or LinkedIn link.',
  },
  {
    id: 'sections',
    label: 'Required sections',
    max: 25,
    description: 'Summary, education, experience or projects, and skills headings.',
  },
  {
    id: 'impact',
    label: 'Action verbs and measurable results',
    max: 25,
    description: 'Strong lead verbs paired with concrete numbers, percentages, or outcomes.',
  },
  {
    id: 'skills',
    label: 'Skills clarity',
    max: 15,
    description: 'Clear, scannable grouping of tools, languages, and core skills.',
  },
  {
    id: 'readability',
    label: 'Length and readability',
    max: 15,
    description: 'Concise bullets, balanced page count, and easy scanning.',
  },
  {
    id: 'machine_readability',
    label: 'Machine readability',
    max: 10,
    description: 'Selectable PDF text with clean spacing and standard structure.',
  },
];
