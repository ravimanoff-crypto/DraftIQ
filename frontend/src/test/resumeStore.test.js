import { beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_ACTIVITY_ENTRIES,
  appendActivity,
  clearAllLocalDb,
  deleteResumeVersion,
  exportWorkspaceData,
  getActiveResume,
  listActivity,
  listResumeVersions,
  renameResumeVersion,
  saveResumeVersion,
  setActiveResume,
  updateResumeAi,
} from '../db/resumeStore';
import { scoreResume } from '../utils/resumeScorer';

const BASE_TEXT = `Alex Rivera
alex.rivera@example.com | 555-014-8921 | github.com/alex-rivera-example
Summary
Frontend engineer building accessible React tools.
Experience
- Built UI components reducing load time by 28% for 400 users.
Education
B.S. CS - State University
Skills
Languages: JavaScript, HTML, CSS
Tools: React, Vite, Git`;

function makeResumeInput(fileName = 'alex-v1.pdf', text = BASE_TEXT) {
  const scored = scoreResume({ text, pageCount: 1 });
  return {
    fileName,
    pageCount: scored.pageCount,
    wordCount: scored.wordCount,
    text,
    extractionMetrics: {
      rawCharCount: text.length,
      nonWhitespaceChars: text.replace(/\s+/g, '').length,
      replacementCharCount: 0,
      controlCharCount: 0,
      bulletGlyphCount: 0,
    },
    score: scored.score,
    maxScore: scored.maxScore,
    breakdown: scored.breakdown,
    ai: null,
  };
}

describe('resumeStore (Dexie IndexedDB persistence)', () => {
  beforeEach(async () => {
    await clearAllLocalDb();
  });

  it('saves sequential versions, switches active flag, renames, and persists AI feedback', async () => {
    const v1 = await saveResumeVersion(makeResumeInput('first.pdf'));
    expect(v1.id).toBeTypeOf('number');
    expect(v1.label).toBe('v1 — first.pdf');
    expect(v1.isActive).toBe(1);

    const v2 = await saveResumeVersion(makeResumeInput('second.pdf'));
    expect(v2.label).toBe('v2 — second.pdf');
    expect(v2.isActive).toBe(1);

    const list = await listResumeVersions();
    expect(list.map((r) => r.id)).toEqual([v2.id, v1.id]);
    expect(list.find((r) => r.id === v1.id).isActive).toBe(0);

    await setActiveResume(v1.id);
    expect((await getActiveResume()).id).toBe(v1.id);

    const renamed = await renameResumeVersion(v1.id, 'Frontend role draft');
    expect(renamed.label).toBe('Frontend role draft');

    const withAi = await updateResumeAi(v1.id, {
      summary: 'One. Two. Three.',
      strengths: ['Clear'],
      tips: [],
    });
    expect(withAi.ai.summary).toBe('One. Two. Three.');
  });

  it('promotes the newest remaining version when deleting the active version', async () => {
    const v1 = await saveResumeVersion(makeResumeInput('one.pdf'));
    const v2 = await saveResumeVersion(makeResumeInput('two.pdf'));

    const nextActive = await deleteResumeVersion(v2.id);
    expect(nextActive.id).toBe(v1.id);
    expect(nextActive.isActive).toBe(1);

    const afterLast = await deleteResumeVersion(v1.id);
    expect(afterLast).toBeNull();
    expect(await listResumeVersions()).toHaveLength(0);
  });

  it('caps activity log entries, exports workspace JSON without API keys, and clears all stores', async () => {
    for (let i = 1; i <= MAX_ACTIVITY_ENTRIES + 5; i += 1) {
      await appendActivity(`Event ${i}`, `Detail ${i}`);
    }
    const acts = await listActivity();
    expect(acts).toHaveLength(MAX_ACTIVITY_ENTRIES);

    await saveResumeVersion(makeResumeInput('export.pdf'));
    const exported = await exportWorkspaceData();
    expect(exported.schemaVersion).toBe(5);
    expect(exported.resumes).toHaveLength(1);
    expect(exported.activity).toHaveLength(MAX_ACTIVITY_ENTRIES);
    expect(JSON.stringify(exported)).not.toMatch(/apiKey|gemini_api_key/i);

    await clearAllLocalDb();
    expect(await listResumeVersions()).toHaveLength(0);
    expect(await listActivity()).toHaveLength(0);
  });
});
