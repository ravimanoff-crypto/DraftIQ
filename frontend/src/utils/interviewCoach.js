const SITUATION_RE = /\b(when|during|while|at|project|team|faced|problem|challenge|situation|goal|task)\b/i;
const ACTION_RE = /\b(built|created|designed|led|fixed|implemented|reduced|improved|wrote|migrated|tested|automated|debugged|refactored|launched|collaborated)\b/i;
const RESULT_RE = /\b(result|outcome|impact|reduced|increased|improved|saved|achieved|delivered|shipped|faster|less|more|\d+%|\d+x|\d+\s*(?:ms|sec|hours?|days?|users?|bugs?|tests?))\b/i;

/**
 * Generates 5 deterministic practice questions grounded in active resume & selected job.
 * Zero fake AI simulation — explicitly labelled "Rule-based questions".
 */
export function buildRuleBasedQuestions(selectedJob = null, analysis = null) {
  const roleTitle = selectedJob?.title || 'your target role';
  const matched = Array.isArray(selectedJob?.matchedKeywords) ? selectedJob.matchedKeywords : [];
  const missing = Array.isArray(selectedJob?.missingKeywords) ? selectedJob.missingKeywords : [];

  const q1Focus = matched[0] || 'a key recent project';
  const q2Focus = missing[0] || matched[1] || 'learning an unfamiliar tool';

  const questions = [
    {
      id: 'rb-1',
      type: 'role',
      question: `Walk through a real project where you used ${q1Focus}. What problem did it solve, what did you personally build, and what changed as a result?`,
      focus: `Evidence & clarity around ${q1Focus}`,
    },
    {
      id: 'rb-2',
      type: 'technical',
      question: missing[0]
        ? `This ${roleTitle} description mentions ${missing[0]}, which is not clearly listed on your resume. How would you ramp up on ${q2Focus} quickly, or relate a comparable tool you already used?`
        : `Describe a technical trade-off you made in one of your projects and why you chose that approach over alternatives.`,
      focus: missing[0] ? `Honest gap handling (${missing[0]})` : 'Decision-making & trade-offs',
    },
    {
      id: 'rb-3',
      type: 'behavioral',
      question:
        'Tell me about a time a bug, deadline change, or requirement shift threatened a delivery. What steps did you take to keep things on track?',
      focus: 'STAR structure under pressure',
    },
    {
      id: 'rb-4',
      type: 'technical',
      question: `How do you test, debug, and verify that a change is reliable before shipping it for ${roleTitle}?`,
      focus: 'Quality habits & verification',
    },
    {
      id: 'rb-5',
      type: 'behavioral',
      question: analysis?.fileName
        ? `Looking at your background in ${analysis.fileName}, what makes ${roleTitle} the right next step, and what concrete skill do you want to strengthen in your first 90 days?`
        : `Why does ${roleTitle} fit your documented background, and what concrete skill do you plan to build in your first 90 days?`,
      focus: 'Motivation & self-awareness',
    },
  ];

  return questions;
}

/**
 * Deterministic structure & relevance evaluator for a typed mock-interview answer (0–100).
 * Never uses AI for the numeric score.
 */
export function scoreInterviewAnswer(answer = '', question = {}) {
  const clean = String(answer || '').trim();
  const words = clean ? clean.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  if (wordCount === 0) {
    return {
      score: 0,
      wordCount: 0,
      checks: { situation: false, action: false, result: false, depth: false },
      notes: ['No answer entered yet. Write a concise response using Situation, Action, and Result.'],
    };
  }

  const hasSituation = SITUATION_RE.test(clean);
  const hasAction = ACTION_RE.test(clean);
  const hasResult = RESULT_RE.test(clean);
  const hasDepth = wordCount >= 40 && wordCount <= 260;

  // Relevance check against meaningful words inside the question focus
  const focusWords = String(question.focus || '')
    .toLowerCase()
    .match(/[a-z]{4,}/g) || [];
  const answerLower = clean.toLowerCase();
  const matchedFocus = focusWords.filter((w) => answerLower.includes(w));
  const hasRelevance = focusWords.length === 0 ? wordCount >= 15 : matchedFocus.length >= 1;

  let score = 0;
  if (hasSituation) score += 20;
  if (hasAction) score += 25;
  if (hasResult) score += 25;
  if (hasDepth) score += 15;
  else if (wordCount >= 20) score += 8;
  if (hasRelevance) score += 15;

  const notes = [];
  if (!hasSituation) notes.push('Open briefly with the context or challenge (Situation/Task).');
  if (!hasAction) notes.push('State specifically what *you* built, changed, or coordinated using strong action verbs.');
  if (!hasResult) notes.push('Close with an honest outcome or real metric if available (e.g., [X%], time saved, users helped).');
  if (wordCount < 40) notes.push('Answer is brief — aim for roughly 45–150 words so your reasoning is clear.');
  if (wordCount > 260) notes.push('Answer is quite long — trim background details to stay focused.');
  if (notes.length === 0) notes.push('Clear structure covering context, personal action, and measurable outcome.');

  return {
    score: Math.min(100, score),
    wordCount,
    checks: { situation: hasSituation, action: hasAction, result: hasResult, depth: hasDepth },
    notes,
  };
}

/**
 * Computes overall interview readiness (0–100) strictly from completed sessions.
 * Returns null when zero sessions are completed ("Not measured yet").
 */
export function computeOverallReadiness(sessions = []) {
  if (!Array.isArray(sessions) || sessions.length === 0) return null;
  const total = sessions.reduce((sum, s) => sum + (Number(s.readinessScore) || 0), 0);
  return Math.round(total / sessions.length);
}
