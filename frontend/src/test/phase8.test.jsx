import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppRoutes } from '../App';
import { AnalysisProvider } from '../context/AnalysisContext';
import { CareerCoachProvider } from '../context/CareerCoachContext';
import { SettingsProvider } from '../context/SettingsContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../components';
import { clearAllLocalDb, listApplications } from '../db/resumeStore';
import {
  buildIndiaSearchLinks,
  fetchJobSource,
  normalizeArbeitnowJob,
  normalizeJobicyJob,
  normalizeRemotiveJob,
  stripHtmlToText,
} from '../utils/jobFeeds';
import * as jobFeeds from '../utils/jobFeeds';

function renderPhase8(route) {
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

describe('jobFeeds normalization, caching, and India search links', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await clearAllLocalDb();
  });

  it('strips HTML safely and normalizes Remotive, Arbeitnow, and Jobicy listings', () => {
    expect(stripHtmlToText('<p>Hello<script>evil()</script> <b>World</b></p>')).toBe('Hello World');

    const rem = normalizeRemotiveJob({
      id: 1,
      title: 'Frontend Engineer',
      company_name: 'Remote Co',
      url: 'https://remotive.com/jobs/1',
      salary: '$80k - $100k',
      candidate_required_location: 'Worldwide',
      description: '<p>React role</p>',
      tags: ['react'],
    });
    expect(rem.sourceName).toBe('Remotive');
    expect(rem.salary).toBe('$80k - $100k');

    const arb = normalizeArbeitnowJob({
      slug: 'eng-eu',
      title: 'React Dev',
      company_name: 'Euro GmbH',
      url: 'https://www.arbeitnow.com/jobs/eng-eu',
      remote: true,
      location: 'Berlin',
      created_at: 1735516800,
      description: '<p>TypeScript</p>',
    });
    expect(arb.sourceName).toBe('Arbeitnow');
    expect(arb.salary).toBe(''); // Never invented

    const jbc = normalizeJobicyJob({
      id: 42,
      jobTitle: 'UI Engineer',
      companyName: 'Cloud Inc',
      url: 'https://jobicy.com/jobs/42',
      jobGeo: 'Europe',
      jobExcerpt: 'Build accessible interfaces',
    });
    expect(jbc.sourceName).toBe('Jobicy');
    expect(jbc.salary).toBe('');
  });

  it('caches live fetch in IndexedDB for 6 hours and reports failures honestly', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        jobs: [
          {
            id: 99,
            title: 'Senior React Dev',
            company_name: 'Example Co',
            url: 'https://remotive.com/jobs/99',
            salary: '',
          },
        ],
      }),
    });

    const source = {
      id: 'remotive',
      name: 'Remotive',
      url: 'https://remotive.com/api/remote-jobs',
    };

    const first = await fetchJobSource(source, { fetchImpl: fetchMock, now: 1000 });
    expect(first.status).toBe('live');
    expect(first.jobs).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await fetchJobSource(source, { fetchImpl: fetchMock, now: 5000 });
    expect(second.status).toBe('cached');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const failFetch = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const failed = await fetchJobSource(
      { id: 'jobicy', name: 'Jobicy', url: 'https://jobicy.com/api/v2/remote-jobs' },
      { fetchImpl: failFetch, now: 1000 }
    );
    expect(failed.status).toBe('error');
    expect(failed.jobs).toHaveLength(0);
    expect(failed.message).toMatch(/CORS|network/i);
  });

  it('builds safe India search links for LinkedIn, Naukri, and Indeed', () => {
    const links = buildIndiaSearchLinks('React Developer', 'Bengaluru');
    expect(links.map((l) => l.name)).toEqual(['LinkedIn', 'Naukri', 'Indeed India']);
    expect(links[0].url).toContain('linkedin.com/jobs/search');
    expect(links[0].url).toContain('React%20Developer');
    expect(links[1].url).toContain('naukri.com');
    expect(links[2].url).toContain('in.indeed.com');
  });
});

describe('Phase 8 pages (Find Jobs & Application Tracker)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    await clearAllLocalDb();
  });

  it('Find Jobs credits sources, displays salary only when provided, handles partial failure, and saves to Tracker', async () => {
    vi.spyOn(jobFeeds, 'fetchJobSource').mockImplementation(async (source) => {
      if (source.id === 'remotive') {
        return {
          sourceId: 'remotive',
          sourceName: 'Remotive',
          status: 'live',
          jobs: [
            {
              id: 'r1',
              sourceId: 'remotive',
              sourceName: 'Remotive',
              sourceHome: 'https://remotive.com',
              title: 'Frontend Engineer',
              company: 'Northstar Co',
              location: 'Remote',
              remote: true,
              jobType: 'Full-time',
              salary: '$90k/yr',
              tags: ['React'],
              publishedAt: '2026-12-28',
              url: 'https://remotive.com/jobs/r1',
              description: 'React and TypeScript role',
              excerpt: 'React and TypeScript role',
            },
          ],
          message: 'Loaded 1 live listing(s).',
        };
      }
      return {
        sourceId: source.id,
        sourceName: source.name,
        status: 'error',
        jobs: [],
        message: `${source.name} unavailable.`,
      };
    });

    const user = userEvent.setup();
    renderPhase8('/jobs');

    expect(await screen.findByText('Frontend Engineer')).toBeInTheDocument();
    expect(screen.getByText('Listings are mostly remote or European')).toBeInTheDocument();
    expect(screen.getByText('$90k/yr')).toBeInTheDocument();
    expect(screen.getByText('via Remotive')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /LinkedIn/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Naukri/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Indeed India/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await listApplications()).toHaveLength(1));
  });

  it('Application Tracker adds, moves across stages, and deletes applications cleanly', async () => {
    const user = userEvent.setup();
    renderPhase8('/tracker');

    await user.click((await screen.findAllByRole('button', { name: 'Add application' }))[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Add application' });
    await user.type(within(dialog).getByLabelText('Role title'), 'UI Engineer');
    await user.type(within(dialog).getByLabelText('Company'), 'Alpha Labs');
    await user.click(within(dialog).getByRole('button', { name: 'Save application' }));

    expect(await screen.findByText('UI Engineer')).toBeInTheDocument();
    const stageSelect = screen.getByLabelText('Stage for UI Engineer');
    await user.selectOptions(stageSelect, 'interview');
    await waitFor(async () => {
      const apps = await listApplications();
      expect(apps[0].status).toBe('interview');
    });

    await user.click(screen.getByRole('button', { name: 'Delete UI Engineer' }));
    const confirmDialog = await screen.findByRole('dialog', { name: 'Delete application?' });
    await user.click(within(confirmDialog).getByRole('button', { name: 'Confirm delete' }));
    expect(await screen.findByText('No applications tracked yet')).toBeInTheDocument();
  });
});
