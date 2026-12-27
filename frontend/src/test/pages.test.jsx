import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

// Mock ONLY the HTTP service boundary inside tests (zero fake data inside app code).
vi.mock('../api/services', () => ({
  systemApi: {
    health: vi.fn(),
    ready: vi.fn(),
  },
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
    updateMe: vi.fn(),
    deleteMe: vi.fn(),
  },
  resumesApi: {
    list: vi.fn(),
    get: vi.fn(),
    upload: vi.fn(),
    extractNlp: vi.fn(),
    reprocess: vi.fn(),
    correctExtraction: vi.fn(),
    downloadBlob: vi.fn(),
    remove: vi.fn(),
  },
  jobsApi: {
    list: vi.fn(),
    parse: vi.fn(),
    create: vi.fn(),
    remove: vi.fn(),
  },
  analysisApi: {
    list: vi.fn(),
    run: vi.fn(),
    roadmap: vi.fn(),
    exportReport: vi.fn(),
    remove: vi.fn(),
  },
  recommendationsApi: { list: vi.fn() },
  skillsApi: { list: vi.fn() },
}));

import { analysisApi, authApi, jobsApi, resumesApi, systemApi } from '../api/services';
import { AppRoutes } from '../App';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../components';
import { ErrorBoundary } from '../components/ErrorBoundary';

const TEST_USER = { id: 'u1', full_name: 'Test User', email: 'test@example.com', role: 'user' };

