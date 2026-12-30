import { describe, expect, it } from 'vitest';
import { countSentences, parseAndValidateAiResponse } from '../utils/aiSchema';

const VALID_PAYLOAD = {
  summary:
    'Alex Patel builds React web applications with JavaScript, Tailwind CSS, and Node.js. The resume lists clear outcomes such as reducing load time by 34%. Experience and project entries are concise and easy to scan. Adding more metrics to earlier roles would strengthen the resume further.',
  strengths: [
    'Clean one-page structure with all core sections.',
    'Concrete outcome showing a 34% bundle reduction.',
  ],
  tips: [
    {
      priority: 'High',
      section: 'Experience',
      problem: 'Two bullets lack measurable results.',
      suggestion: 'Add concrete numbers where available.',
      example_rewrite: 'Optimized search queries and cut latency by [X%] for [N] users.',
    },
  ],
};

describe('aiSchema strict JSON validation', () => {
  it('counts sentences accurately without splitting on Node.js, B.S., or decimals', () => {
    expect(
      countSentences(
        'Alex holds a B.S. in CS and builds APIs with Node.js. Reliability reached 99.9% uptime. He ships clean tests.'
      )
    ).toBe(3);
  });

  it('accepts valid JSON matching schema and normalizes priority casing', () => {
    const res = parseAndValidateAiResponse(JSON.stringify(VALID_PAYLOAD));
    expect(res.ok).toBe(true);
    expect(res.data.tips[0].priority).toBe('high');
    expect(res.data.strengths).toHaveLength(2);
  });

  it('rejects malformed JSON, code fences, wrong sentence counts, and invalid priorities', () => {
    expect(parseAndValidateAiResponse('not json').ok).toBe(false);
    expect(parseAndValidateAiResponse('```json\n{}\n```').ok).toBe(false);
    expect(parseAndValidateAiResponse('').ok).toBe(false);
    expect(parseAndValidateAiResponse('[]').ok).toBe(false);

    expect(
      parseAndValidateAiResponse(
        JSON.stringify({ ...VALID_PAYLOAD, summary: 'Only one sentence.' })
      ).ok
    ).toBe(false);

    expect(
      parseAndValidateAiResponse(
        JSON.stringify({
          ...VALID_PAYLOAD,
          summary: 'One. Two. Three. Four. Five. Six.',
        })
      ).ok
    ).toBe(false);

    expect(
      parseAndValidateAiResponse(
        JSON.stringify({
          ...VALID_PAYLOAD,
          strengths: [],
        })
      ).ok
    ).toBe(false);

    expect(
      parseAndValidateAiResponse(
        JSON.stringify({
          ...VALID_PAYLOAD,
          tips: [{ ...VALID_PAYLOAD.tips[0], priority: 'urgent' }],
        })
      ).ok
    ).toBe(false);

    expect(
      parseAndValidateAiResponse(
        JSON.stringify({
          ...VALID_PAYLOAD,
          tips: [{ ...VALID_PAYLOAD.tips[0], example_rewrite: '   ' }],
        })
      ).ok
    ).toBe(false);
  });
});
