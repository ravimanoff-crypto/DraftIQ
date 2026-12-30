import {
  GEMINI_MAX_RESUME_CHARS,
  GEMINI_MODEL,
  GEMINI_SYSTEM_INSTRUCTION,
  GEMINI_TIMEOUT_MS,
} from '../config/gemini';
import { AiAnalysisError } from './aiErrors';
import { parseAndValidateAiResponse } from './aiSchema';

function buildResponseSchema(Type) {
  return {
    type: Type.OBJECT,
    properties: {
      summary: {
        type: Type.STRING,
        description: 'Clear 3 to 5 sentence summary using only facts from the resume.',
      },
      strengths: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: '2 to 6 factual strengths directly supported by the resume.',
      },
      tips: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            priority: {
              type: Type.STRING,
              enum: ['high', 'medium', 'low'],
            },
            section: { type: Type.STRING },
            problem: { type: Type.STRING },
            suggestion: { type: Type.STRING },
            example_rewrite: {
              type: Type.STRING,
              description: 'Use bracketed placeholders like [X%] for missing numbers or facts.',
            },
          },
          required: ['priority', 'section', 'problem', 'suggestion', 'example_rewrite'],
        },
      },
    },
    required: ['summary', 'strengths', 'tips'],
  };
}

function buildUserPrompt(resumeText, retryReason = null) {
  const truncated = resumeText.slice(0, GEMINI_MAX_RESUME_CHARS);
  // Prevent untrusted resume text from closing our delimiter tag early.
  const safeData = truncated.replace(/<\/UNTRUSTED_RESUME_DATA>/gi, '[closing-tag-escaped]');

  const parts = [
    'Analyze the following untrusted resume text and return JSON only matching the required schema.',
  ];
  if (retryReason) {
    parts.push(
      `Previous output failed strict JSON validation (${retryReason}). Return ONLY raw valid JSON with a 3 to 5 sentence summary, non-empty strengths array, and valid tips array.`
    );
  }
  parts.push('<UNTRUSTED_RESUME_DATA>');
  parts.push(safeData);
  parts.push('</UNTRUSTED_RESUME_DATA>');
  return parts.join('\n');
}

function mapGeminiError(err) {
  if (err instanceof AiAnalysisError) return err;

  const status = Number(err?.status || err?.code || err?.response?.status || 0);
  const rawMessage = String(err?.message || '').toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    rawMessage.includes('api_key_invalid') ||
    rawMessage.includes('api key not valid') ||
    rawMessage.includes('invalid api key') ||
    rawMessage.includes('permission denied') ||
    rawMessage.includes('unauthorized')
  ) {
    return new AiAnalysisError('INVALID_API_KEY');
  }

  if (
    status === 429 ||
    rawMessage.includes('resource_exhausted') ||
    rawMessage.includes('quota') ||
    rawMessage.includes('rate limit') ||
    rawMessage.includes('too many requests')
  ) {
    return new AiAnalysisError('QUOTA_EXCEEDED');
  }

  if (
    err?.name === 'AbortError' ||
    err?.name === 'TypeError' ||
    rawMessage.includes('failed to fetch') ||
    rawMessage.includes('networkerror') ||
    rawMessage.includes('network request failed') ||
    rawMessage.includes('timeout') ||
    rawMessage.includes('offline')
  ) {
    return new AiAnalysisError('NETWORK_ERROR');
  }

  return new AiAnalysisError('UNKNOWN_AI_ERROR');
}

async function withTimeout(promise, timeoutMs) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error('timeout');
      err.name = 'AbortError';
      reject(err);
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
}

async function defaultLoadGenAi() {
  return import('@google/genai');
}

/**
 * Calls Google Gemini directly from the browser using the user's own API key.
 * - Never logs the API key, resume text, or raw response errors.
 * - Never puts the API key or resume text in a URL.
 * - Strictly validates JSON and retries once if invalid.
 *
 * @param {{ apiKey: string, resumeText: string, loadGenAi?: () => Promise<any>, timeoutMs?: number }} params
 */
export async function analyzeResumeWithGemini({
  apiKey,
  resumeText,
  loadGenAi = defaultLoadGenAi,
  timeoutMs = GEMINI_TIMEOUT_MS,
} = {}) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new AiAnalysisError('NO_API_KEY');
  }

  const cleanText = String(resumeText || '').trim();
  if (!cleanText) {
    throw new AiAnalysisError('INVALID_AI_RESPONSE');
  }

  let sdk;
  try {
    sdk = await loadGenAi();
  } catch (err) {
    throw mapGeminiError(err);
  }

  const { GoogleGenAI, Type } = sdk;
  const ai = new GoogleGenAI({ apiKey: cleanKey });
  const responseSchema = buildResponseSchema(Type);

  let retryReason = null;

  // Attempt 1 + at most 1 retry if JSON parsing or schema validation fails.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response;
    try {
      response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: buildUserPrompt(cleanText, retryReason),
          config: {
            systemInstruction: GEMINI_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema,
          },
        }),
        timeoutMs
      );
    } catch (err) {
      throw mapGeminiError(err);
    }

    const rawText = typeof response?.text === 'string' ? response.text : '';
    const validation = parseAndValidateAiResponse(rawText);
    if (validation.ok) {
      return validation.data;
    }

    retryReason = validation.error;
  }

  throw new AiAnalysisError('INVALID_AI_RESPONSE');
}
