import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { ThemeProvider } from '../context/ThemeContext';
import { SettingsProvider } from '../context/SettingsContext';
import { AnalysisProvider } from '../context/AnalysisContext';
import { ToastProvider } from '../components';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { SAMPLE_ANALYSIS } from '../data/sampleAnalysis';
import { AiAnalysisError } from '../utils/aiErrors';
import * as pdfExtractor from '../utils/pdfExtractor';
import * as geminiClient from '../utils/geminiClient';

function renderApp(route) {
  return render(
    <ThemeProvider>
      <SettingsProvider>
        <AnalysisProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={[route]}>
              <AppRoutes />
            </MemoryRouter>
          </ToastProvider>
        </AnalysisProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
}

const MOCK_EXTRACTED = {
  fileName: 'jordan-real.pdf',
  pageCount: 1,
  wordCount: 120,
  text: `Jordan Doe
jordan.doe@example.com | 555-014-8921 | github.com/jordan-doe-example
Summary
Frontend developer building accessible web apps.
Experience
- Built React UI reducing load time by 25% for 200 users.
Education
B.S. CS - Example University
Skills
Languages: JavaScript, HTML, CSS
Tools: React, Git, Vite`,
  lines: [],
  extractionMetrics: {
    rawCharCount: 400,
    nonWhitespaceChars: 330,
    replacementCharCount: 0,
    controlCharCount: 0,
    bulletGlyphCount: 0,
  },
};

const MOCK_AI_RESULT = {
  summary:
    'Jordan Doe presents a concise frontend resume featuring React, JavaScript, HTML, and CSS. The experience section highlights reducing load time by 25% for 200 users. Adding more quantified bullet points would strengthen impact further.',
  strengths: ['Clear structure', 'Quantified 25% load-time improvement'],
  tips: [
    {
      priority: 'high',
      section: 'Experience',
      problem: 'Only one bullet includes metrics.',
      suggestion: 'Add concrete numbers to remaining achievements if known.',
      example_rewrite: 'Automated component checks and reduced UI bugs by [X%].',
    },
  ],
};

describe('DraftIQ screens (Phases B–D integration)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.documentElement.setAttribute('data-theme', 'light');
    document.documentElement.removeAttribute('data-high-contrast');
    document.documentElement.removeAttribute('data-reduced-motion');
  });

  it('Sample analysis rubric sums strictly to 100 max and matches displayed score', () => {
    const maxSum = SAMPLE_ANALYSIS.breakdown.reduce((sum, item) => sum + item.max, 0);
    const earnedSum = SAMPLE_ANALYSIS.breakdown.reduce((sum, item) => sum + item.earned, 0);
    expect(maxSum).toBe(100);
    expect(earnedSum).toBe(SAMPLE_ANALYSIS.score);
  });

  it('Upload page validates wrong type, empty, oversize, and allows removing a valid PDF', async () => {
    const user = userEvent.setup();
    renderApp('/');
    const fileInput = await screen.findByLabelText('Choose PDF resume file');

    fireEvent.change(fileInput, {
      target: { files: [new File(['hello'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(await screen.findByText('Wrong file type')).toBeInTheDocument();

    fireEvent.change(fileInput, {
      target: { files: [new File([], 'empty.pdf', { type: 'application/pdf' })] },
    });
    expect(await screen.findByText('Empty PDF file')).toBeInTheDocument();

    fireEvent.change(fileInput, {
      target: {
        files: [new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.pdf', { type: 'application/pdf' })],
      },
    });
    expect(await screen.findByText('File too large')).toBeInTheDocument();

    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.4\n'], 'sample.pdf', { type: 'application/pdf' })] },
    });
    expect(await screen.findByText('PDF ready')).toBeInTheDocument();
    expect(screen.getByText('sample.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Analyze Resume' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.queryByText('sample.pdf')).not.toBeInTheDocument();
  });

  it('Upload analyzes PDF locally, shows score without key, and prompts to add key in Settings', async () => {
    vi.spyOn(pdfExtractor, 'extractTextFromPdf').mockResolvedValueOnce(MOCK_EXTRACTED);

    const user = userEvent.setup();
    renderApp('/');
    const fileInput = await screen.findByLabelText('Choose PDF resume file');
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.4\n'], 'jordan-real.pdf', { type: 'application/pdf' })] },
    });

    await user.click(await screen.findByRole('button', { name: 'Analyze Resume' }));

    await waitFor(() =>
      expect(screen.getByText('Local PDF score')).toBeInTheDocument()
    );
    expect(screen.queryByText('Preview using fictional sample data')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Add API key in Settings/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Analyze another PDF' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Resume Analyzer' })).toBeInTheDocument()
    );
  });

  it('Consent modal gates first Gemini call and renders Gemini AI insights cleanly', async () => {
    window.localStorage.setItem('draftiq_remember_api_key', 'true');
    window.localStorage.setItem('draftiq_gemini_api_key', 'fake-placeholder-key');

    vi.spyOn(pdfExtractor, 'extractTextFromPdf').mockResolvedValueOnce(MOCK_EXTRACTED);
    const aiSpy = vi
      .spyOn(geminiClient, 'analyzeResumeWithGemini')
      .mockResolvedValueOnce(MOCK_AI_RESULT);

    const user = userEvent.setup();
    renderApp('/');
    const fileInput = await screen.findByLabelText('Choose PDF resume file');
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.4\n'], 'jordan-real.pdf', { type: 'application/pdf' })] },
    });

    await user.click(await screen.findByRole('button', { name: 'Analyze Resume' }));
    await waitFor(() => expect(screen.getByText('Local PDF score')).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /Generate AI Summary/i }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/Google’s Gemini API/i);
    expect(aiSpy).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'I understand, continue' }));

    await waitFor(() => expect(aiSpy).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getAllByText('Gemini AI').length).toBe(3));
    expect(screen.getByText(/Quantified 25% load-time improvement/i)).toBeInTheDocument();
    expect(screen.queryByText('Preview using fictional sample data')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('draftiq_ai_consent')).toBe('true');
  });

  it('keeps rule-based score visible when Gemini returns a quota error', async () => {
    window.localStorage.setItem('draftiq_remember_api_key', 'true');
    window.localStorage.setItem('draftiq_gemini_api_key', 'fake-placeholder-key');
    window.localStorage.setItem('draftiq_ai_consent', 'true');

    vi.spyOn(pdfExtractor, 'extractTextFromPdf').mockResolvedValueOnce(MOCK_EXTRACTED);
    vi.spyOn(geminiClient, 'analyzeResumeWithGemini').mockRejectedValueOnce(
      new AiAnalysisError('QUOTA_EXCEEDED')
    );

    const user = userEvent.setup();
    renderApp('/');
    const fileInput = await screen.findByLabelText('Choose PDF resume file');
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.4\n'], 'jordan-real.pdf', { type: 'application/pdf' })] },
    });

    await user.click(await screen.findByRole('button', { name: 'Analyze Resume' }));
    await waitFor(() => expect(screen.getByText('Local PDF score')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /Generate AI Summary/i }));

    expect(await screen.findByText('Quota or rate limit reached')).toBeInTheDocument();
    expect(screen.getByText('Local PDF score')).toBeInTheDocument();
  });

  it('Results page clearly labels Sample data, filters tips, and toggles empty state', async () => {
    const user = userEvent.setup();
    renderApp('/results');

    await waitFor(() =>
      expect(screen.getByText('Preview using fictional sample data')).toBeInTheDocument()
    );
    expect(screen.getAllByText('Sample').length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText(/not a real ATS result/i)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: `Resume quality score: ${SAMPLE_ANALYSIS.score} out of 100` })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^High \(/i }));
    expect(screen.getAllByText('High priority').length).toBe(2);
    expect(screen.queryByText('Low priority')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^All \(/i }));
    expect(screen.getByText('Low priority')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide sample' }));
    expect(screen.getByText('No resume analyzed yet')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Load Sample Preview' }));
    expect(screen.getByText('Preview using fictional sample data')).toBeInTheDocument();
  });

  it('Settings keeps key in memory by default, supports opt-in Remember, Remove, and Clear data', async () => {
    const user = userEvent.setup();
    renderApp('/settings');

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    );

    await user.click(screen.getByRole('button', { name: 'Save key' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Enter a Gemini API key/i);

    const input = screen.getByLabelText('API key');
    expect(input).toHaveAttribute('type', 'password');
    await user.type(input, 'fake-test-placeholder-not-real');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    expect(input).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Save key' }));

    // Memory-only by default
    expect(screen.getAllByText('Key held in memory').length).toBeGreaterThanOrEqual(1);
    expect(window.localStorage.getItem('draftiq_gemini_api_key')).toBeNull();

    // Opt in -> writes to localStorage and displays warning
    await user.click(screen.getByRole('switch', { name: 'Remember on this device' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/localStorage/i);
    expect(window.localStorage.getItem('draftiq_gemini_api_key')).toBe(
      'fake-test-placeholder-not-real'
    );

    // Opt back out -> immediately deletes from localStorage while staying in memory
    await user.click(screen.getByRole('switch', { name: 'Remember on this device' }));
    expect(window.localStorage.getItem('draftiq_gemini_api_key')).toBeNull();
    expect(screen.getAllByText('Key held in memory').length).toBeGreaterThanOrEqual(1);

    // Re-enable remember, then flip theme, then Clear data wipes everything
    await user.click(screen.getByRole('switch', { name: 'Remember on this device' }));
    await user.click(screen.getByRole('switch', { name: 'Dark theme' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Clear data' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm clear' }));

    await waitFor(() => expect(screen.getByText('No key set')).toBeInTheDocument());
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem('draftiq_theme')).toBeNull();
    expect(window.localStorage.getItem('draftiq_gemini_api_key')).toBeNull();
    expect(window.localStorage.getItem('draftiq_remember_api_key')).toBeNull();
  });

  it('redirects unknown routes back to /', async () => {
    renderApp('/nonexistent-route');
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Resume Analyzer' })).toBeInTheDocument()
    );
  });

  it('ErrorBoundary catches render exceptions and shows monochrome recovery UI', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Boom() {
      throw new Error('Render crash');
    }
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );
    expect(screen.getByText('Unexpected interface error')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
    spy.mockRestore();
  });
});
