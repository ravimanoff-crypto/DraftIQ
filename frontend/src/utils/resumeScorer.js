import { SCORING_CATEGORIES } from '../data/sampleAnalysis';

const SECTION_PATTERNS = {
  summary: /^(professional\s+summary|executive\s+summary|career\s+summary|summary|profile|objective|about(\s+me)?)$/i,
  education: /^(education|academic(\s+background)?|qualifications)$/i,
  experience: /^(work\s+experience|professional\s+experience|relevant\s+experience|experience|employment(\s+history)?|internships?)$/i,
  projects: /^(selected\s+projects|personal\s+projects|academic\s+projects|key\s+projects|projects)$/i,
  skills: /^(technical\s+skills|core\s+skills|core\s+competencies|skills(\s*&\s*tools|\s+and\s+tools)?|technologies|tech\s+stack|tools(\s*&\s*technologies)?)$/i,
};

const ACTION_VERBS = new Set([
  'accelerated', 'achieved', 'administered', 'analyzed', 'architected', 'automated',
  'built', 'collaborated', 'configured', 'coordinated', 'created', 'debugged',
  'decreased', 'delivered', 'deployed', 'designed', 'developed', 'documented',
  'drove', 'enabled', 'engineered', 'enhanced', 'established', 'executed',
  'expanded', 'facilitated', 'formulated', 'generated', 'guided', 'implemented',
  'improved', 'increased', 'initiated', 'integrated', 'introduced', 'launched',
  'led', 'maintained', 'managed', 'mentored', 'migrated', 'modernized',
  'monitored', 'optimized', 'organized', 'partnered', 'presented', 'published',
  'reduced', 'refactored', 'researched', 'resolved', 'revamped', 'reviewed',
  'saved', 'scaled', 'secured', 'shipped', 'simplified', 'spearheaded',
  'standardized', 'streamlined', 'supervised', 'supported', 'tested', 'trained',
  'transformed', 'troubleshot', 'upgraded', 'validated', 'wrote',
]);

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,5}\b|\+\d{1,3}[\s.-]?\d{5}[\s.-]?\d{5}\b|\b\d{5}[\s.-]\d{5}\b|\+\d{10,13}\b/;
const URL_RE = /(?:https?:\/\/|www\.)[^\s,;)]+|(?:linkedin\.com|github\.com|gitlab\.com|behance\.net|dribbble\.com)\/[^\s,;)]+/i;
const BULLET_LINE_RE = /^(?:[-*–—•▪◦‣]|\d+\.)\s+/;
const SKILL_CATEGORY_LABEL_RE = /\b(languages?|frameworks?|librar(?:y|ies)|tools?|databases?|cloud|devops|testing|platforms?|design|soft\s+skills?|frontend|backend|other)\s*:/i;

const METRIC_PATTERNS = [
  /\b\d+(?:\.\d+)?%/g,
  /[$€£₹]\s?\d[\d,]*(?:\.\d+)?\s?(?:k|m|b|l|cr|thousand|million|billion)?\b/gi,
  /\b\d+(?:\.\d+)?x\b/gi,
  /\b\d[\d,]*(?:\.\d+)?\+?\s*(?:ms|sec|secs|seconds?|min|mins|minutes?|hrs?|hours?|days?|weeks?|months?|users?|customers?|clients?|requests?|req\/s|endpoints?|pages?|services?|pipelines?|teams?|engineers?|developers?|teammates?|students?|employees?|staff|tickets?|defects?|bugs?|tests?|components?|modules?|projects?|repos?|downloads?|visits?|sessions?|rows?|records?)\b/gi,
];

const NON_NAME_WORDS = new Set([
  'about', 'and', 'at', 'career', 'cv', 'curriculum', 'for', 'history', 'in',
  'my', 'notes', 'objective', 'of', 'on', 'page', 'profile', 'resume',
  'summary', 'the', 'this', 'vitae', 'with', 'worked',
]);

function looksLikeNameLine(line) {
  const trimmed = line.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 4) return false;
  if (!/^[A-Za-z][A-Za-z'.-]*(?:\s+[A-Za-z][A-Za-z'.-]*)+$/.test(trimmed)) return false;
  return words.every(
    (word) =>
      /^[A-Z]/.test(word) && !NON_NAME_WORDS.has(word.toLowerCase())
  );
}