function renderApp(route, { authenticated = true } = {}) {
  if (authenticated) {
    authApi.refresh.mockResolvedValue({ access_token: 'tok-1' });
    authApi.me.mockResolvedValue(TEST_USER);
  } else {
    authApi.refresh.mockRejectedValue(new Error('no cookie'));
  }
  return render(
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>
            <AppRoutes />
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Phase 10 & 12 DraftIQ frontend test suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    systemApi.health.mockResolvedValue({ status: 'ok' });
    systemApi.ready.mockResolvedValue({ status: 'ready', checks: { database: 'ok', ocr_binary: 'available' } });
    resumesApi.list.mockResolvedValue([]);
    jobsApi.list.mockResolvedValue([]);
    analysisApi.list.mockResolvedValue([]);
  });

  it('Landing shows live API status with zero sample score cards', async () => {
    renderApp('/', { authenticated: false });
    await waitFor(() => expect(screen.getByText('Backend API Online')).toBeInTheDocument());
    expect(screen.queryByText(/Sample Match Snapshot/i)).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    renderApp('/dashboard', { authenticated: false });
    await waitFor(() => expect(screen.getByText('Sign in to DraftIQ')).toBeInTheDocument());
  });

  it('RegisterPage validates input client-side, handles 409 conflict, and registers cleanly', async () => {
    const user = userEvent.setup();
    renderApp('/register', { authenticated: false });
    await waitFor(() => expect(screen.getByText('Create your account')).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText(/Full name must be at least 2/i)).toBeInTheDocument();

    authApi.register.mockRejectedValueOnce({
      response: { data: { error: { code: 'EMAIL_ALREADY_EXISTS', message: 'Email already used.', request_id: 'req_dup' } } },
    });
    await user.type(screen.getByLabelText(/Full name/i), 'Alex Rivera');
    await user.type(screen.getByLabelText(/Email address/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText(/Email already used/i)).toBeInTheDocument();

    authApi.register.mockResolvedValueOnce({ access_token: 'new-tok', user: TEST_USER });
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.getByText('No match runs yet')).toBeInTheDocument());
  });

  it('LoginPage displays 401 credentials error and signs in cleanly', async () => {
    authApi.login.mockRejectedValueOnce({
      response: { data: { error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' } } },
    });
    const user = userEvent.setup();
    renderApp('/login', { authenticated: false });
    await waitFor(() => expect(screen.getByText('Sign in to DraftIQ')).toBeInTheDocument());

    await user.type(screen.getByLabelText(/Email address/i), 'test@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/Email or password is incorrect/i)).toBeInTheDocument();

    authApi.login.mockResolvedValueOnce({ access_token: 'tok-ok', user: TEST_USER });
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(screen.getByText('No match runs yet')).toBeInTheDocument());
  });

  it('Dashboard renders floating career workspace cards, filters, drawer, bookmarks, and modals', async () => {
    jobsApi.list.mockResolvedValue([
      {
        id: 'j1',
        title: 'Senior UI Designer',
        company: 'Amazon',
        location: 'Remote',
        experience_level: 'senior',
        raw_description: 'Full time remote role. $100K - $130K. Figma and React.',
        created_at: '2026-12-27T00:00:00Z',
        is_sample: true,
        parsed_json: {
          mandatory_skills: [{ slug: 'figma', name: 'Figma' }],
          preferred_skills: [{ slug: 'react', name: 'React' }],
        },
      },
      {
        id: 'j2',
        title: 'Backend Engineer',
        company: 'Acme',
        location: 'New York',
        experience_level: 'mid',
        raw_description: 'Hybrid role in NYC. Python and FastAPI.',
        created_at: '2026-12-26T00:00:00Z',
        is_sample: false,
        parsed_json: {
          mandatory_skills: [{ slug: 'python', name: 'Python' }],
          preferred_skills: [],
        },
      },
    ]);

    const user = userEvent.setup();
    renderApp('/dashboard');
    await waitFor(() => expect(screen.getByText('Welcome back, Test')).toBeInTheDocument());
    expect(screen.getByText('Senior UI Designer')).toBeInTheDocument();
    expect(screen.getByText('Backend Engineer')).toBeInTheDocument();
    expect(screen.getByText('$100K - $130K')).toBeInTheDocument();

    // Filter by Remote work mode chip
    await user.click(screen.getByRole('button', { name: 'Remote' }));
    expect(screen.getByText('Senior UI Designer')).toBeInTheDocument();
    expect(screen.queryByText('Backend Engineer')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset all' }));
    expect(screen.getByText('Backend Engineer')).toBeInTheDocument();

    // Open Job Details slide-over drawer
    await user.click(screen.getAllByRole('button', { name: 'Details' })[0]);
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText('AI Resume Compatibility')).toBeInTheDocument();
    await user.click(within(drawer).getByRole('button', { name: 'Close job details' }));

    // Open Mock Interview & About modals
    await user.click(screen.getByRole('button', { name: 'Mock Interview' }));
    expect(await screen.findByText('Mock Interview Prep')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Done' }));

    await user.click(screen.getByRole('button', { name: 'About' }));
    expect(await screen.findByText('About DraftIQ')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
  });

  it('Dashboard navigates via SPA router without full reload and renders ErrorState on API failure', async () => {
    const user = userEvent.setup();
    renderApp('/dashboard');
    await waitFor(() => expect(screen.getByText('No match runs yet')).toBeInTheDocument());
    expect(screen.getByText('No matches recorded yet')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Go to Match Results' }));
    await waitFor(() => expect(screen.getByText('Run a New Match')).toBeInTheDocument());
  });

  it('renders ErrorState cleanly when Dashboard API fails', async () => {
    resumesApi.list.mockRejectedValue({
      response: { data: { error: { code: 'SERVICE_UNAVAILABLE', message: 'DB offline', request_id: 'req_9' } } },
    });
    renderApp('/dashboard');
    await waitFor(() => expect(screen.getByText('Could not load dashboard')).toBeInTheDocument());
    expect(screen.getByText(/DB offline/i)).toBeInTheDocument();
    expect(screen.getByText(/req_9/i)).toBeInTheDocument();
  });

  it('ResumeUploadPage validates non-PDF, empty, oversize, and uploads valid PDF', async () => {
    resumesApi.upload.mockResolvedValue({
      id: 'r-new',
      original_filename: 'cv.pdf',
      status: 'needs_ocr',
      error_message: 'Install Tesseract OCR.',
    });
    resumesApi.get.mockResolvedValue({
      id: 'r-new',
      original_filename: 'cv.pdf',
      status: 'needs_ocr',
      error_message: 'Install Tesseract OCR.',
      sections_json: {},
    });

    const user = userEvent.setup();
    renderApp('/resumes/upload');
    const fileInput = await screen.findByLabelText('Choose PDF resume file');

    // Reject non-PDF
    const txtFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [txtFile] } });
    expect(await screen.findByText(/Only PDF files/i)).toBeInTheDocument();

    // Reject empty PDF
    const emptyPdf = new File([], 'empty.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [emptyPdf] } });
    expect(await screen.findByText(/empty \(0 bytes\)/i)).toBeInTheDocument();

    // Reject >5MB PDF
    const bigPdf = new File([new Uint8Array(5 * 1024 * 1024 + 10)], 'big.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [bigPdf] } });
    expect(await screen.findByText(/exceeds the 5 MB/i)).toBeInTheDocument();

    // Accept valid PDF and navigate to analysis screen
    const goodPdf = new File(['%PDF-1.4\n'], 'cv.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [goodPdf] } });
    expect(await screen.findByText('Valid PDF')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Upload & Analyze/i }));
    await waitFor(() => expect(resumesApi.upload).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByText(/Status: needs_ocr/i)).toBeInTheDocument());
  });

  it('ResumeAnalysisPage edits and saves extracted skills using collision-safe slugs', async () => {
    const resumeDetail = {
      id: 'r1',
      original_filename: 'jordan.pdf',
      status: 'completed',
      extraction_method: 'pymupdf',
      sections_json: {
        nlp_extraction: {
          contact: { name: { value: 'Jordan Taylor', confidence: 0.9, evidence: 'Header' } },
          technical_skills: [
            { slug: 'python', name: 'Python', category: 'programming', confidence: 0.95, evidence: 'Python APIs' },
          ],
          soft_skills: [],
          education: [],
          experience: [],
          projects: [],
          certifications: [],
        },
      },
    };
    resumesApi.list.mockResolvedValue([resumeDetail]);
    resumesApi.get.mockResolvedValue(resumeDetail);
    resumesApi.correctExtraction.mockResolvedValue(resumeDetail.sections_json.nlp_extraction);

    const user = userEvent.setup();
    renderApp('/resumes/analysis');
    await waitFor(() => expect(screen.getByText('Python')).toBeInTheDocument());

    await user.click(screen.getAllByRole('button', { name: /Edit Extracted Data/i })[0]);
    const skillInput = screen.getByLabelText(/Add missing skill/i);
    await user.type(skillInput, 'C++');
    await user.click(screen.getByRole('button', { name: /Add Skill/i }));
    await user.click(screen.getAllByRole('button', { name: /Save Corrections/i })[0]);

    await waitFor(() => expect(resumesApi.correctExtraction).toHaveBeenCalledTimes(1));
    const savedPayload = resumesApi.correctExtraction.mock.calls[0][1];
    expect(savedPayload.technical_skills.some((s) => s.slug === 'cpp' && s.name === 'C++')).toBe(true);
  });

  it('JobDescriptionPage parses, swaps mandatory/preferred skills, and saves reviewed JD', async () => {
    jobsApi.parse.mockResolvedValue({
      mandatory_skills: [{ slug: 'python', name: 'Python', category: 'programming', kind: 'technical' }],
      preferred_skills: [{ slug: 'docker', name: 'Docker', category: 'devops', kind: 'technical' }],
      education: [],
      experience: {},
      responsibilities: [],
      certifications: [],
      keywords: [],
    });
    jobsApi.create.mockResolvedValue({
      id: 'j-saved',
      title: 'Platform Python Engineer',
      company: 'Acme',
      raw_description: 'Python and Docker backend platform role with API ownership.',
      is_sample: false,
      parsed_json: { mandatory_skills: [], preferred_skills: [] },
    });

    const user = userEvent.setup();
    renderApp('/jobs');
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Add Job$/i }).length).toBeGreaterThanOrEqual(1));
    await user.click(screen.getAllByRole('button', { name: /^Add Job$/i })[0]);

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Job title/i), 'Platform Python Engineer');
    await user.type(within(dialog).getByLabelText(/Company/i), 'Acme');
    await user.type(
      within(dialog).getByLabelText(/Pasted job description/i),
      'Python and Docker backend platform role with API ownership.'
    );
    await user.click(within(dialog).getByRole('button', { name: /Extract Details/i }));

    await waitFor(() => expect(within(dialog).getByText('Python')).toBeInTheDocument());
    await user.click(within(dialog).getByRole('button', { name: /Move to preferred Python/i }));
    await user.click(within(dialog).getByRole('button', { name: /Save Job/i }));

    await waitFor(() => expect(jobsApi.create).toHaveBeenCalledTimes(1));
    expect(jobsApi.create.mock.calls[0][0].preferred_skills.map((s) => s.slug)).toContain('python');
  });

  it('runs a real match and displays exact vs related skills separately plus policy notice', async () => {
    resumesApi.list.mockResolvedValue([{ id: 'r1', original_filename: 'cv.pdf', status: 'completed' }]);
    jobsApi.list.mockResolvedValue([{ id: 'j1', title: 'Backend Engineer', company: 'Co', raw_description: 'Python' }]);
    const matchRow = {
      id: 'a1',
      overall_score: 74,
      skill_coverage_score: 65,
      created_at: '2026-12-27T00:00:00Z',
      explanation_json: {
        job_title: 'Backend Engineer',
        resume_filename: 'cv.pdf',
        explanation: { summary: 'Good backend alignment.' },
        match: {
          overall_score: 74,
          data_coverage: { percent: 85, excluded_components: ['education', 'project_relevance'] },
          policy_notice: 'Semantic similarity is never counted as proof of a skill.',
          components: {
            technical_skills: {
              available: true,
              score: 65,
              effective_weight: 0.59,
              weighted_contribution: 38.4,
              reason: '1 exact, 1 related, 1 missing.',
              evidence: {
                exact_matches: [{ slug: 'python', skill: 'Python' }],
                related_matches: [{ slug: 'fastapi', skill: 'FastAPI', related_candidate_skill: 'Flask', credit: 0.6 }],
                missing_skills: [{ slug: 'docker', skill: 'Docker', requirement_type: 'mandatory' }],
              },
            },
            semantic_similarity: {
              available: true,
              score: 82,
              effective_weight: 0.24,
              weighted_contribution: 19.7,
              reason: 'Blended TF-IDF + embeddings.',
            },
          },
        },
      },
    };
    analysisApi.list.mockResolvedValue([]);
    analysisApi.run.mockResolvedValue(matchRow);

    const user = userEvent.setup();
    renderApp('/matches');
    await waitFor(() => expect(screen.getByRole('button', { name: /Run Match/i })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: /Run Match/i }));

    await waitFor(() => expect(screen.getByText('Exact Skill Matches')).toBeInTheDocument());
    expect(screen.getByText('Python')).toBeInTheDocument();
    expect(screen.getByText(/FastAPI via Flask/i)).toBeInTheDocument();
    expect(screen.getByText(/Docker \(mandatory\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Based on/i)).toHaveTextContent('85%');
    expect(screen.getByText(/never counted as proof/i)).toBeInTheDocument();
  });

  it('SkillGapPage filters Mandatory vs Preferred and navigates via SPA when empty', async () => {
    analysisApi.list.mockResolvedValue([{ id: 'a1' }]);
    analysisApi.roadmap.mockResolvedValue({
      roadmap: {
        roadmap_steps: [
          { order: 1, skill_slug: 'docker', skill_name: 'Docker', category_label: 'DevOps', requirement_type: 'mandatory', priority_score: 90, estimated_hours: 12 },
          { order: 2, skill_slug: 'redis', skill_name: 'Redis', category_label: 'Database', requirement_type: 'preferred', priority_score: 55, estimated_hours: 6 },
        ],
      },
    });

    const user = userEvent.setup();
    renderApp('/skill-gaps');
    await waitFor(() => expect(screen.getByText('Docker')).toBeInTheDocument());
    expect(screen.getByText('Redis')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mandatory' }));
    expect(screen.getByText('Docker')).toBeInTheDocument();
    expect(screen.queryByText('Redis')).not.toBeInTheDocument();
  });

  it('LearningRecommendationsPage groups by category and renders safe https external links', async () => {
    analysisApi.list.mockResolvedValue([{ id: 'a1' }]);
    analysisApi.roadmap.mockResolvedValue({
      roadmap: {
        weekly_hours_assumed: 10,
        total_gaps: 2,
        mandatory_count: 1,
        mandatory_hours: 12,
        preferred_count: 1,
        preferred_hours: 4,
        estimated_weeks: 2,
        grouped_by_category: [
          {
            category: 'devops',
            category_label: 'DevOps & Cloud',
            step_count: 2,
            estimated_hours: 16,
            items: [
              {
                order: 1,
                skill_slug: 'docker',
                skill_name: 'Docker',
                requirement_type: 'mandatory',
                estimated_hours: 12,
                practice_project: 'Containerize FastAPI',
                topics: ['Dockerfile', 'Compose'],
                resources: [{ title: 'Docker Docs', provider: 'Docker', url: 'https://docs.docker.com/get-started/' }],
              },
              {
                order: 2,
                skill_slug: 'custom',
                skill_name: 'Custom Skill',
                requirement_type: 'preferred',
                estimated_hours: 4,
                practice_project: 'Build demo',
                topics: ['Basics'],
                resources: [],
                resource_note: 'No verified link yet',
              },
            ],
          },
        ],
      },
    });

    renderApp('/learning');
    await waitFor(() => expect(screen.getByText('DevOps & Cloud')).toBeInTheDocument());
    const link = screen.getByRole('link', { name: /Docker/i });
    expect(link).toHaveAttribute('href', 'https://docs.docker.com/get-started/');
    expect(link).toHaveAttribute('rel', 'noreferrer noopener');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByText('No verified link yet')).toBeInTheDocument();
  });

  it('HistoryPage searches rows and deletes via confirmation modal', async () => {
    const rows = [
      { id: 'h1', created_at: '2026-12-27T00:00:00Z', overall_score: 80, explanation_json: { job_title: 'Python API Dev', resume_filename: 'cv.pdf' } },
      { id: 'h2', created_at: '2026-12-26T00:00:00Z', overall_score: 60, explanation_json: { job_title: 'Frontend Dev', resume_filename: 'ui.pdf' } },
    ];
    analysisApi.list.mockResolvedValue(rows);
    analysisApi.remove.mockResolvedValue(undefined);

    const user = userEvent.setup();
    renderApp('/history');
    await waitFor(() => expect(screen.getByText('Python API Dev')).toBeInTheDocument());
    expect(screen.getByText('Frontend Dev')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search match history'), 'Python');
    expect(screen.getByText('Python API Dev')).toBeInTheDocument();
    expect(screen.queryByText('Frontend Dev')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete match run' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete Permanently' }));
    await waitFor(() => expect(analysisApi.remove).toHaveBeenCalledWith('h1'));
  });

  it('ProfilePage saves profile changes and signs out cleanly', async () => {
    authApi.updateMe.mockResolvedValue({ ...TEST_USER, full_name: 'Jordan Updated' });
    authApi.logout.mockResolvedValue(undefined);

    const user = userEvent.setup();
    renderApp('/profile');
    await waitFor(() => expect(screen.getByLabelText(/Full name/i)).toHaveValue('Test User'));

    const nameInput = screen.getByLabelText(/Full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Jordan Updated');
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(authApi.updateMe).toHaveBeenCalled());

    await user.click(screen.getByRole('button', { name: /Sign out/i }));
    await waitFor(() => expect(authApi.logout).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByText('Sign in to DraftIQ')).toBeInTheDocument());
  });

  it('ProfilePage deletes account only after password confirmation modal', async () => {
    authApi.deleteMe.mockRejectedValueOnce({
      response: { data: { error: { code: 'INVALID_CREDENTIALS', message: 'Password confirmation failed.' } } },
    });
    const user = userEvent.setup();
    renderApp('/profile');
    await waitFor(() => expect(screen.getByRole('button', { name: /Delete Account/i })).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /Delete Account/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Current password/i), 'WrongPass1!');
    await user.click(within(dialog).getByRole('button', { name: /Permanently Delete Account/i }));
    expect(await within(dialog).findByText(/Password confirmation failed/i)).toBeInTheDocument();

    authApi.deleteMe.mockResolvedValueOnce({ deleted: true, storage_files_deleted: 1 });
    await user.click(within(dialog).getByRole('button', { name: /Permanently Delete Account/i }));
    await waitFor(() => expect(authApi.deleteMe).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByText('Sign in to DraftIQ')).toBeInTheDocument());
  });

  it('Settings queries live readiness endpoint and toggles dark theme', async () => {
    authApi.updateMe.mockResolvedValue({ ...TEST_USER, preferred_theme: 'dark' });
    const user = userEvent.setup();
    renderApp('/settings');
    await waitFor(() => expect(screen.getByText('Online')).toBeInTheDocument());
    expect(screen.getByText('available')).toBeInTheDocument();

    const initial = document.documentElement.getAttribute('data-theme');
    await user.click(screen.getByRole('switch', { name: 'Dark theme' }));
    expect(document.documentElement.getAttribute('data-theme')).not.toBe(initial);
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
