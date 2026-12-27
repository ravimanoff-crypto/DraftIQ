// Client-side preview parser mirroring backend skill_taxonomy.json rules for Phase 7 UI review.
// Clearly labeled preview-only: authoritative spaCy PhraseMatcher runs in backend POST /api/v1/job-descriptions/parse.

const PREVIEW_TAXONOMY = [
  { slug: 'python', name: 'Python', category: 'programming', kind: 'technical', terms: ['python', 'python3'] },
  { slug: 'javascript', name: 'JavaScript', category: 'programming', kind: 'technical', terms: ['javascript', 'js', 'ecmascript'] },
  { slug: 'typescript', name: 'TypeScript', category: 'programming', kind: 'technical', terms: ['typescript', 'ts'] },
  { slug: 'java', name: 'Java', category: 'programming', kind: 'technical', terms: ['java'] },
  { slug: 'cpp', name: 'C++', category: 'programming', kind: 'technical', terms: ['c++', 'cpp'] },
  { slug: 'csharp', name: 'C#', category: 'programming', kind: 'technical', terms: ['c#', 'csharp'] },
  { slug: 'c', name: 'C', category: 'programming', kind: 'technical', terms: ['c'], strictSingle: true },
  { slug: 'r', name: 'R', category: 'programming', kind: 'technical', terms: ['r'], strictSingle: true },
  { slug: 'fastapi', name: 'FastAPI', category: 'framework', kind: 'technical', terms: ['fastapi'] },
  { slug: 'react', name: 'React', category: 'frontend', kind: 'technical', terms: ['react', 'react.js', 'reactjs'] },
  { slug: 'tailwindcss', name: 'Tailwind CSS', category: 'frontend', kind: 'technical', terms: ['tailwind css', 'tailwind'] },
  { slug: 'postgresql', name: 'PostgreSQL', category: 'database', kind: 'technical', terms: ['postgresql', 'postgres'] },
  { slug: 'sql', name: 'SQL', category: 'database', kind: 'technical', terms: ['sql'] },
  { slug: 'docker', name: 'Docker', category: 'cloud_devops', kind: 'technical', terms: ['docker'] },
  { slug: 'kubernetes', name: 'Kubernetes', category: 'cloud_devops', kind: 'technical', terms: ['kubernetes', 'k8s'] },
  { slug: 'redis', name: 'Redis', category: 'database', kind: 'technical', terms: ['redis'] },
  { slug: 'aws', name: 'AWS', category: 'cloud_devops', kind: 'technical', terms: ['aws', 'amazon web services'] },
  { slug: 'pytest', name: 'Pytest', category: 'testing', kind: 'technical', terms: ['pytest'] },
  { slug: 'vitest', name: 'Vitest', category: 'testing', kind: 'technical', terms: ['vitest'] },
  { slug: 'git', name: 'Git', category: 'tooling', kind: 'technical', terms: ['git', 'github', 'gitlab'] },
  { slug: 'spacy', name: 'spaCy', category: 'ml_nlp', kind: 'technical', terms: ['spacy'] },
  { slug: 'scikit-learn', name: 'scikit-learn', category: 'ml_nlp', kind: 'technical', terms: ['scikit-learn', 'sklearn'] },
  { slug: 'pytorch', name: 'PyTorch', category: 'ml_nlp', kind: 'technical', terms: ['pytorch'] },
  { slug: 'sentence-transformers', name: 'Sentence Transformers', category: 'ml_nlp', kind: 'technical', terms: ['sentence transformers', 'sbert'] },
  { slug: 'rest-api', name: 'REST APIs', category: 'architecture', kind: 'technical', terms: ['rest apis', 'rest api', 'restful apis'] },
  { slug: 'communication', name: 'Communication', category: 'soft_skill', kind: 'soft', terms: ['communication'] },
  { slug: 'leadership', name: 'Leadership', category: 'soft_skill', kind: 'soft', terms: ['leadership'] },
  { slug: 'teamwork', name: 'Teamwork', category: 'soft_skill', kind: 'soft', terms: ['teamwork', 'collaboration'] },
  { slug: 'agile', name: 'Agile', category: 'soft_skill', kind: 'soft', terms: ['agile', 'scrum'] },
];

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'you', 'will', 'are',
  'our', 'have', 'not', 'but', 'all', 'can', 'using', 'work', 'team', 'role', 'years',
  'experience', 'required', 'preferred', 'must', 'plus', 'bonus', 'strong', 'skills',
  'requirements', 'responsibilities', 'qualifications', 'nice', 'good', 'looking',
]);

