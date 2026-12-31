const HEADING_MAP = [
  { key: 'summary', re: /^(professional\s+summary|executive\s+summary|career\s+summary|summary|profile|objective|about(\s+me)?)$/i },
  { key: 'experience', re: /^(work\s+experience|professional\s+experience|relevant\s+experience|experience|employment(\s+history)?|internships?)$/i },
  { key: 'projects', re: /^(selected\s+projects|personal\s+projects|academic\s+projects|key\s+projects|projects)$/i },
  { key: 'education', re: /^(education|academic(\s+background)?|qualifications)$/i },
  { key: 'skills', re: /^(technical\s+skills|core\s+skills|core\s+competencies|skills(\s*&\s*tools|\s+and\s+tools)?|technologies|tech\s+stack|tools(\s*&\s*technologies)?)$/i },
];

export const EMPTY_RESUME_SECTIONS = {
  fullName: '',
  contactLine: '',
  summary: '',
  experience: '',
  projects: '',
  education: '',
  skills: '',
};

function cleanHeading(line) {
  return String(line || '')
    .replace(/^[-*–—•▪◦‣\d.)\s]+/, '')
    .replace(/[:|]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits extracted plain-text resume lines into structured editable sections.
 */
export function parseResumeSections(rawText = '') {
  const safeText = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!safeText) return { ...EMPTY_RESUME_SECTIONS };

  const lines = safeText.split('\n').map((l) => l.trim());
  const buckets = {
    header: [],
    summary: [],
    experience: [],
    projects: [],
    education: [],
    skills: [],
  };

  let active = 'header';
  for (const line of lines) {
    if (!line) {
      if (buckets[active].length > 0 && buckets[active][buckets[active].length - 1] !== '') {
        buckets[active].push('');
      }
      continue;
    }

    const candidate = cleanHeading(line);
    const matched =
      candidate.split(/\s+/).length <= 4
        ? HEADING_MAP.find((entry) => entry.re.test(candidate))
        : null;

    if (matched) {
      active = matched.key;
      continue;
    }
    buckets[active].push(line);
  }

  const headerNonEmpty = buckets.header.filter(Boolean);
  return {
    fullName: headerNonEmpty[0] || '',
    contactLine: headerNonEmpty.slice(1).join(' | '),
    summary: buckets.summary.join('\n').trim(),
    experience: buckets.experience.join('\n').trim(),
    projects: buckets.projects.join('\n').trim(),
    education: buckets.education.join('\n').trim(),
    skills: buckets.skills.join('\n').trim(),
  };
}

/**
 * Recombines editable resume sections into clean plain text ready for deterministic scoring.
 */
export function assembleResumeText(sections = EMPTY_RESUME_SECTIONS) {
  const parts = [];
  if (sections.fullName?.trim()) parts.push(sections.fullName.trim());
  if (sections.contactLine?.trim()) parts.push(sections.contactLine.trim());

  const labeled = [
    ['Summary', sections.summary],
    ['Experience', sections.experience],
    ['Projects', sections.projects],
    ['Education', sections.education],
    ['Skills', sections.skills],
  ];

  for (const [heading, body] of labeled) {
    if (body && body.trim()) {
      parts.push('', heading, body.trim());
    }
  }

  return parts.join('\n').trim();
}
