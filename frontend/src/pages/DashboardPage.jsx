import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  BadgeCheck,
  Bell,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  History,
  Mail,
  Menu,
  Moon,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  MacToggle,
  Skeleton,
  StatusBadge,
  Table,
  useToast,
} from '../components';
import {
  AboutModal,
  JobDetailsDrawer,
  MockInterviewModal,
  UploadResumeModal,
} from '../components/DashboardModals';
import { analysisApi, jobsApi, resumesApi } from '../api/services';
import { normalizeApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const BOOKMARKS_KEY = 'draftiq_bookmarked_jobs';

function loadBookmarks() {
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function parseSalaryRange(text) {
  if (!text) return null;
  const match = text.match(/\$\s*(\d{2,3})\s*[kK]\s*[-–to]+\s*\$?\s*(\d{2,3})\s*[kK]/);
  if (match) {
    return { min: Number(match[1]), max: Number(match[2]), label: `$${match[1]}K - $${match[2]}K` };
  }
  return null;
}

function inferWorkMode(job) {
  const hay = `${job.location || ''} ${job.raw_description || ''}`.toLowerCase();
  if (hay.includes('hybrid')) return 'Hybrid';
  if (hay.includes('remote') || hay.includes('distant')) return 'Remote';
  if (hay.includes('on-site') || hay.includes('onsite')) return 'On-Site';
  return '';
}

function inferJobType(job) {
  const hay = (job.raw_description || '').toLowerCase();
  if (hay.includes('contract') || hay.includes('freelance')) return 'Contract';
  if (hay.includes('part time') || hay.includes('part-time')) return 'Part time';
  if (hay.includes('full time') || hay.includes('full-time')) return 'Full time';
  return '';
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [analyses, setAnalyses] = useState([]);

  // Search & filter state (matches reference controls)
  const [keywords, setKeywords] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [expFilter, setExpFilter] = useState('');
  const [jobTypeFilter, setJobTypeFilter] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [salaryPeriod, setSalaryPeriod] = useState('Yearly');
  const [salaryMin, setSalaryMin] = useState(35);
  const [salaryMax, setSalaryMax] = useState(150);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [bookmarks, setBookmarks] = useState(loadBookmarks);
  const [aiMatchEnabled, setAiMatchEnabled] = useState(false);
  const [activeCardId, setActiveCardId] = useState(null);
  const [runningMatch, setRunningMatch] = useState(false);

  // Panels, drawers & modals
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, j, a] = await Promise.all([
        resumesApi.list(),
        jobsApi.list(true),
        analysisApi.list(),
      ]);
      setResumes(r || []);
      setJobs(j || []);
      setAnalyses(a || []);
      if (j?.length) {
        setActiveCardId((prev) => prev || j[0].id);
      }
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...bookmarks]));
    } catch {
      // Ignore storage quota errors
    }
  }, [bookmarks]);

  const completedResumes = useMemo(
    () => resumes.filter((r) => r.status === 'completed'),
    [resumes]
  );
  const primaryResume = completedResumes[0] || resumes[0] || null;
  const latestAnalysis = analyses[0] || null;

  // Map job_description_id -> latest analysis result for that job
  const analysisByJobId = useMemo(() => {
    const map = new Map();
    for (const a of analyses) {
      if (a.job_description_id && !map.has(a.job_description_id)) {
        map.set(a.job_description_id, a);
      }
    }
    return map;
  }, [analyses]);

  const companies = useMemo(() => {
    const set = new Set();
    for (const j of jobs) {
      if (j.company) set.add(j.company);
    }
    return [...set].sort();
  }, [jobs]);

  const enrichedJobs = useMemo(
    () =>
      jobs.map((job) => {
        const sal = parseSalaryRange(job.raw_description);
        const mode = inferWorkMode(job);
        const jobType = inferJobType(job);
        const parsed = job.parsed_json || {};
        const reqSkills = parsed.mandatory_skills || [];
        const prefSkills = parsed.preferred_skills || [];
        const match = analysisByJobId.get(job.id) || null;
        return {
          ...job,
          salary: sal,
          mode,
          jobType,
          reqSkills,
          prefSkills,
          analysis: match,
          matchScore: match ? Math.round(Number(match.overall_score || 0)) : null,
        };
      }),
    [jobs, analysisByJobId]
  );

  const filteredJobs = useMemo(() => {
    const kw = keywords.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    const sk = skillFilter.trim().toLowerCase();

    let list = enrichedJobs.filter((job) => {
      if (bookmarkedOnly && !bookmarks.has(job.id)) return false;
      const skillText = [...job.reqSkills, ...job.prefSkills].map((s) => s.name).join(' ');
      if (kw && !`${job.title} ${job.company || ''} ${job.raw_description || ''} ${skillText}`.toLowerCase().includes(kw)) {
        return false;
      }
      if (loc && !`${job.location || ''} ${job.mode}`.toLowerCase().includes(loc)) return false;
      if (expFilter && (job.experience_level || '').toLowerCase() !== expFilter.toLowerCase()) {
        return false;
      }
      if (jobTypeFilter && job.jobType !== jobTypeFilter) return false;
      if (companyFilter && job.company !== companyFilter) return false;
      if (scheduleFilter && job.jobType !== scheduleFilter) return false;
      if (modeFilter && job.mode !== modeFilter) return false;
      if (sk && !`${skillText} ${job.raw_description || ''}`.toLowerCase().includes(sk)) return false;
      if (job.salary && (job.salary.max < salaryMin || job.salary.min > salaryMax)) {
        return false;
      }
      return true;
    });

    if (aiMatchEnabled) {
      list = [...list].sort((a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1));
    }
    return list;
  }, [
    enrichedJobs,
    keywords,
    locationFilter,
    expFilter,
    jobTypeFilter,
    companyFilter,
    scheduleFilter,
    modeFilter,
    skillFilter,
    salaryMin,
    salaryMax,
    bookmarkedOnly,
    bookmarks,
    aiMatchEnabled,
  ]);

  const toggleBookmark = (jobId, e) => {
    e.stopPropagation();
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(jobId)) next.delete(jobId);
      else next.add(jobId);
      return next;
    });
  };

  const resetFilters = () => {
    setKeywords('');
    setLocationFilter('');
    setExpFilter('');
    setJobTypeFilter('');
    setCompanyFilter('');
    setScheduleFilter('');
    setModeFilter('');
    setSkillFilter('');
    setSalaryMin(35);
    setSalaryMax(150);
    setBookmarkedOnly(false);
  };

  const handleRunMatchForJob = async (jobId) => {
    const resume = completedResumes[0];
    if (!resume) {
      setUploadModalOpen(true);
      return;
    }
    setRunningMatch(true);
    try {
      const created = await analysisApi.run({
        resume_id: resume.id,
        job_description_id: jobId,
      });
      setAnalyses((prev) => [created, ...prev]);
      setAiMatchEnabled(true);
      showToast({
        variant: 'success',
        title: 'Match complete',
        message: `Scored ${Math.round(Number(created.overall_score || 0))}/100 against ${resume.original_filename}.`,
      });
    } catch (err) {
      showToast({ variant: 'error', title: 'Match failed', message: normalizeApiError(err).message });
    } finally {
      setRunningMatch(false);
    }
  };

  const handleGetMatched = async () => {
    if (!completedResumes.length) {
      setUploadModalOpen(true);
      return;
    }
    setAiMatchEnabled(true);
    const unmatched = enrichedJobs.find((j) => !j.analysis);
    if (unmatched) {
      await handleRunMatchForJob(unmatched.id);
    } else if (enrichedJobs.length) {
      showToast({
        variant: 'info',
        title: 'AI match sorting enabled',
        message: 'Job cards are ranked by your latest match scores.',
      });
    }
  };

  const firstName = (user?.full_name || 'Candidate').trim().split(/\s+/)[0];
  const initials = (user?.full_name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const avgScore = analyses.length
    ? Math.round(analyses.reduce((sum, a) => sum + Number(a.overall_score || 0), 0) / analyses.length)
    : null;
  const latestCoverage = latestAnalysis
    ? Math.round(Number(latestAnalysis.skill_coverage_score || 0))
    : null;
  const ocrIssues = resumes.filter((r) => r.status === 'needs_ocr' || r.status === 'failed');

  const trendData = [...analyses]
    .slice(0, 8)
    .reverse()
    .map((item, idx) => ({
      label: `Run ${idx + 1}`,
      overall: Number(item.overall_score || 0),
      skills: Number(item.skill_coverage_score || 0),
    }));

  const recentColumns = [
    {
      key: 'job_title',
      header: 'Role',
      render: (row) => row.explanation_json?.job_title || 'Job Description',
    },
    {
      key: 'resume_filename',
      header: 'Resume',
      render: (row) => row.explanation_json?.resume_filename || 'Resume',
    },
    {
      key: 'overall_score',
      header: 'Score',
      sortable: true,
      numeric: true,
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {Math.round(Number(row.overall_score || 0))}/100
        </span>
      ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (row) => (
        <Link to={`/matches?id=${row.id}`}>
          <Button variant="secondary" size="sm">
            Inspect
          </Button>
        </Link>
      ),
    },
  ];

  const leftPct = ((salaryMin - 20) / 180) * 100;
  const rightPct = 100 - ((salaryMax - 20) / 180) * 100;

  return (
    <div className="dash-backdrop py-3 px-2.5 sm:py-6 sm:px-5 lg:py-8 lg:px-8 flex items-start justify-center text-[var(--color-text)]">
      <div className="dash-shell w-full max-w-7xl p-4 sm:p-6 lg:p-7 relative min-w-0">
        {/* Top Navigation Bar */}
        <header className="flex items-center justify-between gap-3 pb-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0 rounded-full pr-2"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] shadow-sm">
              <ArrowUp className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold tracking-tight">DraftIQ</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
            <Link
              to="/dashboard"
              aria-current="page"
              className="rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] px-5 py-2 text-xs font-medium"
            >
              Find Jobs
            </Link>
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-hover)] transition-colors cursor-pointer"
            >
              My Resume
            </button>
            <Link
              to="/resumes/analysis"
              className="rounded-full px-4 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-hover)] transition-colors"
            >
              AI CV Analysis
            </Link>
            <button
              type="button"
              onClick={() => setInterviewOpen(true)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-hover)] transition-colors cursor-pointer"
            >
              Mock Interview
            </button>
            <Link
              to="/learning"
              className="rounded-full px-4 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-hover)] transition-colors"
            >
              Career Coach
            </Link>
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-hover)] transition-colors cursor-pointer"
            >
              About
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0 relative">
            <Link
              to="/history"
              aria-label="Match history"
              className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-border)] shadow-sm hover:bg-[var(--color-hover)] transition-colors"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen((o) => !o)}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-border)] shadow-sm hover:bg-[var(--color-hover)] transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {(ocrIssues.length > 0 || latestAnalysis) && (
                <span
                  aria-hidden="true"
                  className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-[var(--color-inverse-bg)]"
                />
              )}
            </button>

            {notificationsOpen && (
              <div
                role="status"
                className="absolute right-0 top-12 z-30 w-72 rounded-[16px] border border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] p-4 shadow-xl space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Workspace Notices</span>
                  <button
                    type="button"
                    aria-label="Close notifications"
                    onClick={() => setNotificationsOpen(false)}
                    className="cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {ocrIssues.length > 0 && (
                  <p className="rounded-[10px] border border-dashed border-[var(--color-border-muted)] p-2 text-[var(--color-text-muted)]">
                    {ocrIssues.length} resume(s) need OCR or reprocessing.
                  </p>
                )}
                {latestAnalysis ? (
                  <p className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
                    Latest match: <strong>{Math.round(Number(latestAnalysis.overall_score))}/100</strong> for{' '}
                    {latestAnalysis.explanation_json?.job_title || 'saved job'}.
                  </p>
                ) : (
                  <p className="text-[var(--color-text-muted)]">No new match alerts yet.</p>
                )}
              </div>
            )}

            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2 py-1 shadow-sm">
              <Sun className="h-3 w-3" aria-hidden="true" />
              <MacToggle
                checked={isDark}
                onChange={toggleTheme}
                size="sm"
                aria-label="Dark mode"
                id="dash-theme-toggle"
              />
              <Moon className="h-3 w-3" aria-hidden="true" />
            </div>

            <Link
              to="/profile"
              aria-label="Account profile"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-xs font-semibold border-2 border-[var(--color-surface-elevated)] shadow-sm"
            >
              {initials || 'U'}
            </Link>

            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-border)] shadow-sm cursor-pointer"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Greeting Section */}
        <section className="pb-6 space-y-2">
          <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-[var(--color-text)]">
            Welcome back, {firstName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--color-text-muted)] tabular-nums">
            <span>{jobs.length} saved &amp; template role(s)</span>
            <span aria-hidden="true">|</span>
            <span>
              CV Score: <strong className="font-semibold text-[var(--color-text)]">{avgScore !== null ? `${avgScore}/100` : '—'}</strong>
            </span>
            <span aria-hidden="true">|</span>
            <span>
              Skill Coverage: <strong className="font-semibold text-[var(--color-text)]">{latestCoverage !== null ? `${latestCoverage}%` : '—'}</strong>
            </span>
            <span aria-hidden="true">|</span>
            <span>{resumes.length} resume(s)</span>
          </div>
        </section>

        {/* Horizontal Job Search Bar */}
        <section aria-label="Job search" className="mb-6">
          <form
            onSubmit={(e) => e.preventDefault()}
            className="rounded-[20px] bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-4 shadow-sm grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
          >
            <div className="lg:col-span-3 space-y-1.5">
              <label htmlFor="dash-keywords" className="block text-xs font-medium">
                Job Title / Keywords
              </label>
              <input
                id="dash-keywords"
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="e.g. Backend Developer, React"
                className="ui-input text-xs py-2.5"
              />
            </div>

            <div className="lg:col-span-3 space-y-1.5">
              <label htmlFor="dash-location" className="block text-xs font-medium">
                Location
              </label>
              <input
                id="dash-location"
                type="text"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder="e.g. Remote, New York, Berlin"
                className="ui-input text-xs py-2.5"
              />
            </div>

            <div className="lg:col-span-2 space-y-1.5">
              <label htmlFor="dash-exp" className="block text-xs font-medium">
                Experience Level
              </label>
              <select
                id="dash-exp"
                value={expFilter}
                onChange={(e) => setExpFilter(e.target.value)}
                className="ui-input text-xs py-2.5"
              >
                <option value="">All Levels</option>
                <option value="entry">Entry level</option>
                <option value="mid">Mid level</option>
                <option value="senior">Senior level</option>
                <option value="lead">Lead level</option>
              </select>
            </div>

            <div className="lg:col-span-2 space-y-1.5">
              <label htmlFor="dash-type" className="block text-xs font-medium">
                Job Type
              </label>
              <select
                id="dash-type"
                value={jobTypeFilter}
                onChange={(e) => setJobTypeFilter(e.target.value)}
                className="ui-input text-xs py-2.5"
              >
                <option value="">All Types</option>
                <option value="Full time">Full time</option>
                <option value="Part time">Part time</option>
                <option value="Contract">Contract</option>
              </select>
            </div>

            <div className="lg:col-span-2 flex items-center gap-2">
              <Button type="submit" variant="primary" fullWidth icon={Search} size="md">
                Search
              </Button>
              <button
                type="button"
                aria-label="Open filters"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                className="inline-flex lg:hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((k) => (
              <Skeleton key={k} variant="card" label="Loading dashboard metrics" />
            ))}
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load dashboard"
            message={error.message}
            requestId={error.request_id}
            onRetry={loadAll}
          />
        ) : (
          <div className="space-y-6">
            {/* Main Floating Layout: Left Icon Rail + 12-Col Grid */}
            <div className="flex items-start gap-4 lg:gap-5">
              {/* Floating Left-Side Icon Rail (Desktop xl+) */}
              <aside aria-label="Quick workspace navigation" className="hidden xl:flex flex-col gap-3 sticky top-6 pt-1 shrink-0">
                <Link
                  to="/profile"
                  title="User Profile"
                  aria-label="User Profile"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-border)] shadow-md hover:bg-[var(--color-inverse-bg)] hover:text-[var(--color-inverse-text)] transition-colors"
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  title="Saved Bookmarks"
                  aria-label="Saved Bookmarks"
                  aria-pressed={bookmarkedOnly}
                  onClick={() => setBookmarkedOnly((v) => !v)}
                  className={[
                    'flex h-11 w-11 items-center justify-center rounded-full border shadow-md transition-colors cursor-pointer',
                    bookmarkedOnly
                      ? 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] border-[var(--color-inverse-bg)]'
                      : 'bg-[var(--color-surface-elevated)] border-[var(--color-border)] hover:bg-[var(--color-inverse-bg)] hover:text-[var(--color-inverse-text)]',
                  ].join(' ')}
                >
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  title="My Resumes"
                  aria-label="My Resumes"
                  onClick={() => setUploadModalOpen(true)}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-border)] shadow-md hover:bg-[var(--color-inverse-bg)] hover:text-[var(--color-inverse-text)] transition-colors cursor-pointer"
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link
                  to="/jobs"
                  title="Manage Job Descriptions"
                  aria-label="Manage Job Descriptions"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-border)] shadow-md hover:bg-[var(--color-inverse-bg)] hover:text-[var(--color-inverse-text)] transition-colors"
                >
                  <Briefcase className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/history"
                  title="Recent Activity"
                  aria-label="Recent Activity"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-border)] shadow-md hover:bg-[var(--color-inverse-bg)] hover:text-[var(--color-inverse-text)] transition-colors"
                >
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/settings"
                  title="Settings"
                  aria-label="Settings"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-surface-elevated)] border border-[var(--color-border)] shadow-md hover:bg-[var(--color-inverse-bg)] hover:text-[var(--color-inverse-text)] transition-colors"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                </Link>
              </aside>

              {/* 12-Col Main Grid */}
              <main className="flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* LEFT COLUMN: AI Resume Matching Card + Filters Panel */}
                <div className="lg:col-span-3 flex flex-col gap-5">
                  <section className="rounded-[20px] bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-5 shadow-sm flex flex-col gap-4">
                    <div className="text-center space-y-1">
                      <h2 className="text-base font-semibold tracking-tight">
                        Let AI find your ideal job
                      </h2>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Upload your resume and discover opportunities that match your skills.
                      </p>
                    </div>

                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Upload your PDF resume"
                      onClick={() => setUploadModalOpen(true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setUploadModalOpen(true);
                        }
                      }}
                      className="rounded-[12px] bg-[var(--color-surface)] border border-dashed border-[var(--color-border-muted)] p-6 flex flex-col items-center justify-center text-center gap-2.5 cursor-pointer hover:border-[var(--color-border-strong)] transition-colors"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--color-surface-elevated)] border border-[var(--color-border)] text-[var(--color-text-muted)]">
                        <FileText className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Click to upload a PDF resume or drag it in the modal.
                      </p>
                      {primaryResume && (
                        <StatusBadge variant="success" icon={CheckCircle2}>
                          <span className="truncate max-w-[160px]">{primaryResume.original_filename}</span>
                        </StatusBadge>
                      )}
                    </div>

                    <Button
                      variant="primary"
                      fullWidth
                      loading={runningMatch}
                      onClick={handleGetMatched}
                    >
                      {aiMatchEnabled ? `Matched (${enrichedJobs.filter((j) => j.analysis).length} Roles)` : 'Get Matched'}
                    </Button>
                  </section>

                  <section
                    className={[
                      mobileFiltersOpen ? 'flex' : 'hidden lg:flex',
                      'rounded-[20px] bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-5 shadow-sm flex-col gap-4',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold">Filters</h2>
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] underline-offset-2 hover:underline cursor-pointer"
                      >
                        Reset all
                      </button>
                    </div>

                    <div className="space-y-3.5 text-xs">
                      <div className="space-y-1">
                        <label htmlFor="filter-company" className="block font-medium">
                          Company / Industry
                        </label>
                        <select
                          id="filter-company"
                          value={companyFilter}
                          onChange={(e) => setCompanyFilter(e.target.value)}
                          className="ui-input text-xs py-2"
                        >
                          <option value="">All Companies</option>
                          {companies.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="filter-schedule" className="block font-medium">
                          Work Schedule
                        </label>
                        <select
                          id="filter-schedule"
                          value={scheduleFilter}
                          onChange={(e) => setScheduleFilter(e.target.value)}
                          className="ui-input text-xs py-2"
                        >
                          <option value="">Flexible Hours</option>
                          <option value="Full time">Full time</option>
                          <option value="Part time">Part time</option>
                          <option value="Contract">Contract</option>
                        </select>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">Salary Range</span>
                          <select
                            aria-label="Salary period"
                            value={salaryPeriod}
                            onChange={(e) => setSalaryPeriod(e.target.value)}
                            className="rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs"
                          >
                            <option>Yearly</option>
                            <option>Monthly</option>
                          </select>
                        </div>
                        <div className="range-slider-wrap">
                          <div className="range-slider-track" />
                          <div
                            className="range-slider-fill"
                            style={{ left: `${leftPct}%`, right: `${rightPct}%` }}
                          />
                          <input
                            type="range"
                            min={20}
                            max={200}
                            value={salaryMin}
                            aria-label="Minimum salary"
                            onChange={(e) => setSalaryMin(Math.min(Number(e.target.value), salaryMax - 10))}
                            className="range-input"
                          />
                          <input
                            type="range"
                            min={20}
                            max={200}
                            value={salaryMax}
                            aria-label="Maximum salary"
                            onChange={(e) => setSalaryMax(Math.max(Number(e.target.value), salaryMin + 10))}
                            className="range-input"
                          />
                        </div>
                        <div className="flex items-center justify-between tabular-nums font-medium">
                          <span>${salaryMin}K</span>
                          <span>${salaryMax}K</span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block font-medium">Work Mode</span>
                        <div className="flex flex-wrap gap-1.5">
                          {['Remote', 'Hybrid', 'On-Site'].map((mode) => {
                            const active = modeFilter === mode;
                            return (
                              <button
                                key={mode}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setModeFilter(active ? '' : mode)}
                                className={[
                                  'rounded-full border px-3 py-1 text-xs transition-colors cursor-pointer',
                                  active
                                    ? 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] border-[var(--color-inverse-bg)]'
                                    : 'bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-border-strong)]',
                                ].join(' ')}
                              >
                                {mode}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="filter-skills" className="block font-medium">
                          Skills
                        </label>
                        <input
                          id="filter-skills"
                          type="text"
                          value={skillFilter}
                          onChange={(e) => setSkillFilter(e.target.value)}
                          placeholder="e.g. Python, React, Docker"
                          className="ui-input text-xs py-2"
                        />
                      </div>
                    </div>
                  </section>
                </div>

                {/* RIGHT 3 COLUMNS: Job Cards Grid + Real Trend Chart */}
                <section aria-label="Job listings" className="lg:col-span-9 flex flex-col gap-5 min-w-0">
                  {aiMatchEnabled && (
                    <div className="rounded-[16px] bg-[var(--color-surface-elevated)] border border-[var(--color-border-strong)] px-5 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-xs">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)]">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <p>
                          <strong>AI Resume Match active</strong> — roles ranked by your real DraftIQ match scores.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAiMatchEnabled(false)}
                        className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] underline cursor-pointer"
                      >
                        Clear match
                      </button>
                    </div>
                  )}

                  {filteredJobs.length === 0 ? (
                    <div className="rounded-[20px] bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-8">
                      <EmptyState
                        title={jobs.length === 0 ? 'No match runs yet' : 'No matching roles found'}
                        description={
                          jobs.length === 0
                            ? 'Upload a resume, save a job description, and run your first explainable match.'
                            : 'Try clearing search keywords, work mode chips, or bookmark filtering.'
                        }
                        actionLabel={jobs.length === 0 ? 'Go to Match Results' : 'Reset Filters'}
                        onAction={() => (jobs.length === 0 ? navigate('/matches') : resetFilters())}
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
                      {filteredJobs.map((job) => {
                        const isInverted = job.id === activeCardId;
                        const isBookmarked = bookmarks.has(job.id);
                        const logoChar = (job.company || job.title || 'J')[0].toUpperCase();
                        const createdLabel = job.created_at
                          ? new Date(job.created_at).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })
                          : 'Saved';
                        const tags = [
                          job.jobType,
                          job.mode,
                          job.experience_level ? `${job.experience_level} level` : '',
                        ].filter(Boolean);

                        return (
                          <article
                            key={job.id}
                            onMouseEnter={() => setActiveCardId(job.id)}
                            className={[
                              'rounded-[20px] p-5 flex flex-col justify-between gap-4 transition-colors duration-200',
                              isInverted
                                ? 'dash-card-active'
                                : 'bg-[var(--color-surface-elevated)] text-[var(--color-text)] border border-[var(--color-border)] shadow-sm',
                            ].join(' ')}
                          >
                            <header className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={[
                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold border',
                                    isInverted
                                      ? 'bg-[var(--color-card-dark-text)] text-[var(--color-card-dark)] border-transparent'
                                      : 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] border-transparent',
                                  ].join(' ')}
                                >
                                  {logoChar}
                                </span>
                                <span
                                  className={[
                                    'rounded-full px-3 py-1 text-xs font-medium truncate',
                                    isInverted
                                      ? 'bg-[var(--color-card-dark-text)] text-[var(--color-card-dark)]'
                                      : 'bg-[var(--color-surface)] text-[var(--color-text-muted)]',
                                  ].join(' ')}
                                >
                                  {createdLabel}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => toggleBookmark(job.id, e)}
                                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
                                className={[
                                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer',
                                  isInverted
                                    ? 'bg-[var(--color-card-dark-text)] text-[var(--color-card-dark)] border-transparent'
                                    : isBookmarked
                                      ? 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] border-[var(--color-inverse-bg)]'
                                      : 'bg-[var(--color-surface-elevated)] border-[var(--color-border)] hover:bg-[var(--color-hover)]',
                                ].join(' ')}
                              >
                                <Bookmark
                                  className={['h-4 w-4', isBookmarked ? 'fill-current' : ''].join(' ')}
                                  aria-hidden="true"
                                />
                              </button>
                            </header>

                            <div className="space-y-1.5 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={[
                                      'text-xs font-medium truncate',
                                      isInverted
                                        ? 'text-[var(--color-card-dark-muted)]'
                                        : 'text-[var(--color-text-muted)]',
                                    ].join(' ')}
                                  >
                                    {job.company || 'Saved Role'}
                                  </span>
                                  <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                </div>
                                {job.matchScore !== null && (
                                  <span
                                    className={[
                                      'rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums shrink-0',
                                      isInverted
                                        ? 'bg-[var(--color-card-dark-text)] text-[var(--color-card-dark)]'
                                        : 'bg-[var(--color-surface)] border border-[var(--color-border-strong)]',
                                    ].join(' ')}
                                  >
                                    {job.matchScore}% Match
                                  </span>
                                )}
                              </div>
                              <h3 className="text-base font-semibold leading-snug">{job.title}</h3>
                              <p
                                className={[
                                  'text-xs truncate',
                                  isInverted
                                    ? 'text-[var(--color-card-dark-muted)]'
                                    : 'text-[var(--color-text-muted)]',
                                ].join(' ')}
                              >
                                {tags.length ? tags.join(' · ') : (job.location || 'Review job details')}
                              </p>
                              <p className="pt-1 font-mono text-xs tabular-nums">
                                {job.salary
                                  ? job.salary.label
                                  : `${job.reqSkills.length} required · ${job.prefSkills.length} preferred`}
                              </p>
                            </div>

                            <footer
                              className={[
                                'flex items-center justify-between pt-3 border-t',
                                isInverted
                                  ? 'border-[var(--color-card-dark-muted)]/40'
                                  : 'border-[var(--color-border)]',
                              ].join(' ')}
                            >
                              <div
                                className={[
                                  'flex items-center gap-3 text-xs tabular-nums',
                                  isInverted
                                    ? 'text-[var(--color-card-dark-muted)]'
                                    : 'text-[var(--color-text-muted)]',
                                ].join(' ')}
                              >
                                <span className="inline-flex items-center gap-1" title="Required skills">
                                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                                  {job.reqSkills.length}
                                </span>
                                <span className="inline-flex items-center gap-1" title="Preferred skills">
                                  <FileCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                  {job.prefSkills.length}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSelectedJob(job)}
                                className={[
                                  'rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                                  isInverted
                                    ? 'bg-[var(--color-card-dark-text)] text-[var(--color-card-dark)] hover:opacity-90'
                                    : 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] hover:opacity-90',
                                ].join(' ')}
                              >
                                Details
                              </button>
                            </footer>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {/* Analytics & Recent Match Runs (real data, monochrome patterns) */}
                  <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                    <Card
                      elevated
                      className="xl:col-span-6"
                      title="Match Score Trend"
                      subtitle="Solid = Overall Score • Diagonal hatch = Technical Skills"
                    >
                      {trendData.length === 0 ? (
                        <p className="py-6 text-xs text-[var(--color-text-muted)]">
                          Run a match to populate your score trend chart.
                        </p>
                      ) : (
                        <div className="h-52 w-full min-w-0">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                              <defs>
                                <pattern
                                  id="dash-hatch"
                                  patternUnits="userSpaceOnUse"
                                  width="6"
                                  height="6"
                                  patternTransform="rotate(45)"
                                >
                                  <rect width="6" height="6" fill="var(--color-bg)" />
                                  <line x1="0" y1="0" x2="0" y2="6" stroke="var(--chart-stroke-primary)" strokeWidth="2.5" />
                                </pattern>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                              <XAxis dataKey="label" tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} tickLine={false} />
                              <YAxis domain={[0, 100]} tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: 'var(--color-surface-elevated)',
                                  border: '1px solid var(--color-border-strong)',
                                  borderRadius: '12px',
                                  color: 'var(--color-text)',
                                  fontSize: '12px',
                                }}
                              />
                              <Legend wrapperStyle={{ fontSize: '11px' }} />
                              <Bar dataKey="overall" name="Overall Score" fill="var(--chart-stroke-primary)" radius={[6, 6, 0, 0]} />
                              <Bar dataKey="skills" name="Technical Skills" fill="url(#dash-hatch)" stroke="var(--chart-stroke-primary)" strokeWidth={1} radius={[6, 6, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </Card>

                    <Card
                      elevated
                      className="xl:col-span-6"
                      title="Recent Match Runs"
                      actions={
                        <Link to="/history">
                          <Button variant="secondary" size="sm" icon={History}>
                            History
                          </Button>
                        </Link>
                      }
                    >
                      <Table
                        columns={recentColumns}
                        rows={analyses.slice(0, 4)}
                        caption="Recent match results"
                        emptyTitle="No matches recorded yet"
                        emptyDescription="Run a match on any role card or the Match Results page."
                      />
                    </Card>
                  </div>
                </section>
              </main>
            </div>
          </div>
        )}
      </div>

      {/* Job Details Slide-Over Drawer */}
      <JobDetailsDrawer
        job={selectedJob}
        analysis={selectedJob ? analysisByJobId.get(selectedJob.id) || null : null}
        runningMatch={runningMatch}
        canRunMatch={completedResumes.length > 0}
        onClose={() => setSelectedJob(null)}
        onRunMatch={handleRunMatchForJob}
      />

      {/* Upload Resume Modal */}
      <UploadResumeModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploaded={async (uploaded) => {
          showToast({
            variant: uploaded.status === 'completed' ? 'success' : 'warning',
            title: uploaded.status === 'completed' ? 'Resume analyzed' : `Status: ${uploaded.status}`,
            message: uploaded.original_filename,
          });
          await loadAll();
        }}
      />

      {/* Mock Interview Modal */}
      <MockInterviewModal
        open={interviewOpen}
        onClose={() => setInterviewOpen(false)}
        latestAnalysis={latestAnalysis}
      />

      {/* About DraftIQ Modal */}
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-start bg-[var(--color-backdrop)] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <nav
            aria-label="Mobile navigation"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-72 flex-col gap-3 bg-[var(--color-surface-elevated)] p-6 shadow-2xl border-r border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--color-border)]">
              <span className="text-base font-semibold">DraftIQ</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileNavOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-surface)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <Link to="/dashboard" onClick={() => setMobileNavOpen(false)} className="rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] px-4 py-2.5 text-sm font-medium">Find Jobs</Link>
            <button type="button" onClick={() => { setMobileNavOpen(false); setUploadModalOpen(true); }} className="text-left rounded-full px-4 py-2.5 text-sm font-medium hover:bg-[var(--color-hover)] cursor-pointer">My Resume</button>
            <Link to="/resumes/analysis" onClick={() => setMobileNavOpen(false)} className="rounded-full px-4 py-2.5 text-sm font-medium hover:bg-[var(--color-hover)]">AI CV Analysis</Link>
            <button type="button" onClick={() => { setMobileNavOpen(false); setInterviewOpen(true); }} className="text-left rounded-full px-4 py-2.5 text-sm font-medium hover:bg-[var(--color-hover)] cursor-pointer">Mock Interview</button>
            <Link to="/learning" onClick={() => setMobileNavOpen(false)} className="rounded-full px-4 py-2.5 text-sm font-medium hover:bg-[var(--color-hover)]">Career Coach</Link>
            <Link to="/jobs" onClick={() => setMobileNavOpen(false)} className="rounded-full px-4 py-2.5 text-sm font-medium hover:bg-[var(--color-hover)]">Job Descriptions</Link>
            <Link to="/history" onClick={() => setMobileNavOpen(false)} className="rounded-full px-4 py-2.5 text-sm font-medium hover:bg-[var(--color-hover)]">History</Link>
            <Link to="/settings" onClick={() => setMobileNavOpen(false)} className="rounded-full px-4 py-2.5 text-sm font-medium hover:bg-[var(--color-hover)]">Settings</Link>
            <div className="mt-auto pt-4 border-t border-[var(--color-border)] flex items-center justify-between">
              <span className="text-xs font-medium">Dark theme</span>
              <MacToggle checked={isDark} onChange={toggleTheme} size="sm" aria-label="Dark mode mobile" />
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