function getStatus(earned, max) {
  if (earned <= 0) return 'missing';
  if (earned / max >= 0.75) return 'strong';
  return 'needs_work';
}

function normalizeHeadingCandidate(line) {
  return line
    .replace(/^[-*–—•▪◦‣\d.)\s]+/, '')
    .replace(/[:|]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectSections(lines) {
  const found = {
    summary: null,
    education: null,
    experience: null,
    projects: null,
    skills: null,
  };
  const indices = {};

  lines.forEach((line, idx) => {
    const cleaned = normalizeHeadingCandidate(line);
    if (!cleaned || cleaned.split(/\s+/).length > 4) return;
    for (const [key, pattern] of Object.entries(SECTION_PATTERNS)) {
      if (pattern.test(cleaned) && found[key] === null) {
        found[key] = cleaned;
        indices[key] = idx;
        break;
      }
    }
  });

  return { found, indices };
}

function isKnownHeadingIndex(idx, indices) {
  return Object.values(indices).includes(idx);
}

function extractSectionSlice(lines, indices, targetKey) {
  if (typeof indices[targetKey] !== 'number') return [];
  const start = indices[targetKey] + 1;
  let end = lines.length;
  for (const idx of Object.values(indices)) {
    if (idx > indices[targetKey] && idx < end) {
      end = idx;
    }
  }
  return lines.slice(start, end);
}

function scoreContactDetails(text, lines) {
  const max = 10;
  let earned = 0;
  const evidence = [];
  const missing = [];

  const emailMatch = text.match(EMAIL_RE);
  if (emailMatch) {
    earned += 4;
    evidence.push(`Email: ${emailMatch[0]}`);
  } else {
    missing.push('email address');
  }

  const phoneMatch = text.match(PHONE_RE);
  if (phoneMatch) {
    earned += 3;
    evidence.push(`Phone: ${phoneMatch[0].trim()}`);
  } else {
    missing.push('phone number');
  }

  const urlMatch = text.match(URL_RE);
  if (urlMatch) {
    earned += 2;
    evidence.push(`Link: ${urlMatch[0]}`);
  } else {
    missing.push('portfolio/LinkedIn/GitHub link');
  }

  const headerLines = lines.slice(0, 5);
  const nameLine = headerLines.find((line) => {
    if (EMAIL_RE.test(line) || URL_RE.test(line)) return false;
    const cleaned = normalizeHeadingCandidate(line);
    if (Object.values(SECTION_PATTERNS).some((re) => re.test(cleaned))) return false;
    return looksLikeNameLine(line);
  });

  if (nameLine) {
    earned += 1;
    evidence.push(`Header name line: ${nameLine}`);
  } else {
    missing.push('clear name header');
  }

  const reason =
    missing.length === 0
      ? 'Email, phone number, link, and clear header name line were all detected.'
      : `Found ${evidence.length} of 4 header checks. Missing: ${missing.join(', ')}.`;

  return {
    id: 'contact',
    label: 'Contact details',
    earned,
    max,
    status: getStatus(earned, max),
    reason,
    evidence: evidence.length > 0 ? evidence : ['No contact details detected in the extracted text.'],
  };
}

function scoreRequiredSections(lines) {
  const max = 25;
  const { found, indices } = detectSections(lines);
  let earned = 0;
  const missing = [];
  const foundLabels = [];

  if (found.summary) {
    earned += 5;
    foundLabels.push(found.summary);
  } else {
    missing.push('Summary');
  }

  if (found.education) {
    earned += 6;
    foundLabels.push(found.education);
  } else {
    missing.push('Education');
  }

  if (found.experience || found.projects) {
    earned += 9;
    if (found.experience) foundLabels.push(found.experience);
    if (found.projects) foundLabels.push(found.projects);
  } else {
    missing.push('Experience or Projects');
  }

  if (found.skills) {
    earned += 5;
    foundLabels.push(found.skills);
  } else {
    missing.push('Skills');
  }

  const evidence = [];
  if (foundLabels.length > 0) {
    evidence.push(`Headings found: ${foundLabels.join(', ')}`);
  }
  if (missing.length > 0) {
    evidence.push(`Missing headings: ${missing.join(', ')}`);
  }

  const reason =
    missing.length === 0
      ? 'All required sections (summary, education, experience or projects, and skills) were detected.'
      : `Missing required section heading(s): ${missing.join(', ')}.`;

  return {
    sectionInfo: { found, indices },
    category: {
      id: 'sections',
      label: 'Required sections',
      earned,
      max,
      status: getStatus(earned, max),
      reason,
      evidence,
    },
  };
}

function scoreImpact(lines, sectionIndices) {
  const max = 25;
  const foundVerbs = [];
  const verbSet = new Set();
  const metricMatches = [];
  const metricSet = new Set();

  lines.forEach((line, idx) => {
    if (isKnownHeadingIndex(idx, sectionIndices)) return;
    if (EMAIL_RE.test(line) && !BULLET_LINE_RE.test(line)) return;

    const stripped = line.replace(BULLET_LINE_RE, '').trim();
    if (!stripped) return;

    const firstWordMatch = stripped.match(/^([A-Za-z]+)\b/);
    if (firstWordMatch) {
      const candidate = firstWordMatch[1].toLowerCase();
      if (ACTION_VERBS.has(candidate) && !verbSet.has(candidate)) {
        verbSet.add(candidate);
        foundVerbs.push(firstWordMatch[1]);
      }
    }

    // Also inspect action verbs appearing right after punctuation inside multi-sentence lines.
    const innerMatches = stripped.matchAll(/[.!?]\s+([A-Za-z]+)\b/g);
    for (const m of innerMatches) {
      const candidate = m[1].toLowerCase();
      if (ACTION_VERBS.has(candidate) && !verbSet.has(candidate)) {
        verbSet.add(candidate);
        foundVerbs.push(m[1]);
      }
    }

    // Strip phone numbers and standalone 4-digit years before matching metrics.
    const metricText = stripped
      .replace(PHONE_RE, ' ')
      .replace(EMAIL_RE, ' ')
      .replace(URL_RE, ' ')
      .replace(/\b(?:19|20)\d{2}\b/g, ' ');

    for (const pattern of METRIC_PATTERNS) {
      pattern.lastIndex = 0;
      const matches = metricText.match(pattern);
      if (matches) {
        for (const match of matches) {
          const cleaned = match.trim();
          const key = cleaned.toLowerCase();
          if (!metricSet.has(key)) {
            metricSet.add(key);
            metricMatches.push(cleaned);
          }
        }
      }
    }
  });

  const verbCount = verbSet.size;
  let verbPoints = 0;
  if (verbCount >= 6) verbPoints = 12;
  else if (verbCount >= 4) verbPoints = 9;
  else if (verbCount >= 2) verbPoints = 6;
  else if (verbCount === 1) verbPoints = 3;

  const metricCount = metricSet.size;
  let metricPoints = 0;
  if (metricCount >= 4) metricPoints = 13;
  else if (metricCount === 3) metricPoints = 10;
  else if (metricCount === 2) metricPoints = 7;
  else if (metricCount === 1) metricPoints = 4;

  const earned = verbPoints + metricPoints;
  const evidence = [
    verbCount > 0
      ? `Action verbs (${verbCount}): ${foundVerbs.slice(0, 10).join(', ')}`
      : 'No strong lead action verbs detected at the start of bullets/lines.',
    metricCount > 0
      ? `Measurable results (${metricCount}): ${metricMatches.slice(0, 6).join(', ')}`
      : 'No measurable numbers (%, $, multipliers, or outcome counts) detected.',
  ];

  const reason =
    verbCount >= 4 && metricCount >= 3
      ? `Strong impact phrasing with ${verbCount} distinct action verbs and ${metricCount} measurable outcomes.`
      : `Detected ${verbCount} action verb(s) and ${metricCount} measurable outcome(s). Adding concrete metrics strengthens this score.`;

  return {
    id: 'impact',
    label: 'Action verbs and measurable results',
    earned,
    max,
    status: getStatus(earned, max),
    reason,
    evidence,
  };
}

function scoreSkillsClarity(lines, sectionIndices) {
  const max = 15;
  const skillLines = extractSectionSlice(lines, sectionIndices, 'skills');
  const hasSkillsHeading = typeof sectionIndices.skills === 'number';

  let categoryLabelCount = 0;
  const parsedSkills = [];
  const seenSkills = new Set();

  const sourceLines = hasSkillsHeading ? skillLines : lines.filter((l) => SKILL_CATEGORY_LABEL_RE.test(l));

  for (const line of sourceLines) {
    let working = line.replace(BULLET_LINE_RE, '').trim();
    if (SKILL_CATEGORY_LABEL_RE.test(working)) {
      categoryLabelCount += 1;
      working = working.replace(/^[^:]{1,32}:\s*/, '');
    }

    const parts = working.split(/[,|;•/]+/).map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      // Ignore full sentences inside a skills block.
      if (part.length < 2 || part.length > 36 || part.split(/\s+/).length > 4) continue;
      const key = part.toLowerCase();
      if (!seenSkills.has(key)) {
        seenSkills.add(key);
        parsedSkills.push(part);
      }
    }
  }

  let earned = 0;
  if (hasSkillsHeading) {
    earned += 4;
  } else if (parsedSkills.length >= 3) {
    earned += 2;
  }

  const skillCount = parsedSkills.length;
  if (skillCount >= 8) earned += 7;
  else if (skillCount >= 5) earned += 5;
  else if (skillCount >= 3) earned += 3;
  else if (skillCount >= 1) earned += 1;

  if (categoryLabelCount >= 2) {
    earned += 4;
  } else if (categoryLabelCount === 1 || (hasSkillsHeading && sourceLines.length > 0 && skillCount >= 3)) {
    earned += 2;
  }

  const evidence = [];
  if (hasSkillsHeading) {
    evidence.push(`Skills section found (${skillLines.length} line(s)).`);
  } else {
    evidence.push('No dedicated Skills heading detected.');
  }
  if (skillCount > 0) {
    evidence.push(`Distinct skills parsed (${skillCount}): ${parsedSkills.slice(0, 12).join(', ')}`);
  }
  if (categoryLabelCount > 0) {
    evidence.push(`Category labels detected: ${categoryLabelCount}`);
  }

  const reason =
    skillCount >= 8 && categoryLabelCount >= 2
      ? `Well-organized Skills section with ${skillCount} clear items grouped across ${categoryLabelCount} categories.`
      : skillCount >= 5
        ? `Listed ${skillCount} clear skills. Grouping them into categories (Languages, Frameworks, Tools) improves scanning.`
        : `Only ${skillCount} clear skill item(s) detected. Add a clear, comma- or category-grouped Skills section.`;

  return {
    id: 'skills',
    label: 'Skills clarity',
    earned,
    max,
    status: getStatus(earned, max),
    reason,
    evidence,
  };
}

