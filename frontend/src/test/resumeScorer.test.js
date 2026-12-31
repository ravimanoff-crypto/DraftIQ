import { describe, expect, it } from 'vitest';
import { scoreResume } from '../utils/resumeScorer';

const STRONG_FICTIONAL_RESUME = `
Alex Patel
alex.patel@example.com | +91 98765 43210 | github.com/alex-patel-example

Summary
Frontend engineer with experience building accessible React applications and design systems. Focused on performance, clear documentation, and measurable reliability across web products.

Experience
Frontend Developer - Northstar Labs (2022 - 2024)
- Built reusable component primitives adopted across 4 product teams.
- Reduced initial bundle size by 34% through route-level code splitting.
- Improved dashboard search latency from 620ms to 180ms for 1,200 weekly users.
- Designed automated accessibility checks passing 95 tests in CI.
- Mentored 3 junior engineers on code reviews and testing practices.
- Streamlined release checklists, saving 6 hours per sprint.

Projects
DraftBoard UI (2023)
- Implemented keyboard-first modal, drawer, and table components in JavaScript.
- Deployed static demos supporting 500 visits per month with zero downtime.

Education
B.Tech in Computer Science - Example Institute of Technology (2018 - 2022)

Technical Skills
Languages: JavaScript, HTML, CSS, SQL
Frameworks: React, Tailwind CSS, Vite
Tools: Git, Vitest, Figma, Playwright, REST APIs
`;

const WEAK_FICTIONAL_RESUME = `
Notes about my career history
I worked at a store and helped with different things every day.
Sometimes I used a computer and answered questions when people came in.
2021 - 2023
`;

const PROJECTS_ONLY_STUDENT_RESUME = `
Maya Chen
maya.chen@example.com
linkedin.com/in/maya-chen-example

Profile
Computer science student seeking a software internship.

Projects
Study Planner Web App
- Created a React calendar app used by 45 students.
- Automated reminders using local browser notifications.

Education
B.S. Computer Science - State University (2023 - 2027)

Skills
JavaScript, React, Python, Git, SQL
`;

function byId(result, id) {
  return result.breakdown.find((c) => c.id === id);
}

describe('resumeScorer (deterministic rule-based engine)', () => {
  it('scores a strong quantified fictional resume highly and satisfies invariants', () => {
    const result = scoreResume({
      text: STRONG_FICTIONAL_RESUME,
      pageCount: 1,
      extractionMetrics: {
        rawCharCount: STRONG_FICTIONAL_RESUME.length,
        nonWhitespaceChars: STRONG_FICTIONAL_RESUME.replace(/\s+/g, '').length,
        replacementCharCount: 0,
        controlCharCount: 0,
        bulletGlyphCount: 0,
      },
    });

    expect(result.score).toBeGreaterThanOrEqual(85);
    expect(result.breakdown.reduce((s, c) => s + c.max, 0)).toBe(100);
    expect(result.breakdown.reduce((s, c) => s + c.earned, 0)).toBe(result.score);
    for (const c of result.breakdown) {
      expect(Number.isInteger(c.earned)).toBe(true);
      expect(c.earned).toBeGreaterThanOrEqual(0);
      expect(c.earned).toBeLessThanOrEqual(c.max);
      expect(c.reason.length).toBeGreaterThan(0);
      expect(c.evidence.length).toBeGreaterThan(0);
    }

    // Confirms Indian phone format (+91 98765 43210) is detected.
    expect(byId(result, 'contact').earned).toBe(10);
    expect(byId(result, 'sections').earned).toBe(25);
    expect(byId(result, 'impact').earned).toBe(25);
    expect(byId(result, 'skills').earned).toBe(15);
  });

  it('scores a weak barebones resume low and ignores standalone years as metrics', () => {
    const result = scoreResume({
      text: WEAK_FICTIONAL_RESUME,
      pageCount: 1,
    });

    expect(result.score).toBeLessThanOrEqual(30);
    expect(byId(result, 'contact').status).toBe('missing');
    expect(byId(result, 'sections').status).toBe('missing');
    expect(byId(result, 'impact').earned).toBe(0);
  });

  it('awards full Required Sections points for projects-only student resumes', () => {
    const result = scoreResume({
      text: PROJECTS_ONLY_STUDENT_RESUME,
      pageCount: 1,
    });

    expect(byId(result, 'sections').earned).toBe(25);
    expect(byId(result, 'sections').status).toBe('strong');
  });

  it('lowers Machine readability when replacement or control characters occur', () => {
    const clean = scoreResume({
      text: STRONG_FICTIONAL_RESUME,
      pageCount: 1,
      extractionMetrics: {
        rawCharCount: 1200,
        nonWhitespaceChars: 950,
        replacementCharCount: 0,
        controlCharCount: 0,
      },
    });
    const garbled = scoreResume({
      text: STRONG_FICTIONAL_RESUME,
      pageCount: 1,
      extractionMetrics: {
        rawCharCount: 1200,
        nonWhitespaceChars: 950,
        replacementCharCount: 60,
        controlCharCount: 12,
      },
    });

    expect(byId(garbled, 'machine_readability').earned).toBeLessThan(
      byId(clean, 'machine_readability').earned
    );
  });

  it('produces identical output across repeated runs (strict determinism)', () => {
    const run1 = scoreResume({ text: STRONG_FICTIONAL_RESUME, pageCount: 1 });
    const run2 = scoreResume({ text: STRONG_FICTIONAL_RESUME, pageCount: 1 });
    const run3 = scoreResume({ text: STRONG_FICTIONAL_RESUME, pageCount: 1 });
    expect(run2).toEqual(run1);
    expect(run3).toEqual(run1);
  });

  it('handles empty text safely and penalizes excessive page count and duplicate metrics/skills', () => {
    const empty = scoreResume({ text: '', pageCount: 1 });
    expect(empty.score).toBeGreaterThanOrEqual(0);
    expect(empty.score).toBeLessThanOrEqual(10);
    expect(empty.breakdown.reduce((s, c) => s + c.max, 0)).toBe(100);

    const onePage = scoreResume({ text: STRONG_FICTIONAL_RESUME, pageCount: 1 });
    const fivePage = scoreResume({ text: STRONG_FICTIONAL_RESUME, pageCount: 5 });
    expect(byId(fivePage, 'readability').earned).toBeLessThan(byId(onePage, 'readability').earned);

    const dupResume = `Alex Test
alex@example.com
Skills
React, react, REACT, Vite
Experience
- Built app improving speed by 20%.
- Built tool improving speed by 20%.`;
    const dupScore = scoreResume({ text: dupResume, pageCount: 1 });
    const skillsEvidence = byId(dupScore, 'skills').evidence.join(' ');
    expect(skillsEvidence).toContain('Distinct skills parsed (2)');
    const impactEvidence = byId(dupScore, 'impact').evidence.join(' ');
    expect(impactEvidence).toContain('Measurable results (1)');
  });
});
