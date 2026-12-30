const VALID_PRIORITIES = new Set(['high', 'medium', 'low']);

const ABBREVIATIONS = [
  'e.g.', 'i.e.', 'etc.', 'vs.', 'mr.', 'mrs.', 'ms.', 'dr.', 'jr.', 'sr.',
  'b.s.', 'b.a.', 'm.s.', 'm.a.', 'ph.d.', 'b.tech.', 'u.s.', 'u.k.',
  'node.js', 'react.js', 'next.js', 'vue.js', 'express.js', 'asp.net', '.net',
];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Counts sentences while avoiding false splits on decimals, tech names (Node.js),
 * and common resume abbreviations (B.S., e.g., U.S.).
 */
export function countSentences(text) {
  let cleaned = String(text || '').trim();
  if (!cleaned) return 0;

  for (const abbr of ABBREVIATIONS) {
    const escaped = abbr.replace(/\./g, '\\.');
    cleaned = cleaned.replace(new RegExp(escaped, 'gi'), abbr.replace(/\./g, ''));
  }

  // Protect decimal numbers like 3.8 or 99.9%.
  cleaned = cleaned.replace(/(\d)\.(\d)/g, '$1$2');

  const segments = cleaned
    .split(/[.!?]+(?:\s+|$)/)
    .map((s) => s.trim())
    .filter((s) => /[A-Za-z0-9]/.test(s));

  return segments.length;
}

/**
 * Strictly validates Gemini's JSON text response against the DraftIQ AI schema.
 * Never logs or echoes raw resume text or full raw response strings on error.
 */
export function parseAndValidateAiResponse(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Response text was empty.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText.trim());
  } catch {
    return { ok: false, error: 'Response was not valid JSON.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Top-level JSON value must be an object.' };
  }

  if (typeof parsed.summary !== 'string' || !parsed.summary.trim()) {
    return { ok: false, error: 'Missing summary string.' };
  }

  const summary = parsed.summary.trim();
  const sentenceCount = countSentences(summary);
  if (sentenceCount < 3 || sentenceCount > 5) {
    return {
      ok: false,
      error: `Summary must contain 3 to 5 sentences (found ${sentenceCount}).`,
    };
  }

  if (!Array.isArray(parsed.strengths) || parsed.strengths.length === 0 || parsed.strengths.length > 8) {
    return { ok: false, error: 'Strengths must be a non-empty array of strings.' };
  }

  const strengths = [];
  for (const item of parsed.strengths) {
    if (typeof item !== 'string' || !item.trim()) {
      return { ok: false, error: 'Each strength must be a non-empty string.' };
    }
    strengths.push(item.trim());
  }

  if (!Array.isArray(parsed.tips) || parsed.tips.length === 0 || parsed.tips.length > 8) {
    return { ok: false, error: 'Tips must be a non-empty array of objects.' };
  }

  const tips = [];
  for (const tip of parsed.tips) {
    if (!isPlainObject(tip)) {
      return { ok: false, error: 'Each tip must be an object.' };
    }

    const priority = typeof tip.priority === 'string' ? tip.priority.trim().toLowerCase() : '';
    if (!VALID_PRIORITIES.has(priority)) {
      return { ok: false, error: 'Tip priority must be high, medium, or low.' };
    }

    const requiredFields = ['section', 'problem', 'suggestion', 'example_rewrite'];
    const normalizedTip = { priority };
    for (const field of requiredFields) {
      if (typeof tip[field] !== 'string' || !tip[field].trim()) {
        return { ok: false, error: `Tip is missing non-empty "${field}" field.` };
      }
      normalizedTip[field] = tip[field].trim();
    }

    tips.push(normalizedTip);
  }

  return {
    ok: true,
    data: { summary, strengths, tips },
  };
}
