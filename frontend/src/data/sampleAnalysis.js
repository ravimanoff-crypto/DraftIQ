export { MAX_PDF_PAGES, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from '../utils/pdfErrors';

/**
 * Fixed 100-point scoring rubric shared across Upload and Results screens.
 * Phase C computes real values deterministically in JavaScript using these weights.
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

/**
 * Strictly fictional preview data for Phase B UI review.
 * Clearly labeled "Sample" everywhere it is displayed.
 */
export const SAMPLE_ANALYSIS = {
  isSample: true,
  fileName: 'sample-resume-jordan-rivera.pdf',
  pageCount: 1,
  wordCount: 412,
  score: 78,
  breakdown: [
    {
      id: 'contact',
      label: 'Contact details',
      earned: 9,
      max: 10,
      status: 'strong',
      reason: 'Email, phone number, and GitHub URL were found. Adding a concise city/region line completes the header.',
      evidence: [
        'Jordan Rivera',
        'jordan.rivera@example.com',
        '(555) 014-8921',
        'github.com/jordan-rivera-example',
      ],
    },
    {
      id: 'sections',
      label: 'Required sections',
      earned: 22,
      max: 25,
      status: 'strong',
      reason: 'Experience, Projects, Education, and Skills headings are present. Summary is brief and could state target role more clearly.',
      evidence: [
        'Headings found: Summary, Experience, Projects, Education, Skills',
        'Summary length: 1 sentence (recommended 2–3 sentences)',
      ],
    },
    {
      id: 'impact',
      label: 'Action verbs and measurable results',
      earned: 16,
      max: 25,
      status: 'needs_work',
      reason: 'Most bullets open with action verbs, but only 2 of 7 bullets include a measurable number or outcome.',
      evidence: [
        'Action verbs detected: Built, Improved, Led, Designed, Maintained',
        'Measured bullets: "Reduced checkout page load time by 28%" and "Supported 12 internal staff users"',
        'Unmeasured example: "Worked on dashboard UI improvements and bug fixes"',
      ],
    },
    {
      id: 'skills',
      label: 'Skills clarity',
      earned: 12,
      max: 15,
      status: 'strong',
      reason: 'Technical tools are listed cleanly in one block, though grouping languages vs. frameworks improves quick scanning.',
      evidence: [
        'Skills listed (10): JavaScript, React, HTML, CSS, Tailwind, Git, Jest, Vite, REST APIs, Figma',
      ],
    },
    {
      id: 'readability',
      label: 'Length and readability',
      earned: 11,
      max: 15,
      status: 'needs_work',
      reason: 'Fits cleanly on 1 page (412 words), but two bullet points run over 3 lines and can be tightened.',
      evidence: [
        'Page count: 1 page • Word count: 412 words',
        'Longest bullet: 38 words (target roughly 12–24 words)',
      ],
    },
    {
      id: 'machine_readability',
      label: 'Machine readability',
      earned: 8,
      max: 10,
      status: 'strong',
      reason: 'Text is selectable and extracts cleanly in reading order with minor ligature/bullet glyph noise.',
      evidence: [
        'Selectable text extracted: 2,684 characters',
        '2 decorative bullet glyphs normalized during sample extraction',
      ],
    },
  ],
  ai: {
    summary:
      'Jordan Rivera presents a focused one-page frontend developer resume covering React, JavaScript, Tailwind CSS, and UI testing. The document includes clear section headings, relevant project work, and two concrete outcomes such as reducing checkout load time by 28%. Overall structure is easy to scan, though several experience bullets describe duties without measurable impact. Tightening long bullets and stating a clearer target role in the summary would make the resume sharper.',
    strengths: [
      'Clean one-page length with all core sections present and clearly labeled.',
      'Direct contact header including email, phone, and a portfolio/code link.',
      'Relevant frontend stack aligned across both experience and project entries.',
      'Strong start on quantified impact (28% load-time reduction).',
    ],
    tips: [
      {
        priority: 'high',
        section: 'Experience',
        problem: 'Several bullets describe responsibilities instead of concrete results.',
        suggestion:
          'Lead with a strong verb, name the change you shipped, and add a real metric if you have one.',
        example_rewrite:
          'Refactored dashboard filters in React and reduced reported UI defects by [X%] across [N] weekly users.',
      },
      {
        priority: 'high',
        section: 'Summary',
        problem: 'The opening summary is one broad sentence without a target role or core strength.',
        suggestion:
          'Expand to 2 short sentences naming your role focus, top technologies, and one proven highlight.',
        example_rewrite:
          'Frontend developer specializing in React, JavaScript, and accessible UI systems. Recently cut checkout load time by 28% and built reusable component libraries used by [N] teammates.',
      },
      {
        priority: 'medium',
        section: 'Skills',
        problem: 'All 10 skills appear in a single comma-separated line.',
        suggestion:
          'Group skills into short categories (Languages, Frameworks, Tooling) so reviewers spot fit faster.',
        example_rewrite:
          'Languages: JavaScript, HTML, CSS • Frameworks: React, Tailwind CSS • Tools: Vite, Git, Jest, Figma',
      },
      {
        priority: 'medium',
        section: 'Readability',
        problem: 'Two bullets exceed 35 words, slowing down quick scanning.',
        suggestion:
          'Trim filler phrases or split each long bullet into two concise statements (under ~24 words each).',
        example_rewrite:
          'Built accessible modal and form components with keyboard navigation, passing [N] automated tests.',
      },
      {
        priority: 'low',
        section: 'Contact details',
        problem: 'Header omits a city/region or remote preference.',
        suggestion:
          'Add a brief location line next to your email (e.g., City, State or Remote) without sharing a full street address.',
        example_rewrite:
          'Jordan Rivera • [City, Region] • jordan.rivera@example.com • (555) 014-8921',
      },
    ],
  },
};