function scoreReadability(lines, wordCount, pageCount, sectionIndices) {
  const max = 15;
  let earned = 0;

  if (wordCount >= 250 && wordCount <= 900) earned += 7;
  else if ((wordCount >= 180 && wordCount < 250) || (wordCount > 900 && wordCount <= 1200)) earned += 5;
  else if ((wordCount >= 100 && wordCount < 180) || (wordCount > 1200 && wordCount <= 1600)) earned += 3;
  else if (wordCount >= 40) earned += 1;

  if (pageCount >= 1 && pageCount <= 2) earned += 4;
  else if (pageCount === 3) earned += 3;
  else if (pageCount >= 4) earned += 1;

  const bodyLines = lines.filter((_, idx) => !isKnownHeadingIndex(idx, sectionIndices));
  const bulletLines = bodyLines.filter((line) => BULLET_LINE_RE.test(line));
  const lineWordCounts = bodyLines.map((line) => line.split(/\s+/).filter(Boolean).length);
  const longestLineWords = lineWordCounts.length > 0 ? Math.max(...lineWordCounts) : 0;
  const longLineCount = lineWordCounts.filter((c) => c > 38).length;

  if (longLineCount === 0 && (bulletLines.length >= 3 || bodyLines.length >= 8)) {
    earned += 4;
  } else if (longLineCount <= 2 && bodyLines.length >= 4) {
    earned += 2;
  } else if (bulletLines.length >= 3) {
    earned += 1;
  }

  const evidence = [
    `Page count: ${pageCount} page(s) • Word count: ${wordCount} words`,
    `Bullet lines detected: ${bulletLines.length} • Lines over 38 words: ${longLineCount}`,
    `Longest line: ${longestLineWords} words`,
  ];

  const reason =
    wordCount >= 250 && wordCount <= 900 && pageCount <= 2 && longLineCount === 0
      ? `Concise, well-paced ${pageCount}-page layout (${wordCount} words) with scannable line lengths.`
      : wordCount < 250
        ? `Resume is brief (${wordCount} words). Adding concrete project or experience details helps completeness.`
        : `Readable ${pageCount}-page document (${wordCount} words) with ${longLineCount} long line(s) over 38 words.`;

  return {
    id: 'readability',
    label: 'Length and readability',
    earned,
    max,
    status: getStatus(earned, max),
    reason,
    evidence,
  };
}

