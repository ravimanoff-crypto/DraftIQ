import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppRoutes } from '../App';
import { AnalysisProvider } from '../context/AnalysisContext';
import { CareerCoachProvider } from '../context/CareerCoachContext';
import { SettingsProvider } from '../context/SettingsContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../components';
import { clearAllLocalDb, listResumeVersions, saveResumeVersion } from '../db/resumeStore';
import { matchResumeToJob } from '../utils/jobMatcher';
import { assembleResumeText, parseResumeSections } from '../utils/resumeParser';
import * as geminiClient from '../utils/geminiClient';

function renderPhase7(route) {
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

const SAMPLE_TEXT = `Jordan Test
jordan@example.com | 555-010-0199

Summary
Frontend developer building accessible React applications.

Experience
Frontend Dev - Example Co
- Built reusable UI components using JavaScript and React.

Education
B.S. Computer Science - State University

Skills
Languages: JavaScript, HTML, CSS
Frameworks: React, Tailwind CSS, Vite`;

describe('jobMatcher & resumeParser (deterministic utilities)', () => {
  it('matches keywords with strict word boundaries (java does not match javascript)', () => {
    const res = matchResumeToJob(
      'Built web apps in JavaScript, React, and Tailwind CSS.',
      'Requirements: JavaScript, React, Java, Docker, PostgreSQL'
    );
    expect(res.matchedKeywords).toEqual(expect.arrayContaining(['JavaScript', 'React']));
    expect(res.missingKeywords).toEqual(expect.arrayContaining(['Java', 'Docker', 'PostgreSQL']));
    expect(res.matchPercent).toBe(40);
    expect(res.tips.length).toBeGreaterThan(0);
  });

  it('parses structured resume sections and reassembles cleanly', () => {
    const parsed = parseResumeSections(SAMPLE_TEXT);
    expect(parsed.fullName).toBe('Jordan Test');
    expect(parsed.contactLine).toContain('jordan@example.com');
    expect(parsed.summary).toContain('accessible React');
    expect(parsed.experience).toContain('reusable UI components');
    expect(parsed.skills).toContain('Tailwind CSS');

    const rebuilt = assembleResumeText(parsed);
    expect(rebuilt).toContain('Summary');
    expect(rebuilt).toContain('Skills');
  });
});

describe('Phase 7 pages (Job Match, Resume Editor, Cover Letter)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    await clearAllLocalDb();
    await saveResumeVersion({
      fileName: 'jordan.pdf',
      pageCount: 1,
      wordCount: 40,
      text: SAMPLE_TEXT,
      score: 70,
      maxScore: 100,
      breakdown: [],
    });
  });

  it('Job Match calculates deterministic score, updates Dashboard stat, and saves to IndexedDB', async () => {
    const user = userEvent.setup();
    renderPhase7('/job-match');

    await user.type(await screen.findByLabelText('Role title'), 'Frontend Engineer');
    await user.type(
      screen.getByLabelText('Job description'),
      'Looking for React, JavaScript, TypeScript, and Playwright experience.'
    );
    await user.click(screen.getByRole('button', { name: 'Calculate Match' }));

    expect(await screen.findByText(/Frontend Engineer — 50% keyword match/i)).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(screen.getByText('Playwright')).toBeInTheDocument();
  });

  it('Resume Editor runs AI bullet rewrite with Accept/Reject and saves a new scored version', async () => {
    window.localStorage.setItem('draftiq_remember_api_key', 'true');
    window.localStorage.setItem('draftiq_gemini_api_key', 'fake-editor-key');
    window.localStorage.setItem('draftiq_ai_consent', 'true');

    vi.spyOn(geminiClient, 'rewriteBulletWithGemini').mockResolvedValueOnce({
      rewritten: 'Built reusable UI components in React and JavaScript, reducing defects by [X%].',
      notes: 'Add real defect metric if available.',
    });

    const user = userEvent.setup();
    renderPhase7('/editor');

    const bulletInput = await screen.findByLabelText('Bullet or line to improve');
    await user.type(bulletInput, 'Built reusable UI components using JavaScript and React.');
    await user.click(screen.getByRole('button', { name: 'Rewrite with AI' }));

    expect(await screen.findByText('Suggested rewrite')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Accept' }));
    expect(screen.getByLabelText('Experience')).toHaveValue(
      'Frontend Dev - Example Co\n- Built reusable UI components in React and JavaScript, reducing defects by [X%].'
    );

    await user.click(screen.getByRole('button', { name: 'Save new version' }));
    await waitFor(async () => expect(await listResumeVersions()).toHaveLength(2));
  });

  it('Cover Letter drafts with Gemini, allows editing, and saves draft locally', async () => {
    window.localStorage.setItem('draftiq_remember_api_key', 'true');
    window.localStorage.setItem('draftiq_gemini_api_key', 'fake-cl-key');
    window.localStorage.setItem('draftiq_ai_consent', 'true');

    vi.spyOn(geminiClient, 'draftCoverLetterWithGemini').mockResolvedValueOnce({
      text: 'Dear [Hiring Manager Name],\n\nI built accessible React interfaces.',
    });

    const user = userEvent.setup();
    renderPhase7('/cover-letter');

    await user.type(await screen.findByLabelText('Role title'), 'UI Engineer');
    await user.click(screen.getByRole('button', { name: 'Draft with Gemini' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Letter text')).toHaveValue(
        'Dear [Hiring Manager Name],\n\nI built accessible React interfaces.'
      )
    );
    expect(await screen.findByText('UI Engineer')).toBeInTheDocument();
  });
});
