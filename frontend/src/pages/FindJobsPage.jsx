import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Globe,
  RefreshCw,
  Search,
  Target,
  XCircle,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  StatusBadge,
  useToast,
} from '../components';
import { useAnalysis } from '../context/AnalysisContext';
import {
  JOB_SOURCES,
  buildIndiaSearchLinks,
  fetchJobSource,
} from '../utils/jobFeeds';
import { matchResumeToJob } from '../utils/jobMatcher';

export function FindJobsPage() {
  const navigate = useNavigate();
  const { analysis, applications, addApplication, saveJobAnalysis, logActivity } = useAnalysis();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [indiaLocation, setIndiaLocation] = useState('India');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [remoteOnly, setRemoteOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sourceStates, setSourceStates] = useState([]);
  const [jobs, setJobs] = useState([]);

  const hasRealResume = Boolean(analysis && !analysis.isSample && analysis.text);

  const trackedUrls = useMemo(
    () => new Set(applications.map((a) => String(a.url || '').trim()).filter(Boolean)),
    [applications]
  );

  const loadFeeds = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const results = await Promise.all(
        JOB_SOURCES.map((src) => fetchJobSource(src, { forceRefresh }))
      );
      setSourceStates(
        results.map((r) => ({
          id: r.sourceId,
          name: r.sourceName,
          status: r.status,
          count: r.jobs.length,
          message: r.message,
        }))
      );
      const merged = results.flatMap((r) => r.jobs);
      merged.sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));
      setJobs(merged);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFeeds(false);
  }, [loadFeeds]);

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((job) => {
      if (sourceFilter !== 'all' && job.sourceId !== sourceFilter) return false;
      if (remoteOnly && !job.remote) return false;
      if (!q) return true;
      return `${job.title} ${job.company} ${job.location} ${job.tags.join(' ')} ${job.excerpt}`
        .toLowerCase()
        .includes(q);
    });
  }, [jobs, query, sourceFilter, remoteOnly]);

  const indiaLinks = useMemo(
    () => buildIndiaSearchLinks(query, indiaLocation),
    [query, indiaLocation]
  );

  const handleSaveToTracker = async (job) => {
    if (trackedUrls.has(job.url)) {
      showToast({ variant: 'info', title: 'Already saved', message: 'This job is already in your tracker.' });
      return;
    }
    const saved = await addApplication({
      title: job.title,
      company: job.company,
      location: job.location,
      url: job.url,
      source: job.sourceName,
      salary: job.salary || '',
      notes: job.excerpt || '',
      status: 'saved',
    });
    if (saved) {
      logActivity('Saved job to Tracker', `${job.title} (${job.sourceName})`);
      showToast({
        variant: 'success',
        title: 'Saved to Tracker',
        message: `Added "${job.title}" under Saved.`,
      });
    }
  };

  const handleMatchResume = async (job) => {
    const match = matchResumeToJob(hasRealResume ? analysis.text : '', job.description || job.excerpt);
    await saveJobAnalysis({
      title: job.title,
      company: job.company,
      description: job.description || job.excerpt,
      ...match,
    });
    logActivity('Matched public job', `${job.title} (${match.matchPercent}%)`);
    navigate('/job-match');
  };

  return (
    <AppShell
      title="Find Jobs"
      subtitle="Real listings from Remotive, Jobicy, and Arbeitnow public APIs — cached locally for 6 hours."
      headerRight={
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          loading={refreshing}
          onClick={() => loadFeeds(true)}
        >
          Refresh feeds
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Highlighted regional honesty banner (single .ui-card-highlight per view) */}
        <Card highlighted padding="md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <Globe className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold text-[var(--color-highlight-text)]">
                  Listings are mostly remote or European
                </h2>
                <p className="text-[12px] text-[var(--color-highlight-muted)]">
                  No invented salaries, applicant counts, or fake verification badges. Every card
                  credits its source API and links directly to the original posting.
                </p>
              </div>
            </div>
            <span className="font-mono-score shrink-0 rounded-full border border-current/25 px-3 py-1 text-[11px]">
              {filteredJobs.length} shown
            </span>
          </div>
        </Card>

        {/* Search & India Job Search Links */}
        <Card padding="md">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)] sm:items-end">
              <Input
                id="jobs-search-query"
                label="Filter keyword"
                icon={Search}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., React, Frontend, Python..."
              />

              <div className="flex flex-col gap-1.5 min-w-0">
                <label
                  htmlFor="jobs-source-filter"
                  className="text-sm font-medium text-[var(--color-text)]"
                >
                  Source API
                </label>
                <select
                  id="jobs-source-filter"
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  className="ui-input"
                >
                  <option value="all">All sources</option>
                  {JOB_SOURCES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <Input
                id="jobs-india-location"
                label="India location"
                value={indiaLocation}
                onChange={(e) => setIndiaLocation(e.target.value)}
                placeholder="India, Bengaluru, Pune..."
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-semibold text-[var(--color-text-muted)]">
                  Search for India:
                </span>
                {indiaLinks.map((link) => (
                  <a
                    key={link.name}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="secondary" size="sm" iconRight={ExternalLink}>
                      {link.name}
                    </Button>
                  </a>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-[12px] font-medium text-[var(--color-text)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remoteOnly}
                  onChange={(e) => setRemoteOnly(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-inverse-bg)]"
                />
                <span>Remote only</span>
              </label>
            </div>
          </div>
        </Card>

        {/* Source Attribution & Status Row */}
        {sourceStates.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Job API source status">
            {sourceStates.map((st) => (
              <div
                key={st.id}
                className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[var(--color-text)]">
                    {st.name}
                  </span>
                  {st.status === 'error' ? (
                    <StatusBadge variant="error" icon={XCircle}>
                      Unavailable
                    </StatusBadge>
                  ) : (
                    <StatusBadge
                      variant={st.status === 'live' ? 'success' : 'info'}
                      icon={CheckCircle2}
                    >
                      {st.status === 'live'
                        ? `Live (${st.count})`
                        : st.status === 'cached'
                          ? `Cached (${st.count})`
                          : `Stale (${st.count})`}
                    </StatusBadge>
                  )}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">{st.message}</p>
              </div>
            ))}
          </div>
        )}

        {/* Listings Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton variant="card" label="Loading jobs" />
            <Skeleton variant="card" label="Loading jobs" />
            <Skeleton variant="card" label="Loading jobs" />
          </div>
        ) : filteredJobs.length === 0 ? (
          <Card>
            <EmptyState
              icon={Briefcase}
              title="No matching job listings"
              description="Try clearing your keyword filter, refreshing the public feeds, or opening the India search links above."
              actionLabel="Refresh feeds"
              onAction={() => loadFeeds(true)}
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredJobs.slice(0, 60).map((job) => {
              const isSaved = trackedUrls.has(job.url);
              return (
                <Card
                  key={job.id}
                  interactive
                  padding="md"
                  className="flex h-full flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="ui-tag text-[11px]">via {job.sourceName}</span>
                      {job.publishedAt && (
                        <span className="font-mono-score text-[11px] text-[var(--color-text-muted)]">
                          {job.publishedAt}
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <h3 className="text-[16px] font-semibold leading-snug text-[var(--color-text)] break-words">
                        {job.title}
                      </h3>
                      <p className="truncate text-[13px] font-medium text-[var(--color-text-muted)]">
                        {job.company}
                      </p>
                    </div>

                    <p className="text-[12px] text-[var(--color-text-muted)]">
                      {job.location}
                      {job.jobType ? ` · ${job.jobType}` : ''}
                    </p>

                    {/* Salary ONLY when API genuinely provided it */}
                    {job.salary && (
                      <p className="font-mono-score text-[12px] font-semibold text-[var(--color-text)]">
                        {job.salary}
                      </p>
                    )}

                    {job.excerpt && (
                      <p className="text-[12px] leading-relaxed text-[var(--color-text-muted)] line-clamp-3">
                        {job.excerpt}
                      </p>
                    )}

                    {job.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {job.tags.slice(0, 4).map((tag) => (
                          <span key={tag} className="ui-tag text-[10.5px]">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant={isSaved ? 'primary' : 'secondary'}
                        size="sm"
                        icon={Bookmark}
                        onClick={() => handleSaveToTracker(job)}
                        className="px-3"
                      >
                        {isSaved ? 'Saved' : 'Save'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Target}
                        onClick={() => handleMatchResume(job)}
                        className="px-2.5"
                      >
                        Match
                      </Button>
                    </div>

                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View original ${job.title} post on ${job.sourceName}`}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--color-link)] underline underline-offset-4 hover:opacity-75"
                    >
                      <span>Apply</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <p className="text-[11px] text-[var(--color-text-muted)]">
          Source attribution:{' '}
          {JOB_SOURCES.map((s, idx) => (
            <span key={s.id}>
              <a
                href={s.homeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--color-link)] underline underline-offset-2 hover:opacity-75"
              >
                {s.name}
              </a>
              {idx < JOB_SOURCES.length - 1 ? ' · ' : ''}
            </span>
          ))}
          . Cached locally for 6 hours to respect public API rate limits.
        </p>
      </div>
    </AppShell>
  );
}
