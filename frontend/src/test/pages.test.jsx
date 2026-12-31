import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppRoutes } from '../App';
import { ThemeProvider } from '../context/ThemeContext';
import { SettingsProvider } from '../context/SettingsContext';
import { AnalysisProvider } from '../context/AnalysisContext';
import { CareerCoachProvider } from '../context/CareerCoachContext';
import { ToastProvider } from '../components';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { SAMPLE_ANALYSIS } from '../data/sampleAnalysis';
import { clearAllLocalDb } from '../db/resumeStore';
import { AiAnalysisError } from '../utils/aiErrors';
import * as pdfExtractor from '../utils/pdfExtractor';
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

describe('DraftIQ Phase 2 workspace and flows', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    await clearAllLocalDb();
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

  it('Landing page renders all 7 sections, Sample demo, single highlighted card, and FAQ accordion', async () => {
    const user = userEvent.setup();
    renderApp('/');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Know what your resume says before a recruiter does.',
      })
    ).toBeInTheDocument();

    // Primary hero CTAs
    expect(screen.getAllByRole('link', { name: /Analyze my resume/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link', { name: /Try with sample/i }).length).toBeGreaterThanOrEqual(2);

    // Exactly one highlighted card on /
    expect(document.querySelectorAll('.ui-card-highlight').length).toBe(1);

    // Core sections present
    expect(screen.getByRole('heading', { name: /Three honest steps/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Built for clarity, honesty, and privacy/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Interactive score breakdown/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Clear boundaries on where your data goes/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Common questions/i })).toBeInTheDocument();

    // Sample demo labels and live status filter scoped strictly to #demo section
    expect(screen.getAllByText('Sample').length).toBeGreaterThanOrEqual(3);
    const demoSection = screen.getByRole('region', { name: 'Interactive score breakdown' });
    const filterGroup = within(demoSection).getByRole('group', { name: 'Filter sample breakdown' });
    await user.click(within(filterGroup).getByRole('button', { name: 'Needs work' }));
    expect(within(demoSection).getByText('Action verbs and measurable results')).toBeInTheDocument();
    expect(within(demoSection).queryByText('Contact details')).not.toBeInTheDocument();

    // FAQ API key question open by default with official Google AI Studio link
    const apiLink = screen.getByRole('link', { name: /Open Google AI Studio API Keys/i });
    expect(apiLink).toHaveAttribute('href', 'https://aistudio.google.com/apikey');

    // Toggle another FAQ item
    await user.click(screen.getByRole('button', { name: /Do I need an API key/i }));
    expect(screen.getByText(/zero network calls/i)).toBeInTheDocument();
  });

  it('Dashboard shows greeting, Not measured yet metrics, exactly one highlighted card, and live filtering', async () => {
    const user = userEvent.setup();
    renderApp('/dashboard');

    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Good (morning|afternoon|evening)/i)
    );

    const metrics = screen.getByLabelText('Workspace metrics');
    expect(within(metrics).getAllByText('Not measured yet').length).toBe(3);

    // Exactly one highlighted dark/inverted card per view
    expect(document.querySelectorAll('.ui-card-highlight').length).toBe(1);

    // Live search filters cards cleanly
    const search = screen.getByLabelText('Search');
    await user.type(search, 'Mock Interview');
    expect(screen.getByText('Mock Interview')).toBeInTheDocument();
    expect(screen.queryByText('Contact details')).not.toBeInTheDocument();

    await user.clear(search);
    await user.selectOptions(screen.getByLabelText('Focus'), 'rubric');
    expect(screen.getByText('Contact details')).toBeInTheDocument();
    expect(screen.queryByText('Gemini AI insights')).not.toBeInTheDocument();

    // Slider filters scoring rubric categories by minimum weight
    const slider = screen.getByRole('slider', { name: 'Min. rubric weight' });
    fireEvent.change(slider, { target: { value: '20' } });
    expect(screen.getByText('2 of 6 shown')).toBeInTheDocument();
    expect(screen.getByText('Required sections')).toBeInTheDocument();
    expect(screen.queryByText('Contact details')).not.toBeInTheDocument();

    // Empty state on impossible search
    await user.type(search, 'zzznonexistentcardzzz');
    expect(screen.getByText('No matching cards')).toBeInTheDocument();
  });

  it('My Resume page validates wrong type, empty, oversize, and allows removing a valid PDF', async () => {
    const user = userEvent.setup();
    renderApp('/resume');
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
    renderApp('/resume');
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
      expect(screen.getByRole('heading', { name: 'My Resume' })).toBeInTheDocument()
    );
  });

  it('My Resume persists versions in IndexedDB, shows extracted preview, renames, and deletes with confirmation', async () => {
    vi.spyOn(pdfExtractor, 'extractTextFromPdf').mockResolvedValueOnce(MOCK_EXTRACTED);

    const user = userEvent.setup();
    renderApp('/resume');
    const fileInput = await screen.findByLabelText('Choose PDF resume file');
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.4\n'], 'jordan-real.pdf', { type: 'application/pdf' })] },
    });

    await user.click(await screen.findByRole('button', { name: 'Analyze Resume' }));
    await waitFor(() => expect(screen.getByText('Local PDF score')).toBeInTheDocument());

    // Return to My Resume — saved version & extracted preview persist from IndexedDB
    await user.click(screen.getByRole('link', { name: 'Upload PDF' }));
    const versionList = await screen.findByLabelText('Saved resume versions');
    expect(within(versionList).getByText('v1 — jordan-real.pdf')).toBeInTheDocument();
    expect(await screen.findByLabelText('Extracted resume text preview')).toHaveTextContent(
      'Frontend developer building accessible web apps.'
    );

    // Rename saved version
    await user.click(screen.getByRole('button', { name: /Rename v1 — jordan-real\.pdf/i }));
    const renameInput = screen.getByLabelText('Version label');
    await user.clear(renameInput);
    await user.type(renameInput, 'React Engineer v1');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findAllByText('React Engineer v1')).length).toBeGreaterThanOrEqual(1);

    // Delete with confirmation modal
    await user.click(screen.getByRole('button', { name: /Delete React Engineer v1/i }));
    const modal = await screen.findByRole('dialog', { name: 'Delete saved version?' });
    await user.click(within(modal).getByRole('button', { name: 'Confirm delete' }));
    expect(await screen.findByText('No saved versions yet')).toBeInTheDocument();
  });

  it('Consent modal gates first Gemini call and renders Gemini AI insights cleanly', async () => {
    window.localStorage.setItem('draftiq_remember_api_key', 'true');
    window.localStorage.setItem('draftiq_gemini_api_key', 'fake-placeholder-key');

    vi.spyOn(pdfExtractor, 'extractTextFromPdf').mockResolvedValueOnce(MOCK_EXTRACTED);
    const aiSpy = vi
      .spyOn(geminiClient, 'analyzeResumeWithGemini')
      .mockResolvedValueOnce(MOCK_AI_RESULT);

    const user = userEvent.setup();
    renderApp('/resume');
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
    renderApp('/resume');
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

  it('Analysis page starts empty honestly, supports opt-in Sample preview, and filters tips', async () => {
    const user = userEvent.setup();
    renderApp('/analysis');

    expect(await screen.findByText('No resume analyzed yet')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Load Sample Preview' }));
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
  });

  it('Settings updates optional local display name, keeps key in memory by default, and Clear data wipes all', async () => {
    const user = userEvent.setup();
    renderApp('/settings');

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Settings & About' })).toBeInTheDocument()
    );

    const nameInput = screen.getByLabelText('Display name');
    await user.type(nameInput, 'Alex Kim');
    await user.click(screen.getByRole('button', { name: 'Save name' }));
    expect(window.localStorage.getItem('draftiq_display_name')).toBe('Alex Kim');
    expect(screen.getAllByText('AK').length).toBeGreaterThanOrEqual(1);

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

    await user.click(screen.getByRole('button', { name: 'Delete all data' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm delete' }));

    await waitFor(() => expect(screen.getByText('No key set')).toBeInTheDocument());
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem('draftiq_theme')).toBeNull();
    expect(window.localStorage.getItem('draftiq_display_name')).toBeNull();
    expect(window.localStorage.getItem('draftiq_gemini_api_key')).toBeNull();
    expect(window.localStorage.getItem('draftiq_remember_api_key')).toBeNull();
  });

  it('Settings tests API key, revokes consent, exports key-free JSON, and renders About card', async () => {
    window.localStorage.setItem('draftiq_remember_api_key', 'true');
    window.localStorage.setItem('draftiq_gemini_api_key', 'secret-placeholder-never-exported');
    window.localStorage.setItem('draftiq_ai_consent', 'true');

    const testSpy = vi.spyOn(geminiClient, 'testGeminiApiKey').mockResolvedValueOnce({
      ok: true,
      model: 'gemini-3.8-flash',
      latencyMs: 142,
    });

    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    let capturedBlob = null;
    URL.createObjectURL = vi.fn((blob) => {
      capturedBlob = blob;
      return 'blob:fake-export';
    });
    URL.revokeObjectURL = vi.fn();
    const anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      const user = userEvent.setup();
      renderApp('/settings');

      expect(await screen.findByRole('heading', { name: 'Settings & About' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'About DraftIQ' })).toBeInTheDocument();

      // Test saved key
      await user.click(screen.getByRole('button', { name: 'Test key' }));
      await waitFor(() => expect(testSpy).toHaveBeenCalledTimes(1));
      expect(await screen.findByText(/Connection verified/i)).toBeInTheDocument();
      expect(screen.getAllByText(/142 ms/i).length).toBeGreaterThanOrEqual(1);

      // Revoke consent
      await user.click(screen.getByRole('button', { name: 'Revoke consent' }));
      expect(window.localStorage.getItem('draftiq_ai_consent')).toBeNull();
      expect(screen.getByText(/Consent required before first use/i)).toBeInTheDocument();

      // Export JSON and verify API key is strictly excluded
      await user.click(screen.getByRole('button', { name: 'Export data' }));
      await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(1));
      expect(capturedBlob).toBeTruthy();
      const exportedText = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(capturedBlob);
      });
      expect(exportedText).toContain('"schemaVersion": 5');
      expect(exportedText).not.toContain('secret-placeholder-never-exported');
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
      anchorClickSpy.mockRestore();
    }
  });

  it('redirects unknown routes to /', async () => {
    renderApp('/nonexistent-route');
    await waitFor(() =>
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: 'Know what your resume says before a recruiter does.',
        })
      ).toBeInTheDocument()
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