function matchesTermBoundary(line, term, strictSingle) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const flags = strictSingle ? '' : 'i';
  const pattern = strictSingle
    ? term === 'C'
      ? new RegExp('(?<![A-Za-z0-9_])C(?![+#A-Za-z0-9_\\-.])')
      : new RegExp('(?<![A-Za-z0-9_])R(?![.&A-Za-z0-9_\\-])')
    : term === 'java'
      ? new RegExp(`(?<![A-Za-z0-9_])${escaped}(?!script)(?![A-Za-z0-9_])`, flags)
      : new RegExp(`(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_\\+#])`, flags);
  return pattern.test(line);
}

export function parseJobDescriptionPreview({ title = '', company = '', location = '', rawDescription = '' }) {
  const lines = rawDescription
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let section = 'overview';
  const mandatoryMap = new Map();
  const preferredMap = new Map();
  const education = [];
  const responsibilities = [];
  const certifications = [];
  let experienceText = '';

  for (const line of lines) {
    const cleanHead = line.replace(/[:\s]+$/, '').toLowerCase();
    if (/^(preferred|nice[\s-]to[\s-]have|bonus|good to have|plus)/.test(cleanHead) && line.length < 40) {
      section = 'preferred';
      continue;
    }
    if (/^(required|requirements?|must[\s-]have|qualifications?|minimum)/.test(cleanHead) && line.length < 40) {
      section = 'required';
      continue;
    }
    if (/^(responsibilities|duties|what you(?:'ll| will) do)/.test(cleanHead) && line.length < 40) {
      section = 'responsibilities';
      continue;
    }
    if (/^education/.test(cleanHead) && line.length < 40) {
      section = 'education';
      continue;
    }
    if (/^certifications?/.test(cleanHead) && line.length < 40) {
      section = 'certifications';
      continue;
    }

    const isPrefLine = /preferred|nice[\s-]to[\s-]have|bonus|a plus|exposure to|familiarity with/i.test(line);

    if (section === 'responsibilities') {
      const cleaned = line.replace(/^[-•*]\s*/, '').trim();
      if (cleaned.length >= 10) responsibilities.push(cleaned);
    }
    if (section === 'education' || /\b(b\.?s\.?|b\.?tech|m\.?s\.?|bachelor|master|ph\.?d|degree in)\b/i.test(line)) {
      education.push(line.replace(/^[-•*]\s*/, '').trim());
    }
    if (section === 'certifications' || /\b(aws certified|azure certified|cka|ckad|pmp|oracle certified|certified\s+[a-z]+)/i.test(line)) {
      certifications.push(line.replace(/^[-•*]\s*/, '').trim());
    }
    if (!experienceText) {
      const expMatch = line.match(/\b\d{1,2}\s*(?:\+|plus)?\s*(?:[-–—]|to)?\s*\d{0,2}\s*\+?\s*years?(?:\s+of)?(?:\s+\w+){0,2}\s*experience\b/i);
      if (expMatch) experienceText = expMatch[0];
    }

    for (const entry of PREVIEW_TAXONOMY) {
      if (entry.terms.some((t) => matchesTermBoundary(line, entry.strictSingle ? t.toUpperCase() : t, entry.strictSingle))) {
        if (entry.slug === 'c' && !section.match(/required|preferred/) && !/C\+\+|C#|embedded|kernel/i.test(line)) {
          continue;
        }
        if (entry.slug === 'r' && !section.match(/required|preferred/) && !/Python|SQL|statistical|RStudio/i.test(line)) {
          continue;
        }
        const target = section === 'preferred' || isPrefLine ? preferredMap : mandatoryMap;
        if (target === mandatoryMap && preferredMap.has(entry.slug)) {
          preferredMap.delete(entry.slug);
        }
        if (!(target === preferredMap && mandatoryMap.has(entry.slug))) {
          target.set(entry.slug, entry.name);
        }
      }
    }
  }

  const freq = new Map();
  const wordMatches = `${title} ${rawDescription}`.toLowerCase().match(/\b[a-z][a-z0-9\-]{2,}\b/g) || [];
  for (const w of wordMatches) {
    if (STOPWORDS.has(w)) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  const keywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([word]) => word);

  return {
    title: title.trim(),
    company: company.trim() || 'Unspecified',
    location: location.trim() || 'Remote',
    rawDescription,
    mandatorySkills: [...mandatoryMap.values()],
    preferredSkills: [...preferredMap.values()],
    education: [...new Set(education)],
    experienceLevel: experienceText || 'Not specified',
    responsibilities: [...new Set(responsibilities)],
    certifications: [...new Set(certifications)],
    keywords,
  };
}
