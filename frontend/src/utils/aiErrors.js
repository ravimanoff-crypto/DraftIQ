export const AI_ERROR_MESSAGES = {
  NO_API_KEY: {
    title: 'API key required',
    message:
      'Add your own Google Gemini API key in Settings to generate a summary and improvement tips. Your rule-based score still works without a key.',
  },
  INVALID_API_KEY: {
    title: 'Invalid Gemini API key',
    message:
      'Google rejected your API key or it lacks permission for this model. Double-check the key in Settings and try again.',
  },
  QUOTA_EXCEEDED: {
    title: 'Quota or rate limit reached',
    message:
      'Your Gemini API quota or rate limit was exceeded. Wait a moment or check your usage limits in Google AI Studio.',
  },
  NETWORK_ERROR: {
    title: 'Network error',
    message:
      'Could not reach Google\u2019s Gemini API. Check your internet connection and try again. Your rule-based score is still available above.',
  },
  INVALID_AI_RESPONSE: {
    title: 'Unusable AI response',
    message:
      'Gemini returned an unexpected format even after retrying once. Your rule-based score is unaffected — please try again.',
  },
  UNKNOWN_AI_ERROR: {
    title: 'AI analysis unavailable',
    message:
      'Gemini could not complete this request right now. Your rule-based score is still available above.',
  },
};

export class AiAnalysisError extends Error {
  constructor(code, customMessage) {
    const template = AI_ERROR_MESSAGES[code] || AI_ERROR_MESSAGES.UNKNOWN_AI_ERROR;
    super(customMessage || template.message);
    this.name = 'AiAnalysisError';
    this.code = code;
    this.title = template.title;
  }
}
