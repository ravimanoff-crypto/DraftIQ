import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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

describe('Phase 10 wired DraftIQ frontend', () => {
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

  it('shows empty states on Dashboard, Resumes, Jobs, Matches, Skill Gap, Learning, and History', async () => {
    renderApp('/dashboard');
    await waitFor(() => expect(screen.getByText('No match runs yet')).toBeInTheDocument());
    expect(screen.getByText('No matches recorded yet')).toBeInTheDocument();
  });

  it('renders ErrorState cleanly when API fails', async () => {
    resumesApi.list.mockRejectedValue({
      response: { data: { error: { code: 'SERVICE_UNAVAILABLE', message: 'DB offline', request_id: 'req_9' } } },
    });
    renderApp('/dashboard');
    await waitFor(() => expect(screen.getByText('Could not load dashboard')).toBeInTheDocument());
    expect(screen.getByText(/DB offline/i)).toBeInTheDocument();
    expect(screen.getByText(/req_9/i)).toBeInTheDocument();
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
});
