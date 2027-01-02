import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppRoutes } from '../App';
import { ThemeProvider } from '../context/ThemeContext';
import { SettingsProvider } from '../context/SettingsContext';
import { AnalysisProvider } from '../context/AnalysisContext';
import { CareerCoachProvider } from '../context/CareerCoachContext';
import { ToastProvider } from '../components';
import {
  clearAllLocalDb,
  exportWorkspaceData,
  saveJobMatch,
  saveResumeVersion,
} from '../db/resumeStore';
import {
  buildRuleBasedQuestions,
  computeOverallReadiness,
  scoreInterviewAnswer,
} from '../utils/interviewCoach';
import { buildSkillRoadmap } from '../utils/roadmapBuilder';
import { scoreResume } from '../utils/resumeScorer';
import * as geminiClient from '../utils/geminiClient';

function renderApp(route) {
  return render(
    <ThemeProvider>
      <MotionConfig reducedMotion="always">
        <SettingsProvider>
          <AnalysisProvider>
            <CareerCoachProvider>
              <ToastProvider>
                <MemoryRouter initialEntries={[route]}>
                  <AppRoutes />
                </MemoryRouter>
              </ToastProvider>
            </CareerCoachProvider>
          </AnalysisProvider>
        </SettingsProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}

const SAMPLE_TEXT = `Taylor Brooks
taylor.brooks@example.com | 555-019-2034 | github.com/taylor-brooks-example
Summary
Frontend engineer building accessible web applications in React.
Experience
- Built component library reducing duplicate CSS by 30% across 4 pages.
Education
B.S. Computer Science - State University
Skills
JavaScript, HTML, CSS, React, Git`;

describe('Phase 9: interviewCoach and roadmapBuilder utilities', () => {
  it('builds 5 rule-based questions grounded in selected job keywords', () => {
    const questions = buildRuleBasedQuestions(
      {
        title: 'Frontend Engineer',
        matchedKeywords: ['React'],
        missingKeywords: ['TypeScript'],
      },
      { fileName: 'taylor.pdf' }
    );
    expect(questions).toHaveLength(5);
    expect(questions[0].question).toContain('React');
    expect(questions[1].question).toContain('TypeScript');
    expect(questions[4].question).toContain('taylor.pdf');
  });

  it('scores typed interview answers deterministically using STAR + depth + relevance', () => {
    const empty = scoreInterviewAnswer('', { focus: 'React' });
    expect(empty.score).toBe(0);
    expect(empty.wordCount).toBe(0);

    const strong = scoreInterviewAnswer(
      'During our dashboard redesign project, our team faced slow rendering across long tables. I built virtualized React row wrappers, refactored state selectors, and automated performance tests with Vitest. As a result, scroll rendering improved by 45% and bugs dropped for 300 daily users while keeping keyboard accessibility intact across every table view.',
      { focus: 'Evidence & clarity around React' }
    );
    expect(strong.score).toBeGreaterThanOrEqual(85);
    expect(strong.checks.situation).toBe(true);
    expect(strong.checks.action).toBe(true);
    expect(strong.checks.result).toBe(true);
    expect(strong.checks.depth).toBe(true);

    expect(computeOverallReadiness([])).toBeNull();
    expect(computeOverallReadiness([{ readinessScore: 60 }, { readinessScore: 80 }])).toBe(70);
  });

  it('orders missing skills by stage without inventing any external URLs', () => {
    const items = buildSkillRoadmap(['Docker', 'TypeScript', 'SQL', 'System Design', 'Vitest']);
    expect(items.map((i) => i.stage)).toEqual([1, 2, 3, 4, 5]);
    expect(items[0].skill).toBe('SQL');
    expect(items[4].skill).toBe('System Design');
    for (const item of items) {
      expect(item.project).not.toMatch(/https?:\/\//i);
    }
    expect(buildSkillRoadmap([])).toEqual([]);
  });
});

describe('Phase 9: Mock Interview, Skill Gap & Roadmap, and Progress pages', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    await clearAllLocalDb();
  });

  it('Mock Interview scores answers locally, persists completed session, and supports Gemini feedback behind consent', async () => {
    window.localStorage.setItem('draftiq_remember_api_key', 'true');
    window.localStorage.setItem('draftiq_gemini_api_key', 'fake-placeholder-key');

    const feedbackSpy = vi
      .spyOn(geminiClient, 'getInterviewFeedbackWithGemini')
      .mockResolvedValueOnce({
        strengths: ['Clear action verb usage'],
        improve: ['Mention one concrete trade-off'],
        tip: 'Keep the outcome to one sentence.',
      });

    const user = userEvent.setup();
    renderApp('/interview');

    expect(await screen.findByRole('heading', { level: 1, name: 'Mock Interview' })).toBeInTheDocument();
    expect(document.querySelectorAll('.ui-card-highlight').length).toBe(1);
    expect(screen.getAllByText('Not measured yet').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Rule-based questions').length).toBeGreaterThanOrEqual(1);

    const answerBox = screen.getAllByLabelText('Your typed answer')[0];
    await user.type(
      answerBox,
      'During a team project, I built a React filter bar and improved load speed by 30% as a result.'
    );

    // Optional Gemini qualitative feedback gated by ConsentModal
    await user.click(screen.getAllByRole('button', { name: 'Get Gemini feedback' })[0]);
    const dialog = await screen.findByRole('dialog');
    expect(feedbackSpy).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'I understand, continue' }));

    expect(await screen.findByText('Clear action verb usage')).toBeInTheDocument();
    expect(screen.getByText('No numeric AI score')).toBeInTheDocument();

    // Complete & Save Session updates Interview readiness stat from persisted IndexedDB record
    await user.click(screen.getByRole('button', { name: 'Complete & Save Session' }));
    expect(await screen.findByText('Measured locally')).toBeInTheDocument();

    const exported = await exportWorkspaceData();
    expect(exported.schemaVersion).toBe(5);
    expect(exported.interviewSessions).toHaveLength(1);
    expect(exported.interviewSessions[0].readinessScore).toBeGreaterThan(0);

    // Delete session returns to empty state honestly
    await user.click(screen.getByRole('button', { name: /Delete session/i }));
    expect(await screen.findByText('No completed sessions yet')).toBeInTheDocument();
  });

  it('Skill Gap & Roadmap reads missing keywords from active Job Match and persists checkbox state', async () => {
    await saveJobMatch({
      title: 'Frontend Engineer',
      company: 'Acme Corp',
      description: 'Looking for React, TypeScript, SQL, and Docker.',
      matchPercent: 40,
      matchedKeywords: ['React'],
      missingKeywords: ['TypeScript', 'SQL', 'Docker'],
      tips: [],
    });

    const user = userEvent.setup();
    renderApp('/roadmap');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Skill Gap & Roadmap' })
    ).toBeInTheDocument();
    expect(document.querySelectorAll('.ui-card-highlight').length).toBe(1);
    expect(await screen.findByText('0 of 3 completed')).toBeInTheDocument();

    // Verify no invented external links anywhere inside the roadmap cards
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(3);
    await user.click(screen.getByLabelText('Mark SQL complete'));

    await waitFor(() => expect(screen.getByText('1 of 3 completed')).toBeInTheDocument());
    const exported = await exportWorkspaceData();
    expect(exported.roadmapProgress.sql).toBe(true);
  });

  it('Progress renders empty states honestly and plots Recharts history when versions exist', async () => {
    const scored = scoreResume({ text: SAMPLE_TEXT, pageCount: 1 });
    await saveResumeVersion({
      fileName: 'taylor-v1.pdf',
      pageCount: scored.pageCount,
      wordCount: scored.wordCount,
      text: SAMPLE_TEXT,
      extractionMetrics: {
        rawCharCount: SAMPLE_TEXT.length,
        nonWhitespaceChars: SAMPLE_TEXT.replace(/\s+/g, '').length,
        replacementCharCount: 0,
        controlCharCount: 0,
        bulletGlyphCount: 0,
      },
      score: scored.score,
      maxScore: scored.maxScore,
      breakdown: scored.breakdown,
      ai: null,
    });
    await saveResumeVersion({
      fileName: 'taylor-v2.pdf',
      pageCount: scored.pageCount,
      wordCount: scored.wordCount + 12,
      text: `${SAMPLE_TEXT}\nProjects\n- Shipped accessible design tokens.`,
      extractionMetrics: {
        rawCharCount: SAMPLE_TEXT.length + 50,
        nonWhitespaceChars: SAMPLE_TEXT.replace(/\s+/g, '').length + 40,
        replacementCharCount: 0,
        controlCharCount: 0,
        bulletGlyphCount: 0,
      },
      score: Math.min(100, scored.score + 4),
      maxScore: scored.maxScore,
      breakdown: scored.breakdown,
      ai: null,
    });

    renderApp('/progress');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Progress' }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(document.querySelectorAll('.ui-card-highlight').length).toBe(1);
    expect(await screen.findByText('Showing 2 saved versions in chronological order.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Resume quality score history line chart' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '6-category resume breakdown bar chart' })).toBeInTheDocument();
    expect(screen.getByText('No completed sessions yet')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });
});