function scoreMachineReadability(extractionMetrics = {}, lines = []) {
  const max = 10;
  const nonWhitespaceChars = Number(extractionMetrics.nonWhitespaceChars) || 0;
  const rawCharCount = Math.max(1, Number(extractionMetrics.rawCharCount) || nonWhitespaceChars || 1);
  const replacementCharCount = Number(extractionMetrics.replacementCharCount) || 0;
  const controlCharCount = Number(extractionMetrics.controlCharCount) || 0;
  const bulletGlyphCount = Number(extractionMetrics.bulletGlyphCount) || 0;
  const lineCount = lines.length;

  let earned = 0;

  if (nonWhitespaceChars >= 800) earned += 4;
  else if (nonWhitespaceChars >= 350) earned += 3;
  else if (nonWhitespaceChars >= 150) earned += 2;
  else if (nonWhitespaceChars >= 40) earned += 1;

  const badChars = replacementCharCount + controlCharCount;
  const badRatio = badChars / rawCharCount;
  if (badChars === 0) earned += 4;
  else if (badRatio < 0.01) earned += 3;
  else if (badRatio < 0.03) earned += 2;

  const lineLengths = lines.map((l) => l.length).sort((a, b) => a - b);
  const medianLen = lineLengths.length > 0 ? lineLengths[Math.floor(lineLengths.length / 2)] : 0;

  if (lineCount >= 10 && medianLen < 160) earned += 2;
  else if (lineCount >= 5) earned += 1;

  const evidence = [
    `Selectable text: ${nonWhitespaceChars.toLocaleString('en-US')} non-whitespace characters across ${lineCount} lines`,
    `Encoding artifacts: ${replacementCharCount} replacement, ${controlCharCount} control character(s)`,
  ];
  if (bulletGlyphCount > 0) {
    evidence.push(`${bulletGlyphCount} decorative bullet glyph(s) normalized cleanly`);
  }

  const reason =
    badChars === 0 && nonWhitespaceChars >= 800 && lineCount >= 10
      ? 'Clean, selectable text extracted in readable line order with zero encoding artifacts.'
      : `Extracted ${nonWhitespaceChars} selectable characters with ${badChars} encoding artifact(s).`;

  return {
    id: 'machine_readability',
    label: 'Machine readability',
    earned,
    max,
    status: getStatus(earned, max),
    reason,
    evidence,
  };
}

/**
 * Deterministic 100-point Resume quality score calculator.
 * Same input always produces the exact same score and breakdown.
 * Never uses AI, randomness, or system clock.
 *
 * @param {{ text: string, pageCount: number, extractionMetrics?: object }} input
 */
export function scoreResume({ text = '', pageCount = 1, extractionMetrics = {} } = {}) {
  const safeText = String(text || '').replace(/\r\n/g, '\n').trim();
  const lines = safeText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const words = safeText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const resolvedMetrics = {
    rawCharCount: extractionMetrics.rawCharCount ?? safeText.length,
    nonWhitespaceChars: extractionMetrics.nonWhitespaceChars ?? safeText.replace(/\s+/g, '').length,
    replacementCharCount: extractionMetrics.replacementCharCount ?? 0,
    controlCharCount: extractionMetrics.controlCharCount ?? 0,
    bulletGlyphCount: extractionMetrics.bulletGlyphCount ?? 0,
  };

  const contact = scoreContactDetails(safeText, lines);
  const { sectionInfo, category: sections } = scoreRequiredSections(lines);
  const impact = scoreImpact(lines, sectionInfo.indices);
  const skills = scoreSkillsClarity(lines, sectionInfo.indices);
  const readability = scoreReadability(lines, wordCount, pageCount, sectionInfo.indices);
  const machineReadability = scoreMachineReadability(resolvedMetrics, lines);

  const byId = {
    contact,
    sections,
    impact,
    skills,
    readability,
    machine_readability: machineReadability,
  };

  const breakdown = SCORING_CATEGORIES.map((meta) => byId[meta.id]);
  const score = breakdown.reduce((sum, item) => sum + item.earned, 0);

  return {
    score,
    maxScore: 100,
    wordCount,
    pageCount,
    breakdown,
  };
}
